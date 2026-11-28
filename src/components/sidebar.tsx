import { Button } from '@/components/ui/button'
import { Mark } from '@/components/mark'
import type { AgentSummary } from '@/omnara'
import { activityLabel, formatWhen } from '@/ui/format'

export function Sidebar({
  conversations,
  selectedId,
  parentId,
  displayName,
  onNew,
  onSelect,
  onSettings,
}: {
  conversations: AgentSummary[]
  selectedId: string | null
  parentId: string | null
  displayName: string
  onNew: () => void
  onSelect: (id: string) => void
  onSettings: () => void
}) {
  const active = conversations.filter((item) => !item.archived)
  const archived = conversations.filter((item) => item.archived)

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <span className="text-primary">
          <Mark className="size-7" />
        </span>
        <div>
          <p className="font-display text-xl leading-none">Step Bot</p>
          <p className="mt-1 text-xs text-muted-foreground">一步一步来</p>
        </div>
      </div>
      <div className="px-3">
        <Button type="button" variant="secondary" className="w-full justify-start" onClick={onNew}>
          新的对话
        </Button>
      </div>
      <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto px-2 pb-3">
        <ConversationGroup
          title="对话"
          empty="还没有对话。写下一句就开始。"
          items={active}
          selectedId={selectedId}
          parentId={parentId}
          onSelect={onSelect}
        />
        {archived.length > 0 ? (
          <ConversationGroup
            title="已结束"
            empty=""
            items={archived}
            selectedId={selectedId}
            parentId={parentId}
            onSelect={onSelect}
          />
        ) : null}
      </div>
      <button
        type="button"
        className="flex items-center gap-3 border-t px-4 py-3 text-left hover:bg-sidebar-accent"
        onClick={onSettings}
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-sm font-medium text-primary">
          {displayName.slice(0, 1)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm">{displayName}</span>
          <span className="block text-xs text-muted-foreground">密钥和空间</span>
        </span>
      </button>
    </div>
  )
}

function ConversationGroup({
  title,
  empty,
  items,
  selectedId,
  parentId,
  onSelect,
}: {
  title: string
  empty: string
  items: AgentSummary[]
  selectedId: string | null
  parentId: string | null
  onSelect: (id: string) => void
}) {
  return (
    <section>
      <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{title}</h2>
      {items.length === 0 && empty ? <p className="px-2 text-sm text-muted-foreground">{empty}</p> : null}
      <ul className="space-y-1">
        {items.map((item) => {
          const current = item.id === selectedId || item.id === parentId
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className={
                  current
                    ? 'w-full rounded-2xl bg-sidebar-accent px-3 py-2 text-left'
                    : 'w-full rounded-2xl px-3 py-2 text-left hover:bg-sidebar-accent/70'
                }
              >
                <span className="block truncate text-sm">{item.name}</span>
                <span className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{activityLabel(item.activity, item.archived)}</span>
                  <span>{formatWhen(item.updatedAt)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
