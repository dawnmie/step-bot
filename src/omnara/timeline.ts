export type ActivityOutcome = 'running' | 'succeeded' | 'failed' | 'denied' | 'canceled'

export interface TimelineMessage {
  kind: 'message'
  id: string
  sequence: number
  role: 'user' | 'assistant'
  text: string
  /** Set on content inputs. Process notices use Omnara's process-notification actor. */
  actorId?: string
  artifacts: string[]
}

export interface TimelineActivity {
  kind: 'activity'
  id: string
  sequence: number
  toolName: string
  input: Record<string, unknown> | null
  resultText: string
  artifacts: string[]
  outcome: ActivityOutcome
}

export interface TimelineNote {
  kind: 'note'
  id: string
  sequence: number
  note: 'stopped' | 'config' | 'answered'
}

export type TimelineItem = TimelineMessage | TimelineActivity | TimelineNote

export interface DraftTool {
  blockIndex: number
  id: string
  name: string
  args: string
}

export interface TimelineDraft {
  contextId: string
  text: string
  thinking: boolean
  tools: DraftTool[]
}

export interface TimelineState {
  items: TimelineItem[]
  draft: TimelineDraft | null
  seen: number[]
}

export function emptyTimeline(): TimelineState {
  return { items: [], draft: null, seen: [] }
}

