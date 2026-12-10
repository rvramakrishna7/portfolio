import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../lib/admin/origin";
import { getStartupsRepository } from "../../../../lib/startups/repository";
import { StartupSortKey } from "../../../../lib/startups/types";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

const ContactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(120).optional(),
  email: z.string().trim().max(200).nullable().optional(),
  linkedinUrl: z.string().trim().max(300).nullable().optional(),
  xUrl: z.string().trim().max(300).nullable().optional(),
  verified: z.boolean().optional(),
});

const CreateStartupSchema = z.object({
  name: z.string().trim().min(1).max(140),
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
  contacts: z.array(ContactSchema).max(20).optional(),
});

const BulkOrSingleSchema = z.union([
  CreateStartupSchema,
  z.object({ startups: z.array(CreateStartupSchema).min(1).max(100) }),
]);

const VALID_SORTS = new Set<StartupSortKey>(["for_you", "relevance", "latest", "oldest", "az", "za"]);

export async function GET(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const category = url.searchParams.get("category") ?? "All startups";
  const sortParam = url.searchParams.get("sort") ?? "for_you";
  const sort: StartupSortKey = VALID_SORTS.has(sortParam as StartupSortKey)
    ? (sortParam as StartupSortKey)
    : "for_you";

  const repo = getStartupsRepository();
  const result = await repo.listStartups({ q, category, sort });

  return NextResponse.json(result, { headers: NOINDEX_HEADERS });
}

export async function POST(req: Request) {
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

  const parsed = BulkOrSingleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const repo = getStartupsRepository();
  if ("startups" in parsed.data) {
    const created = [];
    for (const item of parsed.data.startups) {
      created.push(await repo.createStartup(item));
    }
    return NextResponse.json({ created, count: created.length }, { status: 201, headers: NOINDEX_HEADERS });
  }

  const startup = await repo.createStartup(parsed.data);
  return NextResponse.json({ startup }, { status: 201, headers: NOINDEX_HEADERS });
}
