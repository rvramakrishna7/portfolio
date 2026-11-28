/**
 * Robust loose date parsing for search providers (Serper, Tavily, Google, Devpost, etc.)
 * Safely parses relative times ("12 hours ago", "3 days ago", "yesterday", "just now"),
 * natural dates ("Nov 21, 2026", "21 Nov 2026", "Nov 21"), and ISO strings into ISO UTC format.
 */

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

/**
 * Parses free-form or relative dates into an ISO 8601 string.
 * Returns null if the date cannot be reliably parsed.
 */
export function parseLooseDate(input?: string | null, now = Date.now()): string | null {
  if (!input || typeof input !== "string") {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  // 1. Direct standard Date parse (ISO strings or full standard RFC strings)
  if (/^\d{4}-\d{2}-\d{2}(?:T|\s).*/.test(trimmed)) {
    const directTime = Date.parse(trimmed);
    if (!isNaN(directTime)) {
      return new Date(directTime).toISOString();
    }
  }

  const lower = trimmed.toLowerCase();

  // 2. Immediate relative words
  if (lower === "just now" || lower === "today") {
    return new Date(now).toISOString();
  }
  if (lower === "yesterday") {
    return new Date(now - 24 * 60 * 60 * 1000).toISOString();
  }

  // 3. "N minutes/hours/days/weeks/months/years ago"
  const agoMatch = lower.match(/^(\d+)\+?\s*(min|minute|hour|hr|day|d|week|wk|month|year)s?\s*ago$/);
  if (agoMatch) {
    const val = parseInt(agoMatch[1], 10);
    const unit = agoMatch[2];
    let offsetMs = 0;
    if (unit.startsWith("min")) {
      offsetMs = val * 60 * 1000;
    } else if (unit.startsWith("h")) {
      offsetMs = val * 60 * 60 * 1000;
    } else if (unit === "d" || unit.startsWith("day")) {
      offsetMs = val * 24 * 60 * 60 * 1000;
    } else if (unit.startsWith("w")) {
      offsetMs = val * 7 * 24 * 60 * 60 * 1000;
    } else if (unit.startsWith("month")) {
      offsetMs = val * 30 * 24 * 60 * 60 * 1000;
    } else if (unit.startsWith("year")) {
      offsetMs = val * 365 * 24 * 60 * 60 * 1000;
    }
    return new Date(now - offsetMs).toISOString();
  }

  // 4. "Posted N days ago" or similar prefixes
  const postedAgoMatch = lower.match(/posted\s+(\d+)\+?\s*(min|minute|hour|hr|day|d|week|wk|month|year)s?\s*ago/);
  if (postedAgoMatch) {
    return parseLooseDate(`${postedAgoMatch[1]} ${postedAgoMatch[2]}s ago`, now);
  }

  // 5. "Month Day, Year" e.g. "Nov 21, 2026" or "November 21 2026"
  const mdyMatch = lower.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?$/);
  if (mdyMatch && MONTHS[mdyMatch[1]] !== undefined) {
    const month = MONTHS[mdyMatch[1]];
    const day = parseInt(mdyMatch[2], 10);
    const year = mdyMatch[3] ? parseInt(mdyMatch[3], 10) : new Date(now).getUTCFullYear();
    const d = new Date(Date.UTC(year, month, day, 12, 0, 0));
    if (!isNaN(d.getTime())) {
      return d.toISOString();
    }
  }

  // 6. "Day Month Year" e.g. "21 Nov 2026" or "21 November"
  const dmyMatch = lower.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+),?\s*(\d{4})?$/);
  if (dmyMatch && MONTHS[dmyMatch[2]] !== undefined) {
    const day = parseInt(dmyMatch[1], 10);
    const month = MONTHS[dmyMatch[2]];
    const year = dmyMatch[3] ? parseInt(dmyMatch[3], 10) : new Date(now).getUTCFullYear();
    const d = new Date(Date.UTC(year, month, day, 12, 0, 0));
    if (!isNaN(d.getTime())) {
      return d.toISOString();
    }
  }

  // 7. General fallback Date.parse
  const parsedTs = Date.parse(trimmed);
  if (!isNaN(parsedTs)) {
    return new Date(parsedTs).toISOString();
  }

  return null;
}

/**
 * Returns ISO string if valid, otherwise null. Safe for PostgreSQL TIMESTAMPTZ columns.
 */
export function toIsoOrNull(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  if (typeof val === "string") {
    return parseLooseDate(val);
  }
  return null;
}
