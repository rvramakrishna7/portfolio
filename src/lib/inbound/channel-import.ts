import { JobsRepository } from "../jobs/repository";
import { parseInboundCandidates, processAndIngestInboundCandidates } from "./parse";
import { detectScam, batchEligibility } from "./filters";
import { fetchNewChannelPosts } from "./telegram-channel";
import { fetchDescriptionFromUrl } from "../jobs/fetch-description";
import { cleanText, safeSlice } from "../text/sanitize";
import type { LlmProvider } from "../llm/types";
import { GroqProvider } from "../llm/groq";

export interface ChannelImportStats {
  username: string;
  kind: "jobs" | "hackathons";
  pages: number;
  seen: number;
  kept: number;
  flagged: number;
  hidden: {
    experience: number;
    batch: number;
    stale: number;
    other: number;
  };
  error?: string | null;
}

export interface ImportChannelsOptions {
  repo: JobsRepository;
  budgetMs?: number;
  deadline?: number;
  fetchFn?: typeof fetch;
  dnsLookupFn?: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
  provider?: LlmProvider;
  maxAiCalls?: number;
  maxThinFetches?: number;
  totalPageCap?: number;
}

export interface ImportChannelsResult {
  channels: ChannelImportStats[];
  totalSeen: number;
  totalKept: number;
  totalFlagged: number;
  totalHiddenExperience: number;
  totalHiddenBatch: number;
  totalNew: number;
  timeSpentMs: number;
}

/**
 * Creates a bounded LlmProvider wrapper that stops delegating once callLimit is reached.
 */
function createBoundedLlmProvider(provider: LlmProvider, maxCalls: number): {
  provider: LlmProvider;
  getCallCount: () => number;
} {
  let calls = 0;
  const bounded: LlmProvider = {
    completeJson: async <T>(opts: import("../llm/types").LlmCompletionOpts, schema: import("zod").ZodType<T>): Promise<T | null> => {
      if (calls >= maxCalls) {
        throw new Error("AI call budget exhausted for this import run");
      }
      calls++;
      return provider.completeJson(opts, schema);
    },
  };
  return {
    provider: bounded,
    getCallCount: () => calls,
  };
}

/**
 * Imports new job posts from enabled Telegram channels into the repository.
 * Rotates starting channel based on last_run_at to prevent starvation under time budgets.
 */
