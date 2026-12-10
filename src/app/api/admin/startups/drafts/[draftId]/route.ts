import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../../lib/startups/repository";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const PatchDraftSchema = z.object({
  subject: z.string().trim().max(160).nullable().optional(),
  body: z.string().trim().min(1).max(6000).optional(),
  recipient: z.string().trim().max(200).nullable().optional(),
  status: z.enum(["draft", "approved", "sent", "replied", "closed", "discarded"]).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ draftId: string }> }) {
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

  const parsed = PatchDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const { draftId } = await context.params;
  const repo = getStartupsRepository();
  const patch = {
    ...parsed.data,
    repliedAt: parsed.data.status === "replied" ? new Date().toISOString() : undefined,
  };
  const updated = await repo.updateDraft(draftId, patch);
  if (!updated) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }

  return NextResponse.json({ draft: updated }, { headers: NOINDEX_HEADERS });
}
