import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../lib/startups/repository";
import { discoverStartupsForProfile } from "../../../../../lib/startups/discover";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export async function POST(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const repo = getStartupsRepository();
  const result = await discoverStartupsForProfile(repo, { limit: 40 });
  return NextResponse.json(result, { headers: NOINDEX_HEADERS });
}
