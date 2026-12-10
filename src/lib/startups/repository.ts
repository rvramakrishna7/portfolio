import crypto from "node:crypto";
import { getSql, hasDatabaseUrl } from "../db";
import { cleanText, safeSlice } from "../text/sanitize";
import {
  ALL_STARTUP_CATEGORIES,
  CreateContactInput,
  CreateStartupDraftInput,
  CreateStartupInput,
  ROLE_TO_VERTICALS,
  StartupContact,
  StartupDraft,
  StartupDraftStatus,
  StartupInboxResult,
  StartupListQuery,
  StartupListResult,
  StartupPrefs,
  StartupRecord,
  StartupSortKey,
  UpdateStartupDraftInput,
} from "./types";

export interface StartupsRepository {
  listStartups(query?: StartupListQuery): Promise<StartupListResult>;
  getStartupById(id: string): Promise<StartupRecord | null>;
  createStartup(input: CreateStartupInput): Promise<StartupRecord>;
  updateStartup(id: string, patch: Partial<CreateStartupInput>): Promise<StartupRecord | null>;
  deleteStartup(id: string): Promise<boolean>;
  addContact(input: CreateContactInput): Promise<StartupContact>;
  createDraft(input: CreateStartupDraftInput): Promise<StartupDraft>;
  getDraftById(id: string): Promise<StartupDraft | null>;
  updateDraft(id: string, patch: UpdateStartupDraftInput): Promise<StartupDraft | null>;
  listInbox(statusFilter?: "all" | "replied" | "waiting" | "closed"): Promise<StartupInboxResult>;
  countSentToday(sinceIso: string): Promise<number>;
  claimDraftForSend(id: string, followupDays?: number): Promise<StartupDraft | null>;
  unclaimDraftSend(id: string, previousStatus: StartupDraftStatus): Promise<void>;
  getPrefs(): Promise<StartupPrefs>;
  updatePrefs(patch: { lookingFor?: string[]; xHandle?: string | null }): Promise<StartupPrefs>;
}

