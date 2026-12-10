import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../lib/startups/repository";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const PrefsSchema = z.object({
  lookingFor: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  xHandle: z.string().trim().max(60).nullable().optional(),
});

export async function GET(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const repo = getStartupsRepository();
  const prefs = await repo.getPrefs();
  return NextResponse.json({ prefs }, { headers: NOINDEX_HEADERS });
}

export async function PATCH(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const parsed = PrefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const repo = getStartupsRepository();
  const prefs = await repo.updatePrefs(parsed.data);
  return NextResponse.json({ prefs }, { headers: NOINDEX_HEADERS });
}
