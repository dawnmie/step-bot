import { PROCESS_NOTIFICATION_ACTOR_USER_ID, actorLabel, type KnownActor, type MessageSource } from './actors'

/**
 * Public agent ids, same shape the SDK documents as `agt_...`
 * (26 Crockford characters, matching other Omnara public ids in this app).
 */
const PUBLIC_AGENT_ID = /^agt_[a-z2-7]{26}$/

export function isPublicAgentId(value: string): boolean {
  return PUBLIC_AGENT_ID.test(value)
}

export interface NoticeAgent {
  id: string
  name: string
  subagentKey: string | null
}

export type NoticeAgents = Record<string, NoticeAgent | 'failed'>

export type NoticeChrome =
  | { mode: 'plain'; label: string }
  | { mode: 'agent'; name: string; subagentKey: string | null }

/**
 * Subagent notices are content inputs whose actor points at an agent id.
 * The title comes from that agent's public record, never from the message text.
 * Until that record is loaded, or if the read fails, keep the generic notice.
 */
export function noticeChrome(
  source: MessageSource,
  actor: KnownActor | undefined,
  agents: NoticeAgents,
): NoticeChrome {
  if (source === 'process') return { mode: 'plain', label: '后台程序' }
  if (
    source === 'other' &&
    actor?.provider === 'omnara' &&
    actor.providerUserId !== PROCESS_NOTIFICATION_ACTOR_USER_ID &&
    isPublicAgentId(actor.providerUserId)
  ) {
    const record = agents[actor.providerUserId]
    const name = record && record !== 'failed' ? record.name.trim() : ''
    if (record && record !== 'failed' && name) {
      return { mode: 'agent', name, subagentKey: record.subagentKey }
    }
    return { mode: 'plain', label: '系统通知' }
  }
  return { mode: 'plain', label: actorLabel(source, actor) }
}
