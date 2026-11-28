import React from "react";
import { ViewFilter, HiddenReasonsCounts, HIDDEN_REASON_CHIPS } from "../types";
import { Icon } from "./icons";
import { AddJobsDrawer } from "./AddJobsDrawer";

export interface JobsToolbarProps {
  viewFilter: ViewFilter;
  setViewFilter: (filter: ViewFilter) => void;
  reasonFilter: string;
  setReasonFilter: (reason: string) => void;
  viewCounts: {
    shortlist: number;
    maybe: number;
    inbox: number;
    hidden: number;
    all: number;
    reasons?: HiddenReasonsCounts;
  };
  onResetSelected?: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  showAddJobs: boolean;
  setShowAddJobs: (show: boolean) => void;
  handleRunSearch: () => void;
  isSearching: boolean;
  handleRecheckExperience: () => void;
  isRechecking: boolean;
  maxAgeDays: number;
  setMaxAgeDays: (days: number) => void;
  sourceFilter: string;
  setSourceFilter: (source: string) => void;
  availableSources: string[];
  pasteText: string;
  setPasteText: (text: string) => void;
  handlePasteSubmit: () => void;
  isSubmittingPaste: boolean;
  pasteUrl: string;
  setPasteUrl: (url: string) => void;
  handleUrlSubmit: () => void;
  isSubmittingUrl: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  waFile: File | null;
  setWaFile: (file: File | null) => void;
  handleWhatsAppUpload: () => void;
  isUploadingWa: boolean;
  inboundFeedback: string | null;
}

export function JobsToolbar({
  viewFilter,
  setViewFilter,
  reasonFilter,
  setReasonFilter,
  viewCounts,
  onResetSelected,
  searchQuery,
  setSearchQuery,
  showAddJobs,
  setShowAddJobs,
  handleRunSearch,
  isSearching,
  handleRecheckExperience,
  isRechecking,
  maxAgeDays,
  setMaxAgeDays,
  sourceFilter,
  setSourceFilter,
  availableSources,
  pasteText,
  setPasteText,
  handlePasteSubmit,
  isSubmittingPaste,
  pasteUrl,
  setPasteUrl,
  handleUrlSubmit,
  isSubmittingUrl,
  fileInputRef,
  waFile,
  setWaFile,
  handleWhatsAppUpload,
  isUploadingWa,
  inboundFeedback,
}: JobsToolbarProps) {
  return (
    <>
      <div className="admin-jobs-topbar">
        <div className="admin-view-segmented" role="group" aria-label="Job categories">
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "inbox" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("inbox");
              setReasonFilter("");
              onResetSelected?.();
            }}
          >
            Inbox ({viewCounts.inbox})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "shortlist" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("shortlist");
              setReasonFilter("");
            }}
          >
            Shortlist ({viewCounts.shortlist})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "maybe" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("maybe");
              setReasonFilter("");
            }}
          >
            Maybe ({viewCounts.maybe})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "hidden" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("hidden");
              setReasonFilter("");
            }}
          >
            Hidden ({viewCounts.hidden})
          </button>
          <button
            type="button"
            className={`admin-segment-btn filter-btn${viewFilter === "all" ? " active" : ""}`}
            onClick={() => {
              setViewFilter("all");
              setReasonFilter("");
            }}
          >
            All ({viewCounts.all})
          </button>
        </div>

        <div className="admin-jobs-topbar-actions">
          <div className="admin-search-box-wrap">
            <Icon name="search" size={14} className="admin-search-ico" />
            <input
              id="job-search-input"
              type="text"
              className="admin-search-input-calm"
              placeholder="Search roles, companies..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search roles or skills"
            />
          </div>

          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={() => setShowAddJobs(!showAddJobs)}
            aria-expanded={showAddJobs}
          >
            {showAddJobs ? "Close Add Jobs" : "+ Add jobs"}
          </button>
          <button
            type="button"
            className="btn primary btn-sm"
            onClick={handleRunSearch}
            disabled={isSearching}
          >
            {isSearching ? "Searching..." : "Run search now"}
          </button>
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={handleRecheckExperience}
            disabled={isRechecking}
            title="Read open jobs with AI and hide those needing experience"
          >
            {isRechecking ? "Checking..." : "Re-check AI"}
          </button>
        </div>
      </div>

      {viewFilter === "hidden" && (
        <div className="admin-reason-chips-calm admin-reason-chips" role="group" aria-label="Filter by hidden reason">
          {HIDDEN_REASON_CHIPS.map((chip) => {
            const count = viewCounts.reasons?.[chip.key] ?? 0;
            const isActive = reasonFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                className={`reason-chip${isActive ? " active" : ""}`}
                onClick={() => setReasonFilter(isActive ? "" : chip.key)}
                aria-pressed={isActive}
              >
                <span>{chip.label}</span>
                <span className="reason-chip-count">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="admin-filters-toolbar">
        <label htmlFor="posted-within-select" className="sr-only">Posted within</label>
        <select
          id="posted-within-select"
          className="admin-select-calm"
          value={maxAgeDays}
          onChange={(e) => setMaxAgeDays(Number(e.target.value))}
        >
          <option value={3}>Within 3 days</option>
          <option value={7}>Within 7 days</option>
          <option value={10}>Within 10 days</option>
        </select>

        <label htmlFor="source-select" className="sr-only">Source</label>
        <select
          id="source-select"
          className="admin-select-calm"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="">All Sources</option>
          {availableSources.map((src) => (
            <option key={src} value={src}>
              {src.charAt(0).toUpperCase() + src.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <AddJobsDrawer
        showAddJobs={showAddJobs}
        pasteText={pasteText}
        setPasteText={setPasteText}
        handlePasteSubmit={handlePasteSubmit}
        isSubmittingPaste={isSubmittingPaste}
        pasteUrl={pasteUrl}
        setPasteUrl={setPasteUrl}
        handleUrlSubmit={handleUrlSubmit}
        isSubmittingUrl={isSubmittingUrl}
        fileInputRef={fileInputRef}
        waFile={waFile}
        setWaFile={setWaFile}
        handleWhatsAppUpload={handleWhatsAppUpload}
        isUploadingWa={isUploadingWa}
        inboundFeedback={inboundFeedback}
      />
    </>
  );
}
