import type { CreateAgentInputContentBlock, InlineMediaContentBlock } from '@omnara/sdk'

import { StepBotError } from './errors'

/**
 * Limits from the create-agent-input contract: 20 inline media blocks,
 * 10 MiB decoded each, 24 MiB decoded across the submission.
 */
export const MAX_ATTACHMENTS = 20
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
export const MAX_ATTACHMENT_TOTAL_BYTES = 24 * 1024 * 1024

export const MEDIA_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'audio/wav',
  'audio/mpeg',
  'audio/mp4',
  'audio/flac',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'text/tab-separated-values',
  'text/x-iif',
  'application/msword',
  'application/rtf',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.apple.pages',
  'application/vnd.apple.keynote',
  'application/vnd.apple.iwork',
  'application/vnd.ms-powerpoint',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const satisfies readonly InlineMediaContentBlock['media_type'][]

export type MediaType = (typeof MEDIA_TYPES)[number]

const EXTENSION_MEDIA: Record<string, MediaType> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  flac: 'audio/flac',
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  iif: 'text/x-iif',
  doc: 'application/msword',
  rtf: 'application/rtf',
  odt: 'application/vnd.oasis.opendocument.text',
  pages: 'application/vnd.apple.pages',
  key: 'application/vnd.apple.keynote',
  iwork: 'application/vnd.apple.iwork',
  ppt: 'application/vnd.ms-powerpoint',
  xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

const TYPE_ALIASES: Record<string, MediaType> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/x-flac': 'audio/flac',
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'text/x-markdown': 'text/markdown',
}

const ACCEPTED = new Set<string>(MEDIA_TYPES)

export interface OutgoingAttachment {
  filename: string
  mediaType: MediaType
  data: string
}

export interface PendingAttachment {
  name: string
}

export interface PendingMessage {
  id: string
  text: string
  attachments: PendingAttachment[]
}

export interface ClassifiedFile {
  file: File
  filename: string
  mediaType: MediaType
  size: number
}

export function filePickerAccept(): string {
  const extensions = Object.keys(EXTENSION_MEDIA).map((extension) => `.${extension}`)
  return [...MEDIA_TYPES, ...extensions].join(',')
}

export function safeFilename(name: string): string {
  const slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'))
  const base = slash >= 0 ? name.slice(slash + 1) : name
  let cleaned = ''
  for (const char of base) {
    const code = char.codePointAt(0) ?? 0
    if (code < 32 || code === 127) continue
    cleaned += char
  }
  const clipped = [...cleaned.trim()].slice(0, 255).join('').trim()
  return clipped || '文件'
}

export function mediaTypeForFile(file: { name: string; type: string }): MediaType | null {
  const extension = extensionOf(safeFilename(file.name))
  const fromName = extension ? EXTENSION_MEDIA[extension] : undefined
  if (fromName) return fromName
  return canonicalType(file.type)
}

export function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`
  const megabytes = size / (1024 * 1024)
  return `${megabytes.toFixed(megabytes >= 10 ? 0 : 1)} MB`
}

export function classifyIncoming(existing: { size: number }[], incoming: File[]): { accepted: ClassifiedFile[]; errors: string[] } {
  const accepted: ClassifiedFile[] = []
  const errors: string[] = []
  let count = existing.length
  let total = existing.reduce((sum, file) => sum + file.size, 0)
  let reportedCount = false
  let reportedTotal = false

  for (const file of incoming) {
    const filename = safeFilename(file.name)
    const mediaType = mediaTypeForFile(file)
    if (!mediaType) {
      errors.push(`还不支持「${filename}」`)
      continue
    }
    if (file.size <= 0) {
      errors.push(`「${filename}」是空的，不能发送`)
      continue
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      errors.push(`「${filename}」超过 10 MB`)
      continue
    }
    if (count >= MAX_ATTACHMENTS) {
      if (!reportedCount) errors.push('一次最多 20 个文件')
      reportedCount = true
      continue
    }
    if (total + file.size > MAX_ATTACHMENT_TOTAL_BYTES) {
      if (!reportedTotal) errors.push('这些文件加起来超过 24 MB')
      reportedTotal = true
      continue
    }
    accepted.push({ file, filename, mediaType, size: file.size })
    count += 1
    total += file.size
  }

  return { accepted, errors }
}

export function messageContentBlocks(text: string, attachments: OutgoingAttachment[]): CreateAgentInputContentBlock[] {
  const blocks: CreateAgentInputContentBlock[] = []
  const trimmed = text.trim()
  if (trimmed) blocks.push({ type: 'text', text: trimmed })
  for (const attachment of attachments) {
    blocks.push({
      type: 'media',
      media_type: attachment.mediaType,
      filename: attachment.filename,
      data: attachment.data,
    })
  }
  return blocks
}

export async function readOutgoingFiles(files: File[]): Promise<OutgoingAttachment[]> {
  const { accepted, errors } = classifyIncoming([], files)
  if (errors.length > 0) throw new StepBotError('validation', errors[0] ?? '这些文件不能发送')
  const attachments: OutgoingAttachment[] = []
  let total = 0
  for (const file of accepted) {
    let bytes: Uint8Array
    try {
      bytes = new Uint8Array(await file.file.arrayBuffer())
    } catch {
      throw new StepBotError('validation', `没能读取「${file.filename}」`)
    }
    if (bytes.byteLength <= 0) throw new StepBotError('validation', `「${file.filename}」是空的，不能发送`)
    if (bytes.byteLength > MAX_ATTACHMENT_BYTES) throw new StepBotError('validation', `「${file.filename}」超过 10 MB`)
    total += bytes.byteLength
    if (total > MAX_ATTACHMENT_TOTAL_BYTES) throw new StepBotError('validation', '这些文件加起来超过 24 MB')
    attachments.push({
      filename: file.filename,
      mediaType: file.mediaType,
      data: bytesToBase64(bytes),
    })
  }
  return attachments
}

export function retainUnmatchedPending(
  delivered: { text: string; attachmentCount: number }[],
  pending: PendingMessage[],
): PendingMessage[] {
  const pool = delivered.map((item) => `${item.attachmentCount}\n${item.text}`)
  return pending.filter((entry) => {
    const key = `${entry.attachments.length}\n${entry.text}`
    const index = pool.indexOf(key)
    if (index === -1) return true
    pool.splice(index, 1)
    return false
  })
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf('.')
  if (dot <= 0 || dot === filename.length - 1) return ''
  return filename.slice(dot + 1).toLowerCase()
}

function canonicalType(value: string): MediaType | null {
  const lower = value.toLowerCase().split(';', 1)[0]?.trim() ?? ''
  if (!lower) return null
  if (ACCEPTED.has(lower)) return lower as MediaType
  return TYPE_ALIASES[lower] ?? null
}
