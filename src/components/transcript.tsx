import { useEffect, useRef } from 'react'

import { parseSpawnMessage, type TimelineDraft, type TimelineItem } from '@/omnara'
import { outcomeLabel, toolDetail, toolTitle } from '@/ui/tools'

function parseArgs(args: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(args) as unknown
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    return value as Record<string, unknown>
  } catch {
    return null
  }
}

function ActivityBody({
  name,
  input,
  resultText,
  outcome,
}: {
  name: string
  input: Record<string, unknown> | null
  resultText: string
  outcome: 'running' | 'succeeded' | 'failed' | 'denied' | 'canceled'
}) {
  const detail = toolDetail(name, input)
  return (
    <div className="rounded-2xl bg-[#fff7ee] px-3 py-2 text-sm ring-1 ring-[#efd7b8]">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium text-[#8a4b16]">{toolTitle(name)}</p>
        <p className="text-xs text-[#a56a32]">{outcomeLabel(outcome)}</p>
      </div>
      {detail ? <p className="mt-1 line-clamp-3 font-mono text-xs leading-5 break-all text-[#6d5338]">{detail}</p> : null}
      {resultText && name !== 'ask_question' ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-[#8a4b16]">看看结果</summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-sans text-xs leading-5 text-[#4d3b2a]">
            {resultText}
          </pre>
        </details>
      ) : null}
    </div>
  )
}

export function Transcript({
  items,
  draft,
  pending,
  loading,
  error,
  onRetry,
}: {
  items: TimelineItem[]
  draft: TimelineDraft | null
  pending: string[]
  loading: boolean
  error: string | null
  onRetry: () => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)

  useEffect(() => {
    const el = scroller.current
    if (!el || !stick.current) return
    el.scrollTop = el.scrollHeight
  }, [items, draft, pending, loading])

  return (
    <div
      ref={scroller}
      className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8"
      onScroll={() => {
        const el = scroller.current
        if (!el) return
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96
      }}
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="正在读取对话">
            <div className="h-14 w-2/3 animate-pulse rounded-2xl bg-muted" />
            <div className="ml-auto h-12 w-1/2 animate-pulse rounded-2xl bg-muted" />
            <div className="h-20 w-4/5 animate-pulse rounded-2xl bg-muted" />
          </div>
        ) : null}
        {error ? (
          <div className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
            <p>{error}</p>
            <button type="button" className="mt-2 underline underline-offset-4" onClick={onRetry}>
              再试一次
            </button>
          </div>
        ) : null}
        {!loading && !error && items.length === 0 && pending.length === 0 && !draft ? (
          <p className="text-sm text-muted-foreground">说点什么，我就开始。</p>
        ) : null}
        {items.map((item) => {
          if (item.kind === 'note') {
            const label =
              item.note === 'stopped' ? '这一轮停下来了' : item.note === 'config' ? '能力更新了' : '你已经回复'
            return (
              <p key={item.id} className="py-1 text-center text-xs text-muted-foreground">
                {label}
              </p>
            )
          }
          if (item.kind === 'activity') {
            return (
              <ActivityBody
                key={item.id}
                name={item.toolName}
                input={item.input}
                resultText={item.resultText}
                outcome={item.outcome}
              />
            )
          }
          const spawn = item.role === 'user' ? parseSpawnMessage(item.text) : null
          if (spawn) {
            return (
              <div key={item.id} className="ml-auto max-w-[85%] rounded-2xl bg-secondary px-4 py-3 text-sm">
                <p className="font-medium">请了一位小助手：{spawn.name}</p>
                {spawn.role ? <p className="mt-1 text-muted-foreground">{spawn.role}</p> : null}
              </div>
            )
          }
          const mine = item.role === 'user'
          return (
            <div
              key={item.id}
              className={
                mine
                  ? 'ml-auto max-w-[85%] rounded-3xl rounded-br-lg bg-foreground px-4 py-3 text-sm leading-6 text-background'
                  : 'max-w-[90%] rounded-3xl rounded-bl-lg bg-card px-4 py-3 text-sm leading-6 shadow-sm ring-1 ring-foreground/10'
              }
            >
              <p className="whitespace-pre-wrap">{item.text}</p>
            </div>
          )
        })}
        {draft?.tools.map((tool) => (
          <ActivityBody
            key={tool.id || `${tool.blockIndex}`}
            name={tool.name}
            input={parseArgs(tool.args)}
            resultText=""
            outcome="running"
          />
        ))}
        {draft && (draft.text || draft.thinking) ? (
          <div className="max-w-[90%] rounded-3xl rounded-bl-lg bg-card px-4 py-3 text-sm leading-6 ring-1 ring-foreground/10" aria-live="polite">
            <p className="whitespace-pre-wrap">
              {draft.text || '正在想一想'}
              <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse bg-primary align-middle" />
            </p>
          </div>
        ) : null}
        {pending.map((text, index) => {
          const spawn = parseSpawnMessage(text)
          return (
            <div key={`${index}-${text.slice(0, 12)}`} className="ml-auto max-w-[85%] rounded-3xl bg-foreground/85 px-4 py-3 text-sm leading-6 text-background">
              {spawn ? `请了一位小助手：${spawn.name}` : text}
            </div>
          )
        })}
      </div>
    </div>
  )
}
