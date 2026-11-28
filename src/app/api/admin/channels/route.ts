import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../lib/admin/require-admin";
import { verifyAdminOrigin } from "../../../../lib/admin/origin";
import { getJobsRepository } from "../../../../lib/jobs/repository";
import { z } from "zod";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex, nofollow" };

export function normalizeChannelUsername(input: string): string | null {
  if (!input || typeof input !== "string") return null;
  let clean = input.trim();
  clean = clean.replace(/^(?:https?:\/\/)?(?:www\.)?t\.me\/(?:s\/)?/i, "");
  clean = clean.replace(/^@/, "");
  clean = clean.split(/[/?#]/)[0].trim();
  if (!/^[a-zA-Z0-9_]{3,32}$/.test(clean)) {
    return null;
  }
  return clean;
}

const PostChannelSchema = z.object({
  username: z.string().min(1),
  kind: z.enum(["jobs", "hackathons"]).optional().default("jobs"),
  title: z.string().optional(),
});

export async function GET(req: Request) {
  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  const url = new URL(req.url);
  const kindParam = url.searchParams.get("kind");
  const kind = kindParam === "jobs" || kindParam === "hackathons" ? kindParam : undefined;

  const repo = getJobsRepository();
  const channels = await repo.listChannels(kind);

  return NextResponse.json({ channels }, { headers: NOINDEX_HEADERS });
}

export async function POST(req: Request) {
  if (!verifyAdminOrigin(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NOINDEX_HEADERS });
  }

  const { errorResponse } = requireAdminApi(req);
  if (errorResponse) return errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NOINDEX_HEADERS });
  }

  const parsed = PostChannelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload", details: parsed.error.issues },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const normalizedUsername = normalizeChannelUsername(parsed.data.username);
  if (!normalizedUsername) {
    return NextResponse.json(
      { error: "Invalid Telegram username. Must be 3-32 characters (letters, numbers, underscores), @name, or a t.me link." },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const repo = getJobsRepository();
  const channel = await repo.addChannel({
    username: normalizedUsername,
    kind: parsed.data.kind,
    title: parsed.data.title,
  });

  return NextResponse.json({ channel }, { status: 201, headers: NOINDEX_HEADERS });
}
