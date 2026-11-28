import { HostThrottler, globalThrottler } from "../net/throttle";
import { parseLooseDate } from "../text/parse-date";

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
  isConfigured(): boolean;
  search(query: string, opts?: SearchOptions): Promise<SearchResultItem[]>;
}

/**
 * SerperProvider: queries Google Search through Serper.dev REST API.
 * Free allowance: 2,500 queries one-time upon signup.
 * No credit card required.
 */
export class SerperSearchProvider implements SearchProvider {
  name = "serper";
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.SERPER_API_KEY || "";
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async search(query: string, opts?: SearchOptions): Promise<SearchResultItem[]> {
    if (!this.isConfigured()) {
      return [];
    }

    const throttler = opts?.throttler || globalThrottler;
    const canProceed = await throttler.throttle("google.serper.dev", { deadline: opts?.deadline });
    if (!canProceed) {
      return [];
    }

    const headers: Record<string, string> = {
      "X-API-KEY": this.apiKey,
      "Content-Type": "application/json",
      "User-Agent": "RamakrishnaJobDesk/1.0 (personal use)",
    };

    const body: Record<string, unknown> = {
      q: query,
      num: 10,
    };

    try {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });

      // Stop without retry on rate limit or server error
      if (!res.ok) {
        return [];
      }

      const data = await res.json();
      if (!data.organic || !Array.isArray(data.organic)) {
        return [];
      }

      return data.organic.map((item: Record<string, unknown>) => {
        const rawDate = item.date ? String(item.date) : undefined;
        const parsedIso = rawDate ? parseLooseDate(rawDate) : null;
        return {
          title: String(item.title || ""),
          link: String(item.link || ""),
          snippet: String(item.snippet || ""),
          publishedAt: parsedIso || undefined,
        };
      });
    } catch {
      return [];
    }
  }
}

/**
 * TavilySearchProvider: queries Tavily Search API.
 * Free allowance: 1,000 queries per month (renews monthly).
 * No credit card required.
 */
export class TavilySearchProvider implements SearchProvider {
  name = "tavily";
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.TAVILY_API_KEY || "";
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async search(query: string, opts?: SearchOptions): Promise<SearchResultItem[]> {
    if (!this.isConfigured()) {
      return [];
    }

    const throttler = opts?.throttler || globalThrottler;
    const canProceed = await throttler.throttle("api.tavily.com", { deadline: opts?.deadline });
    if (!canProceed) {
      return [];
    }

    // Extract site:domain from query if present to pass via include_domains
    let cleanQuery = query;
    const includeDomains: string[] = [];
    const siteMatches = query.matchAll(/site:([^\s()]+)/gi);
    for (const match of siteMatches) {
      if (match[1]) {
        includeDomains.push(match[1]);
      }
    }

    if (includeDomains.length > 0) {
      cleanQuery = query.replace(/site:[^\s()]+/gi, "").trim();
    }

    const body: Record<string, unknown> = {
      api_key: this.apiKey,
      query: cleanQuery || query,
      search_depth: "basic",
      max_results: 10,
    };

    if (includeDomains.length > 0) {
      body.include_domains = includeDomains;
    }

    if (opts?.dateRestrictDays) {
      body.days = opts.dateRestrictDays;
    }

    try {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "RamakrishnaJobDesk/1.0 (personal use)",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        return [];
      }

      const data = await res.json();
      if (!data.results || !Array.isArray(data.results)) {
        return [];
      }

      return data.results.map((item: Record<string, unknown>) => {
        const rawDate = item.published_date ? String(item.published_date) : undefined;
        const parsedIso = rawDate ? parseLooseDate(rawDate) : null;
        return {
          title: String(item.title || ""),
          link: String(item.url || ""),
          snippet: String(item.content || ""),
          publishedAt: parsedIso || undefined,
        };
      });
    } catch {
      return [];
    }
  }
}

/**
 * GoogleSearchProvider (DEPRECATED):
 * Google Custom Search JSON API is closed to new customers since 20 January 2026
 * and scheduled for shutdown on 1 January 2027. Retained for backwards compatibility.
 */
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

  isConfigured(): boolean {
    return true;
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

/**
 * Returns the active configured search provider following priority order:
 * 1. Serper (SERPER_API_KEY)
 * 2. Tavily (TAVILY_API_KEY)
 * 3. Google (GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX)
 * 4. Fallback unconfigured provider (name: "none")
 */
export function getActiveSearchProvider(): SearchProvider {
  if (process.env.SERPER_API_KEY) {
    return new SerperSearchProvider();
  }
  if (process.env.TAVILY_API_KEY) {
    return new TavilySearchProvider();
  }
  if (process.env.GOOGLE_SEARCH_API_KEY && process.env.GOOGLE_SEARCH_CX) {
    return new GoogleSearchProvider();
  }
  return {
    name: "none",
    isConfigured: () => false,
    search: async () => [],
  };
}
