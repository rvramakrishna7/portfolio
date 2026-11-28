import { HostThrottler, globalThrottler } from "../net/throttle";

export interface SearchResultItem {
  title: string;
  link: string;
  snippet: string;
  publishedAt?: string;
}

export interface SearchOptions {
  dateRestrictDays?: number;
  deadline?: number;
  throttler?: HostThrottler;
}

export interface SearchProvider {
  name: string;
  search(query: string, opts?: SearchOptions): Promise<SearchResultItem[]>;
}

export class GoogleSearchProvider implements SearchProvider {
  name = "google";
  private apiKey: string;
  private cx: string;

  constructor(apiKey?: string, cx?: string) {
    this.apiKey = apiKey || process.env.GOOGLE_SEARCH_API_KEY || "";
    this.cx = cx || process.env.GOOGLE_SEARCH_CX || "";
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.cx);
  }

  async search(query: string, opts?: SearchOptions): Promise<SearchResultItem[]> {
    if (!this.isConfigured()) {
      return [];
    }

    const throttler = opts?.throttler || globalThrottler;
    const canProceed = await throttler.throttle("www.googleapis.com", { deadline: opts?.deadline });
    if (!canProceed) {
      return [];
    }

    const url = new URL("https://www.googleapis.com/customsearch/v1");
    url.searchParams.set("key", this.apiKey);
    url.searchParams.set("cx", this.cx);
    url.searchParams.set("q", query);
    url.searchParams.set("num", "10");

    if (opts?.dateRestrictDays) {
      url.searchParams.set("dateRestrict", `d${opts.dateRestrictDays}`);
    }

    try {
      const res = await fetch(url.toString(), {
        headers: {
          "User-Agent": "RamakrishnaJobDesk/1.0 (personal use)",
        },
      });

      if (!res.ok) {
        return [];
      }

      const data = await res.json();
      if (!data.items || !Array.isArray(data.items)) {
        return [];
      }

      return data.items.map((item: Record<string, unknown>) => {
        let publishedAt: string | undefined;
        const pMap = item.pagemap as Record<string, unknown> | undefined;
        if (pMap?.metatags && Array.isArray(pMap.metatags) && pMap.metatags.length > 0) {
          const meta = pMap.metatags[0] as Record<string, unknown>;
          publishedAt = (meta["article:published_time"] || meta["og:updated_time"] || meta["date"]) as string | undefined;
        }

        return {
          title: String(item.title || ""),
          link: String(item.link || ""),
          snippet: String(item.snippet || ""),
          publishedAt,
        };
      });
    } catch {
      return [];
    }
  }
}

export class MockSearchProvider implements SearchProvider {
  name = "mock";
  private mockResults: Map<string, SearchResultItem[]>;

  constructor(mockResults?: Map<string, SearchResultItem[]>) {
    this.mockResults = mockResults || new Map();
  }

  setResults(query: string, results: SearchResultItem[]) {
    this.mockResults.set(query, results);
  }

  async search(query: string): Promise<SearchResultItem[]> {
    for (const [q, items] of this.mockResults.entries()) {
      if (query.includes(q) || q.includes(query)) {
        return items;
      }
    }
    return this.mockResults.get("*") || [];
  }
}
