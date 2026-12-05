import { useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Composer } from '@/components/composer'
import { CreateAgentScreen } from '@/components/create-agent-screen'
import { HomeScreen, type HomeRow } from '@/components/home-screen'
import { InteractionCard } from '@/components/interaction-card'
import { FaceTile, StepMascot } from '@/components/mascot'
import { SettingsScreen } from '@/components/settings-dialog'
import { Transcript } from '@/components/transcript'
import { readPreview, readSubagentRole } from '@/omnara/browser-store'
import { activityLabel, faceColor, formatClock } from '@/ui/format'
import { useWorkspace } from '@/state/use-workspace'
import type { AgentSummary } from '@/omnara'

export function WorkspaceScreen({
  token,
  onReplace,
  onSignOut,
  onInvalid,
}: {
  token: string
  onReplace: (token: string) => void
  onSignOut: () => void
  onInvalid: (message: string) => void
}) {
  const workspace = useWorkspace(token, onInvalid)
  const [pane, setPane] = useState<'home' | 'create' | 'settings' | 'draft'>('home')
  const [confirmEnd, setConfirmEnd] = useState(false)

  const rows = useMemo(() => {
    const homeId = workspace.home?.id
    const extras = workspace.conversations.filter((agent) => agent.id !== homeId && !agent.archived)
    return [...workspace.children, ...extras].map(toRow)
  }, [workspace.children, workspace.conversations, workspace.home?.id])

  if (workspace.booting) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col items-center justify-center bg-white">
        <StepMascot className="size-20" />
        <p className="mt-4 text-sm text-neutral-400">正在开门…</p>
      </main>
    )
  }

  if (workspace.bootError || !workspace.account) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col items-center justify-center gap-4 bg-white px-6 text-center">
        <StepMascot className="size-20" />
        <h1 className="text-xl font-medium">没能连上</h1>
        <p className="text-sm leading-6 text-neutral-400">{workspace.bootError}</p>
        <Button type="button" className="h-11 rounded-full px-6" onClick={workspace.retryBoot}>
          再试一次
        </Button>
        <Button type="button" variant="outline" className="h-11 rounded-full px-6" onClick={onSignOut}>
          换一把密钥
        </Button>
      </main>
    )
  }

  const selected = workspace.selected
  if (selected) {
    const title = selected.parentId ? selected.name : 'Step Bot'
    return (
      <div className="mx-auto flex h-dvh w-full max-w-[440px] flex-col bg-white">
        <header className="flex items-center gap-2 px-3 pt-3 pb-2">
          <button
            type="button"
            className="flex size-11 items-center justify-center rounded-full border border-neutral-200"
            onClick={() => {
              setConfirmEnd(false)
              workspace.select(null)
              setPane('home')
            }}
            aria-label="返回"
          >
            <ChevronLeft className="size-5" />
          </button>
          {selected.parentId ? (
            <FaceTile color={faceColor(selected.id)} className="size-10 rounded-2xl" />
          ) : (
            <StepMascot className="size-10" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[16px] font-medium">{title}</h1>
            <p className="text-[12px] text-neutral-400">
              {activityLabel(selected.activity, selected.archived)}
              {workspace.live === 'reconnecting' ? ' · 正在重新连接' : ''}
            </p>
          </div>
          {selected.parentId && !selected.archived ? (
            <button type="button" className="px-2 text-sm text-neutral-400" onClick={() => setConfirmEnd(true)}>
              结束
            </button>
          ) : null}
        </header>
        {confirmEnd ? (
          <div className="mx-4 mb-2 flex items-center justify-between rounded-2xl bg-[#f6f6f7] px-3 py-2 text-sm">
            <span>结束这位小助手？</span>
            <span className="flex gap-3">
              <button type="button" className="text-neutral-400" onClick={() => setConfirmEnd(false)}>
                先留着
              </button>
              <button
                type="button"
                onClick={() => {
                  void workspace.archive(selected.id)
                  setConfirmEnd(false)
                  workspace.select(null)
                  setPane('home')
                }}
              >
                结束
              </button>
            </span>
          </div>
        ) : null}
        <Transcript
          items={workspace.timeline.items}
          draft={workspace.timeline.draft}
          pending={workspace.pending}
          loading={workspace.historyLoading}
          error={workspace.historyError}
          onRetry={workspace.retryStream}
          client={workspace.client}
          scope={{ orgId: workspace.account.orgId, projectId: workspace.account.projectId }}
          agentId={selected.id}
          userId={workspace.account.user.id}
          selfActorId={workspace.selfActorId}
        />
        <div className="space-y-3 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {workspace.banner ? <Notice text={workspace.banner} onClose={workspace.clearBanner} /> : null}
          {workspace.streamError ? (
            <div className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-600" role="alert">
              <p>{workspace.streamError}</p>
              <button type="button" className="mt-1 underline underline-offset-4" onClick={workspace.retryStream}>
                重新连接
              </button>
            </div>
          ) : null}
          {workspace.interactions.map((interaction) => (
            <InteractionCard
              key={interaction.id}
              interaction={interaction}
              currentAgentId={selected.id}
              onResolve={workspace.answer}
            />
          ))}
          {selected.archived ? (
            <p className="rounded-2xl bg-[#f6f6f7] px-4 py-3 text-center text-sm text-neutral-400">这场对话已经结束。</p>
          ) : (
            <Composer
              disabled={workspace.sending}
              busy={selected.activity === 'running'}
              sending={workspace.sending}
              placeholder={selected.parentId ? '跟这位小助手说…' : '想做的事，用一句话说'}
              onSend={(text, files) => workspace.send(text, files)}
              onStop={() => void workspace.stop()}
            />
          )}
        </div>
      </div>
    )
  }

  if (pane === 'settings') {
    return (
      <SettingsScreen
        account={workspace.account}
        token={token}
        onBack={() => setPane('home')}
        onReplace={onReplace}
        onSignOut={onSignOut}
        onChooseOrg={(orgId) => void workspace.chooseOrg(orgId)}
        onChooseProject={(projectId) => void workspace.chooseProject(projectId)}
      />
    )
  }

  if (pane === 'create') {
    return (
      <CreateAgentScreen
        inviting={workspace.inviting}
        onBack={() => setPane('home')}
        onCreate={(name, role) => void workspace.invite(name, role)}
      />
    )
  }

  if (pane === 'draft') {
    return (
      <div className="mx-auto flex h-dvh w-full max-w-[440px] flex-col bg-white">
        <header className="flex items-center gap-2 px-3 pt-3">
          <button
            type="button"
            className="flex size-11 items-center justify-center rounded-full border border-neutral-200"
            onClick={() => setPane('home')}
            aria-label="返回"
          >
            <ChevronLeft className="size-5" />
          </button>
          <StepMascot className="size-10" />
          <h1 className="text-[16px] font-medium">Step Bot</h1>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <p className="text-sm leading-6 text-neutral-400">说一句，我就开始。也可以先回去请一位小助手。</p>
        </div>
        <div className="space-y-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {workspace.banner ? <Notice text={workspace.banner} onClose={workspace.clearBanner} /> : null}
          <Composer
            disabled={workspace.sending}
            busy={false}
            sending={workspace.sending}
            placeholder="想做的事，用一句话说"
            onSend={(text, files) => workspace.send(text, files)}
            onStop={() => undefined}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white">
      {workspace.banner ? (
        <div className="pointer-events-none fixed top-16 left-1/2 z-10 w-[min(100%-2rem,400px)] -translate-x-1/2">
          <div className="pointer-events-auto">
            <Notice text={workspace.banner} onClose={workspace.clearBanner} />
          </div>
        </div>
      ) : null}
      {workspace.inviting ? (
        <p className="pointer-events-none fixed top-28 left-1/2 z-10 -translate-x-1/2 text-sm text-neutral-400">
          正在请「{workspace.inviting}」…
        </p>
      ) : null}
      <HomeScreen
        rows={rows}
        onOpenMain={() => {
          if (workspace.home) workspace.select(workspace.home.id)
          else setPane('draft')
        }}
        onOpen={(id) => workspace.select(id)}
        onCreate={() => setPane('create')}
        onSettings={() => setPane('settings')}
      />
    </div>
  )
}

function toRow(agent: AgentSummary): HomeRow {
  const role = readSubagentRole(agent.id)
  const preview = readPreview(agent.id) || role || (agent.parentId ? '点开来跟这位小助手说' : '一场更早的对话')
  return {
    id: agent.id,
    name: agent.name,
    time: formatClock(agent.updatedAt),
    preview,
    color: faceColor(agent.id),
  }
}

function Notice({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl bg-[#f6f6f7] px-3 py-2 text-sm" role="status">
      <p>{text}</p>
      <button type="button" className="shrink-0 text-xs text-neutral-400" onClick={onClose}>
        知道了
      </button>
    </div>
  )
}
