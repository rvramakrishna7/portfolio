import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../lib/startups/repository";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const PatchStartupSchema = z.object({
  name: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().max(1200).optional(),
  industry: z.string().trim().max(100).optional(),
  location: z.string().trim().max(100).optional(),
  teamSize: z.string().trim().max(40).optional(),
  stage: z.string().trim().max(60).optional(),
  raised: z.string().trim().max(60).optional(),
  lastFunded: z.string().trim().max(60).optional(),
  ycBatch: z.string().trim().max(40).optional(),
  hiring: z.boolean().optional(),
  verified: z.boolean().optional(),
  website: z.string().trim().max(300).nullable().optional(),
  linkedinUrl: z.string().trim().max(300).nullable().optional(),
  xUrl: z.string().trim().max(300).nullable().optional(),
  tags: z.array(z.string().trim().max(60)).max(20).optional(),
  collections: z.array(z.string().trim().max(60)).max(10).optional(),
});

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const repo = getStartupsRepository();
  const startup = await repo.getStartupById(id);
  if (!startup) {
    return NextResponse.json({ error: "Startup not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }
  return NextResponse.json({ startup }, { headers: NOINDEX_HEADERS });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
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

  const parsed = PatchStartupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const { id } = await context.params;
  const repo = getStartupsRepository();
  const updated = await repo.updateStartup(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Startup not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }
  return NextResponse.json({ startup: updated }, { headers: NOINDEX_HEADERS });
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const { id } = await context.params;
  const repo = getStartupsRepository();
  const deleted = await repo.deleteStartup(id);
  if (!deleted) {
    return NextResponse.json({ error: "Startup not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }
  return NextResponse.json({ ok: true }, { headers: NOINDEX_HEADERS });
}
