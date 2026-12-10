"use client";

import React, { useState } from "react";
import {
  EmailTemplateDefinition,
  LOOKING_FOR_ROLES,
  STARTUP_EMAIL_TEMPLATES,
  StartupDraft,
  StartupInboxResult,
  StartupPrefs,
} from "@/lib/startups/types";
import { getCandidateProfile } from "@/config/candidate-profile";
import { Icon } from "./icons";

interface InboxProps {
  inbox: StartupInboxResult;
  statusFilter: "all" | "replied" | "waiting" | "closed";
  setStatusFilter: (f: "all" | "replied" | "waiting" | "closed") => void;
  isLoading: boolean;
  isCheckingReplies: boolean;
  isRunningFollowups: boolean;
  onCheckReplies: () => Promise<void>;
  onRunFollowups: (autoSend: boolean) => Promise<void>;
  onBrowseStartups: () => void;
  onUpdateDraftStatus: (draftId: string, status: "replied" | "closed") => Promise<void>;
  onDraftFollowup: (draft: StartupDraft, step: 4 | 7) => Promise<void>;
}

export function StartupsInboxView({
  inbox,
  statusFilter,
  setStatusFilter,
  isLoading,
  isCheckingReplies,
  isRunningFollowups,
  onCheckReplies,
  onRunFollowups,
  onBrowseStartups,
  onUpdateDraftStatus,
  onDraftFollowup,
}: InboxProps) {
  const [autoSendFollowups, setAutoSendFollowups] = useState(false);

  return (
    <div className="st-inbox" data-testid="startups-inbox">
      <div className="st-dir-head">
        <div>
          <h2 className="st-title">Inbox</h2>
          <p className="st-subtitle">Every founder email you draft and send, replies, and Day 4 / Day 7 follow-ups.</p>
        </div>
        <div className="st-dir-head-actions">
          <label className="st-checkbox-field" style={{ fontSize: "12px" }}>
            <input
              type="checkbox"
              checked={autoSendFollowups}
              onChange={(e) => setAutoSendFollowups(e.target.checked)}
            />
            <span>Auto-send due</span>
          </label>
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={() => void onRunFollowups(autoSendFollowups)}
            disabled={isRunningFollowups}
            data-testid="run-followups-btn"
          >
            {isRunningFollowups
              ? "Running follow-ups..."
              : `Run due follow-ups (${inbox.stats.followupsDue})`}
          </button>
          <button
            type="button"
            className="btn primary btn-sm"
            onClick={() => void onCheckReplies()}
            disabled={isCheckingReplies}
            data-testid="check-startup-replies-btn"
          >
            {isCheckingReplies ? "Checking Gmail..." : "Check replies now"}
          </button>
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="st-kpi-grid">
        <div className="st-kpi-card">
          <span className="st-kpi-label">Sent</span>
          <span className="st-kpi-value" data-testid="inbox-kpi-sent">{inbox.stats.sent}</span>
        </div>
        <div className="st-kpi-card">
          <span className="st-kpi-label">Replied</span>
          <span className="st-kpi-value" data-testid="inbox-kpi-replied">{inbox.stats.replied}</span>
        </div>
        <div className="st-kpi-card">
          <span className="st-kpi-label">Reply rate</span>
          <span className="st-kpi-value">{inbox.stats.replyRate}%</span>
        </div>
      </div>

      {/* 4 Filter Pills */}
      <div className="st-filter-pills-row" role="tablist" aria-label="Inbox thread status">
        {(["all", "replied", "waiting", "closed"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={statusFilter === key}
            className={`st-pill-tab${statusFilter === key ? " active" : ""}`}
            onClick={() => setStatusFilter(key)}
          >
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="st-empty-state">
          <p>Loading threads...</p>
        </div>
      ) : inbox.drafts.length === 0 ? (
        <div className="st-empty-state">
          <h3>No emails yet</h3>
          <p>Pick a startup, choose someone on the team and hit Email. It lands here with replies and follow-ups.</p>
          <button type="button" className="btn primary btn-sm" onClick={onBrowseStartups}>
            Browse startups
          </button>
        </div>
      ) : (
        <div className="st-thread-list">
          {inbox.drafts.map((d) => (
            <div key={d.id} className="st-thread-row" data-testid={`inbox-thread-${d.id}`}>
              <div className="st-thread-main">
                <div className="st-thread-top">
                  <span className="st-thread-company">{d.startupName || "Startup"}</span>
                  <span className="st-muted-text">· {d.contactName || d.recipient || "Contact"}</span>
                  <span className={`st-status-pill st-status-${d.status}`}>{d.status}</span>
                  {d.threadStep > 0 && <span className="st-tag-pill">Day {d.threadStep} follow-up</span>}
                </div>
                <div className="st-thread-subject">{d.subject || "(No subject)"}</div>
                <div className="st-thread-meta">
                  {d.recipient ? `To: ${d.recipient}` : "No recipient yet"}
                  {d.sentAt ? ` · Sent ${new Date(d.sentAt).toLocaleDateString()}` : " · Draft"}
                </div>
              </div>

              <div className="st-thread-actions">
                {d.status === "sent" && (
                  <>
                    <button
                      type="button"
                      className="btn ghost btn-sm"
                      onClick={() => onDraftFollowup(d, d.threadStep >= 4 ? 7 : 4)}
                    >
                      Draft Day {d.threadStep >= 4 ? 7 : 4}
                    </button>
                    <button
                      type="button"
                      className="btn primary btn-sm"
                      onClick={() => onUpdateDraftStatus(d.id, "replied")}
                    >
                      Mark replied
                    </button>
                  </>
                )}
                {d.status !== "closed" && (
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={() => onUpdateDraftStatus(d.id, "closed")}
                  >
                    Close
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function renderTemplateWithPlaceholders(text: string): React.ReactNode {
  const parts = text.split(/(\{[A-Za-z0-9_ ]+\})/g);
  return parts.map((part, i) =>
    part.startsWith("{") && part.endsWith("}") ? (
      <span key={i} className="st-placeholder-chip">
        {part}
      </span>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export function StartupsTemplatesView({
  onCopyText,
  onFindSomeone,
}: {
  onCopyText: (text: string, label: string) => void;
  onFindSomeone: () => void;
}) {
  const [selected, setSelected] = useState<EmailTemplateDefinition | null>(null);

  return (
    <div className="st-templates" data-testid="startups-templates">
      <div className="st-dir-head">
        <div>
          <h2 className="st-title">Email templates</h2>
          <p className="st-subtitle">Short cold emails that get replies.</p>
        </div>
      </div>

      <div className="st-templates-list">
        {STARTUP_EMAIL_TEMPLATES.map((tpl) => (
          <div key={tpl.key} className="st-template-card">
            <div className="st-template-top">
              <div>
                <div className="st-template-title-row">
                  <h3>{tpl.title}</h3>
                  <span className="st-tag-pill">{tpl.tag}</span>
                </div>
                <p className="st-subtitle">{tpl.subtitle}</p>
              </div>
              <div className="st-template-btns">
                <button
                  type="button"
                  className="btn ghost btn-sm"
                  onClick={() =>
                    onCopyText(`Subject: ${tpl.subjectTemplate}\n\n${tpl.bodyTemplate}`, "Template copied")
                  }
                >
                  Copy template
                </button>
                <button type="button" className="btn primary btn-sm" onClick={() => setSelected(tpl)}>
                  Preview
                </button>
              </div>
            </div>
            <div className="st-mono-preview">Subject: {tpl.subjectTemplate}</div>
          </div>
        ))}
      </div>

      <p className="st-muted-text" style={{ marginTop: "16px" }}>
        Tip: open any startup and tap Email. We fill in the names and tailor every bullet from your verified profile.
      </p>

      {selected && (
        <div className="st-modal-backdrop" role="dialog" aria-modal="true" aria-label={selected.title}>
          <div className="st-modal-card st-composer-card">
            <div className="st-modal-head">
              <div>
                <div className="st-template-title-row">
                  <h3>{selected.title}</h3>
                  <span className="st-tag-pill">{selected.tag}</span>
                </div>
                <p className="st-subtitle">{selected.subtitle}</p>
              </div>
              <button
                type="button"
                className="st-icon-close"
                onClick={() => setSelected(null)}
                aria-label="Close template preview"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="st-template-full-box">
              <div className="st-template-subject-line">
                <strong>Subject:</strong> {renderTemplateWithPlaceholders(selected.subjectTemplate)}
              </div>
              <div className="st-template-body-pre">
                {selected.bodyTemplate.split("\n").map((line, i) => (
                  <p key={i} className={line.trim() === "" ? "st-email-spacer" : "st-email-line"}>
                    {renderTemplateWithPlaceholders(line)}
                  </p>
                ))}
              </div>
            </div>

            <div className="st-modal-actions">
              <button
                type="button"
                className="btn ghost btn-sm"
                onClick={() =>
                  onCopyText(`Subject: ${selected.subjectTemplate}\n\n${selected.bodyTemplate}`, "Template copied")
                }
              >
                Copy
              </button>
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={() => {
                  setSelected(null);
                  onFindSomeone();
                }}
              >
                Find someone
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function StartupsContextView({
  prefs,
  onSavePrefs,
}: {
  prefs: StartupPrefs;
  onSavePrefs: (patch: { lookingFor?: string[]; xHandle?: string | null }) => Promise<void>;
}) {
  const profile = getCandidateProfile();
  const [contextMode, setContextMode] = useState<"dashboard" | "canvas">("dashboard");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [selectedRoles, setSelectedRoles] = useState<string[]>(prefs.lookingFor);
  const [xHandle, setXHandle] = useState(prefs.xHandle ?? "");
  const [saving, setSaving] = useState(false);

  const toggleRole = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    await onSavePrefs({ lookingFor: selectedRoles, xHandle: xHandle.trim() || null });
    setSaving(false);
  };

  const connectedSources = [
    { label: "Resume", connected: true },
    { label: "LinkedIn", connected: Boolean(profile.linkedinUrl) },
    { label: "GitHub", connected: true },
    { label: "Portfolio", connected: Boolean(profile.portfolioUrl) },
    { label: "X", connected: Boolean(xHandle.trim()) },
  ];
  const strength = Math.round(
    (connectedSources.filter((s) => s.connected).length / connectedSources.length) * 100
  );

  return (
    <div className="st-context-view" data-testid="startups-context">
      <div className="st-dir-head">
        <div>
          <h2 className="st-title">Outreach context</h2>
          <p className="st-subtitle">
            Powers &ldquo;For you&rdquo; startup ranking and verified proof bullets in every drafted email.
          </p>
        </div>
        <div className="st-view-toggle" role="group" aria-label="Context view mode">
          <button
            type="button"
            className={`st-seg-btn${contextMode === "dashboard" ? " active" : ""}`}
            onClick={() => setContextMode("dashboard")}
            aria-pressed={contextMode === "dashboard"}
          >
            Dashboard
          </button>
          <button
            type="button"
            className={`st-seg-btn${contextMode === "canvas" ? " active" : ""}`}
            onClick={() => setContextMode("canvas")}
            aria-pressed={contextMode === "canvas"}
            data-testid="context-canvas-toggle"
          >
            Canvas
          </button>
        </div>
      </div>

      {contextMode === "canvas" ? (
        <div
          className="st-canvas-viewport"
          data-testid="context-canvas-view"
          onPointerDown={(e) => {
            setDragging(true);
            setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
          }}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
        >
          <div className="st-canvas-hint">Drag to move · Use controls to zoom</div>

          <div
            className="st-canvas-stage"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            <svg className="st-canvas-lines" viewBox="0 0 800 480" aria-hidden="true">
              <line x1="400" y1="240" x2="170" y2="110" />
              <line x1="400" y1="240" x2="630" y2="110" />
              <line x1="400" y1="240" x2="170" y2="370" />
              <line x1="400" y1="240" x2="630" y2="370" />
            </svg>

            <div className="st-canvas-node st-canvas-tl">
              <div className="st-filter-group-label">LOOKING FOR</div>
              <div className="st-card-tags">
                {(selectedRoles.length > 0 ? selectedRoles : ["Engineering"]).map((r) => (
                  <span key={r} className="st-tag-pill">
                    {r}
                  </span>
                ))}
              </div>
            </div>

            <div className="st-canvas-node st-canvas-tr">
              <div className="st-filter-group-label">SOURCES ({strength}%)</div>
              <div className="st-card-tags">
                {connectedSources.map((s) => (
                  <span key={s.label} className={s.connected ? "st-source-pill" : "st-tag-pill"}>
                    {s.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="st-canvas-center">
              <div className="st-avatar-circle" aria-hidden="true">
                RK
              </div>
              <strong>{profile.name}</strong>
              <span className="st-strength-badge">{strength}%</span>
            </div>

            <div className="st-canvas-node st-canvas-bl">
              <div className="st-filter-group-label">VERIFIED PROJECTS</div>
              {profile.projects.slice(0, 3).map((p) => (
                <div key={p.id} className="st-canvas-line-item">
                  <strong>{p.name}</strong>: {p.metrics[0]}
                </div>
              ))}
            </div>

            <div className="st-canvas-node st-canvas-br">
              <div className="st-filter-group-label">EDUCATION &amp; FOCUS</div>
              <div className="st-canvas-line-item">{profile.degree}</div>
              <div className="st-canvas-line-item">{profile.targetRoles}</div>
            </div>
          </div>

          <div className="st-canvas-controls">
            <button
              type="button"
              className="btn ghost btn-sm"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
            >
              -
            </button>
            <button
              type="button"
              className="btn ghost btn-sm"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
            >
              Fit
            </button>
            <button
              type="button"
              className="btn ghost btn-sm"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
            >
              +
            </button>
          </div>
        </div>
      ) : (
        <div className="st-context-grid">
        <div className="st-context-card">
          <h3>Candidate profile</h3>
          <p className="st-context-name">{profile.name}</p>
          <p className="st-muted-text">{profile.degree}</p>
          <p className="st-muted-text">{profile.targetRoles}</p>

          <div className="st-context-projects">
            <div className="st-filter-group-label">Verified projects used in drafts</div>
            {profile.projects.map((p) => (
              <div key={p.id} className="st-context-project-row">
                <strong>{p.name}</strong>
                <span>{p.metrics[0]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="st-context-col">
          <div className="st-context-card">
            <div className="st-strength-head">
              <h3>Context strength</h3>
              <span className="st-strength-badge">{strength}%</span>
            </div>
            <div className="st-sources-list">
              {connectedSources.map((src) => (
                <div key={src.label} className="st-source-row">
                  <span>{src.label}</span>
                  <span className={src.connected ? "st-connected-ok" : "st-muted-text"}>
                    {src.connected ? "Connected" : "Optional"}
                  </span>
                </div>
              ))}
            </div>
            <label className="st-field" style={{ marginTop: "12px" }}>
              <span>X handle (optional)</span>
              <input
                type="text"
                value={xHandle}
                onChange={(e) => setXHandle(e.target.value)}
                placeholder="@yourhandle"
              />
            </label>
          </div>

          <div className="st-context-card">
            <h3>Looking for</h3>
            <p className="st-subtitle">Select the roles you want to target. Used to rank startups in &ldquo;For you&rdquo;.</p>
            <div className="st-roles-grid">
              {LOOKING_FOR_ROLES.map((role) => {
                const active = selectedRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    className={`st-role-pill${active ? " active" : ""}`}
                    onClick={() => toggleRole(role)}
                    aria-pressed={active}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: "16px" }}>
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={handleSave}
                disabled={saving}
                data-testid="save-context-btn"
              >
                {saving ? "Saving..." : "Save preferences"}
              </button>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
