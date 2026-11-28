import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../lib/admin/require-admin";
import { getJobsRepository } from "../../../../lib/jobs/repository";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export async function GET(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const url = new URL(req.url);
  const tabParam = url.searchParams.get("tab");
  const tab = tabParam === "unsure" || tabParam === "not_for_you" || tabParam === "saved" || tabParam === "all" ? tabParam : "qualified";
  const includeExpired = url.searchParams.get("includeExpired") === "true";

  const repo = getJobsRepository();
  const hackathons = await repo.listHackathons({ tab, includeExpired });

  return NextResponse.json({ hackathons }, { headers: NOINDEX_HEADERS });
}
