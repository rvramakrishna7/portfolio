"use client";

import { useAdminData } from "./useAdminData";
import { TABS } from "./types";
import { hasOpenPossibleReply } from "./lib/helpers";
import { AdminHeader } from "./components/AdminHeader";
import { StatCards } from "./components/StatCards";
import { JobsTab } from "./components/JobsTab";
import { PipelineTab } from "./components/PipelineTab";
import { MessagesTab } from "./components/MessagesTab";
import { VisitsTab } from "./components/VisitsTab";
import { SettingsTab } from "./components/SettingsTab";
import AnswerStudio from "./AnswerStudio";
import HackathonsPanel from "./HackathonsPanel";

export function AdminDashboard() {
  const {
    activeTab,
    setActiveTab,
    isLoggingOut,
    handleLogout,
    jobsHook,
    draftsHook,
    pipelineHook,
    settingsHook,
    visitsHook,
  } = useAdminData();

  const currentTab = TABS.find((t) => t.key === activeTab) || TABS[0];

  return (
    <div className="admin-dashboard-container">
      <AdminHeader handleLogout={handleLogout} isLoggingOut={isLoggingOut} />

      <main id="main" className="admin-content">
        <StatCards stats={jobsHook.stats} />

        <section className="admin-tabs-section" aria-label="Job Desk views">
          <div className="admin-tabs-nav" role="tablist" aria-label="Dashboard sections">
            {TABS.map((tab) => {
              const unreadRepliesCount =
                tab.key === "pipeline"
                  ? pipelineHook.pipelineJobs.filter((p) => hasOpenPossibleReply(p)).length
                  : 0;

              return (
                <button
                  key={tab.key}
                  type="button"
                  className={`admin-tab-btn${activeTab === tab.key ? " active" : ""}`}
                  onClick={() => setActiveTab(tab.key)}
                  aria-selected={activeTab === tab.key}
                  role="tab"
                >
                  {tab.label}
                  {unreadRepliesCount > 0 && (
                    <span className="badge-unread-count" aria-label={`${unreadRepliesCount} unread replies`}>
                      {unreadRepliesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="admin-panel" role="tabpanel" aria-label={currentTab.label}>
            <div className="admin-panel-header">
              <div>
                <h2>{currentTab.label}</h2>
                <p className="admin-panel-desc">{currentTab.description}</p>
              </div>
              {activeTab === "jobs" && (
                <div className="admin-panel-actions">
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={() => jobsHook.setShowAddJobs(!jobsHook.showAddJobs)}
                    aria-expanded={jobsHook.showAddJobs}
                  >
                    {jobsHook.showAddJobs ? "Close Add Jobs" : "+ Add jobs"}
                  </button>
                  <button
                    type="button"
                    className="btn primary btn-sm"
                    onClick={jobsHook.handleRunSearch}
                    disabled={jobsHook.isSearching}
                  >
                    {jobsHook.isSearching ? "Searching..." : "Run search now"}
                  </button>
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={jobsHook.handleRecheckExperience}
                    disabled={jobsHook.isRechecking}
                    title="Read open jobs with AI and hide those needing experience"
                  >
                    {jobsHook.isRechecking ? "Checking..." : "Re-check experience with AI"}
                  </button>
                </div>
              )}
            </div>

            {activeTab === "jobs" && (
              <JobsTab
                showAddJobs={jobsHook.showAddJobs}
                pasteText={jobsHook.pasteText}
                setPasteText={jobsHook.setPasteText}
                handlePasteSubmit={jobsHook.handlePasteSubmit}
                isSubmittingPaste={jobsHook.isSubmittingPaste}
                pasteUrl={jobsHook.pasteUrl}
                setPasteUrl={jobsHook.setPasteUrl}
                handleUrlSubmit={jobsHook.handleUrlSubmit}
                isSubmittingUrl={jobsHook.isSubmittingUrl}
                fileInputRef={jobsHook.fileInputRef}
                waFile={jobsHook.waFile}
                setWaFile={jobsHook.setWaFile}
                handleWhatsAppUpload={jobsHook.handleWhatsAppUpload}
                isUploadingWa={jobsHook.isUploadingWa}
                inboundFeedback={jobsHook.inboundFeedback}
                searchProgress={jobsHook.searchProgress}
                lastRunTime={jobsHook.lastRunTime}
                lastRunStats={jobsHook.lastRunStats}
                lastSourceCounts={jobsHook.lastSourceCounts}
                viewFilter={jobsHook.viewFilter}
                setViewFilter={jobsHook.setViewFilter}
                reasonFilter={jobsHook.reasonFilter}
                setReasonFilter={jobsHook.setReasonFilter}
                viewCounts={jobsHook.viewCounts}
                maxAgeDays={jobsHook.maxAgeDays}
                setMaxAgeDays={jobsHook.setMaxAgeDays}
                availableSources={jobsHook.availableSources}
                sourceFilter={jobsHook.sourceFilter}
                setSourceFilter={jobsHook.setSourceFilter}
                searchQuery={jobsHook.searchQuery}
                setSearchQuery={jobsHook.setSearchQuery}
                fetchError={jobsHook.fetchError}
                outreachError={draftsHook.outreachError}
                isLoading={jobsHook.isLoading}
                jobs={jobsHook.jobs}
                currentTab={currentTab}
                handleUpdateStatus={jobsHook.handleUpdateStatus}
                handleDraftOutreach={draftsHook.handleDraftOutreach}
                draftingJobId={draftsHook.draftingJobId}
                handleUseContact={jobsHook.handleUseContact}
                handleSaveDescription={jobsHook.handleSaveDescription}
                descriptionBusy={jobsHook.descriptionBusy}
                pastedDescriptions={jobsHook.pastedDescriptions}
                setPastedDescriptions={jobsHook.setPastedDescriptions}
                answeringJobId={draftsHook.answeringJobId}
                setAnsweringJobId={draftsHook.setAnsweringJobId}
                questionText={draftsHook.questionText}
                setQuestionText={draftsHook.setQuestionText}
                pastedDescription={draftsHook.pastedDescription}
                setPastedDescription={draftsHook.setPastedDescription}
                showPastedDesc={draftsHook.showPastedDesc}
                setShowPastedDesc={draftsHook.setShowPastedDesc}
                maxWords={draftsHook.maxWords}
                setMaxWords={draftsHook.setMaxWords}
                handleGenerateAnswer={draftsHook.handleGenerateAnswer}
                isGeneratingAnswer={draftsHook.isGeneratingAnswer}
                answerError={draftsHook.answerError}
                setAnswerError={draftsHook.setAnswerError}
              />
            )}

            {activeTab === "pipeline" && (
              <PipelineTab
                pipelineJobs={pipelineHook.pipelineJobs}
                isLoadingPipeline={pipelineHook.isLoadingPipeline}
                pipelineError={pipelineHook.pipelineError}
                isCheckingReplies={pipelineHook.isCheckingReplies}
                replyCheckToast={pipelineHook.replyCheckToast}
                handleCheckRepliesNow={pipelineHook.handleCheckRepliesNow}
                handlePipelineStatus={pipelineHook.handlePipelineStatus}
                handleDismissPossibleReply={pipelineHook.handleDismissPossibleReply}
              />
            )}

            {activeTab === "messages" && (
              <MessagesTab
                emailMode={draftsHook.emailMode}
                setEmailMode={draftsHook.setEmailMode}
                trackVisits={draftsHook.trackVisits}
                setTrackVisits={draftsHook.setTrackVisits}
                draftFilter={draftsHook.draftFilter}
                setDraftFilter={draftsHook.setDraftFilter}
                draftCounts={draftsHook.draftCounts}
                answersToday={draftsHook.answersToday}
                confirmSendAll={draftsHook.confirmSendAll}
                setConfirmSendAll={draftsHook.setConfirmSendAll}
                handleSendAll={draftsHook.handleSendAll}
                isSendingAll={draftsHook.isSendingAll}
                focusedJobId={draftsHook.focusedJobId}
                setFocusedJobId={draftsHook.setFocusedJobId}
                sendToast={draftsHook.sendToast}
                outreachError={draftsHook.outreachError}
                isLoadingDrafts={draftsHook.isLoadingDrafts}
                drafts={draftsHook.drafts}
                handleDraftOutreach={draftsHook.handleDraftOutreach}
                draftingJobId={draftsHook.draftingJobId}
                editingDrafts={draftsHook.editingDrafts}
                setEditingDrafts={draftsHook.setEditingDrafts}
                draftVisitsByJob={draftsHook.draftVisitsByJob}
                handleCopyDraft={draftsHook.handleCopyDraft}
                handleCopyFormatted={draftsHook.handleCopyFormatted}
                handleMarkSent={draftsHook.handleMarkSent}
                handleSendDraft={draftsHook.handleSendDraft}
                confirmSendId={draftsHook.confirmSendId}
                setConfirmSendId={draftsHook.setConfirmSendId}
                sendingDraftId={draftsHook.sendingDraftId}
                handleUpdateDraft={draftsHook.handleUpdateDraft}
                savingDraftId={draftsHook.savingDraftId}
                handleRegenerateAnswer={draftsHook.handleRegenerateAnswer}
                isGeneratingAnswer={draftsHook.isGeneratingAnswer}
              />
            )}

            {activeTab === "answers" && <AnswerStudio />}
            {activeTab === "hackathons" && <HackathonsPanel />}

            {activeTab === "visits" && (
              <VisitsTab
                isLoadingVisits={visitsHook.isLoadingVisits}
                visitsList={visitsHook.visitsList}
              />
            )}

            {activeTab === "settings" && (
              <SettingsTab
                isTestingGroq={settingsHook.isTestingGroq}
                groqTestResults={settingsHook.groqTestResults}
                handleTestGroqModels={settingsHook.handleTestGroqModels}
                customBoards={settingsHook.customBoards}
                newBoardKind={settingsHook.newBoardKind}
                setNewBoardKind={settingsHook.setNewBoardKind}
                newBoardSlug={settingsHook.newBoardSlug}
                setNewBoardSlug={settingsHook.setNewBoardSlug}
                newBoardLabel={settingsHook.newBoardLabel}
                setNewBoardLabel={settingsHook.setNewBoardLabel}
                isAddingBoard={settingsHook.isAddingBoard}
                boardFeedback={settingsHook.boardFeedback}
                handleAddBoard={settingsHook.handleAddBoard}
                handleDeleteBoard={settingsHook.handleDeleteBoard}
                channels={settingsHook.channels}
                newChannelKind={settingsHook.newChannelKind}
                setNewChannelKind={settingsHook.setNewChannelKind}
                newChannelUsername={settingsHook.newChannelUsername}
                setNewChannelUsername={settingsHook.setNewChannelUsername}
                newChannelTitle={settingsHook.newChannelTitle}
                setNewChannelTitle={settingsHook.setNewChannelTitle}
                isAddingChannel={settingsHook.isAddingChannel}
                isImportingChannels={settingsHook.isImportingChannels}
                channelFeedback={settingsHook.channelFeedback}
                handleImportChannels={settingsHook.handleImportChannels}
                handleAddChannel={settingsHook.handleAddChannel}
                handleToggleChannel={settingsHook.handleToggleChannel}
                handleDeleteChannel={settingsHook.handleDeleteChannel}
                searchUsageToday={settingsHook.searchUsageToday}
                isSearchingWeb={settingsHook.isSearchingWeb}
                searchFeedback={settingsHook.searchFeedback}
                handleRunWebSearch={settingsHook.handleRunWebSearch}
              />
            )}

            {activeTab !== "jobs" && activeTab !== "settings" && activeTab !== "messages" && activeTab !== "pipeline" && activeTab !== "visits" && activeTab !== "answers" && activeTab !== "hackathons" && (
              <div className="admin-empty-card">
                <h3>{currentTab.emptyHeading}</h3>
                <p>{currentTab.emptyText}</p>
              </div>
            )}

            {draftsHook.copyToast && (
              <div className="admin-toast" role="status">
                {draftsHook.copyToast}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
export default AdminDashboard;
