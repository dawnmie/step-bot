// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { Composer } from './composer'

beforeAll(() => {
  if (typeof URL.createObjectURL !== 'function') URL.createObjectURL = vi.fn(() => 'blob:preview')
  if (typeof URL.revokeObjectURL !== 'function') URL.revokeObjectURL = vi.fn()
})

const roots: Root[] = []

afterEach(async () => {
  await act(async () => {
    for (const root of roots) root.unmount()
  })
  roots.length = 0
  document.body.replaceChildren()
})

function fileList(files: File[]): FileList {
  return {
    length: files.length,
    item: (index: number) => files[index] ?? null,
    [Symbol.iterator]: function* iterate() {
      yield* files
    },
  } as unknown as FileList
}

async function mount(onSend: (text: string, files: File[]) => void | Promise<void> = async () => undefined, sending = false) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const props = {
    disabled: sending,
    busy: false,
    sending,
    placeholder: '想做的事，用一句话说',
    onSend,
    onStop: () => undefined,
  }
  await act(async () => {
    root.render(<Composer {...props} />)
  })
  return {
    container,
    async sending(next: boolean) {
      await act(async () => {
        root.render(<Composer {...props} disabled={next} sending={next} />)
      })
    },
  }
}

function sendButton(container: HTMLElement): HTMLButtonElement {
  const button = container.querySelector('button[type="submit"]')
  if (!(button instanceof HTMLButtonElement)) throw new Error('missing send button')
  return button
}

async function choose(container: HTMLElement, ...files: File[]) {
  const input = container.querySelector('input[type="file"]')
  if (!(input instanceof HTMLInputElement)) throw new Error('missing file input')
  Object.defineProperty(input, 'files', { configurable: true, value: fileList(files) })
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

async function typeText(container: HTMLElement, text: string) {
  const textarea = container.querySelector('textarea')
  if (!(textarea instanceof HTMLTextAreaElement)) throw new Error('missing textarea')
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  await act(async () => {
    setter?.call(textarea, text)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Composer uploads', () => {
  it('offers a file picker for the types Omnara accepts', async () => {
    const { container } = await mount()
    const input = container.querySelector('input[type="file"]')
    if (!(input instanceof HTMLInputElement)) throw new Error('missing file input')
    expect(container.querySelector('[aria-label="添加文件"]')).not.toBeNull()
    expect(input.multiple).toBe(true)
    expect(input.accept).toContain('image/png')
    expect(input.accept).toContain('.pdf')
    expect(input.accept).toContain('.docx')
    expect(sendButton(container).disabled).toBe(true)
  })

  it('shows a chosen file and lets the user remove it', async () => {
    const { container } = await mount()
    await choose(container, new File(['hello'], 'note.txt', { type: 'text/plain' }))
    expect(container.querySelector('[data-composer-file="note.txt"]')).not.toBeNull()
    expect(sendButton(container).disabled).toBe(false)
    const remove = container.querySelector('[aria-label="移除 note.txt"]')
    if (!(remove instanceof HTMLButtonElement)) throw new Error('missing remove')
    await act(async () => {
      remove.click()
    })
    expect(container.querySelector('[data-composer-file="note.txt"]')).toBeNull()
    expect(sendButton(container).disabled).toBe(true)
  })

  it('sends text and files together, including files without text', async () => {
    const onSend = vi.fn<(text: string, files: File[]) => Promise<void>>(async () => undefined)
    const view = await mount(onSend)
    await choose(view.container, new File(['hello'], 'note.txt', { type: 'text/plain' }))
    await typeText(view.container, '看看')
    await act(async () => {
      sendButton(view.container).click()
    })
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onSend.mock.calls[0]?.[0]).toBe('看看')
    expect(onSend.mock.calls[0]?.[1].map((file) => file.name)).toEqual(['note.txt'])
    expect(view.container.querySelector('[data-composer-file="note.txt"]')).toBeNull()

    const image = new File([new Uint8Array([137, 80, 78, 71])], 'shot.png', { type: 'image/png' })
    await choose(view.container, image)
    await act(async () => {
      sendButton(view.container).click()
    })
    expect(onSend).toHaveBeenCalledTimes(2)
    expect(onSend.mock.calls[1]?.[0]).toBe('')
    expect(onSend.mock.calls[1]?.[1].map((file) => file.name)).toEqual(['shot.png'])
  })

  it('rejects an unsupported type in Chinese and does not send it', async () => {
    const onSend = vi.fn(async () => undefined)
    const { container } = await mount(onSend)
    await choose(container, new File(['MZ'], 'virus.exe', { type: 'application/octet-stream' }))
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('还不支持「virus.exe」')
    expect(onSend).not.toHaveBeenCalled()
    expect(sendButton(container).disabled).toBe(true)
  })

  it('adds files from paste and drop, and previews an image', async () => {
    const { container } = await mount()
    const textarea = container.querySelector('textarea')
    if (!(textarea instanceof HTMLTextAreaElement)) throw new Error('missing textarea')
    const image = new File([new Uint8Array([1, 2, 3])], 'shot.png', { type: 'image/png' })
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(paste, 'clipboardData', {
      configurable: true,
      value: { files: fileList([image]), items: [] },
    })
    await act(async () => {
      textarea.dispatchEvent(paste)
    })
    expect(container.querySelector('[data-composer-file="shot.png"] img')).not.toBeNull()

    const form = container.querySelector('form')
    if (!(form instanceof HTMLFormElement)) throw new Error('missing form')
    const enter = new Event('dragenter', { bubbles: true, cancelable: true })
    Object.defineProperty(enter, 'dataTransfer', { configurable: true, value: { files: fileList([]), types: ['Files'] } })
    await act(async () => {
      form.dispatchEvent(enter)
    })
    expect(form.getAttribute('data-dragging')).toBe('true')
    expect(container.textContent).toContain('松开即可添加')

    const pdf = new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })
    const drop = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(drop, 'dataTransfer', { configurable: true, value: { files: fileList([pdf]), types: ['Files'] } })
    await act(async () => {
      form.dispatchEvent(drop)
    })
    expect(container.querySelector('[data-composer-file="a.pdf"]')).not.toBeNull()
    expect(form.getAttribute('data-dragging')).toBe('false')
  })

  it('disables a second submit while the first send is still going', async () => {
    let release: (() => void) | undefined
    const onSend = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    const { container } = await mount(onSend)
    await choose(container, new File(['hello'], 'note.txt', { type: 'text/plain' }))
    await act(async () => {
      sendButton(container).click()
    })
    expect(container.textContent).toContain('发送中')
    expect(sendButton(container).disabled).toBe(true)
    await act(async () => {
      sendButton(container).click()
    })
    expect(onSend).toHaveBeenCalledTimes(1)
    await act(async () => {
      release?.()
    })
  })

  it('keeps the draft when the send fails', async () => {
    const onSend = vi.fn(async () => {
      throw new Error('failed')
    })
    const { container } = await mount(onSend)
    await choose(container, new File(['hello'], 'note.txt', { type: 'text/plain' }))
    await typeText(container, '看看')
    await act(async () => {
      sendButton(container).click()
    })
    expect(container.querySelector('[data-composer-file="note.txt"]')).not.toBeNull()
    expect(container.querySelector('textarea')?.value).toBe('看看')
  })

  it('shows an in-progress state from the sending prop', async () => {
    const { container } = await mount(async () => undefined, true)
    expect(container.textContent).toContain('正在发送…')
    expect(sendButton(container).textContent).toContain('发送中')
    expect((container.querySelector('[aria-label="添加文件"]') as HTMLButtonElement).disabled).toBe(true)
  })
})
