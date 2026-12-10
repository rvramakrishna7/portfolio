import { getCandidateProfile } from "../../config/candidate-profile";
import { getActiveSearchProvider, SearchProvider } from "../search/provider";
import { cleanText, safeSlice } from "../text/sanitize";
import { slugifyStartupName, StartupsRepository } from "./repository";
import { CreateStartupInput, ROLE_TO_VERTICALS } from "./types";

const YC_HIRING_URL = "https://yc-oss.github.io/api/companies/hiring.json";

export interface YcCompanyRaw {
  name?: string;
  one_liner?: string;
  long_description?: string;
  website?: string;
  batch?: string;
  team_size?: number | string;
  all_locations?: string;
  industry?: string;
  subindustry?: string;
  industries?: string[];
  tags?: string[];
  isHiring?: boolean;
  stage?: string;
  status?: string;
}

export interface DiscoverStartupsResult {
  added: number;
  skipped: number;
  totalFetched: number;
  sources: string[];
  note: string;
}

function mapYcTagsToVerticals(raw: YcCompanyRaw): string[] {
  const combined = [
    raw.industry ?? "",
    raw.subindustry ?? "",
    ...(raw.industries ?? []),
    ...(raw.tags ?? []),
    raw.one_liner ?? "",
  ]
    .join(" ")
    .toLowerCase();

  const mapped: string[] = [];
  if (/\b(ai|artificial intelligence|llm|generative|machine learning|agent|ml)\b/.test(combined)) {
    mapped.push("AI");
  }
  if (/\b(developer|devtools|api|sdk|infrastructure|open source|cloud|devops|mcp)\b/.test(combined)) {
    mapped.push("Developer Tools");
  }
  if (/\b(b2b|enterprise|saas|workflow|automation|sales|crm|security)\b/.test(combined)) {
    mapped.push("B2B & Enterprise");
  }
  if (/\b(fintech|payments|banking|finance|crypto|billing|gst|insurance)\b/.test(combined)) {
    mapped.push("Fintech");
  }
  if (/\b(health|medical|biotech|clinic|pharma|care)\b/.test(combined)) {
    mapped.push("Healthcare");
  }
  if (/\b(education|edtech|career|recruiting|hiring|learning)\b/.test(combined)) {
    mapped.push("Education & Careers");
  }
  if (/\b(commerce|logistics|supply chain|marketplace|retail|delivery)\b/.test(combined)) {
    mapped.push("Commerce & Logistics");
  }
  if (/\b(climate|energy|robotics|hardware|space|deep tech|defense)\b/.test(combined)) {
    mapped.push("Deep Tech & Climate");
  }
  if (/\b(consumer|social|gaming|media|creator)\b/.test(combined)) {
    mapped.push("Consumer Apps");
  }

  return mapped.length > 0 ? Array.from(new Set(mapped)).slice(0, 4) : ["B2B & Enterprise"];
}

function formatTeamSize(raw: number | string | undefined): string {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    if (raw <= 10) return "1-10";
    if (raw <= 50) return "11-50";
    if (raw <= 200) return "51-200";
    return "200+";
  }
  if (typeof raw === "string" && raw.trim()) return safeSlice(cleanText(raw).trim(), 30);
  return "1-10";
}

function formatYcBatch(batch: string | undefined): string {
  const b = cleanText(batch ?? "").trim().toUpperCase();
  if (!b) return "";
  const m = b.match(/^([WSFX])(\d{2})$/);
  if (!m) return safeSlice(b, 30);
  const season =
    m[1] === "W" ? "WINTER" : m[1] === "S" ? "SUMMER" : m[1] === "F" ? "FALL" : "SPRING";
  return `${season} 20${m[2]}`;
}

function isRecentBatch(batch: string | undefined): boolean {
  const b = (batch ?? "").toUpperCase();
  return /(24|25|26|2024|2025|2026)/.test(b);
}

