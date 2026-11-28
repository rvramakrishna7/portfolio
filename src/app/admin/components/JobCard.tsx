import React from "react";
import ContactFinder from "../ContactFinder";
import { StoredJob, ViewFilter, PRESET_QUESTIONS } from "../types";
import { formatJobAge } from "@/lib/jobs/freshness";
import { hasRealDescription, getMissingDescriptionNote } from "@/lib/jobs/classify";
import { readableDescription, shortLinkLabel, isThinDescription } from "@/lib/jobs/description-text";

interface JobCardProps {
  job: StoredJob;
  viewFilter: ViewFilter;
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

export function JobCard({
  job,
  viewFilter,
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
}: JobCardProps) {
  const contactLink =
    (job.raw as { contact_url?: string; contactUrl?: string } | null)?.contact_url ||
    (job.raw as { contact_url?: string; contactUrl?: string } | null)?.contactUrl ||
    job.contact_url ||
    job.description?.match(/https?:\/\/(?:[a-zA-Z0-9-]+\.)*(?:linkedin\.com|example\.com)\/in\/[^\s\),]+/i)?.[0];

  return (
    <article className="admin-job-card" data-job-id={job.id}>
      <div className="admin-job-top">
        <div className="admin-job-main">
          <h3 className="admin-job-title">{job.title}</h3>
          <div className="admin-job-meta">
            <span className="admin-job-company">{job.company}</span>
            <span className="admin-meta-sep">•</span>
            <span className="admin-job-source-tag">
              via <a href={job.url} target="_blank" rel="noopener noreferrer">{job.source}</a>
              {job.source === "telegram" && (job.raw as { channel?: string } | null)?.channel ? (
                <span className="admin-inbound-subtag">, @{(job.raw as { channel: string }).channel}</span>
              ) : job.inbound_source ? (
                <span className="admin-inbound-subtag"> ({job.inbound_source})</span>
              ) : null}
            </span>
            <span className="admin-meta-sep">•</span>
            <span className="admin-job-date">
              {formatJobAge(job.posted_at, job.fetched_at)}
            </span>
          </div>
        </div>

        <div className="admin-job-badges">
          {job.match_score !== null && (
            <span className="badge score-badge">Match: {job.match_score}</span>
          )}
          <span className={`badge exp-badge ${job.exp_class}`}>
            Exp: {job.exp_class}
          </span>
          <span className={`badge geo-badge ${job.geo_eligibility}`}>
            Geo: {job.geo_eligibility}
          </span>
          {isThinDescription(job.description) && (
            <span className="badge exp-badge unclear" title="The post has no real description, so experience was not checked">
              Experience not checked
            </span>
          )}
          {job.contact_email && (
            <span className="badge email-badge" title={job.contact_email}>
              Email available
            </span>
          )}
        </div>
      </div>

      {job.summary_line && (
        <p className="admin-job-summary">{job.summary_line}</p>
      )}

      {(viewFilter === "maybe" || (viewFilter === "all" && ((job.geo_eligibility === "unclear" && job.geo_reason?.startsWith("remote-unconfirmed:")) || (!hasRealDescription(job.description, job.title, job.company) && job.exp_class === "unclear" && ["worldwide", "india_ok"].includes(job.geo_eligibility))))) && (
        <p className="admin-job-maybe-note">
          {!hasRealDescription(job.description, job.title, job.company) && job.exp_class === "unclear"
            ? getMissingDescriptionNote(job.source)
            : "Remote, but India eligibility not stated - check before applying"}
        </p>
      )}

      {viewFilter === "hidden" && job.filter_reason && (
        <p className="admin-job-filter-reason">
          <strong>Reason:</strong> {job.filter_reason}
        </p>
      )}

      <details className="admin-job-details">
        <summary>Read full description</summary>
        <div className="admin-job-details-body">
          {isThinDescription(job.description) && (
            <div className="admin-desc-missing">
              <p>
                This post has no real description, only a link or a contact line. The experience could not be
                checked. Open the link and paste the description here, or try reading it from the link.
              </p>
              <textarea
                className="admin-studio-textarea"
                rows={5}
                placeholder="Paste the full job description here"
                value={pastedDescriptions[job.id] || ""}
                onChange={(e) => setPastedDescriptions((prev) => ({ ...prev, [job.id]: e.target.value }))}
              />
              <div className="admin-studio-row">
                <button
                  type="button"
                  className="btn primary btn-sm"
                  disabled={descriptionBusy === job.id || (pastedDescriptions[job.id] || "").trim().length < 40}
                  onClick={() => handleSaveDescription(job.id, false)}
                >
                  {descriptionBusy === job.id ? "Checking..." : "Save and check with AI"}
                </button>
                <button
                  type="button"
                  className="btn ghost btn-sm"
                  disabled={descriptionBusy === job.id}
                  onClick={() => handleSaveDescription(job.id, true)}
                >
                  Read from link
                </button>
              </div>
            </div>
          )}
          <p className="admin-job-details-link">
            Apply link:{" "}
            <a href={job.apply_url || job.url} target="_blank" rel="noopener noreferrer">
              {shortLinkLabel(job.apply_url || job.url)}
            </a>
          </p>
          <div className="admin-job-description">
            {readableDescription(job.description) || "No description was saved for this job."}
          </div>
          {job.inbound_raw &&
            readableDescription(job.inbound_raw).length > 0 &&
            readableDescription(job.inbound_raw) !== readableDescription(job.description) && (
              <details className="admin-job-details-raw">
                <summary>Original message</summary>
                <div className="admin-job-description">{readableDescription(job.inbound_raw)}</div>
              </details>
            )}
        </div>
      </details>

      {job.skills && job.skills.length > 0 && (
        <div className="admin-job-skills">
          {job.skills.map((s) => (
            <span key={s} className="skill-pill">{s}</span>
          ))}
        </div>
      )}

      <div className="admin-job-actions">
        <a
          href={job.apply_url || job.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn ghost btn-sm"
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
        <ContactFinder
          jobId={job.id}
          company={job.company}
          postingEmail={job.contact_email}
          onUse={handleUseContact}
        />
        <button
          type="button"
          className={`btn ${job.status === "shortlisted" ? "primary" : "ghost"} btn-sm`}
          onClick={() => handleUpdateStatus(job.id, "shortlisted")}
        >
          Shortlist
        </button>
        <button
          type="button"
          className={`btn ${job.status === "applied" ? "primary" : "ghost"} btn-sm`}
          onClick={() => handleUpdateStatus(job.id, "applied")}
        >
          Mark applied
        </button>
        <button
          type="button"
          className="btn ghost btn-sm btn-danger"
          onClick={() => handleUpdateStatus(job.id, "skipped")}
        >
          Skip
        </button>
        {(viewFilter === "shortlist" || viewFilter === "maybe" || viewFilter === "inbox") && (
          <>
            <button
              type="button"
              className="btn ghost btn-sm admin-draft-outreach-btn"
              onClick={() => handleDraftOutreach(job.id)}
              disabled={draftingJobId === job.id}
            >
              {draftingJobId === job.id ? "Drafting..." : "Draft outreach"}
            </button>
            <button
              type="button"
              className="btn ghost btn-sm admin-answer-question-btn"
              onClick={() => {
                if (answeringJobId === job.id) {
                  setAnsweringJobId(null);
                } else {
                  setAnsweringJobId(job.id);
                  setQuestionText("");
                  setPastedDescription("");
                  setShowPastedDesc(false);
                  setAnswerError(null);
                }
              }}
              aria-expanded={answeringJobId === job.id}
            >
              {answeringJobId === job.id ? "Close answer panel" : "Answer a question"}
            </button>
          </>
        )}
      </div>

      {answeringJobId === job.id && (
        <div className="admin-answer-panel" aria-label="Generate application answer">
          <div className="admin-answer-presets" role="group" aria-label="Question presets">
            <span className="admin-answer-presets-label">Presets:</span>
            {PRESET_QUESTIONS.map((q) => (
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
            <label htmlFor={`question-${job.id}`}>Application question (1 to 500 characters)</label>
            <textarea
              id={`question-${job.id}`}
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
                  id={`desc-${job.id}`}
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
            <label htmlFor={`words-${job.id}`} style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
              Word limit:
            </label>
            <select
              id={`words-${job.id}`}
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
              onClick={() => handleGenerateAnswer(job.id)}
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
    </article>
  );
}
