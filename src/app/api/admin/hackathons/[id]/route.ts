import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../lib/admin/origin";
import { getJobsRepository } from "../../../../../lib/jobs/repository";
import { z } from "zod";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const PatchStatusSchema = z.object({
  status: z.enum(["new", "interested", "registered", "skipped", "done"]),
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
    return NextResponse.json({ error: "Missing hackathon id" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const parsed = PatchStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status value" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const repo = getJobsRepository();
  const ok = await repo.setHackathonStatus(id, parsed.data.status);
  if (!ok) {
    return NextResponse.json({ error: "Hackathon not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }

  return NextResponse.json({ success: true }, { headers: NOINDEX_HEADERS });
}
