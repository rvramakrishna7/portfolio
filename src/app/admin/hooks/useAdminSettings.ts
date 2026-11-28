import { useState, useEffect, useCallback } from "react";
import { TabKey, CustomBoard, InboundChannel } from "../types";

export function useAdminSettings(activeTab: TabKey, onJobsRefresh?: () => void) {
  const [customBoards, setCustomBoards] = useState<CustomBoard[]>([]);
  const [newBoardKind, setNewBoardKind] = useState<"greenhouse" | "lever" | "ashby">("greenhouse");
  const [newBoardSlug, setNewBoardSlug] = useState("");
  const [newBoardLabel, setNewBoardLabel] = useState("");
  const [isAddingBoard, setIsAddingBoard] = useState(false);
  const [boardFeedback, setBoardFeedback] = useState<string | null>(null);

  const [channels, setChannels] = useState<InboundChannel[]>([]);
  const [newChannelUsername, setNewChannelUsername] = useState("");
  const [newChannelTitle, setNewChannelTitle] = useState("");
  const [newChannelKind, setNewChannelKind] = useState<"jobs" | "hackathons">("jobs");
  const [isAddingChannel, setIsAddingChannel] = useState(false);
  const [isImportingChannels, setIsImportingChannels] = useState(false);
  const [channelFeedback, setChannelFeedback] = useState<string | null>(null);

  const [searchUsageToday, setSearchUsageToday] = useState<{
    countToday: number;
    dailyQuota: number;
    providerName?: string;
    creditsLeft?: number | null;
    allowanceType?: "lifetime" | "monthly" | "none";
    totalAllowance?: number | null;
  } | null>(null);
  const [isSearchingWeb, setIsSearchingWeb] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);

  const [isTestingGroq, setIsTestingGroq] = useState(false);
  const [groqTestResults, setGroqTestResults] = useState<{
    triage: { model: string; status: "ok" | "error"; error: string | null };
    outreach: { model: string; status: "ok" | "error"; error: string | null };
  } | null>(null);

  const fetchCustomBoards = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/boards");
      if (res.ok) {
        const data = await res.json();
        setCustomBoards(data.boards || []);
      }
    } catch {
      // Ignore
    }
  }, []);

  const fetchChannels = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/channels");
      if (res.ok) {
        const data = await res.json();
        setChannels(data.channels || []);
      }
    } catch {
      // Ignore
    }
  }, []);

  const fetchSearchUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/search/discovery");
      if (res.ok) {
        const data = await res.json();
        setSearchUsageToday({
          countToday: data.countToday,
          dailyQuota: data.dailyQuota,
          providerName: data.providerName,
          creditsLeft: data.creditsLeft,
          allowanceType: data.allowanceType,
          totalAllowance: data.totalAllowance,
        });
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if (activeTab === "settings") {
      let ignore = false;
      const load = async () => {
        try {
          const [boardsRes, channelsRes, searchRes] = await Promise.all([
            fetch("/api/admin/boards"),
            fetch("/api/admin/channels"),
            fetch("/api/admin/search/discovery"),
          ]);
          if (boardsRes.ok) {
            const data = await boardsRes.json();
            if (!ignore) {
              setCustomBoards(data.boards || []);
            }
          }
          if (channelsRes.ok) {
            const data = await channelsRes.json();
            if (!ignore) {
              setChannels(data.channels || []);
            }
          }
          if (searchRes.ok) {
            const data = await searchRes.json();
            if (!ignore) {
              setSearchUsageToday({
                countToday: data.countToday,
                dailyQuota: data.dailyQuota,
                providerName: data.providerName,
                creditsLeft: data.creditsLeft,
                allowanceType: data.allowanceType,
                totalAllowance: data.totalAllowance,
              });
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
  }, [activeTab]);

  const handleAddBoard = async () => {
    if (!newBoardSlug.trim()) return;
    setIsAddingBoard(true);
    setBoardFeedback(null);
    try {
      const res = await fetch("/api/admin/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: newBoardKind,
          slug: newBoardSlug.trim(),
          label: newBoardLabel.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add custom board");
      }
      setBoardFeedback(`Board '${newBoardSlug}' added successfully.`);
      setNewBoardSlug("");
      setNewBoardLabel("");
      await fetchCustomBoards();
    } catch (err: unknown) {
      setBoardFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsAddingBoard(false);
    }
  };

  const handleDeleteBoard = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/boards?id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await fetchCustomBoards();
      }
    } catch {
      // Ignore
    }
  };

  const handleAddChannel = async () => {
    if (!newChannelUsername.trim()) return;
    setIsAddingChannel(true);
    setChannelFeedback(null);
    try {
      const res = await fetch("/api/admin/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newChannelUsername.trim(),
          kind: newChannelKind,
          title: newChannelTitle.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add channel");
      }
      setChannelFeedback(`Channel '@${data.channel?.username || newChannelUsername}' added successfully.`);
      setNewChannelUsername("");
      setNewChannelTitle("");
      await fetchChannels();
    } catch (err: unknown) {
      setChannelFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsAddingChannel(false);
    }
  };

  const handleToggleChannel = async (id: string, currentEnabled: boolean) => {
    try {
      const res = await fetch(`/api/admin/channels/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !currentEnabled }),
      });
      if (res.ok) {
        await fetchChannels();
      }
    } catch {
      // Ignore
    }
  };

  const handleDeleteChannel = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/channels/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await fetchChannels();
      }
    } catch {
      // Ignore
    }
  };

  const handleImportChannels = async () => {
    setIsImportingChannels(true);
    setChannelFeedback(null);
    try {
      const res = await fetch("/api/admin/channels/import", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Import failed");
      }
      const channelErrors = (data.channels || [])
        .filter((c: { error?: string | null; username: string }) => Boolean(c.error))
        .map((c: { error: string; username: string }) => `@${c.username}: ${c.error}`);

      const summaryParts = [
        `Channels read: ${data.channels?.length || 0}`,
        `New jobs: ${data.totalNew ?? data.totalKept ?? 0}`,
        `Hidden by exp: ${data.totalHiddenExperience || 0}`,
        `Hidden by batch: ${data.totalHiddenBatch || 0}`,
        `Scam flagged: ${data.totalFlagged || 0}`,
      ];

      let msg = `Import completed: ${summaryParts.join(", ")}.`;
      if (channelErrors.length > 0) {
        msg += ` Note: ${channelErrors.length} channel(s) reported issues:\n${channelErrors.join("\n")}`;
      }
      setChannelFeedback(msg);
      await fetchChannels();
      onJobsRefresh?.();
    } catch (err: unknown) {
      setChannelFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsImportingChannels(false);
    }
  };

  const handleRunWebSearch = async () => {
    setIsSearchingWeb(true);
    setSearchFeedback(null);
    try {
      const res = await fetch("/api/admin/search/discovery", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Web search discovery failed");
      }
      setSearchFeedback(`Search discovery complete: ${data.added} added, ${data.duplicates} duplicates, ${data.filtered} filtered (${data.countToday}/${data.dailyQuota || 20} queries used today).`);
      await fetchSearchUsage();
      onJobsRefresh?.();
    } catch (err: unknown) {
      setSearchFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsSearchingWeb(false);
    }
  };

  const handleTestGroqModels = async () => {
    setIsTestingGroq(true);
    try {
      const res = await fetch("/api/admin/llm/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setGroqTestResults({
          triage: { model: "triage", status: "error", error: data?.error || `http ${res.status}` },
          outreach: { model: "outreach", status: "error", error: data?.error || `http ${res.status}` },
        });
        return;
      }
      setGroqTestResults(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "network error";
      setGroqTestResults({
        triage: { model: "triage", status: "error", error: msg },
        outreach: { model: "outreach", status: "error", error: msg },
      });
    } finally {
      setIsTestingGroq(false);
    }
  };

  return {
    customBoards,
    newBoardKind,
    setNewBoardKind,
    newBoardSlug,
    setNewBoardSlug,
    newBoardLabel,
    setNewBoardLabel,
    isAddingBoard,
    boardFeedback,
    handleAddBoard,
    handleDeleteBoard,
    channels,
    newChannelUsername,
    setNewChannelUsername,
    newChannelTitle,
    setNewChannelTitle,
    newChannelKind,
    setNewChannelKind,
    isAddingChannel,
    isImportingChannels,
    channelFeedback,
    handleImportChannels,
    handleAddChannel,
    handleToggleChannel,
    handleDeleteChannel,
    searchUsageToday,
    isSearchingWeb,
    searchFeedback,
    handleRunWebSearch,
    isTestingGroq,
    groqTestResults,
    handleTestGroqModels,
  };
}
