import React from "react";
import { OutreachDraft, DraftCountsByStatus, EmailMode } from "../types";
import { Ico } from "../lib/helpers";
import { DraftCard } from "./DraftCard";

interface MessagesTabProps {
  emailMode: EmailMode;
  setEmailMode: (mode: EmailMode) => void;
  trackVisits: boolean;
  setTrackVisits: (track: boolean) => void;
  draftFilter: "all" | "draft" | "approved" | "discarded";
  setDraftFilter: (filter: "all" | "draft" | "approved" | "discarded") => void;
  draftCounts: DraftCountsByStatus;
  answersToday: number;
  confirmSendAll: boolean;
  setConfirmSendAll: (confirm: boolean) => void;
  handleSendAll: () => void;
  isSendingAll: boolean;
  focusedJobId: string | null;
  setFocusedJobId: (id: string | null) => void;
  sendToast: string | null;
  outreachError: string | null;
  isLoadingDrafts: boolean;
  drafts: OutreachDraft[];
  handleDraftOutreach: (jobId: string) => void;
  draftingJobId: string | null;
  editingDrafts: Record<string, { subject?: string; body: string; recipient?: string }>;
  setEditingDrafts: React.Dispatch<React.SetStateAction<Record<string, { subject?: string; body: string; recipient?: string }>>>;
  draftVisitsByJob: Record<string, { count: number; lastVisitAt: string | null }>;
  handleCopyDraft: (draft: OutreachDraft) => void;
  handleCopyFormatted: (draft: OutreachDraft) => void;
  handleMarkSent: (draft: OutreachDraft) => void;
  handleSendDraft: (draft: OutreachDraft, updates?: { subject?: string; body: string; recipient: string }) => void;
  confirmSendId: string | null;
  setConfirmSendId: (id: string | null) => void;
  sendingDraftId: string | null;
  handleUpdateDraft: (
    id: string,
    updates: { subject?: string; body?: string; status?: "draft" | "approved" | "discarded"; recipient?: string }
  ) => void;
  savingDraftId: string | null;
  handleRegenerateAnswer: (draft: OutreachDraft) => void;
  isGeneratingAnswer: boolean;
}

