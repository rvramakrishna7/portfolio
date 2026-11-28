import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as getChannels, POST as postChannel, normalizeChannelUsername } from "./route";
import { PATCH as patchChannel, DELETE as deleteChannel } from "./[id]/route";
import { POST as importChannelsRoute } from "./import/route";
import { InMemoryJobsRepository, setTestJobsRepository } from "../../../../lib/jobs/repository";
import { createSessionToken } from "../../../../lib/admin/session";

describe("Channel API routes and normalization", () => {
  const secret = "test-admin-session-secret-at-least-32-chars-long-test-only";
  let repo: InMemoryJobsRepository;

  beforeEach(() => {
    process.env.ADMIN_SESSION_SECRET = secret;
    repo = new InMemoryJobsRepository();
    setTestJobsRepository(repo);
  });

  afterEach(() => {
    setTestJobsRepository(null);
  });

  function makeAuthHeaders(origin = "http://localhost:3000") {
    const token = createSessionToken(secret);
    return {
      cookie: `admin=${token}`,
      origin,
      "content-type": "application/json",
    };
  }

  describe("normalizeChannelUsername", () => {
    it("handles @name, name, and t.me URLs", () => {
      expect(normalizeChannelUsername("@internfreak")).toBe("internfreak");
      expect(normalizeChannelUsername("internfreak")).toBe("internfreak");
      expect(normalizeChannelUsername("https://t.me/internfreak")).toBe("internfreak");
      expect(normalizeChannelUsername("https://t.me/s/internfreak")).toBe("internfreak");
      expect(normalizeChannelUsername("t.me/s/internfreak")).toBe("internfreak");
      expect(normalizeChannelUsername("t.me/internfreak?before=100")).toBe("internfreak");
    });

    it("rejects invalid usernames", () => {
      expect(normalizeChannelUsername("")).toBeNull();
      expect(normalizeChannelUsername("ab")).toBeNull(); // < 3 chars
      expect(normalizeChannelUsername("invalid-user-with-dashes")).toBeNull(); // telegram usernames only allow _ and alphanumeric
      expect(normalizeChannelUsername("toolongusernameexceedingthetelegramlimitof32chars12345")).toBeNull();
    });
  });

  describe("API auth and origin guards", () => {
    it("GET /api/admin/channels rejects unauthenticated requests", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/channels");
      const res = await getChannels(req);
      expect(res.status).toBe(401);
    });

    it("POST /api/admin/channels rejects forbidden origin", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/channels", {
        method: "POST",
        headers: makeAuthHeaders("https://evil.attacker.com"),
        body: JSON.stringify({ username: "test_tech" }),
      });
      const res = await postChannel(req);
      expect(res.status).toBe(403);
    });

    it("POST /api/admin/channels/import rejects unauthenticated requests", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/channels/import", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      });
      const res = await importChannelsRoute(req);
      expect(res.status).toBe(401);
    });
  });

  describe("Channel CRUD workflow", () => {
    it("lists default channels, adds a new channel, enables/disables it, and removes it", async () => {
      // 1. GET channels
      const getReq = new NextRequest("http://localhost:3000/api/admin/channels", {
        headers: makeAuthHeaders(),
      });
      const getRes = await getChannels(getReq);
      expect(getRes.status).toBe(200);
      const getData = await getRes.json();
      expect(getData.channels.length).toBeGreaterThanOrEqual(14);

      // 2. POST new channel
      const postReq = new NextRequest("http://localhost:3000/api/admin/channels", {
        method: "POST",
        headers: makeAuthHeaders(),
        body: JSON.stringify({
          username: "@test_developer_jobs",
          title: "Test Developer Jobs",
          kind: "jobs",
        }),
      });
      const postRes = await postChannel(postReq);
      expect(postRes.status).toBe(201);
      const postData = await postRes.json();
      expect(postData.channel.username).toBe("test_developer_jobs");
      expect(postData.channel.enabled).toBe(true);

      const channelId = postData.channel.id;

      // 3. PATCH disable channel
      const patchReq = new NextRequest(`http://localhost:3000/api/admin/channels/${channelId}`, {
        method: "PATCH",
        headers: makeAuthHeaders(),
        body: JSON.stringify({ enabled: false }),
      });
      const patchRes = await patchChannel(patchReq, { params: Promise.resolve({ id: channelId }) });
      expect(patchRes.status).toBe(200);

      const verifyDisabled = (await repo.listChannels()).find((c) => c.id === channelId);
      expect(verifyDisabled?.enabled).toBe(false);

      // 4. DELETE channel
      const deleteReq = new NextRequest(`http://localhost:3000/api/admin/channels/${channelId}`, {
        method: "DELETE",
        headers: makeAuthHeaders(),
      });
      const deleteRes = await deleteChannel(deleteReq, { params: Promise.resolve({ id: channelId }) });
      expect(deleteRes.status).toBe(200);

      const verifyDeleted = (await repo.listChannels()).find((c) => c.id === channelId);
      expect(verifyDeleted).toBeUndefined();
    });
  });
});
