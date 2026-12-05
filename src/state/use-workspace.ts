import type { InteractionAnswer } from '@omnara/sdk'
import { useEffect, useMemo, useRef, useState } from 'react'

import { findSelfActorId } from '@/omnara/actors'
import { readOutgoingFiles, retainUnmatchedPending, type PendingAttachment, type PendingMessage } from '@/omnara/attachments'
import {
  archiveConversation,
  buildSpawnMessage,
  connectAccount,
  createStepBotClient,
  emptyTimeline,
  followAgent,
  getAgentSummary,
  loadEventsAfter,
  lastSequence,
  LaunchDeliveryError,
  launchConversation,
  listConversations,
  listOpenInteractions,
  listProjectsForOrg,
  listSubagents,
  loadHistory,
  resolveInteraction,
  sendMessage,
  stopAgent,
  toStepBotError,
  type AccountSession,
  type AgentSummary,
  type PendingInteraction,
  type TimelineState,
} from '@/omnara'
import {
  readScopePreference,
  writeLastAgent,
  writePreview,
  writeScopePreference,
  writeSubagentRole,
} from '@/omnara/browser-store'
import { applyTimelineFrame } from '@/omnara/timeline'
import { parseSpawnMessage } from '@/omnara/spawn'

function latestHomeId(map: Record<string, AgentSummary>, selectedAgent?: AgentSummary) {
  if (selectedAgent?.parentId) return selectedAgent.parentId
  if (selectedAgent && !selectedAgent.parentId) return selectedAgent.id
  const tops = Object.values(map)
    .filter((agent) => !agent.parentId && !agent.archived)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return tops[0]?.id ?? null
}

