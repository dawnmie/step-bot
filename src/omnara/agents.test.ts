import type { Agent } from '@omnara/sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { OutgoingAttachment } from './attachments'

const createAgent = vi.hoisted(() => vi.fn())
const createAgentInput = vi.hoisted(() => vi.fn())

vi.mock('@omnara/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@omnara/sdk')>()
  return {
    ...actual,
    sdk: {
      ...actual.sdk,
      createAgent,
      createAgentInput,
    },
  }
})

import { LaunchDeliveryError, launchConversation, sendMessage } from './agents'

const scope = { orgId: 'org_x', projectId: 'proj_x' }
const client = {} as never
const png: OutgoingAttachment = { filename: 'chart.png', mediaType: 'image/png', data: 'iVBORw0KGgo=' }

function agent(name = '你好'): Agent {
  return {
    id: 'agt_1',
    name,
    state: 'active',
    updated_at: '2026-01-01T00:00:00.000Z',
    activity: {
      state: 'idle',
      open_interactions: { question_count: 0, permission_request_count: 0 },
    },
  } as Agent
}

beforeEach(() => {
  createAgent.mockReset()
  createAgentInput.mockReset()
  createAgent.mockResolvedValue({ data: { agent: agent() } })
  createAgentInput.mockResolvedValue({ data: {} })
})

describe('sendMessage', () => {
  it('sends text and files as SDK content blocks', async () => {
    await sendMessage(client, scope, 'agt_1', '看看这张图', [png])
    expect(createAgentInput).toHaveBeenCalledWith({
      client,
      path: { orgID: 'org_x', projectID: 'proj_x', agentID: 'agt_1' },
      body: {
        content_blocks: [
          { type: 'text', text: '看看这张图' },
          { type: 'media', media_type: 'image/png', filename: 'chart.png', data: 'iVBORw0KGgo=' },
        ],
      },
    })
  })
})

describe('launchConversation', () => {
  it('keeps a text-only launch on createAgent', async () => {
    await launchConversation(client, scope, '你好')
    expect(createAgent.mock.calls[0]?.[0].body.message).toBe('你好')
    expect(createAgentInput).not.toHaveBeenCalled()
  })

  it('launches without a message, then attaches files on the first input', async () => {
    await launchConversation(client, scope, '', undefined, [png])
    expect(createAgent.mock.calls[0]?.[0].body.message).toBeUndefined()
    expect(createAgent.mock.calls[0]?.[0].body.name).toBe('chart.png')
    expect(createAgentInput).toHaveBeenCalledWith(
      expect.objectContaining({
        path: { orgID: 'org_x', projectID: 'proj_x', agentID: 'agt_1' },
        body: {
          content_blocks: [{ type: 'media', media_type: 'image/png', filename: 'chart.png', data: png.data }],
        },
      }),
    )
  })

  it('returns the new agent when the file input fails', async () => {
    createAgentInput.mockRejectedValueOnce(new Error('upstream'))
    const error = await launchConversation(client, scope, '看', undefined, [png]).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(LaunchDeliveryError)
    expect(error).toMatchObject({ agent: { id: 'agt_1' } })
    expect((error as LaunchDeliveryError).message).toContain('对话已经开始')
  })
})
