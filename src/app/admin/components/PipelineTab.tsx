import { PipelineJob } from "../types";
import { hasOpenPossibleReply, formatRelativeTime } from "../lib/helpers";

interface PipelineTabProps {
  pipelineJobs: PipelineJob[];
  isLoadingPipeline: boolean;
  pipelineError: string | null;
  isCheckingReplies: boolean;
  replyCheckToast: string | null;
  handleCheckRepliesNow: () => void;
  handlePipelineStatus: (jobId: string, status: "replied" | "interview" | "offer" | "rejected") => void;
  handleDismissPossibleReply: (jobId: string) => void;
}

export function PipelineTab({
  pipelineJobs,
  isLoadingPipeline,
  pipelineError,
  isCheckingReplies,
  replyCheckToast,
  handleCheckRepliesNow,
  handlePipelineStatus,
  handleDismissPossibleReply,
}: PipelineTabProps) {
  return (
    <div className="admin-pipeline-section" aria-label="Pipeline stages">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "12px", flexWrap: "wrap" }}>
        <div className="admin-notice-banner" role="note" style={{ flex: 1, margin: 0 }}>
          Track applications and replies here. Use Check replies now after you send outreach.
        </div>
        <button
          type="button"
          className="btn ghost btn-sm admin-check-replies-btn"
          onClick={handleCheckRepliesNow}
          disabled={isCheckingReplies}
        >
          {isCheckingReplies ? "Checking replies..." : "Check replies now"}
        </button>
      </div>

      {replyCheckToast && (
        <div className="admin-toast" role="status" style={{ marginBottom: "16px" }}>
          {replyCheckToast}
        </div>
      )}

      {isLoadingPipeline && (
        <div className="admin-loading-indicator">
          <p>Loading pipeline...</p>
        </div>
      )}

      {pipelineError && (
        <div className="admin-error-box" role="alert">
          <p>{pipelineError}</p>
        </div>
      )}

      {!isLoadingPipeline && !pipelineError && pipelineJobs.length === 0 && (
        <div className="admin-empty-card">
          <h3>Pipeline is clear</h3>
          <p>Roles you mark applied or outreach drafts you mark sent will appear here.</p>
        </div>
      )}

      {!isLoadingPipeline && !pipelineError && pipelineJobs.length > 0 && (
        <div className="admin-pipeline-list" role="feed" aria-label="Pipeline job listings">
          {pipelineJobs.map((item) => {
            const isFollowUp =
              item.daysSinceSent >= 5 &&
              item.status !== "replied" &&
              item.status !== "interview" &&
              item.status !== "offer";

            const formattedChannels =
              item.channels.length > 0
                ? item.channels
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
                : "Manual application";

            return (
              <article key={item.id} className="admin-pipeline-card" data-pipeline-id={item.id}>
                <div className="admin-pipeline-card-top">
                  <div>
                    <h3 className="admin-draft-job-title">
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {item.title} ↗
                      </a>
                    </h3>
                    {(item.recipient || item.contactName) && (
                      <p className="admin-pipeline-to">
                        To: {item.contactName ? `${item.contactName} ` : ""}
                        {item.recipient ? `<${item.recipient}>` : ""}
                        {item.subject ? ` · ${item.subject}` : ""}
                      </p>
                    )}
                    {item.bouncedAt && (
                      <p className="admin-pipeline-bounce" role="status">
                        Bounced: this address does not exist. Find another contact for this job.
                      </p>
                    )}
                    <div className="admin-pipeline-meta">
                      <span>{item.company}</span>
                      <span>•</span>
                      <span>Channels: {formattedChannels}</span>
                      <span>•</span>
                      <span>Sent: {new Date(item.sentAt).toLocaleDateString()}</span>
                      <span>•</span>
                      <span>{item.daysSinceSent}d since sent</span>
                      <span>•</span>
                      {item.visitCount ? (
                        <span className="badge-visit-count">
                          Visited {item.visitCount} time{item.visitCount === 1 ? "" : "s"}{item.lastVisitAt ? `, last ${formatRelativeTime(item.lastVisitAt)}` : ""}
                        </span>
                      ) : (
                        <span className="badge-visit-zero">0 visits yet</span>
                      )}
                    </div>
                  </div>

                  <div className="admin-pipeline-badges">
                    {hasOpenPossibleReply(item) && (
                      <div className="badge-possible-reply" style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 8px", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "4px" }}>
                        <span>Possible reply, confirm</span>
                        <button
                          type="button"
                          className="btn primary btn-sm"
                          style={{ padding: "2px 8px", fontSize: "0.75rem" }}
                          onClick={() => handlePipelineStatus(item.id, "replied")}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn ghost btn-sm"
                          style={{ padding: "2px 8px", fontSize: "0.75rem" }}
                          onClick={() => handleDismissPossibleReply(item.id)}
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                    <span className={`badge-status ${item.status}`}>{item.status}</span>
                    {isFollowUp && <span className="badge-followup">Follow up</span>}
                  </div>
                </div>

                <div className="admin-pipeline-actions">
                  <span style={{ fontSize: "0.8rem", color: "var(--muted)", marginRight: "4px" }}>
                    Status:
                  </span>
                  <button
                    type="button"
                    className={`btn ${item.status === "replied" ? "primary" : "ghost"} btn-sm`}
                    onClick={() => handlePipelineStatus(item.id, "replied")}
                  >
                    Mark replied
                  </button>
                  <button
                    type="button"
                    className={`btn ${item.status === "interview" ? "primary" : "ghost"} btn-sm`}
                    onClick={() => handlePipelineStatus(item.id, "interview")}
                  >
                    Interview
                  </button>
                  <button
                    type="button"
                    className={`btn ${item.status === "offer" ? "primary" : "ghost"} btn-sm`}
                    onClick={() => handlePipelineStatus(item.id, "offer")}
                  >
                    Offer
                  </button>
                  <button
                    type="button"
                    className={`btn ${item.status === "rejected" ? "primary" : "ghost"} btn-sm btn-danger`}
                    onClick={() => handlePipelineStatus(item.id, "rejected")}
                  >
                    Rejected
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
