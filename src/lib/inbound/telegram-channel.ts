import { safeFetch } from "./safe-fetch";
import { HostThrottler, globalThrottler } from "../net/throttle";

export interface ChannelPost {
  id: number;
  text: string;
  permalink: string;
  postedAt: string;
  links: string[];
}

export interface ParseChannelPageResult {
  posts: ChannelPost[];
  olderBeforeId: number | null;
}

export interface FetchNewChannelPostsOptions {
  sinceId?: number;
  maxAgeDays?: number;
  maxPages?: number;
  deadline?: number;
  fetchFn?: typeof fetch;
  dnsLookupFn?: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
  throttler?: HostThrottler;
}

export interface FetchNewChannelPostsResult {
  posts: ChannelPost[];
  highestId: number;
  reachedBoundary: boolean;
  pagesFetched: number;
  error?: string | null;
}

/**
 * Converts Telegram HTML formatted message text to plain text preserving line breaks
 * and extracting links.
 */
function cleanTelegramHtml(html: string): { text: string; links: string[] } {
  const links: string[] = [];
  const linkRegex = /<a\s+(?:[^>]*?\s+)?href=["']([^"']+)["'][^>]*>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    const href = linkMatch[1].trim();
    if (href && !links.includes(href)) {
      links.push(href);
    }
  }

  // Replace <br> and <p> with newlines
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<p[^>]*>/gi, "")
    // Remove all remaining HTML tags
    .replace(/<[^>]+>/g, "")
    // Decode common HTML entities
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    // Collapse multiple horizontal spaces but preserve line breaks
    .replace(/[^\S\r\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { text, links };
}

/**
 * Parses a Telegram public channel page (/s/<username>) into structured posts.
 */
export function parseChannelPage(html: string): ParseChannelPageResult {
  if (!html || !html.trim()) {
    return { posts: [], olderBeforeId: null };
  }

  // Extract olderBeforeId from `data-before="<id>"` or `?before=<id>`
  let olderBeforeId: number | null = null;
  const beforeMatch = html.match(/(?:data-before=["'](\d+)["']|[?&]before=(\d+))/);
  if (beforeMatch) {
    olderBeforeId = parseInt(beforeMatch[1] || beforeMatch[2], 10);
  }

  const posts: ChannelPost[] = [];

  // Match each message wrapper block: <div class="tgme_widget_message_wrap ...
  // Split on tgme_widget_message_wrap to process message blocks safely without regex backtracking
  const messageBlocks = html.split('<div class="tgme_widget_message_wrap');

  for (let i = 1; i < messageBlocks.length; i++) {
    const block = messageBlocks[i];

    // Extract data-post="<channel>/<id>"
    const postMatch = block.match(/data-post=["']([^"'/]+)\/(\d+)["']/);
    if (!postMatch) continue;

    const channel = postMatch[1];
    const id = parseInt(postMatch[2], 10);
    const permalink = `https://t.me/${channel}/${id}`;

    // Extract posted time from <time datetime="...">
    const timeMatch = block.match(/<time\s+(?:[^>]*?\s+)?datetime=["']([^"']+)["']/);
    const postedAt = timeMatch ? timeMatch[1] : new Date().toISOString();

    // Extract message text from tgme_widget_message_text
    const textBlockMatch = block.match(
      /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/
    );

    if (!textBlockMatch) {
      // Media-only or service post with no text -> ignore per spec
      continue;
    }

    const rawTextHtml = textBlockMatch[1];
    const { text, links } = cleanTelegramHtml(rawTextHtml);

    if (!text) {
      continue;
    }

    posts.push({
      id,
      text,
      permalink,
      postedAt,
      links,
    });
  }

  return { posts, olderBeforeId };
}

/**
 * Fetches new posts from a public Telegram channel backwards in time.
 * Stops at sinceId, maxAgeDays, maxPages, or deadline.
 * One request per second per host.
 */
export async function fetchNewChannelPosts(
  username: string,
  options?: FetchNewChannelPostsOptions
): Promise<FetchNewChannelPostsResult> {
  const sinceId = options?.sinceId ?? 0;
  const maxAgeDays = options?.maxAgeDays ?? 10;
  const maxPages = options?.maxPages ?? 15;
  const deadline = options?.deadline ?? Date.now() + 50000;
  const fetchFn = options?.fetchFn ?? fetch;
  const dnsLookupFn = options?.dnsLookupFn;
  const throttler = options?.throttler ?? globalThrottler;

  const cleanUser = username.replace(/^@/, "").trim();
  const cutoffTime = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;

  const collectedPosts: ChannelPost[] = [];
  const seenIds = new Set<number>();
  let highestId = sinceId;
  let reachedBoundary = false;
  let pagesFetched = 0;
  let nextBeforeId: number | null = null;
  let lastError: string | null = null;

  while (pagesFetched < maxPages) {
    if (Date.now() >= deadline) {
      break;
    }

    const canProceed = await throttler.throttle("t.me", { deadline });
    if (!canProceed) {
      break;
    }

    const url = nextBeforeId
      ? `https://t.me/s/${cleanUser}?before=${nextBeforeId}`
      : `https://t.me/s/${cleanUser}`;

    let html: string;
    try {
      const res = await safeFetch(url, {
        fetchFn,
        dnsLookupFn,
        headers: { "User-Agent": "RamakrishnaJobDesk/1.0 (personal use)" },
      });

      if (!res.ok) {
        lastError = `HTTP ${res.status || "error"}${res.error ? `: ${res.error}` : ""}`;
        break;
      }
      html = res.body;
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : "Fetch failed";
      break;
    }

    pagesFetched++;
    const { posts, olderBeforeId } = parseChannelPage(html);

    if (posts.length === 0) {
      // No more posts found
      reachedBoundary = true;
      break;
    }

    // Sort page posts descending by id (newest to oldest)
    const sortedPosts = [...posts].sort((a, b) => b.id - a.id);

    let hitBoundaryInPage = false;
    for (const post of sortedPosts) {
      if (post.id > highestId) {
        highestId = post.id;
      }

      if (post.id <= sinceId) {
        hitBoundaryInPage = true;
        reachedBoundary = true;
        break;
      }

      const postTime = new Date(post.postedAt).getTime();
      if (!isNaN(postTime) && postTime < cutoffTime) {
        hitBoundaryInPage = true;
        reachedBoundary = true;
        break;
      }

      if (!seenIds.has(post.id)) {
        seenIds.add(post.id);
        collectedPosts.push(post);
      }
    }

    if (hitBoundaryInPage || !olderBeforeId || olderBeforeId === nextBeforeId) {
      reachedBoundary = true;
      break;
    }

    nextBeforeId = olderBeforeId;
  }

  // Sort all collected posts descending by ID
  collectedPosts.sort((a, b) => b.id - a.id);

  return {
    posts: collectedPosts,
    highestId,
    reachedBoundary,
    pagesFetched,
    error: lastError,
  };
}
