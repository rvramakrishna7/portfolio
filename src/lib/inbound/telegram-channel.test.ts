import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseChannelPage, fetchNewChannelPosts } from "./telegram-channel";

describe("telegram-channel parser with real fixtures", () => {
  const fixturesDir = path.resolve(__dirname, "__fixtures__");

  it("parses internfreak fixture with structured posts, links, and dates", () => {
    const html = fs.readFileSync(path.join(fixturesDir, "telegram-internfreak.html"), "utf8");
    const { posts, olderBeforeId } = parseChannelPage(html);

    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) {
      expect(post.id).toBeGreaterThan(0);
      expect(post.permalink).toMatch(/^https:\/\/t\.me\/internfreak\/\d+$/);
      expect(post.text.length).toBeGreaterThan(0);
      expect(post.postedAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
      expect(Array.isArray(post.links)).toBe(true);
    }

    // Older before ID should be extracted if present
    if (olderBeforeId !== null) {
      expect(typeof olderBeforeId).toBe("number");
    }
  });

  it("parses jobsandinternshipsupdates fixture correctly", () => {
    const html = fs.readFileSync(path.join(fixturesDir, "telegram-jobsandinternshipsupdates.html"), "utf8");
    const { posts } = parseChannelPage(html);

    expect(posts.length).toBeGreaterThan(0);
    const postWithLink = posts.find((p) => p.links.length > 0);
    expect(postWithLink).toBeDefined();
    expect(postWithLink?.links[0]).toMatch(/^https?:\/\//);
  });

  it("parses freshersdunia fixture correctly", () => {
    const html = fs.readFileSync(path.join(fixturesDir, "telegram-freshersdunia.html"), "utf8");
    const { posts } = parseChannelPage(html);

    expect(posts.length).toBeGreaterThan(0);
    const sample = posts[0];
    expect(sample.text).not.toContain("<br>");
    expect(sample.text).not.toContain("<div");
  });

  it("ignores media-only messages with no text", () => {
    const mediaOnlyHtml = `
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="testchan/999">
          <time datetime="2026-11-28T10:00:00Z"></time>
          <!-- only photo, no tgme_widget_message_text -->
          <div class="tgme_widget_message_photo_wrap"></div>
        </div>
      </div>
    `;
    const { posts } = parseChannelPage(mediaOnlyHtml);
    expect(posts).toEqual([]);
  });
});

describe("fetchNewChannelPosts cursor and pagination logic", () => {
  const mockDnsLookup = async () => [{ address: "93.184.216.34", family: 4 }];

  function makeMockPageHtml(channel: string, messageIds: number[], olderBeforeId?: number, date?: string): string {
    const dateStr = date || "2026-11-28T12:00:00Z";
    const moreWrap = olderBeforeId
      ? `<div class="tgme_widget_message_centered"><a href="/s/${channel}?before=${olderBeforeId}" data-before="${olderBeforeId}"></a></div>`
      : "";

    const messages = messageIds.map(
      (id) => `
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="${channel}/${id}">
          <time datetime="${dateStr}"></time>
          <div class="tgme_widget_message_text">Job title ${id} hiring at Company ${id} https://example.com/job/${id}</div>
        </div>
      </div>
    `
    );

    return moreWrap + messages.join("");
  }

  it("stops at cursor sinceId and marks reachedBoundary true", async () => {
    // Page 1 has posts 105, 104, 103, 102, 101. Cursor is 102.
    const fakeFetch: typeof fetch = async () => {
      const html = makeMockPageHtml("testchan", [105, 104, 103, 102, 101], 101);
      return new Response(html, { status: 200 });
    };

    const res = await fetchNewChannelPosts("testchan", {
      sinceId: 102,
      fetchFn: fakeFetch,
      dnsLookupFn: mockDnsLookup,
    });

    expect(res.posts.map((p) => p.id)).toEqual([105, 104, 103]);
    expect(res.highestId).toBe(105);
    expect(res.reachedBoundary).toBe(true);
  });

  it("stops at maxAgeDays when posts exceed cutoff", async () => {
    const oldDate = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const fakeFetch: typeof fetch = async () => {
      const html = makeMockPageHtml("testchan", [200, 199], 199, oldDate);
      return new Response(html, { status: 200 });
    };

    const res = await fetchNewChannelPosts("testchan", {
      sinceId: 0,
      maxAgeDays: 10,
      fetchFn: fakeFetch,
      dnsLookupFn: mockDnsLookup,
    });

    // Should stop because posts are older than 10 days
    expect(res.reachedBoundary).toBe(true);
    expect(res.posts.length).toBe(0);
  });

  it("stops early on deadline and marks reachedBoundary false so cursor stays", async () => {
    // If deadline is already passed, should fetch 0 or 1 page and return reachedBoundary = false
    const fakeFetch: typeof fetch = async () => {
      const html = makeMockPageHtml("testchan", [305, 304], 304);
      return new Response(html, { status: 200 });
    };

    const res = await fetchNewChannelPosts("testchan", {
      sinceId: 100,
      deadline: Date.now() - 1000, // expired deadline
      fetchFn: fakeFetch,
      dnsLookupFn: mockDnsLookup,
    });

    expect(res.reachedBoundary).toBe(false);
  });

  it("stops channel on HTTP 429 rate limit without retrying", async () => {
    let callCount = 0;
    const fakeFetch: typeof fetch = async () => {
      callCount++;
      return new Response("Too Many Requests", { status: 429 });
    };

    const res = await fetchNewChannelPosts("testchan", {
      fetchFn: fakeFetch,
      dnsLookupFn: mockDnsLookup,
    });

    expect(callCount).toBe(1);
    expect(res.error).toContain("429");
    expect(res.posts.length).toBe(0);
  });

  it("stops channel on HTTP 503 server error without retrying", async () => {
    let callCount = 0;
    const fakeFetch: typeof fetch = async () => {
      callCount++;
      return new Response("Service Unavailable", { status: 503 });
    };

    const res = await fetchNewChannelPosts("testchan", {
      fetchFn: fakeFetch,
      dnsLookupFn: mockDnsLookup,
    });

    expect(callCount).toBe(1);
    expect(res.error).toContain("503");
    expect(res.posts.length).toBe(0);
  });
});
