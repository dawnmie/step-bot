import { ChevronDown, FileText } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'

import { ArtifactCard } from '@/components/artifact-card'
import { MarkdownText } from '@/components/markdown-text'
import { messageSource, type ActorIndex } from '@/omnara/actors'
import { noticeChrome, type NoticeAgents } from '@/omnara/notices'
import type { AgentScope } from '@/omnara/agents'
import type { StepBotClient } from '@/omnara/client'
import type { PendingMessage } from '@/omnara/attachments'
import { parseSpawnMessage, type TimelineDraft, type TimelineItem } from '@/omnara'
import type { TimelineActivity } from '@/omnara/timeline'
import { useActorIndex } from '@/state/use-actor-index'
import { useNoticeAgents } from '@/state/use-notice-agents'
import { groupOutcome, groupTranscriptEntries, type ComputerCall } from '@/ui/computer'
import { outcomeLabel, toolDetail, toolTitle } from '@/ui/tools'

function ActivityBody({
  activity,
}: {
  activity: TimelineActivity
}) {
  const detail = toolDetail(activity.toolName, activity.input)
  return (
    <div className="rounded-2xl bg-[#f6f6f7] px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium text-neutral-700">{toolTitle(activity.toolName)}</p>
        <p className="text-xs text-neutral-400">{outcomeLabel(activity.outcome)}</p>
      </div>
      {detail ? <p className="mt-1 line-clamp-3 font-mono text-xs leading-5 break-all text-neutral-500">{detail}</p> : null}
      {activity.resultText && activity.toolName !== 'ask_question' ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-neutral-500">看看结果</summary>
          <div className="mt-2 max-h-60 overflow-auto text-neutral-700">
            <MarkdownText text={activity.resultText} />
          </div>
        </details>
      ) : null}
    </div>
  )
}

function ArtifactList({
  ids,
  client,
  scope,
  agentId,
}: {
  ids: string[]
  client: StepBotClient | null
  scope: AgentScope | null
  agentId: string | null
}) {
  if (ids.length === 0) return null
  return (
    <div className="mt-2 space-y-2">
      {ids.map((id) => (
        <ArtifactCard key={id} client={client} scope={scope} agentId={agentId} artifactId={id} />
      ))}
    </div>
  )
}

function ComputerGroup({
  calls,
  client,
  scope,
  agentId,
}: {
  calls: ComputerCall[]
  client: StepBotClient | null
  scope: AgentScope | null
  agentId: string | null
}) {
  const artifacts = calls.flatMap((call) => call.artifacts)
  const title = calls.length > 1 ? `使用电脑 · ${calls.length} 步` : '使用电脑'
  return (
    <div data-computer-group={calls.length} className="min-w-0 max-w-full overflow-hidden rounded-2xl bg-[#f6f6f7] px-3 py-2 text-sm">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-1.5 font-medium text-neutral-700">
            <ChevronDown className="size-3.5 shrink-0 text-neutral-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            {title}
          </span>
          <span className="text-xs text-neutral-400">{outcomeLabel(groupOutcome(calls))}</span>
        </summary>
        <div className="mt-2 space-y-2">
          {calls.map((call) => (
            <div key={call.id} className="min-w-0">
              <div className="overflow-x-auto">
                <p data-command className="w-max font-mono text-xs leading-5 whitespace-nowrap text-neutral-500">
                  {call.command || '正在写下命令…'}
                </p>
              </div>
              {call.resultText ? (
                <pre className="mt-1 max-h-36 overflow-auto font-mono text-xs leading-5 whitespace-pre-wrap text-neutral-600">
                  {call.resultText}
                </pre>
              ) : null}
              {calls.length > 1 && call.outcome !== 'succeeded' ? (
                <p className="text-[11px] text-neutral-400">{outcomeLabel(call.outcome)}</p>
              ) : null}
            </div>
          ))}
        </div>
      </details>
      <ArtifactList ids={artifacts} client={client} scope={scope} agentId={agentId} />
    </div>
  )
}

function SystemNotice({ label, text, markdown }: { label: string; text: string; markdown: boolean }) {
  return (
    <aside
      role="status"
      aria-label={label}
      className="mx-auto w-full max-w-md rounded-2xl border border-dashed border-amber-200 bg-amber-50/70 px-3 py-2"
    >
      <p className="text-[11px] font-medium text-amber-800/80">{label}</p>
      {text ? (
        <div className="mt-1 max-h-40 overflow-auto text-neutral-600">
          {markdown ? <MarkdownText text={text} compact /> : <p className="text-[13px] leading-5 whitespace-pre-wrap">{text}</p>}
        </div>
      ) : null}
    </aside>
  )
}

function AgentNotice({ name, subagentKey, text }: { name: string; subagentKey: string | null; text: string }) {
  return (
    <aside role="status" aria-label={name} data-agent-notice={name} className="min-w-0 rounded-2xl bg-[#f6f6f7] px-3 py-2 text-sm">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-1.5 font-medium text-neutral-700">
            <ChevronDown className="size-3.5 shrink-0 text-neutral-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            <span className="truncate">{name}</span>
          </span>
          {subagentKey ? <span className="shrink-0 font-mono text-xs text-neutral-400">{subagentKey}</span> : null}
        </summary>
        {text ? <p className="mt-2 text-[13px] leading-5 whitespace-pre-wrap text-neutral-600">{text}</p> : null}
      </details>
    </aside>
  )
}

