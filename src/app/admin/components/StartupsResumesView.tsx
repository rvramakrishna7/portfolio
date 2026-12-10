"use client";

import React, { useState } from "react";
import { getCandidateProfile } from "@/config/candidate-profile";
import { Icon } from "./icons";

interface ResumeStyleDef {
  key: "general" | "creative" | "minimal" | "professional";
  title: string;
  tag: string;
  description: string;
}

const RESUME_STYLES: ResumeStyleDef[] = [
  {
    key: "general",
    title: "ATS Friendly",
    tag: "general",
    description: "Clean single-column structure optimized for applicant tracking parsers and engineering leads.",
  },
  {
    key: "creative",
    title: "Creative Modern",
    tag: "creative",
    description: "Two-column emphasis highlighting quantified project metrics and tech stack tags upfront.",
  },
  {
    key: "minimal",
    title: "Minimal Professional",
    tag: "minimal",
    description: "Compact typographic layout focused on crisp proof lines and zero visual noise.",
  },
  {
    key: "professional",
    title: "Professional Classic",
    tag: "professional",
    description: "Traditional serif-headed engineering resume structured for founders and hiring managers.",
  },
];

export function StartupsResumesView({
  onCopyText,
}: {
  onCopyText: (text: string, label: string) => void;
}) {
  const profile = getCandidateProfile();
  const [targetRole, setTargetRole] = useState("Full-Stack & AI Software Engineer");
  const [targetStartup, setTargetStartup] = useState("");
  const [activeStyle, setActiveStyle] = useState<ResumeStyleDef | null>(null);

  const buildMarkdown = (style: ResumeStyleDef) => {
    const lines = [
      `# ${profile.name}`,
      `${targetRole}${targetStartup ? ` | Tailored for ${targetStartup}` : ""}`,
      `${profile.degree}`,
      `Portfolio: ${profile.portfolioUrl} | LinkedIn: ${profile.linkedinUrl} | GitHub: https://github.com/rvramakrishna7`,
      "",
      `## Selected Projects (${style.title})`,
      ...profile.projects.flatMap((p) => [
        `### ${p.name} (${p.category})`,
        `${p.summary}`,
        ...p.metrics.map((m) => `- ${m}`),
        `Tech: ${p.skills.join(", ")}`,
        "",
      ]),
    ];
    return lines.join("\n");
  };

  return (
    <div className="st-resumes" data-testid="startups-resumes">
      <div className="st-dir-head">
        <div>
          <h2 className="st-title">Resume templates</h2>
          <p className="st-subtitle">
            Generate tailored, verified resumes from your profile with zero invented numbers.
          </p>
        </div>
      </div>

      <div className="st-resume-tailor-bar">
        <label className="st-field">
          <span>Target role</span>
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Full-Stack & AI Engineer"
          />
        </label>
        <label className="st-field">
          <span>Target startup (optional)</span>
          <input
            type="text"
            value={targetStartup}
            onChange={(e) => setTargetStartup(e.target.value)}
            placeholder="e.g. VectorForge"
          />
        </label>
      </div>

      <div className="st-resume-grid">
        {RESUME_STYLES.map((style) => (
          <div key={style.key} className="st-resume-card">
            <div className="st-template-title-row">
              <h3>{style.title}</h3>
              <span className="st-tag-pill">{style.tag}</span>
            </div>
            <p className="st-subtitle">{style.description}</p>
            <div className="st-resume-card-actions">
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={() => setActiveStyle(style)}
                data-testid={`resume-preview-${style.key}`}
              >
                Generate &amp; preview
              </button>
              <button
                type="button"
                className="btn ghost btn-sm"
                onClick={() => onCopyText(buildMarkdown(style), `${style.title} Markdown copied`)}
              >
                Copy Markdown
              </button>
            </div>
          </div>
        ))}
      </div>

      {activeStyle && (
        <div
          className="st-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeStyle.title} resume preview`}
          data-testid="resume-preview-modal"
        >
          <div className="st-modal-card st-composer-card">
            <div className="st-modal-head">
              <div>
                <div className="st-template-title-row">
                  <h3>{activeStyle.title}</h3>
                  <span className="st-tag-pill">{activeStyle.tag}</span>
                </div>
                <p className="st-subtitle">
                  {targetRole}
                  {targetStartup ? ` · ${targetStartup}` : ""}
                </p>
              </div>
              <button
                type="button"
                className="st-icon-close"
                onClick={() => setActiveStyle(null)}
                aria-label="Close resume preview"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className={`st-resume-sheet st-resume-style-${activeStyle.key}`}>
              <header className="st-resume-sheet-head">
                <h4>{profile.name}</h4>
                <p className="st-resume-sheet-role">
                  {targetRole}
                  {targetStartup ? ` | Tailored for ${targetStartup}` : ""}
                </p>
                <p className="st-resume-sheet-meta">
                  {profile.degree} · {profile.portfolioUrl} · {profile.linkedinUrl}
                </p>
              </header>

              <section className="st-resume-sheet-sec">
                <h5>Projects &amp; Measured Results</h5>
                {profile.projects.map((p) => (
                  <div key={p.id} className="st-resume-project-item">
                    <div className="st-resume-project-head">
                      <strong>{p.name}</strong>
                      <span>{p.category}</span>
                    </div>
                    <p>{p.summary}</p>
                    <ul>
                      {p.metrics.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                    <p className="st-resume-skills-line">Stack: {p.skills.join(", ")}</p>
                  </div>
                ))}
              </section>
            </div>

            <div className="st-modal-actions">
              <button
                type="button"
                className="btn ghost btn-sm"
                onClick={() => onCopyText(buildMarkdown(activeStyle), "Resume Markdown copied")}
              >
                Copy Markdown
              </button>
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={() => window.print()}
              >
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
