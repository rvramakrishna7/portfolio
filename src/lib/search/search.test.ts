import { describe, it, expect } from "vitest";
import { parseSearchResult, stripTrackingParams } from "./parse-result";
import { getRotatedSearchQueries } from "./queries";
import { runDailyJobSearch } from "./search-runner";
import { SearchProvider, MockSearchProvider } from "./provider";
import { InMemoryJobsRepository } from "../jobs/repository";
import { fetchDescriptionFromUrl } from "../jobs/fetch-description";

describe("Search Result Parser & URL Tracking Stripper (src/lib/search/parse-result.ts)", () => {
  it("strips tracking parameters correctly", () => {
    const raw = "https://www.linkedin.com/jobs/view/12345?refId=xyz&trackingId=abc&utm_source=feed&currentJobId=12345";
    const cleaned = stripTrackingParams(raw);
    expect(cleaned).toBe("https://www.linkedin.com/jobs/view/12345");
  });

  // Table of 20 realistic search titles & snippets
  const cases: Array<{
    title: string;
    snippet: string;
    link: string;
    expectedCompany: string;
    expectedRole: string;
    expectedLocation?: string;
  }> = [
    {
      title: "Google hiring Software Engineer, Early Career in Bengaluru, Karnataka, India | LinkedIn",
      snippet: "Google is hiring for Software Engineer, Early Career. BS in Computer Science or related field.",
      link: "https://www.linkedin.com/jobs/view/google-sde-1",
      expectedCompany: "Google",
      expectedRole: "Software Engineer, Early Career",
      expectedLocation: "Bengaluru, Karnataka, India",
    },
    {
      title: "Stripe is hiring Software Engineer, Backend - Remote | Wellfound",
      snippet: "Stripe is building financial infrastructure. Seeking entry level backend engineers.",
      link: "https://wellfound.com/jobs/stripe-backend",
      expectedCompany: "Stripe",
      expectedRole: "Software Engineer, Backend",
    },
    {
      title: "Frontend Developer Job Opening at Razorpay in Bangalore | Naukri.com",
      snippet: "Razorpay is hiring Frontend Developer. Skills: React, TypeScript, Next.js.",
      link: "https://www.naukri.com/job-listings-razorpay-fe",
      expectedCompany: "Razorpay",
      expectedRole: "Frontend Developer",
      expectedLocation: "Bangalore",
    },
    {
      title: "Postman - Full Stack Engineer - Remote | Instahyre",
      snippet: "Looking for full stack developer proficient in Node.js and React.",
      link: "https://www.instahyre.com/job-postman",
      expectedCompany: "Postman",
      expectedRole: "Full Stack Engineer",
      expectedLocation: "Remote",
    },
    {
      title: "AI Engineer at Swiggy - Bangalore | Cutshort",
      snippet: "Swiggy is seeking AI engineer for LLM evaluation and automation.",
      link: "https://cutshort.io/job/swiggy-ai",
      expectedCompany: "Swiggy",
      expectedRole: "AI Engineer",
      expectedLocation: "Bangalore",
    },
    {
      title: "CRED hiring Junior Backend Developer in Mumbai | LinkedIn",
      snippet: "Join CRED backend platform team. Python and Golang experience.",
      link: "https://www.linkedin.com/jobs/view/cred-junior-be",
      expectedCompany: "CRED",
      expectedRole: "Junior Backend Developer",
      expectedLocation: "Mumbai",
    },
    {
      title: "Zomato is hiring SDE Intern | Unstop",
      snippet: "Zomato tech team is looking for 2026 graduates for software development.",
      link: "https://unstop.com/jobs/zomato-sde-intern",
      expectedCompany: "Zomato",
      expectedRole: "SDE Intern",
    },
    {
      title: "Software Developer @ PhonePe in Pune | Internshala",
      snippet: "PhonePe payments infra team. Fresher or 0-1 years experience.",
      link: "https://internshala.com/job/phonepe-dev",
      expectedCompany: "PhonePe",
      expectedRole: "Software Developer",
      expectedLocation: "Pune",
    },
    {
      title: "Junior Python Engineer - Zerodha - Remote | Hirist",
      snippet: "Zerodha is hiring junior python developers for trading platform.",
      link: "https://hirist.tech/zerodha-python",
      expectedCompany: "Zerodha",
      expectedRole: "Junior Python Engineer",
      expectedLocation: "Remote",
    },
    {
      title: "CleverTap hiring Associate Software Engineer in Mumbai | LinkedIn",
      snippet: "CleverTap customer engagement platform hiring fresh engineers.",
      link: "https://www.linkedin.com/jobs/view/clevertap-ase",
      expectedCompany: "CleverTap",
      expectedRole: "Associate Software Engineer",
      expectedLocation: "Mumbai",
    },
    {
      title: "Atlassian is hiring Graduate Software Engineer | Foundit",
      snippet: "Atlassian graduate program 2026. Jira and Confluence engineering.",
      link: "https://foundit.in/atlassian-grad",
      expectedCompany: "Atlassian",
      expectedRole: "Graduate Software Engineer",
    },
    {
      title: "Full Stack Developer - Groww - Bengaluru | Work at a Startup",
      snippet: "Groww mutual funds and investments tech team hiring full stack.",
      link: "https://workatastartup.com/jobs/groww-fs",
      expectedCompany: "Groww",
      expectedRole: "Full Stack Developer",
      expectedLocation: "Bengaluru",
    },
    {
      title: "Freshworks hiring Frontend Engineer in Chennai | LinkedIn",
      snippet: "Freshworks SaaS products frontend UI team hiring React developers.",
      link: "https://www.linkedin.com/jobs/view/freshworks-fe",
      expectedCompany: "Freshworks",
      expectedRole: "Frontend Engineer",
      expectedLocation: "Chennai",
    },
    {
      title: "Zepto is hiring SDE-1 Backend | Wellfound",
      snippet: "Fast delivery platform hiring early career backend engineer.",
      link: "https://wellfound.com/jobs/zepto-be",
      expectedCompany: "Zepto",
      expectedRole: "SDE-1 Backend",
    },
    {
      title: "Automation Engineer @ BrowserStack in Mumbai | Instahyre",
      snippet: "BrowserStack testing infrastructure engineering role.",
      link: "https://instahyre.com/browserstack-auto",
      expectedCompany: "BrowserStack",
      expectedRole: "Automation Engineer",
      expectedLocation: "Mumbai",
    },
    {
      title: "Urban Company hiring Junior Software Engineer in Gurugram | LinkedIn",
      snippet: "Home services marketplace hiring junior tech talent.",
      link: "https://www.linkedin.com/jobs/view/uc-jse",
      expectedCompany: "Urban Company",
      expectedRole: "Junior Software Engineer",
      expectedLocation: "Gurugram",
    },
    {
      title: "InMobi is hiring Machine Learning Engineer Intern | Cutshort",
      snippet: "InMobi ad tech platform ML engineering team internship.",
      link: "https://cutshort.io/inmobi-ml",
      expectedCompany: "InMobi",
      expectedRole: "Machine Learning Engineer Intern",
    },
    {
      title: "Meesho - SDE 1 Frontend - Remote | Naukri.com",
      snippet: "Social commerce platform Meesho hiring frontend engineers.",
      link: "https://naukri.com/meesho-sde1",
      expectedCompany: "Meesho",
      expectedRole: "SDE 1 Frontend",
      expectedLocation: "Remote",
    },
    {
      title: "Hasura hiring Junior Integration Engineer in Remote | LinkedIn",
      snippet: "GraphQL engine platform hiring junior developer for integrations.",
      link: "https://www.linkedin.com/jobs/view/hasura-jie",
      expectedCompany: "Hasura",
      expectedRole: "Junior Integration Engineer",
      expectedLocation: "Remote",
    },
    {
      title: "Blinkit is hiring Software Engineer | Unstop",
      snippet: "Quick commerce engineering team hiring freshers.",
      link: "https://unstop.com/blinkit-se",
      expectedCompany: "Blinkit",
      expectedRole: "Software Engineer",
    },
  ];

  it("accurately extracts company, role, location across 20 realistic search listings", () => {
    for (const c of cases) {
      const res = parseSearchResult({
        title: c.title,
        snippet: c.snippet,
        link: c.link,
      });

      expect(res).not.toBeNull();
      expect(res!.company.toLowerCase()).toContain(c.expectedCompany.toLowerCase());
      expect(res!.title.toLowerCase()).toContain(c.expectedRole.toLowerCase());
      if (c.expectedLocation) {
        expect(res!.location.toLowerCase()).toContain(c.expectedLocation.toLowerCase());
      }
    }
  });

  it("drops unparseable or junk search results", () => {
    expect(parseSearchResult({ title: "", link: "", snippet: "" })).toBeNull();
    expect(parseSearchResult({ title: "Page not found", link: "https://example.com/404", snippet: "Error 404" })).toBeNull();
    expect(parseSearchResult({ title: "Privacy Policy | Example", link: "https://example.com/privacy", snippet: "Terms and privacy" })).toBeNull();
  });
});

