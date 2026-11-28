import { JobsRepository } from "../jobs/repository";
import { fetchDevpostHackathons } from "./sources/devpost";
import { fetchDevfolioHackathons } from "./sources/devfolio";
import { classifyHackathon } from "./classify";
import { RawHackathonItem } from "./types";
import { fetchNewChannelPosts } from "../inbound/telegram-channel";
import { fetchHackathonRules, computeRulesHash, RulesFetchOptions } from "./rules-fetcher";
import { judgeHackathonRules, HackathonJudgeVerdict } from "../llm/hackathon-judge";
import type { LlmProvider } from "../llm/types";
import { GroqProvider } from "../llm/groq";
import { HostThrottler, globalThrottler } from "../net/throttle";

export interface HackathonImportOptions {
  repo: JobsRepository;
  budgetMs?: number;
  fetchFn?: typeof fetch;
  rulesFetchFn?: RulesFetchOptions["fetchFn"];
  llmProvider?: LlmProvider;
  throttler?: HostThrottler;
  maxRulesFetches?: number; // max 15 per run
  profileAge?: number | null;
}

export interface HackathonImportResult {
  seen: number;
  qualified: number;
  unsure: number;
  rejected: number;
  rulesFetched: number;
  errors: string[];
}

export async function importHackathons(opts: HackathonImportOptions): Promise<HackathonImportResult> {
  const repo = opts.repo;
  const deadline = Date.now() + (opts.budgetMs ?? 40000);
  const fetchFn = opts.fetchFn || fetch;
  const throttler = opts.throttler || globalThrottler;
  const maxRules = opts.maxRulesFetches ?? 15;
  const llm = opts.llmProvider ?? (process.env.GROQ_API_KEY ? new GroqProvider() : undefined);
  const profileAge = opts.profileAge !== undefined ? opts.profileAge : (process.env.HACKATHON_PROFILE_AGE ? Number(process.env.HACKATHON_PROFILE_AGE) : null);

  const res: HackathonImportResult = {
    seen: 0,
    qualified: 0,
    unsure: 0,
    rejected: 0,
    rulesFetched: 0,
    errors: [],
  };

  const allItems: RawHackathonItem[] = [];

  // 1. Fetch from Devpost
  if (Date.now() < deadline) {
    const dp = await fetchDevpostHackathons({ fetchFn, deadline, throttler });
    if (dp.error) {
      res.errors.push(`Devpost error: ${dp.error}`);
    } else {
      allItems.push(...dp.items);
    }
  }

  // 2. Fetch from Devfolio
  if (Date.now() < deadline) {
    const df = await fetchDevfolioHackathons({ fetchFn, deadline, throttler });
    if (df.error) {
      res.errors.push(`Devfolio error: ${df.error}`);
    } else {
      allItems.push(...df.items);
    }
  }

  // 3. Fetch from Telegram hackathon channels
  if (Date.now() < deadline) {
    try {
      const hackChannels = await repo.listChannels("hackathons");
      for (const ch of hackChannels) {
        if (!ch.enabled) continue;
        if (Date.now() >= deadline) break;

        const postsRes = await fetchNewChannelPosts(ch.username, {
          sinceId: ch.last_message_id,
          deadline,
          fetchFn,
        });

        for (const p of postsRes.posts) {
          if (!p.links || p.links.length === 0) continue;
          allItems.push({
            source: `telegram-${ch.username}`,
            externalId: String(p.id),
            title: p.text.split("\n")[0].slice(0, 100),
            url: p.links[0],
            description: p.text,
            mode: "online",
            isFree: false, // will be evaluated by classifier
            raw: { channel: ch.username, postId: p.id },
          });
        }
      }
    } catch (err: unknown) {
      res.errors.push(`Telegram hackathons error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Deduplicate and process candidates
  const seenUrls = new Set<string>();
  let rulesFetchesCount = 0;

  for (const item of allItems) {
    if (Date.now() >= deadline) break;
    res.seen++;

    // Deduplicate across sources by clean URL
    const cleanUrl = item.url.replace(/\/+$/, "").toLowerCase();
    if (seenUrls.has(cleanUrl)) {
      continue;
    }
    seenUrls.add(cleanUrl);

    // Cheap pre-filter classification first
    let classification = classifyHackathon({
      title: item.title,
      description: item.description,
      prizeText: item.prizeText,
      feeText: item.feeText,
      isFree: item.isFree,
      feeInr: item.feeInr,
      mode: item.mode,
      location: item.location,
      eligibilityText: item.eligibilityText,
      deadline: item.deadline,
      profileAge,
    });

    let rulesVerdict: HackathonJudgeVerdict | null = null;
    let rulesUrl: string | null = null;
    let rulesHash: string | null = null;
    let rulesCheckedAt: string | null = null;

    // Rules reading: if candidate passes cheap pre-filter (free-looking, has cash/gadget/job, not expired)
    const cheapPass =
      classification.feeFree &&
      (classification.hasCash || classification.hasGadget || classification.hasJob) &&
      classification.rejectReason !== "Expired" &&
      item.source !== "test";

    if (cheapPass && rulesFetchesCount < maxRules && Date.now() < deadline) {
      // Check if rules can be read from item directly (Telegram post text or Devfolio description)
      if (item.source.startsWith("telegram-")) {
        const hash = computeRulesHash(item.description || "");
        rulesHash = hash;
        rulesCheckedAt = new Date().toISOString();
        rulesVerdict = await judgeHackathonRules(item.description || "", llm);
      } else {
        const fetchRes = await fetchHackathonRules(item.url, item.source, {
          fetchFn: opts.rulesFetchFn,
          throttler,
          deadline,
        });
        rulesFetchesCount++;
        res.rulesFetched++;
        rulesUrl = fetchRes.rulesUrl;

        if (fetchRes.rulesText) {
          rulesHash = fetchRes.rulesHash;
          rulesCheckedAt = new Date().toISOString();
          rulesVerdict = await judgeHackathonRules(fetchRes.rulesText, llm);
        } else if (fetchRes.error) {
          res.errors.push(`Rules fetch error for ${item.url}: ${fetchRes.error}`);
        }
      }

      // Re-evaluate with full rules verdict
      if (rulesVerdict) {
        classification = classifyHackathon({
          title: item.title,
          description: item.description,
          prizeText: item.prizeText,
          feeText: item.feeText,
          isFree: item.isFree,
          feeInr: item.feeInr,
          mode: item.mode,
          location: item.location,
          eligibilityText: item.eligibilityText,
          deadline: item.deadline,
          rulesVerdict,
          profileAge,
        });
      }
    }

    if (classification.verdict === "qualified") {
      res.qualified++;
    } else if (classification.verdict === "unsure") {
      res.unsure++;
    } else {
      res.rejected++;
    }

    await repo.upsertHackathon({
      source: item.source,
      externalId: item.externalId,
      title: item.title,
      organizer: item.organizer,
      url: item.url,
      mode: item.mode,
      location: item.location,
      feeInr: item.feeInr,
      feeKnown: Boolean(item.isFree || item.feeInr !== undefined || item.feeText),
      prizeText: item.prizeText,
      prizeCashInr: classification.prizeCashInr,
      hasCash: classification.hasCash,
      hasGadget: classification.hasGadget,
      hasJob: classification.hasJob,
      certificateOnly: classification.certificateOnly,
      deadline: item.deadline,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      indiaOk: classification.indiaOk,
      qualifies: classification.qualifies,
      rejectReason: classification.rejectReason,
      why: classification.why,
      soloAllowed: classification.soloAllowed,
      studentsOnly: classification.studentsOnly,
      minAge: classification.minAge,
      maxAge: classification.maxAge,
      eligibilityVerdict: classification.verdict,
      eligibilityReason: classification.rejectReason,
      rulesUrl,
      rulesHash,
      rulesCheckedAt,
      closingSoon: classification.closingSoon,
      raw: item.raw,
    });
  }

  return res;
}