function wait(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(true), ms)
    const onAbort = () => {
      clearTimeout(timer)
      resolve(false)
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

function visiblePending(timeline: TimelineState, pending: PendingMessage[]): PendingMessage[] {
  return retainUnmatchedPending(
    timeline.items.flatMap((item) =>
      item.kind === 'message' && item.role === 'user' ? [{ text: item.text, attachmentCount: item.artifacts.length }] : [],
    ),
    pending,
  )
}

export function useWorkspace(token: string, onInvalid: (message: string) => void) {
  const client = useMemo(() => createStepBotClient(token), [token])
  const onInvalidRef = useRef(onInvalid)
  const rosterRef = useRef<Record<string, AgentSummary>>({})

  useEffect(() => {
    onInvalidRef.current = onInvalid
  }, [onInvalid])

  const [account, setAccount] = useState<AccountSession | null>(null)
  const [booting, setBooting] = useState(true)
  const [bootError, setBootError] = useState<string | null>(null)
  const [bootEpoch, setBootEpoch] = useState(0)
  const [roster, setRoster] = useState<Record<string, AgentSummary>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [timeline, setTimeline] = useState<TimelineState>(emptyTimeline())
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [live, setLive] = useState<'off' | 'live' | 'reconnecting'>('off')
  const [streamError, setStreamError] = useState<string | null>(null)
  const [streamEpoch, setStreamEpoch] = useState(0)
  const [interactions, setInteractions] = useState<PendingInteraction[]>([])
  const [banner, setBanner] = useState<string | null>(null)
  const [pendingByAgent, setPendingByAgent] = useState<Record<string, PendingMessage[]>>({})
  const [draftPending, setDraftPending] = useState<PendingMessage[]>([])
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const [inviting, setInviting] = useState<string | null>(null)
  const [selfActorId, setSelfActorId] = useState<string | undefined>()
  const inviteAbort = useRef<AbortController | null>(null)
  const timelineRef = useRef(timeline)

  useEffect(() => {
    timelineRef.current = timeline
  }, [timeline])

  useEffect(() => {
    rosterRef.current = roster
  }, [roster])

  function explain(error: unknown): string {
    const mapped = toStepBotError(error)
    if (mapped.code === 'unauthorized') onInvalidRef.current(mapped.message)
    return mapped.message
  }

  function merge(agents: AgentSummary[]) {
    setRoster((prev) => {
      const next = { ...prev }
      for (const agent of agents) next[agent.id] = agent
      return next
    })
  }

  function scopeOf(session: AccountSession) {
    return { orgId: session.orgId, projectId: session.projectId }
  }

  useEffect(() => {
    return () => inviteAbort.current?.abort()
  }, [])

  useEffect(() => {
    let cancelled = false
    setBooting(true)
    setBootError(null)
    ;(async () => {
      try {
        const session = await connectAccount(client, readScopePreference() ?? undefined)
        if (cancelled) return
        writeScopePreference({ orgId: session.orgId, projectId: session.projectId })
        setAccount(session)
        try {
          const conversations = await listConversations(client, scopeOf(session))
          if (cancelled) return
          merge(conversations)
        } catch (error) {
          if (!cancelled) setBanner(explain(error))
        }
      } catch (error) {
        if (!cancelled) setBootError(explain(error))
      } finally {
        if (!cancelled) setBooting(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [client, bootEpoch])

  useEffect(() => {
    if (!account) return
    const scope = scopeOf(account)
    const timer = window.setInterval(() => {
      void listConversations(client, scope)
        .then((conversations) => merge(conversations))
        .catch(() => undefined)
    }, 20_000)
    return () => window.clearInterval(timer)
  }, [account, client])

  const selected = selectedId ? roster[selectedId] : undefined
  const rootId = latestHomeId(roster, selected)

  useEffect(() => {
    if (!account || !rootId) return
    const scope = scopeOf(account)
    let cancelled = false
    const load = () => {
      void listSubagents(client, scope, rootId)
        .then((kids) => {
          if (!cancelled) merge(kids)
        })
        .catch(() => undefined)
    }
    load()
    const timer = window.setInterval(load, 8_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [account, client, rootId])

  useEffect(() => {
    if (!account || !selectedId) return
    const scope = scopeOf(account)
    const agentId = selectedId
    const timer = window.setInterval(() => {
      void getAgentSummary(client, scope, agentId)
        .then((agent) => merge([agent]))
        .catch(() => undefined)
    }, 8_000)
    return () => window.clearInterval(timer)
  }, [account, client, selectedId])

  useEffect(() => {
    if (!account) return
    writeLastAgent(account.projectId, selectedId)
  }, [account, selectedId])

  useEffect(() => {
    if (!account) return
    let cancelled = false
    void findSelfActorId(client, { orgId: account.orgId, projectId: account.projectId }, account.user.id)
      .then((id) => {
        if (!cancelled) setSelfActorId(id)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [account, client])

  const resolvedSelfActorId = selfActorId ?? account?.selfActorId

  useEffect(() => {
    if (!selectedId) return
    const last = [...timeline.items].reverse().find((item) => {
      if (item.kind !== 'message' || !item.text.trim()) return false
      if (item.role === 'assistant') return true
      return !item.actorId || item.actorId === resolvedSelfActorId
    })
    if (!last || last.kind !== 'message') return
    const spawn = parseSpawnMessage(last.text)
    const text = (spawn ? `请了一位小助手：${spawn.name}` : last.text).replace(/\s+/g, ' ').trim()
    if (text) writePreview(selectedId, text.slice(0, 72))
  }, [resolvedSelfActorId, selectedId, timeline])

  useEffect(() => {
    if (!account || !selectedId) {
      setTimeline(emptyTimeline())
      setLive('off')
      setHistoryLoading(false)
      setHistoryError(null)
      setStreamError(null)
      setInteractions([])
      return
    }

    const scope = scopeOf(account)
    const agentId = selectedId
    const ac = new AbortController()
    let cancelled = false
    let loaded = false
    setTimeline(emptyTimeline())
    setHistoryLoading(true)
    setHistoryError(null)
    setStreamError(null)
    setLive('off')
    setInteractions([])

    const refreshInteractions = () => {
      const includeSubagents = !rosterRef.current[agentId]?.parentId
      void listOpenInteractions(client, scope, agentId, includeSubagents)
        .then((items) => {
          if (!cancelled) setInteractions(items)
        })
        .catch(() => undefined)
    }

    ;(async () => {
      try {
        const history = await loadHistory(client, scope, agentId)
        if (cancelled) return
        loaded = true
        timelineRef.current = history
        setTimeline(history)
        setHistoryLoading(false)
        refreshInteractions()
        const pullNewEvents = async () => {
          if (cancelled) return
          const frames = await loadEventsAfter(client, scope, agentId, lastSequence(timelineRef.current))
          if (cancelled || frames.length === 0) return
          setTimeline((prev) => {
            let next = prev
            for (const frame of frames) next = applyTimelineFrame(next, frame)
            timelineRef.current = next
            return next
          })
        }
        const eventPoll = window.setInterval(() => {
          void pullNewEvents().catch(() => undefined)
        }, 800)
        ac.signal.addEventListener('abort', () => window.clearInterval(eventPoll))
        await followAgent(client, scope, agentId, lastSequence(history), ac.signal, {
          onFrame: (frame) => {
            if (cancelled) return
            setTimeline((prev) => {
              const next = applyTimelineFrame(prev, frame)
              timelineRef.current = next
              return next
            })
            if (frame.tool_call_id && frame.interaction_update) refreshInteractions()
          },
          onConnection: (state) => {
            if (cancelled) return
            if (state.state === 'reconnecting') {
              setLive('reconnecting')
              setTimeline((prev) => ({ ...prev, draft: null }))
            } else {
              setLive('live')
            }
          },
        })
      } catch (error) {
        if (cancelled || ac.signal.aborted) return
        const message = explain(error)
        if (!loaded) {
          setHistoryError(message)
          setHistoryLoading(false)
        } else {
          setStreamError(message)
        }
      }
    })()

    const poll = window.setInterval(refreshInteractions, 20_000)
    return () => {
      cancelled = true
      ac.abort()
      window.clearInterval(poll)
    }
  }, [account, client, selectedId, streamEpoch])

  async function reloadScope(session: AccountSession) {
    writeScopePreference({ orgId: session.orgId, projectId: session.projectId })
    setSelfActorId(undefined)
    setAccount({ ...session, selfActorId: undefined })
    setRoster({})
    setSelectedId(null)
    setTimeline(emptyTimeline())
    const conversations = await listConversations(client, scopeOf(session))
    merge(conversations)
  }

  async function chooseOrg(orgId: string) {
    if (!account || orgId === account.orgId) return
    try {
      const projects = await listProjectsForOrg(client, orgId)
      await reloadScope({ ...account, orgId, projects, projectId: projects[0].id })
    } catch (error) {
      setBanner(explain(error))
    }
  }

  async function chooseProject(projectId: string) {
    if (!account || projectId === account.projectId) return
    try {
      await reloadScope({ ...account, projectId })
    } catch (error) {
      setBanner(explain(error))
    }
  }

  function pushPending(agentKey: string, text: string, attachments: PendingAttachment[] = []): string {
    const entry: PendingMessage = { id: crypto.randomUUID(), text, attachments }
    if (agentKey === 'draft') {
      setDraftPending((prev) => [...prev, entry])
      return entry.id
    }
    setPendingByAgent((prev) => ({ ...prev, [agentKey]: [...(prev[agentKey] ?? []), entry] }))
    return entry.id
  }

  function dropPending(agentKey: string, id: string) {
    if (agentKey === 'draft') {
      setDraftPending((prev) => prev.filter((entry) => entry.id !== id))
      return
    }
    setPendingByAgent((prev) => ({
      ...prev,
      [agentKey]: (prev[agentKey] ?? []).filter((entry) => entry.id !== id),
    }))
  }

  async function send(text: string, files: File[] = []) {
    const trimmed = text.trim()
    if ((!trimmed && files.length === 0) || !account || sendingRef.current) return
    const current = selectedId ? roster[selectedId] : undefined
    if (current?.archived) return
    sendingRef.current = true
    setSending(true)
    setBanner(null)
    const pendingKey = selectedId ?? 'draft'
    const pendingId = pushPending(
      pendingKey,
      trimmed,
      files.map((file) => ({ name: file.name.trim() || '文件' })),
    )
    try {
      const attachments = await readOutgoingFiles(files)
      if (!selectedId) {
        const created = await launchConversation(client, scopeOf(account), trimmed, undefined, attachments)
        merge([created])
        dropPending('draft', pendingId)
        pushPending(
          created.id,
          trimmed,
          attachments.map((file) => ({ name: file.filename })),
        )
        setSelectedId(created.id)
      } else {
        await sendMessage(client, scopeOf(account), selectedId, trimmed, attachments)
      }
    } catch (error) {
      if (error instanceof LaunchDeliveryError) {
        merge([error.agent])
        dropPending('draft', pendingId)
        setSelectedId(error.agent.id)
      } else {
        dropPending(pendingKey, pendingId)
      }
      setBanner(explain(error))
      throw error
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  async function stop() {
    if (!account || !selectedId) return
    try {
      await stopAgent(client, scopeOf(account), selectedId)
    } catch (error) {
      setBanner(explain(error))
    }
  }

  async function archive(agentId: string) {
    if (!account) return
    try {
      const updated = await archiveConversation(client, scopeOf(account), agentId)
      merge([updated])
    } catch (error) {
      setBanner(explain(error))
    }
  }

  async function invite(name: string, role: string) {
    if (!account || inviting) return
    const safeName = name.trim()
    if (!safeName) return
    inviteAbort.current?.abort()
    const ac = new AbortController()
    inviteAbort.current = ac
    setInviting(safeName)
    setBanner(null)
    let parentId = latestHomeId(rosterRef.current)
    try {
      if (!parentId) {
        const createdHome = await launchConversation(
          client,
          scopeOf(account),
          '你好。我准备请小助手一起做事。',
          'Step Bot',
        )
        merge([createdHome])
        parentId = createdHome.id
      }
      const before = new Set(
        Object.values(rosterRef.current)
          .filter((agent) => agent.parentId === parentId)
          .map((agent) => agent.id),
      )
      const message = buildSpawnMessage(safeName, role)
      pushPending(parentId, message)
      await sendMessage(client, scopeOf(account), parentId, message)
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const keepGoing = await wait(2_000, ac.signal)
        if (!keepGoing) return
        const kids = await listSubagents(client, scopeOf(account), parentId)
        merge(kids)
        const created =
          kids.find((agent) => !before.has(agent.id) && agent.name === safeName) ??
          kids.find((agent) => !before.has(agent.id))
        if (created) {
          writeSubagentRole(created.id, role.trim())
          setSelectedId(created.id)
          return
        }
      }
      setBanner('主助手还没有派出小助手。回到主对话看看它怎么说，然后可以再试一次。')
    } catch (error) {
      if (!ac.signal.aborted) {
        setBanner(explain(error))
      }
    } finally {
      if (inviteAbort.current === ac) {
        inviteAbort.current = null
        setInviting(null)
      }
    }
  }

  async function answer(interaction: PendingInteraction, answers: InteractionAnswer[]) {
    if (!account) return
    await resolveInteraction(client, scopeOf(account), interaction, answers).catch((error: unknown) => {
      throw new Error(explain(error))
    })
    setInteractions((prev) => prev.filter((item) => item.id !== interaction.id))
  }

  const conversations = Object.values(roster)
    .filter((agent) => !agent.parentId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  const children = rootId
    ? Object.values(roster)
        .filter((agent) => agent.parentId === rootId && !agent.archived)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    : []
  const pending = selectedId ? visiblePending(timeline, pendingByAgent[selectedId] ?? []) : draftPending

  return {
    account,
    client,
    selfActorId: resolvedSelfActorId,
    booting,
    bootError,
    retryBoot: () => setBootEpoch((value) => value + 1),
    selectedId,
    home: conversations.find((agent) => !agent.archived) ?? null,
    conversations,
    children,
    selected: selected ?? null,
    root: rootId ? roster[rootId] ?? null : null,
    select: setSelectedId,
    timeline,
    historyLoading,
    historyError,
    live,
    streamError,
    retryStream: () => setStreamEpoch((value) => value + 1),
    interactions,
    banner,
    clearBanner: () => setBanner(null),
    pending,
    sending,
    inviting,
    send,
    stop,
    archive,
    invite,
    answer,
    chooseOrg,
    chooseProject,
  }
}
