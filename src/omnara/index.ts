/**
 * Omnara service layer for Step Bot shells.
 *
 * This folder has no React. A later phone or desktop shell can reuse these
 * functions with the same personal token. Browser storage lives in
 * browser-store.ts and is optional.
 */
export { omnaraBaseUrl, hostedOmnaraApi } from './base-url'
export { createStepBotClient, type StepBotClient } from './client'
export { StepBotError, toStepBotError, type StepBotErrorCode } from './errors'
export { connectAccount, listProjectsForOrg, type AccountSession, type NamedId } from './session'
export {
  archiveConversation,
  getAgentSummary,
  LaunchDeliveryError,
  launchConversation,
  listConversations,
  listSubagents,
  sendMessage,
  stopAgent,
  type AgentScope,
  type AgentSummary,
} from './agents'
export { COMPANION_KEY, STEP_BOT_MODEL, conversationName, stepBotConfig } from './config'
export { SPAWN_PREFIX, buildSpawnMessage, parseSpawnMessage, type SpawnRequest } from './spawn'
export { loadEventsAfter, loadHistory, followAgent } from './events'
export { listOpenInteractions, resolveInteraction, type PendingInteraction } from './interactions'
export {
  applyTimelineFrame,
  emptyTimeline,
  lastSequence,
  reduceTimeline,
  type TimelineDraft,
  type TimelineItem,
  type TimelineState,
} from './timeline'
