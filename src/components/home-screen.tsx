import { useEffect, useMemo, useRef, useState } from 'react'
import { MoreHorizontal, Plus, Search } from 'lucide-react'

import { AgentSheet } from '@/components/agent-sheet'
import { IconButton } from '@/components/icon-button'
import { FaceTile, StepMascot } from '@/components/mascot'

const LONG_PRESS_MS = 480
const MOVE_CANCEL_PX = 10

export interface HomeRow {
  id: string
  name: string
  time: string
  preview: string
  color: string
  companion: boolean
}

export function HomeScreen({
  rows,
  onOpenMain,
  onOpen,
  onCreate,
  onSettings,
  onArchive,
}: {
  rows: HomeRow[]
  onOpenMain: () => void
  onOpen: (id: string) => void
  onCreate: () => void
  onSettings: () => void
  onArchive: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [menuId, setMenuId] = useState<string | null>(null)
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) => `${row.name} ${row.preview}`.toLowerCase().includes(needle))
  }, [query, rows])
  const menuRow = shown.find((row) => row.id === menuId) ?? rows.find((row) => row.id === menuId) ?? null

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[440px] flex-col bg-white">
      <header className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <IconButton onClick={onSettings} aria-label="我的" className="text-[13px] font-medium tracking-wide text-neutral-500">
          我
        </IconButton>
        <IconButton onClick={onCreate} aria-label="请一位小助手">
          <Plus className="size-5" strokeWidth={2} />
        </IconButton>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-28">
        <button
          type="button"
          className="mx-auto mt-8 flex w-full flex-col items-center rounded-3xl py-2 transition active:scale-[0.98]"
          onClick={onOpenMain}
        >
          <StepMascot className="size-[108px]" />
          <span className="mt-3 text-[17px] font-medium tracking-tight">Step Bot</span>
        </button>

        <ul className="mt-8 space-y-2">
          {shown.length === 0 ? (
            <li className="px-2 pt-8 text-center text-sm leading-6 text-neutral-400">
              {query.trim() ? '没有找到对应的助手。' : '还没有小助手。点右上角，请一位来帮忙。'}
            </li>
          ) : (
            shown.map((row) => (
              <li key={row.id}>
                <AgentRow row={row} onOpen={() => onOpen(row.id)} onMenu={() => setMenuId(row.id)} />
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="bg-white px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <label className="flex h-12 items-center gap-2 rounded-full bg-[#f3f3f5] px-4 shadow-[inset_0_1px_2px_rgba(28,24,20,0.06)]">
          <Search className="size-4 text-neutral-400" strokeWidth={2} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索"
            className="h-full w-full bg-transparent text-[15px] outline-none placeholder:text-neutral-400"
            aria-label="搜索"
          />
        </label>
      </div>

      {menuRow ? (
        <AgentSheet
          key={menuRow.id}
          name={menuRow.name}
          color={menuRow.color}
          companion={menuRow.companion}
          onOpen={() => {
            const id = menuRow.id
            setMenuId(null)
            onOpen(id)
          }}
          onEnd={() => {
            const id = menuRow.id
            setMenuId(null)
            onArchive(id)
          }}
          onClose={() => setMenuId(null)}
        />
      ) : null}
    </div>
  )
}

function AgentRow({ row, onOpen, onMenu }: { row: HomeRow; onOpen: () => void; onMenu: () => void }) {
  const suppressClick = useRef(false)
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const [holding, setHolding] = useState(false)

  useEffect(() => {
    return () => {
      if (timer.current != null) window.clearTimeout(timer.current)
    }
  }, [])

  function clearHold() {
    if (timer.current != null) window.clearTimeout(timer.current)
    timer.current = null
    origin.current = null
    setHolding(false)
  }

  function openMenu() {
    suppressClick.current = true
    clearHold()
    onMenu()
    if (typeof navigator.vibrate === 'function') navigator.vibrate(12)
  }

  return (
    <div className="flex items-start gap-1">
      <button
        type="button"
        data-agent-row={row.id}
        data-holding={holding ? 'true' : 'false'}
        className="-mx-1.5 flex min-w-0 flex-1 touch-manipulation items-start gap-3.5 rounded-2xl px-1.5 py-2 text-left transition-colors select-none hover:bg-neutral-50 active:bg-neutral-100 data-[holding=true]:bg-neutral-100"
        style={{ WebkitTouchCallout: 'none' }}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          suppressClick.current = false
          origin.current = { x: event.clientX, y: event.clientY }
          setHolding(true)
          timer.current = window.setTimeout(openMenu, LONG_PRESS_MS)
        }}
        onPointerMove={(event) => {
          if (!origin.current) return
          const dx = event.clientX - origin.current.x
          const dy = event.clientY - origin.current.y
          if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) clearHold()
        }}
        onPointerUp={clearHold}
        onPointerCancel={clearHold}
        onPointerLeave={clearHold}
        onContextMenu={(event) => {
          event.preventDefault()
          openMenu()
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false
            return
          }
          onOpen()
        }}
      >
        <FaceTile color={row.color} />
        <span className="min-w-0 flex-1 pt-0.5">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[16px] font-medium">{row.name}</span>
            <span className="shrink-0 text-[12px] text-neutral-400">{row.time}</span>
          </span>
          <span className="mt-1 block truncate text-[14px] text-neutral-400">{row.preview}</span>
        </span>
      </button>
      <IconButton
        className="mt-2 size-9 text-neutral-400"
        aria-label={`修改「${row.name}」`}
        onClick={onMenu}
        onContextMenu={(event) => {
          event.preventDefault()
          onMenu()
        }}
      >
        <MoreHorizontal className="size-[18px]" strokeWidth={2} />
      </IconButton>
    </div>
  )
}
