import type { InlineMediaContentBlock } from '@omnara/sdk'
import { describe, expect, it } from 'vitest'

import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  MEDIA_TYPES,
  bytesToBase64,
  classifyIncoming,
  mediaTypeForFile,
  messageContentBlocks,
  readOutgoingFiles,
  retainUnmatchedPending,
  safeFilename,
  type MediaType,
} from './attachments'

type AssertSame = InlineMediaContentBlock['media_type'] extends MediaType
  ? MediaType extends InlineMediaContentBlock['media_type']
    ? true
    : never
  : never

const covered: AssertSame = true
void covered

function file(name: string, bytes: Uint8Array | string, type = ''): File {
  const body = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes
  const buffer = new ArrayBuffer(body.byteLength)
  new Uint8Array(buffer).set(body)
  return new File([buffer], name, { type })
}

describe('attachment classification', () => {
  it('accepts the SDK media types by extension or browser type', () => {
    expect(mediaTypeForFile({ name: '图表.PNG', type: '' })).toBe('image/png')
    expect(mediaTypeForFile({ name: 'photo.jpg', type: 'application/octet-stream' })).toBe('image/jpeg')
    expect(mediaTypeForFile({ name: 'clip', type: 'image/jpg' })).toBe('image/jpeg')
    expect(mediaTypeForFile({ name: 'notes.md', type: 'text/plain' })).toBe('text/markdown')
    expect(mediaTypeForFile({ name: '周报.docx', type: '' })).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    )
    expect(mediaTypeForFile({ name: 'sheet.xlsx', type: '' })).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    expect(mediaTypeForFile({ name: 'voice.m4a', type: 'audio/mp4' })).toBe('audio/mp4')
    expect(MEDIA_TYPES).toContain('application/pdf')
  })

  it('rejects unsupported, empty, and oversized files in Chinese', () => {
    const huge = file('big.png', new Uint8Array(MAX_ATTACHMENT_BYTES + 1), 'image/png')
    const result = classifyIncoming([], [
      file('virus.exe', 'nope', 'application/octet-stream'),
      file('empty.txt', new Uint8Array(), 'text/plain'),
      huge,
    ])
    expect(result.accepted).toEqual([])
    expect(result.errors).toEqual(['还不支持「virus.exe」', '「empty.txt」是空的，不能发送', '「big.png」超过 10 MB'])
  })

  it('keeps files that fit and reports the count and total limits once', () => {
    const existing = Array.from({ length: MAX_ATTACHMENTS }, () => ({ size: 1 }))
    const overflow = classifyIncoming(existing, [file('extra.txt', 'a', 'text/plain')])
    expect(overflow.accepted).toEqual([])
    expect(overflow.errors).toEqual(['一次最多 20 个文件'])

    const heavy = file('heavy.pdf', new Uint8Array(8 * 1024 * 1024), 'application/pdf')
    const small = file('ok.txt', 'a', 'text/plain')
    const total = classifyIncoming([{ size: 20 * 1024 * 1024 }], [heavy, small])
    expect(total.errors).toEqual(['这些文件加起来超过 24 MB'])
    expect(total.accepted.map((item) => item.filename)).toEqual(['ok.txt'])
  })

  it('strips a path and control characters from the stored filename', () => {
    expect(safeFilename('C:\\Users\\me\\报告.pdf')).toBe('报告.pdf')
    expect(safeFilename('folder/hello\u0000.txt')).toBe('hello.txt')
    expect(safeFilename('   ')).toBe('文件')
  })
})

describe('message content blocks', () => {
  it('builds text and media blocks from SDK fields', async () => {
    const [attachment] = await readOutgoingFiles([file('note.txt', '你好', 'text/plain')])
    expect(attachment).toMatchObject({ filename: 'note.txt', mediaType: 'text/plain' })
    expect(attachment?.data).toBe(bytesToBase64(new TextEncoder().encode('你好')))
    expect(messageContentBlocks('看看', [attachment!])).toEqual([
      { type: 'text', text: '看看' },
      { type: 'media', media_type: 'text/plain', filename: 'note.txt', data: attachment?.data },
    ])
  })

  it('sends files without text as media blocks only', async () => {
    const [attachment] = await readOutgoingFiles([file('chart.png', new Uint8Array([137, 80, 78, 71]), 'image/png')])
    expect(messageContentBlocks('   ', [attachment!])).toEqual([
      { type: 'media', media_type: 'image/png', filename: 'chart.png', data: attachment?.data },
    ])
    expect(JSON.stringify(messageContentBlocks('', [attachment!]))).not.toContain('137,80')
  })
})

describe('retainUnmatchedPending', () => {
  it('hides a pending send once the same text and file count arrive', () => {
    const pending = [
      { id: '1', text: '看看', attachments: [{ name: 'chart.png' }] },
      { id: '2', text: '你好', attachments: [] },
    ]
    expect(retainUnmatchedPending([{ text: '看看', attachmentCount: 1 }], pending).map((item) => item.id)).toEqual(['2'])
  })
})
