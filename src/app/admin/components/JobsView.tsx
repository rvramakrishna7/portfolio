import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  StoredJob,
  TabKey,
  ViewFilter,
  HiddenReasonsCounts,
  HIDDEN_REASON_CHIPS,
} from "../types";
import { formatJobAge } from "@/lib/jobs/freshness";
import { hasRealDescription, getMissingDescriptionNote } from "@/lib/jobs/classify";
import { readableDescription, shortLinkLabel, isThinDescription } from "@/lib/jobs/description-text";
import ContactFinder from "../ContactFinder";
import { AddJobsDrawer } from "./AddJobsDrawer";
import { Icon } from "./icons";

interface JobsViewProps {
  showAddJobs: boolean;
  setShowAddJobs: (show: boolean) => void;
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
  isLoading: boolean;
  jobs: StoredJob[];
  handleRunSearch: () => void;
  isSearching: boolean;
  handleRecheckExperience: () => void;
  isRechecking: boolean;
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
  onOpenAnswers?: (job: StoredJob) => void;
  setActiveTab?: (tab: TabKey) => void;
}

export function JobsView({
  showAddJobs,
  setShowAddJobs,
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
  isLoading,
  jobs,
  handleRunSearch,
  isSearching,
  handleRecheckExperience,
  isRechecking,
  handleUpdateStatus,
  handleDraftOutreach,
  draftingJobId,
  handleUseContact,
  handleSaveDescription,
  descriptionBusy,
  pastedDescriptions,
  setPastedDescriptions,
  onOpenAnswers,
  setActiveTab,
}: JobsViewProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const listRef = useRef<HTMLDivElement>(null);

  // Selected job is index-based or first item
  const selectedJob = jobs[selectedIndex] || jobs[0] || null;

  const contactLink = selectedJob
    ? (selectedJob.raw as { contact_url?: string; contactUrl?: string } | null)?.contact_url ||
      (selectedJob.raw as { contact_url?: string; contactUrl?: string } | null)?.contactUrl ||
      selectedJob.contact_url ||
      selectedJob.description?.match(/https?:\/\/(?:[a-zA-Z0-9-]+\.)*(?:linkedin\.com|example\.com)\/in\/[^\s\),]+/i)?.[0]
    : null;

  const [answeringJobId, setAnsweringJobId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [pastedDescription, setPastedDescription] = useState("");
  const [showPastedDesc, setShowPastedDesc] = useState(false);
  const [maxWords, setMaxWords] = useState(100);
  const [isGeneratingAnswer, setIsGeneratingAnswer] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  const handleGenerateAnswer = async (jobId: string) => {
    setIsGeneratingAnswer(true);
    setAnswerError(null);
    try {
      const res = await fetch("/api/admin/answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId,
          question: questionText,
          pastedDescription: showPastedDesc && pastedDescription.trim() ? pastedDescription : undefined,
          maxWords,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate answer");
      setAnsweringJobId(null);
      // Route to messages/outreach
      if (setActiveTab) setActiveTab("messages");
      else if (onOpenAnswers) onOpenAnswers(selectedJob!);
    } catch (err: unknown) {
      setAnswerError(err instanceof Error ? err.message : "Failed to generate answer");
    } finally {
      setIsGeneratingAnswer(false);
    }
  };

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ignore if user is typing in input or textarea
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(jobs.length - 1, prev + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "s" || e.key === "S") {
        if (selectedJob) {
          e.preventDefault();
          handleUpdateStatus(selectedJob.id, "shortlisted");
        }
      } else if (e.key === "x" || e.key === "X") {
        if (selectedJob) {
          e.preventDefault();
          handleUpdateStatus(selectedJob.id, "skipped");
        }
      }
    },
    [jobs.length, selectedJob, handleUpdateStatus]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const handleSelectJob = (idx: number) => {
    setSelectedIndex(idx);
  };

  return (
    <div className="admin-jobs-layout" data-testid="jobs-view">
      {/* Top Header & Actions Bar */}
      <div className="admin-jobs-topbar">
        <div className="admin-view-segmented" role="group" aria-label="Job categories">
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "inbox" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("inbox");
              setReasonFilter("");
              setSelectedIndex(0);
            }}
          >
            Inbox ({viewCounts.inbox})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "shortlist" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("shortlist");
              setReasonFilter("");
            }}
          >
            Shortlist ({viewCounts.shortlist})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "maybe" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("maybe");
              setReasonFilter("");
            }}
          >
            Maybe ({viewCounts.maybe})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "hidden" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("hidden");
              setReasonFilter("");
            }}
          >
            Hidden ({viewCounts.hidden})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "all" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("all");
              setReasonFilter("");
            }}
          >
            All ({viewCounts.all})
          </button>
        </div>

        <div className="admin-jobs-topbar-actions">
          <div className="admin-search-box-wrap">
            <Icon name="search" size={14} className="admin-search-ico" />
            <input
              id="job-search-input"
              type="text"
              className="admin-search-input-calm"
              placeholder="Search roles, companies..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search roles or skills"
            />
          </div>

          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={() => setShowAddJobs(!showAddJobs)}
            aria-expanded={showAddJobs}
          >
            {showAddJobs ? "Close Add Jobs" : "+ Add jobs"}
          </button>
          <button
            type="button"
            className="btn primary btn-sm"
            onClick={handleRunSearch}
            disabled={isSearching}
          >
            {isSearching ? "Searching..." : "Run search now"}
          </button>
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={handleRecheckExperience}
            disabled={isRechecking}
            title="Read open jobs with AI and hide those needing experience"
          >
            {isRechecking ? "Checking..." : "Re-check AI"}
          </button>
        </div>
      </div>

      {/* Hidden reasons filter strip */}
      {viewFilter === "hidden" && (
        <div className="admin-reason-chips-calm admin-reason-chips" role="group" aria-label="Filter by hidden reason">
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
                <span>{chip.label}</span>
                <span className="reason-chip-count">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Filter toolbar (age, source) */}
      <div className="admin-filters-toolbar">
        <label htmlFor="posted-within-select" className="sr-only">Posted within</label>
        <select
          id="posted-within-select"
          className="admin-select-calm"
          value={maxAgeDays}
          onChange={(e) => setMaxAgeDays(Number(e.target.value))}
        >
          <option value={3}>Within 3 days</option>
          <option value={7}>Within 7 days</option>
          <option value={10}>Within 10 days</option>
        </select>

        <label htmlFor="source-select" className="sr-only">Source</label>
        <select
          id="source-select"
          className="admin-select-calm"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="">All Sources</option>
          {availableSources.map((src) => (
            <option key={src} value={src}>
              {src.charAt(0).toUpperCase() + src.slice(1)}
            </option>
          ))}
        </select>
      </div>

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

      {fetchError && (
        <div className="admin-error-box" role="alert">
          <p>{fetchError}</p>
        </div>
      )}

      {isLoading ? (
        <div className="admin-loading-indicator">
          <p>Loading opportunities...</p>
        </div>
      ) : jobs.length === 0 ? (
        <div className="admin-empty-card">
          <h3>No jobs found</h3>
          <p>Click &apos;Run search now&apos; to ingest active listings or change filters.</p>
        </div>
      ) : (
        <div className="admin-two-pane-container">
          {/* Left Pane: Job List */}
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
                  onClick={() => handleSelectJob(idx)}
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

          {/* Right Pane: Selected Job Detail Panel */}
          {selectedJob && (
            <aside className="admin-job-detail-pane" data-testid="job-detail-panel" aria-label="Job details">
              <div className="admin-detail-header">
                <div>
                  <span className="admin-detail-company">{selectedJob.company}</span>
                  <h3 className="admin-detail-title">{selectedJob.title}</h3>
                  <div className="admin-detail-meta">
                    <span>via {selectedJob.source}</span>
                    <span>•</span>
                    <span>Posted {formatJobAge(selectedJob.posted_at, selectedJob.fetched_at)}</span>
                  </div>
                </div>

                <div className="admin-detail-actions">
                  <a
                    href={selectedJob.apply_url || selectedJob.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn primary btn-sm"
                  >
                    Apply ↗
                  </a>
                  {contactLink && (
                    <a
                      href={contactLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn ghost btn-sm admin-contact-btn"
                    >
                      Contact ↗
                    </a>
                  )}
                  <button
                    type="button"
                    className={`btn ${selectedJob.status === "shortlisted" ? "primary" : "ghost"} btn-sm`}
                    onClick={() => handleUpdateStatus(selectedJob.id, "shortlisted")}
                  >
                    Shortlist (S)
                  </button>
                  <button
                    type="button"
                    className="btn ghost btn-sm btn-danger"
                    onClick={() => handleUpdateStatus(selectedJob.id, "skipped")}
                  >
                    Skip (X)
                  </button>
                </div>
              </div>

              {/* Status & Match section */}
              <div className="admin-detail-section">
                <h4 className="admin-detail-section-title">Eligibility & Match</h4>
                <div className="admin-detail-chips-grid">
                  <div className="admin-detail-stat-box">
                    <span className="admin-detail-stat-label">Experience</span>
                    <span className="admin-detail-stat-value">{selectedJob.exp_class}</span>
                  </div>
                  <div className="admin-detail-stat-box">
                    <span className="admin-detail-stat-label">Geography</span>
                    <span className="admin-detail-stat-value">{selectedJob.geo_eligibility}</span>
                  </div>
                  {selectedJob.match_score !== null && (
                    <div className="admin-detail-stat-box">
                      <span className="admin-detail-stat-label">Match Score</span>
                      <span className="admin-detail-stat-value">{selectedJob.match_score}</span>
                    </div>
                  )}
                </div>
                {selectedJob.filter_reason && (
                  <p className="admin-detail-reason-note">
                    <strong>Filter Reason:</strong> {selectedJob.filter_reason}
                  </p>
                )}
                {!hasRealDescription(selectedJob.description, selectedJob.title, selectedJob.company) && (
                  <p className="admin-detail-missing-note">
                    {getMissingDescriptionNote(selectedJob.source)}
                  </p>
                )}
              </div>

              {/* Contact & Outreach section */}
              <div className="admin-detail-section">
                <h4 className="admin-detail-section-title">Outreach & Contact</h4>
                <div className="admin-detail-outreach-row">
                  <ContactFinder
                    jobId={selectedJob.id}
                    company={selectedJob.company}
                    postingEmail={selectedJob.contact_email}
                    onUse={handleUseContact}
                  />
                  <button
                    type="button"
                    className="btn ghost btn-sm admin-draft-outreach-btn"
                    onClick={() => handleDraftOutreach(selectedJob.id)}
                    disabled={draftingJobId === selectedJob.id}
                  >
                    {draftingJobId === selectedJob.id ? "Drafting..." : "Draft outreach"}
                  </button>
                  <button
                    type="button"
                    className="btn ghost btn-sm admin-answer-question-btn"
                    onClick={() => {
                      if (answeringJobId === selectedJob.id) {
                        setAnsweringJobId(null);
                      } else {
                        setAnsweringJobId(selectedJob.id);
                        setQuestionText("");
                        setPastedDescription("");
                        setShowPastedDesc(false);
                        setAnswerError(null);
                      }
                    }}
                    aria-expanded={answeringJobId === selectedJob.id}
                  >
                    {answeringJobId === selectedJob.id ? "Close answer panel" : "Answer a question"}
                  </button>
                </div>

                {answeringJobId === selectedJob.id && (
                  <div className="admin-answer-panel" aria-label="Generate application answer" style={{ marginTop: "12px" }}>
                    <div className="admin-answer-presets" role="group" aria-label="Question presets">
                      <span className="admin-answer-presets-label">Presets:</span>
                      {["What interests you about working for this company?", "Why this role?", "Tell us about a project you are proud of", "What is your biggest strength for this role?"].map((q) => (
                        <button
                          key={q}
                          type="button"
                          className="btn ghost btn-sm preset-chip"
                          onClick={() => setQuestionText(q)}
                        >
                          {q}
                        </button>
                      ))}
                    </div>

                    <div className="admin-input-group" style={{ marginTop: "8px" }}>
                      <label htmlFor={`question-${selectedJob.id}`}>Application question (1 to 500 characters)</label>
                      <textarea
                        id={`question-${selectedJob.id}`}
                        className="admin-textarea"
                        rows={3}
                        maxLength={500}
                        placeholder="e.g. What interests you about working for this company?"
                        value={questionText}
                        onChange={(e) => setQuestionText(e.target.value)}
                      />
                      <div className="admin-counter">{questionText.length} / 500 characters</div>
                    </div>

                    <div style={{ marginTop: "4px" }}>
                      <button
                        type="button"
                        className="btn ghost btn-sm"
                        onClick={() => setShowPastedDesc(!showPastedDesc)}
                        aria-expanded={showPastedDesc}
                      >
                        {showPastedDesc
                          ? "Hide full description"
                          : "+ Paste the full job description (optional, improves the answer)"}
                      </button>
                      {showPastedDesc && (
                        <div className="admin-input-group" style={{ marginTop: "6px" }}>
                          <textarea
                            id={`desc-${selectedJob.id}`}
                            className="admin-textarea"
                            rows={5}
                            maxLength={6000}
                            placeholder="Paste full job posting text here..."
                            value={pastedDescription}
                            onChange={(e) => setPastedDescription(e.target.value)}
                          />
                          <div className="admin-counter">{pastedDescription.length} / 6000 characters</div>
                        </div>
                      )}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "8px", flexWrap: "wrap" }}>
                      <label htmlFor={`words-${selectedJob.id}`} style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                        Word limit:
                      </label>
                      <select
                        id={`words-${selectedJob.id}`}
                        className="admin-select"
                        value={maxWords}
                        onChange={(e) => setMaxWords(Number(e.target.value))}
                      >
                        <option value={60}>60 words</option>
                        <option value={100}>100 words (default)</option>
                        <option value={150}>150 words</option>
                        <option value={200}>200 words</option>
                      </select>

                      <button
                        type="button"
                        className="btn primary btn-sm admin-generate-answer-btn"
                        onClick={() => handleGenerateAnswer(selectedJob.id)}
                        disabled={isGeneratingAnswer || !questionText.trim()}
                      >
                        {isGeneratingAnswer ? "Generating answer..." : "Generate answer"}
                      </button>

                      <button
                        type="button"
                        className="btn ghost btn-sm"
                        onClick={() => setAnsweringJobId(null)}
                      >
                        Cancel
                      </button>
                    </div>

                    {answerError && (
                      <div className="admin-error-box" role="alert" style={{ marginTop: "8px" }}>
                        <p style={{ margin: 0 }}>{answerError}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Thin description pasting area */}
              {isThinDescription(selectedJob.description) && (
                <div className="admin-detail-section admin-desc-missing">
                  <h4 className="admin-detail-section-title">Description Missing</h4>
                  <p style={{ margin: "0 0 8px 0", fontSize: "0.85rem" }}>
                    Paste the full job description or read from the link to check experience with AI.
                  </p>
                  <textarea
                    className="admin-textarea"
                    rows={4}
                    placeholder="Paste job description text..."
                    value={pastedDescriptions[selectedJob.id] || ""}
                    onChange={(e) =>
                      setPastedDescriptions((prev) => ({ ...prev, [selectedJob.id]: e.target.value }))
                    }
                  />
                  <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                    <button
                      type="button"
                      className="btn primary btn-sm"
                      disabled={
                        descriptionBusy === selectedJob.id ||
                        (pastedDescriptions[selectedJob.id] || "").trim().length < 40
                      }
                      onClick={() => handleSaveDescription(selectedJob.id, false)}
                    >
                      {descriptionBusy === selectedJob.id ? "Checking..." : "Save and check with AI"}
                    </button>
                    <button
                      type="button"
                      className="btn ghost btn-sm"
                      disabled={descriptionBusy === selectedJob.id}
                      onClick={() => handleSaveDescription(selectedJob.id, true)}
                    >
                      Read from link
                    </button>
                  </div>
                </div>
              )}

              {/* Full Description */}
              <div className="admin-detail-section">
                <h4 className="admin-detail-section-title">Job Description</h4>
                <p className="admin-job-details-link">
                  Apply link:{" "}
                  <a href={selectedJob.apply_url || selectedJob.url} target="_blank" rel="noopener noreferrer">
                    {shortLinkLabel(selectedJob.apply_url || selectedJob.url)}
                  </a>
                </p>
                <div className="admin-detail-desc-body">
                  {readableDescription(selectedJob.description) || "No description saved."}
                </div>
              </div>

              {/* Skills */}
              {selectedJob.skills && selectedJob.skills.length > 0 && (
                <div className="admin-detail-section">
                  <h4 className="admin-detail-section-title">Skills</h4>
                  <div className="admin-job-skills">
                    {selectedJob.skills.map((s) => (
                      <span key={s} className="skill-pill">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
