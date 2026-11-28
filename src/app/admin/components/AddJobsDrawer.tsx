import React from "react";

interface AddJobsDrawerProps {
  showAddJobs: boolean;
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

export function AddJobsDrawer({
  showAddJobs,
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
}: AddJobsDrawerProps) {
  if (!showAddJobs) return null;

  return (
    <div className="admin-add-jobs-panel" aria-label="Add jobs manually">
      <h3 style={{ margin: "0 0 12px 0", fontSize: "1rem" }}>Add Jobs</h3>
      <div className="admin-add-jobs-grid">
        <div className="admin-input-group">
          <label htmlFor="paste-job-text">Paste text / email forward / chat</label>
          <textarea
            id="paste-job-text"
            className="admin-textarea"
            placeholder="Paste job posting, forward, or chat message..."
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <button
            type="button"
            className="btn primary btn-sm"
            onClick={handlePasteSubmit}
            disabled={isSubmittingPaste || !pasteText.trim()}
          >
            {isSubmittingPaste ? "Parsing..." : "Add from text"}
          </button>
        </div>

        <div className="admin-input-group">
          <label htmlFor="paste-job-url">Job or board URL</label>
          <input
            id="paste-job-url"
            type="url"
            className="admin-input"
            placeholder="https://..."
            value={pasteUrl}
            onChange={(e) => setPasteUrl(e.target.value)}
          />
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={handleUrlSubmit}
            disabled={isSubmittingUrl || !pasteUrl.trim()}
          >
            {isSubmittingUrl ? "Fetching..." : "Fetch & parse"}
          </button>

          <label htmlFor="wa-file-upload" style={{ marginTop: "12px" }}>
            WhatsApp Export (.txt / .zip)
          </label>
          <div className="admin-file-upload">
            <input
              id="wa-file-upload"
              ref={fileInputRef}
              type="file"
              accept=".txt,.zip"
              className="admin-file-input"
              onChange={(e) => setWaFile(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              className="btn ghost btn-sm"
              onClick={handleWhatsAppUpload}
              disabled={isUploadingWa || !waFile}
            >
              {isUploadingWa ? "Uploading..." : "Upload & import"}
            </button>
          </div>
        </div>
      </div>

      {inboundFeedback && (
        <div className="admin-feedback-box" role="status">
          <p style={{ margin: 0 }}>{inboundFeedback}</p>
        </div>
      )}
    </div>
  );
}
