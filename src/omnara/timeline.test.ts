import { describe, expect, it } from 'vitest'

import { applyTimelineFrame, lastSequence, reduceTimeline } from './timeline'

describe('timeline', () => {
  it('keeps a user message and replaces streamed text with the final reply', () => {
    const state = reduceTimeline([
      {
        event_kind: 'agent_input',
        sequence: 1,
        input_kind: 'content',
        content_blocks: [{ type: 'text', text: '你好' }],
      },
      {
        model_call_context_id: 'mcc_1',
        event: { kind: 'text_delta', block_index: 0, delta: '你' },
      },
      {
        model_call_context_id: 'mcc_1',
        event: { kind: 'text_delta', block_index: 0, delta: '好' },
      },
      {
        event_kind: 'model_output',
        sequence: 2,
        model_call_context_id: 'mcc_1',
        content_blocks: [{ type: 'text', text: '你好，我在。' }],
      },
    ])

    expect(state.draft).toBeNull()
    expect(state.items.map((item) => (item.kind === 'message' ? item.text : item.kind))).toEqual([
      '你好',
      '你好，我在。',
    ])
    expect(lastSequence(state)).toBe(2)
  })

  it('shows a running tool, then its result, without duplicating events', () => {
    const frames = [
      {
        event_kind: 'model_output',
        sequence: 4,
        model_call_context_id: 'mcc_2',
        content_blocks: [
          {
            type: 'tool_call',
            tool_call_id: 'tcl_1',
            name: 'run_command',
            input: { command: 'uname -a' },
          },
        ],
      },
      {
        event_kind: 'tool_result',
        sequence: 5,
        tool_call_id: 'tcl_1',
        outcome: 'succeeded',
        content_blocks: [{ type: 'text', text: 'Linux' }],
      },
    ]
    const once = reduceTimeline(frames)
    const twice = reduceTimeline([...frames, frames[1]])
    const activity = once.items.find((item) => item.kind === 'activity')
    expect(activity).toMatchObject({
      toolName: 'run_command',
      outcome: 'succeeded',
      resultText: 'Linux',
      input: { command: 'uname -a' },
    })
    expect(twice.items).toHaveLength(once.items.length)
    expect(lastSequence(twice)).toBe(5)
  })

  it('appends a later assistant reply without duplicating the earlier message', () => {
    const history = reduceTimeline([
      {
        event_kind: 'agent_input',
        sequence: 1,
        input_kind: 'content',
        content_blocks: [{ type: 'text', text: '你好' }],
      },
    ])
    const withReply = applyTimelineFrame(history, {
      event_kind: 'model_output',
      sequence: 2,
      model_call_context_id: 'mcc_live',
      content_blocks: [{ type: 'text', text: '我在，接着说。' }],
    })
    expect(withReply.items.map((item) => (item.kind === 'message' ? item.text : item.kind))).toEqual([
      '你好',
      '我在，接着说。',
    ])
  })

  it('records checkpoints so the stream cursor moves, without showing them', () => {
    const state = reduceTimeline([
      {
        event_kind: 'context_checkpoint',
        sequence: 9,
        summary: 'earlier context',
      },
    ])
    expect(state.items).toHaveLength(0)
    expect(lastSequence(state)).toBe(9)
  })

  it('keeps the actor id on a content input so notices are not anonymous user text', () => {
    const state = reduceTimeline([
      {
        event_kind: 'agent_input',
        sequence: 3,
        input_kind: 'content',
        actor_id: 'actr_process',
        content_blocks: [
          {
            type: 'text',
            text: 'Background process prc_agrcf7v5fz6z3aeto2f65xhn3a (`sleep 20`) exited with code 0 after 20s. It produced no output.',
          },
        ],
      },
    ])
    expect(state.items[0]).toMatchObject({
      kind: 'message',
      role: 'user',
      actorId: 'actr_process',
      artifacts: [],
    })
  })

  it('keeps a stored file on the user message and does not print inline bytes', () => {
    const artifactId = 'art_agrcf744aj3hxotut6nwq4widu'
    const state = reduceTimeline([
      {
        event_kind: 'agent_input',
        sequence: 1,
        input_kind: 'content',
        content_blocks: [
          { type: 'text', text: '看看这张图' },
          { type: 'media', media_type: 'image/png', filename: 'chart.png', data: 'iVBORw0KGgo=' },
          { type: 'media_ref', artifact_id: artifactId },
        ],
      },
    ])
    expect(state.items[0]).toMatchObject({
      kind: 'message',
      role: 'user',
      text: '看看这张图',
      artifacts: [artifactId],
    })
    expect(JSON.stringify(state.items[0])).not.toContain('iVBORw0KGgo')
    expect(JSON.stringify(state.items[0])).not.toContain('chart.png')
  })

  it('turns artifact tool results into ids instead of raw JSON', () => {
    const artifactId = 'art_agrcf744aj3hxotut6nwq4widu'
    const state = reduceTimeline([
      {
        event_kind: 'model_output',
        sequence: 4,
        model_call_context_id: 'mcc_file',
        content_blocks: [
          {
            type: 'tool_call',
            tool_call_id: 'tcl_file',
            name: 'storage_upload',
            input: { path: '/artifacts' },
          },
        ],
      },
      {
        event_kind: 'tool_result',
        sequence: 5,
        tool_call_id: 'tcl_file',
        outcome: 'succeeded',
        content_blocks: [
          { type: 'structured_data', value: { path: `/artifacts/${artifactId}` } },
          { type: 'media_ref', artifact_id: artifactId, exclude_from_model_context: true },
          { type: 'structured_data', value: { digest: 'sha256:da68fb96d9bf9daef932e0e9d7717ce642c50e28bf341e6dd7def1777df833e0' } },
        ],
      },
    ])
    const activity = state.items.find((item) => item.kind === 'activity')
    expect(activity).toMatchObject({
      toolName: 'storage_upload',
      resultText: '',
      artifacts: [artifactId],
    })
  })

  it('keeps a live draft until the model output arrives', () => {
    const state = reduceTimeline([
      {
        model_call_context_id: 'mcc_3',
        event: { kind: 'thinking_delta', block_index: 0, delta: '...' },
      },
      {
        model_call_context_id: 'mcc_3',
        event: {
          kind: 'block_start',
          block_index: 1,
          block: { kind: 'tool_use', tool_call_id: 'tcl_9', tool_name: 'web_search' },
        },
      },
    ])
    expect(state.draft?.thinking).toBe(true)
    expect(state.draft?.tools[0]).toMatchObject({ name: 'web_search', id: 'tcl_9' })
  })
})
