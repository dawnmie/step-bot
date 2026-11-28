import { openAgentEventStream, sdk, type AgentEventStreamConnectionState } from '@omnara/sdk'

import type { AgentScope } from './agents'
import type { StepBotClient } from './client'
import { applyTimelineFrame, emptyTimeline, lastSequence, type TimelineState } from './timeline'

export async function loadHistory(
  client: StepBotClient,
  scope: AgentScope,
  agentId: string,
): Promise<TimelineState> {
  let state = emptyTimeline()
  let after = 0
  for (let page = 0; page < 30; page += 1) {
    const response = await sdk.listEvents({
      client,
      path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
      query: { after_sequence: after, limit: 100 },
    })
    for (const event of response.data.data) {
      state = applyTimelineFrame(state, event as unknown as Record<string, unknown>)
    }
    if (!response.data.has_more) break
    const next = response.data.next_after_sequence
    if (next <= after) break
    after = next
  }
  return state
}

export async function loadEventsAfter(
  client: StepBotClient,
  scope: AgentScope,
  agentId: string,
  afterSequence: number,
): Promise<Record<string, unknown>[]> {
  const frames: Record<string, unknown>[] = []
  let after = afterSequence
  for (let page = 0; page < 5; page += 1) {
    const response = await sdk.listEvents({
      client,
      path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
      query: { after_sequence: after, limit: 100 },
    })
    frames.push(...(response.data.data as unknown as Record<string, unknown>[]))
    if (!response.data.has_more) break
    const next = response.data.next_after_sequence
    if (next <= after) break
    after = next
  }
  return frames
}

export interface FollowHandlers {
  onFrame: (frame: Record<string, unknown>) => void
  onConnection: (state: AgentEventStreamConnectionState) => void
}

export async function followAgent(
  client: StepBotClient,
  scope: AgentScope,
  agentId: string,
  afterSequence: number,
  signal: AbortSignal,
  handlers: FollowHandlers,
): Promise<void> {
  for await (const frame of openAgentEventStream({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
    query: { stream_deltas: true, after_sequence: afterSequence },
    signal,
    onConnectionStateChange: handlers.onConnection,
  })) {
    handlers.onFrame(frame as unknown as Record<string, unknown>)
  }
}

export { lastSequence }