export function lastSequence(state: TimelineState): number {
  return state.seen.reduce((max, value) => (value > max ? value : max), 0)
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function clip(text: string, max = 1500): string {
  const trimmed = text.trim()
  if (trimmed.length <= max) return trimmed
  return `${trimmed.slice(0, max)}…`
}

/** Public artifact ids, from the Omnara API pattern `art_` + 26 Crockford base32 characters. */
const ARTIFACT_ID = /^art_[a-z2-7]{26}$/
const ARTIFACT_PATH = /^\/artifacts\/(art_[a-z2-7]{26})$/
const LOCATOR_KEYS = new Set(['path', 'digest', 'content_type', 'filename', 'size_bytes', 'media_type'])

export function artifactIdFromPath(path: string): string | null {
  const match = ARTIFACT_PATH.exec(path.trim())
  return match?.[1] ?? null
}

function hiddenBlock(record: Record<string, unknown>): boolean {
  const metadata = asRecord(record.metadata)
  return metadata?.omnara_hidden === 'true'
}

/**
 * Artifact tool results carry a `media_ref` plus structured path/digest blocks.
 * Those locators are not something to print; the artifact id is.
 * Returns skip=true when the object only restates an artifact the card will show.
 */
function locatorDecision(value: Record<string, unknown>): { skip: boolean; artifactId: string | null } {
  const keys = Object.keys(value)
  if (keys.length === 0 || keys.some((key) => !LOCATOR_KEYS.has(key))) {
    return { skip: false, artifactId: null }
  }
  const artifactId = typeof value.path === 'string' ? artifactIdFromPath(value.path) : null
  if (artifactId) return { skip: true, artifactId }
  if (typeof value.path === 'string' && value.path.trim().length > 0) {
    return { skip: false, artifactId: null }
  }
  return { skip: true, artifactId: null }
}

export interface BlockRead {
  text: string
  artifacts: string[]
}

export function readBlocks(value: unknown, includeStructured: boolean, max = 1500): BlockRead {
  if (!Array.isArray(value)) return { text: '', artifacts: [] }
  const parts: string[] = []
  const artifacts: string[] = []
  for (const block of value) {
    const record = asRecord(block)
    if (!record || hiddenBlock(record)) continue
    if ((record.type === 'text' || record.type === 'error') && typeof record.text === 'string') {
      parts.push(record.text)
    } else if (record.type === 'media_ref' && typeof record.artifact_id === 'string' && ARTIFACT_ID.test(record.artifact_id)) {
      artifacts.push(record.artifact_id)
    } else if (record.type === 'structured_data') {
      const structured = asRecord(record.value)
      if (structured) {
        const decision = locatorDecision(structured)
        if (decision.artifactId) artifacts.push(decision.artifactId)
        if (decision.skip) continue
      }
      if (!includeStructured) continue
      const preview = JSON.stringify(record.value)
      if (preview && preview !== '{}' && preview !== 'null') parts.push(preview)
    }
  }
  return { text: clip(parts.join('\n'), max), artifacts: [...new Set(artifacts)] }
}

function sortItems(items: TimelineItem[]): TimelineItem[] {
  const rank = { message: 0, activity: 1, note: 2 }
  return [...items].sort((a, b) => a.sequence - b.sequence || rank[a.kind] - rank[b.kind] || a.id.localeCompare(b.id))
}

function upsertActivity(items: TimelineItem[], activity: TimelineActivity): TimelineItem[] {
  const index = items.findIndex((item) => item.kind === 'activity' && item.id === activity.id)
  if (index === -1) return sortItems([...items, activity])
  const current = items[index]
  if (current.kind !== 'activity') return items
  const next = [...items]
  next[index] = {
    ...current,
    toolName: activity.toolName || current.toolName,
    input: activity.input ?? current.input,
    resultText: activity.resultText || current.resultText,
    artifacts: activity.artifacts.length > 0 ? activity.artifacts : current.artifacts,
    outcome: activity.outcome,
    sequence: current.sequence || activity.sequence,
  }
  return sortItems(next)
}

function ensureDraft(state: TimelineState, contextId: string): TimelineDraft {
  if (state.draft?.contextId === contextId) return state.draft
  return { contextId, text: '', thinking: false, tools: [] }
}

function applyDelta(state: TimelineState, frame: Record<string, unknown>): TimelineState {
  const contextId = typeof frame.model_call_context_id === 'string' ? frame.model_call_context_id : ''
  const event = asRecord(frame.event)
  if (!contextId || !event || typeof event.kind !== 'string') return state
  const draft = ensureDraft(state, contextId)
  const blockIndex = typeof event.block_index === 'number' ? event.block_index : -1

  if (event.kind === 'text_delta' && typeof event.delta === 'string') {
    return { ...state, draft: { ...draft, text: draft.text + event.delta, thinking: false } }
  }
  if (event.kind === 'thinking_delta') {
    return { ...state, draft: { ...draft, thinking: draft.text.length === 0 } }
  }
  if (event.kind === 'block_start') {
    const block = asRecord(event.block)
    if (block?.kind === 'tool_use' && typeof block.tool_call_id === 'string') {
      const tools = draft.tools.filter((tool) => tool.blockIndex !== blockIndex)
      tools.push({
        blockIndex,
        id: block.tool_call_id,
        name: typeof block.tool_name === 'string' ? block.tool_name : 'tool',
        args: '',
      })
      return { ...state, draft: { ...draft, tools } }
    }
    return { ...state, draft }
  }
  if (event.kind === 'tool_arguments_delta' && typeof event.delta === 'string') {
    const tools = draft.tools.map((tool) =>
      tool.blockIndex === blockIndex ? { ...tool, args: tool.args + event.delta } : tool,
    )
    return { ...state, draft: { ...draft, tools } }
  }
  return { ...state, draft }
}

function applyDurable(state: TimelineState, frame: Record<string, unknown>, sequence: number): TimelineState {
  const kind = frame.event_kind
  let items = state.items
  let draft = state.draft

  if (kind === 'agent_input') {
    const inputKind = frame.input_kind
    if (inputKind === 'content') {
      const read = readBlocks(frame.content_blocks, false, 8000)
      if (read.text || read.artifacts.length > 0) {
        const actorId = typeof frame.actor_id === 'string' ? frame.actor_id : undefined
        items = sortItems([
          ...items,
          { kind: 'message', id: `msg:${sequence}`, sequence, role: 'user', text: read.text, actorId, artifacts: read.artifacts },
        ])
      }
    } else if (inputKind === 'control') {
      items = sortItems([...items, { kind: 'note', id: `note:${sequence}`, sequence, note: 'stopped' }])
    } else if (inputKind === 'interaction_response') {
      items = sortItems([...items, { kind: 'note', id: `note:${sequence}`, sequence, note: 'answered' }])
    } else if (inputKind === 'config_change') {
      items = sortItems([...items, { kind: 'note', id: `note:${sequence}`, sequence, note: 'config' }])
    }
  }

  if (kind === 'model_output') {
    const contextId = typeof frame.model_call_context_id === 'string' ? frame.model_call_context_id : ''
    if (draft?.contextId === contextId) draft = null
    const read = readBlocks(frame.content_blocks, false, 8000)
    if (read.text || read.artifacts.length > 0) {
      items = sortItems([
        ...items,
        {
          kind: 'message',
          id: `msg:${sequence}`,
          sequence,
          role: 'assistant',
          text: read.text,
          artifacts: read.artifacts,
        },
      ])
    }
    if (Array.isArray(frame.content_blocks)) {
      for (const block of frame.content_blocks) {
        const record = asRecord(block)
        if (!record || record.type !== 'tool_call' || typeof record.tool_call_id !== 'string') continue
        items = upsertActivity(items, {
          kind: 'activity',
          id: record.tool_call_id,
          sequence,
          toolName: typeof record.name === 'string' ? record.name : 'tool',
          input: asRecord(record.input),
          resultText: '',
          artifacts: [],
          outcome: 'running',
        })
      }
    }
  }

  if (kind === 'tool_result' && typeof frame.tool_call_id === 'string') {
    const outcome = frame.outcome
    const settled: ActivityOutcome =
      outcome === 'succeeded' || outcome === 'failed' || outcome === 'denied' || outcome === 'canceled'
        ? outcome
        : 'succeeded'
    const read = readBlocks(frame.content_blocks, true, 4000)
    items = upsertActivity(items, {
      kind: 'activity',
      id: frame.tool_call_id,
      sequence,
      toolName: '',
      input: null,
      resultText: read.text,
      artifacts: read.artifacts,
      outcome: settled,
    })
  }

  return { items, draft, seen: state.seen }
}

export function applyTimelineFrame(state: TimelineState, frame: Record<string, unknown>): TimelineState {
  if (typeof frame.event_kind === 'string' && typeof frame.sequence === 'number') {
    if (state.seen.includes(frame.sequence)) return state
    const seen = [...state.seen, frame.sequence]
    return applyDurable({ ...state, seen }, frame, frame.sequence)
  }
  if (frame.model_call_context_id && frame.event) return applyDelta(state, frame)
  return state
}

export function reduceTimeline(frames: Record<string, unknown>[]): TimelineState {
  return frames.reduce(applyTimelineFrame, emptyTimeline())
}
