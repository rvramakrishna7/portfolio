import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getJobsRepository } from "../../../../../lib/jobs/repository";
import { runDailyJobSearch } from "../../../../../lib/search/search-runner";

export const maxDuration = 60;
const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export async function GET(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const repo = getJobsRepository();
  const countToday = await repo.countSearchQueriesToday();

  return NextResponse.json(
    {
      countToday,
      dailyQuota: 20,
      enabled: true,
    },
    { headers: NOINDEX_HEADERS }
  );
}

export async function POST(req: Request) {
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  try {
    const repo = getJobsRepository();
    const result = await runDailyJobSearch({
      repo,
      budgetMs: 50000,
    });

    const countToday = await repo.countSearchQueriesToday();

    return NextResponse.json(
      {
        success: true,
        ...result,
        countToday,
      },
      { headers: NOINDEX_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Search discovery failed" },
      { status: 500, headers: NOINDEX_HEADERS }
    );
  }
}
