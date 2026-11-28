import { describe, expect, it } from 'vitest'

import {
  PROCESS_NOTIFICATION_ACTOR_USER_ID,
  actorLabel,
  isProcessNotificationActor,
  messageSource,
  type ActorIndex,
  type KnownActor,
} from './actors'

const processActor: KnownActor = {
  id: 'actr_process',
  provider: 'omnara',
  providerUserId: PROCESS_NOTIFICATION_ACTOR_USER_ID,
  displayName: 'Process notifications',
}

const selfActor: KnownActor = {
  id: 'actr_self',
  provider: 'omnara',
  providerUserId: 'usr_me',
  displayName: '我',
}

function index(extra: Partial<ActorIndex> = {}): ActorIndex {
  return { selfId: selfActor.id, byId: { [processActor.id]: processActor, [selfActor.id]: selfActor }, ...extra }
}

describe('actor attribution', () => {
  it('recognizes Omnara process notifications by actor identity', () => {
    expect(isProcessNotificationActor(processActor)).toBe(true)
    expect(isProcessNotificationActor(selfActor)).toBe(false)
    expect(messageSource(processActor.id, index(), 'usr_me')).toBe('process')
    expect(actorLabel('process', processActor)).toBe('后台程序')
  })

  it('keeps the signed-in actor and unattributed text as the user', () => {
    expect(messageSource(undefined, index(), 'usr_me')).toBe('user')
    expect(messageSource(selfActor.id, index(), 'usr_me')).toBe('user')
    expect(messageSource('actr_new', index(), 'usr_me')).toBe('pending')
  })
})
