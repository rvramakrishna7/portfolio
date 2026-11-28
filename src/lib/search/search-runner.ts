import { JobsRepository } from "../jobs/repository";
import { SearchProvider, getActiveSearchProvider } from "./provider";
import { getRotatedSearchQueries } from "./queries";
import { parseSearchResult } from "./parse-result";
import { InboundCandidate, processAndIngestInboundCandidates } from "../inbound/parse";
import { detectScam, batchEligibility } from "../inbound/filters";
import { toIsoOrNull } from "../text/parse-date";
import type { LlmProvider } from "../llm/types";
import { GroqProvider } from "../llm/groq";
import { HostThrottler } from "../net/throttle";

export interface SearchRunOptions {
  repo: JobsRepository;
  provider?: SearchProvider;
  llmProvider?: LlmProvider;
  dailyQuota?: number; // default 20 queries/day
  queryLimit?: number; // queries to execute in this run (e.g. 5)
  dateRestrictDays?: number; // default 7
  budgetMs?: number; // safety timeout, default 40000 ms
  throttler?: HostThrottler;
}

export interface SearchRunResult {
  queriesRun: number;
  totalResults: number;
  added: number;
  duplicates: number;
  filtered: number;
  stoppedReason?: string;
}

/**
 * Executes a batch of rotated search queries through SearchProvider, parses results,
 * applies filters (scam, batch eligibility), respects daily quotas and deadlines,
 * and ingests qualified results into the JobsRepository with source="search".
 */
export async function runDailyJobSearch(opts: SearchRunOptions): Promise<SearchRunResult> {
  const repo = opts.repo;
  const provider = opts.provider || getActiveSearchProvider();
  const configuredQuota = Number(process.env.SEARCH_DAILY_QUOTA);
  const defaultQuota = !isNaN(configuredQuota) && configuredQuota > 0 ? Math.min(80, Math.max(1, configuredQuota)) : 20;
  const dailyQuota = opts.dailyQuota ?? defaultQuota;
  const queryLimit = opts.queryLimit ?? 5;
  const dateRestrictDays = opts.dateRestrictDays ?? 7;
  const deadline = Date.now() + (opts.budgetMs ?? 40000);

  const result: SearchRunResult = {
    queriesRun: 0,
    totalResults: 0,
    added: 0,
    duplicates: 0,
    filtered: 0,
  };

  // Check today's query usage
  const usedToday = await repo.countSearchQueriesToday();
  const availableQueries = Math.max(0, dailyQuota - usedToday);
  if (availableQueries <= 0) {
    result.stoppedReason = `Daily search query quota reached (${usedToday}/${dailyQuota})`;
    return result;
  }

  // Calculate day offset for query rotation (days since epoch)
  const dayOffset = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  const queriesToRun = getRotatedSearchQueries(dayOffset, Math.min(queryLimit, availableQueries));

  const candidatesToIngest: InboundCandidate[] = [];

  for (const qItem of queriesToRun) {
    if (Date.now() >= deadline) {
      result.stoppedReason = "Budget timeout reached";
      break;
    }

    try {
      const items = await provider.search(qItem.query, {
        dateRestrictDays,
        deadline,
        throttler: opts.throttler,
      });
      result.queriesRun++;
      await repo.recordSearchQueryRun(1, provider.name);

      for (const item of items) {
        result.totalResults++;

        // Guard: Never fetch or follow linkedin.com links here
        const parsed = parseSearchResult(item);
        if (!parsed) {
          result.filtered++;
          continue;
        }

        // Apply scam filter
        const scamReason = detectScam(`${parsed.title}\n${parsed.company}\n${parsed.description}`);
        if (scamReason) {
          result.filtered++;
          continue;
        }

        // Apply batch eligibility filter
        const batchRes = batchEligibility(`${parsed.title}\n${parsed.description}`);
        if (batchRes.status === "not_eligible") {
          result.filtered++;
          continue;
        }

        // Check date freshness and parse date
        const parsedIso = toIsoOrNull(parsed.postedAt);
        const nowIso = new Date().toISOString();
        const effectivePostedAt = parsedIso || nowIso;

        // If date is known, drop if older than dateRestrictDays
        if (parsedIso) {
          const ageDays = (Date.now() - new Date(parsedIso).getTime()) / (1000 * 60 * 60 * 24);
          if (ageDays > dateRestrictDays) {
            result.filtered++;
            continue;
          }
        }

        candidatesToIngest.push({
          url: parsed.url,
          title: parsed.title,
          company: parsed.company,
          location: parsed.location,
          description: parsed.description,
          posted_at: effectivePostedAt,
          source: "search",
          inbound_source: "search",
          isRemote: /remote|anywhere|wfh|home/i.test(`${parsed.location} ${parsed.title} ${parsed.description}`),
        });
      }
    } catch (err: unknown) {
      result.stoppedReason = `Search error on query '${qItem.id}': ${err instanceof Error ? err.message : String(err)}`;
      break;
    }
  }

  if (candidatesToIngest.length > 0) {
    const llm = opts.llmProvider ?? (process.env.GROQ_API_KEY ? new GroqProvider() : undefined);
    const ingestRes = await processAndIngestInboundCandidates(candidatesToIngest, repo, {
      maxAgeDays: dateRestrictDays,
      provider: llm,
    });
    result.added = ingestRes.added;
    result.duplicates = ingestRes.duplicates;
    result.filtered += ingestRes.filtered;
  }

  return result;
}
