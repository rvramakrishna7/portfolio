import {
  StoredJob,
  CustomBoard,
  InboundChannel,
  HiddenReasonsCounts,
  OutreachDraft,
  DraftCountsByStatus,
  PipelineJob,
} from "@/lib/jobs/repository";
import { type EmailMode } from "@/lib/outreach/email-format";

export type {
  StoredJob,
  CustomBoard,
  InboundChannel,
  HiddenReasonsCounts,
  OutreachDraft,
  DraftCountsByStatus,
  PipelineJob,
  EmailMode,
};

export interface StatItem {
  id: string;
  label: string;
  value: number;
  hint: string;
}

export type TabKey = "today" | "jobs" | "startups" | "outreach" | "hackathons" | "settings" | "answers" | "pipeline" | "messages" | "visits";
export type ViewFilter = "shortlist" | "maybe" | "inbox" | "hidden" | "all";

export interface TabConfig {
  key: TabKey;
  label: string;
  description: string;
  emptyHeading: string;
  emptyText: string;
}

export const NAV_ITEMS = [
  { key: "today", label: "Today", icon: "today" },
  { key: "jobs", label: "Jobs", icon: "jobs" },
  { key: "startups", label: "Startups", icon: "startups" },
  { key: "outreach", label: "Outreach", icon: "outreach" },
  { key: "hackathons", label: "Hackathons", icon: "hackathons" },
  { key: "settings", label: "Settings", icon: "settings" },
] as const;

export const TABS: TabConfig[] = [
  {
    key: "today",
    label: "Today",
    description: "Daily actions and overview",
    emptyHeading: "All clear today",
    emptyText: "No pending items requiring review.",
  },
  {
    key: "jobs",
    label: "Jobs",
    description: "Curated tech leads and matches",
    emptyHeading: "No jobs found",
    emptyText: "Click 'Run search now' above to ingest active listings.",
  },
  {
    key: "startups",
    label: "Startups",
    description: "Startup directory, founder outreach, and reply tracking",
    emptyHeading: "No startups yet",
    emptyText: "Add startups to draft personalized founder emails and DMs.",
  },
  {
    key: "outreach",
    label: "Outreach",
    description: "Stepped outreach and response tracking",
    emptyHeading: "No outreach in flight",
    emptyText: "Move shortlisted jobs to outreach to generate correspondence.",
  },
  {
    key: "hackathons",
    label: "Hackathons",
    description: "High-value hackathons with cash, gadget, or job opportunities",
    emptyHeading: "No hackathons found",
    emptyText: "Scan open hackathons across Devpost, Devfolio, and Telegram.",
  },
  {
    key: "settings",
    label: "Settings",
    description: "Channels, discovery queries, and connections",
    emptyHeading: "System settings ready",
    emptyText: "Manage public channels and search discovery.",
  },
  {
    key: "answers",
    label: "Answers",
    description: "Paste a job description and questions, get human-sounding answers",
    emptyHeading: "No answers yet",
    emptyText: "Paste a job description and your questions to get answers.",
  },
  {
    key: "pipeline",
    label: "Pipeline",
    description: "Active outreach and application stages",
    emptyHeading: "Pipeline is clear",
    emptyText: "Shortlisted roles and application statuses from drafted to interview will be tracked here.",
  },
  {
    key: "messages",
    label: "Messages",
    description: "Recruiter contacts and correspondence drafts",
    emptyHeading: "No messages to review",
    emptyText: "Owner-approved email drafts and correspondence logs will be managed here.",
  },
  {
    key: "visits",
    label: "Visits",
    description: "Privacy-preserving referral analytics",
    emptyHeading: "No visits recorded",
    emptyText: "Visits with referral tags and device types will show here with zero cookies or tracking.",
  },
];

export const HIDDEN_REASON_CHIPS: Array<{ key: keyof HiddenReasonsCounts; label: string }> = [
  { key: "senior_title", label: "Senior (title)" },
  { key: "senior_desc", label: "Senior (desc)" },
  { key: "onsite", label: "Onsite" },
  { key: "restricted", label: "Restricted" },
  { key: "geo_unclear", label: "Geo unclear" },
  { key: "stale", label: "Stale" },
  { key: "language", label: "Language" },
  { key: "skipped", label: "Skipped" },
  { key: "low_relevance", label: "Low relevance" },
  { key: "missing_desc", label: "Missing desc" },
];

export const PRESET_QUESTIONS = [
  "What interests you about working for this company?",
  "Why this role?",
  "Tell us about a project you are proud of",
  "What is your biggest strength for this role?",
] as const;

export const REPLY_STAGE_REACHED = ["replied", "interview", "offer", "rejected"];

export type IconName = "copy" | "mail" | "gmail" | "check" | "send" | "external";

export const ICON_PATHS: Record<IconName, string> = {
  copy: "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  mail: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6",
  gmail: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6M14 3h7v7",
  check: "M5 12.5l4.5 4.5L19 7.5",
  send: "M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
};
