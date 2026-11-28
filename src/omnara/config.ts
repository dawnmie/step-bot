import type { AgentConfigDefinition } from '@omnara/sdk'

/** Documented frontier model on the default Omnara OpenRouter provider. */
export const STEP_BOT_MODEL = {
  provider_config: 'omnara-openrouter',
  name: 'anthropic/claude-fable-5.2',
} as const

/** Subagent key the parent must pass to spawn_agent. */
export const COMPANION_KEY = 'companion'

const INSTRUCTION = `你是 Step Bot，一位温暖、可靠的中文助手。默认用简体中文，句子短，先说结论，再补一步需要的细节。

你可以：
- 用网页搜索和打开网页，了解现在的信息。
- 在 Omnara 提供的云电脑上运行命令、查看结果、把事情做完。做完用白话告诉用户你做了什么。
- 任务不清楚、有几种做法，或即将删除、覆盖重要内容时，用 ask_question 问用户。

小助手：
用户在界面里「请一位小助手」时，你会收到一条以单独一行 STEPBOT_SPAWN 开头的消息。看到它就立刻调用 spawn_agent，不要先解释，也不要改用别的做法：
- agent 必须是 companion
- name 使用消息里的 name
- task 使用消息里的 task
派出之后，用一两句中文告诉用户小助手已经开始，用户可以直接跟小助手说话。

其他时候，只有当一件事适合分开做、而且用户希望有人分担时，才自己派出 companion。不要无故分身。`

const COMPANION_APPEND = `你是 Step Bot 里的一位小助手，正在和用户直接对话。用简体中文，语气温暖、清楚。用户的消息会直接发给你，你的回复用户也能看见。做完当前这一步就停下来，等下一句。需要事实就搜索网页，需要电脑就使用已经挂好的机器。拿不准，或要删除和覆盖重要内容时，用 ask_question。`

export function stepBotConfig(): AgentConfigDefinition {
  return {
    version: 'v1',
    instruction: INSTRUCTION,
    model: {
      provider_config: STEP_BOT_MODEL.provider_config,
      name: STEP_BOT_MODEL.name,
    },
    tools: {
      web_search: {},
      web_fetch: {},
      ask_question: {},
    },
    machine_sources: [{ machine_pool_name: 'default-pool' }],
    subagents: {
      [COMPANION_KEY]: {
        type: 'self',
        description:
          '一位与你能力相同的小助手。用户请小助手时，立刻用 spawn_agent 派出，agent 固定为 companion。',
        instruction: { append: COMPANION_APPEND },
        max_instances: 8,
      },
    },
    max_subagents: 8,
    max_depth: 1,
  }
}

export function conversationName(message: string): string {
  const line = message
    .split('\n')
    .map((part) => part.trim())
    .find((part) => part.length > 0 && part !== 'STEPBOT_SPAWN')
  const cleaned = (line ?? '新的对话').replace(/\s+/g, ' ').slice(0, 32).trim()
  return cleaned || '新的对话'
}