export function slugifyStartupName(name: string): string {
  const base = cleanText(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return base || "startup";
}

function normalizeUrlOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = cleanText(value).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function normalizeStringArray(items: string[] | undefined): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = safeSlice(cleanText(String(raw ?? "")).trim(), 80);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

function computeForYouVerticals(lookingFor: string[]): Set<string> {
  const set = new Set<string>();
  for (const role of lookingFor) {
    const verts = ROLE_TO_VERTICALS[role] ?? [];
    for (const v of verts) set.add(v.toLowerCase());
  }
  return set;
}

function startupMatchesCategory(startup: StartupRecord, category: string): boolean {
  if (!category || category === "All startups") return true;
  const target = category.toLowerCase();
  if (target === "yc" && startup.ycBatch.trim().length > 0) return true;
  if (startup.collections.some((c) => c.toLowerCase() === target)) return true;
  if (startup.tags.some((t) => t.toLowerCase() === target)) return true;
  if (startup.industry.toLowerCase() === target) return true;
  return false;
}

function scoreStartupRelevance(startup: StartupRecord, query: string): number {
  if (!query) return 0;
  const q = query.toLowerCase();
  let score = 0;
  if (startup.name.toLowerCase() === q) score += 100;
  else if (startup.name.toLowerCase().includes(q)) score += 60;
  if (startup.tags.some((t) => t.toLowerCase().includes(q))) score += 35;
  if (startup.ycBatch.toLowerCase().includes(q)) score += 30;
  if (startup.location.toLowerCase().includes(q)) score += 20;
  if (startup.description.toLowerCase().includes(q)) score += 15;
  return score;
}

function scoreStartupForYou(startup: StartupRecord, preferredVerticals: Set<string>): number {
  let score = 0;
  for (const tag of startup.tags) {
    if (preferredVerticals.has(tag.toLowerCase())) score += 25;
  }
  if (startup.hiring) score += 15;
  if (startup.ycBatch) score += 10;
  if (startup.contacts.length > 0) score += 5;
  return score;
}

export function filterAndSortStartups(
  allStartups: StartupRecord[],
  prefs: StartupPrefs,
  query?: StartupListQuery
): StartupListResult {
  const q = cleanText(query?.q ?? "").trim();
  const qLower = q.toLowerCase();
  const category = cleanText(query?.category ?? "All startups").trim() || "All startups";
  const sort: StartupSortKey = query?.sort ?? "for_you";

  const categoryCounts: Record<string, number> = {};
  for (const cat of ALL_STARTUP_CATEGORIES) {
    categoryCounts[cat] = 0;
  }
  categoryCounts["All startups"] = allStartups.length;

  for (const s of allStartups) {
    for (const cat of ALL_STARTUP_CATEGORIES) {
      if (cat === "All startups") continue;
      if (startupMatchesCategory(s, cat)) {
        categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
      }
    }
  }

  let filtered = allStartups.filter((s) => startupMatchesCategory(s, category));
  if (qLower) {
    filtered = filtered.filter((s) => {
      const haystack = [
        s.name,
        s.description,
        s.industry,
        s.location,
        s.ycBatch,
        s.stage,
        ...s.tags,
        ...s.collections,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(qLower);
    });
  }

  const preferredVerticals = computeForYouVerticals(prefs.lookingFor);
  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case "az":
        return a.name.localeCompare(b.name);
      case "za":
        return b.name.localeCompare(a.name);
      case "oldest":
        return a.createdAt.localeCompare(b.createdAt);
      case "latest":
        return b.createdAt.localeCompare(a.createdAt);
      case "relevance": {
        const diff = scoreStartupRelevance(b, q) - scoreStartupRelevance(a, q);
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
      case "for_you":
      default: {
        const diff =
          scoreStartupForYou(b, preferredVerticals) - scoreStartupForYou(a, preferredVerticals);
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
    }
  });

  return {
    startups: sorted,
    total: sorted.length,
    categoryCounts,
    prefs,
  };
}

export function buildInboxResult(
  allDrafts: StartupDraft[],
  statusFilter: "all" | "replied" | "waiting" | "closed" = "all",
  now: Date = new Date()
): StartupInboxResult {
  const emailDrafts = allDrafts.filter((d) => d.kind === "email" && d.status !== "discarded");
  const sent = emailDrafts.filter((d) => d.sentAt !== null).length;
  const replied = emailDrafts.filter((d) => d.status === "replied").length;
  const waiting = emailDrafts.filter((d) => d.status === "sent").length;
  const closed = emailDrafts.filter((d) => d.status === "closed").length;
  const replyRate = sent > 0 ? Math.round((replied / sent) * 100) : 0;
  const followupsDue = emailDrafts.filter(
    (d) => d.status === "sent" && d.followupDueAt !== null && new Date(d.followupDueAt).getTime() <= now.getTime()
  ).length;

  let filtered = emailDrafts;
  if (statusFilter === "replied") {
    filtered = emailDrafts.filter((d) => d.status === "replied");
  } else if (statusFilter === "waiting") {
    filtered = emailDrafts.filter((d) => d.status === "sent" || d.status === "draft" || d.status === "approved");
  } else if (statusFilter === "closed") {
    filtered = emailDrafts.filter((d) => d.status === "closed");
  }

  const ordered = [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return {
    drafts: ordered,
    stats: { sent, replied, waiting, closed, replyRate, followupsDue },
  };
}

export class InMemoryStartupsRepository implements StartupsRepository {
  private startups = new Map<string, StartupRecord>();
  private contacts = new Map<string, StartupContact>();
  private drafts = new Map<string, StartupDraft>();
  private prefs: StartupPrefs = {
    lookingFor: ["Engineering", "Data & AI"],
    xHandle: null,
    updatedAt: new Date().toISOString(),
  };

  async listStartups(query?: StartupListQuery): Promise<StartupListResult> {
    const list = Array.from(this.startups.values()).map((s) => ({
      ...s,
      contacts: Array.from(this.contacts.values()).filter((c) => c.startupId === s.id),
    }));
    return filterAndSortStartups(list, this.prefs, query);
  }

  async getStartupById(id: string): Promise<StartupRecord | null> {
    const found = this.startups.get(id);
    if (!found) return null;
    return {
      ...found,
      contacts: Array.from(this.contacts.values()).filter((c) => c.startupId === found.id),
    };
  }

  async createStartup(input: CreateStartupInput): Promise<StartupRecord> {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const baseSlug = slugifyStartupName(input.name);
    let slug = baseSlug;
    let suffix = 2;
    while (Array.from(this.startups.values()).some((s) => s.slug === slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const record: StartupRecord = {
      id,
      slug,
      name: safeSlice(cleanText(input.name).trim(), 140),
      description: safeSlice(cleanText(input.description ?? "").trim(), 1200),
      industry: safeSlice(cleanText(input.industry ?? "").trim(), 100),
      location: safeSlice(cleanText(input.location ?? "").trim(), 100),
      teamSize: safeSlice(cleanText(input.teamSize ?? "").trim(), 40),
      stage: safeSlice(cleanText(input.stage ?? "").trim(), 60),
      raised: safeSlice(cleanText(input.raised ?? "").trim(), 60),
      lastFunded: safeSlice(cleanText(input.lastFunded ?? "").trim(), 60),
      ycBatch: safeSlice(cleanText(input.ycBatch ?? "").trim(), 40),
      hiring: Boolean(input.hiring),
      verified: Boolean(input.verified),
      website: normalizeUrlOrNull(input.website),
      linkedinUrl: normalizeUrlOrNull(input.linkedinUrl),
      xUrl: normalizeUrlOrNull(input.xUrl),
      tags: normalizeStringArray(input.tags),
      collections: normalizeStringArray(input.collections),
      createdAt: now,
      updatedAt: now,
      contacts: [],
    };
    this.startups.set(id, record);

    const createdContacts: StartupContact[] = [];
    for (const c of input.contacts ?? []) {
      if (!c.name?.trim()) continue;
      const contact = await this.addContact({
        startupId: id,
        name: c.name,
        role: c.role,
        email: c.email,
        linkedinUrl: c.linkedinUrl,
        xUrl: c.xUrl,
        verified: c.verified,
      });
      createdContacts.push(contact);
    }

    return { ...record, contacts: createdContacts };
  }

  async updateStartup(id: string, patch: Partial<CreateStartupInput>): Promise<StartupRecord | null> {
    const existing = this.startups.get(id);
    if (!existing) return null;
    const updated: StartupRecord = {
      ...existing,
      name: patch.name !== undefined ? safeSlice(cleanText(patch.name).trim(), 140) : existing.name,
      description:
        patch.description !== undefined
          ? safeSlice(cleanText(patch.description).trim(), 1200)
          : existing.description,
      industry: patch.industry !== undefined ? safeSlice(cleanText(patch.industry).trim(), 100) : existing.industry,
      location: patch.location !== undefined ? safeSlice(cleanText(patch.location).trim(), 100) : existing.location,
      teamSize: patch.teamSize !== undefined ? safeSlice(cleanText(patch.teamSize).trim(), 40) : existing.teamSize,
      stage: patch.stage !== undefined ? safeSlice(cleanText(patch.stage).trim(), 60) : existing.stage,
      raised: patch.raised !== undefined ? safeSlice(cleanText(patch.raised).trim(), 60) : existing.raised,
      lastFunded:
        patch.lastFunded !== undefined ? safeSlice(cleanText(patch.lastFunded).trim(), 60) : existing.lastFunded,
      ycBatch: patch.ycBatch !== undefined ? safeSlice(cleanText(patch.ycBatch).trim(), 40) : existing.ycBatch,
      hiring: patch.hiring !== undefined ? Boolean(patch.hiring) : existing.hiring,
      verified: patch.verified !== undefined ? Boolean(patch.verified) : existing.verified,
      website: patch.website !== undefined ? normalizeUrlOrNull(patch.website) : existing.website,
      linkedinUrl: patch.linkedinUrl !== undefined ? normalizeUrlOrNull(patch.linkedinUrl) : existing.linkedinUrl,
      xUrl: patch.xUrl !== undefined ? normalizeUrlOrNull(patch.xUrl) : existing.xUrl,
      tags: patch.tags !== undefined ? normalizeStringArray(patch.tags) : existing.tags,
      collections: patch.collections !== undefined ? normalizeStringArray(patch.collections) : existing.collections,
      updatedAt: new Date().toISOString(),
    };
    this.startups.set(id, updated);
    return this.getStartupById(id);
  }

  async deleteStartup(id: string): Promise<boolean> {
    if (!this.startups.has(id)) return false;
    this.startups.delete(id);
    for (const [cid, c] of this.contacts.entries()) {
      if (c.startupId === id) this.contacts.delete(cid);
    }
    for (const [did, d] of this.drafts.entries()) {
      if (d.startupId === id) this.drafts.delete(did);
    }
    return true;
  }

  async addContact(input: CreateContactInput): Promise<StartupContact> {
    const contact: StartupContact = {
      id: crypto.randomUUID(),
      startupId: input.startupId,
      name: safeSlice(cleanText(input.name).trim(), 120),
      role: safeSlice(cleanText(input.role ?? "").trim(), 120),
      email: input.email ? safeSlice(cleanText(input.email).trim(), 200) : null,
      linkedinUrl: normalizeUrlOrNull(input.linkedinUrl),
      xUrl: normalizeUrlOrNull(input.xUrl),
      verified: Boolean(input.verified),
      createdAt: new Date().toISOString(),
    };
    this.contacts.set(contact.id, contact);
    return contact;
  }

  async createDraft(input: CreateStartupDraftInput): Promise<StartupDraft> {
    const now = new Date().toISOString();
    const startup = this.startups.get(input.startupId);
    const contact = this.contacts.get(input.contactId);
    const draft: StartupDraft = {
      id: crypto.randomUUID(),
      startupId: input.startupId,
      contactId: input.contactId,
      kind: input.kind,
      templateKey: safeSlice(cleanText(input.templateKey).trim(), 80),
      roleTarget: safeSlice(cleanText(input.roleTarget).trim(), 120),
      subject: input.subject ? safeSlice(cleanText(input.subject).trim(), 160) : null,
      body: safeSlice(cleanText(input.body).trim(), 6000),
      status: input.status ?? "draft",
      threadStep: input.threadStep ?? 0,
      followupDueAt: input.followupDueAt ?? null,
      sentAt: null,
      repliedAt: null,
      recipient: input.recipient ? safeSlice(cleanText(input.recipient).trim(), 200) : contact?.email ?? null,
      sourcesUsed: normalizeStringArray(input.sourcesUsed),
      trackCode: input.trackCode ?? null,
      createdAt: now,
      updatedAt: now,
      startupName: startup?.name,
      startupSlug: startup?.slug,
      contactName: contact?.name,
      contactRole: contact?.role,
    };
    this.drafts.set(draft.id, draft);
    return draft;
  }

  async getDraftById(id: string): Promise<StartupDraft | null> {
    const found = this.drafts.get(id);
    if (!found) return null;
    const startup = this.startups.get(found.startupId);
    const contact = this.contacts.get(found.contactId);
    return {
      ...found,
      startupName: startup?.name ?? found.startupName,
      startupSlug: startup?.slug ?? found.startupSlug,
      contactName: contact?.name ?? found.contactName,
      contactRole: contact?.role ?? found.contactRole,
    };
  }

  async updateDraft(id: string, patch: UpdateStartupDraftInput): Promise<StartupDraft | null> {
    const existing = this.drafts.get(id);
    if (!existing) return null;
    const updated: StartupDraft = {
      ...existing,
      subject: patch.subject !== undefined ? (patch.subject ? safeSlice(cleanText(patch.subject).trim(), 160) : null) : existing.subject,
      body: patch.body !== undefined ? safeSlice(cleanText(patch.body).trim(), 6000) : existing.body,
      status: patch.status ?? existing.status,
      recipient:
        patch.recipient !== undefined
          ? patch.recipient
            ? safeSlice(cleanText(patch.recipient).trim(), 200)
            : null
          : existing.recipient,
      followupDueAt: patch.followupDueAt !== undefined ? patch.followupDueAt : existing.followupDueAt,
      repliedAt: patch.repliedAt !== undefined ? patch.repliedAt : existing.repliedAt,
      updatedAt: new Date().toISOString(),
    };
    this.drafts.set(id, updated);
    return this.getDraftById(id);
  }

  async listInbox(statusFilter: "all" | "replied" | "waiting" | "closed" = "all"): Promise<StartupInboxResult> {
    const all = Array.from(this.drafts.values()).map((d) => {
      const startup = this.startups.get(d.startupId);
      const contact = this.contacts.get(d.contactId);
      return {
        ...d,
        startupName: startup?.name ?? d.startupName,
        startupSlug: startup?.slug ?? d.startupSlug,
        contactName: contact?.name ?? d.contactName,
        contactRole: contact?.role ?? d.contactRole,
      };
    });
    return buildInboxResult(all, statusFilter);
  }

  async countSentToday(sinceIso: string): Promise<number> {
    const sinceMs = new Date(sinceIso).getTime();
    let count = 0;
    for (const d of this.drafts.values()) {
      if (d.sentAt && new Date(d.sentAt).getTime() >= sinceMs) {
        count++;
      }
    }
    return count;
  }

  async claimDraftForSend(id: string, followupDays = 4): Promise<StartupDraft | null> {
    const existing = this.drafts.get(id);
    if (!existing || existing.sentAt !== null) return null;
    const now = new Date();
    const due = followupDays > 0 ? new Date(now.getTime() + followupDays * 86_400_000).toISOString() : null;
    const updated: StartupDraft = {
      ...existing,
      status: "sent",
      sentAt: now.toISOString(),
      followupDueAt: due,
      updatedAt: now.toISOString(),
    };
    this.drafts.set(id, updated);
    return this.getDraftById(id);
  }

  async unclaimDraftSend(id: string, previousStatus: StartupDraftStatus): Promise<void> {
    const existing = this.drafts.get(id);
    if (!existing) return;
    this.drafts.set(id, {
      ...existing,
      status: previousStatus,
      sentAt: null,
      followupDueAt: null,
      updatedAt: new Date().toISOString(),
    });
  }

  async getPrefs(): Promise<StartupPrefs> {
    return { ...this.prefs, lookingFor: [...this.prefs.lookingFor] };
  }

  async updatePrefs(patch: { lookingFor?: string[]; xHandle?: string | null }): Promise<StartupPrefs> {
    this.prefs = {
      lookingFor: patch.lookingFor ? normalizeStringArray(patch.lookingFor) : this.prefs.lookingFor,
      xHandle:
        patch.xHandle !== undefined
          ? patch.xHandle
            ? safeSlice(cleanText(patch.xHandle).trim(), 60)
            : null
          : this.prefs.xHandle,
      updatedAt: new Date().toISOString(),
    };
    return this.getPrefs();
  }

  seedSync(input: CreateStartupInput): void {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const slug = slugifyStartupName(input.name);
    const record: StartupRecord = {
      id,
      slug,
      name: safeSlice(cleanText(input.name).trim(), 140),
      description: safeSlice(cleanText(input.description ?? "").trim(), 1200),
      industry: safeSlice(cleanText(input.industry ?? "").trim(), 100),
      location: safeSlice(cleanText(input.location ?? "").trim(), 100),
      teamSize: safeSlice(cleanText(input.teamSize ?? "").trim(), 40),
      stage: safeSlice(cleanText(input.stage ?? "").trim(), 60),
      raised: safeSlice(cleanText(input.raised ?? "").trim(), 60),
      lastFunded: safeSlice(cleanText(input.lastFunded ?? "").trim(), 60),
      ycBatch: safeSlice(cleanText(input.ycBatch ?? "").trim(), 40),
      hiring: Boolean(input.hiring),
      verified: Boolean(input.verified),
      website: normalizeUrlOrNull(input.website),
      linkedinUrl: normalizeUrlOrNull(input.linkedinUrl),
      xUrl: normalizeUrlOrNull(input.xUrl),
      tags: normalizeStringArray(input.tags),
      collections: normalizeStringArray(input.collections),
      createdAt: now,
      updatedAt: now,
      contacts: [],
    };
    this.startups.set(id, record);
    for (const c of input.contacts ?? []) {
      const contact: StartupContact = {
        id: crypto.randomUUID(),
        startupId: id,
        name: safeSlice(cleanText(c.name).trim(), 120),
        role: safeSlice(cleanText(c.role ?? "").trim(), 120),
        email: c.email ? safeSlice(cleanText(c.email).trim(), 200) : null,
        linkedinUrl: normalizeUrlOrNull(c.linkedinUrl),
        xUrl: normalizeUrlOrNull(c.xUrl),
        verified: Boolean(c.verified),
        createdAt: now,
      };
      this.contacts.set(contact.id, contact);
    }
  }
}

interface StartupRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  industry: string;
  location: string;
  team_size: string;
  stage: string;
  raised: string;
  last_funded: string;
  yc_batch: string;
  hiring: boolean;
  verified: boolean;
  website: string | null;
  linkedin_url: string | null;
  x_url: string | null;
  tags: string[] | null;
  collections: string[] | null;
  created_at: string | Date;
  updated_at: string | Date;
}

interface ContactRow {
  id: string;
  startup_id: string;
  name: string;
  role: string;
  email: string | null;
  linkedin_url: string | null;
  x_url: string | null;
  verified: boolean;
  created_at: string | Date;
}

interface DraftRow {
  id: string;
  startup_id: string;
  contact_id: string;
  kind: string;
  template_key: string;
  role_target: string;
  subject: string | null;
  body: string;
  status: string;
  thread_step: number;
  followup_due_at: string | Date | null;
  sent_at: string | Date | null;
  replied_at: string | Date | null;
  recipient: string | null;
  sources_used: string[] | null;
  track_code: string | null;
  created_at: string | Date;
  updated_at: string | Date;
  startup_name?: string;
  startup_slug?: string;
  contact_name?: string;
  contact_role?: string;
}

function toIso(v: string | Date | null | undefined): string {
  if (!v) return new Date().toISOString();
  return v instanceof Date ? v.toISOString() : String(v);
}

function toIsoNullable(v: string | Date | null | undefined): string | null {
  if (!v) return null;
  return v instanceof Date ? v.toISOString() : String(v);
}

function mapContactRow(r: ContactRow): StartupContact {
  return {
    id: r.id,
    startupId: r.startup_id,
    name: r.name,
    role: r.role,
    email: r.email,
    linkedinUrl: r.linkedin_url,
    xUrl: r.x_url,
    verified: Boolean(r.verified),
    createdAt: toIso(r.created_at),
  };
}

function mapStartupRow(r: StartupRow, contacts: StartupContact[]): StartupRecord {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    industry: r.industry,
    location: r.location,
    teamSize: r.team_size,
    stage: r.stage,
    raised: r.raised,
    lastFunded: r.last_funded,
    ycBatch: r.yc_batch,
    hiring: Boolean(r.hiring),
    verified: Boolean(r.verified),
    website: r.website,
    linkedinUrl: r.linkedin_url,
    xUrl: r.x_url,
    tags: Array.isArray(r.tags) ? r.tags : [],
    collections: Array.isArray(r.collections) ? r.collections : [],
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
    contacts,
  };
}

function mapDraftRow(r: DraftRow): StartupDraft {
  return {
    id: r.id,
    startupId: r.startup_id,
    contactId: r.contact_id,
    kind: r.kind === "dm" ? "dm" : "email",
    templateKey: r.template_key,
    roleTarget: r.role_target,
    subject: r.subject,
    body: r.body,
    status: r.status as StartupDraftStatus,
    threadStep: Number(r.thread_step ?? 0),
    followupDueAt: toIsoNullable(r.followup_due_at),
    sentAt: toIsoNullable(r.sent_at),
    repliedAt: toIsoNullable(r.replied_at),
    recipient: r.recipient,
    sourcesUsed: Array.isArray(r.sources_used) ? r.sources_used : [],
    trackCode: r.track_code,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
    startupName: r.startup_name,
    startupSlug: r.startup_slug,
    contactName: r.contact_name,
    contactRole: r.contact_role,
  };
}

export class NeonStartupsRepository implements StartupsRepository {
  async listStartups(query?: StartupListQuery): Promise<StartupListResult> {
    const sql = getSql();
    const [startupRows, contactRows, prefs] = await Promise.all([
      sql`SELECT * FROM startups ORDER BY created_at DESC` as unknown as Promise<StartupRow[]>,
      sql`SELECT * FROM startup_contacts ORDER BY created_at ASC` as unknown as Promise<ContactRow[]>,
      this.getPrefs(),
    ]);
    const contactsByStartup = new Map<string, StartupContact[]>();
    for (const c of contactRows) {
      const mapped = mapContactRow(c);
      const list = contactsByStartup.get(mapped.startupId) ?? [];
      list.push(mapped);
      contactsByStartup.set(mapped.startupId, list);
    }
    const startups = startupRows.map((r) => mapStartupRow(r, contactsByStartup.get(r.id) ?? []));
    return filterAndSortStartups(startups, prefs, query);
  }

  async getStartupById(id: string): Promise<StartupRecord | null> {
    const sql = getSql();
    const rows = (await sql`SELECT * FROM startups WHERE id = ${id} LIMIT 1`) as unknown as StartupRow[];
    if (rows.length === 0) return null;
    const contactRows = (await sql`SELECT * FROM startup_contacts WHERE startup_id = ${id} ORDER BY created_at ASC`) as unknown as ContactRow[];
    return mapStartupRow(rows[0], contactRows.map(mapContactRow));
  }

  async createStartup(input: CreateStartupInput): Promise<StartupRecord> {
    const sql = getSql();
    const baseSlug = slugifyStartupName(input.name);
    const uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;
    const name = safeSlice(cleanText(input.name).trim(), 140);
    const description = safeSlice(cleanText(input.description ?? "").trim(), 1200);
    const industry = safeSlice(cleanText(input.industry ?? "").trim(), 100);
    const location = safeSlice(cleanText(input.location ?? "").trim(), 100);
    const teamSize = safeSlice(cleanText(input.teamSize ?? "").trim(), 40);
    const stage = safeSlice(cleanText(input.stage ?? "").trim(), 60);
    const raised = safeSlice(cleanText(input.raised ?? "").trim(), 60);
    const lastFunded = safeSlice(cleanText(input.lastFunded ?? "").trim(), 60);
    const ycBatch = safeSlice(cleanText(input.ycBatch ?? "").trim(), 40);
    const website = normalizeUrlOrNull(input.website);
    const linkedinUrl = normalizeUrlOrNull(input.linkedinUrl);
    const xUrl = normalizeUrlOrNull(input.xUrl);
    const tags = normalizeStringArray(input.tags);
    const collections = normalizeStringArray(input.collections);

    const rows = (await sql`
      INSERT INTO startups (
        slug, name, description, industry, location, team_size, stage, raised,
        last_funded, yc_batch, hiring, verified, website, linkedin_url, x_url, tags, collections
      ) VALUES (
        ${uniqueSlug}, ${name}, ${description}, ${industry}, ${location}, ${teamSize}, ${stage}, ${raised},
        ${lastFunded}, ${ycBatch}, ${Boolean(input.hiring)}, ${Boolean(input.verified)},
        ${website}, ${linkedinUrl}, ${xUrl}, ${tags}, ${collections}
      )
      RETURNING *
    `) as unknown as StartupRow[];

    const created = rows[0];
    const contacts: StartupContact[] = [];
    for (const c of input.contacts ?? []) {
      if (!c.name?.trim()) continue;
      contacts.push(
        await this.addContact({
          startupId: created.id,
          name: c.name,
          role: c.role,
          email: c.email,
          linkedinUrl: c.linkedinUrl,
          xUrl: c.xUrl,
          verified: c.verified,
        })
      );
    }
    return mapStartupRow(created, contacts);
  }

  async updateStartup(id: string, patch: Partial<CreateStartupInput>): Promise<StartupRecord | null> {
    const existing = await this.getStartupById(id);
    if (!existing) return null;
    const sql = getSql();
    const name = patch.name !== undefined ? safeSlice(cleanText(patch.name).trim(), 140) : existing.name;
    const description =
      patch.description !== undefined ? safeSlice(cleanText(patch.description).trim(), 1200) : existing.description;
    const industry = patch.industry !== undefined ? safeSlice(cleanText(patch.industry).trim(), 100) : existing.industry;
    const location = patch.location !== undefined ? safeSlice(cleanText(patch.location).trim(), 100) : existing.location;
    const teamSize = patch.teamSize !== undefined ? safeSlice(cleanText(patch.teamSize).trim(), 40) : existing.teamSize;
    const stage = patch.stage !== undefined ? safeSlice(cleanText(patch.stage).trim(), 60) : existing.stage;
    const raised = patch.raised !== undefined ? safeSlice(cleanText(patch.raised).trim(), 60) : existing.raised;
    const lastFunded =
      patch.lastFunded !== undefined ? safeSlice(cleanText(patch.lastFunded).trim(), 60) : existing.lastFunded;
    const ycBatch = patch.ycBatch !== undefined ? safeSlice(cleanText(patch.ycBatch).trim(), 40) : existing.ycBatch;
    const hiring = patch.hiring !== undefined ? Boolean(patch.hiring) : existing.hiring;
    const verified = patch.verified !== undefined ? Boolean(patch.verified) : existing.verified;
    const website = patch.website !== undefined ? normalizeUrlOrNull(patch.website) : existing.website;
    const linkedinUrl = patch.linkedinUrl !== undefined ? normalizeUrlOrNull(patch.linkedinUrl) : existing.linkedinUrl;
    const xUrl = patch.xUrl !== undefined ? normalizeUrlOrNull(patch.xUrl) : existing.xUrl;
    const tags = patch.tags !== undefined ? normalizeStringArray(patch.tags) : existing.tags;
    const collections = patch.collections !== undefined ? normalizeStringArray(patch.collections) : existing.collections;

    await sql`
      UPDATE startups SET
        name = ${name},
        description = ${description},
        industry = ${industry},
        location = ${location},
        team_size = ${teamSize},
        stage = ${stage},
        raised = ${raised},
        last_funded = ${lastFunded},
        yc_batch = ${ycBatch},
        hiring = ${hiring},
        verified = ${verified},
        website = ${website},
        linkedin_url = ${linkedinUrl},
        x_url = ${xUrl},
        tags = ${tags},
        collections = ${collections},
        updated_at = NOW()
      WHERE id = ${id}
    `;
    return this.getStartupById(id);
  }

  async deleteStartup(id: string): Promise<boolean> {
    const sql = getSql();
    const rows = (await sql`DELETE FROM startups WHERE id = ${id} RETURNING id`) as unknown as Array<{ id: string }>;
    return rows.length > 0;
  }

  async addContact(input: CreateContactInput): Promise<StartupContact> {
    const sql = getSql();
    const name = safeSlice(cleanText(input.name).trim(), 120);
    const role = safeSlice(cleanText(input.role ?? "").trim(), 120);
    const email = input.email ? safeSlice(cleanText(input.email).trim(), 200) : null;
    const linkedinUrl = normalizeUrlOrNull(input.linkedinUrl);
    const xUrl = normalizeUrlOrNull(input.xUrl);
    const rows = (await sql`
      INSERT INTO startup_contacts (startup_id, name, role, email, linkedin_url, x_url, verified)
      VALUES (${input.startupId}, ${name}, ${role}, ${email}, ${linkedinUrl}, ${xUrl}, ${Boolean(input.verified)})
      RETURNING *
    `) as unknown as ContactRow[];
    return mapContactRow(rows[0]);
  }

  async createDraft(input: CreateStartupDraftInput): Promise<StartupDraft> {
    const sql = getSql();
    const subject = input.subject ? safeSlice(cleanText(input.subject).trim(), 160) : null;
    const body = safeSlice(cleanText(input.body).trim(), 6000);
    const roleTarget = safeSlice(cleanText(input.roleTarget).trim(), 120);
    const templateKey = safeSlice(cleanText(input.templateKey).trim(), 80);
    const recipient = input.recipient ? safeSlice(cleanText(input.recipient).trim(), 200) : null;
    const sources = normalizeStringArray(input.sourcesUsed);

    const rows = (await sql`
      INSERT INTO startup_drafts (
        startup_id, contact_id, kind, template_key, role_target, subject, body,
        status, thread_step, followup_due_at, recipient, sources_used, track_code
      ) VALUES (
        ${input.startupId}, ${input.contactId}, ${input.kind}, ${templateKey}, ${roleTarget},
        ${subject}, ${body}, ${input.status ?? "draft"}, ${input.threadStep ?? 0},
        ${input.followupDueAt ?? null}, ${recipient}, ${sources}, ${input.trackCode ?? null}
      )
      RETURNING *
    `) as unknown as DraftRow[];
    return (await this.getDraftById(rows[0].id)) ?? mapDraftRow(rows[0]);
  }

  async getDraftById(id: string): Promise<StartupDraft | null> {
    const sql = getSql();
    const rows = (await sql`
      SELECT d.*, s.name AS startup_name, s.slug AS startup_slug, c.name AS contact_name, c.role AS contact_role
      FROM startup_drafts d
      LEFT JOIN startups s ON s.id = d.startup_id
      LEFT JOIN startup_contacts c ON c.id = d.contact_id
      WHERE d.id = ${id}
      LIMIT 1
    `) as unknown as DraftRow[];
    return rows.length > 0 ? mapDraftRow(rows[0]) : null;
  }

  async updateDraft(id: string, patch: UpdateStartupDraftInput): Promise<StartupDraft | null> {
    const existing = await this.getDraftById(id);
    if (!existing) return null;
    const sql = getSql();
    const subject =
      patch.subject !== undefined
        ? patch.subject
          ? safeSlice(cleanText(patch.subject).trim(), 160)
          : null
        : existing.subject;
    const body = patch.body !== undefined ? safeSlice(cleanText(patch.body).trim(), 6000) : existing.body;
    const status = patch.status ?? existing.status;
    const recipient =
      patch.recipient !== undefined
        ? patch.recipient
          ? safeSlice(cleanText(patch.recipient).trim(), 200)
          : null
        : existing.recipient;
    const followupDueAt = patch.followupDueAt !== undefined ? patch.followupDueAt : existing.followupDueAt;
    const repliedAt = patch.repliedAt !== undefined ? patch.repliedAt : existing.repliedAt;

    await sql`
      UPDATE startup_drafts SET
        subject = ${subject},
        body = ${body},
        status = ${status},
        recipient = ${recipient},
        followup_due_at = ${followupDueAt},
        replied_at = ${repliedAt},
        updated_at = NOW()
      WHERE id = ${id}
    `;
    return this.getDraftById(id);
  }

  async listInbox(statusFilter: "all" | "replied" | "waiting" | "closed" = "all"): Promise<StartupInboxResult> {
    const sql = getSql();
    const rows = (await sql`
      SELECT d.*, s.name AS startup_name, s.slug AS startup_slug, c.name AS contact_name, c.role AS contact_role
      FROM startup_drafts d
      LEFT JOIN startups s ON s.id = d.startup_id
      LEFT JOIN startup_contacts c ON c.id = d.contact_id
      ORDER BY d.updated_at DESC
    `) as unknown as DraftRow[];
    return buildInboxResult(rows.map(mapDraftRow), statusFilter);
  }

  async countSentToday(sinceIso: string): Promise<number> {
    const sql = getSql();
    const rows = (await sql`
      SELECT COUNT(*)::int AS cnt FROM startup_drafts WHERE sent_at IS NOT NULL AND sent_at >= ${sinceIso}
    `) as unknown as Array<{ cnt: number }>;
    return Number(rows[0]?.cnt ?? 0);
  }

  async claimDraftForSend(id: string, followupDays = 4): Promise<StartupDraft | null> {
    const sql = getSql();
    const due = followupDays > 0 ? new Date(Date.now() + followupDays * 86_400_000).toISOString() : null;
    const rows = (await sql`
      UPDATE startup_drafts
      SET status = 'sent', sent_at = NOW(), followup_due_at = ${due}, updated_at = NOW()
      WHERE id = ${id} AND sent_at IS NULL
      RETURNING id
    `) as unknown as Array<{ id: string }>;
    if (rows.length === 0) return null;
    return this.getDraftById(id);
  }

  async unclaimDraftSend(id: string, previousStatus: StartupDraftStatus): Promise<void> {
    const sql = getSql();
    await sql`
      UPDATE startup_drafts
      SET status = ${previousStatus}, sent_at = NULL, followup_due_at = NULL, updated_at = NOW()
      WHERE id = ${id}
    `;
  }

  async getPrefs(): Promise<StartupPrefs> {
    const sql = getSql();
    const rows = (await sql`SELECT looking_for, x_handle, updated_at FROM startup_prefs WHERE id = 'owner' LIMIT 1`) as unknown as Array<{
      looking_for: string[] | null;
      x_handle: string | null;
      updated_at: string | Date;
    }>;
    if (rows.length === 0) {
      return {
        lookingFor: ["Engineering", "Data & AI"],
        xHandle: null,
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      lookingFor: Array.isArray(rows[0].looking_for) ? rows[0].looking_for : ["Engineering", "Data & AI"],
      xHandle: rows[0].x_handle,
      updatedAt: toIso(rows[0].updated_at),
    };
  }

  async updatePrefs(patch: { lookingFor?: string[]; xHandle?: string | null }): Promise<StartupPrefs> {
    const existing = await this.getPrefs();
    const lookingFor = patch.lookingFor ? normalizeStringArray(patch.lookingFor) : existing.lookingFor;
    const xHandle =
      patch.xHandle !== undefined
        ? patch.xHandle
          ? safeSlice(cleanText(patch.xHandle).trim(), 60)
          : null
        : existing.xHandle;
    const sql = getSql();
    await sql`
      INSERT INTO startup_prefs (id, looking_for, x_handle, updated_at)
      VALUES ('owner', ${lookingFor}, ${xHandle}, NOW())
      ON CONFLICT (id) DO UPDATE SET
        looking_for = EXCLUDED.looking_for,
        x_handle = EXCLUDED.x_handle,
        updated_at = NOW()
    `;
    return this.getPrefs();
  }
}

let inMemorySingleton: InMemoryStartupsRepository | null = null;
let neonSingleton: NeonStartupsRepository | null = null;
let seededForE2E = false;

export function resetInMemoryStartupsRepository(): void {
  inMemorySingleton = new InMemoryStartupsRepository();
  seededForE2E = false;
}

function seedE2EStartups(repo: InMemoryStartupsRepository): void {
  if (seededForE2E) return;
  seededForE2E = true;

  repo.seedSync({
    name: "VectorForge",
    description:
      "Builds reliable workflow automation and webhook orchestration for B2B engineering teams shipping AI agents in production.",
    industry: "Software & SaaS",
    location: "Bengaluru, India",
    teamSize: "11-50",
    stage: "Seed",
    raised: "$2.4M",
    lastFunded: "Oct 2026",
    ycBatch: "SPRING 2026",
    hiring: true,
    verified: true,
    website: "https://vectorforge.example",
    linkedinUrl: "https://linkedin.com/company/vectorforge",
    xUrl: "https://x.com/vectorforge",
    tags: ["AI", "Developer Tools", "B2B & Enterprise"],
    collections: ["Recently funded", "YC", "Trending"],
    contacts: [
      {
        name: "Aarav Mehta",
        role: "Co-founder & CTO",
        email: "aarav@vectorforge.example",
        linkedinUrl: "https://linkedin.com/in/aaravmehta",
        verified: true,
      },
      {
        name: "Diya Nair",
        role: "Founder & CEO",
        email: "diya@vectorforge.example",
        linkedinUrl: "https://linkedin.com/in/diyanair",
        verified: true,
      },
    ],
  });

  repo.seedSync({
    name: "LedgerPulse",
    description:
      "Automated GST reconciliation and real-time cashflow forecasting built for high-growth Indian fintech startups.",
    industry: "Fintech",
    location: "Mumbai, India",
    teamSize: "1-10",
    stage: "Pre-seed",
    raised: "$500K",
    lastFunded: "Sep 2026",
    ycBatch: "",
    hiring: true,
    verified: true,
    website: "https://ledgerpulse.example",
    tags: ["Fintech", "B2B & Enterprise"],
    collections: ["Recently funded", "Core"],
    contacts: [
      {
        name: "Rohan Kulkarni",
        role: "Founder & CEO",
        email: "rohan@ledgerpulse.example",
        linkedinUrl: "https://linkedin.com/in/rohankulkarni",
        verified: true,
      },
    ],
  });

  repo.seedSync({
    name: "ClinicaFlow",
    description:
      "Voice and clinical intake automation helping multi-specialty clinics eliminate manual scheduling errors.",
    industry: "Healthcare",
    location: "San Francisco, CA",
    teamSize: "11-50",
    stage: "Series A",
    raised: "$11.9M",
    lastFunded: "Aug 2026",
    ycBatch: "SUMMER 2026",
    hiring: false,
    verified: true,
    website: "https://clinicaflow.example",
    tags: ["AI", "Healthcare"],
    collections: ["YC"],
    contacts: [
      {
        name: "Meera Rao",
        role: "Head of Engineering",
        email: "meera@clinicaflow.example",
        verified: true,
      },
    ],
  });
}

export function getStartupsRepository(): StartupsRepository {
  if (process.env.E2E_SEED === "1" || !hasDatabaseUrl()) {
    if (!inMemorySingleton) {
      inMemorySingleton = new InMemoryStartupsRepository();
    }
    if (process.env.E2E_SEED === "1" && !seededForE2E) {
      seedE2EStartups(inMemorySingleton);
    }
    return inMemorySingleton;
  }
  if (!neonSingleton) {
    neonSingleton = new NeonStartupsRepository();
  }
  return neonSingleton;
}
