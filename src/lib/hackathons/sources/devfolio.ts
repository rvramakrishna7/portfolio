import { RawHackathonItem } from "../types";
import { HostThrottler, globalThrottler } from "../../net/throttle";
import { toIsoOrNull } from "../../text/parse-date";

export interface FetchDevfolioOptions {
  fetchFn?: typeof fetch;
  deadline?: number;
  throttler?: HostThrottler;
}

export async function fetchDevfolioHackathons(opts?: FetchDevfolioOptions): Promise<{
  items: RawHackathonItem[];
  error?: string;
}> {
  const fetchFn = opts?.fetchFn || fetch;
  const throttler = opts?.throttler || globalThrottler;
  const url = "https://api.devfolio.co/api/hackathons?filter=all&page=1&limit=20";

  try {
    const canProceed = await throttler.throttle("api.devfolio.co", { deadline: opts?.deadline });
    if (!canProceed) {
      return { items: [], error: "Deadline exceeded waiting for rate limit" };
    }

    const res = await fetchFn(url, {
      headers: {
        "User-Agent": "RamakrishnaJobDesk/1.0 (personal use)",
      },
    });

    if (!res.ok) {
      return { items: [], error: `Devfolio API returned HTTP ${res.status}` };
    }

    const data = await res.json();
    const list = data.result || [];
    if (!Array.isArray(list)) {
      return { items: [] };
    }

    const items: RawHackathonItem[] = list.map((h: Record<string, unknown>) => {
      const slug = String(h.slug || "");
      const externalId = String(h.id || slug);
      const title = String(h.name || "");
      const isOnline = Boolean(h.is_online);
      const location = (h.location as string) || (isOnline ? "Online" : "India");
      const mode = isOnline ? "online" : "in_person";
      const hackUrl = `https://${slug}.devfolio.co/`;

      const setting = h.hackathon_setting as Record<string, unknown> | undefined;
      const startsAt = toIsoOrNull(h.starts_at) || undefined;
      const endsAt = toIsoOrNull(h.ends_at) || undefined;
      const rawDeadline = setting?.reg_ends_at ? String(setting.reg_ends_at) : (endsAt || startsAt);
      const deadline = toIsoOrNull(rawDeadline) || undefined;

      return {
        source: "devfolio",
        externalId,
        title,
        organizer: (h.college_name as string) || "Devfolio Community",
        url: hackUrl,
        mode,
        location,
        isFree: true, // Devfolio hackathons are free community hackathons
        deadline,
        startsAt,
        endsAt,
        description: `Devfolio Hackathon: ${title}. Location: ${location}. Starts: ${startsAt || "TBD"}`,
        raw: h,
      };
    });

    return { items };
  } catch (err: unknown) {
    return { items: [], error: err instanceof Error ? err.message : String(err) };
  }
}
