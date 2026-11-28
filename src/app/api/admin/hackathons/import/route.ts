import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getJobsRepository } from "../../../../../lib/jobs/repository";
import { importHackathons } from "../../../../../lib/hackathons/import";

export const maxDuration = 60;
const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export async function POST(req: Request) {
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  try {
    const repo = getJobsRepository();
    const result = await importHackathons({
      repo,
      budgetMs: 50000,
    });

    return NextResponse.json({ success: true, ...result }, { headers: NOINDEX_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Hackathon import failed" },
      { status: 500, headers: NOINDEX_HEADERS }
    );
  }
}
