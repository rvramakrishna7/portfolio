"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  StartupContact,
  StartupDraft,
  StartupInboxResult,
  StartupPrefs,
  StartupRecord,
  StartupSortKey,
} from "@/lib/startups/types";
import { GeneratedDmOption } from "@/lib/startups/draft";
import { StartupsDirectory } from "./StartupsDirectory";
import { StartupDetail } from "./StartupDetail";
import { StartupComposerModal } from "./StartupComposerModal";
import { StartupsContextView, StartupsInboxView, StartupsTemplatesView } from "./StartupsSubViews";
import { StartupsResumesView } from "./StartupsResumesView";

type SubView = "startups" | "inbox" | "templates" | "resumes" | "context";

const EMPTY_PREFS: StartupPrefs = {
  lookingFor: ["Engineering", "Data & AI"],
  xHandle: null,
  updatedAt: "",
};

const EMPTY_INBOX: StartupInboxResult = {
  drafts: [],
  stats: { sent: 0, replied: 0, waiting: 0, closed: 0, replyRate: 0, followupsDue: 0 },
};

export function StartupsView() {
  const [subView, setSubView] = useState<SubView>("startups");
  const [startups, setStartups] = useState<StartupRecord[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [prefs, setPrefs] = useState<StartupPrefs>(EMPTY_PREFS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All startups");
  const [sortKey, setSortKey] = useState<StartupSortKey>("for_you");
  const [isLoadingStartups, setIsLoadingStartups] = useState(true);

  const [selectedStartup, setSelectedStartup] = useState<StartupRecord | null>(null);
  const [inbox, setInbox] = useState<StartupInboxResult>(EMPTY_INBOX);
  const [inboxFilter, setInboxFilter] = useState<"all" | "replied" | "waiting" | "closed">("all");
  const [isLoadingInbox, setIsLoadingInbox] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [isDraftingTeam, setIsDraftingTeam] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isFindingFounders, setIsFindingFounders] = useState(false);
  const [isCheckingReplies, setIsCheckingReplies] = useState(false);
  const [isRunningFollowups, setIsRunningFollowups] = useState(false);

  // Composer modal state
  const [composerMode, setComposerMode] = useState<"email" | "dm" | null>(null);
  const [composerContact, setComposerContact] = useState<StartupContact | null>(null);
  const [composerLoading, setComposerLoading] = useState(false);
  const [generationStep, setGenerationStep] = useState(1);
  const [activeDraft, setActiveDraft] = useState<StartupDraft | null>(null);
  const [dmOptions, setDmOptions] = useState<GeneratedDmOption[]>([]);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [sendMessage, setSendMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  }, []);

  const fetchStartups = useCallback(async () => {
    setIsLoadingStartups(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (selectedCategory && selectedCategory !== "All startups") params.set("category", selectedCategory);
      params.set("sort", sortKey);
      const res = await fetch(`/api/admin/startups?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setStartups(data.startups ?? []);
      setCategoryCounts(data.categoryCounts ?? {});
      if (data.prefs) setPrefs(data.prefs);
    } finally {
      setIsLoadingStartups(false);
    }
  }, [searchQuery, selectedCategory, sortKey]);

  const fetchInbox = useCallback(async () => {
    setIsLoadingInbox(true);
    try {
      const res = await fetch(`/api/admin/startups/inbox?status=${inboxFilter}`);
      if (!res.ok) return;
      const data = await res.json();
      setInbox(data);
    } finally {
      setIsLoadingInbox(false);
    }
  }, [inboxFilter]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (selectedCategory && selectedCategory !== "All startups") params.set("category", selectedCategory);
    params.set("sort", sortKey);

    fetch(`/api/admin/startups?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setStartups(data.startups ?? []);
        setCategoryCounts(data.categoryCounts ?? {});
        if (data.prefs) setPrefs(data.prefs);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingStartups(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchQuery, selectedCategory, sortKey]);

  useEffect(() => {
    if (subView !== "inbox") return;
    let cancelled = false;
    fetch(`/api/admin/startups/inbox?status=${inboxFilter}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setInbox(data);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingInbox(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subView, inboxFilter]);

  const handleCopyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(label);
      } catch {
        showToast("Copy failed. Select text manually.");
      }
    },
    [showToast]
  );

  const handleCreateStartup = async (payload: unknown): Promise<boolean> => {
    const res = await fetch("/api/admin/startups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return false;
    showToast("Startup saved to directory.");
    await fetchStartups();
    return true;
  };

  const handleDiscoverStartups = async (): Promise<void> => {
    setIsDiscovering(true);
    try {
      const res = await fetch("/api/admin/startups/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.note || `Discovered ${data.added ?? 0} startups.`);
        await fetchStartups();
      } else {
        showToast(data.error || "Startup discovery failed.");
      }
    } catch {
      showToast("Network error during startup discovery.");
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleFindFounders = async (): Promise<void> => {
    if (!selectedStartup) return;
    setIsFindingFounders(true);
    try {
      const res = await fetch(`/api/admin/startups/${selectedStartup.id}/find-founders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (res.ok) {
        if (data.startup) setSelectedStartup(data.startup);
        showToast(data.note || `Found ${data.added?.length ?? 0} contacts.`);
        void fetchStartups();
      } else {
        showToast(data.error || "Could not find founders.");
      }
    } catch {
      showToast("Network error while searching founders.");
    } finally {
      setIsFindingFounders(false);
    }
  };

  const handleAddContact = async (input: {
    name: string;
    role: string;
    email: string | null;
    linkedinUrl: string | null;
  }): Promise<boolean> => {
    if (!selectedStartup) return false;
    const res = await fetch(`/api/admin/startups/${selectedStartup.id}/contacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data.contact) {
      setSelectedStartup((prev) =>
        prev ? { ...prev, contacts: [...prev.contacts, data.contact] } : prev
      );
      showToast(`Added ${data.contact.name}.`);
      void fetchStartups();
    }
    return true;
  };

  const requestEmailDraft = async (
    startup: StartupRecord,
    contact: StartupContact,
    roleTarget = "Engineering",
    templateKey: "three_highlights" | "followup_day4" | "followup_day7" = "three_highlights",
    originalSubject?: string
  ) => {
    setComposerMode("email");
    setComposerContact(contact);
    setComposerLoading(true);
    setComposerError(null);
    setSendMessage(null);
    setActiveDraft(null);
    setGenerationStep(1);

    const t1 = setTimeout(() => setGenerationStep(2), 180);
    const t2 = setTimeout(() => setGenerationStep(3), 360);

    try {
      const res = await fetch(`/api/admin/startups/${startup.id}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: contact.id,
          kind: "email",
          roleTarget,
          templateKey,
          originalSubject,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setComposerError(data.error || "Could not draft email.");
      } else {
        setActiveDraft(data.draft ?? null);
      }
    } catch {
      setComposerError("Network error while drafting email.");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      setComposerLoading(false);
    }
  };

  const requestDmOptions = async (startup: StartupRecord, contact: StartupContact) => {
    setComposerMode("dm");
    setComposerContact(contact);
    setComposerLoading(true);
    setComposerError(null);
    setDmOptions([]);
    try {
      const res = await fetch(`/api/admin/startups/${startup.id}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: contact.id,
          kind: "dm",
          roleTarget: prefs.lookingFor[0] || "Engineering",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setComposerError(data.error || "Could not generate DM options.");
      } else {
        setDmOptions(data.dmOptions ?? []);
      }
    } catch {
      setComposerError("Network error while generating DMs.");
    } finally {
      setComposerLoading(false);
    }
  };

  const handleEmailWholeTeam = async () => {
    if (!selectedStartup) return;
    setIsDraftingTeam(true);
    try {
      const res = await fetch(`/api/admin/startups/${selectedStartup.id}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wholeTeam: true,
          kind: "email",
          roleTarget: prefs.lookingFor[0] || "Engineering",
          templateKey: "three_highlights",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Drafted ${data.drafts?.length ?? 0} team emails. Review them in Inbox.`);
        setSubView("inbox");
        void fetchInbox();
      } else {
        showToast(data.error || "Could not draft team emails.");
      }
    } finally {
      setIsDraftingTeam(false);
    }
  };

  const handleSaveDraft = async (updates: { subject?: string; body: string; recipient?: string }) => {
    if (!activeDraft) return;
    const res = await fetch(`/api/admin/startups/drafts/${activeDraft.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (res.ok && data.draft) {
      setActiveDraft(data.draft);
      setSendMessage("Draft saved.");
    } else {
      setComposerError(data.error || "Could not save draft.");
    }
  };

  const handleSendDraft = async (updates: {
    subject: string;
    body: string;
    recipient: string;
    followupDays: number;
  }) => {
    if (!activeDraft) return;
    setIsSending(true);
    setComposerError(null);
    setSendMessage(null);
    try {
      const res = await fetch(`/api/admin/startups/drafts/${activeDraft.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) {
        setComposerError(data.error || "Could not send email.");
      } else {
        setActiveDraft(data.draft);
        setSendMessage("Email sent via Gmail and logged in Inbox.");
        void fetchInbox();
      }
    } catch {
      setComposerError("Network error while sending email.");
    } finally {
      setIsSending(false);
    }
  };

  const handleUpdateDraftStatus = async (draftId: string, status: "replied" | "closed") => {
    const res = await fetch(`/api/admin/startups/drafts/${draftId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Thread marked ${status}.`);
      void fetchInbox();
    }
  };

  const handleCheckReplies = async () => {
    setIsCheckingReplies(true);
    try {
      const res = await fetch("/api/admin/startups/inbox/check-replies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      showToast(data.note || "Reply check finished.");
      void fetchInbox();
    } catch {
      showToast("Network error while checking replies.");
    } finally {
      setIsCheckingReplies(false);
    }
  };

  const handleRunFollowups = async (autoSend: boolean) => {
    setIsRunningFollowups(true);
    try {
      const res = await fetch("/api/admin/startups/followups/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoSend }),
      });
      const data = await res.json();
      showToast(data.note || "Follow-up run finished.");
      void fetchInbox();
    } catch {
      showToast("Network error while running follow-ups.");
    } finally {
      setIsRunningFollowups(false);
    }
  };

  const handleDraftFollowup = async (draft: StartupDraft, step: 4 | 7) => {
    const startup = startups.find((s) => s.id === draft.startupId);
    const contact = startup?.contacts.find((c) => c.id === draft.contactId);
    if (!startup || !contact) {
      showToast("Open the startup to draft a follow-up.");
      return;
    }
    setSelectedStartup(startup);
    await requestEmailDraft(
      startup,
      contact,
      draft.roleTarget || "Engineering",
      step === 7 ? "followup_day7" : "followup_day4",
      draft.subject || undefined
    );
  };

  const handleSavePrefs = async (patch: { lookingFor?: string[]; xHandle?: string | null }) => {
    const res = await fetch("/api/admin/startups/prefs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.prefs) setPrefs(data.prefs);
      showToast("Outreach preferences saved.");
      void fetchStartups();
    }
  };

  return (
    <div className="st-shell" data-testid="startups-view">
      {/* Sub-navigation bar */}
      <div className="st-subnav" role="tablist" aria-label="Startups outreach sections">
        <button
          type="button"
          role="tab"
          aria-selected={subView === "startups"}
          className={`st-subnav-btn${subView === "startups" ? " active" : ""}`}
          onClick={() => {
            setSubView("startups");
            setSelectedStartup(null);
          }}
          data-testid="subnav-startups"
        >
          Startups
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === "inbox"}
          className={`st-subnav-btn${subView === "inbox" ? " active" : ""}`}
          onClick={() => setSubView("inbox")}
          data-testid="subnav-inbox"
        >
          Inbox {inbox.stats.sent > 0 ? `(${inbox.stats.sent})` : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === "templates"}
          className={`st-subnav-btn${subView === "templates" ? " active" : ""}`}
          onClick={() => setSubView("templates")}
          data-testid="subnav-templates"
        >
          Email templates
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === "resumes"}
          className={`st-subnav-btn${subView === "resumes" ? " active" : ""}`}
          onClick={() => setSubView("resumes")}
          data-testid="subnav-resumes"
        >
          Resumes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === "context"}
          className={`st-subnav-btn${subView === "context" ? " active" : ""}`}
          onClick={() => setSubView("context")}
          data-testid="subnav-context"
        >
          Context
        </button>
      </div>

      {toast && (
        <div className="admin-toast" role="status" style={{ marginBottom: "16px" }}>
          {toast}
        </div>
      )}

      {subView === "startups" &&
        (selectedStartup ? (
          <StartupDetail
            startup={selectedStartup}
            onBack={() => setSelectedStartup(null)}
            onOpenEmail={(contact) =>
              void requestEmailDraft(selectedStartup, contact, prefs.lookingFor[0] || "Engineering")
            }
            onOpenDm={(contact) => void requestDmOptions(selectedStartup, contact)}
            onEmailWholeTeam={() => void handleEmailWholeTeam()}
            isDraftingTeam={isDraftingTeam}
            onFindFounders={handleFindFounders}
            isFindingFounders={isFindingFounders}
            onAddContact={handleAddContact}
          />
        ) : (
          <StartupsDirectory
            startups={startups}
            categoryCounts={categoryCounts}
            prefs={prefs}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            sortKey={sortKey}
            setSortKey={setSortKey}
            isLoading={isLoadingStartups}
            onSelectStartup={(s) => setSelectedStartup(s)}
            onOpenContext={() => setSubView("context")}
            onCreateStartup={handleCreateStartup}
            onDiscoverStartups={handleDiscoverStartups}
            isDiscovering={isDiscovering}
          />
        ))}

      {subView === "inbox" && (
        <StartupsInboxView
          inbox={inbox}
          statusFilter={inboxFilter}
          setStatusFilter={setInboxFilter}
          isLoading={isLoadingInbox}
          isCheckingReplies={isCheckingReplies}
          isRunningFollowups={isRunningFollowups}
          onCheckReplies={handleCheckReplies}
          onRunFollowups={handleRunFollowups}
          onBrowseStartups={() => {
            setSubView("startups");
            setSelectedStartup(null);
          }}
          onUpdateDraftStatus={handleUpdateDraftStatus}
          onDraftFollowup={handleDraftFollowup}
        />
      )}

      {subView === "templates" && (
        <StartupsTemplatesView
          onCopyText={(text, label) => void handleCopyText(text, label)}
          onFindSomeone={() => {
            setSubView("startups");
            setSelectedStartup(null);
          }}
        />
      )}

      {subView === "resumes" && (
        <StartupsResumesView onCopyText={(text, label) => void handleCopyText(text, label)} />
      )}

      {subView === "context" && <StartupsContextView prefs={prefs} onSavePrefs={handleSavePrefs} />}

      {composerMode && composerContact && selectedStartup && (
        <StartupComposerModal
          mode={composerMode}
          startup={selectedStartup}
          contact={composerContact}
          isLoading={composerLoading}
          generationStep={generationStep}
          draft={activeDraft}
          dmOptions={dmOptions}
          error={composerError}
          isSending={isSending}
          sendMessage={sendMessage}
          onClose={() => {
            setComposerMode(null);
            setComposerContact(null);
          }}
          onRegenerate={(role) => void requestEmailDraft(selectedStartup, composerContact, role)}
          onSaveDraft={handleSaveDraft}
          onSendDraft={handleSendDraft}
          onCopyText={(text, label) => void handleCopyText(text, label)}
        />
      )}
    </div>
  );
}
