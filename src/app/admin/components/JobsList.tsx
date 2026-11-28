import React from "react";
import { StoredJob, ViewFilter } from "../types";
import { formatJobAge } from "@/lib/jobs/freshness";

export interface JobsListProps {
  jobs: StoredJob[];
  selectedIndex: number;
  onSelectJob: (index: number) => void;
  viewFilter: ViewFilter;
  handleUpdateStatus: (jobId: string, status: StoredJob["status"]) => void;
  listRef?: React.RefObject<HTMLDivElement | null>;
}

export function JobsList({
  jobs,
  selectedIndex,
  onSelectJob,
  viewFilter,
  handleUpdateStatus,
  listRef,
}: JobsListProps) {
  return (
    <div className="admin-jobs-list-pane admin-jobs-list" ref={listRef} aria-label="Job opportunities list">
      {jobs.map((job, idx) => {
        const isSelected = idx === selectedIndex;

        // Compute max 3 chips
        const chips: string[] = [];
        if (job.exp_class === "fresher") chips.push("Fresher fit");
        else if (job.exp_class === "junior") chips.push("Junior");

        if (job.geo_eligibility === "worldwide") chips.push("Worldwide");
        else if (job.geo_eligibility === "india_ok") chips.push("India OK");

        if (chips.length < 3 && job.status === "new") chips.push("New");
        if (chips.length < 3 && job.contact_email) chips.push("Email ready");

        return (
          <div
            key={job.id}
            className={`admin-job-row-card admin-job-card${isSelected ? " selected" : ""}`}
            onClick={() => onSelectJob(idx)}
            data-job-id={job.id}
          >
            <div className="admin-job-row-header">
              <span className="admin-job-row-company admin-job-company">{job.company}</span>
              <span className="admin-job-row-age">{formatJobAge(job.posted_at, job.fetched_at)}</span>
            </div>
            <h4 className="admin-job-row-title admin-job-title">{job.title}</h4>
            <p className="admin-job-row-why">
              {viewFilter === "hidden" && job.filter_reason
                ? `Reason: ${job.filter_reason}`
                : job.summary_line || `Via ${job.source}`}
            </p>

            <div className="admin-job-row-chips">
              <span className="admin-job-source-tag sr-only">{job.source}</span>
              {job.contact_email && <span className="email-badge sr-only">Email available</span>}
              {job.exp_class && <span className="exp-badge sr-only">Exp: {job.exp_class}</span>}
              {job.geo_eligibility && <span className="geo-badge sr-only">Geo: {job.geo_eligibility}</span>}
              {chips.slice(0, 3).map((c) => (
                <span key={c} className="admin-calm-chip">
                  {c}
                </span>
              ))}
            </div>
            <div className="admin-row-action-btns sr-only">
              <button
                type="button"
                className={`btn ${job.status === "shortlisted" ? "primary" : "ghost"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleUpdateStatus(job.id, "shortlisted");
                }}
              >
                Shortlist
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
