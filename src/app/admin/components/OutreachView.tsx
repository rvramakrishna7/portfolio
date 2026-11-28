import React, { useState } from "react";
import {
  PipelineJob,
  OutreachDraft,
  EmailMode,
  DraftCountsByStatus,
} from "../types";
import { hasOpenPossibleReply } from "../lib/helpers";
import ContactFinder from "../ContactFinder";
import { DraftCard } from "./DraftCard";
import { VisitsTab, VisitItem } from "./VisitsTab";

interface OutreachViewProps {
  pipelineJobs: PipelineJob[];
  drafts: OutreachDraft[];
  isLoadingPipeline?: boolean;
  pipelineError?: string | null;
  isLoadingVisits?: boolean;
  visitsList?: VisitItem[];
  isCheckingReplies: boolean;
  replyCheckToast: string | null;
  handleCheckRepliesNow: () => void;
  handlePipelineStatus: (jobId: string, status: "replied" | "interview" | "offer" | "rejected") => void;
  handleDismissPossibleReply: (jobId: string) => void;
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
  sendToast: string | null;
  outreachError: string | null;
  isLoadingDrafts?: boolean;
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
  handleUseContact: (
    jobId: string,
    contact: { email: string; name: string | null; linkedinUrl: string | null }
  ) => Promise<string>;
}

