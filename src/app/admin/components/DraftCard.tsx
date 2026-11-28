import React from "react";
import { OutreachDraft } from "../types";
import { Ico, formatRelativeTime } from "../lib/helpers";

interface DraftCardProps {
  draft: OutreachDraft;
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

export function DraftCard({
  draft,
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
}: DraftCardProps) {
  const kindLabel =
    draft.kind === "email"
      ? "Cold email"
      : draft.kind === "linkedin_note"
      ? "LinkedIn note"
      : draft.kind === "linkedin_dm"
      ? "LinkedIn DM"
      : "Application answer";

  const currentSubject =
    editingDrafts[draft.id]?.subject !== undefined
      ? editingDrafts[draft.id].subject
      : (draft.subject || "");
  const currentBody =
    editingDrafts[draft.id]?.body !== undefined
      ? editingDrafts[draft.id].body
      : draft.body;
  const currentRecipient =
    editingDrafts[draft.id]?.recipient !== undefined
      ? editingDrafts[draft.id].recipient
      : (draft.recipient || "");

  const isEmail = draft.kind === "email";
  const emailWords = currentBody.trim().split(/\s+/).filter(Boolean).length;
  const isEmailWordWarn = isEmail && (emailWords < 90 || emailWords > 150);

  const isNote = draft.kind === "linkedin_note";
  const isNoteCharWarn = isNote && currentBody.length > 280;

  const isDm = draft.kind === "linkedin_dm";
  const isDmCharWarn = isDm && currentBody.length > 500;

  const isSubjectWarn = isEmail && (currentSubject?.length || 0) > 70;

  const hasEdits =
    editingDrafts[draft.id] !== undefined &&
    (editingDrafts[draft.id].body !== draft.body ||
      (draft.subject !== null &&
        editingDrafts[draft.id].subject !== draft.subject) ||
      (draft.recipient !== null &&
        editingDrafts[draft.id].recipient !== draft.recipient));

  return (
    <article className="admin-draft-card" data-draft-id={draft.id}>
      <div className="admin-draft-card-header">
        <div className="admin-draft-badges">
          <span className="badge-kind">{kindLabel}</span>
          <span className={`badge-status ${draft.status}`}>{draft.status}</span>
          {draft.edited && <span className="badge-edited">Edited</span>}
          {draft.sent_at && (
            <span className="badge-sent">
              Sent {new Date(draft.sent_at).toLocaleDateString()}
            </span>
          )}
        </div>
        <div className="admin-draft-visits-meta">
          {draftVisitsByJob[draft.job_id]?.count ? (
            <span className="badge-visit-count">
              Visited {draftVisitsByJob[draft.job_id].count} time{draftVisitsByJob[draft.job_id].count === 1 ? "" : "s"}{draftVisitsByJob[draft.job_id].lastVisitAt ? `, last ${formatRelativeTime(draftVisitsByJob[draft.job_id].lastVisitAt!)}` : ""}
            </span>
          ) : (
            <span className="badge-visit-zero">0 visits yet</span>
          )}
        </div>
      </div>

      {draft.kind === "application_answer" && draft.question && (
        <div className="admin-draft-question">
          <span className="admin-draft-question-label">Question</span>
          <p className="admin-draft-question-text">{draft.question}</p>
        </div>
      )}

      {isEmail && (
        <div className="admin-draft-field">
          <label htmlFor={`recipient-${draft.id}`}>Recipient email (optional)</label>
          <input
            id={`recipient-${draft.id}`}
            type="email"
            className="admin-input"
            placeholder="recruiter@example.com"
            value={currentRecipient || ""}
            onChange={(e) => {
              const val = e.target.value;
              setEditingDrafts((prev) => ({
                ...prev,
                [draft.id]: {
                  ...prev[draft.id],
                  recipient: val,
                  body:
                    prev[draft.id]?.body !== undefined
                      ? prev[draft.id].body
                      : draft.body,
                },
              }));
            }}
          />
        </div>
      )}

      {isEmail && (
        <div className="admin-draft-field">
          <label htmlFor={`subject-${draft.id}`}>Subject</label>
          <input
            id={`subject-${draft.id}`}
            type="text"
            className="admin-input"
            value={currentSubject || ""}
            onChange={(e) => {
              const val = e.target.value;
              setEditingDrafts((prev) => ({
                ...prev,
                [draft.id]: {
                  ...prev[draft.id],
                  subject: val,
                  body:
                    prev[draft.id]?.body !== undefined
                      ? prev[draft.id].body
                      : draft.body,
                },
              }));
            }}
          />
          <div className={`admin-counter ${isSubjectWarn ? "warn" : ""}`}>
            {(currentSubject?.length || 0)} / 70 characters
          </div>
        </div>
      )}

      <div className="admin-draft-field">
        <label htmlFor={`body-${draft.id}`}>Body</label>
        <textarea
          id={`body-${draft.id}`}
          className="admin-textarea"
          rows={isEmail ? 8 : 4}
          value={currentBody}
          onChange={(e) => {
            const val = e.target.value;
            setEditingDrafts((prev) => ({
              ...prev,
              [draft.id]: {
                ...prev[draft.id],
                subject:
                  prev[draft.id]?.subject !== undefined
                    ? prev[draft.id].subject
                    : (draft.subject || undefined),
                body: val,
              },
            }));
          }}
        />
        <div
          className={`admin-counter ${
            isEmailWordWarn || isNoteCharWarn || isDmCharWarn ? "warn" : ""
          }`}
        >
          {isEmail && `Word count: ${emailWords} (target 90-150 words)`}
          {isNote && `${currentBody.length} / 280 characters`}
          {isDm && `${currentBody.length} / 500 characters`}
          {draft.kind === "application_answer" && `Word count: ${emailWords}`}
        </div>
      </div>

      <div className="admin-draft-card-actions">
        <button
          type="button"
          className="btn ghost btn-sm admin-copy-btn"
          onClick={() => handleCopyDraft(draft)}
        >
          <Ico name="copy" />
          Copy
        </button>
        {isEmail && (
          <button
            type="button"
            className="btn ghost btn-sm admin-copy-formatted-btn"
            onClick={() => handleCopyFormatted(draft)}
          >
            <Ico name="copy" />
            Copy formatted
          </button>
        )}
        {isEmail && (currentRecipient || "").trim() !== "" && (
          <a
            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(currentRecipient || "")}&su=${encodeURIComponent(currentSubject || "")}&body=${encodeURIComponent(currentBody)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn ghost btn-sm admin-gmail-btn"
          >
            <Ico name="gmail" />
            Open in Gmail
          </a>
        )}
        {!draft.sent_at && (
          <button
            type="button"
            className="btn ghost btn-sm admin-mark-sent-btn"
            onClick={() => handleMarkSent(draft)}
          >
            <Ico name="check" />
            Mark sent
          </button>
        )}
        {isEmail &&
          draft.status !== "discarded" &&
          !draft.sent_at &&
          (currentRecipient || "").trim() !== "" &&
          (confirmSendId === draft.id ? (
            <>
              <button
                type="button"
                className="btn primary btn-sm admin-send-confirm-btn"
                onClick={() =>
                  handleSendDraft(
                    draft,
                    draft.status !== "approved" || hasEdits
                      ? { subject: currentSubject || "", body: currentBody, recipient: currentRecipient || "" }
                      : undefined
                  )
                }
              >
                Confirm send to {currentRecipient}
              </button>
              <button type="button" className="btn ghost btn-sm" onClick={() => setConfirmSendId(null)}>
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn primary btn-sm admin-send-btn"
              onClick={() => setConfirmSendId(draft.id)}
              disabled={sendingDraftId === draft.id}
            >
              <Ico name="send" />
              {sendingDraftId === draft.id
                ? "Sending..."
                : draft.status !== "approved" || hasEdits
                  ? "Approve and send email"
                  : "Send email"}
            </button>
          ))}
        <button
          type="button"
          className="btn primary btn-sm admin-approve-btn"
          onClick={() =>
            handleUpdateDraft(draft.id, {
              status: "approved",
              subject: isEmail ? currentSubject : undefined,
              body: currentBody,
              recipient: isEmail ? currentRecipient : undefined,
            })
          }
          disabled={savingDraftId === draft.id}
        >
          {draft.status === "approved" && !hasEdits ? "Approved" : "Approve"}
        </button>
        {hasEdits && (
          <button
            type="button"
            className="btn ghost btn-sm admin-save-btn"
            onClick={() =>
              handleUpdateDraft(draft.id, {
                subject: isEmail ? currentSubject : undefined,
                body: currentBody,
                recipient: isEmail ? currentRecipient : undefined,
              })
            }
            disabled={savingDraftId === draft.id}
          >
            Save edits
          </button>
        )}
        {draft.status !== "discarded" && (
          <button
            type="button"
            className="btn ghost btn-sm btn-danger admin-discard-btn"
            onClick={() => handleUpdateDraft(draft.id, { status: "discarded" })}
            disabled={savingDraftId === draft.id}
          >
            Discard
          </button>
        )}
        {draft.kind === "application_answer" && (
          <button
            type="button"
            className="btn ghost btn-sm admin-regenerate-answer-btn"
            onClick={() => handleRegenerateAnswer(draft)}
            disabled={isGeneratingAnswer}
          >
            {isGeneratingAnswer ? "Regenerating..." : "Regenerate answer"}
          </button>
        )}
      </div>
    </article>
  );
}
