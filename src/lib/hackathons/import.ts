import { JobsRepository } from "../jobs/repository";
import { fetchDevpostHackathons } from "./sources/devpost";
import { fetchDevfolioHackathons } from "./sources/devfolio";
import { classifyHackathon } from "./classify";
import { RawHackathonItem } from "./types";
import { fetchNewChannelPosts } from "../inbound/telegram-channel";

export interface HackathonImportOptions {
  repo: JobsRepository;
  budgetMs?: number;
  fetchFn?: typeof fetch;
}

export interface HackathonImportResult {
  seen: number;
  qualified: number;
  unsure: number;
  rejected: number;
  errors: string[];
}

export async function importHackathons(opts: HackathonImportOptions): Promise<HackathonImportResult> {
  const repo = opts.repo;
  const deadline = Date.now() + (opts.budgetMs ?? 40000);
  const fetchFn = opts.fetchFn || fetch;

  const res: HackathonImportResult = {
    seen: 0,
    qualified: 0,
    unsure: 0,
    rejected: 0,
    errors: [],
  };

  const allItems: RawHackathonItem[] = [];

  // 1. Fetch from Devpost
  if (Date.now() < deadline) {
    const dp = await fetchDevpostHackathons({ fetchFn, deadline });
    if (dp.error) {
      res.errors.push(`Devpost error: ${dp.error}`);
    } else {
      allItems.push(...dp.items);
    }
  }

  // 2. Fetch from Devfolio
  if (Date.now() < deadline) {
    const df = await fetchDevfolioHackathons({ fetchFn, deadline });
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

  // Deduplicate and Classify items
  const seenUrls = new Set<string>();

  for (const item of allItems) {
    if (Date.now() >= deadline) break;
    res.seen++;

    // Deduplicate across sources by clean URL
    const cleanUrl = item.url.replace(/\/+$/, "").toLowerCase();
    if (seenUrls.has(cleanUrl)) {
      continue;
    }
    seenUrls.add(cleanUrl);

    const classification = classifyHackathon({
      title: item.title,
      description: item.description,
      prizeText: item.prizeText,
      feeText: item.feeText,
      isFree: item.isFree,
      feeInr: item.feeInr,
      mode: item.mode,
      location: item.location,
      eligibilityText: item.eligibilityText,
    });

    if (classification.qualifies) {
      res.qualified++;
    } else if (classification.rejectReason === "Fee not stated") {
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
      raw: item.raw,
    });
  }

  return res;
}
