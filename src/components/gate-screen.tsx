import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Mark } from '@/components/mark'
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
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl items-center px-5 py-10">
      <div className="grid w-full gap-10 md:grid-cols-[1.1fr_0.9fr] md:items-center">
        <section>
          <div className="text-primary flex items-center gap-3">
            <Mark />
            <p className="font-display text-3xl tracking-tight text-foreground">Step Bot</p>
          </div>
          <h1 className="font-display mt-6 max-w-md text-4xl leading-tight text-balance text-foreground md:text-5xl">
            把事情一步一步做完。
          </h1>
          <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
            像跟一个朋友说话。查资料、用云电脑、请小助手分担，都在你自己的 Omnara 账号里完成。密钥只留在这台浏览器里。
          </p>
        </section>

        <section className="rounded-3xl bg-card p-6 shadow-[0_20px_60px_-36px_rgba(80,40,10,0.45)] ring-1 ring-foreground/10">
          <h2 className="text-lg font-medium">先放上你的 Omnara 密钥</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            使用个人令牌。它通常以 omnara_pat_v1_ 开头，只在创建时显示一次。
          </p>
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              void submit()
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="omnara-key">个人令牌</Label>
              <Input
                id="omnara-key"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="omnara_pat_v1_…"
                className="h-11"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                aria-invalid={error ? true : undefined}
              />
            </div>
            {error ? (
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm leading-6 text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="h-11 w-full" disabled={checking || token.trim().length === 0}>
              {checking ? '正在确认…' : '进入 Step Bot'}
            </Button>
          </form>
          <button
            type="button"
            className="mt-4 text-sm text-primary underline-offset-4 hover:underline"
            onClick={() => setHelpOpen((open) => !open)}
          >
            {helpOpen ? '收起获取方式' : '怎么拿到这把密钥？'}
          </button>
          {helpOpen ? (
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              <li>
                打开{' '}
                <a className="text-foreground underline-offset-4 hover:underline" href="https://app.omnara.com">
                  app.omnara.com
                </a>{' '}
                并登录。
              </li>
              <li>点侧边栏底部的账号菜单，选择 Personal tokens。</li>
              <li>点 New token，复制显示出来的令牌，粘贴到上面。</li>
            </ol>
          ) : null}
        </section>
      </div>
    </main>
  )
}
