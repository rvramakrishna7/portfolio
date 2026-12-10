"use client";

import { useAdminData } from "./useAdminData";
import { hasOpenPossibleReply } from "./lib/helpers";
import { AdminHeader, MobileNav } from "./components/AdminHeader";
import { StatCards } from "./components/StatCards";
import { TodayView } from "./components/TodayView";
import { JobsView } from "./components/JobsView";
import { OutreachView } from "./components/OutreachView";
import { VisitsTab } from "./components/VisitsTab";
import { SettingsTab } from "./components/SettingsTab";
import { MessagesTab } from "./components/MessagesTab";
import { PipelineTab } from "./components/PipelineTab";
import { StartupsView } from "./components/StartupsView";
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

  const unreadRepliesCount = pipelineHook.pipelineJobs.filter((p) => hasOpenPossibleReply(p)).length;

  return (
    <div className="admin-dashboard-container">
      <AdminHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        handleLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        unreadCount={unreadRepliesCount}
      />

      {/* Accessible stat cards for screen readers and metrics assertions */}
      <div className="sr-only">
        <StatCards stats={jobsHook.stats} />
      </div>

      <main id="main" className="admin-content admin-calm-content">
        {/* Today View */}
        {activeTab === "today" && (
          <TodayView
            jobs={jobsHook.jobs}
            pipelineJobs={pipelineHook.pipelineJobs}
            lastRunTime={jobsHook.lastRunTime}
            lastSourceCounts={jobsHook.lastSourceCounts}
            onNavigate={(tab, filter) => {
              setActiveTab(tab);
              if (filter) jobsHook.setViewFilter(filter);
            }}
          />
        )}

        {/* Jobs View */}
        {activeTab === "jobs" && (
          <JobsView
            showAddJobs={jobsHook.showAddJobs}
            setShowAddJobs={jobsHook.setShowAddJobs}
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
            isLoading={jobsHook.isLoading}
            jobs={jobsHook.jobs}
            handleRunSearch={jobsHook.handleRunSearch}
            isSearching={jobsHook.isSearching}
            handleRecheckExperience={jobsHook.handleRecheckExperience}
            isRechecking={jobsHook.isRechecking}
            handleUpdateStatus={jobsHook.handleUpdateStatus}
            handleDraftOutreach={draftsHook.handleDraftOutreach}
            draftingJobId={draftsHook.draftingJobId}
            handleUseContact={jobsHook.handleUseContact}
            handleSaveDescription={jobsHook.handleSaveDescription}
            descriptionBusy={jobsHook.descriptionBusy}
            pastedDescriptions={jobsHook.pastedDescriptions}
            setPastedDescriptions={jobsHook.setPastedDescriptions}
            onOpenAnswers={() => setActiveTab("answers")}
            setActiveTab={setActiveTab}
          />
        )}

        {/* Startups Outreach View */}
        {activeTab === "startups" && <StartupsView />}

        {/* Outreach Calm View */}
        {activeTab === "outreach" && (
          <OutreachView
            pipelineJobs={pipelineHook.pipelineJobs}
            drafts={draftsHook.drafts}
            isLoadingPipeline={pipelineHook.isLoadingPipeline}
            pipelineError={pipelineHook.pipelineError}
            isCheckingReplies={pipelineHook.isCheckingReplies}
            replyCheckToast={pipelineHook.replyCheckToast}
            handleCheckRepliesNow={pipelineHook.handleCheckRepliesNow}
            handlePipelineStatus={pipelineHook.handlePipelineStatus}
            handleDismissPossibleReply={pipelineHook.handleDismissPossibleReply}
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
            sendToast={draftsHook.sendToast}
            outreachError={draftsHook.outreachError}
            isLoadingDrafts={draftsHook.isLoadingDrafts}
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
            handleUseContact={jobsHook.handleUseContact}
            isLoadingVisits={visitsHook.isLoadingVisits}
            visitsList={visitsHook.visitsList}
          />
        )}

        {/* Legacy Pipeline View */}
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

        {/* Legacy Messages View */}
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
            focusedJobId={null}
            setFocusedJobId={() => {}}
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

        {/* Hackathons View */}
        {activeTab === "hackathons" && <HackathonsPanel />}

        {/* Answers View */}
        {activeTab === "answers" && <AnswerStudio />}

        {/* Visits View */}
        {activeTab === "visits" && (
          <VisitsTab
            isLoadingVisits={visitsHook.isLoadingVisits}
            visitsList={visitsHook.visitsList}
          />
        )}

        {/* Settings View */}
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

        {draftsHook.copyToast && (
          <div className="admin-toast" role="status">
            {draftsHook.copyToast}
          </div>
        )}
      </main>

      <MobileNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unreadCount={unreadRepliesCount}
      />
    </div>
  );
}
export default AdminDashboard;
