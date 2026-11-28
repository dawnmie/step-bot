import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StepMascot } from '@/components/mascot'
import { connectAccount, createStepBotClient, toStepBotError } from '@/omnara'

export function GateScreen({
  initialError,
  onSubmit,
}: {
  initialError?: string | null
  onSubmit: (token: string) => void
}) {
  const [token, setToken] = useState('')
  const [error, setError] = useState<string | null>(initialError ?? null)
  const [checking, setChecking] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  async function submit() {
    const value = token.trim()
    if (!value || checking) return
    setChecking(true)
    setError(null)
    try {
      await connectAccount(createStepBotClient(value))
      onSubmit(value)
    } catch (cause) {
      setError(toStepBotError(cause).message)
    } finally {
      setChecking(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-white px-6 pt-16 pb-8">
      <div className="flex flex-col items-center text-center">
        <StepMascot className="size-24" />
        <h1 className="mt-4 text-[22px] font-medium tracking-tight">Step Bot</h1>
        <p className="mt-2 max-w-[18rem] text-sm leading-6 text-neutral-400">把事情一步一步做完。密钥只留在这台手机里。</p>
      </div>
      <form
        className="mt-10 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className="space-y-2 text-left">
          <Label htmlFor="omnara-key">个人令牌</Label>
          <Input
            id="omnara-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="omnara_pat_v1_…"
            className="h-12 rounded-2xl border-0 bg-[#f3f3f5] px-4"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            aria-invalid={error ? true : undefined}
          />
        </div>
        {error ? (
          <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm leading-6 text-red-600" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="h-12 w-full rounded-full" disabled={checking || token.trim().length === 0}>
          {checking ? '正在确认…' : '进入'}
        </Button>
      </form>
      <button
        type="button"
        className="mt-5 text-sm text-neutral-400"
        onClick={() => setHelpOpen((open) => !open)}
      >
        {helpOpen ? '收起' : '怎么拿到这把密钥？'}
      </button>
      {helpOpen ? (
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-neutral-500">
          <li>
            打开{' '}
            <a className="text-neutral-800 underline underline-offset-4" href="https://app.omnara.com">
              app.omnara.com
            </a>{' '}
            并登录。
          </li>
          <li>点侧边栏底部的账号菜单，选择 Personal tokens。</li>
          <li>点 New token，把令牌粘贴到上面。</li>
        </ol>
      ) : null}
    </main>
  )
}
