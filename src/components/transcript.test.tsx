import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { ActorIndex } from '@/omnara/actors'
import { PROCESS_NOTIFICATION_ACTOR_USER_ID } from '@/omnara/actors'
import type { NoticeAgents } from '@/omnara/notices'
import type { TimelineItem } from '@/omnara/timeline'

import { Transcript } from './transcript'

const actors: ActorIndex = {
  selfId: 'actr_self',
  byId: {
    actr_self: { id: 'actr_self', provider: 'omnara', providerUserId: 'usr_me', displayName: '我' },
    actr_process: {
      id: 'actr_process',
      provider: 'omnara',
      providerUserId: PROCESS_NOTIFICATION_ACTOR_USER_ID,
      displayName: 'Process notifications',
    },
  },
}

const artifactId = 'art_agrcf744aj3hxotut6nwq4widu'

const items: TimelineItem[] = [
  { kind: 'message', id: 'user', sequence: 1, role: 'user', text: '帮我写报告', actorId: 'actr_self', artifacts: [] },
  {
    kind: 'activity',
    id: 'cmd-1',
    sequence: 2,
    toolName: 'run_command',
    input: { command: 'mkdir -p /workspace/report && cd /workspace/report && which pandoc python3 libreoffice soffice' },
    resultText: 'ok',
    artifacts: [],
    outcome: 'succeeded',
  },
  {
    kind: 'activity',
    id: 'cmd-2',
    sequence: 3,
    toolName: 'run_command',
    input: { command: 'cd /workspace/report && cat > omnara_report.md' },
    resultText: '',
    artifacts: [],
    outcome: 'succeeded',
  },
  {
    kind: 'message',
    id: 'notice',
    sequence: 4,
    role: 'user',
    actorId: 'actr_process',
    text: 'Background process prc_agrcf7v5fz6z3aeto2f65xhn3a (`sleep 20`) exited with code 0 after 20s. It produced no output.',
    artifacts: [],
  },
  {
    kind: 'activity',
    id: 'file',
    sequence: 5,
    toolName: 'storage_upload',
    input: { path: '/artifacts' },
    resultText: '',
    artifacts: [artifactId],
    outcome: 'succeeded',
  },
]

describe('transcript presentation', () => {
  const html = renderToStaticMarkup(
    <Transcript
      items={items}
      draft={null}
      pending={[]}
      loading={false}
      error={null}
      onRetry={() => undefined}
      client={null}
      scope={null}
      agentId="agt_1"
      userId="usr_me"
      actorIndex={actors}
    />,
  )

  it('keeps a real user message in a user bubble and a process notice out of one', () => {
    expect(html).toContain('帮我写报告')
    expect(html).toContain('ml-auto')
    expect(html).toContain('role="status"')
    expect(html).toContain('后台程序')
    expect(html).toContain('sleep 20')
    const noticeAt = html.indexOf('后台程序')
    const noticeSlice = html.slice(Math.max(0, noticeAt - 180), noticeAt + 40)
    expect(noticeSlice).not.toContain('ml-auto')
  })

  it('collapses consecutive computer calls onto non-wrapping lines', () => {
    expect(html.match(/data-computer-group="/g)).toHaveLength(1)
    expect(html).toContain('使用电脑 · 2 步')
    expect(html).toContain('whitespace-nowrap')
    expect(html).toContain('overflow-x-auto')
    expect(html).not.toContain('<details open')
    expect(html).toContain('libreoffice soffice')
  })

  it('renders an artifact card instead of the raw tool JSON', () => {
    expect(html).toContain(`data-artifact-id="${artifactId}"`)
    expect(html).toContain('下载')
    expect(html).not.toContain(`{"path":"/artifacts/${artifactId}"}`)
    expect(html).not.toContain('sha256:')
    expect(html).not.toContain('附有一个文件')
  })
})

const childId = 'agt_2vuc7k4tmbhinpoiyj6iszgsda'
const subagentBody = 'Subagent "Not The Title" (agent_id agt_other, key "nope") finished its turn:\n当前工作目录是 `/workspace`。'

const subagentActors: ActorIndex = {
  selfId: 'actr_self',
  byId: {
    actr_child: { id: 'actr_child', provider: 'omnara', providerUserId: childId, displayName: '' },
  },
}

const subagentItem: TimelineItem = {
  kind: 'message',
  id: 'sub',
  sequence: 1,
  role: 'user',
  actorId: 'actr_child',
  text: subagentBody,
  artifacts: [],
}

const readyAgents: NoticeAgents = {
  [childId]: { id: childId, name: 'Agent产品调研助手', subagentKey: 'companion' },
}

function renderNotice(agents: NoticeAgents) {
  return renderToStaticMarkup(
    <Transcript
      items={[subagentItem]}
      draft={null}
      pending={[]}
      loading={false}
      error={null}
      onRetry={() => undefined}
      client={null}
      scope={null}
      agentId="agt_parent"
      userId="usr_me"
      actorIndex={subagentActors}
      noticeAgents={agents}
    />,
  )
}

describe('subagent finish notice', () => {
  it('titles the collapsed card with the agent name and key', () => {
    const html = renderNotice(readyAgents)
    expect(html).toContain('data-agent-notice="Agent产品调研助手"')
    expect(html).toContain('companion')
    expect(html).toContain('当前工作目录是 `/workspace`。')
    expect(html).toContain('<details')
    expect(html).not.toContain('<details open')
    expect(html).not.toContain('系统通知')
    expect(html).not.toContain('后台程序')
    expect(html).not.toContain('ml-auto')
  })

  it('shows a pending file name and the stored file on the user message', () => {
    const html = renderToStaticMarkup(
      <Transcript
        items={[
          {
            kind: 'message',
            id: 'with-file',
            sequence: 1,
            role: 'user',
            text: '看一下',
            actorId: 'actr_self',
            artifacts: [artifactId],
          },
        ]}
        draft={null}
        pending={[{ id: 'pending-file', text: '', attachments: [{ name: '图表.png' }] }]}
        loading={false}
        error={null}
        onRetry={() => undefined}
        client={null}
        scope={null}
        agentId="agt_1"
        userId="usr_me"
        actorIndex={actors}
      />,
    )
    expect(html).toContain('看一下')
    expect(html).toContain(`data-artifact-id="${artifactId}"`)
    expect(html).toContain('data-pending-file="图表.png"')
    expect(html).not.toContain('sha256:')
  })

  it('keeps the generic notice when the agent record is not ready', () => {
    const pending = renderNotice({})
    const failed = renderNotice({ [childId]: 'failed' })
    for (const html of [pending, failed]) {
      expect(html).toContain('系统通知')
      expect(html).toContain('finished its turn:')
      expect(html).toContain('当前工作目录是 `/workspace`。')
      expect(html).not.toContain('data-agent-notice')
      expect(html).not.toContain('Agent产品调研助手')
      expect(html).not.toContain('后台程序')
    }
  })
})
