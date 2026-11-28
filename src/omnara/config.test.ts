import { describe, expect, it } from 'vitest'

import { COMPANION_KEY, STEP_BOT_MODEL, conversationName, stepBotConfig } from './config'
import { buildSpawnMessage, parseSpawnMessage } from './spawn'

describe('step bot config', () => {
  it('enables web tools, the default machine pool, and a companion subagent', () => {
    const config = stepBotConfig()
    expect(config.model).toEqual(STEP_BOT_MODEL)
    expect(config.tools?.web_search).toEqual({})
    expect(config.tools?.web_fetch).toEqual({})
    expect(config.tools?.ask_question).toEqual({})
    expect(config.machine_sources?.[0]).toMatchObject({ machine_pool_name: 'default-pool' })
    expect(config.subagents?.[COMPANION_KEY]).toMatchObject({ type: 'self' })
    expect(config.max_depth).toBe(1)
  })

  it('names a conversation from the first line of the message', () => {
    expect(conversationName('  帮我看一下磁盘\n然后告诉我')).toBe('帮我看一下磁盘')
  })
})

describe('spawn messages', () => {
  it('round-trips the name and role the parent agent is asked to spawn', () => {
    const message = buildSpawnMessage('写作助手', '帮我把句子改顺')
    expect(message.startsWith('STEPBOT_SPAWN')).toBe(true)
    expect(parseSpawnMessage(message)).toEqual({ name: '写作助手', role: '帮我把句子改顺' })
    expect(message).toContain('task: 你是用户的小助手「写作助手」')
  })
})
