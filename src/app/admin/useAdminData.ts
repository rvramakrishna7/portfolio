import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { TabKey } from "./types";
import { useAdminJobs } from "./hooks/useAdminJobs";
import { useAdminDrafts } from "./hooks/useAdminDrafts";
import { useAdminPipeline } from "./hooks/useAdminPipeline";
import { useAdminSettings } from "./hooks/useAdminSettings";
import { useAdminVisits } from "./hooks/useAdminVisits";

export function useAdminData() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("today");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const fetchJobsRef = useRef<() => void>(() => {});

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/admin/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  };

  const draftsHook = useAdminDrafts(activeTab, setActiveTab, () => {
    fetchJobsRef.current();
  });

  const jobsHook = useAdminJobs(
    draftsHook.drafts,
    draftsHook.setDrafts,
    draftsHook.setEditingDrafts,
    draftsHook.setCopyToast
  );

  useEffect(() => {
    fetchJobsRef.current = jobsHook.fetchJobs;
  }, [jobsHook.fetchJobs]);

  const pipelineHook = useAdminPipeline(activeTab, () => {
    fetchJobsRef.current();
  });

  const settingsHook = useAdminSettings(activeTab, () => {
    fetchJobsRef.current();
  });

  const visitsHook = useAdminVisits(activeTab);

  return {
    activeTab,
    setActiveTab,
    isLoggingOut,
    handleLogout,
    jobsHook,
    draftsHook,
    pipelineHook,
    settingsHook,
    visitsHook,
  };
}