export function scoreYcCompanyForResume(
  raw: YcCompanyRaw,
  lookingFor: string[],
  resumeKeywords: string[]
): number {
  const text = [
    raw.name ?? "",
    raw.one_liner ?? "",
    raw.long_description ?? "",
    raw.all_locations ?? "",
    raw.industry ?? "",
    ...(raw.industries ?? []),
    ...(raw.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();

  let score = 0;
  const verticals = mapYcTagsToVerticals(raw);
  const preferredVerticals = new Set<string>();
  for (const role of lookingFor) {
    for (const v of ROLE_TO_VERTICALS[role] ?? []) {
      preferredVerticals.add(v.toLowerCase());
    }
  }

  for (const v of verticals) {
    if (preferredVerticals.has(v.toLowerCase())) score += 25;
  }

  for (const kw of resumeKeywords) {
    if (kw.length >= 3 && text.includes(kw)) score += 10;
  }

  if (raw.isHiring) score += 20;
  if (isRecentBatch(raw.batch)) score += 18;
  if (/\b(india|bengaluru|bangalore|mumbai|delhi|hyderabad|pune|remote)\b/i.test(text)) {
    score += 22;
  }
  if (typeof raw.team_size === "number" && raw.team_size >= 1 && raw.team_size <= 50) {
    score += 12;
  }
  if (raw.website && raw.website.startsWith("http")) score += 5;

  return score;
}

export function mapYcCompanyToStartupInput(raw: YcCompanyRaw): CreateStartupInput | null {
  const name = safeSlice(cleanText(raw.name ?? "").trim(), 140);
  if (!name) return null;

  const description = safeSlice(
    cleanText(raw.one_liner || raw.long_description || "").trim(),
    1000
  );
  const tags = mapYcTagsToVerticals(raw);
  const batchFormatted = formatYcBatch(raw.batch);
  const collections: string[] = ["YC"];
  if (isRecentBatch(raw.batch)) collections.push("Recently funded");
  if (raw.isHiring && isRecentBatch(raw.batch)) collections.push("Trending");

  return {
    name,
    description,
    industry: safeSlice(cleanText(raw.industry || tags[0] || "Software & SaaS"), 80),
    location: safeSlice(cleanText(raw.all_locations || "Remote / Global"), 100),
    teamSize: formatTeamSize(raw.team_size),
    stage: safeSlice(cleanText(raw.stage || (isRecentBatch(raw.batch) ? "Seed" : "Early")), 40),
    raised: "",
    lastFunded: batchFormatted || "",
    ycBatch: batchFormatted,
    hiring: Boolean(raw.isHiring),
    verified: true,
    website: raw.website && raw.website.trim() ? raw.website.trim() : null,
    tags,
    collections,
  };
}

export async function discoverStartupsForProfile(
  repo: StartupsRepository,
  opts: {
    limit?: number;
    fetchFn?: typeof fetch;
    searchProvider?: SearchProvider;
  } = {}
): Promise<DiscoverStartupsResult> {
  const limit = Math.min(Math.max(opts.limit ?? 40, 5), 80);
  const fetchFn = opts.fetchFn ?? fetch;
  const profile = getCandidateProfile();
  const prefs = await repo.getPrefs();

  const resumeKeywords = Array.from(
    new Set(
      [
        ...profile.projects.flatMap((p) => p.skills),
        "ai",
        "automation",
        "full-stack",
        "backend",
        "agent",
        "webhook",
        "api",
        "developer",
      ].map((s) => s.toLowerCase())
    )
  );

  const existingResult = await repo.listStartups({});
  const existingSlugs = new Set(existingResult.startups.map((s) => slugifyStartupName(s.name)));

  const ycCandidates: CreateStartupInput[] = [];
  const webCandidates: CreateStartupInput[] = [];
  const sources: string[] = [];
  let totalFetched = 0;

  const ycQuota = Math.ceil(limit * 0.55);
  const nonYcQuota = limit - ycQuota;

  // 1. Official YC Public Hiring Directory (free, open JSON, zero API key required)
  try {
    const res = await fetchFn(YC_HIRING_URL, {
      headers: { Accept: "application/json", "User-Agent": "RamakrishnaJobDesk/1.0" },
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) {
      const json = (await res.json()) as unknown;
      if (Array.isArray(json)) {
        const active = (json as YcCompanyRaw[]).filter(
          (c) => c && typeof c.name === "string" && c.status !== "Inactive"
        );
        totalFetched += active.length;
        const ranked = active
          .map((c) => ({
            raw: c,
            score: scoreYcCompanyForResume(c, prefs.lookingFor, resumeKeywords),
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, ycQuota + 20);

        for (const item of ranked) {
          const mapped = mapYcCompanyToStartupInput(item.raw);
          if (mapped) ycCandidates.push(mapped);
        }
        sources.push(`YC Directory (${active.length} hiring scanned)`);
      }
    }
  } catch {
    // Non-fatal; continue to web search discovery
  }

  // 2. Non-YC Indian, Recently Funded, Fintech, DevTools & Shark Tank Startups via Serper / Tavily
  const provider = opts.searchProvider ?? getActiveSearchProvider();
  if (provider.isConfigured()) {
    const roleHint = prefs.lookingFor[0] || "Engineering";
    const queries = [
      {
        q: `Indian AI developer tools startup hiring ${roleHint} Bengaluru OR Mumbai 2026 -site:linkedin.com -site:yourstory.com -site:inc42.com`,
        tags: ["AI", "Developer Tools"],
        collections: ["Recently funded", "Trending"],
      },
      {
        q: `Indian fintech B2B SaaS startup seed Series A hiring engineers 2026 -site:linkedin.com -site:techcrunch.com`,
        tags: ["Fintech", "B2B & Enterprise"],
        collections: ["Recently funded", "Core"],
      },
      {
        q: `Shark Tank India tech consumer app startup official website -site:wikipedia.org -site:youtube.com`,
        tags: ["Consumer Apps", "Consumer Brands"],
        collections: ["Shark Tank", "Community"],
      },
    ];

    let webFound = 0;
    for (const qDef of queries) {
      try {
        const items = await provider.search(qDef.q);
        totalFetched += items.length;
        for (const item of items.slice(0, 8)) {
          try {
            const parsedUrl = new URL(item.link);
            const host = parsedUrl.hostname.replace(/^www\./, "");
            if (
              /(linkedin\.com|ycombinator\.com|techcrunch\.com|yourstory\.com|inc42\.com|reddit\.com|x\.com|twitter\.com|medium\.com|crunchbase\.com|wellfound\.com|naukri\.com|indeed\.com|glassdoor\.com|wikipedia\.org|youtube\.com|instagram\.com|facebook\.com|tracxn\.com|entrackr\.com|ambitionbox\.com)/i.test(
                host
              )
            ) {
              continue;
            }
            const cleanName = item.title.split(/[|\-–:]/)[0]?.trim() || host.split(".")[0];
            if (!cleanName || cleanName.length < 2 || cleanName.length > 50) continue;
            webCandidates.push({
              name: safeSlice(cleanText(cleanName), 100),
              description: safeSlice(cleanText(item.snippet), 500),
              industry: qDef.tags[0],
              location: "India",
              teamSize: "11-50",
              stage: "Seed",
              hiring: true,
              verified: false,
              website: `${parsedUrl.protocol}//${parsedUrl.hostname}`,
              tags: qDef.tags,
              collections: qDef.collections,
            });
            webFound++;
          } catch {
            // ignore malformed URL
          }
        }
      } catch {
        // Non-fatal
      }
    }
    if (webFound > 0) {
      sources.push(`Indian & Non-YC Web Discovery (${provider.name})`);
    }
  }

  // 3. Always include well-known public Indian high-growth tech/AI/fintech/devtools startups across verticals
  const curatedPublicIndianStartups: CreateStartupInput[] = [
    {
      name: "Sarvam AI",
      description: "Full-stack sovereign generative AI platform and voice models built for India.",
      industry: "AI",
      location: "Bengaluru, India",
      teamSize: "51-200",
      stage: "Series A",
      raised: "$41M",
      lastFunded: "2024",
      hiring: true,
      verified: true,
      website: "https://www.sarvam.ai",
      tags: ["AI", "Deep Tech & Climate"],
      collections: ["Recently funded", "Trending", "Core"],
    },
    {
      name: "Krutrim",
      description: "AI computing stack, foundation models, and cloud infrastructure engineered in India.",
      industry: "AI",
      location: "Bengaluru, India",
      teamSize: "200+",
      stage: "Series A",
      raised: "$50M",
      lastFunded: "2024",
      hiring: true,
      verified: true,
      website: "https://www.olakrutrim.com",
      tags: ["AI", "Developer Tools"],
      collections: ["Trending", "Core"],
    },
    {
      name: "Composio",
      description: "Developer platform providing tool integrations, auth, and execution sandboxes for AI agents.",
      industry: "Developer Tools",
      location: "Bengaluru, India · San Francisco",
      teamSize: "11-50",
      stage: "Series A",
      raised: "$25M",
      lastFunded: "2025",
      hiring: true,
      verified: true,
      website: "https://composio.dev",
      tags: ["AI", "Developer Tools", "B2B & Enterprise"],
      collections: ["Recently funded", "Trending"],
    },
    {
      name: "Smallcase",
      description: "Modern wealth management and model portfolio infrastructure for retail investors and advisors.",
      industry: "Fintech",
      location: "Bengaluru, India",
      teamSize: "200+",
      stage: "Series C",
      raised: "$70M",
      lastFunded: "2024",
      hiring: true,
      verified: true,
      website: "https://www.smallcase.com",
      tags: ["Fintech", "Consumer Apps"],
      collections: ["Core"],
    },
    {
      name: "Setu",
      description: "API infrastructure for Indian fintechs covering UPI, Account Aggregator, and BBPS.",
      industry: "Fintech",
      location: "Bengaluru, India",
      teamSize: "51-200",
      stage: "Growth",
      raised: "$18.5M",
      lastFunded: "2023",
      hiring: true,
      verified: true,
      website: "https://setu.co",
      tags: ["Fintech", "Developer Tools", "B2B & Enterprise"],
      collections: ["Core"],
    },
    {
      name: "Postman",
      description: "API platform for building, testing, and collaborating on backend services at scale.",
      industry: "Developer Tools",
      location: "Bengaluru, India · San Francisco",
      teamSize: "200+",
      stage: "Series D",
      raised: "$433M",
      lastFunded: "2021",
      hiring: true,
      verified: true,
      website: "https://www.postman.com",
      tags: ["Developer Tools", "B2B & Enterprise"],
      collections: ["Core"],
    },
    {
      name: "Pocket FM",
      description: "Audio entertainment consumer app scaling serialized audio stories globally.",
      industry: "Consumer Apps",
      location: "Bengaluru, India",
      teamSize: "200+",
      stage: "Series D",
      raised: "$196M",
      lastFunded: "2024",
      hiring: true,
      verified: true,
      website: "https://pocketfm.com",
      tags: ["Consumer Apps", "AI"],
      collections: ["Recently funded"],
    },
    {
      name: "Zepto",
      description: "Quick commerce logistics and real-time fulfillment network operating across Indian metros.",
      industry: "Commerce & Logistics",
      location: "Mumbai, India · Bengaluru",
      teamSize: "200+",
      stage: "Growth",
      raised: "$1.9B",
      lastFunded: "2024",
      hiring: true,
      verified: true,
      website: "https://www.zeptonow.com",
      tags: ["Commerce & Logistics", "Consumer Apps"],
      collections: ["Recently funded", "Trending"],
    },
    {
      name: "Eka Care",
      description: "Connected healthcare platform building ABHA health records and clinic workflow tools.",
      industry: "Healthcare",
      location: "Bengaluru, India",
      teamSize: "51-200",
      stage: "Series A",
      raised: "$19.5M",
      lastFunded: "2023",
      hiring: true,
      verified: true,
      website: "https://www.eka.care",
      tags: ["Healthcare", "AI"],
      collections: ["Core"],
    },
    {
      name: "Skippi",
      description: "Shark Tank India consumer brand scaling nationwide D2C and retail distribution.",
      industry: "Consumer Brands",
      location: "Hyderabad, India",
      teamSize: "11-50",
      stage: "Seed",
      raised: "$1.5M",
      lastFunded: "2023",
      hiring: false,
      verified: true,
      website: "https://skippi.in",
      tags: ["Consumer Brands", "Commerce & Logistics"],
      collections: ["Shark Tank"],
    },
    {
      name: "Topmate",
      description: "Creator and career mentorship platform connecting engineers and founders for 1:1 sessions.",
      industry: "Education & Careers",
      location: "Bengaluru, India",
      teamSize: "11-50",
      stage: "Seed",
      raised: "$1.5M",
      lastFunded: "2023",
      hiring: true,
      verified: true,
      website: "https://topmate.io",
      tags: ["Education & Careers", "Consumer Apps"],
      collections: ["Community", "Trending"],
    },
    {
      name: "Agnikul Cosmos",
      description: "Deep-tech aerospace startup building 3D-printed orbital launch vehicles in India.",
      industry: "Deep Tech & Climate",
      location: "Chennai, India",
      teamSize: "51-200",
      stage: "Series B",
      raised: "$40M",
      lastFunded: "2024",
      hiring: true,
      verified: true,
      website: "https://agnikul.in",
      tags: ["Deep Tech & Climate"],
      collections: ["Recently funded", "Core"],
    },
  ];
  sources.push("Indian Startup Ecosystem");

  const nonYcPool = [...webCandidates, ...curatedPublicIndianStartups];
  const mergedCandidates: CreateStartupInput[] = [
    ...nonYcPool.slice(0, nonYcQuota + 10),
    ...ycCandidates.slice(0, ycQuota + 10),
    ...nonYcPool.slice(nonYcQuota + 10),
    ...ycCandidates.slice(ycQuota + 10),
  ];

  let added = 0;
  let skipped = 0;
  for (const candidate of mergedCandidates) {
    const slug = slugifyStartupName(candidate.name);
    if (existingSlugs.has(slug)) {
      skipped++;
      continue;
    }
    existingSlugs.add(slug);
    await repo.createStartup(candidate);
    added++;
    if (added >= limit) break;
  }

  const note =
    added > 0
      ? `Discovered ${added} resume-matched startups (${skipped} already in directory) from ${sources.join(" + ")}.`
      : totalFetched > 0
      ? `All top ${skipped} matching startups are already in your directory.`
      : "Could not reach startup discovery sources right now. Check network or try again.";

  return { added, skipped, totalFetched, sources, note };
}