export function Transcript({
  items,
  draft,
  pending,
  loading,
  error,
  onRetry,
  client,
  scope,
  agentId,
  userId,
  selfActorId,
  actorIndex,
  noticeAgents,
}: {
  items: TimelineItem[]
  draft: TimelineDraft | null
  pending: PendingMessage[]
  loading: boolean
  error: string | null
  onRetry: () => void
  client: StepBotClient | null
  scope: AgentScope | null
  agentId: string | null
  userId: string | null
  selfActorId?: string
  actorIndex?: ActorIndex
  noticeAgents?: NoticeAgents
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const actorIds = useMemo(
    () => items.flatMap((item) => (item.kind === 'message' && item.actorId ? [item.actorId] : [])),
    [items],
  )
  const liveActors = useActorIndex(
    actorIndex ? null : client,
    actorIndex ? null : scope,
    actorIndex ? null : userId,
    actorIds,
    actorIndex ? undefined : selfActorId,
  )
  const actors = actorIndex ?? liveActors
  const liveNoticeAgents = useNoticeAgents(noticeAgents ? null : client, noticeAgents ? null : scope, actors)
  const agents = noticeAgents ?? liveNoticeAgents
  const rows = useMemo(
    () =>
      groupTranscriptEntries([
        ...items.map((item) => ({ type: 'item' as const, item })),
        ...(draft?.tools ?? []).map((tool) => ({ type: 'draft' as const, tool })),
      ]),
    [draft?.tools, items],
  )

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
      <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-3">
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
        {rows.map((row) => {
          if (row.type === 'computers') {
            return (
              <ComputerGroup key={row.key} calls={row.calls} client={client} scope={scope} agentId={agentId} />
            )
          }
          if (row.type === 'activity') {
            return (
              <div key={row.key}>
                <ActivityBody activity={row.activity} />
                <ArtifactList ids={row.activity.artifacts} client={client} scope={scope} agentId={agentId} />
              </div>
            )
          }
          const item = row.item
          if (item.kind === 'note') {
            const label =
              item.note === 'stopped' ? '这一轮停下来了' : item.note === 'config' ? '能力更新了' : '你已经回复'
            return (
              <p key={item.id} className="py-1 text-center text-xs text-muted-foreground">
                {label}
              </p>
            )
          }
          if (item.kind === 'activity') return null
          const source = item.role === 'user' ? messageSource(item.actorId, actors, userId ?? '') : 'user'
          if (item.role === 'user' && source !== 'user') {
            const actor = item.actorId ? actors.byId[item.actorId] : undefined
            const chrome = noticeChrome(source, actor, agents)
            return (
              <div key={item.id}>
                {chrome.mode === 'agent' ? (
                  <AgentNotice name={chrome.name} subagentKey={chrome.subagentKey} text={item.text} />
                ) : (
                  <SystemNotice label={chrome.label} text={item.text} markdown={source === 'process'} />
                )}
                <ArtifactList ids={item.artifacts} client={client} scope={scope} agentId={agentId} />
              </div>
            )
          }
          const spawn = item.role === 'user' ? parseSpawnMessage(item.text) : null
          if (spawn) {
            return (
              <div key={item.id} className="ml-auto max-w-[85%] rounded-[22px] bg-[#f2f2f4] px-4 py-3 text-sm">
                <p className="font-medium">请了一位小助手：{spawn.name}</p>
                {spawn.role ? <p className="mt-1 text-muted-foreground">{spawn.role}</p> : null}
              </div>
            )
          }
          const mine = item.role === 'user'
          return (
            <div key={item.id} className={mine ? 'ml-auto flex w-full max-w-[85%] flex-col gap-2' : 'w-full min-w-0'}>
              {item.text ? (
                <div
                  className={
                    mine
                      ? 'rounded-[22px] bg-[#f2f2f4] px-4 py-3 text-sm leading-6 text-neutral-900'
                      : 'w-full min-w-0 text-neutral-900'
                  }
                >
                  {mine ? <p className="whitespace-pre-wrap">{item.text}</p> : <MarkdownText text={item.text} />}
                </div>
              ) : null}
              <ArtifactList ids={item.artifacts} client={client} scope={scope} agentId={agentId} />
            </div>
          )
        })}
        {draft && (draft.text || draft.thinking) ? (
          <div className="w-full min-w-0" aria-live="polite">
            {draft.text ? <MarkdownText text={draft.text} /> : <p className="text-sm text-neutral-400">正在想一想</p>}
            <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse bg-primary align-middle" />
          </div>
        ) : null}
        {pending.map((entry) => {
          const spawn = entry.attachments.length === 0 ? parseSpawnMessage(entry.text) : null
          return (
            <div key={entry.id} className="ml-auto max-w-[85%] rounded-[22px] bg-[#f2f2f4] px-4 py-3 text-sm leading-6 text-neutral-500">
              {entry.attachments.length > 0 ? (
                <ul className={entry.text ? 'mb-2 space-y-1' : 'space-y-1'}>
                  {entry.attachments.map((file, index) => (
                    <li key={`${entry.id}-${index}`} data-pending-file={file.name} className="flex items-center gap-1.5 text-xs text-neutral-600">
                      <FileText className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
                      <span className="truncate">{file.name}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {spawn ? `请了一位小助手：${spawn.name}` : entry.text ? <p className="whitespace-pre-wrap">{entry.text}</p> : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
