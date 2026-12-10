export const STARTUP_COLLECTIONS = [
  "All startups",
  "Recently funded",
  "Trending",
  "YC",
  "Shark Tank",
  "Core",
  "Community",
] as const;

export const STARTUP_VERTICALS = [
  "AI",
  "Developer Tools",
  "B2B & Enterprise",
  "Fintech",
  "Healthcare",
  "Education & Careers",
  "Consumer Brands",
  "Consumer Apps",
  "Commerce & Logistics",
  "Deep Tech & Climate",
] as const;

export const ALL_STARTUP_CATEGORIES = [
  ...STARTUP_COLLECTIONS,
  ...STARTUP_VERTICALS,
] as const;

export type StartupCategory = (typeof ALL_STARTUP_CATEGORIES)[number];

export const STARTUP_SORT_OPTIONS = [
  { key: "for_you", label: "For you" },
  { key: "relevance", label: "Relevance" },
  { key: "latest", label: "Latest" },
  { key: "oldest", label: "Oldest" },
  { key: "az", label: "A to Z" },
  { key: "za", label: "Z to A" },
] as const;

export type StartupSortKey = (typeof STARTUP_SORT_OPTIONS)[number]["key"];

export const LOOKING_FOR_ROLES = [
  "Product",
  "Engineering",
  "Design",
  "Growth & Marketing",
  "Sales & BD",
  "Operations",
  "Founder's Office",
  "Data & AI",
  "Content",
  "Finance",
] as const;

export type LookingForRole = (typeof LOOKING_FOR_ROLES)[number];

export const ROLE_TO_VERTICALS: Record<string, string[]> = {
  Engineering: ["AI", "Developer Tools", "B2B & Enterprise", "Consumer Apps"],
  "Data & AI": ["AI", "Developer Tools", "Deep Tech & Climate"],
  Product: ["Consumer Apps", "B2B & Enterprise", "Fintech"],
  Design: ["Consumer Apps", "Consumer Brands", "Developer Tools"],
  "Growth & Marketing": ["Consumer Apps", "Consumer Brands", "Commerce & Logistics"],
  "Sales & BD": ["B2B & Enterprise", "Fintech"],
  Operations: ["Commerce & Logistics", "Healthcare", "Fintech"],
  "Founder's Office": ["AI", "B2B & Enterprise", "Fintech"],
  Content: ["Consumer Brands", "Education & Careers", "Consumer Apps"],
  Finance: ["Fintech", "B2B & Enterprise"],
};

export const DM_STYLE_OPTIONS = [
  {
    key: "question_opener",
    label: "Question-based opener",
    tone: "Engaging",
    description: "Opens with one sharp product question tied to their workflow.",
  },
  {
    key: "enthusiastic",
    label: "Enthusiastic approach",
    tone: "Enthusiastic",
    description: "Direct energy around what they are building and a single metric.",
  },
  {
    key: "value_first",
    label: "Value-first message",
    tone: "Value-focused",
    description: "Leads with a concrete system you shipped and a small trial offer.",
  },
  {
    key: "direct_professional",
    label: "Direct & professional",
    tone: "Professional",
    description: "Short, crisp engineering note with portfolio link.",
  },
  {
    key: "casual_intro",
    label: "Casual introduction",
    tone: "Friendly",
    description: "Warm founder-to-builder intro with zero fluff.",
  },
  {
    key: "referral_mention",
    label: "Referral mention",
    tone: "Warm intro",
    description: "References a shared ecosystem, batch, or community thread.",
  },
] as const;

export type DmStyleKey = (typeof DM_STYLE_OPTIONS)[number]["key"];

export interface EmailTemplateDefinition {
  key: string;
  title: string;
  tag: string;
  subtitle: string;
  subjectTemplate: string;
  bodyTemplate: string;
}

