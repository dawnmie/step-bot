import { useState } from 'react'
import { ArrowLeft, Menu } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Composer } from '@/components/composer'
import { InteractionCard } from '@/components/interaction-card'
import { SettingsDialog } from '@/components/settings-dialog'
import { Sidebar } from '@/components/sidebar'
import { SubagentDialog } from '@/components/subagent-dialog'
import { Transcript } from '@/components/transcript'
import { activityLabel } from '@/ui/format'
import { useWorkspace } from '@/state/use-workspace'

const STARTERS = [
  '用云电脑看看系统信息和剩余磁盘',
  '帮我查一条今天值得知道的科技消息',
  '我想请一位小助手一起整理思路，先告诉我怎么开口',
]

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
  const [navOpen, setNavOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [helpersOpen, setHelpersOpen] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)

  if (workspace.booting) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6">
        <p className="text-sm text-muted-foreground">正在开门…</p>
      </main>
    )
  }

  if (workspace.bootError || !workspace.account) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-6">
        <h1 className="font-display text-3xl">没能连上 Omnara</h1>
        <p className="text-sm leading-6 text-muted-foreground">{workspace.bootError}</p>
        <Button type="button" onClick={workspace.retryBoot}>
          再试一次
        </Button>
        <Button type="button" variant="outline" onClick={onSignOut}>
          换一把密钥
        </Button>
      </main>
    )
  }

  const selected = workspace.selected
  const chatOpen = workspace.selectedId !== null
  const archived = selected?.archived === true
  const title = selected?.name ?? (chatOpen ? '对话' : '新的对话')
  const parentName = workspace.root && selected?.parentId ? workspace.root.name : null

  return (
    <div className="flex h-dvh min-h-0">
      {navOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/30 md:hidden"
          aria-label="关闭对话列表"
          onClick={() => setNavOpen(false)}
        />
      ) : null}
      <aside
        className={
          navOpen
            ? 'fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r bg-sidebar md:static'
            : 'fixed inset-y-0 left-0 z-40 hidden w-72 -translate-x-full flex-col border-r bg-sidebar md:static md:flex md:translate-x-0'
        }
      >
        <Sidebar
          conversations={workspace.conversations}
          selectedId={selected?.id ?? null}
          parentId={selected?.parentId ?? null}
          displayName={workspace.account.user.displayName}
          onNew={() => {
            workspace.select(null)
            setNavOpen(false)
          }}
          onSelect={(id) => {
            workspace.select(id)
            setNavOpen(false)
          }}
          onSettings={() => {
            setSettingsOpen(true)
            setNavOpen(false)
          }}
        />
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b px-3 py-3 md:px-6">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="打开对话列表"
            onClick={() => setNavOpen(true)}
          >
            <Menu />
          </Button>
          <div className="min-w-0 flex-1">
            {parentName ? (
              <button
                type="button"
                className="mb-0.5 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => selected?.parentId && workspace.select(selected.parentId)}
              >
                <ArrowLeft className="size-3" />
                回到「{parentName}」
              </button>
            ) : null}
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-medium">{title}</h1>
              {selected ? (
                <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                  {selected.parentId ? '小助手 · ' : ''}
                  {activityLabel(selected.activity, selected.archived)}
                  {workspace.live === 'reconnecting' ? ' · 正在重新连接' : ''}
                </span>
              ) : null}
            </div>
          </div>
          <Button type="button" variant="outline" onClick={() => setHelpersOpen(true)}>
            小助手
          </Button>
          {selected && !archived ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="更多">
                  ···
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setArchiveId(selected.id)}>结束这场对话</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </header>

        {chatOpen ? (
          <Transcript
            items={workspace.timeline.items}
            draft={workspace.timeline.draft}
            pending={workspace.pending}
            loading={workspace.historyLoading}
            error={workspace.historyError}
            onRetry={workspace.retryStream}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col justify-end px-4 py-8 md:px-8">
            <div className="mx-auto w-full max-w-2xl">
              <h2 className="font-display text-3xl text-balance">今天想先做哪一步？</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                直接说一句。Step Bot 可以查网页、使用 Omnara 的云电脑，也可以请小助手一起做。
              </p>
              <div className="mt-5 flex flex-col gap-2">
                {STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    className="rounded-2xl bg-card px-4 py-3 text-left text-sm ring-1 ring-foreground/10 hover:bg-secondary"
                    onClick={() => void workspace.send(starter)}
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mx-auto w-full max-w-2xl space-y-3 px-4 pt-2 pb-4 md:px-8">
          {workspace.banner ? (
            <div className="flex items-start justify-between gap-3 rounded-2xl bg-secondary px-3 py-2 text-sm" role="status">
              <p>{workspace.banner}</p>
              <button type="button" className="text-xs text-muted-foreground" onClick={workspace.clearBanner}>
                知道了
              </button>
            </div>
          ) : null}
          {workspace.streamError ? (
            <div className="rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              <p>{workspace.streamError}</p>
              <button type="button" className="mt-1 underline underline-offset-4" onClick={workspace.retryStream}>
                重新连接
              </button>
            </div>
          ) : null}
          {workspace.inviting ? (
            <p className="text-sm text-muted-foreground">正在请主助手派出「{workspace.inviting}」…</p>
          ) : null}
          {workspace.interactions.map((interaction) => (
            <InteractionCard
              key={interaction.id}
              interaction={interaction}
              currentAgentId={selected?.id ?? ''}
              onResolve={workspace.answer}
            />
          ))}
          {archived ? (
            <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">这场对话已经结束。</p>
          ) : (
            <Composer
              disabled={workspace.sending}
              busy={selected?.activity === 'running'}
              sending={workspace.sending}
              placeholder={selected?.parentId ? '跟这位小助手说…' : '想做的事，用一句话说'}
              onSend={(text) => void workspace.send(text)}
              onStop={() => void workspace.stop()}
            />
          )}
        </div>
      </section>

      <SubagentDialog
        open={helpersOpen}
        onOpenChange={setHelpersOpen}
        childrenAgents={workspace.children}
        selectedId={selected?.id ?? null}
        inviting={workspace.inviting}
        disabled={!workspace.root || workspace.root.archived}
        onOpenAgent={workspace.select}
        onInvite={(name, role) => void workspace.invite(name, role)}
      />
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        account={workspace.account}
        token={token}
        onReplace={onReplace}
        onSignOut={onSignOut}
        onChooseOrg={(orgId) => void workspace.chooseOrg(orgId)}
        onChooseProject={(projectId) => void workspace.chooseProject(projectId)}
      />
      <Dialog open={archiveId !== null} onOpenChange={(open) => !open && setArchiveId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>结束这场对话？</DialogTitle>
            <DialogDescription>
              结束后不能再接着聊。云电脑上为它准备的机器也会收掉。记录还在「已结束」里。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setArchiveId(null)}>
              先留着
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (archiveId) void workspace.archive(archiveId)
                setArchiveId(null)
              }}
            >
              结束
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
