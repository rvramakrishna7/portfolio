import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../../../lib/startups/repository";
import { sendStartupDraftEmail } from "../../../../../../../lib/startups/draft";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const SendBodySchema = z
  .object({
    subject: z.string().trim().max(160).optional(),
    body: z.string().trim().min(1).max(6000).optional(),
    recipient: z.string().trim().max(200).optional(),
    followupDays: z.number().int().min(0).max(14).optional(),
  })
  .optional();

export async function POST(req: Request, context: { params: Promise<{ draftId: string }> }) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  let rawBody: unknown = undefined;
  try {
    const text = await req.text();
    if (text.trim()) rawBody = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const parsed = SendBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const { draftId } = await context.params;
  const repo = getStartupsRepository();

  if (parsed.data && (parsed.data.subject || parsed.data.body || parsed.data.recipient)) {
    await repo.updateDraft(draftId, {
      subject: parsed.data.subject,
      body: parsed.data.body,
      recipient: parsed.data.recipient,
    });
  }

  const result = await sendStartupDraftEmail(repo, draftId, parsed.data?.followupDays ?? 4);
  if (!result.ok) {
    const status = result.code === "not_found" ? 404 : result.code === "daily_cap" ? 429 : 400;
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status, headers: NOINDEX_HEADERS }
    );
  }

  return NextResponse.json({ ok: true, draft: result.draft }, { headers: NOINDEX_HEADERS });
}
