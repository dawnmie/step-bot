import { FileText, Paperclip, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { classifyIncoming, filePickerAccept, formatFileSize, type MediaType } from '@/omnara/attachments'

interface SelectedFile {
  id: string
  file: File
  filename: string
  mediaType: MediaType
  previewUrl: string | null
}

function revoke(file: SelectedFile) {
  if (file.previewUrl) URL.revokeObjectURL(file.previewUrl)
}

function hasFileDrag(data: DataTransfer | null): boolean {
  if (!data) return false
  const types = Array.from(data.types ?? [])
  return types.includes('Files') || (data.files?.length ?? 0) > 0
}

function filesFromClipboard(data: DataTransfer | null): File[] {
  if (!data) return []
  const listed = Array.from(data.files ?? [])
  if (listed.length > 0) return listed
  const picked: File[] = []
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (file) picked.push(file)
  }
  return picked
}

export function Composer({
  disabled,
  busy,
  sending,
  placeholder,
  onSend,
  onStop,
}: {
  disabled: boolean
  busy: boolean
  sending: boolean
  placeholder: string
  onSend: (text: string, files: File[]) => void | Promise<void>
  onStop: () => void
}) {
  const [value, setValue] = useState('')
  const [files, setFiles] = useState<SelectedFile[]>([])
  const [error, setError] = useState<string | null>(null)
  const [dragDepth, setDragDepth] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<SelectedFile[]>([])
  const mounted = useRef(true)
  const lock = useRef(false)
  const pendingSend = sending || submitting
  const locked = disabled || pendingSend
  const canSend = value.trim().length > 0 || files.length > 0

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      for (const file of filesRef.current) revoke(file)
    }
  }, [])

  function replaceFiles(next: SelectedFile[]) {
    filesRef.current = next
    setFiles(next)
  }

  function addFiles(list: FileList | File[] | null) {
    const incoming = list ? Array.from(list) : []
    if (incoming.length === 0 || locked) return
    const { accepted, errors } = classifyIncoming(
      filesRef.current.map((item) => ({ size: item.file.size })),
      incoming,
    )
    setError(errors.length > 0 ? errors.join('\n') : null)
    if (accepted.length === 0) return
    replaceFiles([
      ...filesRef.current,
      ...accepted.map((item) => ({
        id: crypto.randomUUID(),
        file: item.file,
        filename: item.filename,
        mediaType: item.mediaType,
        previewUrl: item.mediaType.startsWith('image/') ? URL.createObjectURL(item.file) : null,
      })),
    ])
  }

  function removeFile(id: string) {
    const target = filesRef.current.find((item) => item.id === id)
    if (target) revoke(target)
    replaceFiles(filesRef.current.filter((item) => item.id !== id))
    setError(null)
  }

  async function submit() {
    if (lock.current || locked) return
    const text = value.trim()
    const snapshot = filesRef.current
    if (!text && snapshot.length === 0) return
    const { errors } = classifyIncoming([], snapshot.map((item) => item.file))
    if (errors.length > 0) {
      setError(errors.join('\n'))
      return
    }
    lock.current = true
    setSubmitting(true)
    setValue('')
    replaceFiles([])
    setError(null)
    setDragDepth(0)
    try {
      await onSend(text, snapshot.map((item) => item.file))
      for (const file of snapshot) revoke(file)
    } catch {
      if (mounted.current) {
        setValue(text)
        replaceFiles(snapshot)
      } else {
        for (const file of snapshot) revoke(file)
      }
    } finally {
      lock.current = false
      if (mounted.current) setSubmitting(false)
    }
  }

  return (
    <form
      className={`rounded-[28px] bg-[#f3f3f5] px-3 py-2 ${dragDepth > 0 ? 'ring-2 ring-neutral-300' : ''}`}
      data-dragging={dragDepth > 0 ? 'true' : 'false'}
      aria-busy={locked}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      onDragEnter={(event) => {
        if (locked || !hasFileDrag(event.dataTransfer)) return
        event.preventDefault()
        setDragDepth((depth) => depth + 1)
      }}
      onDragLeave={() => setDragDepth((depth) => Math.max(0, depth - 1))}
      onDragOver={(event) => {
        if (locked || !hasFileDrag(event.dataTransfer)) return
        event.preventDefault()
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragDepth(0)
        if (!locked) addFiles(event.dataTransfer?.files ?? null)
      }}
    >
      {dragDepth > 0 ? <p className="px-1 pt-1 text-xs text-neutral-400">松开即可添加</p> : null}
      {files.length > 0 ? (
        <ul className="flex flex-wrap gap-2 px-1 pt-1">
          {files.map((file) => (
            <li key={file.id} data-composer-file={file.filename} className="flex max-w-full items-center gap-2 rounded-2xl bg-white py-1 pr-1 pl-1.5">
              {file.previewUrl ? (
                <img src={file.previewUrl} alt="" className="size-8 rounded-xl object-cover" />
              ) : (
                <span className="flex size-8 items-center justify-center rounded-xl bg-[#f6f6f7] text-neutral-400">
                  <FileText className="size-4" aria-hidden="true" />
                </span>
              )}
              <span className="min-w-0">
                <span className="block max-w-36 truncate text-xs text-neutral-800">{file.filename}</span>
                <span className="block text-[11px] text-neutral-400">{formatFileSize(file.file.size)}</span>
              </span>
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-full text-neutral-400 hover:bg-[#f3f3f5] hover:text-neutral-700"
                aria-label={`移除 ${file.filename}`}
                onClick={() => removeFile(file.id)}
                disabled={locked}
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="px-1 pt-1 text-xs leading-5 whitespace-pre-line text-red-600">
          {error}
        </p>
      ) : null}
      <Textarea
        value={value}
        disabled={locked}
        placeholder={placeholder}
        className="max-h-32 min-h-10 resize-none border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
        onChange={(event) => setValue(event.target.value)}
        onPaste={(event) => {
          const pasted = filesFromClipboard(event.clipboardData)
          if (pasted.length === 0) return
          event.preventDefault()
          addFiles(pasted)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            void submit()
          }
        }}
      />
      <div className="flex items-center gap-2 px-1 pb-1">
        <button
          type="button"
          className="flex size-9 items-center justify-center rounded-full text-neutral-500 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-800/35 disabled:opacity-40"
          aria-label="添加文件"
          disabled={locked}
          onClick={() => inputRef.current?.click()}
        >
          <Paperclip className="size-4" aria-hidden="true" />
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={filePickerAccept()}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          disabled={locked}
          onChange={(event) => {
            addFiles(event.target.files)
            event.target.value = ''
          }}
        />
        {pendingSend ? <span className="text-xs text-neutral-400">正在发送…</span> : null}
        <div className="ml-auto flex items-center gap-2">
          {busy ? (
            <Button type="button" variant="outline" className="h-9 rounded-full bg-white" onClick={onStop}>
              停一下
            </Button>
          ) : null}
          <Button type="submit" className="h-9 rounded-full px-4" disabled={locked || !canSend}>
            {pendingSend ? '发送中' : '发送'}
          </Button>
        </div>
      </div>
    </form>
  )
}
