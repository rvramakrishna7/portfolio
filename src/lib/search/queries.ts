import { GRAD_YEAR } from "../../config/job-profile";

export interface SearchQueryItem {
  id: string;
  query: string;
  targetSite: string;
}

export const SEARCH_QUERY_CATALOG: SearchQueryItem[] = [
  // 1. LinkedIn jobs view
  {
    id: "li-jobs-fullstack-ai",
    query: `site:linkedin.com/jobs/view ("full stack" OR "AI engineer" OR "software engineer") fresher remote India`,
    targetSite: "linkedin.com",
  },
  {
    id: "li-jobs-grad-junior",
    query: `site:linkedin.com/jobs/view ("software developer" OR "backend" OR "frontend") (${GRAD_YEAR} OR "entry level" OR "junior") remote India`,
    targetSite: "linkedin.com",
  },
  // 2. LinkedIn posts hiring
  {
    id: "li-posts-hiring-fresher",
    query: `site:linkedin.com/posts hiring ("fresher" OR "graduates" OR "${GRAD_YEAR}") ("full stack" OR "AI" OR "python") remote India`,
    targetSite: "linkedin.com",
  },
  {
    id: "li-posts-hiring-intern-sde",
    query: `site:linkedin.com/posts ("we are hiring" OR "looking for") ("software engineer" OR "SDE intern") (${GRAD_YEAR} OR "freshers")`,
    targetSite: "linkedin.com",
  },
  // 3. Other target job boards
  {
    id: "naukri-fresher-sde",
    query: `site:naukri.com ("software engineer" OR "developer") ("0-1 years" OR "fresher") (remote OR Bangalore OR Mumbai OR Pune)`,
    targetSite: "naukri.com",
  },
  {
    id: "wellfound-early-stage",
    query: `site:wellfound.com/jobs ("software engineer" OR "full stack" OR "AI") ("junior" OR "fresher" OR "0 years") India`,
    targetSite: "wellfound.com",
  },
  {
    id: "instahyre-entry-dev",
    query: `site:instahyre.com/job ("software engineer" OR "full stack") ("0-1" OR "fresher")`,
    targetSite: "instahyre.com",
  },
  {
    id: "cutshort-junior-eng",
    query: `site:cutshort.io/job ("software developer" OR "full stack" OR "AI") ("fresher" OR "0-1 years")`,
    targetSite: "cutshort.io",
  },
  {
    id: "unstop-jobs-freshers",
    query: `site:unstop.com/jobs ("software engineer" OR "developer" OR "AI") (${GRAD_YEAR} OR "freshers")`,
    targetSite: "unstop.com",
  },
  {
    id: "internshala-fresher-jobs",
    query: `site:internshala.com/job ("software development" OR "full stack" OR "python") fresher`,
    targetSite: "internshala.com",
  },
  {
    id: "foundit-entry-sde",
    query: `site:foundit.in ("software engineer" OR "junior developer") ("fresher" OR "0-1 years")`,
    targetSite: "foundit.in",
  },
  {
    id: "hirist-fresher-tech",
    query: `site:hirist.tech ("software engineer" OR "backend" OR "fullstack") ("0-1" OR "fresher")`,
    targetSite: "hirist.tech",
  },
  {
    id: "workatastartup-early",
    query: `site:workatastartup.com ("software engineer" OR "full stack") (India OR remote)`,
    targetSite: "workatastartup.com",
  },
  {
    id: "remoteok-junior-tech",
    query: `site:remoteok.com ("software engineer" OR "developer") ("junior" OR "entry level")`,
    targetSite: "remoteok.com",
  },
];

/**
 * Gets the queries to run today based on rotation offset.
 * Wraps around the catalog to cover different queries each day while respecting daily limit.
 */
export function getRotatedSearchQueries(dayOffset = 0, limit = 5): SearchQueryItem[] {
  const total = SEARCH_QUERY_CATALOG.length;
  if (total === 0 || limit <= 0) return [];

  const startIndex = (dayOffset * limit) % total;
  const selected: SearchQueryItem[] = [];

  for (let i = 0; i < Math.min(limit, total); i++) {
    const idx = (startIndex + i) % total;
    selected.push(SEARCH_QUERY_CATALOG[idx]);
  }

  return selected;
}
