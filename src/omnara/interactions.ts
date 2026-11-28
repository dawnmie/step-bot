import { sdk, type AgentInteraction, type InteractionAnswer } from '@omnara/sdk'

import type { StepBotClient } from './client'
import type { AgentScope } from './agents'

export interface InteractionOption {
  label: string
  allowsText: boolean
}

export interface InteractionQuestion {
  prompt: string
  multiple: boolean
  options: InteractionOption[]
}

export interface PendingInteraction {
  id: string
  agentId: string
  agentName: string
  kind: 'permission' | 'question'
  toolName: string | null
  title: string
  context: { label: string; value: string }[]
  questions: InteractionQuestion[]
}

function mapInteraction(interaction: AgentInteraction): PendingInteraction {
  return {
    id: interaction.id,
    agentId: interaction.agent_id,
    agentName: interaction.agent_name?.trim() || '助手',
    kind: interaction.interaction_kind,
    toolName: interaction.tool_name ?? null,
    title: interaction.request.title,
    context: (interaction.request.context ?? []).map((item) => ({
      label: item.label,
      value: item.value,
    })),
    questions: interaction.request.questions.map((question) => ({
      prompt: question.prompt,
      multiple: question.multiple === true,
      options: question.options.map((option) => ({
        label: option.label,
        allowsText: option.allows_text === true,
      })),
    })),
  }
}

export async function listOpenInteractions(
  client: StepBotClient,
  scope: AgentScope,
  agentId: string,
  includeSubagents: boolean,
): Promise<PendingInteraction[]> {
  const found: PendingInteraction[] = []
  let cursor: string | undefined
  for (let page = 0; page < 5; page += 1) {
    const response = await sdk.listAgentInteractions({
      client,
      path: { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId },
      query: {
        state: 'open',
        include_subagents: includeSubagents,
        limit: 50,
        cursor,
      },
    })
    found.push(...response.data.data.filter((item) => item.state === 'open').map(mapInteraction))
    const next = response.data.next_cursor
    if (!next) break
    cursor = next
  }
  return found
}

export async function resolveInteraction(
  client: StepBotClient,
  scope: AgentScope,
  interaction: PendingInteraction,
  answers: InteractionAnswer[],
): Promise<void> {
  await sdk.resolveAgentInteraction({
    client,
    path: {
      orgID: scope.orgId,
      projectID: scope.projectId,
      agentID: interaction.agentId,
      interactionID: interaction.id,
    },
    body: { answers },
  })
}
