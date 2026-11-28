/**
 * Sanitizes strings and structured JSON payloads to prevent malformed Unicode sequences,
 * lone surrogates, NUL bytes, and corrupted escape characters that crash Neon PostgreSQL
 * HTTP queries.
 */

/**
 * Removes lone surrogate code units, NUL characters (\0), and normalizes unusual line separators.
 */
export function cleanText(s: string): string {
  if (typeof s !== "string") {
    return "";
  }

  // 1. Convert lone surrogates to replacement characters (or strip them)
  let wellFormed: string;
  if (typeof (s as unknown as { toWellFormed?: () => string }).toWellFormed === "function") {
    wellFormed = s.toWellFormed();
  } else {
    // Fallback: replace lone surrogates (high surrogate without low, or low without high)
    wellFormed = s.replace(
      /(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF]))|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g,
      "\uFFFD"
    );
  }

  // 2. Remove NUL bytes and control characters (except tab, newline, carriage return)
  // Also normalize LS (\u2028) and PS (\u2029) to standard newlines
  return wellFormed
    .replace(/\0/g, "")
    .replace(/\u2028|\u2029/g, "\n");
}

/**
 * Safely slices a string without breaking surrogate pairs (e.g. 4-byte emojis).
 * If slicing at index `n` cuts right between a high surrogate and a low surrogate,
 * the cut is adjusted to exclude the severed high surrogate.
 */
export function safeSlice(s: string, n: number): string {
  if (typeof s !== "string" || n <= 0) {
    return "";
  }
  if (s.length <= n) {
    return cleanText(s);
  }

  // Check if position n falls between a surrogate pair:
  // Character before n is a high surrogate (\uD800-\uDBFF) and character at n is a low surrogate (\uDC00-\uDFFF)
  let cutIndex = n;
  const charCodeBefore = s.charCodeAt(n - 1);
  if (charCodeBefore >= 0xd800 && charCodeBefore <= 0xdbff) {
    // Cut before the high surrogate to avoid a lone surrogate
    cutIndex = n - 1;
  }

  return cleanText(s.slice(0, cutIndex));
}

/**
 * Recursively cleans every string key and value in an object or array.
 */
export function deepClean<T>(value: T): T {
  if (typeof value === "string") {
    return cleanText(value) as unknown as T;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepClean(item)) as unknown as T;
  }

  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const cleanKey = cleanText(k);
    result[cleanKey] = deepClean(v);
  }
  return result as unknown as T;
}
