import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  StoredJob,
  TabKey,
  ViewFilter,
  HiddenReasonsCounts,
} from "../types";
import { JobsToolbar } from "./JobsToolbar";
import { JobsList } from "./JobsList";
import { JobDetailPanel } from "./JobDetailPanel";

interface JobsViewProps {
  showAddJobs: boolean;
  setShowAddJobs: (show: boolean) => void;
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
  searchProgress: string | null;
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
  maxAgeDays: number;
  setMaxAgeDays: (days: number) => void;
  availableSources: string[];
  sourceFilter: string;
  setSourceFilter: (source: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  fetchError: string | null;
  isLoading: boolean;
  jobs: StoredJob[];
  handleRunSearch: () => void;
  isSearching: boolean;
  handleRecheckExperience: () => void;
  isRechecking: boolean;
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
  onOpenAnswers?: (job: StoredJob) => void;
  setActiveTab?: (tab: TabKey) => void;
}

export function JobsView({
  showAddJobs,
  setShowAddJobs,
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
  searchProgress,
  viewFilter,
  setViewFilter,
  reasonFilter,
  setReasonFilter,
  viewCounts,
  maxAgeDays,
  setMaxAgeDays,
  availableSources,
  sourceFilter,
  setSourceFilter,
  searchQuery,
  setSearchQuery,
  fetchError,
  isLoading,
  jobs,
  handleRunSearch,
  isSearching,
  handleRecheckExperience,
  isRechecking,
  handleUpdateStatus,
  handleDraftOutreach,
  draftingJobId,
  handleUseContact,
  handleSaveDescription,
  descriptionBusy,
  pastedDescriptions,
  setPastedDescriptions,
  onOpenAnswers,
  setActiveTab,
}: JobsViewProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const listRef = useRef<HTMLDivElement>(null);

  // Selected job is index-based or first item
  const selectedJob = jobs[selectedIndex] || jobs[0] || null;

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ignore if user is typing in input or textarea
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(jobs.length - 1, prev + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "s" || e.key === "S") {
        if (selectedJob) {
          e.preventDefault();
          handleUpdateStatus(selectedJob.id, "shortlisted");
        }
      } else if (e.key === "x" || e.key === "X") {
        if (selectedJob) {
          e.preventDefault();
          handleUpdateStatus(selectedJob.id, "skipped");
        }
      }
    },
    [jobs.length, selectedJob, handleUpdateStatus]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div className="admin-jobs-layout" data-testid="jobs-view">
      {/* Top Header & Actions Toolbar */}
      <JobsToolbar
        viewFilter={viewFilter}
        setViewFilter={setViewFilter}
        reasonFilter={reasonFilter}
        setReasonFilter={setReasonFilter}
        viewCounts={viewCounts}
        onResetSelected={() => setSelectedIndex(0)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        showAddJobs={showAddJobs}
        setShowAddJobs={setShowAddJobs}
        handleRunSearch={handleRunSearch}
        isSearching={isSearching}
        handleRecheckExperience={handleRecheckExperience}
        isRechecking={isRechecking}
        maxAgeDays={maxAgeDays}
        setMaxAgeDays={setMaxAgeDays}
        sourceFilter={sourceFilter}
        setSourceFilter={setSourceFilter}
        availableSources={availableSources}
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

      {searchProgress && (
        <div className="admin-search-status" role="status">
          <p>{searchProgress}</p>
        </div>
      )}

      {fetchError && (
        <div className="admin-error-box" role="alert">
          <p>{fetchError}</p>
        </div>
      )}

      {isLoading ? (
        <div className="admin-loading-indicator">
          <p>Loading opportunities...</p>
        </div>
      ) : jobs.length === 0 ? (
        <div className="admin-empty-card">
          <h3>No jobs found</h3>
          <p>Click &apos;Run search now&apos; to ingest active listings or change filters.</p>
        </div>
      ) : (
        <div className="admin-two-pane-container">
          {/* Left Pane: Job List */}
          <JobsList
            jobs={jobs}
            selectedIndex={selectedIndex}
            onSelectJob={setSelectedIndex}
            viewFilter={viewFilter}
            handleUpdateStatus={handleUpdateStatus}
            listRef={listRef}
          />

          {/* Right Pane: Selected Job Detail Panel */}
          {selectedJob && (
            <JobDetailPanel
              selectedJob={selectedJob}
              handleUpdateStatus={handleUpdateStatus}
              handleDraftOutreach={handleDraftOutreach}
              draftingJobId={draftingJobId}
              handleUseContact={handleUseContact}
              handleSaveDescription={handleSaveDescription}
              descriptionBusy={descriptionBusy}
              pastedDescriptions={pastedDescriptions}
              setPastedDescriptions={setPastedDescriptions}
              onOpenAnswers={onOpenAnswers}
              setActiveTab={setActiveTab}
            />
          )}
        </div>
      )}
    </div>
  );
}
