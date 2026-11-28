export const SPAWN_PREFIX = 'STEPBOT_SPAWN'

export interface SpawnRequest {
  name: string
  role: string
}

export function buildSpawnMessage(name: string, role: string): string {
  const safeName = name.trim().replace(/\s+/g, ' ').slice(0, 64) || '小助手'
  const safeRole = role.trim().replace(/\s+/g, ' ').slice(0, 280)
  const duty = safeRole || '协助用户把眼前的事情做完'
  const task = `你是用户的小助手「${safeName}」。职责：${duty}。先用两三句简体中文介绍自己，然后等待用户的具体任务。需要电脑或网页时直接使用，不清楚就问。`
  return [SPAWN_PREFIX, `name: ${safeName}`, `role: ${safeRole}`, `task: ${task}`].join('\n')
}

export function parseSpawnMessage(text: string): SpawnRequest | null {
  const trimmed = text.trim()
  if (!trimmed.startsWith(SPAWN_PREFIX)) return null
  const name = trimmed.match(/^name:\s*(.+)$/m)?.[1]?.trim()
  const role = trimmed.match(/^role:\s*(.*)$/m)?.[1]?.trim() ?? ''
  if (!name) return null
  return { name, role }
}