export function MessagesTab({
  emailMode,
  setEmailMode,
  trackVisits,
  setTrackVisits,
  draftFilter,
  setDraftFilter,
  draftCounts,
  answersToday,
  confirmSendAll,
  setConfirmSendAll,
  handleSendAll,
  isSendingAll,
  focusedJobId,
  setFocusedJobId,
  sendToast,
  outreachError,
  isLoadingDrafts,
  drafts,
  handleDraftOutreach,
  draftingJobId,
  editingDrafts,
  setEditingDrafts,
  draftVisitsByJob,
  handleCopyDraft,
  handleCopyFormatted,
  handleMarkSent,
  handleSendDraft,
  confirmSendId,
  setConfirmSendId,
  sendingDraftId,
  handleUpdateDraft,
  savingDraftId,
  handleRegenerateAnswer,
  isGeneratingAnswer,
}: MessagesTabProps) {
  return (
    <div className="admin-drafts-section" aria-label="Messages review queue">
      <div className="admin-notice-banner" role="note">
        Approve a draft, then use Send email to send it from Gmail. Copy and Open in Gmail are there if you prefer to send it yourself.
      </div>

      <div className="admin-mode-bar">
        <label htmlFor="email-mode-select" className="admin-mode-label">Email look</label>
        <select
          id="email-mode-select"
          className="admin-select"
          value={emailMode}
          onChange={(e) => setEmailMode(e.target.value as EmailMode)}
        >
          <option value="plain">Plain text (best for first contact)</option>
          <option value="light">Light: text with a neat signature</option>
          <option value="full">Full: card with Experience and Projects</option>
        </select>
        <span className="admin-mode-hint">
          {emailMode === "plain" && "Plain text, no styling. Least likely to reach spam."}
          {emailMode === "light" && "Plain text style, plus a signature with icon links."}
          {emailMode === "full" && "The complete card. Better after someone has replied."}
        </span>
        <label className="admin-mode-check">
          <input type="checkbox" checked={trackVisits} onChange={(e) => setTrackVisits(e.target.checked)} />
          Track portfolio visits
        </label>
      </div>

      <div className="admin-drafts-header-bar">
        <div className="admin-view-filters" role="group" aria-label="Filter drafts by status">
          <button
            type="button"
            className={`admin-filter-btn${draftFilter === "all" ? " active" : ""}`}
            onClick={() => setDraftFilter("all")}
          >
            All ({draftCounts.all})
          </button>
          <button
            type="button"
            className={`admin-filter-btn${draftFilter === "draft" ? " active" : ""}`}
            onClick={() => setDraftFilter("draft")}
          >
            Draft ({draftCounts.draft})
          </button>
          <button
            type="button"
            className={`admin-filter-btn${draftFilter === "approved" ? " active" : ""}`}
            onClick={() => setDraftFilter("approved")}
          >
            Approved ({draftCounts.approved})
          </button>
          <button
            type="button"
            className={`admin-filter-btn${draftFilter === "discarded" ? " active" : ""}`}
            onClick={() => setDraftFilter("discarded")}
          >
            Discarded ({draftCounts.discarded})
          </button>
        </div>
        <div className="admin-budget-pill">
          Drafts: {draftCounts.draft} &middot; Answers today: {answersToday}/20
        </div>
        {draftCounts.approved > 0 &&
          (confirmSendAll ? (
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.85rem" }}>Send up to 10 approved emails now? The daily limit applies.</span>
              <button type="button" className="btn primary btn-sm admin-send-all-confirm-btn" onClick={handleSendAll}>
                Confirm
              </button>
              <button type="button" className="btn ghost btn-sm" onClick={() => setConfirmSendAll(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn ghost btn-sm admin-send-all-btn"
              onClick={() => setConfirmSendAll(true)}
              disabled={isSendingAll}
            >
              {isSendingAll ? "Sending..." : "Send all approved"}
            </button>
          ))}
      </div>

      {focusedJobId && (
        <div style={{ display: "flex", alignItems: "center", gap: "8px", margin: "12px 0" }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Filtered to single job</span>
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={() => setFocusedJobId(null)}
          >
            Show all jobs
          </button>
        </div>
      )}

      {sendToast && (
        <div className="admin-toast" role="status" style={{ marginBottom: "16px" }}>
          {sendToast}
        </div>
      )}

      {outreachError && (
        <div className="admin-error-box" role="alert" style={{ marginBottom: "16px" }}>
          <p style={{ margin: 0 }}><strong>Outreach error:</strong> {outreachError}</p>
        </div>
      )}

      {isLoadingDrafts && (
        <div className="admin-loading-indicator">
          <p>Loading outreach drafts...</p>
        </div>
      )}

      {!isLoadingDrafts && drafts.length === 0 && (
        <div className="admin-empty-card">
          <h3>No messages to review</h3>
          <p>Select any job card from Shortlist, Maybe, or Inbox and click &apos;Draft outreach&apos; to generate personalized messages.</p>
        </div>
      )}

      {!isLoadingDrafts && drafts.length > 0 && (
        <div className="admin-drafts-container">
          {Array.from(
            drafts.reduce((acc, draft) => {
              let g = acc.get(draft.job_id);
              if (!g) {
                g = {
                  jobId: draft.job_id,
                  jobTitle: draft.job_title || "Untitled Role",
                  jobCompany: draft.job_company || "Company",
                  jobUrl: draft.job_url,
                  drafts: [],
                };
                acc.set(draft.job_id, g);
              }
              g.drafts.push(draft);
              return acc;
            }, new Map<string, { jobId: string; jobTitle: string; jobCompany: string; jobUrl?: string; drafts: OutreachDraft[] }>()).values()
          ).map((group) => (
            <div key={group.jobId} className="admin-draft-group" data-job-id={group.jobId}>
              <div className="admin-draft-group-header">
                <div>
                  <h3 className="admin-draft-job-title">{group.jobTitle}</h3>
                  <div className="admin-draft-job-meta">
                    <span>{group.jobCompany}</span>
                    {group.jobUrl && (
                      <>
                        <span>•</span>
                        <a href={group.jobUrl} target="_blank" rel="noopener noreferrer">
                          Source listing <Ico name="external" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn ghost btn-sm admin-regenerate-btn"
                  onClick={() => handleDraftOutreach(group.jobId)}
                  disabled={draftingJobId === group.jobId}
                >
                  {draftingJobId === group.jobId ? "Regenerating..." : "Regenerate"}
                </button>
              </div>

              <div className="admin-drafts-grid">
                {group.drafts.map((draft) => (
                  <DraftCard
                    key={draft.id}
                    draft={draft}
                    editingDrafts={editingDrafts}
                    setEditingDrafts={setEditingDrafts}
                    draftVisitsByJob={draftVisitsByJob}
                    handleCopyDraft={handleCopyDraft}
                    handleCopyFormatted={handleCopyFormatted}
                    handleMarkSent={handleMarkSent}
                    handleSendDraft={handleSendDraft}
                    confirmSendId={confirmSendId}
                    setConfirmSendId={setConfirmSendId}
                    sendingDraftId={sendingDraftId}
                    handleUpdateDraft={handleUpdateDraft}
                    savingDraftId={savingDraftId}
                    handleRegenerateAnswer={handleRegenerateAnswer}
                    isGeneratingAnswer={isGeneratingAnswer}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
