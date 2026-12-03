import type { ActivityOutcome, DraftTool, TimelineActivity, TimelineItem } from '@/omnara/timeline'

export interface ComputerCall {
  id: string
  command: string
  resultText: string
  artifacts: string[]
  outcome: ActivityOutcome
}

export type TranscriptEntry =
  | { type: 'item'; item: TimelineItem }
  | { type: 'draft'; tool: DraftTool }

export type TranscriptRow =
  | { type: 'item'; key: string; item: TimelineItem }
  | { type: 'activity'; key: string; activity: TimelineActivity }
  | { type: 'computers'; key: string; calls: ComputerCall[] }

export function isComputerUse(toolName: string): boolean {
  return toolName === 'run_command'
}

function commandLine(input: Record<string, unknown> | null): string {
  const command = input && typeof input.command === 'string' ? input.command : ''
  return command.replace(/\s+/g, ' ').trim()
}

function asActivity(entry: TranscriptEntry, seen: Set<string>): TimelineActivity | null {
  if (entry.type === 'item') {
    if (entry.item.kind !== 'activity') return null
    seen.add(entry.item.id)
    return entry.item
  }
  if (entry.tool.id && seen.has(entry.tool.id)) return null
  let input: Record<string, unknown> | null = null
  try {
    const value = JSON.parse(entry.tool.args) as unknown
    if (value && typeof value === 'object' && !Array.isArray(value)) input = value as Record<string, unknown>
  } catch {
    input = null
  }
  return {
    kind: 'activity',
    id: entry.tool.id || `draft:${entry.tool.blockIndex}`,
    sequence: Number.MAX_SAFE_INTEGER,
    toolName: entry.tool.name,
    input,
    resultText: '',
    artifacts: [],
    outcome: 'running',
  }
}

export function groupOutcome(calls: ComputerCall[]): ActivityOutcome {
  if (calls.some((call) => call.outcome === 'running')) return 'running'
  if (calls.some((call) => call.outcome === 'failed')) return 'failed'
  if (calls.some((call) => call.outcome === 'denied')) return 'denied'
  if (calls.some((call) => call.outcome === 'canceled')) return 'canceled'
  return 'succeeded'
}

/** Fold consecutive `run_command` calls into one computer-use group. */
export function groupTranscriptEntries(entries: TranscriptEntry[]): TranscriptRow[] {
  const seen = new Set<string>()
  const rows: TranscriptRow[] = []
  let buffer: ComputerCall[] = []

  const flush = () => {
    if (buffer.length === 0) return
    rows.push({ type: 'computers', key: buffer[0].id, calls: buffer })
    buffer = []
  }

  for (const entry of entries) {
    const activity = asActivity(entry, seen)
    if (entry.type === 'item' && entry.item.kind !== 'activity') {
      flush()
      rows.push({ type: 'item', key: entry.item.id, item: entry.item })
      continue
    }
    if (!activity) continue
    if (isComputerUse(activity.toolName)) {
      buffer.push({
        id: activity.id,
        command: commandLine(activity.input),
        resultText: activity.resultText,
        artifacts: activity.artifacts,
        outcome: activity.outcome,
      })
      continue
    }
    flush()
    rows.push({ type: 'activity', key: activity.id, activity })
  }
  flush()
  return rows
}
