import { CustomBoard, InboundChannel } from "../types";

interface SettingsTabProps {
  isTestingGroq: boolean;
  groqTestResults: {
    triage: { model: string; status: "ok" | "error"; error: string | null };
    outreach: { model: string; status: "ok" | "error"; error: string | null };
  } | null;
  handleTestGroqModels: () => void;
  customBoards: CustomBoard[];
  newBoardKind: "greenhouse" | "lever" | "ashby";
  setNewBoardKind: (kind: "greenhouse" | "lever" | "ashby") => void;
  newBoardSlug: string;
  setNewBoardSlug: (slug: string) => void;
  newBoardLabel: string;
  setNewBoardLabel: (label: string) => void;
  isAddingBoard: boolean;
  boardFeedback: string | null;
  handleAddBoard: () => void;
  handleDeleteBoard: (id: string) => void;
  channels: InboundChannel[];
  newChannelKind: "jobs" | "hackathons";
  setNewChannelKind: (kind: "jobs" | "hackathons") => void;
  newChannelUsername: string;
  setNewChannelUsername: (username: string) => void;
  newChannelTitle: string;
  setNewChannelTitle: (title: string) => void;
  isAddingChannel: boolean;
  isImportingChannels: boolean;
  channelFeedback: string | null;
  handleImportChannels: () => void;
  handleAddChannel: () => void;
  handleToggleChannel: (id: string, current: boolean) => void;
  handleDeleteChannel: (id: string) => void;
  searchUsageToday: {
    countToday: number;
    dailyQuota: number;
    providerName?: string;
    creditsLeft?: number | null;
    allowanceType?: "lifetime" | "monthly" | "none";
    totalAllowance?: number | null;
  } | null;
  isSearchingWeb: boolean;
  searchFeedback: string | null;
  handleRunWebSearch: () => void;
}

