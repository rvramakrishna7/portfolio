import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { getStartupsRepository } from "../../../../../lib/startups/repository";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export async function GET(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const url = new URL(req.url);
  const statusParam = url.searchParams.get("status");
  const statusFilter =
    statusParam === "replied" || statusParam === "waiting" || statusParam === "closed"
      ? statusParam
      : "all";

  const repo = getStartupsRepository();
  const inbox = await repo.listInbox(statusFilter);
  return NextResponse.json(inbox, { headers: NOINDEX_HEADERS });
}
