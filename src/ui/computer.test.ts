import { describe, expect, it } from 'vitest'

import type { TimelineItem } from '@/omnara/timeline'

import { groupTranscriptEntries } from './computer'

function command(id: string, text: string, sequence: number): TimelineItem {
  return {
    kind: 'activity',
    id,
    sequence,
    toolName: 'run_command',
    input: { command: text },
    resultText: '',
    artifacts: [],
    outcome: 'succeeded',
  }
}

describe('computer groups', () => {
  it('folds consecutive computer calls and keeps a single scrolling command line', () => {
    const rows = groupTranscriptEntries([
      { type: 'item', item: command('a', 'mkdir -p /workspace/report && cd /workspace/report', 1) },
      { type: 'item', item: command('b', 'cd /workspace/report &&\ncat > omnara_report.md', 2) },
      {
        type: 'item',
        item: { kind: 'message', id: 'm', sequence: 3, role: 'assistant', text: '好了', artifacts: [] },
      },
      { type: 'item', item: command('c', 'python3 md2docx.py', 4) },
    ])
    expect(rows.map((row) => row.type)).toEqual(['computers', 'item', 'computers'])
    const first = rows[0]
    expect(first?.type).toBe('computers')
    if (first?.type !== 'computers') return
    expect(first.calls).toHaveLength(2)
    expect(first.calls[1]?.command).toBe('cd /workspace/report && cat > omnara_report.md')
    expect(first.calls[1]?.command.includes('\n')).toBe(false)
  })

  it('appends a live draft command to the trailing group and skips a duplicate id', () => {
    const rows = groupTranscriptEntries([
      { type: 'item', item: command('a', 'uname -a', 1) },
      { type: 'draft', tool: { blockIndex: 1, id: 'a', name: 'run_command', args: '{"command":"uname -a"}' } },
      { type: 'draft', tool: { blockIndex: 2, id: 'b', name: 'run_command', args: '{"command":"sleep 20"}' } },
    ])
    expect(rows).toHaveLength(1)
    const group = rows[0]
    expect(group?.type).toBe('computers')
    if (group?.type !== 'computers') return
    expect(group.calls.map((call) => call.command)).toEqual(['uname -a', 'sleep 20'])
    expect(group.calls[1]?.outcome).toBe('running')
  })
})