export const STARTUP_EMAIL_TEMPLATES: EmailTemplateDefinition[] = [
  {
    key: "three_highlights",
    title: "Three highlights and a 15-minute ask",
    tag: "Value pitch",
    subtitle:
      "The format that gets replies: proof in the subject, three quantified highlights, a short ask and a PS.",
    subjectTemplate: "{Role} @{StartupName} | {Your strongest result in a few words}",
    bodyTemplate: [
      "Hey {FirstName},",
      "",
      "I'm {YourName}, a {DegreeAndFocus}. I checked out {StartupName} and noticed {SpecificProductDetail}, which is the exact kind of system I enjoy building.",
      "",
      "Some highlights:",
      "- {Highlight1}",
      "- {Highlight2}",
      "- {Highlight3}",
      "- More at {PortfolioUrl}",
      "",
      "Would you be up for a 15-minute call this week? I'll bring a few {Role} ideas I'd test in my first 30 days, starting with {CompanySpecificIdea}. Thanks for reading!",
      "",
      "Best,",
      "{YourName}",
      "LinkedIn: {LinkedInUrl} | GitHub: {GitHubUrl}",
      "",
      "PS: {SiteSpecificPS}",
    ].join("\n"),
  },
  {
    key: "followup_day4",
    title: "Day 4 thread bump",
    tag: "Follow-up",
    subtitle: "Short follow-up in the same thread with one concrete update since your first email.",
    subjectTemplate: "Re: {OriginalSubject}",
    bodyTemplate: [
      "Hi {FirstName}, bumping this in case it got buried.",
      "",
      "Since I wrote, {RecentUpdate}. Still keen to help on {Role} at {StartupName} if there is room.",
      "",
      "Thanks,",
      "{YourName}",
    ].join("\n"),
  },
  {
    key: "followup_day7",
    title: "Day 7 final check-in",
    tag: "Follow-up",
    subtitle: "Low-pressure final check-in with an offer for a small trial task.",
    subjectTemplate: "Re: {OriginalSubject}",
    bodyTemplate: [
      "Hi {FirstName}, one last quick note in case timing is better this week.",
      "",
      "Happy to start with a small trial task for {StartupName} before any call. If now is not the right time, no worries at all.",
      "",
      "Best,",
      "{YourName}",
    ].join("\n"),
  },
];

export interface StartupContact {
  id: string;
  startupId: string;
  name: string;
  role: string;
  email: string | null;
  linkedinUrl: string | null;
  xUrl: string | null;
  verified: boolean;
  createdAt: string;
}

export interface StartupRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  industry: string;
  location: string;
  teamSize: string;
  stage: string;
  raised: string;
  lastFunded: string;
  ycBatch: string;
  hiring: boolean;
  verified: boolean;
  website: string | null;
  linkedinUrl: string | null;
  xUrl: string | null;
  tags: string[];
  collections: string[];
  createdAt: string;
  updatedAt: string;
  contacts: StartupContact[];
}

export type StartupDraftKind = "email" | "dm";
export type StartupDraftStatus = "draft" | "approved" | "sent" | "replied" | "closed" | "discarded";

export interface StartupDraft {
  id: string;
  startupId: string;
  contactId: string;
  kind: StartupDraftKind;
  templateKey: string;
  roleTarget: string;
  subject: string | null;
  body: string;
  status: StartupDraftStatus;
  threadStep: number;
  followupDueAt: string | null;
  sentAt: string | null;
  repliedAt: string | null;
  recipient: string | null;
  sourcesUsed: string[];
  trackCode: string | null;
  createdAt: string;
  updatedAt: string;
  startupName?: string;
  startupSlug?: string;
  contactName?: string;
  contactRole?: string;
}

export interface StartupPrefs {
  lookingFor: string[];
  xHandle: string | null;
  updatedAt: string;
}

export interface StartupListQuery {
  q?: string;
  category?: string;
  sort?: StartupSortKey;
}

export interface StartupListResult {
  startups: StartupRecord[];
  total: number;
  categoryCounts: Record<string, number>;
  prefs: StartupPrefs;
}

export interface StartupInboxResult {
  drafts: StartupDraft[];
  stats: {
    sent: number;
    replied: number;
    waiting: number;
    closed: number;
    replyRate: number;
    followupsDue: number;
  };
}

export interface CreateStartupInput {
  name: string;
  description?: string;
  industry?: string;
  location?: string;
  teamSize?: string;
  stage?: string;
  raised?: string;
  lastFunded?: string;
  ycBatch?: string;
  hiring?: boolean;
  verified?: boolean;
  website?: string | null;
  linkedinUrl?: string | null;
  xUrl?: string | null;
  tags?: string[];
  collections?: string[];
  contacts?: Array<{
    name: string;
    role?: string;
    email?: string | null;
    linkedinUrl?: string | null;
    xUrl?: string | null;
    verified?: boolean;
  }>;
}

export interface CreateContactInput {
  startupId: string;
  name: string;
  role?: string;
  email?: string | null;
  linkedinUrl?: string | null;
  xUrl?: string | null;
  verified?: boolean;
}

export interface CreateStartupDraftInput {
  startupId: string;
  contactId: string;
  kind: StartupDraftKind;
  templateKey: string;
  roleTarget: string;
  subject: string | null;
  body: string;
  status?: StartupDraftStatus;
  threadStep?: number;
  followupDueAt?: string | null;
  recipient?: string | null;
  sourcesUsed?: string[];
  trackCode?: string | null;
}

export interface UpdateStartupDraftInput {
  subject?: string | null;
  body?: string;
  status?: StartupDraftStatus;
  recipient?: string | null;
  followupDueAt?: string | null;
  repliedAt?: string | null;
}
