import { sdk, type Agent, type AgentActivityState } from '@omnara/sdk'

import type { StepBotClient } from './client'
import { conversationName, stepBotConfig } from './config'

export interface AgentScope {
  orgId: string
  projectId: string
}

export interface AgentSummary {
  id: string
  name: string
  parentId: string | null
  subagentKey: string | null
  archived: boolean
  activity: AgentActivityState
  updatedAt: string
  openQuestions: number
  openPermissions: number
}

function mapAgent(agent: Agent): AgentSummary {
  const activity = agent.activity?.state ?? (agent.state === 'archived' ? 'archived' : 'idle')
  return {
    id: agent.id,
    name: agent.name.trim() || '未命名对话',
    parentId: agent.parent_agent_id ?? null,
    subagentKey: agent.subagent_key ?? null,
    archived: agent.state === 'archived' || activity === 'archived',
    activity,
    updatedAt: agent.updated_at,
    openQuestions: agent.activity?.open_interactions.question_count ?? 0,
    openPermissions: agent.activity?.open_interactions.permission_request_count ?? 0,
  }
}

async function listPage(
  client: StepBotClient,
  scope: AgentScope,
  query: {
    parent_agent_id?: string
    include_archived?: boolean
    include_subagents?: boolean
    cursor?: string
    limit?: number
  },
): Promise<AgentSummary[]> {
  const found: AgentSummary[] = []
  let cursor = query.cursor
  for (let page = 0; page < 8; page += 1) {
    const response = await sdk.listAgents({
      client,
      path: { orgID: scope.orgId, projectID: scope.projectId },
      query: {
        ...query,
        cursor,
        limit: query.limit ?? 50,
        sort: '-updated_at',
      },
    })
    found.push(...response.data.data.map(mapAgent))
    const next = response.data.next_cursor
    if (!next) break
    cursor = next
  }
  return found
}

export async function listConversations(client: StepBotClient, scope: AgentScope): Promise<AgentSummary[]> {
  return listPage(client, scope, { include_archived: true, include_subagents: false })
}

export async function listSubagents(
  client: StepBotClient,
  scope: AgentScope,
  parentId: string,
): Promise<AgentSummary[]> {
  return listPage(client, scope, { parent_agent_id: parentId, include_archived: false, limit: 50 })
}

export async function getAgentSummary(
  client: StepBotClient,
  scope: AgentScope,
  agentId: string,
): Promise<AgentSummary> {
  const response = await sdk.getAgent({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
  })
  return mapAgent(response.data.agent)
}

export async function launchConversation(
  client: StepBotClient,
  scope: AgentScope,
  message: string,
  name?: string,
): Promise<AgentSummary> {
  const response = await sdk.createAgent({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId },
    body: {
      config_source: { source: stepBotConfig(), source_format: 'json' },
      name: name?.trim() || conversationName(message),
      message,
    },
  })
  return mapAgent(response.data.agent)
}

export async function sendMessage(
  client: StepBotClient,
  scope: AgentScope,
  agentId: string,
  text: string,
): Promise<void> {
  await sdk.createAgentInput({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
    body: {
      content_blocks: [{ type: 'text', text }],
    },
  })
}

export async function stopAgent(client: StepBotClient, scope: AgentScope, agentId: string): Promise<void> {
  await sdk.cancelAgent({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
  })
}

export async function archiveConversation(
  client: StepBotClient,
  scope: AgentScope,
  agentId: string,
): Promise<AgentSummary> {
  const response = await sdk.archiveAgent({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
  })
  return mapAgent(response.data.agent)
}
