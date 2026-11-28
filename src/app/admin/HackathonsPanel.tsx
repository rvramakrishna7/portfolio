"use client";

import { useState, useEffect, useCallback } from "react";
import { StoredHackathon } from "../../lib/jobs/repository";

function getDaysLeft(deadline: string | null): number | null {
  if (!deadline) return null;
  try {
    const diff = new Date(deadline).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  } catch {
    return null;
  }
}

export default function HackathonsPanel() {
  const [tab, setTab] = useState<"qualified" | "unsure" | "saved">("qualified");
  const [hackathons, setHackathons] = useState<StoredHackathon[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchHackathons = useCallback(async (currentTab: "qualified" | "unsure" | "saved") => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/hackathons?tab=${currentTab}`);
      if (res.ok) {
        const data = await res.json();
        setHackathons(data.hackathons || []);
      }
    } catch {
      // Ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/admin/hackathons?tab=${tab}`);
        if (res.ok && !ignore) {
          const data = await res.json();
          setHackathons(data.hackathons || []);
        }
      } catch {
        // Ignore
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [tab]);

  const handleStatusChange = async (id: string, status: StoredHackathon["status"]) => {
    try {
      const res = await fetch(`/api/admin/hackathons/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        await fetchHackathons(tab);
      }
    } catch {
      // Ignore
    }
  };

  const handleImportNow = async () => {
    setIsImporting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/hackathons/import", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Import failed");
      }
      setFeedback(`Import completed: ${data.qualified} qualified, ${data.unsure} unsure, ${data.rejected} rejected.`);
      await fetchHackathons(tab);
    } catch (err: unknown) {
      setFeedback(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="admin-hackathons-section" data-testid="hackathons-panel">
      <div className="admin-panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2>Hackathons</h2>
          <p className="admin-panel-desc">Curated high-value hackathons offering cash, gadgets, or job opportunities.</p>
        </div>
        <button
          type="button"
          className="btn primary btn-sm"
          onClick={handleImportNow}
          disabled={isImporting}
        >
          {isImporting ? "Importing..." : "Import now"}
        </button>
      </div>

      {feedback && (
        <div className="admin-feedback-box" role="status" style={{ marginBottom: "16px" }}>
          <p style={{ margin: 0 }}>{feedback}</p>
        </div>
      )}

      <div className="admin-view-pills" style={{ marginBottom: "16px" }} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "qualified"}
          className={`pill-btn ${tab === "qualified" ? "active" : ""}`}
          onClick={() => setTab("qualified")}
        >
          Qualified
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "unsure"}
          className={`pill-btn ${tab === "unsure" ? "active" : ""}`}
          onClick={() => setTab("unsure")}
        >
          Unsure
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "saved"}
          className={`pill-btn ${tab === "saved" ? "active" : ""}`}
          onClick={() => setTab("saved")}
        >
          Saved
        </button>
      </div>

      {isLoading ? (
        <div className="admin-loading" role="status">Loading hackathons...</div>
      ) : hackathons.length === 0 ? (
        <div className="admin-empty-card">
          <h3>No hackathons found in this view</h3>
          <p>
            {tab === "qualified"
              ? "No qualified hackathons open right now. Click 'Import now' to scan Devpost, Devfolio, and Telegram."
              : tab === "unsure"
              ? "No unsure hackathons."
              : "No saved hackathons yet. Click 'Interested' or 'Registered' on a hackathon to save it here."}
          </p>
        </div>
      ) : (
        <div className="admin-jobs-list" role="feed" aria-label="Hackathons list">
          {hackathons.map((h) => {
            const daysLeft = getDaysLeft(h.deadline);

            return (
              <article key={h.id} className="admin-job-card" data-hackathon-id={h.id}>
                <div className="admin-job-top">
                  <div className="admin-job-main">
                    <h3 className="admin-job-title">{h.title}</h3>
                    <div className="admin-job-meta">
                      {h.organizer && <span className="admin-job-company">{h.organizer}</span>}
                      {h.organizer && <span className="admin-meta-sep">•</span>}
                      <span className="admin-job-source-tag">via {h.source}</span>
                      <span className="admin-meta-sep">•</span>
                      <span>{h.mode}</span>
                      {h.location && <span> ({h.location})</span>}
                      {daysLeft !== null && (
                        <>
                          <span className="admin-meta-sep">•</span>
                          <span className="admin-job-date">{daysLeft} day{daysLeft === 1 ? "" : "s"} left</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="admin-job-badges">
                    {h.fee_known && h.fee_inr === null && <span className="badge geo-badge worldwide">Free</span>}
                    {h.has_cash && <span className="badge score-badge">Cash prize</span>}
                    {h.has_gadget && <span className="badge exp-badge fresher">Gadgets</span>}
                    {h.has_job && <span className="badge exp-badge junior">Job or internship</span>}
                  </div>
                </div>

                {h.prize_text && (
                  <div style={{ marginTop: "8px", font: "500 0.85rem var(--mono)" }}>
                    <strong>Prizes:</strong> {h.prize_text}
                  </div>
                )}

                {!h.qualifies && h.reject_reason && (
                  <div style={{ marginTop: "8px", color: "var(--amber, #f59e0b)", fontSize: "0.85rem" }}>
                    <strong>Reason:</strong> {h.reject_reason}
                  </div>
                )}

                <div className="admin-job-actions" style={{ marginTop: "12px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <a
                    href={h.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn secondary btn-sm"
                  >
                    Open
                  </a>
                  <button
                    type="button"
                    className={`btn btn-sm ${h.status === "interested" ? "primary" : "ghost"}`}
                    onClick={() => handleStatusChange(h.id, "interested")}
                  >
                    Interested
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${h.status === "registered" ? "primary" : "ghost"}`}
                    onClick={() => handleStatusChange(h.id, "registered")}
                  >
                    Registered
                  </button>
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={() => handleStatusChange(h.id, "skipped")}
                  >
                    Skip
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
