import { useState, useEffect, useCallback, useRef } from "react";
import {
  StoredJob,
  ViewFilter,
  HiddenReasonsCounts,
  OutreachDraft,
} from "../types";
import { MAX_AGE_DAYS_DEFAULT } from "@/config/job-profile";

export function useAdminJobs(
  drafts: OutreachDraft[],
  setDrafts: React.Dispatch<React.SetStateAction<OutreachDraft[]>>,
  setEditingDrafts: React.Dispatch<React.SetStateAction<Record<string, { subject?: string; body: string; recipient?: string }>>>,
  setCopyToast: (msg: string | null) => void
) {
  const [jobs, setJobs] = useState<StoredJob[]>([]);
  const [viewCounts, setViewCounts] = useState<{
    shortlist: number;
    maybe: number;
    inbox: number;
    hidden: number;
    all: number;
    reasons?: HiddenReasonsCounts;
  }>({ shortlist: 0, maybe: 0, inbox: 0, hidden: 0, all: 0 });
  const [stats, setStats] = useState({
    jobsFound: 0,
    newToday: 0,
    applied: 0,
    replies: 0,
    visits: 0,
  });
  const [lastRunTime, setLastRunTime] = useState<string | null>(null);
  const [lastSourceCounts, setLastSourceCounts] = useState<Record<string, number> | null>(null);
  const [lastRunStats, setLastRunStats] = useState<{
    llmCalls: number;
    llmErrors?: number;
    llmLastError?: string;
    llmErrorReasons?: Record<string, number>;
    sources?: Record<string, { status: string; count: number; error?: string; note?: string }>;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [viewFilter, setViewFilter] = useState<ViewFilter>("shortlist");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [maxAgeDays, setMaxAgeDays] = useState<number>(MAX_AGE_DAYS_DEFAULT);
  const [reasonFilter, setReasonFilter] = useState<string>("");

  const [isSearching, setIsSearching] = useState(false);
  const [searchProgress, setSearchProgress] = useState<string | null>(null);

  const [showAddJobs, setShowAddJobs] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [waFile, setWaFile] = useState<File | null>(null);
  const [isSubmittingPaste, setIsSubmittingPaste] = useState(false);
  const [isSubmittingUrl, setIsSubmittingUrl] = useState(false);
  const [isUploadingWa, setIsUploadingWa] = useState(false);
  const [inboundFeedback, setInboundFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pastedDescriptions, setPastedDescriptions] = useState<Record<string, string>>({});
  const [descriptionBusy, setDescriptionBusy] = useState<string | null>(null);
  const [isRechecking, setIsRechecking] = useState(false);

  const fetchJobs = useCallback(async () => {
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      params.set("view", viewFilter);
      params.set("maxAgeDays", String(maxAgeDays));
      if (sourceFilter) params.set("source", sourceFilter);
      if (searchQuery) params.set("q", searchQuery);
      if (viewFilter === "hidden" && reasonFilter) params.set("reason", reasonFilter);

      const res = await fetch(`/api/admin/jobs?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Failed to load jobs (HTTP ${res.status})`);
      }
      const data = await res.json();
      setJobs(data.jobs || []);
      if (data.viewCounts) setViewCounts(data.viewCounts);
      if (data.stats) setStats(data.stats);
      if (data.lastRun?.finished_at) {
        setLastRunTime(data.lastRun.finished_at);
        setLastSourceCounts(data.lastRun.source_counts || null);
        if (data.lastRun.stats) {
          setLastRunStats({
            llmCalls: data.lastRun.stats.llmCalls || 0,
            llmErrors: data.lastRun.stats.llmErrors ?? 0,
            llmLastError: data.lastRun.stats.llmLastError,
            llmErrorReasons: data.lastRun.stats.llmErrorReasons,
            sources: data.lastRun.stats.sources,
          });
        }
      }
    } catch (err: unknown) {
      setFetchError(
        err instanceof Error
          ? err.message
          : "Database connection unavailable or failed to load data."
      );
    } finally {
      setIsLoading(false);
    }
  }, [viewFilter, sourceFilter, searchQuery, maxAgeDays, reasonFilter]);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const params = new URLSearchParams();
        params.set("view", viewFilter);
        params.set("maxAgeDays", String(maxAgeDays));
        if (sourceFilter) params.set("source", sourceFilter);
        if (searchQuery) params.set("q", searchQuery);
        if (viewFilter === "hidden" && reasonFilter) params.set("reason", reasonFilter);

        const res = await fetch(`/api/admin/jobs?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`Failed to load jobs (HTTP ${res.status})`);
        }
        const data = await res.json();
        if (!ignore) {
          setJobs(data.jobs || []);
          if (data.viewCounts) setViewCounts(data.viewCounts);
          if (data.stats) setStats(data.stats);
          if (data.lastRun?.finished_at) {
            setLastRunTime(data.lastRun.finished_at);
            setLastSourceCounts(data.lastRun.source_counts || null);
            if (data.lastRun.stats) {
              setLastRunStats({
                llmCalls: data.lastRun.stats.llmCalls || 0,
                llmErrors: data.lastRun.stats.llmErrors ?? 0,
                llmLastError: data.lastRun.stats.llmLastError,
                llmErrorReasons: data.lastRun.stats.llmErrorReasons,
                sources: data.lastRun.stats.sources,
              });
            }
          }
        }
      } catch (err: unknown) {
        if (!ignore) {
          setFetchError(
            err instanceof Error
              ? err.message
              : "Database connection unavailable or failed to load data."
          );
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, [viewFilter, sourceFilter, searchQuery, maxAgeDays, reasonFilter]);

  const handleSaveDescription = async (jobId: string, fetchFromLink: boolean) => {
    setDescriptionBusy(jobId);
    try {
      const res = await fetch(`/api/admin/jobs/${jobId}/description`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fetchFromLink ? { fetchFromLink: true } : { description: pastedDescriptions[jobId] || "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the description");
      setCopyToast(
        data.hidden
          ? `Saved. This job needs experience${data.minYears ? ` (${data.minYears}+ years)` : ""}, so it is hidden.`
          : data.aiChecked
          ? data.verdict === "yes"
            ? "Saved. The AI read it: a fresher can apply."
            : "Saved. The AI could not find an experience requirement, check it yourself."
          : "Saved. The AI is not set up, so only the rules checked it."
      );
      setPastedDescriptions((prev) => ({ ...prev, [jobId]: "" }));
      await fetchJobs();
    } catch (err: unknown) {
      setCopyToast(err instanceof Error ? err.message : "Could not save the description");
    } finally {
      setDescriptionBusy(null);
      setTimeout(() => setCopyToast(null), 9000);
    }
  };

  const handleRecheckExperience = async () => {
    setIsRechecking(true);
    try {
      const res = await fetch("/api/admin/jobs/recheck-experience", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI check failed");
      setCopyToast(
        data.error && data.checked === 0
          ? `AI check problem: ${data.error}`
          : `AI read ${data.checked} jobs and hid ${data.hidden} that need experience. ${
              data.remaining > 0 ? `${data.remaining} left, click again.` : "All done."
            }`
      );
      await fetchJobs();
    } catch (err: unknown) {
      setCopyToast(err instanceof Error ? err.message : "AI check failed");
    } finally {
      setIsRechecking(false);
      setTimeout(() => setCopyToast(null), 8000);
    }
  };

  const handleRunSearch = async () => {
    if (isSearching) return;
    setIsSearching(true);
    setSearchProgress("Starting search across sources...");

    try {
      const startRes = await fetch("/api/admin/search/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!startRes.ok) throw new Error("Could not initiate job search");
      const { runId, pendingTriage, totalFetched, remainingBoards } = await startRes.json();

      if (remainingBoards > 0) {
        setSearchProgress(`Fetched ${totalFetched} listings. Boards: ${remainingBoards} left. Triaging: ${pendingTriage} pending...`);
      } else {
        setSearchProgress(`Fetched ${totalFetched} listings. Triaging ${pendingTriage} opportunities...`);
      }

      let done = false;

      while (!done) {
        const stepRes = await fetch("/api/admin/search/step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ runId, batchSize: 15 }),
        });
        if (!stepRes.ok) throw new Error("Error during triage step");
        const stepData = await stepRes.json();
        done = stepData.done;
        const boardsLeft = stepData.remainingBoards ?? 0;
        const triageLeft = stepData.pendingTriage ?? stepData.remaining ?? 0;

        if (boardsLeft > 0) {
          setSearchProgress(`Boards: ${boardsLeft} left. Triaging: ${triageLeft} pending...`);
        } else {
          setSearchProgress(`Triaging: ${triageLeft} opportunities remaining...`);
        }
        if (done) break;
      }

      setSearchProgress("Search complete! Reloading opportunities...");
      await fetchJobs();
    } catch (err: unknown) {
      setSearchProgress(
        `Search failed: ${err instanceof Error ? err.message : "Network error"}`
      );
    } finally {
      setIsSearching(false);
      setTimeout(() => setSearchProgress(null), 5000);
    }
  };

  const handleUpdateStatus = async (
    id: string,
    newStatus: StoredJob["status"]
  ) => {
    try {
      const res = await fetch(`/api/admin/jobs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setJobs((prev) =>
          prev.map((j) => (j.id === id ? { ...j, status: newStatus } : j))
        );
        fetchJobs();
      }
    } catch {
      // Silent error fallback for action
    }
  };

  const handlePasteSubmit = async () => {
    if (!pasteText.trim()) return;
    setIsSubmittingPaste(true);
    setInboundFeedback(null);
    try {
      const res = await fetch("/api/admin/inbound/paste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: pasteText }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process text");
      }
      setInboundFeedback(`Added ${data.added}, skipped ${data.duplicates} duplicates, ${data.filtered} filtered.`);
      setPasteText("");
      await fetchJobs();
    } catch (err: unknown) {
      setInboundFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsSubmittingPaste(false);
    }
  };

  const handleUrlSubmit = async () => {
    if (!pasteUrl.trim()) return;
    setIsSubmittingUrl(true);
    setInboundFeedback(null);
    try {
      const res = await fetch("/api/admin/inbound/paste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: pasteUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch URL");
      }
      setInboundFeedback(`Added ${data.added}, skipped ${data.duplicates} duplicates, ${data.filtered} filtered.`);
      setPasteUrl("");
      await fetchJobs();
    } catch (err: unknown) {
      setInboundFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsSubmittingUrl(false);
    }
  };

  const handleWhatsAppUpload = async () => {
    if (!waFile) return;
    setIsUploadingWa(true);
    setInboundFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", waFile);
      const res = await fetch("/api/admin/inbound/whatsapp", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to import WhatsApp export");
      }
      setInboundFeedback(
        `Imported: Added ${data.added}, skipped ${data.duplicates} duplicates, ${data.filtered} filtered (parsed ${data.parsedJobs} jobs from ${data.totalMessages} messages).`
      );
      setWaFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await fetchJobs();
    } catch (err: unknown) {
      setInboundFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsUploadingWa(false);
    }
  };

  const handleUseContact = async (
    jobId: string,
    contact: { email: string; name: string | null; linkedinUrl: string | null }
  ): Promise<string> => {
    const { email, name } = contact;
    try {
      const saved = await fetch(`/api/admin/jobs/${jobId}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, linkedinUrl: contact.linkedinUrl }),
      });
      if (!saved.ok) {
        const err = await saved.json().catch(() => ({}));
        return err.error || "Could not save the contact";
      }
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                contact_email: email,
                contact_url: contact.linkedinUrl || j.contact_url,
                raw: { ...((j.raw as Record<string, unknown> | null) || {}), contactName: name },
              }
            : j
        )
      );
    } catch {
      return "Could not save the contact";
    }
    const who = name ? `${name} (${email})` : email;
    const draft = drafts.find(
      (d) => d.job_id === jobId && d.kind === "email" && !d.sent_at && d.status !== "discarded"
    );
    if (!draft) {
      try {
        await navigator.clipboard.writeText(email);
      } catch {
        // clipboard may be blocked
      }
      return `Saved ${who}. Click Draft outreach: the email will greet ${name ? name.split(" ")[0] : "them"} and use this address.`;
    }
    try {
      const res = await fetch(`/api/admin/drafts/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the recipient");
      setDrafts((prev) => prev.map((d) => (d.id === draft.id ? data.draft : d)));
      setEditingDrafts((prev) => {
        const next = { ...prev };
        delete next[draft.id];
        return next;
      });
      return `Saved ${who} and set it as the recipient. Click Draft outreach again to greet ${name ? name.split(" ")[0] : "them"} by name.`;
    } catch (err: unknown) {
      return err instanceof Error ? err.message : "Could not save the recipient";
    }
  };

  const ALL_SOURCES = [
    "remoteok",
    "jobicy",
    "arbeitnow",
    "weworkremotely",
    "greenhouse",
    "lever",
    "ashby",
    "hn",
    "linkedin",
    "email",
    "telegram",
    "whatsapp",
    "paste",
  ] as const;

  const availableSources = Array.from(
    new Set([
      ...ALL_SOURCES,
      ...jobs.map((j) => j.source).filter(Boolean),
    ])
  );

  return {
    jobs,
    setJobs,
    viewCounts,
    setViewCounts,
    stats,
    setStats,
    lastRunTime,
    lastSourceCounts,
    lastRunStats,
    isLoading,
    fetchError,
    viewFilter,
    setViewFilter,
    sourceFilter,
    setSourceFilter,
    searchQuery,
    setSearchQuery,
    maxAgeDays,
    setMaxAgeDays,
    reasonFilter,
    setReasonFilter,
    isSearching,
    searchProgress,
    showAddJobs,
    setShowAddJobs,
    pasteText,
    setPasteText,
    pasteUrl,
    setPasteUrl,
    waFile,
    setWaFile,
    isSubmittingPaste,
    isSubmittingUrl,
    isUploadingWa,
    inboundFeedback,
    fileInputRef,
    pastedDescriptions,
    setPastedDescriptions,
    descriptionBusy,
    isRechecking,
    availableSources,
    fetchJobs,
    handleSaveDescription,
    handleRecheckExperience,
    handleRunSearch,
    handleUpdateStatus,
    handlePasteSubmit,
    handleUrlSubmit,
    handleWhatsAppUpload,
    handleUseContact,
  };
}
