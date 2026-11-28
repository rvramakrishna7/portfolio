import { useState, useEffect, useCallback } from "react";
import { TabKey, OutreachDraft, DraftCountsByStatus, EmailMode } from "../types";
import { buildEmailParts } from "@/lib/outreach/email-format";

export function useAdminDrafts(
  activeTab: TabKey,
  setActiveTab: (tab: TabKey) => void,
  onJobsRefresh?: () => void
) {
  const [drafts, setDrafts] = useState<OutreachDraft[]>([]);
  const [draftCounts, setDraftCounts] = useState<DraftCountsByStatus>({
    all: 0,
    draft: 0,
    approved: 0,
    discarded: 0,
  });
  const [draftFilter, setDraftFilter] = useState<"all" | "draft" | "approved" | "discarded">("draft");
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);
  const [draftingJobId, setDraftingJobId] = useState<string | null>(null);
  const [focusedJobId, setFocusedJobId] = useState<string | null>(null);
  const [savingDraftId, setSavingDraftId] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [outreachError, setOutreachError] = useState<string | null>(null);
  const [editingDrafts, setEditingDrafts] = useState<
    Record<string, { subject?: string; body: string; recipient?: string }>
  >({});
  const [answersToday, setAnswersToday] = useState(0);

  // Application answers state inside job card
  const [answeringJobId, setAnsweringJobId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [pastedDescription, setPastedDescription] = useState("");
  const [showPastedDesc, setShowPastedDesc] = useState(false);
  const [maxWords, setMaxWords] = useState<number>(100);
  const [isGeneratingAnswer, setIsGeneratingAnswer] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  // Sending approved email drafts from Gmail
  const [sendToast, setSendToast] = useState<string | null>(null);
  const [emailMode, setEmailMode] = useState<EmailMode>("plain");
  const [trackVisits, setTrackVisits] = useState(true);
  const [confirmSendId, setConfirmSendId] = useState<string | null>(null);
  const [sendingDraftId, setSendingDraftId] = useState<string | null>(null);
  const [confirmSendAll, setConfirmSendAll] = useState(false);
  const [isSendingAll, setIsSendingAll] = useState(false);

  const [draftVisitsByJob, setDraftVisitsByJob] = useState<Record<string, { count: number; lastVisitAt: string | null }>>({});

  const fetchDrafts = useCallback(async (status?: string, jobId?: string) => {
    setIsLoadingDrafts(true);
    try {
      const params = new URLSearchParams();
      if (status && status !== "all") params.set("status", status);
      if (jobId) params.set("jobId", jobId);
      const res = await fetch(`/api/admin/drafts?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load drafts");
      const data = await res.json();
      setDrafts(data.drafts || []);
      if (data.counts) setDraftCounts(data.counts);
      if (typeof data.answersToday === "number") setAnswersToday(data.answersToday);
      if (data.visitsByJob) setDraftVisitsByJob(data.visitsByJob);
    } catch {
      // Ignore
    } finally {
      setIsLoadingDrafts(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "messages" || activeTab === "outreach") {
      let ignore = false;
      const load = async () => {
        try {
          const params = new URLSearchParams();
          if (draftFilter && draftFilter !== "all") params.set("status", draftFilter);
          if (focusedJobId) params.set("jobId", focusedJobId);
          const res = await fetch(`/api/admin/drafts?${params.toString()}`);
          if (res.ok) {
            const data = await res.json();
            if (!ignore) {
              setDrafts(data.drafts || []);
              if (data.counts) setDraftCounts(data.counts);
              if (typeof data.answersToday === "number") setAnswersToday(data.answersToday);
              if (data.visitsByJob) setDraftVisitsByJob(data.visitsByJob);
            }
          }
        } catch {
          // Ignore
        }
      };
      load();
      return () => {
        ignore = true;
      };
    }
  }, [activeTab, draftFilter, focusedJobId]);

  const handleDraftOutreach = async (jobId: string) => {
    const existingGroup = drafts.filter((d) => d.job_id === jobId);
    if (existingGroup.some((d) => Boolean(d.sent_at))) {
      if (!window.confirm("Some drafts for this role have been marked as sent. Regenerate anyway?")) {
        return;
      }
    }
    setDraftingJobId(jobId);
    setOutreachError(null);
    try {
      const res = await fetch("/api/admin/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate outreach drafts");
      }
      if (data.failures && data.failures.length > 0) {
        const failureDetails = data.failures
          .map((f: { kind: string; reason: string }) => {
            const kindLabel =
              f.kind === "linkedin_dm"
                ? "LinkedIn DM"
                : f.kind === "linkedin_note"
                ? "LinkedIn note"
                : "Cold email";
            return `${kindLabel} failed: ${f.reason}`;
          })
          .join("; ");
        setOutreachError(`Saved ${data.drafts.length} of 3 (${failureDetails})`);
      } else {
        setOutreachError(null);
      }
      if (typeof data.answersToday === "number") setAnswersToday(data.answersToday);
      setFocusedJobId(jobId);
      setActiveTab("messages");
      setDraftFilter("all");
      await fetchDrafts("all", jobId);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setOutreachError(errMsg);
    } finally {
      setDraftingJobId(null);
    }
  };

  const handleUpdateDraft = async (
    draftId: string,
    updates: { subject?: string; body?: string; status?: "draft" | "approved" | "discarded"; recipient?: string }
  ) => {
    if (updates.status === "discarded") {
      const draft = drafts.find((d) => d.id === draftId);
      if (draft?.sent_at) {
        if (!window.confirm("This draft was marked as sent. Are you sure you want to discard it?")) {
          return;
        }
      }
    }
    setSavingDraftId(draftId);
    try {
      const res = await fetch(`/api/admin/drafts/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update draft");
      }
      setDrafts((prev) => prev.map((d) => (d.id === draftId ? data.draft : d)));
      if (data.counts) setDraftCounts(data.counts);
      setEditingDrafts((prev) => {
        const next = { ...prev };
        delete next[draftId];
        return next;
      });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingDraftId(null);
    }
  };

  const handleGenerateAnswer = async (jobId: string) => {
    if (!questionText.trim()) return;
    setIsGeneratingAnswer(true);
    setAnswerError(null);
    try {
      const res = await fetch("/api/admin/answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId,
          question: questionText.trim(),
          pastedDescription: pastedDescription.trim() || undefined,
          maxWords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate application answer");
      }
      setAnsweringJobId(null);
      setQuestionText("");
      setPastedDescription("");
      setShowPastedDesc(false);
      if (data.counts) setDraftCounts(data.counts);
      if (typeof data.answersToday === "number") setAnswersToday(data.answersToday);
      setFocusedJobId(jobId);
      setActiveTab("messages");
      setDraftFilter("all");
      await fetchDrafts("all", jobId);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setAnswerError(errMsg);
    } finally {
      setIsGeneratingAnswer(false);
    }
  };

  const handleRegenerateAnswer = async (draft: OutreachDraft) => {
    if (draft.sent_at) {
      if (!window.confirm("This answer was already marked as sent. Regenerate anyway?")) {
        return;
      }
    }
    setIsGeneratingAnswer(true);
    try {
      const res = await fetch("/api/admin/answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: draft.job_id,
          question: draft.question || "Tell us about a project you are proud of",
          maxWords: 100,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to regenerate answer");
      }
      if (data.counts) setDraftCounts(data.counts);
      if (typeof data.answersToday === "number") setAnswersToday(data.answersToday);
      await fetchDrafts(draftFilter, focusedJobId || undefined);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setIsGeneratingAnswer(false);
    }
  };

  const handleMarkSent = async (draft: OutreachDraft) => {
    try {
      const res = await fetch(`/api/admin/drafts/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_sent",
          channel: draft.kind,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to mark draft as sent");
      }
      setDrafts((prev) => prev.map((d) => (d.id === draft.id ? data.draft : d)));
      if (data.counts) setDraftCounts(data.counts);
      onJobsRefresh?.();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : String(err));
    }
  };

  const showSendToast = (message: string) => {
    setSendToast(message);
    setTimeout(() => setSendToast(null), 7000);
  };

  const handleSendDraft = async (
    draft: OutreachDraft,
    pending?: { subject?: string; body: string; recipient: string }
  ) => {
    setConfirmSendId(null);
    setSendingDraftId(draft.id);
    try {
      if (pending) {
        const saveRes = await fetch(`/api/admin/drafts/${draft.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "approved",
            subject: pending.subject,
            body: pending.body,
            recipient: pending.recipient,
          }),
        });
        const saveData = await saveRes.json();
        if (!saveRes.ok) {
          showSendToast(saveData.error || "Could not save the draft, nothing was sent");
          return;
        }
        setEditingDrafts((prev) => {
          const next = { ...prev };
          delete next[draft.id];
          return next;
        });
      }
      const res = await fetch(`/api/admin/drafts/${draft.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: emailMode, track: trackVisits }),
      });
      const data = await res.json();
      if (!res.ok) {
        showSendToast(data.error || "Sending failed");
        await fetchDrafts(draftFilter, focusedJobId || undefined);
        return;
      }
      setDrafts((prev) => prev.map((d) => (d.id === draft.id ? { ...d, ...data.draft } : d)));
      if (data.counts) setDraftCounts(data.counts);
      showSendToast(`Sent to ${data.draft.recipient || "the recipient"}`);
      onJobsRefresh?.();
    } catch {
      showSendToast("Sending failed. Check the draft before trying again.");
      await fetchDrafts(draftFilter, focusedJobId || undefined);
    } finally {
      setSendingDraftId(null);
    }
  };

  const handleSendAll = async () => {
    setConfirmSendAll(false);
    setIsSendingAll(true);
    try {
      const res = await fetch("/api/admin/drafts/send-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: emailMode, track: trackVisits }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Send all failed");
      }
      const parts = [`Sent ${data.sent}`];
      if (data.failed) parts.push(`${data.failed} failed`);
      if (data.eligibleLeft) parts.push(`${data.eligibleLeft} still waiting`);
      if (data.stoppedBecause === "daily_cap") parts.push("daily limit reached");
      else if (data.stoppedBecause === "not_configured") parts.push("email sending is not configured");
      else if (data.stoppedBecause) parts.push("stopped early, check the drafts");
      showSendToast(parts.join(", "));
    } catch (err: unknown) {
      showSendToast(err instanceof Error ? err.message : "Send all failed");
    } finally {
      await fetchDrafts(draftFilter, focusedJobId || undefined);
      onJobsRefresh?.();
      setIsSendingAll(false);
    }
  };

  const handleCopyDraft = async (draft: OutreachDraft) => {
    const currentSubject =
      editingDrafts[draft.id]?.subject !== undefined
        ? editingDrafts[draft.id]?.subject
        : draft.subject;
    const currentBody =
      editingDrafts[draft.id]?.body !== undefined
        ? editingDrafts[draft.id]?.body
        : draft.body;

    const textToCopy =
      draft.kind === "email" && currentSubject
        ? `Subject: ${currentSubject}\n\n${currentBody}`
        : currentBody;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopyToast("Copied to clipboard!");
      setTimeout(() => setCopyToast(null), 2500);
    } catch {
      // Fallback
    }
  };

  const handleCopyFormatted = async (draft: OutreachDraft) => {
    const body = editingDrafts[draft.id]?.body !== undefined ? editingDrafts[draft.id].body : draft.body;
    const parts = buildEmailParts(body, emailMode, { track: trackVisits });
    try {
      if (parts.html && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([parts.html], { type: "text/html" }),
            "text/plain": new Blob([parts.text], { type: "text/plain" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(parts.text);
      }
      setCopyToast("Email copied. Paste it into Gmail.");
      setTimeout(() => setCopyToast(null), 2500);
    } catch {
      setCopyToast("Could not copy. Allow clipboard access and try again.");
      setTimeout(() => setCopyToast(null), 3500);
    }
  };

  return {
    drafts,
    setDrafts,
    draftCounts,
    draftFilter,
    setDraftFilter,
    isLoadingDrafts,
    draftingJobId,
    focusedJobId,
    setFocusedJobId,
    savingDraftId,
    copyToast,
    setCopyToast,
    outreachError,
    editingDrafts,
    setEditingDrafts,
    answersToday,
    answeringJobId,
    setAnsweringJobId,
    questionText,
    setQuestionText,
    pastedDescription,
    setPastedDescription,
    showPastedDesc,
    setShowPastedDesc,
    maxWords,
    setMaxWords,
    isGeneratingAnswer,
    answerError,
    setAnswerError,
    sendToast,
    emailMode,
    setEmailMode,
    trackVisits,
    setTrackVisits,
    confirmSendId,
    setConfirmSendId,
    sendingDraftId,
    confirmSendAll,
    setConfirmSendAll,
    isSendingAll,
    draftVisitsByJob,
    fetchDrafts,
    handleDraftOutreach,
    handleUpdateDraft,
    handleGenerateAnswer,
    handleRegenerateAnswer,
    handleMarkSent,
    handleSendDraft,
    handleSendAll,
    handleCopyDraft,
    handleCopyFormatted,
  };
}
