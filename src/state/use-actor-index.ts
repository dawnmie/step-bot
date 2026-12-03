import { useEffect, useState } from 'react'

import { findSelfActorId, readKnownActor, type ActorIndex, type KnownActor } from '@/omnara/actors'
import type { AgentScope } from '@/omnara/agents'
import type { StepBotClient } from '@/omnara/client'

const emptyIndex: ActorIndex = { byId: {} }

export function useActorIndex(
  client: StepBotClient | null,
  scope: AgentScope | null,
  userId: string | null,
  actorIds: readonly string[],
  knownSelfId?: string,
): ActorIndex {
  const orgId = scope?.orgId ?? ''
  const projectId = scope?.projectId ?? ''
  const scopeKey = `${orgId}:${projectId}:${userId ?? ''}:${knownSelfId ?? ''}`
  const [bucket, setBucket] = useState<{ key: string; selfId?: string; byId: Record<string, KnownActor> }>({
    key: scopeKey,
    selfId: knownSelfId,
    byId: {},
  })
  if (bucket.key !== scopeKey) {
    setBucket({ key: scopeKey, selfId: knownSelfId, byId: {} })
  }
  const selfId = bucket.key === scopeKey ? bucket.selfId : knownSelfId
  const byId = bucket.key === scopeKey ? bucket.byId : {}
  const resolvedSelfId = selfId ?? knownSelfId
  const missing = actorIds.filter((id) => id && id !== resolvedSelfId && !byId[id]).join('|')

  useEffect(() => {
    if (!client || !orgId || !projectId || !userId) return
    let cancelled = false
    void findSelfActorId(client, { orgId, projectId }, userId)
      .then((id) => {
        if (!cancelled && id) {
          setBucket((prev) => (prev.key === scopeKey ? { ...prev, selfId: id } : prev))
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [client, orgId, projectId, scopeKey, userId])

  useEffect(() => {
    if (!client || !orgId || !projectId || !missing) return
    let cancelled = false
    const ids = missing.split('|')
    void Promise.all(
      ids.map(async (id) => {
        try {
          return [id, await readKnownActor(client, { orgId, projectId }, id)] as const
        } catch {
          return [id, { id, provider: 'external', providerUserId: '', displayName: '' } satisfies KnownActor] as const
        }
      }),
    ).then((rows) => {
      if (cancelled) return
      setBucket((prev) => {
        if (prev.key !== scopeKey) return prev
        const next = { ...prev.byId }
        let nextSelf = prev.selfId
        for (const [id, known] of rows) {
          next[id] = known
          if (userId && known.provider === 'omnara' && known.providerUserId === userId) nextSelf = known.id
        }
        return { key: prev.key, selfId: nextSelf, byId: next }
      })
    })
    return () => {
      cancelled = true
    }
  }, [client, missing, orgId, projectId, scopeKey, userId])

  if (!client || !orgId) return knownSelfId ? { selfId: knownSelfId, byId: {} } : emptyIndex
  return { selfId: resolvedSelfId, byId }
}
