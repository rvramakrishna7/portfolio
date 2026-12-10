import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../../lib/startups/repository";
import { runDueStartupFollowups } from "../../../../../../lib/startups/followups";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const RunSchema = z
  .object({
    autoSend: z.boolean().optional(),
  })
  .optional();

export async function POST(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  let body: unknown = undefined;
  try {
    const text = await req.text();
    if (text.trim()) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const parsed = RunSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const repo = getStartupsRepository();
  const result = await runDueStartupFollowups(repo, {
    autoSend: Boolean(parsed.data?.autoSend),
  });
  return NextResponse.json(result, { headers: NOINDEX_HEADERS });
}
