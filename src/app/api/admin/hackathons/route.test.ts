import { describe, it, expect, beforeEach } from "vitest";
import { GET } from "./route";
import { PATCH } from "./[id]/route";
import { InMemoryJobsRepository, setTestJobsRepository } from "../../../../lib/jobs/repository";
import { createSessionToken } from "../../../../lib/admin/session";

describe("API /api/admin/hackathons", () => {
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
    const req = new Request("http://localhost:3000/api/admin/hackathons");
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("returns qualified hackathons for authorized GET", async () => {
    await repo.upsertHackathon({
      source: "devpost",
      externalId: "hack-api-1",
      title: "API Test Hackathon",
      url: "https://apitest.devpost.com",
      qualifies: true,
      hasCash: true,
    });

    const req = new Request("http://localhost:3000/api/admin/hackathons?tab=qualified", {
      headers: makeAuthHeaders(),
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.hackathons.length).toBe(1);
    expect(json.hackathons[0].title).toBe("API Test Hackathon");
  });

  it("PATCH status requires valid origin and updates status", async () => {
    const upserted = await repo.upsertHackathon({
      source: "devpost",
      externalId: "hack-api-2",
      title: "Patch Hackathon",
      url: "https://patch.devpost.com",
      qualifies: true,
    });

    const badOriginReq = new Request(`http://localhost:3000/api/admin/hackathons/${upserted.hackathon.id}`, {
      method: "PATCH",
      headers: makeAuthHeaders("https://bad.com"),
      body: JSON.stringify({ status: "interested" }),
    });
    const badRes = await PATCH(badOriginReq, { params: Promise.resolve({ id: upserted.hackathon.id }) });
    expect(badRes.status).toBe(403);

    const goodReq = new Request(`http://localhost:3000/api/admin/hackathons/${upserted.hackathon.id}`, {
      method: "PATCH",
      headers: makeAuthHeaders(),
      body: JSON.stringify({ status: "interested" }),
    });
    const goodRes = await PATCH(goodReq, { params: Promise.resolve({ id: upserted.hackathon.id }) });
    expect(goodRes.status).toBe(200);

    const list = await repo.listHackathons({ tab: "saved" });
    expect(list.some((h) => h.id === upserted.hackathon.id && h.status === "interested")).toBe(true);
  });
});
