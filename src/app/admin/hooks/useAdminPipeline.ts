import { useState, useEffect, useCallback } from "react";
import { TabKey, PipelineJob } from "../types";

export function useAdminPipeline(activeTab: TabKey, onPipelineChange?: () => void) {
  const [pipelineJobs, setPipelineJobs] = useState<PipelineJob[]>([]);
  const [isLoadingPipeline, setIsLoadingPipeline] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [isCheckingReplies, setIsCheckingReplies] = useState(false);
  const [replyCheckToast, setReplyCheckToast] = useState<string | null>(null);

  const fetchPipeline = useCallback(async () => {
    setIsLoadingPipeline(true);
    setPipelineError(null);
    try {
      const res = await fetch("/api/admin/pipeline");
      if (!res.ok) throw new Error("Failed to load pipeline");
      const data = await res.json();
      setPipelineJobs(data.pipeline || []);
    } catch (err: unknown) {
      setPipelineError(err instanceof Error ? err.message : "Failed to load pipeline");
    } finally {
      setIsLoadingPipeline(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "pipeline" || activeTab === "outreach" || activeTab === "today") {
      let ignore = false;
      const load = async () => {
        setIsLoadingPipeline(true);
        setPipelineError(null);
        try {
          const res = await fetch("/api/admin/pipeline");
          if (!res.ok) throw new Error("Failed to load pipeline");
          const data = await res.json();
          if (!ignore) {
            setPipelineJobs(data.pipeline || []);
          }
        } catch (err: unknown) {
          if (!ignore) {
            setPipelineError(err instanceof Error ? err.message : "Failed to load pipeline");
          }
        } finally {
          if (!ignore) {
            setIsLoadingPipeline(false);
          }
        }
      };
      load();
      return () => {
        ignore = true;
      };
    }
  }, [activeTab]);

  const handlePipelineStatus = async (
    jobId: string,
    newStatus: "replied" | "interview" | "offer" | "rejected"
  ) => {
    try {
      const res = await fetch(`/api/admin/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setPipelineJobs((prev) =>
          prev.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j))
        );
        fetchPipeline();
        onPipelineChange?.();
      }
    } catch {
      // Ignore
    }
  };

  const handleCheckRepliesNow = async () => {
    setIsCheckingReplies(true);
    setReplyCheckToast(null);
    try {
      const res = await fetch("/api/admin/replies/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Reply check failed");
      }
      setReplyCheckToast(
        data.error
          ? `Reply check problem: ${data.error}`
          : `Checked ${data.checked || 0} messages (${data.exactMatches || 0} exact, ${data.possibleMatches || 0} possible)${
              data.sentMarked ? `. Found ${data.sentMarked} sent from Gmail` : ""
            }${data.bounces ? `. ${data.bounces} email${data.bounces === 1 ? "" : "s"} bounced (address not found)` : ""}${data.sentError ? `. Sent folder problem: ${data.sentError}` : ""}`
      );
      setTimeout(() => setReplyCheckToast(null), data.error ? 10000 : 5000);
      await fetchPipeline();
      onPipelineChange?.();
    } catch (err: unknown) {
      setReplyCheckToast(err instanceof Error ? err.message : "Reply check failed");
      setTimeout(() => setReplyCheckToast(null), 4000);
    } finally {
      setIsCheckingReplies(false);
    }
  };

  const handleDismissPossibleReply = (jobId: string) => {
    setPipelineJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, possibleReply: null } : j))
    );
  };

  return {
    pipelineJobs,
    setPipelineJobs,
    isLoadingPipeline,
    pipelineError,
    isCheckingReplies,
    replyCheckToast,
    fetchPipeline,
    handlePipelineStatus,
    handleCheckRepliesNow,
    handleDismissPossibleReply,
  };
}
