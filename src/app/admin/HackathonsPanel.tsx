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

function formatDeadlineDate(deadline: string | null): string {
  if (!deadline) return "";
  try {
    const d = new Date(deadline);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  } catch {
    return "";
  }
}

export default function HackathonsPanel() {
  const [tab, setTab] = useState<"qualified" | "unsure" | "not_for_you" | "saved">("qualified");
  const [hackathons, setHackathons] = useState<StoredHackathon[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchHackathons = useCallback(async (currentTab: "qualified" | "unsure" | "not_for_you" | "saved") => {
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
          aria-selected={tab === "not_for_you"}
          className={`pill-btn ${tab === "not_for_you" ? "active" : ""}`}
          onClick={() => setTab("not_for_you")}
        >
          Not for you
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
              : tab === "not_for_you"
              ? "No hackathons marked 'Not for you'."
              : "No saved hackathons yet. Click 'Interested' or 'Registered' on a hackathon to save it here."}
          </p>
        </div>
      ) : (
        <div className="admin-jobs-list" role="feed" aria-label="Hackathons list">
          {hackathons.map((h) => {
            const daysLeft = getDaysLeft(h.deadline);
            const dateStr = formatDeadlineDate(h.deadline);
            const rulesUrl = h.rules_url || (h.source === "devpost" ? `${h.url.replace(/\/+$/, "")}/rules` : h.url);

            const soloStatus =
              h.solo_allowed === "yes"
                ? "Solo: allowed"
                : h.solo_allowed === "no"
                ? `Solo: no (team of up to ${h.team_max || 4})`
                : "Solo: unclear";

            const ageLine =
              h.min_age && h.max_age
                ? `Age: ${h.min_age} to ${h.max_age}`
                : h.min_age
                ? `Age: ${h.min_age}+, no upper limit`
                : h.max_age
                ? `Age: up to ${h.max_age}`
                : "Age: 18+, no upper limit";

            const studentsLine =
              h.students_only === "yes"
                ? "Students only: yes"
                : h.students_only === "no"
                ? "Students only: no"
                : "Students only: unclear";

            const indiaLine = h.india_ok ? "Open to India: yes" : "Open to India: no";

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
                      {dateStr && (
                        <>
                          <span className="admin-meta-sep">•</span>
                          <span className="admin-job-date">
                            Closes {dateStr}
                            {daysLeft !== null && ` (${daysLeft} day${daysLeft === 1 ? "" : "s"} left)`}
                          </span>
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

                {/* Eligibility Summary Line */}
                <div style={{ marginTop: "8px", fontSize: "0.85rem", color: "var(--text-muted, #a3a3a3)" }}>
                  <span>{soloStatus}</span>
                  <span style={{ margin: "0 6px" }}>•</span>
                  <span>{indiaLine}</span>
                  <span style={{ margin: "0 6px" }}>•</span>
                  <span>{ageLine}</span>
                  <span style={{ margin: "0 6px" }}>•</span>
                  <span>{studentsLine}</span>
                </div>

                {/* Prize line */}
                {h.prize_text && (
                  <div style={{ marginTop: "6px", font: "500 0.85rem var(--mono)" }}>
                    <strong>Prizes:</strong> {h.prize_text}
                  </div>
                )}

                {/* Rejection / Unsure reason */}
                {(!h.qualifies || h.eligibility_verdict === "not_for_you") && (h.eligibility_reason || h.reject_reason) && (
                  <div style={{ marginTop: "6px", color: "var(--amber, #f59e0b)", fontSize: "0.85rem" }}>
                    <strong>Reason:</strong> {h.eligibility_reason || h.reject_reason}
                  </div>
                )}

                <div className="admin-job-actions" style={{ marginTop: "12px", display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <a
                    href={h.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn secondary btn-sm"
                  >
                    Open
                  </a>
                  {rulesUrl && (
                    <a
                      href={rulesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn secondary btn-sm"
                    >
                      Rules
                    </a>
                  )}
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