export function OutreachView({
  pipelineJobs,
  drafts,
  isLoadingPipeline = false,
  isCheckingReplies,
  replyCheckToast,
  handleCheckRepliesNow,
  handlePipelineStatus,
  handleDismissPossibleReply,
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
  sendToast,
  outreachError,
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
  handleUseContact,
  isLoadingVisits = false,
  visitsList = [],
}: OutreachViewProps) {
  const [activeStepJobId, setActiveStepJobId] = useState<Record<string, number>>({});
  const [viewMode, setViewMode] = useState<"stepper" | "reviewQueue" | "visits">("stepper");

  return (
    <div className="admin-outreach-view" data-testid="outreach-view">
      {/* Top action bar */}
      <div className="admin-outreach-topbar">
        <div className="admin-outreach-toggle-group">
          <button
            type="button"
            className={`admin-segment-btn${viewMode === "stepper" ? " active" : ""}`}
            onClick={() => setViewMode("stepper")}
          >
            Pipeline Stepper ({pipelineJobs.length})
          </button>
          <button
            type="button"
            className={`admin-segment-btn${viewMode === "reviewQueue" ? " active" : ""}`}
            onClick={() => setViewMode("reviewQueue")}
          >
            Review Queue ({draftCounts.all})
          </button>
          <button
            type="button"
            className={`admin-segment-btn${viewMode === "visits" ? " active" : ""}`}
            onClick={() => setViewMode("visits")}
          >
            Link Visits ({visitsList?.length ?? 0})
          </button>
        </div>

        <div className="admin-outreach-actions">
          <button
            type="button"
            className="btn ghost btn-sm admin-check-replies-btn"
            onClick={handleCheckRepliesNow}
            disabled={isCheckingReplies}
          >
            {isCheckingReplies ? "Checking replies..." : "Check replies now"}
          </button>

          {draftCounts.approved > 0 &&
            (confirmSendAll ? (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <button type="button" className="btn primary btn-sm" onClick={handleSendAll}>
                  Confirm send up to 10
                </button>
                <button type="button" className="btn ghost btn-sm" onClick={() => setConfirmSendAll(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={() => setConfirmSendAll(true)}
                disabled={isSendingAll}
              >
                {isSendingAll ? "Sending..." : "Send all approved"}
              </button>
            ))}
        </div>
      </div>

      {replyCheckToast && (
        <div className="admin-toast" role="status" style={{ marginBottom: "16px" }}>
          {replyCheckToast}
        </div>
      )}

      {sendToast && (
        <div className="admin-toast" role="status" style={{ marginBottom: "16px" }}>
          {sendToast}
        </div>
      )}

      {outreachError && (
        <div className="admin-error-box" role="alert" style={{ marginBottom: "16px" }}>
          <p style={{ margin: 0 }}><strong>Outreach notice:</strong> {outreachError}</p>
        </div>
      )}

      {/* STEPPER VIEW */}
      {viewMode === "stepper" && (
        <div className="admin-stepper-container admin-pipeline-section" data-testid="stepper-container">
          <div className="admin-notice-banner" style={{ marginBottom: "16px" }}>
            <p style={{ margin: 0 }}>
              Track applications and replies here. Use Check replies now after you send outreach.
            </p>
          </div>
          {isLoadingPipeline ? (
            <div className="admin-loading-indicator"><p>Loading outreach pipeline...</p></div>
          ) : pipelineJobs.length === 0 ? (
            <div className="admin-empty-card">
              <h3>Pipeline is clear</h3>
              <p>Applications you submit or drafts you send will enter the stepper here.</p>
            </div>
          ) : (
            <div className="admin-stepper-list">
              {pipelineJobs.map((p) => {
                const jobDrafts = drafts.filter((d) => d.job_id === p.id);
                const hasApprovedDraft = jobDrafts.some((d) => d.status === "approved");
                const isSent = Boolean(p.sentAt) || jobDrafts.some((d) => Boolean(d.sent_at));
                const isReplied = p.status === "replied" || p.status === "interview";

                // Step indices: 0: Contact, 1: Draft, 2: Send, 3: Reply
                const defaultStep = isReplied ? 3 : isSent ? 3 : hasApprovedDraft ? 2 : jobDrafts.length > 0 ? 1 : 0;
                const activeStep = activeStepJobId[p.id] !== undefined ? activeStepJobId[p.id] : defaultStep;

                const formattedChannels =
                  p.channels && p.channels.length > 0
                    ? p.channels
                        .map((c) =>
                          c === "email"
                            ? "Email"
                            : c === "linkedin_note"
                            ? "LinkedIn note"
                            : c === "linkedin_dm"
                            ? "LinkedIn DM"
                            : c === "application_answer"
                            ? "Application answer"
                            : c
                        )
                        .join(" + ")
                    : "";

                return (
                  <article key={p.id} className="admin-stepper-card admin-pipeline-card" data-pipeline-id={p.id}>
                    <div className="admin-stepper-card-header">
                      <div>
                        <span className="admin-stepper-company">{p.company}</span>
                        <h3 className="admin-stepper-title">
                          <a href={p.url} target="_blank" rel="noopener noreferrer">
                            {p.title} ↗
                          </a>
                        </h3>
                        <div className="admin-pipeline-meta">
                          {formattedChannels && <span>Channels: {formattedChannels}</span>}
                          {p.daysSinceSent !== undefined && <span>{formattedChannels ? " · " : ""}{p.daysSinceSent}d since sent</span>}
                          {p.visitCount !== undefined && (
                            <span> · Visited {p.visitCount} time{p.visitCount === 1 ? "" : "s"}</span>
                          )}
                        </div>
                      </div>
                      <div className="admin-stepper-badge-group">
                        <span className={`badge-status ${p.status}`}>{p.status}</span>
                        {p.daysSinceSent >= 5 && p.status !== "replied" && (
                          <span className="badge-followup">Follow up due</span>
                        )}
                      </div>
                    </div>

                    {hasOpenPossibleReply(p) && (
                      <div className="badge-possible-reply" style={{ margin: "8px 0", display: "flex", gap: "8px", alignItems: "center" }}>
                        <span>Possible reply, confirm</span>
                        <button
                          type="button"
                          className="btn primary btn-sm"
                          onClick={() => handlePipelineStatus(p.id, "replied")}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn ghost btn-sm"
                          onClick={() => handleDismissPossibleReply(p.id)}
                        >
                          Dismiss
                        </button>
                      </div>
                    )}

                    {p.bouncedAt && (
                      <div className="admin-pipeline-bounce" role="status">
                        Bounced: this address does not exist. Find another contact for this job.
                      </div>
                    )}

                    {/* The 4-step vertical stepper */}
                    <div className="admin-stepper-steps">
                      {/* Step 1: Contact */}
                      <div className={`admin-step-item${activeStep === 0 ? " current" : activeStep > 0 ? " completed" : ""}`}>
                        <div
                          className="admin-step-header"
                          onClick={() => setActiveStepJobId((prev) => ({ ...prev, [p.id]: 0 }))}
                        >
                          <span className="admin-step-bullet">1</span>
                          <span className="admin-step-label">Contact</span>
                          <span className="admin-step-summary">
                            {p.recipient || p.contactName ? `${p.contactName || ""} <${p.recipient || ""}>` : "Find contact"}
                          </span>
                        </div>
                        {activeStep === 0 && (
                          <div className="admin-step-body">
                            <ContactFinder
                              jobId={p.id}
                              company={p.company}
                              postingEmail={p.recipient || undefined}
                              onUse={handleUseContact}
                            />
                            <button
                              type="button"
                              className="btn ghost btn-sm"
                              onClick={() => setActiveStepJobId((prev) => ({ ...prev, [p.id]: 1 }))}
                            >
                              Next: Draft →
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Step 2: Draft */}
                      <div className={`admin-step-item${activeStep === 1 ? " current" : activeStep > 1 ? " completed" : ""}`}>
                        <div
                          className="admin-step-header"
                          onClick={() => setActiveStepJobId((prev) => ({ ...prev, [p.id]: 1 }))}
                        >
                          <span className="admin-step-bullet">2</span>
                          <span className="admin-step-label">Draft</span>
                          <span className="admin-step-summary">
                            {jobDrafts.length > 0 ? `${jobDrafts.length} draft(s) created` : "Generate tailored copy"}
                          </span>
                        </div>
                        {activeStep === 1 && (
                          <div className="admin-step-body">
                            {jobDrafts.length === 0 ? (
                              <button
                                type="button"
                                className="btn primary btn-sm"
                                onClick={() => handleDraftOutreach(p.id)}
                                disabled={draftingJobId === p.id}
                              >
                                {draftingJobId === p.id ? "Drafting..." : "Generate drafts"}
                              </button>
                            ) : (
                              <div className="admin-stepper-drafts">
                                {jobDrafts.map((d) => (
                                  <DraftCard
                                    key={d.id}
                                    draft={d}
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
                            )}
                          </div>
                        )}
                      </div>

                      {/* Step 3: Send */}
                      <div className={`admin-step-item${activeStep === 2 ? " current" : activeStep > 2 ? " completed" : ""}`}>
                        <div
                          className="admin-step-header"
                          onClick={() => setActiveStepJobId((prev) => ({ ...prev, [p.id]: 2 }))}
                        >
                          <span className="admin-step-bullet">3</span>
                          <span className="admin-step-label">Send</span>
                          <span className="admin-step-summary">
                            {isSent ? `Sent on ${new Date(p.sentAt).toLocaleDateString()}` : "Ready to send"}
                          </span>
                        </div>
                        {activeStep === 2 && (
                          <div className="admin-step-body">
                            <div className="admin-mode-bar" style={{ marginBottom: "12px" }}>
                              <label htmlFor={`email-mode-${p.id}`} className="admin-mode-label">Mode:</label>
                              <select
                                id={`email-mode-${p.id}`}
                                className="admin-select"
                                value={emailMode}
                                onChange={(e) => setEmailMode(e.target.value as EmailMode)}
                              >
                                <option value="plain">Plain text (best for first contact)</option>
                                <option value="light">Light: text with signature</option>
                                <option value="full">Full card</option>
                              </select>
                              <label className="admin-mode-check">
                                <input
                                  type="checkbox"
                                  checked={trackVisits}
                                  onChange={(e) => setTrackVisits(e.target.checked)}
                                />
                                Track portfolio visits
                              </label>
                            </div>

                            {jobDrafts.find((d) => d.kind === "email" && d.status === "approved") ? (
                              <button
                                type="button"
                                className="btn primary btn-sm"
                                onClick={() => {
                                  const approved = jobDrafts.find((d) => d.kind === "email" && d.status === "approved");
                                  if (approved) handleSendDraft(approved);
                                }}
                              >
                                Send approved email
                              </button>
                            ) : (
                              <p className="admin-step-hint">Approve an email draft in Step 2 to send here.</p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Step 4: Reply */}
                      <div className={`admin-step-item${activeStep === 3 ? " current" : ""}`}>
                        <div
                          className="admin-step-header"
                          onClick={() => setActiveStepJobId((prev) => ({ ...prev, [p.id]: 3 }))}
                        >
                          <span className="admin-step-bullet">4</span>
                          <span className="admin-step-label">Reply</span>
                          <span className="admin-step-summary">
                            {p.status === "replied" ? "Replied" : p.daysSinceSent ? `${p.daysSinceSent}d elapsed` : "Awaiting response"}
                          </span>
                        </div>
                        {activeStep === 3 && (
                          <div className="admin-step-body">
                            <div className="admin-pipeline-actions">
                              <button
                                type="button"
                                className={`btn ${p.status === "replied" ? "primary" : "ghost"} btn-sm`}
                                onClick={() => handlePipelineStatus(p.id, "replied")}
                              >
                                Mark replied
                              </button>
                              <button
                                type="button"
                                className={`btn ${p.status === "interview" ? "primary" : "ghost"} btn-sm`}
                                onClick={() => handlePipelineStatus(p.id, "interview")}
                              >
                                Interview
                              </button>
                              <button
                                type="button"
                                className={`btn ${p.status === "offer" ? "primary" : "ghost"} btn-sm`}
                                onClick={() => handlePipelineStatus(p.id, "offer")}
                              >
                                Offer
                              </button>
                              <button
                                type="button"
                                className={`btn ${p.status === "rejected" ? "primary" : "ghost"} btn-sm btn-danger`}
                                onClick={() => handlePipelineStatus(p.id, "rejected")}
                              >
                                Rejected
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* REVIEW QUEUE VIEW */}
      {viewMode === "reviewQueue" && (
        <div className="admin-review-queue-container admin-drafts-section" data-testid="review-queue-container">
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
              Answers today: {answersToday}/20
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

          <div className="admin-drafts-grid">
            {drafts.map((d) => (
              <DraftCard
                key={d.id}
                draft={d}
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
      )}

      {viewMode === "visits" && (
        <div className="admin-visits-container" data-testid="visits-container">
          <VisitsTab isLoadingVisits={isLoadingVisits ?? false} visitsList={visitsList ?? []} />
        </div>
      )}
    </div>
  );
}
