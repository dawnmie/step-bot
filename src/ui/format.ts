import type { AgentActivityState } from '@omnara/sdk'

const FACE_COLORS = ['#3dcb7a', '#57d08a', '#ff9f43', '#6aa8ff', '#f08ab0', '#f2c14e']

export function faceColor(id: string) {
  let total = 0
  for (const char of id) total += char.charCodeAt(0)
  return FACE_COLORS[total % FACE_COLORS.length] ?? FACE_COLORS[0]
}

export function formatWhen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diff = Date.now() - date.getTime()
  if (diff < 45_000) return '刚刚'
  if (diff < 60 * 60_000) return `${Math.max(1, Math.floor(diff / 60_000))} 分钟前`
  if (new Date().toDateString() === date.toDateString()) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

export function formatClock(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  if (new Date().toDateString() === date.toDateString()) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  }
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

export function activityLabel(activity: AgentActivityState, archived: boolean): string {
  if (archived || activity === 'archived') return '已结束'
  if (activity === 'running') return '正在处理'
  if (activity === 'waiting_on_interaction') return '等你回复'
  return '在线'
}
