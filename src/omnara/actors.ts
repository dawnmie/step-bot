import { sdk, type Actor } from '@omnara/sdk'

import type { AgentScope } from './agents'
import type { StepBotClient } from './client'

/**
 * Omnara attributes background-process exit and watch messages to an actor
 * with this provider user id (`provider: "omnara"`). It is not the signed-in user.
 */
export const PROCESS_NOTIFICATION_ACTOR_USER_ID = 'process_notifications'

export interface KnownActor {
  id: string
  provider: Actor['provider']
  providerUserId: string
  displayName: string
}

export interface ActorIndex {
  selfId?: string
  byId: Record<string, KnownActor>
}

export type MessageSource = 'user' | 'process' | 'other' | 'pending'

export function knownActor(actor: Actor): KnownActor {
  return {
    id: actor.id,
    provider: actor.provider,
    providerUserId: actor.provider_user_id,
    displayName: actor.display_name?.trim() ?? '',
  }
}

export function isProcessNotificationActor(actor: Pick<KnownActor, 'provider' | 'providerUserId'>): boolean {
  return actor.provider === 'omnara' && actor.providerUserId === PROCESS_NOTIFICATION_ACTOR_USER_ID
}

export function messageSource(actorId: string | undefined, index: ActorIndex, userId: string): MessageSource {
  if (!actorId) return 'user'
  if (index.selfId && actorId === index.selfId) return 'user'
  const known = index.byId[actorId]
  if (!known) return 'pending'
  if (known.provider === 'omnara' && known.providerUserId === userId) return 'user'
  if (isProcessNotificationActor(known)) return 'process'
  return 'other'
}

export function actorLabel(source: MessageSource, actor: KnownActor | undefined): string {
  if (source === 'process') return '后台程序'
  if (source === 'other' && actor?.displayName) return actor.displayName
  return '系统通知'
}

export async function findSelfActorId(
  client: StepBotClient,
  scope: AgentScope,
  userId: string,
): Promise<string | undefined> {
  const response = await sdk.listActors({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId },
    query: { provider: 'omnara', provider_user_id: userId, limit: 1 },
  })
  return response.data.data[0]?.id
}

export async function readKnownActor(
  client: StepBotClient,
  scope: AgentScope,
  actorId: string,
): Promise<KnownActor> {
  const response = await sdk.getActor({
    client,
    path: { orgID: scope.orgId, projectID: scope.projectId, actorID: actorId },
  })
  return knownActor(response.data)
}