export async function importChannels(
  options: ImportChannelsOptions
): Promise<ImportChannelsResult> {
  const startTime = Date.now();
  const repo = options.repo;
  const budgetMs = options.budgetMs ?? 45000;
  const deadline = options.deadline ?? startTime + budgetMs;
  const fetchFn = options.fetchFn ?? fetch;
  const maxAiCalls = options.maxAiCalls ?? 60;
  const maxThinFetches = options.maxThinFetches ?? 20;

  // Base LLM provider (or Groq if env available)
  const rawProvider: LlmProvider | null =
    options.provider ?? (process.env.GROQ_API_KEY ? new GroqProvider() : null);

  const bounded = rawProvider ? createBoundedLlmProvider(rawProvider, maxAiCalls) : null;
  const activeJudge = bounded ? bounded.provider : undefined;

  let thinFetchesDone = 0;

  // 1. Get enabled job channels
  const allChannels = await repo.listChannels("jobs");
  const enabledChannels = allChannels.filter((c) => c.enabled);

  // Rotate starting channel: sort channels by last_run_at ASC NULLS FIRST
  const sortedChannels = [...enabledChannels].sort((a, b) => {
    if (!a.last_run_at && !b.last_run_at) return a.username.localeCompare(b.username);
    if (!a.last_run_at) return -1;
    if (!b.last_run_at) return 1;
    return new Date(a.last_run_at).getTime() - new Date(b.last_run_at).getTime();
  });

  const channelStatsList: ChannelImportStats[] = [];
  let totalSeen = 0;
  let totalKept = 0;
  let totalFlagged = 0;
  let totalHiddenExperience = 0;
  let totalHiddenBatch = 0;

  const totalPageCap = options.totalPageCap ?? 60;
  let totalPagesFetched = 0;

  for (const channel of sortedChannels) {
    if (Date.now() >= deadline || totalPagesFetched >= totalPageCap) {
      break;
    }

    const stats: ChannelImportStats = {
      username: channel.username,
      kind: channel.kind,
      pages: 0,
      seen: 0,
      kept: 0,
      flagged: 0,
      hidden: {
        experience: 0,
        batch: 0,
        stale: 0,
        other: 0,
      },
      error: null,
    };

    // Calculate remaining budget for this channel
    const channelDeadline = Math.min(deadline, Date.now() + 15000);
    const channelMaxPages = Math.min(15, totalPageCap - totalPagesFetched);

    const fetchRes = await fetchNewChannelPosts(channel.username, {
      sinceId: channel.last_message_id,
      maxAgeDays: 10,
      maxPages: channelMaxPages,
      deadline: channelDeadline,
      fetchFn,
      dnsLookupFn: options.dnsLookupFn,
    });

    totalPagesFetched += fetchRes.pagesFetched;
    stats.pages = fetchRes.pagesFetched;

    if (fetchRes.error) {
      stats.error = fetchRes.error;
    }

    // Process posts from oldest to newest to preserve chronological message IDs
    const postsToProcess = [...fetchRes.posts].sort((a, b) => a.id - b.id);

    for (const post of postsToProcess) {
      if (Date.now() >= deadline) {
        break;
      }

      stats.seen++;
      totalSeen++;

      // 1. Scam check (before anything else)
      const scamReason = detectScam(post.text);
      if (scamReason) {
        stats.flagged++;
        totalFlagged++;
        continue; // Flagged posts are NOT stored
      }

      // 2. Batch eligibility filter
      const batch = batchEligibility(post.text);
      const isBatchIneligible = !batch.eligible;
      if (isBatchIneligible) {
        stats.hidden.batch++;
        totalHiddenBatch++;
      }

      // 3. Build candidates from post
      let candidates = parseInboundCandidates(post.text, {
        source: "telegram",
      });

      // If no candidates parsed from text but post has links, create a link candidate
      if (candidates.length === 0 && post.links.length > 0) {
        const firstLink = post.links[0];
        candidates = [
          {
            title: safeSlice(post.text.split("\n")[0] || "Job Opportunity", 80),
            company: "Company",
            url: firstLink,
            description: cleanText(post.text),
            source: "telegram",
            inbound_source: channel.username,
            posted_at: post.postedAt,
            channel: channel.username,
            messageId: post.id,
          },
        ];
      }

      if (candidates.length === 0) {
        continue;
      }

      // 4. Thin post description enrichment (up to maxThinFetches non-LinkedIn links)
      for (const cand of candidates) {
        cand.channel = channel.username;
        cand.messageId = post.id;
        cand.source = "telegram";
        cand.inbound_source = channel.username;
        cand.posted_at = post.postedAt;

        if (isBatchIneligible) {
          // If batch ineligible, mark in raw or text so classify/ingest sets filter_reason
          cand.description = `${cand.description}\n\nBatch Filter: ${batch.reason || "Batch not eligible"}`;
        }

        // Thin post check: non-LinkedIn link with very short description
        const isThin = !cand.description || cand.description.trim().length < 80;
        const isNonLinkedIn = cand.url && !cand.url.includes("linkedin.com");

        if (isThin && isNonLinkedIn && thinFetchesDone < maxThinFetches) {
          thinFetchesDone++;
          try {
            const descRes = await fetchDescriptionFromUrl(cand.url, {
              fetchFn,
              dnsLookupFn: options.dnsLookupFn,
            });
            if (descRes.ok && descRes.text) {
              cand.description = cleanText(descRes.text);
            }
          } catch {
            // Keep original thin post on fetch error
          }
        }
      }

      // 5. Ingest into repository with per-post error protection
      try {
        const ingestRes = await processAndIngestInboundCandidates(candidates, repo, {
          maxAgeDays: 10,
          provider: activeJudge,
        });

        stats.kept += ingestRes.added;
        totalKept += ingestRes.added;

        for (const j of ingestRes.jobs) {
          if (j.filter_reason) {
            if (j.filter_reason.toLowerCase().includes("experience")) {
              stats.hidden.experience++;
              totalHiddenExperience++;
            } else if (j.filter_reason.toLowerCase().includes("batch")) {
              // already counted
            } else if (j.filter_reason.toLowerCase().includes("stale")) {
              stats.hidden.stale++;
              totalHiddenExperience++;
            } else {
              stats.hidden.other++;
            }
          }
        }
      } catch (err: unknown) {
        const errMessage = err instanceof Error ? err.message : String(err);
        if (!stats.error) {
          stats.error = `Post ${post.id}: ${errMessage}`;
        }
      }
    }

    // 6. Advance cursor only if reachedBoundary was achieved
    const lastMessageId = fetchRes.reachedBoundary ? fetchRes.highestId : channel.last_message_id;

    await repo.recordChannelRun(channel.id, {
      lastMessageId,
      seen: stats.seen,
      kept: stats.kept,
      flagged: stats.flagged,
      error: stats.error,
    });

    channelStatsList.push(stats);
  }

  const timeSpentMs = Date.now() - startTime;

  return {
    channels: channelStatsList,
    totalSeen,
    totalKept,
    totalFlagged,
    totalHiddenExperience,
    totalHiddenBatch,
    totalNew: totalKept,
    timeSpentMs,
  };
}
