import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'

import { FaceTile, StepMascot } from '@/components/mascot'

export interface HomeRow {
  id: string
  name: string
  time: string
  preview: string
  color: string
}

export function HomeScreen({
  rows,
  onOpenMain,
  onOpen,
  onCreate,
  onSettings,
}: {
  rows: HomeRow[]
  onOpenMain: () => void
  onOpen: (id: string) => void
  onCreate: () => void
  onSettings: () => void
}) {
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) => `${row.name} ${row.preview}`.toLowerCase().includes(needle))
  }, [query, rows])

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[440px] flex-col bg-white">
      <header className="flex items-center justify-between px-5 pt-4">
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-neutral-200 text-[13px] font-medium tracking-wide text-neutral-500"
          onClick={onSettings}
          aria-label="我的"
        >
          我
        </button>
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-neutral-200 text-neutral-800"
          onClick={onCreate}
          aria-label="请一位小助手"
        >
          <Plus className="size-5" strokeWidth={2.25} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-28">
        <button type="button" className="mx-auto mt-8 flex w-full flex-col items-center" onClick={onOpenMain}>
          <StepMascot className="size-[108px]" />
          <span className="mt-3 text-[17px] font-medium tracking-tight">Step Bot</span>
        </button>

        <ul className="mt-11 space-y-7">
          {shown.length === 0 ? (
            <li className="px-1 text-sm text-neutral-400">
              {query.trim() ? '没有找到对应的助手。' : '还没有小助手。点右上角，请一位来帮忙。'}
            </li>
          ) : (
            shown.map((row) => (
              <li key={row.id}>
                <button type="button" className="flex w-full items-start gap-3.5 text-left" onClick={() => onOpen(row.id)}>
                  <FaceTile color={row.color} />
                  <span className="min-w-0 flex-1 pt-0.5">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[16px] font-medium">{row.name}</span>
                      <span className="shrink-0 text-[12px] text-neutral-400">{row.time}</span>
                    </span>
                    <span className="mt-1 block truncate text-[14px] text-neutral-400">{row.preview}</span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="bg-white px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <label className="flex h-12 items-center gap-2 rounded-full bg-[#f3f3f5] px-4">
          <Search className="size-4 text-neutral-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索"
            className="h-full w-full bg-transparent text-[15px] outline-none placeholder:text-neutral-400"
            aria-label="搜索"
          />
        </label>
      </div>
    </div>
  )
}