export function SettingsTab({
  isTestingGroq,
  groqTestResults,
  handleTestGroqModels,
  customBoards,
  newBoardKind,
  setNewBoardKind,
  newBoardSlug,
  setNewBoardSlug,
  newBoardLabel,
  setNewBoardLabel,
  isAddingBoard,
  boardFeedback,
  handleAddBoard,
  handleDeleteBoard,
  channels,
  newChannelKind,
  setNewChannelKind,
  newChannelUsername,
  setNewChannelUsername,
  newChannelTitle,
  setNewChannelTitle,
  isAddingChannel,
  isImportingChannels,
  channelFeedback,
  handleImportChannels,
  handleAddChannel,
  handleToggleChannel,
  handleDeleteChannel,
  searchUsageToday,
  isSearchingWeb,
  searchFeedback,
  handleRunWebSearch,
}: SettingsTabProps) {
  return (
    <div className="admin-connections-section" aria-label="Connections settings">
      <div className="admin-panel-header sr-only">
        <h2>Settings</h2>
      </div>
      <div className="admin-connections-grid">
        {/* LinkedIn */}
        <div className="admin-connection-card">
          <div className="admin-connection-header">
            <h3 className="admin-connection-title">LinkedIn (Apify)</h3>
            <span className="admin-connection-badge ready">Ready</span>
          </div>
          <p className="admin-connection-desc">
            Automated search for early-career software engineer posts & listings via Apify actor.
          </p>
          <div className="admin-connection-hint">
            Requires APIFY_API_TOKEN in server environment.
          </div>
        </div>

        {/* Groq LLM */}
        <div className="admin-connection-card">
          <div className="admin-connection-header">
            <h3 className="admin-connection-title">Groq LLM</h3>
            <span className="admin-connection-badge ready">Active</span>
          </div>
          <p className="admin-connection-desc">
            Powers job triage classification and candidate outreach drafts.
          </p>
          <div className="admin-connection-hint" style={{ marginBottom: "12px" }}>
            Requires GROQ_API_KEY in server environment.
          </div>
          <div>
            <button
              type="button"
              className="btn primary btn-sm"
              onClick={handleTestGroqModels}
              disabled={isTestingGroq}
            >
              {isTestingGroq ? "Testing models..." : "Test Groq models"}
            </button>
          </div>
          {groqTestResults && (
            <div className="admin-feedback-box" role="status" style={{ marginTop: "12px" }}>
              <p style={{ margin: "0 0 6px 0" }}>
                <strong>Triage ({groqTestResults.triage.model}):</strong>{" "}
                {groqTestResults.triage.status === "ok" ? "OK" : groqTestResults.triage.error}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Outreach ({groqTestResults.outreach.model}):</strong>{" "}
                {groqTestResults.outreach.status === "ok" ? "OK" : groqTestResults.outreach.error}
              </p>
            </div>
          )}
        </div>

        {/* Gmail IMAP */}
        <div className="admin-connection-card">
          <div className="admin-connection-header">
            <h3 className="admin-connection-title">Gmail Alert Ingestion</h3>
            <span className="admin-connection-badge ready">Ready</span>
          </div>
          <p className="admin-connection-desc">
            Read-only IMAP scanner for job alert emails from LinkedIn, Indeed, Glassdoor, Instahyre, and Wellfound.
          </p>
          <div className="admin-connection-hint">
            Requires GMAIL_IMAP_USER & GMAIL_IMAP_APP_PASSWORD (Google App Password).
          </div>
        </div>

        {/* Telegram */}
        <div className="admin-connection-card">
          <div className="admin-connection-header">
            <h3 className="admin-connection-title">Telegram Bot Webhook</h3>
            <span className="admin-connection-badge ready">Ready</span>
          </div>
          <p className="admin-connection-desc">
            Forward job links or messages to your personal Telegram bot with webhook verification.
          </p>
          <div className="admin-connection-hint">
            Register via <code>node scripts/telegram-webhook.mjs set &lt;url&gt;</code>. Send <code>/whoami</code> to get chat ID.
          </div>
        </div>

        {/* WhatsApp */}
        <div className="admin-connection-card">
          <div className="admin-connection-header">
            <h3 className="admin-connection-title">WhatsApp Import</h3>
            <span className="admin-connection-badge ready">Active</span>
          </div>
          <p className="admin-connection-desc">
            Upload chat export archives (.txt or .zip). Automatically strips PII and phone numbers.
          </p>
          <div className="admin-connection-hint">
            Use the &quot;Add jobs&quot; panel on the Jobs tab to import anytime.
          </div>
        </div>

        {/* Custom Boards Manager */}
        <div className="admin-custom-boards-card">
          <div className="admin-connection-header">
            <h3 className="admin-connection-title">Custom Company Boards</h3>
            <span className="admin-connection-badge">
              {customBoards.length} custom board{customBoards.length === 1 ? "" : "s"}
            </span>
          </div>
          <p className="admin-connection-desc">
            Monitor Greenhouse, Lever, and Ashby job boards of specific target companies alongside verified boards.
          </p>

          <div className="admin-board-form">
            <label htmlFor="board-kind-select" className="sr-only">Platform</label>
            <select
              id="board-kind-select"
              className="admin-select"
              value={newBoardKind}
              onChange={(e) => setNewBoardKind(e.target.value as "greenhouse" | "lever" | "ashby")}
            >
              <option value="greenhouse">Greenhouse</option>
              <option value="lever">Lever</option>
              <option value="ashby">Ashby</option>
            </select>

            <label htmlFor="board-slug-input" className="sr-only">Board Slug</label>
            <input
              id="board-slug-input"
              type="text"
              className="admin-input"
              placeholder="board slug (e.g. figma)"
              value={newBoardSlug}
              onChange={(e) => setNewBoardSlug(e.target.value)}
            />

            <label htmlFor="board-label-input" className="sr-only">Label</label>
            <input
              id="board-label-input"
              type="text"
              className="admin-input"
              placeholder="label (e.g. Figma)"
              value={newBoardLabel}
              onChange={(e) => setNewBoardLabel(e.target.value)}
            />

            <button
              type="button"
              className="btn primary btn-sm"
              onClick={handleAddBoard}
              disabled={isAddingBoard || !newBoardSlug.trim()}
            >
              {isAddingBoard ? "Verifying..." : "Add board"}
            </button>
          </div>

          {boardFeedback && (
            <div className="admin-feedback-box" role="status">
              <p style={{ margin: 0 }}>{boardFeedback}</p>
            </div>
          )}

          {customBoards.length > 0 ? (
            <div className="admin-board-list" aria-label="Active custom boards">
              {customBoards.map((b) => (
                <div key={b.id} className="admin-board-item">
                  <div className="admin-board-info">
                    <span className="admin-board-kind">{b.kind}</span>
                    <span className="admin-board-slug">{b.slug}</span>
                    {b.label && <span className="admin-board-label">({b.label})</span>}
                  </div>
                  <button
                    type="button"
                    className="btn ghost btn-sm btn-danger"
                    onClick={() => handleDeleteBoard(b.id)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="admin-connection-hint" style={{ margin: 0 }}>No custom boards added yet.</p>
          )}
        </div>

        {/* Telegram Channels Manager */}
        <div className="admin-custom-boards-card" data-testid="channels-card">
          <div className="admin-connection-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 className="admin-connection-title" style={{ margin: "0 0 4px 0" }}>Telegram Public Channels</h3>
              <span className="admin-connection-badge">
                {channels.length} channel{channels.length === 1 ? "" : "s"}
              </span>
            </div>
            <button
              type="button"
              className="btn primary btn-sm"
              onClick={handleImportChannels}
              disabled={isImportingChannels}
            >
              {isImportingChannels ? "Importing..." : "Import channels now"}
            </button>
          </div>
          <p className="admin-connection-desc">
            Ingest early-career opportunities and hackathons directly from public Telegram channels.
          </p>

          <div className="admin-board-form">
            <label htmlFor="channel-kind-select" className="sr-only">Kind</label>
            <select
              id="channel-kind-select"
              className="admin-select"
              value={newChannelKind}
              onChange={(e) => setNewChannelKind(e.target.value as "jobs" | "hackathons")}
            >
              <option value="jobs">Jobs</option>
              <option value="hackathons">Hackathons</option>
            </select>

            <label htmlFor="channel-username-input" className="sr-only">Channel Username or Link</label>
            <input
              id="channel-username-input"
              type="text"
              className="admin-input"
              placeholder="@username or t.me/s/..."
              value={newChannelUsername}
              onChange={(e) => setNewChannelUsername(e.target.value)}
            />

            <label htmlFor="channel-title-input" className="sr-only">Title</label>
            <input
              id="channel-title-input"
              type="text"
              className="admin-input"
              placeholder="title (optional)"
              value={newChannelTitle}
              onChange={(e) => setNewChannelTitle(e.target.value)}
            />

            <button
              type="button"
              className="btn primary btn-sm"
              onClick={handleAddChannel}
              disabled={isAddingChannel || !newChannelUsername.trim()}
            >
              {isAddingChannel ? "Adding..." : "Add channel"}
            </button>
          </div>

          {channelFeedback && (
            <div className="admin-feedback-box" role="status">
              <p style={{ margin: 0 }}>{channelFeedback}</p>
            </div>
          )}

          {channels.length > 0 ? (
            <div className="admin-board-list" aria-label="Monitored Telegram channels">
              {channels.map((ch) => (
                <div key={ch.id} className="admin-board-item" data-channel-username={ch.username}>
                  <div className="admin-board-info" style={{ flexWrap: "wrap", gap: "8px" }}>
                    <span className="admin-board-kind">{ch.kind}</span>
                    <strong className="admin-board-slug">@{ch.username}</strong>
                    {ch.title && <span className="admin-board-label">({ch.title})</span>}
                    <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                      seen {ch.seen_total} • kept {ch.kept_total} • flagged {ch.flagged_total}
                    </span>
                    {ch.last_error && (
                      <span style={{ fontSize: "0.75rem", color: "var(--danger, #d9534f)" }} title={ch.last_error}>
                        [error: {ch.last_error.slice(0, 30)}]
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${ch.enabled ? "secondary" : "ghost"}`}
                      onClick={() => handleToggleChannel(ch.id, ch.enabled)}
                      title={ch.enabled ? "Disable channel" : "Enable channel"}
                    >
                      {ch.enabled ? "Enabled" : "Disabled"}
                    </button>
                    <button
                      type="button"
                      className="btn ghost btn-sm btn-danger"
                      onClick={() => handleDeleteChannel(ch.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="admin-connection-hint" style={{ margin: 0 }}>No channels configured.</p>
          )}
        </div>

        {/* Web Search Discovery */}
        <div className="admin-custom-boards-card" data-testid="search-discovery-card">
          <div className="admin-connection-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 className="admin-connection-title" style={{ margin: "0 0 4px 0" }}>Web Search Discovery</h3>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <span className={`admin-connection-badge ${searchUsageToday?.providerName && searchUsageToday.providerName !== "none" ? "ready" : "pending"}`}>
                  Provider: {searchUsageToday?.providerName ? searchUsageToday.providerName.toUpperCase() : "CHECKING"}
                </span>
                <span className="admin-connection-badge ready">
                  {searchUsageToday ? `${searchUsageToday.countToday}/${searchUsageToday.dailyQuota} queries today` : "Active"}
                </span>
                {searchUsageToday?.creditsLeft !== null && searchUsageToday?.creditsLeft !== undefined && (
                  <span className="admin-connection-badge ready">
                    {searchUsageToday.creditsLeft} {searchUsageToday.allowanceType === "monthly" ? "monthly credits left" : "lifetime credits left"}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn primary btn-sm"
              onClick={handleRunWebSearch}
              disabled={isSearchingWeb}
            >
              {isSearchingWeb ? "Searching..." : "Search the web now"}
            </button>
          </div>
          <p className="admin-connection-desc">
            Rotates targeted search queries across LinkedIn and external job boards. Ingests leads without scraping restricted sites.
          </p>
          {searchFeedback && (
            <div className="admin-feedback-box" role="status">
              <p style={{ margin: 0 }}>{searchFeedback}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
