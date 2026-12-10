"use client";

import React, { useState } from "react";
import { StartupContact, StartupRecord } from "@/lib/startups/types";
import { Icon } from "./icons";

interface StartupDetailProps {
  startup: StartupRecord;
  onBack: () => void;
  onOpenEmail: (contact: StartupContact) => void;
  onOpenDm: (contact: StartupContact) => void;
  onEmailWholeTeam: () => void;
  isDraftingTeam: boolean;
  onFindFounders: () => Promise<void>;
  isFindingFounders: boolean;
  onAddContact: (input: {
    name: string;
    role: string;
    email: string | null;
    linkedinUrl: string | null;
  }) => Promise<boolean>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function StartupDetail({
  startup,
  onBack,
  onOpenEmail,
  onOpenDm,
  onEmailWholeTeam,
  isDraftingTeam,
  onFindFounders,
  isFindingFounders,
  onAddContact,
}: StartupDetailProps) {
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [personName, setPersonName] = useState("");
  const [personRole, setPersonRole] = useState("Co-founder");
  const [personEmail, setPersonEmail] = useState("");
  const [personLinkedin, setPersonLinkedin] = useState("");
  const [savingPerson, setSavingPerson] = useState(false);

  const handleSubmitPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personName.trim()) return;
    setSavingPerson(true);
    const ok = await onAddContact({
      name: personName.trim(),
      role: personRole.trim(),
      email: personEmail.trim() || null,
      linkedinUrl: personLinkedin.trim() || null,
    });
    setSavingPerson(false);
    if (ok) {
      setPersonName("");
      setPersonRole("Co-founder");
      setPersonEmail("");
      setPersonLinkedin("");
      setShowAddPerson(false);
    }
  };

  return (
    <div className="st-detail" data-testid="startup-detail">
      <button type="button" className="st-back-btn" onClick={onBack} data-testid="startup-back-btn">
        ← Startups
      </button>

      {/* Company Banner */}
      <section className="st-detail-banner">
        <div className="st-detail-banner-top">
          <div className="st-detail-identity">
            <div className="st-monogram st-monogram-lg" aria-hidden="true">
              {getInitials(startup.name)}
            </div>
            <div>
              <div className="st-detail-name-row">
                <h2 className="st-detail-name">{startup.name}</h2>
                {startup.verified && (
                  <span className="st-verified-badge" title="Verified startup">
                    <Icon name="check" size={12} />
                  </span>
                )}
              </div>
              <p className="st-detail-sub">
                {startup.hiring && <span className="st-hiring-dot-label">● Hiring</span>}
                {[startup.industry, startup.location].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          <div className="st-detail-links">
            {startup.website && (
              <a
                href={startup.website}
                target="_blank"
                rel="noopener noreferrer"
                className="st-ext-pill"
              >
                <span>Website</span>
                <Icon name="external" size={14} />
              </a>
            )}
            {startup.linkedinUrl && (
              <a
                href={startup.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="st-ext-pill"
                aria-label={`${startup.name} on LinkedIn`}
              >
                in
              </a>
            )}
            {startup.xUrl && (
              <a
                href={startup.xUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="st-ext-pill"
                aria-label={`${startup.name} on X`}
              >
                X
              </a>
            )}
          </div>
        </div>

        <p className="st-detail-desc">{startup.description || "No description recorded yet."}</p>

        <div className="st-card-tags">
          {startup.ycBatch && (
            <span className="st-yc-pill">
              <span className="st-yc-mini">Y</span> {startup.ycBatch}
            </span>
          )}
          {startup.tags.map((tag) => (
            <span key={tag} className="st-tag-pill">
              {tag}
            </span>
          ))}
        </div>
      </section>

      {/* 4-Column Company Facts Strip */}
      <section className="st-facts-strip" aria-label="Company facts">
        <div className="st-fact-cell">
          <span className="st-fact-label">Team size</span>
          <span className="st-fact-value">{startup.teamSize || "Unknown"}</span>
        </div>
        <div className="st-fact-cell">
          <span className="st-fact-label">Stage</span>
          <span className="st-fact-value">{startup.stage || "Unknown"}</span>
        </div>
        <div className="st-fact-cell">
          <span className="st-fact-label">Raised</span>
          <span className="st-fact-value">{startup.raised || "Undisclosed"}</span>
        </div>
        <div className="st-fact-cell">
          <span className="st-fact-label">Last funded</span>
          <span className="st-fact-value">{startup.lastFunded || "Unknown"}</span>
        </div>
      </section>

      {/* People to Reach */}
      <section className="st-people-section" aria-label="People to reach">
        <div className="st-people-head">
          <div>
            <h3>People to reach ({startup.contacts.length})</h3>
            <p className="st-subtitle">We draft personalized outreach from your profile and their site. You review and send.</p>
          </div>
          <div className="st-people-actions">
            <button
              type="button"
              className="btn primary btn-sm"
              onClick={() => void onFindFounders()}
              disabled={isFindingFounders}
              data-testid="find-founders-btn"
            >
              {isFindingFounders ? "Finding founders..." : "Find founders & emails"}
            </button>
            <button
              type="button"
              className="btn ghost btn-sm"
              onClick={() => setShowAddPerson((prev) => !prev)}
            >
              + Add person
            </button>
            {startup.contacts.length > 1 && (
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={onEmailWholeTeam}
                disabled={isDraftingTeam}
                data-testid="email-whole-team-btn"
              >
                {isDraftingTeam ? "Drafting team..." : "Email whole team"}
              </button>
            )}
          </div>
        </div>

        {showAddPerson && (
          <form onSubmit={handleSubmitPerson} className="st-inline-person-form">
            <input
              type="text"
              required
              placeholder="Full name *"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
            />
            <input
              type="text"
              placeholder="Role (e.g. Founder & CTO)"
              value={personRole}
              onChange={(e) => setPersonRole(e.target.value)}
            />
            <input
              type="email"
              placeholder="Email"
              value={personEmail}
              onChange={(e) => setPersonEmail(e.target.value)}
            />
            <input
              type="text"
              placeholder="LinkedIn URL"
              value={personLinkedin}
              onChange={(e) => setPersonLinkedin(e.target.value)}
            />
            <button type="submit" className="btn primary btn-sm" disabled={savingPerson}>
              {savingPerson ? "Adding..." : "Save"}
            </button>
          </form>
        )}

        {startup.contacts.length === 0 ? (
          <div className="st-empty-state">
            <p>No contacts saved yet. Click &ldquo;Find founders &amp; emails&rdquo; to discover founders automatically.</p>
            <button
              type="button"
              className="btn primary btn-sm"
              onClick={() => void onFindFounders()}
              disabled={isFindingFounders}
            >
              {isFindingFounders ? "Finding founders..." : "Find founders & emails"}
            </button>
          </div>
        ) : (
          <div className="st-people-list">
            {startup.contacts.map((person) => (
              <div key={person.id} className="st-person-row" data-testid={`contact-row-${person.id}`}>
                <div className="st-person-info">
                  <div className="st-avatar-circle" aria-hidden="true">
                    {getInitials(person.name)}
                  </div>
                  <div>
                    <div className="st-person-name-row">
                      <span className="st-person-name">{person.name}</span>
                      {person.verified && (
                        <span className="st-verified-ok" title="Verified contact">
                          <Icon name="check" size={11} />
                        </span>
                      )}
                    </div>
                    <div className="st-person-role">
                      {person.role || "Team member"}
                      {person.email ? ` · ${person.email}` : ""}
                    </div>
                  </div>
                </div>

                <div className="st-person-actions">
                  {person.linkedinUrl && (
                    <a
                      href={person.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="st-ext-pill"
                      aria-label={`${person.name} LinkedIn`}
                    >
                      in
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={() => onOpenDm(person)}
                    data-testid={`dm-btn-${person.id}`}
                  >
                    DM
                  </button>
                  <button
                    type="button"
                    className="btn primary btn-sm"
                    onClick={() => onOpenEmail(person)}
                    data-testid={`email-btn-${person.id}`}
                  >
                    Email
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
