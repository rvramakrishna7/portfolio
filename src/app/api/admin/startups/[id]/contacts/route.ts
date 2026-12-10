import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../../../lib/startups/repository";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const AddContactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(120).optional(),
  email: z.string().trim().max(200).nullable().optional(),
  linkedinUrl: z.string().trim().max(300).nullable().optional(),
  xUrl: z.string().trim().max(300).nullable().optional(),
  verified: z.boolean().optional(),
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

  const parsed = AddContactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const { id } = await context.params;
  const repo = getStartupsRepository();
  const startup = await repo.getStartupById(id);
  if (!startup) {
    return NextResponse.json({ error: "Startup not found" }, { status: 404, headers: NOINDEX_HEADERS });
  }

  const contact = await repo.addContact({
    startupId: id,
    ...parsed.data,
  });

  return NextResponse.json({ contact }, { status: 201, headers: NOINDEX_HEADERS });
}
