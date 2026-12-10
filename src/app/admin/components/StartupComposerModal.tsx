"use client";

import React, { useState } from "react";
import { StartupContact, StartupDraft, StartupRecord } from "@/lib/startups/types";
import { GeneratedDmOption } from "@/lib/startups/draft";
import { Icon } from "./icons";

interface StartupComposerModalProps {
  mode: "email" | "dm";
  startup: StartupRecord;
  contact: StartupContact;
  isLoading: boolean;
  generationStep: number;
  draft: StartupDraft | null;
  dmOptions: GeneratedDmOption[];
  error: string | null;
  isSending: boolean;
  sendMessage: string | null;
  onClose: () => void;
  onRegenerate: (roleTarget: string) => void;
  onSaveDraft: (updates: { subject?: string; body: string; recipient?: string }) => Promise<void>;
  onSendDraft: (updates: { subject: string; body: string; recipient: string; followupDays: number }) => Promise<void>;
  onCopyText: (text: string, label: string) => void;
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function StartupComposerModal({
  mode,
  startup,
  contact,
  isLoading,
  generationStep,
  draft,
  dmOptions,
  error,
  isSending,
  sendMessage,
  onClose,
  onRegenerate,
  onSaveDraft,
  onSendDraft,
  onCopyText,
}: StartupComposerModalProps) {
  const firstName = contact.name.trim().split(/\s+/)[0] || contact.name;
  const [roleTarget, setRoleTarget] = useState(draft?.roleTarget || "Engineering");
  const [editorMode, setEditorMode] = useState<"preview" | "edit">("preview");
  const [recipient, setRecipient] = useState(draft?.recipient || contact.email || "");
  const [subject, setSubject] = useState(draft?.subject || "");
  const [body, setBody] = useState(draft?.body || "");
  const [followupDays, setFollowupDays] = useState(4);
  const [selectedDmKey, setSelectedDmKey] = useState<string>(dmOptions[0]?.key || "question_opener");
  const [dmBody, setDmBody] = useState(dmOptions[0]?.body || "");
  const [lastSyncedDraftId, setLastSyncedDraftId] = useState<string | null>(draft?.id ?? null);

  if (draft && draft.id !== lastSyncedDraftId) {
    setLastSyncedDraftId(draft.id);
    setSubject(draft.subject || "");
    setBody(draft.body || "");
    setRecipient(draft.recipient || contact.email || "");
    setRoleTarget(draft.roleTarget || "Engineering");
  }

  const activeDm = dmOptions.find((d) => d.key === selectedDmKey) ?? dmOptions[0];
  const currentDmText = dmBody || activeDm?.body || "";
  const wordCount = countWords(body);

  const mailtoHref = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div
      className="st-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "email" ? `Email ${firstName}` : `Message ${firstName}`}
      data-testid="startup-composer-modal"
    >
      <div className="st-modal-card st-composer-card">
        <div className="st-modal-head">
          <div>
            <h3>{mode === "email" ? `Email ${firstName}` : `Message ${firstName}`}</h3>
            <p className="st-subtitle">
              {contact.role || "Team"} · {startup.name}
            </p>
          </div>
          <button type="button" className="st-icon-close" onClick={onClose} aria-label="Close composer">
            <Icon name="close" size={18} />
          </button>
        </div>

        {error && (
          <div className="admin-error-box" role="alert" style={{ marginBottom: "12px" }}>
            <p style={{ margin: 0 }}>{error}</p>
          </div>
        )}

        {sendMessage && (
          <div className="admin-toast" role="status" style={{ marginBottom: "12px" }}>
            {sendMessage}
          </div>
        )}

        {mode === "dm" ? (
          <div className="st-dm-body">
            {isLoading ? (
              <p className="st-muted-text">Preparing DM styles...</p>
            ) : (
              <>
                <div className="st-dm-label">Choose a style</div>
                <div className="st-dm-styles-grid">
                  {dmOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`st-dm-style-card${selectedDmKey === opt.key ? " active" : ""}`}
                      onClick={() => {
                        setSelectedDmKey(opt.key);
                        setDmBody(opt.body);
                      }}
                    >
                      <span className="st-dm-style-title">{opt.label}</span>
                      <span className="st-tag-pill">{opt.tone}</span>
                    </button>
                  ))}
                </div>
                <label className="st-field" style={{ marginTop: "12px" }}>
                  <span>Message preview ({currentDmText.length} chars)</span>
                  <textarea
                    rows={5}
                    value={currentDmText}
                    onChange={(e) => setDmBody(e.target.value)}
                    data-testid="dm-textarea"
                  />
                </label>
                <div className="st-modal-actions">
                  <button type="button" className="btn ghost btn-sm" onClick={onClose}>
                    Close
                  </button>
                  <button
                    type="button"
                    className="btn primary btn-sm"
                    onClick={() => onCopyText(currentDmText, "DM copied")}
                    data-testid="copy-dm-btn"
                  >
                    Copy message
                  </button>
                </div>
              </>
            )}
          </div>
        ) : isLoading ? (
          <div className="st-gen-progress" data-testid="email-gen-progress">
            <div className={`st-gen-step${generationStep >= 1 ? " active" : ""}`}>
              <span className="st-step-dot" />
              <span>Reading {startup.name}&apos;s website</span>
            </div>
            <div className={`st-gen-step${generationStep >= 2 ? " active" : ""}`}>
              <span className="st-step-dot" />
              <span>Reviewing {firstName}&apos;s role</span>
            </div>
            <div className={`st-gen-step${generationStep >= 3 ? " active" : ""}`}>
              <span className="st-step-dot" />
              <span>Writing it with your profile</span>
            </div>
          </div>
        ) : (
          <div className="st-email-composer">
            <div className="st-composer-meta-row">
              <label className="st-inline-field">
                <span>To</span>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="founder@startup.io"
                  data-testid="composer-to-input"
                />
              </label>
              <label className="st-inline-field">
                <span>Role</span>
                <input
                  type="text"
                  value={roleTarget}
                  onChange={(e) => setRoleTarget(e.target.value)}
                  placeholder="Engineering"
                />
              </label>
            </div>

            <label className="st-inline-field st-subject-field">
              <span>Subject</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                data-testid="composer-subject-input"
              />
            </label>

            {/* Source Attribution & Toolbar */}
            <div className="st-composer-toolbar">
              <div className="st-source-pills">
                {(draft?.sourcesUsed ?? ["Your profile", `${startup.name}'s site`, `${firstName}'s role`]).map(
                  (src) => (
                    <span key={src} className="st-source-pill">
                      <Icon name="check" size={12} /> {src}
                    </span>
                  )
                )}
              </div>

              <div className="st-toolbar-right">
                <span className={`st-word-badge${wordCount > 155 ? " warn" : ""}`}>{wordCount} words</span>
                <div className="st-view-toggle">
                  <button
                    type="button"
                    className={`st-seg-btn${editorMode === "preview" ? " active" : ""}`}
                    onClick={() => setEditorMode("preview")}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    className={`st-seg-btn${editorMode === "edit" ? " active" : ""}`}
                    onClick={() => setEditorMode("edit")}
                    data-testid="composer-edit-toggle"
                  >
                    Edit
                  </button>
                </div>
                <button
                  type="button"
                  className="btn ghost btn-sm"
                  onClick={() => onRegenerate(roleTarget)}
                  title="Write it again"
                >
                  Write it again
                </button>
              </div>
            </div>

            {/* White Email Preview Card or Edit Textarea */}
            {editorMode === "preview" ? (
              <div className="st-email-white-card" data-testid="composer-preview-card">
                {body.split("\n").map((line, idx) => (
                  <p key={idx} className={line.trim() === "" ? "st-email-spacer" : "st-email-line"}>
                    {line}
                  </p>
                ))}
              </div>
            ) : (
              <textarea
                className="st-email-edit-textarea"
                rows={12}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                aria-label="Email body editor"
                data-testid="composer-body-textarea"
              />
            )}

            <div className="st-followup-row">
              <label className="st-inline-select">
                <span>Follow-up reminder:</span>
                <select
                  value={followupDays}
                  onChange={(e) => setFollowupDays(Number(e.target.value))}
                >
                  <option value={4}>Day 4 (recommended)</option>
                  <option value={7}>Day 7</option>
                  <option value={0}>No follow-up reminder</option>
                </select>
              </label>
              <button
                type="button"
                className="st-inline-link"
                onClick={() => onCopyText(`Subject: ${subject}\n\n${body}`, "Email copied")}
              >
                Copy email
              </button>
            </div>

            {/* Footer Actions */}
            <div className="st-composer-footer">
              <a href={mailtoHref} className="st-inline-link">
                Or open it in Gmail and send it yourself
              </a>
              <div className="st-composer-footer-btns">
                <button
                  type="button"
                  className="btn ghost btn-sm"
                  onClick={() => onSaveDraft({ subject, body, recipient })}
                >
                  Save draft
                </button>
                <button
                  type="button"
                  className="btn primary btn-sm"
                  disabled={isSending || draft?.status === "sent"}
                  onClick={() => onSendDraft({ subject, body, recipient, followupDays })}
                  data-testid="composer-send-btn"
                >
                  {draft?.status === "sent"
                    ? "Sent"
                    : isSending
                    ? "Sending..."
                    : "Send via Gmail"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
