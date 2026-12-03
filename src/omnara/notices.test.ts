import { describe, expect, it } from 'vitest'

import { PROCESS_NOTIFICATION_ACTOR_USER_ID, type KnownActor } from './actors'
import { isPublicAgentId, noticeChrome, type NoticeAgent } from './notices'

const childId = 'agt_2vuc7k4tmbhinpoiyj6iszgsda'

const childActor: KnownActor = {
  id: 'actr_child',
  provider: 'omnara',
  providerUserId: childId,
  displayName: '',
}

const child: NoticeAgent = {
  id: childId,
  name: 'Agent产品调研助手',
  subagentKey: 'companion',
}

const body = `Subagent "Not The Title" (agent_id agt_other, key "nope") finished its turn:`

describe('subagent notice chrome', () => {
  it('uses the agent record, not the message text', () => {
    expect(isPublicAgentId(childId)).toBe(true)
    expect(isPublicAgentId(PROCESS_NOTIFICATION_ACTOR_USER_ID)).toBe(false)
    expect(isPublicAgentId('usr_me')).toBe(false)
    const chrome = noticeChrome('other', childActor, { [childId]: child })
    expect(chrome).toEqual({ mode: 'agent', name: child.name, subagentKey: 'companion' })
    expect(JSON.stringify(chrome)).not.toContain('Not The Title')
    expect(JSON.stringify(chrome)).not.toContain(body)
  })

  it('stays a generic notice while the agent is pending or missing', () => {
    expect(noticeChrome('other', childActor, {})).toEqual({ mode: 'plain', label: '系统通知' })
    expect(noticeChrome('other', childActor, { [childId]: 'failed' })).toEqual({ mode: 'plain', label: '系统通知' })
  })

  it('does not treat process notifications as subagent cards', () => {
    const processActor: KnownActor = {
      id: 'actr_process',
      provider: 'omnara',
      providerUserId: PROCESS_NOTIFICATION_ACTOR_USER_ID,
      displayName: 'Process notifications',
    }
    expect(noticeChrome('process', processActor, { [childId]: child })).toEqual({ mode: 'plain', label: '后台程序' })
  })
})
