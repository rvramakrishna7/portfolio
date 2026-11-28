import { useState, useEffect } from "react";
import { StoredJob, PipelineJob, TabKey, ViewFilter } from "../types";
import { StoredHackathon } from "@/lib/jobs/repository";
import { hasOpenPossibleReply, formatRelativeTime } from "../lib/helpers";

interface TodayViewProps {
  jobs: StoredJob[];
  pipelineJobs: PipelineJob[];
  lastRunTime: string | null;
  lastSourceCounts: Record<string, number> | null;
  onNavigate: (tab: TabKey, filter?: ViewFilter) => void;
}

function computeDaysLeft(deadline: string | null): number | null {
  if (!deadline) return null;
  const target = new Date(deadline).getTime();
  const today = new Date();
  const diff = target - today.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function TodayView({
  jobs,
  pipelineJobs,
  lastRunTime,
  lastSourceCounts,
  onNavigate,
}: TodayViewProps) {
  const [closingHackathons, setClosingHackathons] = useState<StoredHackathon[]>([]);

  useEffect(() => {
    let ignore = false;
    async function loadHackathons() {
      try {
        const res = await fetch("/api/admin/hackathons?tab=qualified");
        if (res.ok && !ignore) {
          const data = await res.json();
          const list: StoredHackathon[] = data.hackathons || [];
          // Sort by deadline ascending
          const sorted = [...list]
            .filter((h) => h.deadline)
            .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
            .slice(0, 3);
          setClosingHackathons(sorted);
        }
      } catch {
        // Ignore
      }
    }
    loadHackathons();
    return () => {
      ignore = true;
    };
  }, []);

  // Compute counts
  const newJobsCount = jobs.filter((j) => j.status === "new" || j.status === "shortlisted").length;
  const repliesCount = pipelineJobs.filter((p) => hasOpenPossibleReply(p) || p.status === "replied").length;
  const bouncesCount = pipelineJobs.filter((p) => Boolean(p.bouncedAt)).length;
  const followUpsCount = pipelineJobs.filter(
    (p) =>
      p.daysSinceSent >= 5 &&
      p.status !== "replied" &&
      p.status !== "interview" &&
      p.status !== "offer" &&
      p.status !== "rejected"
  ).length;

  // One status sentence
  const summarySentence = `${newJobsCount} new job${newJobsCount === 1 ? "" : "s"} to review. ${repliesCount} repl${repliesCount === 1 ? "y" : "ies"} to read. ${followUpsCount} follow up${followUpsCount === 1 ? "" : "s"} due.`;

  return (
    <div className="admin-today-view" data-testid="today-view">
      <div className="admin-today-hero">
        <h2 className="admin-today-headline">{summarySentence}</h2>
        <p className="admin-today-subhead">
          {lastRunTime ? `Last scan: ${formatRelativeTime(lastRunTime)}` : "Scanner ready"}
        </p>
      </div>

      <div className="admin-today-cards-grid">
        {/* Card 1: Review new jobs */}
        <div className="admin-today-card" data-testid="card-review-jobs">
          <div className="admin-today-card-content">
            <span className="admin-today-card-num">{newJobsCount}</span>
            <h3 className="admin-today-card-title">Review new jobs</h3>
            <p className="admin-today-card-desc">
              Fresh opportunities ingested from verified boards and search discovery.
            </p>
          </div>
          <button
            type="button"
            className="btn primary admin-today-action-btn"
            onClick={() => onNavigate("jobs", "shortlist")}
          >
            Review jobs
          </button>
        </div>

        {/* Card 2: Replies and bounces */}
        <div className="admin-today-card" data-testid="card-replies">
          <div className="admin-today-card-content">
            <span className="admin-today-card-num">{repliesCount + bouncesCount}</span>
            <h3 className="admin-today-card-title">Replies and bounces to check</h3>
            <p className="admin-today-card-desc">
              {bouncesCount > 0
                ? `${bouncesCount} bounced address${bouncesCount === 1 ? "" : "es"} need attention.`
                : "Responses from recruiters across active email and LinkedIn outreach."}
            </p>
          </div>
          <button
            type="button"
            className="btn primary admin-today-action-btn"
            onClick={() => onNavigate("outreach")}
          >
            Check outreach
          </button>
        </div>

        {/* Card 3: Follow ups due */}
        <div className="admin-today-card" data-testid="card-followups">
          <div className="admin-today-card-content">
            <span className="admin-today-card-num">{followUpsCount}</span>
            <h3 className="admin-today-card-title">Follow ups due</h3>
            <p className="admin-today-card-desc">
              Applications sent 5 or more days ago awaiting recruiter response.
            </p>
          </div>
          <button
            type="button"
            className="btn primary admin-today-action-btn"
            onClick={() => onNavigate("outreach")}
          >
            Review follow ups
          </button>
        </div>
      </div>

      {/* Hackathons strip */}
      <div className="admin-today-hackathons-strip" data-testid="hackathons-strip">
        <div className="admin-today-strip-header">
          <h3>Hackathons closing soon</h3>
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={() => onNavigate("hackathons")}
          >
            View all ↗
          </button>
        </div>
        {closingHackathons.length > 0 ? (
          <div className="admin-today-hackathons-list">
            {closingHackathons.map((h) => {
              const daysLeft = computeDaysLeft(h.deadline);

              return (
                <div key={h.id} className="admin-today-hackathon-item">
                  <div className="admin-today-hackathon-info">
                    <span className="admin-today-hackathon-title">{h.title}</span>
                    <span className="admin-today-hackathon-meta">
                      {h.organizer || h.source} • {h.mode}
                    </span>
                  </div>
                  {daysLeft !== null && (
                    <span className="admin-today-hackathon-badge">
                      {daysLeft}d left
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="admin-today-hackathons-empty">
            <p>No qualified hackathons closing this week.</p>
          </div>
        )}
      </div>

      {/* Last import result */}
      <div className="admin-today-import-footer">
        <span>Sources synced: </span>
        {lastSourceCounts ? (
          Object.entries(lastSourceCounts).map(([src, count]) => (
            <span key={src} className="admin-today-import-tag">
              {src} ({count})
            </span>
          ))
        ) : (
          <span className="admin-today-import-tag">All sources up to date</span>
        )}
      </div>
    </div>
  );
}
