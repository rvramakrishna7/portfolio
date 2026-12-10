import { ImapFlow } from "imapflow";
import { generateTrackCode } from "../jobs/repository";
import { generateStartupEmailDraft, sendStartupDraftEmail } from "./draft";
import { StartupsRepository } from "./repository";
import { StartupDraft } from "./types";

export interface RunFollowupsResult {
  dueFound: number;
  drafted: number;
  sent: number;
  errors: string[];
  note: string;
}

export async function runDueStartupFollowups(
  repo: StartupsRepository,
  opts: { autoSend?: boolean; now?: Date } = {}
): Promise<RunFollowupsResult> {
  const now = opts.now ?? new Date();
  const autoSend = Boolean(opts.autoSend);
  const inbox = await repo.listInbox("waiting");

  const dueThreads = inbox.drafts.filter(
    (d) =>
      d.status === "sent" &&
      d.sentAt !== null &&
      d.followupDueAt !== null &&
      new Date(d.followupDueAt).getTime() <= now.getTime() &&
      d.threadStep < 7
  );

  let drafted = 0;
  let sent = 0;
  const errors: string[] = [];

  for (const parent of dueThreads) {
    const startup = await repo.getStartupById(parent.startupId);
    const contact = startup?.contacts.find((c) => c.id === parent.contactId);
    if (!startup || !contact) continue;

    const nextStep = parent.threadStep >= 4 ? 7 : 4;
    const templateKey = nextStep === 7 ? "followup_day7" : "followup_day4";

    const generated = await generateStartupEmailDraft({
      startup,
      contact,
      roleTarget: parent.roleTarget || "Engineering",
      templateKey,
      originalSubject: parent.subject || undefined,
    });

    const created = await repo.createDraft({
      startupId: startup.id,
      contactId: contact.id,
      kind: "email",
      templateKey,
      roleTarget: parent.roleTarget || "Engineering",
      subject: generated.subject,
      body: generated.body,
      status: "draft",
      threadStep: nextStep,
      recipient: parent.recipient || contact.email,
      sourcesUsed: generated.sourcesUsed,
      trackCode: generateTrackCode(),
    });
    drafted++;

    // Clear parent due timestamp so this step is never duplicated
    await repo.updateDraft(parent.id, { followupDueAt: null });

    if (autoSend) {
      const nextFollowupDays = nextStep === 4 ? 3 : 0;
      const sendRes = await sendStartupDraftEmail(repo, created.id, nextFollowupDays);
      if (sendRes.ok) {
        sent++;
      } else if (sendRes.message) {
        errors.push(`${startup.name}: ${sendRes.message}`);
      }
    }
  }

  const note =
    dueThreads.length === 0
      ? "No follow-ups due right now."
      : autoSend
      ? `Processed ${dueThreads.length} due thread(s): drafted ${drafted}, sent ${sent}.`
      : `Drafted ${drafted} due follow-up(s). Review and send them from Inbox.`;

  return { dueFound: dueThreads.length, drafted, sent, errors, note };
}

export interface CheckStartupRepliesResult {
  checked: number;
  matched: number;
  matchedDraftIds: string[];
  note: string;
}

async function fetchRecentGmailSenders(since: Date): Promise<Set<string> | null> {
  if (process.env.E2E_SEED === "1") return new Set<string>();
  const user = process.env.GMAIL_IMAP_USER?.trim();
  const pass = process.env.GMAIL_IMAP_APP_PASSWORD?.trim();
  if (!user || !pass) return null;

  const client = new ImapFlow({
    host: "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user, pass },
    logger: false,
  });

  const senders = new Set<string>();
  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");
    try {
      const uids = await client.search({ since });
      if (Array.isArray(uids) && uids.length > 0) {
        const recent = uids.slice(-60);
        for await (const msg of client.fetch(recent, { envelope: true })) {
          const fromList = msg.envelope?.from ?? [];
          for (const addr of fromList) {
            if (addr.address) {
              senders.add(addr.address.trim().toLowerCase());
            }
          }
        }
      }
    } finally {
      lock.release();
    }
    await client.logout();
    return senders;
  } catch {
    try {
      client.close();
    } catch {
      // ignore close errors
    }
    return null;
  }
}

export async function checkStartupInboxReplies(
  repo: StartupsRepository,
  opts: {
    fetchSenders?: (since: Date) => Promise<Set<string> | null>;
    now?: Date;
  } = {}
): Promise<CheckStartupRepliesResult> {
  const now = opts.now ?? new Date();
  const inbox = await repo.listInbox("waiting");
  const waitingSent: StartupDraft[] = inbox.drafts.filter(
    (d) => d.status === "sent" && d.sentAt !== null && Boolean(d.recipient)
  );

  if (waitingSent.length === 0) {
    return {
      checked: 0,
      matched: 0,
      matchedDraftIds: [],
      note: "No sent threads waiting for replies.",
    };
  }

  const since = new Date(now.getTime() - 14 * 86_400_000);
  const fetcher = opts.fetchSenders ?? fetchRecentGmailSenders;
  const senders = await fetcher(since);

  if (senders === null) {
    return {
      checked: waitingSent.length,
      matched: 0,
      matchedDraftIds: [],
      note: "Gmail IMAP is not configured or unreachable. You can still mark replies manually.",
    };
  }

  const matchedDraftIds: string[] = [];
  for (const draft of waitingSent) {
    const recipient = (draft.recipient ?? "").trim().toLowerCase();
    if (recipient && senders.has(recipient)) {
      await repo.updateDraft(draft.id, {
        status: "replied",
        repliedAt: now.toISOString(),
        followupDueAt: null,
      });
      matchedDraftIds.push(draft.id);
    }
  }

  const note =
    matchedDraftIds.length > 0
      ? `Found ${matchedDraftIds.length} new repl${matchedDraftIds.length === 1 ? "y" : "ies"} in Gmail.`
      : `Checked ${waitingSent.length} sent thread(s). No new replies yet.`;

  return {
    checked: waitingSent.length,
    matched: matchedDraftIds.length,
    matchedDraftIds,
    note,
  };
}
