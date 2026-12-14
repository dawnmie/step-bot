// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { HomeScreen, type HomeRow } from './home-screen'

const roots: Root[] = []

afterEach(async () => {
  await act(async () => {
    for (const root of roots) root.unmount()
  })
  roots.length = 0
  document.body.replaceChildren()
  window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))
  vi.useRealTimers()
})

const row: HomeRow = {
  id: 'agt_1',
  name: '写作助手',
  time: '09:41',
  preview: '帮我把句子改顺',
  color: '#ff9f43',
  companion: true,
}

async function mount(onOpen = vi.fn(), onArchive = vi.fn()) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(
      <HomeScreen
        rows={[row]}
        onOpenMain={() => undefined}
        onOpen={onOpen}
        onCreate={() => undefined}
        onSettings={() => undefined}
        onArchive={onArchive}
      />,
    )
  })
  return container
}

function rowButton(container: HTMLElement): HTMLButtonElement {
  const button = container.querySelector('[data-agent-row="agt_1"]')
  if (!(button instanceof HTMLButtonElement)) throw new Error('missing agent row')
  return button
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll('button')].find((node) => node.textContent === text)
  if (!(button instanceof HTMLButtonElement)) throw new Error(`missing button ${text}`)
  return button
}

function pointer(type: string, x: number, y: number) {
  return new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y, pointerId: 1 })
}

describe('agent menu', () => {
  it('opens the chat on a short tap and leaves the menu closed', async () => {
    vi.useFakeTimers()
    const onOpen = vi.fn()
    const container = await mount(onOpen)
    const button = rowButton(container)
    await act(async () => {
      button.dispatchEvent(pointer('pointerdown', 12, 12))
      button.dispatchEvent(pointer('pointerup', 12, 12))
      button.click()
    })
    expect(onOpen).toHaveBeenCalledWith('agt_1')
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('opens the menu on a long press without opening the chat', async () => {
    vi.useFakeTimers()
    const onOpen = vi.fn()
    const container = await mount(onOpen)
    const button = rowButton(container)
    await act(async () => {
      button.dispatchEvent(pointer('pointerdown', 12, 12))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(480)
    })
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
    expect(container.textContent).toContain('名字定下来之后，还不能再改。')
    await act(async () => {
      button.dispatchEvent(pointer('pointerup', 12, 12))
      button.click()
    })
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('cancels the long press when the finger moves', async () => {
    vi.useFakeTimers()
    const onOpen = vi.fn()
    const container = await mount(onOpen)
    const button = rowButton(container)
    await act(async () => {
      button.dispatchEvent(pointer('pointerdown', 12, 12))
      button.dispatchEvent(pointer('pointermove', 40, 40))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(480)
    })
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    await act(async () => {
      button.dispatchEvent(pointer('pointerup', 40, 40))
      button.click()
    })
    expect(onOpen).toHaveBeenCalledWith('agt_1')
  })

  it('opens the same menu from a right-click or the overflow button', async () => {
    const onOpen = vi.fn()
    const container = await mount(onOpen)
    const button = rowButton(container)
    const menuEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    await act(async () => {
      button.dispatchEvent(menuEvent)
    })
    expect(menuEvent.defaultPrevented).toBe(true)
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
    const close = container.querySelector('[aria-label="关闭"]')
    if (!(close instanceof HTMLButtonElement)) throw new Error('missing close')
    await act(async () => {
      close.click()
    })
    expect(container.querySelector('[role="dialog"]')).toBeNull()

    const overflow = container.querySelector('[aria-label="修改「写作助手」"]')
    if (!(overflow instanceof HTMLButtonElement)) throw new Error('missing overflow')
    await act(async () => {
      overflow.click()
    })
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('archives the agent only after confirmation', async () => {
    const onOpen = vi.fn()
    const onArchive = vi.fn()
    const container = await mount(onOpen, onArchive)
    const overflow = container.querySelector('[aria-label="修改「写作助手」"]')
    if (!(overflow instanceof HTMLButtonElement)) throw new Error('missing overflow')
    await act(async () => {
      overflow.click()
    })
    await act(async () => {
      buttonByText(container, '结束这位小助手').click()
    })
    expect(onArchive).not.toHaveBeenCalled()
    await act(async () => {
      buttonByText(container, '先留着').click()
    })
    expect(onArchive).not.toHaveBeenCalled()
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
    await act(async () => {
      buttonByText(container, '结束这位小助手').click()
    })
    await act(async () => {
      buttonByText(container, '结束').click()
    })
    expect(onArchive).toHaveBeenCalledWith('agt_1')
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('opens the chat from the menu', async () => {
    const onOpen = vi.fn()
    const container = await mount(onOpen)
    const overflow = container.querySelector('[aria-label="修改「写作助手」"]')
    if (!(overflow instanceof HTMLButtonElement)) throw new Error('missing overflow')
    await act(async () => {
      overflow.click()
    })
    await act(async () => {
      buttonByText(container, '打开').click()
    })
    expect(onOpen).toHaveBeenCalledWith('agt_1')
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('names the archive action for an older conversation', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    roots.push(root)
    await act(async () => {
      root.render(
        <HomeScreen
          rows={[{ ...row, companion: false }]}
          onOpenMain={() => undefined}
          onOpen={() => undefined}
          onCreate={() => undefined}
          onSettings={() => undefined}
          onArchive={() => undefined}
        />,
      )
    })
    const overflow = container.querySelector('[aria-label="修改「写作助手」"]')
    if (!(overflow instanceof HTMLButtonElement)) throw new Error('missing overflow')
    await act(async () => {
      overflow.click()
    })
    expect(container.textContent).toContain('结束这场对话')
  })
})
