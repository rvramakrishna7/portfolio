import { safeFetch } from "../inbound/safe-fetch";
import { cleanText, safeSlice } from "../text/sanitize";

export interface SiteReadResult {
  ok: boolean;
  title: string;
  snippet: string;
}

function stripHtmlToPlainText(html: string): string {
  const withoutScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ");
  const text = withoutScripts
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  return cleanText(text);
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return "";
  return safeSlice(cleanText(match[1].replace(/\s+/g, " ").trim()), 140);
}

function extractMetaDescription(html: string): string {
  const match =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  if (!match) return "";
  return safeSlice(cleanText(match[1].replace(/\s+/g, " ").trim()), 320);
}

export async function readStartupWebsite(
  website: string | null | undefined,
  fallbackDescription: string,
  fetcher: typeof safeFetch = safeFetch
): Promise<SiteReadResult> {
  const fallback = safeSlice(cleanText(fallbackDescription || "").trim(), 1200);
  if (!website || !website.trim() || process.env.E2E_SEED === "1") {
    return { ok: false, title: "", snippet: fallback };
  }

  try {
    const res = await fetcher(website.trim(), { timeoutMs: 5000, maxBytes: 250_000 });
    if (!res.ok || !res.body) {
      return { ok: false, title: "", snippet: fallback };
    }
    const title = extractTitle(res.body);
    const metaDesc = extractMetaDescription(res.body);
    const bodyText = stripHtmlToPlainText(res.body);
    const combined = [title, metaDesc, bodyText].filter(Boolean).join(" | ");
    return {
      ok: true,
      title,
      snippet: safeSlice(combined || fallback, 2200),
    };
  } catch {
    return { ok: false, title: "", snippet: fallback };
  }
}
