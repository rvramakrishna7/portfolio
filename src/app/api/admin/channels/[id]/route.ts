import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getJobsRepository } from "../../../../../lib/jobs/repository";
import { z } from "zod";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const PatchChannelSchema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Missing channel id" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const parsed = PatchChannelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload: enabled is required" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const repo = getJobsRepository();
  await repo.setChannelEnabled(id, parsed.data.enabled);

  return NextResponse.json({ success: true }, { headers: NOINDEX_HEADERS });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Missing channel id" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const repo = getJobsRepository();
  await repo.removeChannel(id);

  return NextResponse.json({ success: true }, { headers: NOINDEX_HEADERS });
}
