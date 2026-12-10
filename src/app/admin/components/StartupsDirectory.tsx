"use client";

import React, { useState } from "react";
import {
  STARTUP_COLLECTIONS,
  STARTUP_SORT_OPTIONS,
  STARTUP_VERTICALS,
  StartupPrefs,
  StartupRecord,
  StartupSortKey,
} from "@/lib/startups/types";
import { Icon } from "./icons";

interface StartupsDirectoryProps {
  startups: StartupRecord[];
  categoryCounts: Record<string, number>;
  prefs: StartupPrefs;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  sortKey: StartupSortKey;
  setSortKey: (sort: StartupSortKey) => void;
  isLoading: boolean;
  onSelectStartup: (startup: StartupRecord) => void;
  onOpenContext: () => void;
  onCreateStartup: (payload: unknown) => Promise<boolean>;
  onDiscoverStartups: () => Promise<void>;
  isDiscovering: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function StartupsDirectory({
  startups,
  categoryCounts,
  prefs,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  sortKey,
  setSortKey,
  isLoading,
  onSelectStartup,
  onOpenContext,
  onCreateStartup,
  onDiscoverStartups,
  isDiscovering,
}: StartupsDirectoryProps) {
  const [viewMode, setViewMode] = useState<"grid" | "details">("grid");
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [showYcBanner, setShowYcBanner] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<"single" | "bulk">("single");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [industry, setIndustry] = useState("Software & SaaS");
  const [location, setLocation] = useState("Bengaluru, India");
  const [teamSize, setTeamSize] = useState("1-10");
  const [stage, setStage] = useState("Seed");
  const [raised, setRaised] = useState("");
  const [lastFunded, setLastFunded] = useState("");
  const [ycBatch, setYcBatch] = useState("");
  const [website, setWebsite] = useState("");
  const [tagsText, setTagsText] = useState("AI, Developer Tools");
  const [hiring, setHiring] = useState(true);
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("Founder & CEO");
  const [contactEmail, setContactEmail] = useState("");
  const [bulkJson, setBulkJson] = useState("");

  const filterCollections = STARTUP_COLLECTIONS.filter((c) =>
    c.toLowerCase().includes(categorySearch.trim().toLowerCase())
  );
  const filterVerticals = STARTUP_VERTICALS.filter((v) =>
    v.toLowerCase().includes(categorySearch.trim().toLowerCase())
  );

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError("Startup name is required.");
      return;
    }
    setSubmitting(true);
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const collections = ycBatch.trim() ? ["YC"] : [];
    const contacts = contactName.trim()
      ? [{ name: contactName.trim(), role: contactRole.trim(), email: contactEmail.trim() || null, verified: true }]
      : [];