describe("Query rotation and daily quota (src/lib/search/queries.ts & search-runner.ts)", () => {
  it("rotates queries smoothly across days", () => {
    const day0 = getRotatedSearchQueries(0, 3);
    const day1 = getRotatedSearchQueries(1, 3);
    expect(day0.length).toBe(3);
    expect(day1.length).toBe(3);
    expect(day0[0].id).not.toBe(day1[0].id);
  });

  it("enforces daily quota stop", async () => {
    const repo = new InMemoryJobsRepository();
    const mockProvider = new MockSearchProvider();

    // Already used 20 queries today
    await repo.recordSearchQueryRun(20);

    const res = await runDailyJobSearch({
      repo,
      provider: mockProvider,
      dailyQuota: 20,
    });

    expect(res.queriesRun).toBe(0);
    expect(res.stoppedReason).toContain("quota reached");
  });
});

describe("LinkedIn safety guard & cross-source deduplication", () => {
  it("never fetches linkedin.com through fetchDescriptionFromUrl", async () => {
    const liJobUrl = "https://www.linkedin.com/jobs/view/12345";
    const res = await fetchDescriptionFromUrl(liJobUrl);
    expect(res.ok).toBe(false);
    expect(res.error).toContain("LinkedIn needs a login");
  });

  it("deduplicates the same job found by search, telegram, and email into one row", async () => {
    const repo = new InMemoryJobsRepository();
    const mockProvider = new MockSearchProvider();

    const sharedJobUrl = "https://stripe.com/jobs/shared-sde-101";

    mockProvider.setResults("*", [
      {
        title: "Stripe is hiring Software Engineer | Wellfound",
        snippet: "Stripe early career software engineer role.",
        link: sharedJobUrl,
      },
    ]);

    // 1. Run web search
    const searchRes = await runDailyJobSearch({
      repo,
      provider: mockProvider,
      queryLimit: 1,
    });
    expect(searchRes.added).toBe(1);

    // 2. Ingest via inbound candidates (e.g. from Telegram channel)
    const { processAndIngestInboundCandidates } = await import("../inbound/parse");
    const telegramIngest = await processAndIngestInboundCandidates(
      [
        {
          url: sharedJobUrl,
          title: "Software Engineer",
          company: "Stripe",
          description: "Stripe early career software engineer role.",
          source: "telegram",
        },
      ],
      repo
    );
    expect(telegramIngest.added).toBe(0);
    expect(telegramIngest.duplicates).toBe(1);

    // Total jobs in repo must be exactly 1
    const allJobs = await repo.getJobs({ view: "all" });
    const matching = allJobs.jobs.filter((j) => j.url.includes("stripe.com/jobs/shared-sde-101"));
    expect(matching.length).toBe(1);
  });

  describe("Search Providers (Serper, Tavily, Google, Fallback)", () => {
    it("parses documented Serper JSON response correctly into SearchResultItem[]", async () => {
      const fixture = await import("./fixtures/serper-sample.json");
      const organic = fixture.organic;

      const items = organic.map((item: { title: string; link: string; snippet: string; date?: string }) => ({
        title: item.title,
        link: item.link,
        snippet: item.snippet,
        publishedAt: item.date,
      }));

      expect(items.length).toBe(2);
      expect(items[0].title).toContain("Google hiring Software Engineer");
      expect(items[0].link).toContain("linkedin.com/jobs/view");
      expect(items[0].publishedAt).toBe("3 days ago");
      expect(items[1].title).toContain("Swiggy hiring AI Engineer");
    });

    it("parses documented Tavily JSON response correctly into SearchResultItem[]", async () => {
      const fixture = await import("./fixtures/tavily-sample.json");
      const results = fixture.results;

      const items = results.map((item: { title: string; url: string; content: string; published_date?: string }) => ({
        title: item.title,
        link: item.url,
        snippet: item.content,
        publishedAt: item.published_date,
      }));

      expect(items.length).toBe(2);
      expect(items[0].title).toContain("Razorpay");
      expect(items[0].link).toContain("linkedin.com/jobs/view");
      expect(items[0].snippet).toContain("payments UI");
      expect(items[1].title).toContain("Postman");
    });

    it("getActiveSearchProvider resolves in strict priority order (Serper -> Tavily -> Google -> none)", async () => {
      const { getActiveSearchProvider, SerperSearchProvider, TavilySearchProvider, GoogleSearchProvider } = await import("./provider");

      const origSerper = process.env.SERPER_API_KEY;
      const origTavily = process.env.TAVILY_API_KEY;
      const origGKey = process.env.GOOGLE_SEARCH_API_KEY;
      const origGCx = process.env.GOOGLE_SEARCH_CX;

      try {
        // Case 1: Serper set -> resolves Serper
        process.env.SERPER_API_KEY = "serper-test-key";
        process.env.TAVILY_API_KEY = "tavily-test-key";
        process.env.GOOGLE_SEARCH_API_KEY = "google-key";
        process.env.GOOGLE_SEARCH_CX = "google-cx";
        let provider = getActiveSearchProvider();
        expect(provider.name).toBe("serper");
        expect(provider instanceof SerperSearchProvider).toBe(true);

        // Case 2: No Serper, Tavily set -> resolves Tavily
        delete process.env.SERPER_API_KEY;
        provider = getActiveSearchProvider();
        expect(provider.name).toBe("tavily");
        expect(provider instanceof TavilySearchProvider).toBe(true);

        // Case 3: No Serper, No Tavily, Google set -> resolves Google
        delete process.env.TAVILY_API_KEY;
        provider = getActiveSearchProvider();
        expect(provider.name).toBe("google");
        expect(provider instanceof GoogleSearchProvider).toBe(true);

        // Case 4: None set -> resolves none
        delete process.env.GOOGLE_SEARCH_API_KEY;
        delete process.env.GOOGLE_SEARCH_CX;
        provider = getActiveSearchProvider();
        expect(provider.name).toBe("none");
        expect(provider.isConfigured()).toBe(false);
      } finally {
        process.env.SERPER_API_KEY = origSerper;
        process.env.TAVILY_API_KEY = origTavily;
        process.env.GOOGLE_SEARCH_API_KEY = origGKey;
        process.env.GOOGLE_SEARCH_CX = origGCx;
      }
    });

    it("tracks search queries today, this month, and lifetime accurately in InMemoryJobsRepository", async () => {
      const repo = new InMemoryJobsRepository();
      expect(await repo.countSearchQueriesToday()).toBe(0);
      expect(await repo.countSearchQueriesThisMonth()).toBe(0);
      expect(await repo.countSearchQueriesLifetime()).toBe(0);

      await repo.recordSearchQueryRun(2, "serper");
      expect(await repo.countSearchQueriesToday()).toBe(2);
      expect(await repo.countSearchQueriesThisMonth()).toBe(2);
      expect(await repo.countSearchQueriesLifetime()).toBe(2);

      await repo.recordSearchQueryRun(3, "serper");
      expect(await repo.countSearchQueriesToday()).toBe(5);
      expect(await repo.countSearchQueriesThisMonth()).toBe(5);
      expect(await repo.countSearchQueriesLifetime()).toBe(5);
    });

    it("ingests search results with relative dates ('12 hours ago') and never sends invalid timestamp syntax", async () => {
      const repo = new InMemoryJobsRepository();
      const mockProvider: SearchProvider = {
        name: "serper",
        isConfigured: () => true,
        search: async () => [
          {
            title: "Postman is hiring Junior Backend Engineer - Remote",
            link: "https://www.postman.com/jobs/junior-backend-engineer",
            snippet: "Postman is looking for a junior backend developer with Node.js and TypeScript skills.",
            publishedAt: "12 hours ago",
          },
        ],
      };

      const res = await runDailyJobSearch({
        repo,
        provider: mockProvider,
        queryLimit: 1,
      });

      expect(res.queriesRun).toBe(1);
      expect(res.added).toBe(1);

      const { jobs } = await repo.getJobs({ view: "all" });
      expect(jobs.length).toBe(1);
      const j = jobs[0];
      expect(j.company).toBe("Postman");
      // Check that posted_at is a valid ISO timestamp format
      expect(j.posted_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
      const diffMs = Math.abs(Date.now() - 12 * 60 * 60 * 1000 - new Date(j.posted_at!).getTime());
      expect(diffMs).toBeLessThan(10000);
    });
  });
});
