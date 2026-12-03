import { sdk, type Artifact } from '@omnara/sdk'
import { Download, Eye, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { AgentScope } from '@/omnara/agents'
import type { StepBotClient } from '@/omnara/client'

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10 * 1024 ? 1 : 0)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function typeLabel(contentType: string | undefined): string {
  if (!contentType) return '文件'
  if (contentType === 'application/pdf') return 'PDF'
  if (contentType.includes('wordprocessingml')) return 'Word'
  if (contentType === 'text/markdown') return 'Markdown'
  if (contentType.startsWith('image/')) return '图片'
  if (contentType.startsWith('text/')) return '文本'
  return '文件'
}

function fileName(artifact: Artifact | null, artifactId: string): string {
  const name = artifact?.filename?.trim()
  if (name) return name
  return `文件-${artifactId.slice(-6)}`
}

function artifactPath(scope: AgentScope, agentId: string, artifactId: string) {
  return { orgID: scope.orgId, projectID: scope.projectId, agentID: agentId, artifactID: artifactId }
}

async function loadBytes(client: StepBotClient, scope: AgentScope, agentId: string, artifactId: string, contentType?: string) {
  const content = await sdk.getArtifactContent({ client, path: artifactPath(scope, agentId, artifactId) })
  const raw = content.data
  const blob = raw instanceof Blob ? raw : new Blob([raw])
  if (contentType && blob.type !== contentType) return new Blob([blob], { type: contentType })
  return blob
}

export function ArtifactCard({
  client,
  scope,
  agentId,
  artifactId,
}: {
  client: StepBotClient | null
  scope: AgentScope | null
  agentId: string | null
  artifactId: string
}) {
  const [artifact, setArtifact] = useState<Artifact | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [textPreview, setTextPreview] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const contentType = artifact?.content_type
  const image = contentType ? IMAGE_TYPES.has(contentType) : false
  const textLike = Boolean(contentType?.startsWith('text/'))
  const pdf = contentType === 'application/pdf'
  const ready = Boolean(client && scope && agentId)
  const orgId = scope?.orgId ?? ''
  const projectId = scope?.projectId ?? ''
  const requestKey = `${orgId}|${projectId}|${agentId ?? ''}|${artifactId}|${attempt}`
  const [seenKey, setSeenKey] = useState(requestKey)
  if (seenKey !== requestKey) {
    setSeenKey(requestKey)
    setArtifact(null)
    setPreviewUrl(null)
    setTextPreview(null)
    setBlob(null)
    setError(null)
  }

  useEffect(() => {
    if (!client || !orgId || !projectId || !agentId) return
    const activeScope = { orgId, projectId }
    let cancelled = false
    let objectUrl: string | undefined
    void sdk
      .getArtifact({ client, path: artifactPath(activeScope, agentId, artifactId) })
      .then(async (meta) => {
        if (cancelled) return
        setArtifact(meta.data)
        const type = meta.data.content_type ?? ''
        const size = meta.data.size_bytes ?? 0
        if (!IMAGE_TYPES.has(type) || size > 8 * 1024 * 1024) return
        const next = await loadBytes(client, activeScope, agentId, artifactId, type)
        if (cancelled) return
        objectUrl = URL.createObjectURL(next)
        setBlob(next)
        setPreviewUrl(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setError('没能打开这个文件')
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [agentId, artifactId, attempt, client, orgId, projectId])

  async function ensureFile(): Promise<{ blob: Blob; artifact: Artifact } | null> {
    if (blob && artifact) return { blob, artifact }
    if (!client || !orgId || !projectId || !agentId) return null
    setBusy(true)
    try {
      const scope = { orgId, projectId }
      const meta =
        artifact ??
        (await sdk.getArtifact({ client, path: artifactPath(scope, agentId, artifactId) })).data
      const next = blob ?? (await loadBytes(client, scope, agentId, artifactId, meta.content_type))
      setArtifact(meta)
      setBlob(next)
      setError(null)
      return { blob: next, artifact: meta }
    } catch {
      setError('没能打开这个文件')
      return null
    } finally {
      setBusy(false)
    }
  }

  async function preview() {
    const file = await ensureFile()
    if (!file) return
    const type = file.artifact.content_type ?? ''
    if (type.startsWith('text/')) {
      setTextPreview((await file.blob.text()).slice(0, 4000))
      return
    }
    const url = URL.createObjectURL(file.blob)
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current)
      return url
    })
    if (type === 'application/pdf' || IMAGE_TYPES.has(type)) {
      const link = document.createElement('a')
      link.href = url
      link.target = '_blank'
      link.rel = 'noopener'
      link.click()
    }
  }

  async function download() {
    const file = await ensureFile()
    if (!file) return
    const url = URL.createObjectURL(file.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName(file.artifact, artifactId)
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const name = fileName(artifact, artifactId)
  const detail = artifact
    ? `${typeLabel(contentType)}${artifact.size_bytes != null ? ` · ${formatBytes(artifact.size_bytes)}` : ''}`
    : error
      ? error
      : ready
        ? '正在读取'
        : '暂时不能下载'

  return (
    <article data-artifact-id={artifactId} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      {previewUrl && image ? (
        <img src={previewUrl} alt={name} className="max-h-64 w-full bg-[#f6f6f7] object-contain" />
      ) : (
        <div className="flex h-16 items-center justify-center bg-[#fafafa] text-neutral-300">
          <FileText className="size-6" aria-hidden="true" />
        </div>
      )}
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-neutral-800">{artifact ? name : '文件'}</p>
          <p className="truncate text-xs text-neutral-400">{detail}</p>
        </div>
        {textLike || pdf ? (
          <button
            type="button"
            className="inline-flex h-8 items-center gap-1 rounded-full border border-neutral-200 px-2.5 text-xs text-neutral-600 disabled:opacity-40"
            onClick={() => void preview()}
            disabled={!ready || busy}
          >
            <Eye className="size-3.5" aria-hidden="true" />
            预览
          </button>
        ) : null}
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1 rounded-full bg-neutral-900 px-2.5 text-xs text-white disabled:opacity-40"
          onClick={() => void download()}
          disabled={!ready || busy}
        >
          <Download className="size-3.5" aria-hidden="true" />
          下载
        </button>
        {error ? (
          <button type="button" className="text-xs text-neutral-400 underline" onClick={() => setAttempt((value) => value + 1)}>
            重试
          </button>
        ) : null}
      </div>
      {textPreview ? (
        <pre className="max-h-48 overflow-auto border-t border-neutral-100 px-3 py-2 font-mono text-xs leading-5 whitespace-pre-wrap text-neutral-600">
          {textPreview}
        </pre>
      ) : null}
    </article>
  )
}
