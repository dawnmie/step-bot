import { useEffect, useState } from 'react'

import type { ActorIndex } from '@/omnara/actors'
import { isProcessNotificationActor } from '@/omnara/actors'
import { getAgentSummary, type AgentScope } from '@/omnara/agents'
import type { StepBotClient } from '@/omnara/client'
import { isPublicAgentId, type NoticeAgent, type NoticeAgents } from '@/omnara/notices'

function agentIds(actors: ActorIndex): string[] {
  const ids = new Set<string>()
  for (const actor of Object.values(actors.byId)) {
    if (actor.provider !== 'omnara' || isProcessNotificationActor(actor)) continue
    if (actors.selfId && actor.id === actors.selfId) continue
    if (!isPublicAgentId(actor.providerUserId)) continue
    ids.add(actor.providerUserId)
  }
  return [...ids].sort()
}

export function useNoticeAgents(
  client: StepBotClient | null,
  scope: AgentScope | null,
  actors: ActorIndex,
): NoticeAgents {
  const orgId = scope?.orgId ?? ''
  const projectId = scope?.projectId ?? ''
  const scopeKey = `${orgId}:${projectId}`
  const ids = agentIds(actors)
  const idKey = ids.join('|')
  const [bucket, setBucket] = useState<{ key: string; agents: NoticeAgents }>({ key: scopeKey, agents: {} })
  if (bucket.key !== scopeKey) setBucket({ key: scopeKey, agents: {} })
  const found = bucket.key === scopeKey ? bucket.agents : {}

  useEffect(() => {
    if (!client || !orgId || !projectId || !idKey) return
    let cancelled = false
    const active = { orgId, projectId }
    const requested = idKey.split('|')
    void Promise.all(
      requested.map(async (id) => {
        try {
          const summary = await getAgentSummary(client, active, id)
          const agent: NoticeAgent = {
            id: summary.id,
            name: summary.name,
            subagentKey: summary.subagentKey,
          }
          return [id, agent] as const
        } catch {
          return [id, 'failed'] as const
        }
      }),
    ).then((rows) => {
      if (cancelled) return
      setBucket((prev) => {
        if (prev.key !== scopeKey) return prev
        const next = { ...prev.agents }
        let changed = false
        for (const [id, value] of rows) {
          if (next[id]) continue
          next[id] = value
          changed = true
        }
        return changed ? { key: prev.key, agents: next } : prev
      })
    })
    return () => {
      cancelled = true
    }
  }, [client, idKey, orgId, projectId, scopeKey])

  if (!client || !orgId) return {}
  return found
}
