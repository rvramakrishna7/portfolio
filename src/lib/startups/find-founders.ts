import { safeFetch } from "../inbound/safe-fetch";
import { domainSearch, hasHunterKey, normalizeDomain } from "../outreach/hunter";
import { getActiveSearchProvider, SearchProvider } from "../search/provider";
import { cleanText, safeSlice } from "../text/sanitize";
import { StartupsRepository } from "./repository";
import { StartupContact, StartupRecord } from "./types";

export interface FindFoundersResult {
  added: StartupContact[];
  sources: string[];
  note: string;
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const GENERIC_IGNORE = /^(noreply|no-reply|donotreply|privacy|legal|support|abuse|security|press|media|example|test)@/i;

function parseFounderFromLinkedinResult(
  title: string,
  link: string,
  snippet: string
): { name: string; role: string; linkedinUrl: string } | null {
  if (!/linkedin\.com\/in\//i.test(link)) return null;
  const cleanedTitle = cleanText(title).replace(/\s*\|\s*LinkedIn.*$/i, "").trim();
  const parts = cleanedTitle.split(/\s+[-–|]\s+/);
  const name = safeSlice((parts[0] ?? "").trim(), 80);
  if (!name || name.length < 2 || /\d/.test(name)) return null;

  let role = (parts[1] ?? "").trim();
  if (!role) {
    const roleMatch = snippet.match(/\b(Co-?[Ff]ounder|Founder|CTO|CEO|Chief Technology Officer|Head of Engineering|VP Engineering)\b[^.,;\n]{0,40}/i);
    role = roleMatch ? roleMatch[0].trim() : "Founder";
  }

  return {
    name,
    role: safeSlice(cleanText(role), 100),
    linkedinUrl: link.split("?")[0],
  };
}

export async function discoverFoundersForStartup(
  repo: StartupsRepository,
  startup: StartupRecord,
  opts: {
    searchProvider?: SearchProvider;
    hunterDomainSearch?: typeof domainSearch;
    fetcher?: typeof safeFetch;
    env?: NodeJS.ProcessEnv;
  } = {}
): Promise<FindFoundersResult> {
  const env = opts.env ?? process.env;
  const domain = startup.website ? normalizeDomain(startup.website) : null;
  const existingKeys = new Set(
    startup.contacts.map((c) => (c.email ? c.email.toLowerCase() : c.name.toLowerCase()))
  );
  const added: StartupContact[] = [];
  const sources: string[] = [];

  const maybeAdd = async (candidate: {
    name: string;
    role: string;
    email: string | null;
    linkedinUrl: string | null;
    verified: boolean;
  }) => {
    const key = candidate.email ? candidate.email.toLowerCase() : candidate.name.toLowerCase();
    if (!key || existingKeys.has(key)) return;
    existingKeys.add(key);
    const saved = await repo.addContact({
      startupId: startup.id,
      name: candidate.name,
      role: candidate.role,
      email: candidate.email,
      linkedinUrl: candidate.linkedinUrl,
      verified: candidate.verified,
    });
    added.push(saved);
  };

  // 1. Hunter.io Domain Search (if configured and website domain known)
  if (domain && (opts.hunterDomainSearch || hasHunterKey(env))) {
    try {
      const hunterFn = opts.hunterDomainSearch ?? domainSearch;
      const res = await hunterFn(domain, { limit: 5, env });
      if (res.ok && res.data && res.data.length > 0) {
        for (const c of res.data) {
          const fullName = [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.email.split("@")[0];
          await maybeAdd({
            name: fullName,
            role: c.position || c.department || "Team",
            email: c.email,
            linkedinUrl: c.linkedin,
            verified: c.verification === "valid" || c.sources > 0,
          });
        }
        sources.push("Hunter domain search");
      }
    } catch {
      // Non-fatal
    }
  }

  // 2. Serper / Tavily LinkedIn Founder Search (if configured)
  const provider = opts.searchProvider ?? getActiveSearchProvider();
  if (provider.isConfigured()) {
    try {
      const results = await provider.search(
        `site:linkedin.com/in "${startup.name}" (founder OR "co-founder" OR CTO OR CEO)`
      );
      let foundCount = 0;
      for (const r of results.slice(0, 6)) {
        const parsed = parseFounderFromLinkedinResult(r.title, r.link, r.snippet);
        if (!parsed) continue;
        const firstLower = parsed.name.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "") || "";
        const guessedEmail = domain && firstLower ? `${firstLower}@${domain}` : null;
        await maybeAdd({
          name: parsed.name,
          role: parsed.role,
          email: guessedEmail,
          linkedinUrl: parsed.linkedinUrl,
          verified: false,
        });
        foundCount++;
      }
      if (foundCount > 0) sources.push(`Founder search (${provider.name})`);
    } catch {
      // Non-fatal
    }
  }

  // 3. Public website email scan (SSRF-safe)
  if (startup.website && domain && process.env.E2E_SEED !== "1") {
    const fetcher = opts.fetcher ?? safeFetch;
    const base = startup.website.replace(/\/+$/, "");
    const urls = [base, `${base}/about`, `${base}/contact`];
    const foundEmails = new Set<string>();

    for (const url of urls) {
      try {
        const res = await fetcher(url, { timeoutMs: 4000, maxBytes: 200_000 });
        if (!res.ok || !res.body) continue;
        const matches = res.body.match(EMAIL_REGEX) ?? [];
        for (const rawEmail of matches) {
          const lower = rawEmail.toLowerCase();
          if (GENERIC_IGNORE.test(lower)) continue;
          if (lower.endsWith(`@${domain}`) || /^(founders|founder|careers|jobs|hiring|hello|team)@/.test(lower)) {
            foundEmails.add(lower);
          }
        }
        if (foundEmails.size >= 3) break;
      } catch {
        // ignore unreachable subpages
      }
    }

    if (foundEmails.size > 0) {
      for (const email of Array.from(foundEmails).slice(0, 3)) {
        const local = email.split("@")[0];
        const label =
          local === "founders" || local === "founder"
            ? `${startup.name} Founders`
            : local === "careers" || local === "jobs" || local === "hiring"
            ? `${startup.name} Hiring Team`
            : local.charAt(0).toUpperCase() + local.slice(1);
        await maybeAdd({
          name: label,
          role: local === "careers" || local === "jobs" || local === "hiring" ? "Hiring" : "Founding Team",
          email,
          linkedinUrl: null,
          verified: true,
        });
      }
      sources.push("Website contact scan");
    }
  }

  const note =
    added.length > 0
      ? `Found ${added.length} contact(s) via ${sources.join(" + ")}.`
      : "No new public contacts found automatically. You can add a founder manually with + Add person.";

  return { added, sources, note };
}
