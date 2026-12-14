import { useEffect, useId, useRef, useState } from 'react'

import { FaceTile } from '@/components/mascot'

let pointersDown = 0

function trackPointers() {
  if (typeof window === 'undefined') return
  const win = window as Window & { __stepBotPointers?: boolean }
  if (win.__stepBotPointers) return
  win.__stepBotPointers = true
  window.addEventListener('pointerdown', () => {
    pointersDown += 1
  })
  window.addEventListener('pointerup', () => {
    pointersDown = Math.max(0, pointersDown - 1)
  })
  window.addEventListener('pointercancel', () => {
    pointersDown = Math.max(0, pointersDown - 1)
  })
}

trackPointers()

export function AgentSheet({
  name,
  color,
  companion,
  onOpen,
  onEnd,
  onClose,
}: {
  name: string
  color: string
  companion: boolean
  onOpen: () => void
  onEnd: () => void
  onClose: () => void
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const ignoreDismiss = useRef(false)
  const [confirming, setConfirming] = useState(false)
  const endLabel = companion ? '结束这位小助手' : '结束这场对话'

  useEffect(() => {
    const panel = panelRef.current
    panel?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)

    // A long-press opens this sheet while the finger is still down. The release
    // that follows would hit the backdrop and close it immediately.
    let releaseListener: (() => void) | null = null
    if (pointersDown > 0) {
      ignoreDismiss.current = true
      releaseListener = () => {
        window.setTimeout(() => {
          ignoreDismiss.current = false
        }, 0)
      }
      window.addEventListener('pointerup', releaseListener)
      window.addEventListener('pointercancel', releaseListener)
    }

    return () => {
      window.removeEventListener('keydown', onKey)
      if (releaseListener) {
        window.removeEventListener('pointerup', releaseListener)
        window.removeEventListener('pointercancel', releaseListener)
      }
    }
  }, [onClose])

  function dismiss() {
    if (ignoreDismiss.current) {
      ignoreDismiss.current = false
      return
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button type="button" className="agent-sheet-backdrop absolute inset-0" aria-label="关闭" onClick={dismiss} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="agent-sheet relative z-10 w-full max-w-[440px] rounded-t-[28px] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-16px_40px_-20px_rgba(28,24,20,0.45)] outline-none"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-neutral-200" />
        <div className="flex items-center gap-3.5">
          <FaceTile color={color} className="size-14" />
          <div className="min-w-0">
            <p className="text-[12px] tracking-wide text-neutral-400">修改</p>
            <h2 id={titleId} className="truncate text-[17px] font-medium">
              {name}
            </h2>
            <p className="mt-0.5 text-[13px] leading-5 text-neutral-400">名字定下来之后，还不能再改。</p>
          </div>
        </div>
        {confirming ? (
          <div className="mt-5 rounded-2xl bg-[#f6f6f7] px-4 py-3">
            <p className="text-sm">{endLabel}？</p>
            <div className="mt-3 flex justify-end gap-4 text-sm">
              <button type="button" className="text-neutral-400" onClick={() => setConfirming(false)}>
                先留着
              </button>
              <button type="button" className="font-medium text-red-600" onClick={onEnd}>
                结束
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-2">
            <button
              type="button"
              className="flex h-12 w-full items-center justify-center rounded-2xl bg-[#f3f3f5] text-[15px] transition active:scale-[0.99] active:bg-[#ececee]"
              onClick={onOpen}
            >
              打开
            </button>
            <button
              type="button"
              className="flex h-12 w-full items-center justify-center rounded-2xl bg-red-50 text-[15px] text-red-600 transition active:scale-[0.99] active:bg-red-100"
              onClick={() => setConfirming(true)}
            >
              {endLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