    const ok = await onCreateStartup({
      name: name.trim(),
      description: description.trim(),
      industry: industry.trim(),
      location: location.trim(),
      teamSize: teamSize.trim(),
      stage: stage.trim(),
      raised: raised.trim(),
      lastFunded: lastFunded.trim(),
      ycBatch: ycBatch.trim(),
      website: website.trim() || null,
      hiring,
      verified: true,
      tags,
      collections,
      contacts,
    });
    setSubmitting(false);
    if (ok) {
      setName("");
      setDescription("");
      setRaised("");
      setLastFunded("");
      setYcBatch("");
      setWebsite("");
      setContactName("");
      setContactEmail("");
      setShowAddModal(false);
    } else {
      setFormError("Could not save startup. Check fields and try again.");
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(bulkJson);
    } catch {
      setFormError("Invalid JSON. Paste an array of startup objects or {\"startups\": [...]}.");
      return;
    }
    const payload = Array.isArray(parsed) ? { startups: parsed } : parsed;
    setSubmitting(true);
    const ok = await onCreateStartup(payload);
    setSubmitting(false);
    if (ok) {
      setBulkJson("");
      setShowAddModal(false);
    } else {
      setFormError("Bulk import failed validation. Ensure each item has a name.");
    }
  };

  const ycCount = categoryCounts["YC"] ?? 0;

  return (
    <div className="st-dir" data-testid="startups-directory">
      <div className="st-dir-head">
        <div>
          <h2 className="st-title">Startups</h2>
          <p className="st-subtitle">Discover startups and the people to reach there</p>
        </div>
        <div className="st-dir-head-actions">
          <div className="st-view-toggle" role="group" aria-label="Directory layout">
            <button
              type="button"
              className={`st-seg-btn${viewMode === "grid" ? " active" : ""}`}
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
            >
              Grid
            </button>
            <button
              type="button"
              className={`st-seg-btn${viewMode === "details" ? " active" : ""}`}
              onClick={() => setViewMode("details")}
              aria-pressed={viewMode === "details"}
            >
              Details
            </button>
          </div>
          <button
            type="button"
            className="btn primary btn-sm"
            onClick={() => void onDiscoverStartups()}
            disabled={isDiscovering}
            data-testid="discover-startups-btn"
          >
            {isDiscovering ? "Discovering..." : "Discover startups"}
          </button>
          <button
            type="button"
            className="btn ghost btn-sm st-add-btn"
            onClick={() => setShowAddModal(true)}
            data-testid="add-startup-btn"
          >
            + Add manual
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="st-controls-bar">
        <div className="st-search-wrap">
          <Icon name="search" size={16} className="st-search-icon" />
          <input
            type="search"
            className="st-search-input"
            placeholder="Search startups..."
            aria-label="Search startups"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="startups-search-input"
          />
        </div>

        <div className="st-control-right">
          <div className="st-filter-wrap">
            <button
              type="button"
              className={`st-control-btn${selectedCategory !== "All startups" ? " active" : ""}`}
              onClick={() => setShowFilterMenu((prev) => !prev)}
              aria-expanded={showFilterMenu}
              data-testid="startups-filter-btn"
            >
              <span>Filter{selectedCategory !== "All startups" ? `: ${selectedCategory}` : ""}</span>
              <Icon name="chevron-down" size={15} />
            </button>

            {showFilterMenu && (
              <div className="st-filter-popover" role="region" aria-label="Category filters" data-testid="startups-filter-popover">
                <input
                  type="search"
                  className="st-popover-search"
                  placeholder="Search categories"
                  aria-label="Search categories"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                />

                {filterCollections.length > 0 && (
                  <div className="st-filter-group">
                    <div className="st-filter-group-label">Collections</div>
                    {filterCollections.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`st-filter-option${selectedCategory === cat ? " active" : ""}`}
                        onClick={() => {
                          setSelectedCategory(cat);
                          setShowFilterMenu(false);
                        }}
                      >
                        <span>{cat}</span>
                        <span className="st-filter-count">{categoryCounts[cat] ?? 0}</span>
                      </button>
                    ))}
                  </div>
                )}

                {filterVerticals.length > 0 && (
                  <div className="st-filter-group">
                    <div className="st-filter-group-label">Verticals</div>
                    {filterVerticals.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`st-filter-option${selectedCategory === cat ? " active" : ""}`}
                        onClick={() => {
                          setSelectedCategory(cat);
                          setShowFilterMenu(false);
                        }}
                      >
                        <span>{cat}</span>
                        <span className="st-filter-count">{categoryCounts[cat] ?? 0}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <label className="sr-only" htmlFor="startups-sort-select">
            Sort startups
          </label>
          <select
            id="startups-sort-select"
            className="st-sort-select"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as StartupSortKey)}
            data-testid="startups-sort-select"
          >
            {STARTUP_SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Personalized Context Sub-bar */}
      <div className="st-context-strip">
        {selectedCategory !== "All startups" ? (
          <div className="st-active-filter-row">
            <span className="st-muted-text">Filtered by</span>
            <button
              type="button"
              className="st-active-chip"
              onClick={() => setSelectedCategory("All startups")}
              aria-label={`Remove ${selectedCategory} filter`}
            >
              <span>{selectedCategory}</span>
              <Icon name="close" size={13} />
            </button>
          </div>
        ) : (
          <p className="st-for-you-line">
            <span>For you: {prefs.lookingFor.join(" · ") || "All roles"}, from your outreach context.</span>{" "}
            <button type="button" className="st-inline-link" onClick={onOpenContext}>
              Change
            </button>
          </p>
        )}
      </div>

      {/* Dismissible YC Shortcut Banner */}
      {showYcBanner && ycCount > 0 && selectedCategory !== "YC" && (
        <div className="st-yc-banner">
          <button
            type="button"
            className="st-yc-banner-main"
            onClick={() => setSelectedCategory("YC")}
          >
            <span className="st-yc-badge">Y</span>
            <span>Explore {ycCount} YC startups in your directory</span>
            <Icon name="chevron-right" size={16} />
          </button>
          <button
            type="button"
            className="st-yc-dismiss"
            onClick={() => setShowYcBanner(false)}
            aria-label="Dismiss YC banner"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      {/* Cards Grid or Details Stack */}
      {isLoading ? (
        <div className="st-empty-state">
          <p>Loading startups...</p>
        </div>
      ) : startups.length === 0 ? (
        <div className="st-empty-state">
          <h3>No matching startups yet</h3>
          <p>
            Automatically discover real hiring YC and Indian startups matched to your resume and skills, or clear your
            filters.
          </p>
          <div className="st-empty-actions">
            {selectedCategory !== "All startups" || searchQuery ? (
              <button
                type="button"
                className="btn ghost btn-sm"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All startups");
                }}
              >
                Clear filters
              </button>
            ) : null}
            <button
              type="button"
              className="btn primary btn-sm"
              onClick={() => void onDiscoverStartups()}
              disabled={isDiscovering}
            >
              {isDiscovering ? "Discovering for your resume..." : "Discover startups for my resume"}
            </button>
            <button type="button" className="btn ghost btn-sm" onClick={() => setShowAddModal(true)}>
              + Add manual
            </button>
          </div>
        </div>
      ) : (
        <div
          className={viewMode === "grid" ? "st-cards-grid" : "st-cards-details"}
          data-testid="startups-cards-container"
        >
          {startups.map((s) => (
            <button
              key={s.id}
              type="button"
              className="st-card"
              onClick={() => onSelectStartup(s)}
              data-testid={`startup-card-${s.slug}`}
            >
              <div className="st-card-top">
                <div className="st-card-identity">
                  <div className="st-monogram" aria-hidden="true">
                    {getInitials(s.name)}
                  </div>
                  <div className="st-card-heading">
                    <span className="st-card-name">{s.name}</span>
                    <span className="st-card-meta">
                      {[s.location, s.teamSize ? `${s.teamSize} people` : ""].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                </div>
                {s.hiring && <span className="st-hiring-pill">Hiring</span>}
              </div>

              <p className={viewMode === "grid" ? "st-card-desc st-clamp-2" : "st-card-desc"}>
                {s.description || "No description added yet."}
              </p>

              <div className="st-card-foot">
                <div className="st-card-tags">
                  {s.ycBatch && (
                    <span className="st-yc-pill">
                      <span className="st-yc-mini">Y</span> {s.ycBatch}
                    </span>
                  )}
                  {s.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="st-tag-pill">
                      {tag}
                    </span>
                  ))}
                </div>
                {s.raised && <span className="st-raised-val">{s.raised}</span>}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Add / Import Modal */}
      {showAddModal && (
        <div className="st-modal-backdrop" role="dialog" aria-modal="true" aria-label="Add startup">
          <div className="st-modal-card">
            <div className="st-modal-head">
              <h3>Add to your startup directory</h3>
              <button
                type="button"
                className="st-icon-close"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="st-view-toggle" style={{ marginBottom: "16px" }}>
              <button
                type="button"
                className={`st-seg-btn${addMode === "single" ? " active" : ""}`}
                onClick={() => setAddMode("single")}
              >
                Single startup
              </button>
              <button
                type="button"
                className={`st-seg-btn${addMode === "bulk" ? " active" : ""}`}
                onClick={() => setAddMode("bulk")}
              >
                Bulk JSON import
              </button>
            </div>

            {formError && (
              <div className="admin-error-box" role="alert" style={{ marginBottom: "12px" }}>
                <p style={{ margin: 0 }}>{formError}</p>
              </div>
            )}

            {addMode === "single" ? (
              <form onSubmit={handleSingleSubmit} className="st-form-grid">
                <label className="st-field">
                  <span>Startup name *</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Acme AI"
                  />
                </label>
                <label className="st-field">
                  <span>Website</span>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://acme.ai"
                  />
                </label>
                <label className="st-field st-field-full">
                  <span>Description</span>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What they build and who they serve..."
                  />
                </label>
                <label className="st-field">
                  <span>Industry</span>
                  <input type="text" value={industry} onChange={(e) => setIndustry(e.target.value)} />
                </label>
                <label className="st-field">
                  <span>Location</span>
                  <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} />
                </label>
                <label className="st-field">
                  <span>Team size</span>
                  <input type="text" value={teamSize} onChange={(e) => setTeamSize(e.target.value)} placeholder="1-10" />
                </label>
                <label className="st-field">
                  <span>Stage</span>
                  <input type="text" value={stage} onChange={(e) => setStage(e.target.value)} placeholder="Seed" />
                </label>
                <label className="st-field">
                  <span>Raised</span>
                  <input type="text" value={raised} onChange={(e) => setRaised(e.target.value)} placeholder="$2.4M" />
                </label>
                <label className="st-field">
                  <span>Last funded</span>
                  <input type="text" value={lastFunded} onChange={(e) => setLastFunded(e.target.value)} placeholder="Oct 2026" />
                </label>
                <label className="st-field">
                  <span>YC batch (optional)</span>
                  <input type="text" value={ycBatch} onChange={(e) => setYcBatch(e.target.value)} placeholder="SPRING 2026" />
                </label>
                <label className="st-field">
                  <span>Tags (comma-separated)</span>
                  <input type="text" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
                </label>
                <label className="st-checkbox-field st-field-full">
                  <input type="checkbox" checked={hiring} onChange={(e) => setHiring(e.target.checked)} />
                  <span>Actively hiring</span>
                </label>

                <div className="st-form-divider st-field-full">First founder / contact (optional)</div>
                <label className="st-field">
                  <span>Contact name</span>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g. Riya Sharma"
                  />
                </label>
                <label className="st-field">
                  <span>Role</span>
                  <input type="text" value={contactRole} onChange={(e) => setContactRole(e.target.value)} />
                </label>
                <label className="st-field st-field-full">
                  <span>Email</span>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="founder@startup.io"
                  />
                </label>

                <div className="st-modal-actions st-field-full">
                  <button type="button" className="btn ghost btn-sm" onClick={() => setShowAddModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn primary btn-sm" disabled={submitting}>
                    {submitting ? "Saving..." : "Save startup"}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleBulkSubmit} className="st-form-grid">
                <label className="st-field st-field-full">
                  <span>JSON array of startups</span>
                  <textarea
                    rows={8}
                    value={bulkJson}
                    onChange={(e) => setBulkJson(e.target.value)}
                    placeholder='[{"name":"Acme AI","location":"Bengaluru","tags":["AI"],"contacts":[{"name":"Riya","role":"Founder","email":"riya@acme.ai"}]}]'
                  />
                </label>
                <div className="st-modal-actions st-field-full">
                  <button type="button" className="btn ghost btn-sm" onClick={() => setShowAddModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn primary btn-sm" disabled={submitting}>
                    {submitting ? "Importing..." : "Import JSON"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
