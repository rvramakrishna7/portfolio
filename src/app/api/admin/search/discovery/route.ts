import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getJobsRepository } from "../../../../../lib/jobs/repository";
import { runDailyJobSearch } from "../../../../../lib/search/search-runner";
import { getActiveSearchProvider } from "../../../../../lib/search/provider";

export const maxDuration = 60;
const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export async function GET(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const repo = getJobsRepository();
  const provider = getActiveSearchProvider();
  const countToday = await repo.countSearchQueriesToday();

  const configuredQuota = Number(process.env.SEARCH_DAILY_QUOTA);
  const dailyQuota = !isNaN(configuredQuota) && configuredQuota > 0 ? Math.min(80, Math.max(1, configuredQuota)) : 20;

  let creditsLeft: number | null = null;
  let allowanceType: "lifetime" | "monthly" | "none" = "none";
  let totalAllowance: number | null = null;

  if (provider.name === "serper") {
    allowanceType = "lifetime";
    totalAllowance = 2500;
    const lifetimeUsed = await repo.countSearchQueriesLifetime();
    creditsLeft = Math.max(0, totalAllowance - lifetimeUsed);
  } else if (provider.name === "tavily") {
    allowanceType = "monthly";
    totalAllowance = 1000;
    const monthlyUsed = await repo.countSearchQueriesThisMonth();
    creditsLeft = Math.max(0, totalAllowance - monthlyUsed);
  }

  return NextResponse.json(
    {
      countToday,
      dailyQuota,
      enabled: provider.isConfigured(),
      providerName: provider.name,
      creditsLeft,
      allowanceType,
      totalAllowance,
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
    const provider = getActiveSearchProvider();
    const result = await runDailyJobSearch({
      repo,
      provider,
      budgetMs: 50000,
    });

    const countToday = await repo.countSearchQueriesToday();

    return NextResponse.json(
      {
        success: true,
        ...result,
        countToday,
        providerName: provider.name,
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
