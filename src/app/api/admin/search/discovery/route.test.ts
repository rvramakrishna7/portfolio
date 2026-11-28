import { describe, it, expect, beforeEach } from "vitest";
import { GET, POST } from "./route";
import { InMemoryJobsRepository, setTestJobsRepository } from "../../../../../lib/jobs/repository";
import { createSessionToken } from "../../../../../lib/admin/session";

describe("API /api/admin/search/discovery", () => {
  const secret = "test-admin-session-secret-at-least-32-chars-long-test-only";
  let repo: InMemoryJobsRepository;

  beforeEach(() => {
    process.env.ADMIN_SESSION_SECRET = secret;
    repo = new InMemoryJobsRepository();
    setTestJobsRepository(repo);
  });

  function makeAuthHeaders(origin = "http://localhost:3000") {
    const token = createSessionToken(secret);
    return {
      cookie: `admin=${token}`,
      origin,
      "content-type": "application/json",
    };
  }

  it("requires authentication for GET", async () => {
    const req = new Request("http://localhost:3000/api/admin/search/discovery");
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("returns today's count and quota for authorized GET", async () => {
    await repo.recordSearchQueryRun(3);
    const req = new Request("http://localhost:3000/api/admin/search/discovery", {
      headers: makeAuthHeaders(),
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.countToday).toBe(3);
    expect(json.dailyQuota).toBe(20);
  });

  it("requires valid origin for POST", async () => {
    const req = new Request("http://localhost:3000/api/admin/search/discovery", {
      method: "POST",
      headers: makeAuthHeaders("https://malicious.origin.com"),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });
});
