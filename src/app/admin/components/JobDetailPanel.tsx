import React, { useState } from "react";
import { StoredJob, TabKey } from "../types";
import { formatJobAge } from "@/lib/jobs/freshness";
import { hasRealDescription, getMissingDescriptionNote } from "@/lib/jobs/classify";
import { readableDescription, shortLinkLabel, isThinDescription } from "@/lib/jobs/description-text";
import ContactFinder from "../ContactFinder";

export interface JobDetailPanelProps {
  selectedJob: StoredJob;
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

export function JobDetailPanel({
  selectedJob,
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
}: JobDetailPanelProps) {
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
      if (setActiveTab) setActiveTab("messages");
      else if (onOpenAnswers) onOpenAnswers(selectedJob);
    } catch (err: unknown) {
      setAnswerError(err instanceof Error ? err.message : "Failed to generate answer");
    } finally {
      setIsGeneratingAnswer(false);
    }
  };

  return (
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
  );
}
