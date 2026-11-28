import { SearchResultItem } from "./provider";

export interface ParsedSearchResult {
  company: string;
  title: string;
  location: string;
  url: string;
  description: string;
  postedAt?: string;
}

/**
 * Strips tracking parameters (utm_*, ref, trk, trackingId, etc.) from candidate job URLs.
 */
export function stripTrackingParams(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const trackingKeys = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "refid",
      "trackingid",
      "trk",
      "position",
      "pagenum",
      "currentjobid",
      "f_al",
      "origin",
      "source",
    ];

    for (const key of Array.from(parsed.searchParams.keys())) {
      if (trackingKeys.includes(key.toLowerCase()) || key.toLowerCase().startsWith("utm_")) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Extracts company, role, and location hints from search result title and snippet.
 * Common patterns:
 * - "Google hiring Software Engineer in Bengaluru, Karnataka, India | LinkedIn"
 * - "Stripe is hiring Software Engineer, Backend - Remote | Wellfound"
 * - "Frontend Developer Job Opening at Razorpay in Bangalore | Naukri.com"
 * - "Senior Software Engineer - Razorpay - Bangalore | Instahyre"
 * - "Role at Company - Location"
 */
export function parseSearchResult(item: SearchResultItem): ParsedSearchResult | null {
  if (!item.title || !item.link) return null;

  const cleanUrl = stripTrackingParams(item.link);

  // Clean title: remove trailing board branding like "| LinkedIn", "| Wellfound", "- Naukri.com"
  const cleanTitle = item.title
    .replace(
      new RegExp(
        "\\s*[|\\-\\u2013\\u2014]\\s*(?:LinkedIn|Wellfound|AngelList|Naukri(?:\\.com)?|Instahyre|Cutshort|Unstop|Internshala|Foundit|Hirist|Work at a Startup|Remote OK)\\s*$",
        "i"
      ),
      ""
    )
    .trim();

  let company = "";
  let role = "";
  let location = "Remote / India";

  // Pattern 1: "<Company> hiring <Role> in <Location>" or "<Company> is hiring <Role> in <Location>"
  const hiringInMatch = cleanTitle.match(/^(.+?)\s+(?:is\s+)?hiring\s+(.+?)\s+in\s+(.+)$/i);
  if (hiringInMatch) {
    company = hiringInMatch[1].trim();
    role = hiringInMatch[2].trim();
    location = hiringInMatch[3].trim();
  } else {
    // Pattern 2: "<Company> hiring <Role>"
    const hiringMatch = cleanTitle.match(/^(.+?)\s+(?:is\s+)?hiring\s+(.+)$/i);
    if (hiringMatch) {
      company = hiringMatch[1].trim();
      role = hiringMatch[2].trim();
    } else {
      // Pattern 3: "<Role> (?:at|@)\s+<Company>(?:\s+in\s+<Location>)?"
      const atMatch = cleanTitle.match(/^(.+?)\s+(?:at|@)\s+(.+?)(?:\s+(?:in|–|-)\s+(.+))?$/i);
      if (atMatch) {
        role = atMatch[1].trim();
        company = atMatch[2].trim();
        if (atMatch[3]) location = atMatch[3].trim();
      } else {
        // Pattern 4: Parts separated by hyphen/dash/colon
        const parts = cleanTitle.split(new RegExp("\\s*[-|:\\u2013\\u2014]\\s*")).filter(Boolean);
        if (parts.length >= 2) {
          const part0 = parts[0].trim();
          const part1 = parts[1].trim();
          const isPart0Role = /\b(engineer|developer|intern|sde|frontend|backend|full\s*stack|ai|ml|analyst|associate)\b/i.test(part0);
          const isPart1Role = /\b(engineer|developer|intern|sde|frontend|backend|full\s*stack|ai|ml|analyst|associate)\b/i.test(part1);

          if (!isPart0Role && isPart1Role) {
            // "Company - Role - Location" (e.g. "Postman - Full Stack Engineer - Remote")
            company = part0;
            role = part1;
            if (parts[2]) location = parts[2].trim();
          } else {
            // "Role - Company - Location" (e.g. "Junior Python Engineer - Zerodha - Remote")
            role = part0;
            company = part1;
            if (parts[2]) location = parts[2].trim();
          }
        }
      }
    }
  }

  // If company or role could not be cleanly identified from title, try snippet
  if (!company || !role) {
    const snippetMatch = item.snippet.match(/([A-Z][A-Za-z0-9&.\s]{1,30})\s+is\s+hiring\s+(?:for\s+)?(?:a\s+)?([A-Za-z0-9\s/-]{3,40})/i);
    if (snippetMatch) {
      if (!company) company = snippetMatch[1].trim();
      if (!role) role = snippetMatch[2].trim();
    }
  }

  // Reject results where role or company is completely missing or looks like pure noise
  if (!company || !role || company.length < 2 || role.length < 2) {
    return null;
  }

  // Clean company name of noise prefixes
  company = company.replace(/^(?:Apply for|Looking for|Jobs at)\s+/i, "").trim();

  // Strip generic suffixes from role
  role = role.replace(/\s*(?:job opening|recruitment)\s*$/i, "").trim();
  if (/careers?\s*$/i.test(role) && !/early\s+career\s*$/i.test(role)) {
    role = role.replace(/\s*careers?\s*$/i, "").trim();
  }

  // Exclude non-job pages like Privacy Policy, Terms, About, Login, Sign in
  if (/\b(?:privacy policy|terms of service|terms & conditions|cookie policy|help center|login|sign in|sign up)\b/i.test(`${role} ${company}`)) {
    return null;
  }

  const description = item.snippet.trim() || `${role} at ${company}. See original post: ${cleanUrl}`;

  return {
    company,
    title: role,
    location,
    url: cleanUrl,
    description,
    postedAt: item.publishedAt,
  };
}
