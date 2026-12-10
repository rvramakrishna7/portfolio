import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../../lib/startups/repository";
import { discoverFoundersForStartup } from "../../../../../../lib/startups/find-founders";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const { id } = await context.params;
  const repo = getStartupsRepository();
  const startup = await repo.getStartupById(id);
  if (!startup) {
    return NextResponse.json({ error: "Startup not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }

  const result = await discoverFoundersForStartup(repo, startup);
  const updated = await repo.getStartupById(id);
  return NextResponse.json({ ...result, startup: updated }, { headers: NOINDEX_HEADERS });
}
