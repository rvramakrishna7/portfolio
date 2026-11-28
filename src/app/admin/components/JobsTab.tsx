import React from "react";
import {
  StoredJob,
  ViewFilter,
  HiddenReasonsCounts,
  TabConfig,
  HIDDEN_REASON_CHIPS,
} from "../types";
import { formatLlmStatsSummary } from "@/lib/jobs/stats-format";
import { AddJobsDrawer } from "./AddJobsDrawer";
import { JobCard } from "./JobCard";

interface JobsTabProps {
  showAddJobs: boolean;
  pasteText: string;
  setPasteText: (text: string) => void;
  handlePasteSubmit: () => void;
  isSubmittingPaste: boolean;
  pasteUrl: string;
  setPasteUrl: (url: string) => void;
  handleUrlSubmit: () => void;
  isSubmittingUrl: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  waFile: File | null;
  setWaFile: (file: File | null) => void;
  handleWhatsAppUpload: () => void;
  isUploadingWa: boolean;
  inboundFeedback: string | null;
  searchProgress: string | null;
  lastRunTime: string | null;
  lastRunStats: {
    llmCalls: number;
    llmErrors?: number;
    llmLastError?: string;
    llmErrorReasons?: Record<string, number>;
    sources?: Record<string, { status: string; count: number; error?: string; note?: string }>;
  } | null;
  lastSourceCounts: Record<string, number> | null;
  viewFilter: ViewFilter;
  setViewFilter: (filter: ViewFilter) => void;
  reasonFilter: string;
  setReasonFilter: (reason: string) => void;
  viewCounts: {
    shortlist: number;
    maybe: number;
    inbox: number;
    hidden: number;
    all: number;
    reasons?: HiddenReasonsCounts;
  };
  maxAgeDays: number;
  setMaxAgeDays: (days: number) => void;
  availableSources: string[];
  sourceFilter: string;
  setSourceFilter: (source: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  fetchError: string | null;
  outreachError: string | null;
  isLoading: boolean;
  jobs: StoredJob[];
  currentTab: TabConfig;
  handleUpdateStatus: (jobId: string, status: StoredJob["status"]) => void;
  handleDraftOutreach: (jobId: string) => void;
  draftingJobId: string | null;
  handleUseContact: (
    jobId: string,
    contact: { email: string; name: string | null; linkedinUrl: string | null }
  ) => Promise<string>;
  handleSaveDescription: (jobId: string, fetchFromLink: boolean) => void;
  descriptionBusy: string | null;
  pastedDescriptions: Record<string, string>;
  setPastedDescriptions: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  answeringJobId: string | null;
  setAnsweringJobId: (id: string | null) => void;
  questionText: string;
  setQuestionText: (text: string) => void;
  pastedDescription: string;
  setPastedDescription: (desc: string) => void;
  showPastedDesc: boolean;
  setShowPastedDesc: (show: boolean) => void;
  maxWords: number;
  setMaxWords: (words: number) => void;
  handleGenerateAnswer: (jobId: string) => void;
  isGeneratingAnswer: boolean;
  answerError: string | null;
  setAnswerError: (error: string | null) => void;
}

export function JobsTab({
  showAddJobs,
  pasteText,
  setPasteText,
  handlePasteSubmit,
  isSubmittingPaste,
  pasteUrl,
  setPasteUrl,
  handleUrlSubmit,
  isSubmittingUrl,
  fileInputRef,
  waFile,
  setWaFile,
  handleWhatsAppUpload,
  isUploadingWa,
  inboundFeedback,
  searchProgress,
  lastRunTime,
  lastRunStats,
  lastSourceCounts,
  viewFilter,
  setViewFilter,
  reasonFilter,
  setReasonFilter,
  viewCounts,
  maxAgeDays,
  setMaxAgeDays,
  availableSources,
  sourceFilter,
  setSourceFilter,
  searchQuery,
  setSearchQuery,
  fetchError,
  outreachError,
  isLoading,
  jobs,
  currentTab,
  handleUpdateStatus,
  handleDraftOutreach,
  draftingJobId,
  handleUseContact,
  handleSaveDescription,
  descriptionBusy,
  pastedDescriptions,
  setPastedDescriptions,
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
  handleGenerateAnswer,
  isGeneratingAnswer,
  answerError,
  setAnswerError,
}: JobsTabProps) {
  return (
    <div className="admin-jobs-view">
      <AddJobsDrawer
        showAddJobs={showAddJobs}
        pasteText={pasteText}
        setPasteText={setPasteText}
        handlePasteSubmit={handlePasteSubmit}
        isSubmittingPaste={isSubmittingPaste}
        pasteUrl={pasteUrl}
        setPasteUrl={setPasteUrl}
        handleUrlSubmit={handleUrlSubmit}
        isSubmittingUrl={isSubmittingUrl}
        fileInputRef={fileInputRef}
        waFile={waFile}
        setWaFile={setWaFile}
        handleWhatsAppUpload={handleWhatsAppUpload}
        isUploadingWa={isUploadingWa}
        inboundFeedback={inboundFeedback}
      />

      {searchProgress && (
        <div className="admin-search-status" role="status">
          <p>{searchProgress}</p>
        </div>
      )}

      {lastRunTime && (
        <div className="admin-last-run-info">
          <span>Last run: {new Date(lastRunTime).toLocaleString()}</span>
          {lastRunStats && (
            <span className="admin-stats-summary">
              {formatLlmStatsSummary(
                lastRunStats.llmCalls,
                lastRunStats.llmErrors ?? 0,
                lastRunStats.llmErrorReasons,
                lastRunStats.llmLastError
              )}
            </span>
          )}
          {lastSourceCounts && (
            <span className="admin-sources-summary">
              Sources: {Object.entries(lastSourceCounts).map(([k, v]) => `${k} (${v})`).join(", ")}
            </span>
          )}
          {(() => {
            if (!lastRunStats?.sources) return null;
            const issues: string[] = [];
            for (const [src, info] of Object.entries(lastRunStats.sources)) {
              if (info.status === "error" || info.error) {
                issues.push(`${src}: ${info.error || "error"}`);
              } else if (info.status === "pending" || info.note) {
                issues.push(`${src}: ${info.note || info.status}`);
              }
            }
            if (issues.length === 0) return null;
            return (
              <span className="admin-source-issues" style={{ color: "var(--amber, #f59e0b)" }}>
                Source issues: {issues.join("; ")}
              </span>
            );
          })()}
        </div>
      )}

      {/* Filters */}
      <div className="admin-filter-bar">
        <div className="admin-view-filters" role="group" aria-label="Filter job views">
          <button
            type="button"
            className={`btn filter-btn${viewFilter === "shortlist" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("shortlist");
              setReasonFilter("");
            }}
          >
            Shortlist ({viewCounts.shortlist})
          </button>
          <button
            type="button"
            className={`btn filter-btn${viewFilter === "maybe" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("maybe");
              setReasonFilter("");
            }}
          >
            Maybe ({viewCounts.maybe})
          </button>
          <button
            type="button"
            className={`btn filter-btn${viewFilter === "inbox" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("inbox");
              setReasonFilter("");
            }}
          >
            Inbox ({viewCounts.inbox})
          </button>
          <button
            type="button"
            className={`btn filter-btn${viewFilter === "hidden" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("hidden");
              setReasonFilter("");
            }}
          >
            Hidden ({viewCounts.hidden})
          </button>
          <button
            type="button"
            className={`btn filter-btn${viewFilter === "all" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("all");
              setReasonFilter("");
            }}
          >
            All ({viewCounts.all})
          </button>
        </div>

        <div className="admin-search-filters">
          <label htmlFor="posted-within-select" className="sr-only">Posted within</label>
          <select
            id="posted-within-select"
            className="admin-select"
            value={maxAgeDays}
            onChange={(e) => setMaxAgeDays(Number(e.target.value))}
          >
            <option value={3}>Posted within 3 days</option>
            <option value={7}>Posted within 7 days</option>
            <option value={10}>Posted within 10 days</option>
          </select>

          <label htmlFor="source-select" className="sr-only">Source</label>
          <select
            id="source-select"
            className="admin-select"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
          >
            <option value="">All Sources</option>
            {availableSources.map((src) => {
              let label = src.charAt(0).toUpperCase() + src.slice(1);
              if (src === "hn") label = "Hacker News";
              if (src === "remoteok") label = "RemoteOK";
              if (src === "weworkremotely") label = "WeWorkRemotely";
              return (
                <option key={src} value={src}>
                  {label}
                </option>
              );
            })}
          </select>

          <label htmlFor="job-search-input" className="sr-only">Search roles or skills</label>
          <input
            id="job-search-input"
            type="text"
            className="admin-search-input"
            placeholder="Search roles or skills..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {viewFilter === "hidden" && (
        <div className="admin-reason-chips" role="group" aria-label="Filter by hidden reason">
          {HIDDEN_REASON_CHIPS.map((chip) => {
            const count = viewCounts.reasons?.[chip.key] ?? 0;
            const isActive = reasonFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                className={`reason-chip${isActive ? " active" : ""}`}
                onClick={() => setReasonFilter(isActive ? "" : chip.key)}
                aria-pressed={isActive}
              >
                <span className="reason-chip-label">{chip.label}</span>
                <span className="reason-chip-count">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Error state */}
      {fetchError && (
        <div className="admin-error-box" role="alert">
          <p>{fetchError}</p>
        </div>
      )}

      {outreachError && (
        <div className="admin-error-box" role="alert">
          <p><strong>Outreach error:</strong> {outreachError}</p>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="admin-loading-indicator">
          <p>Loading opportunities...</p>
        </div>
      )}

      {/* Jobs listing */}
      {!isLoading && !fetchError && jobs.length === 0 && (
        <div className="admin-empty-card">
          <h3>{currentTab.emptyHeading}</h3>
          <p>{currentTab.emptyText}</p>
        </div>
      )}

      {!isLoading && !fetchError && jobs.length > 0 && (
        <div className="admin-jobs-list" role="feed" aria-label="Job listings">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              viewFilter={viewFilter}
              handleUpdateStatus={handleUpdateStatus}
              handleDraftOutreach={handleDraftOutreach}
              draftingJobId={draftingJobId}
              handleUseContact={handleUseContact}
              handleSaveDescription={handleSaveDescription}
              descriptionBusy={descriptionBusy}
              pastedDescriptions={pastedDescriptions}
              setPastedDescriptions={setPastedDescriptions}
              answeringJobId={answeringJobId}
              setAnsweringJobId={setAnsweringJobId}
              questionText={questionText}
              setQuestionText={setQuestionText}
              pastedDescription={pastedDescription}
              setPastedDescription={setPastedDescription}
              showPastedDesc={showPastedDesc}
              setShowPastedDesc={setShowPastedDesc}
              maxWords={maxWords}
              setMaxWords={setMaxWords}
              handleGenerateAnswer={handleGenerateAnswer}
              isGeneratingAnswer={isGeneratingAnswer}
              answerError={answerError}
              setAnswerError={setAnswerError}
            />
          ))}
        </div>
      )}
    </div>
  );
}
