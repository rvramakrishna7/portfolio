import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../../lib/startups/repository";
import { readStartupWebsite } from "../../../../../../lib/startups/site-reader";
import { buildDmMessages, generateStartupEmailDraft } from "../../../../../../lib/startups/draft";
import { generateTrackCode } from "../../../../../../lib/jobs/repository";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const DraftRequestSchema = z.object({
  contactId: z.string().trim().min(1).optional(),
  wholeTeam: z.boolean().optional(),
  kind: z.enum(["email", "dm"]).default("email"),
  roleTarget: z.string().trim().max(120).optional(),
  templateKey: z.enum(["three_highlights", "followup_day4", "followup_day7"]).default("three_highlights"),
  originalSubject: z.string().trim().max(160).optional(),
  recentUpdate: z.string().trim().max(300).optional(),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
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

  const parsed = DraftRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const { id } = await context.params;
  const repo = getStartupsRepository();
  const startup = await repo.getStartupById(id);
  if (!startup) {
    return NextResponse.json({ error: "Startup not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }

  const roleTarget = parsed.data.roleTarget?.trim() || "Engineering";

  if (parsed.data.kind === "dm") {
    const contact =
      startup.contacts.find((c) => c.id === parsed.data.contactId) ?? startup.contacts[0];
    if (!contact) {
      return NextResponse.json({ error: "No contact found for this startup" }, { status: 404, headers: NOINDEX_HEADERS });
    }
    const dmOptions = buildDmMessages(startup, contact, roleTarget);
    return NextResponse.json({ contact, dmOptions }, { headers: NOINDEX_HEADERS });
  }

  const targets = parsed.data.wholeTeam
    ? startup.contacts
    : startup.contacts.filter((c) => c.id === parsed.data.contactId);

  if (targets.length === 0) {
    return NextResponse.json({ error: "Contact not found for this startup" }, { status: 404, headers: NOINDEX_HEADERS });
  }

  const siteRead = await readStartupWebsite(startup.website, startup.description);
  const threadStep =
    parsed.data.templateKey === "followup_day7" ? 7 : parsed.data.templateKey === "followup_day4" ? 4 : 0;

  const createdDrafts = [];
  for (const contact of targets) {
    const generated = await generateStartupEmailDraft({
      startup,
      contact,
      roleTarget,
      templateKey: parsed.data.templateKey,
      siteSnippet: siteRead.snippet,
      siteReadOk: siteRead.ok,
      originalSubject: parsed.data.originalSubject,
      recentUpdate: parsed.data.recentUpdate,
    });

    const saved = await repo.createDraft({
      startupId: startup.id,
      contactId: contact.id,
      kind: "email",
      templateKey: parsed.data.templateKey,
      roleTarget,
      subject: generated.subject,
      body: generated.body,
      status: "draft",
      threadStep,
      recipient: contact.email,
      sourcesUsed: generated.sourcesUsed,
      trackCode: generateTrackCode(),
    });
    createdDrafts.push(saved);
  }

  return NextResponse.json(
    {
      draft: createdDrafts[0],
      drafts: createdDrafts,
      siteReadOk: siteRead.ok,
    },
    { status: 201, headers: NOINDEX_HEADERS }
  );
}
