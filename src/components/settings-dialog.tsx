import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { maskToken } from '@/omnara/browser-store'
import { connectAccount, createStepBotClient, toStepBotError, type AccountSession } from '@/omnara'

export function SettingsScreen({
  account,
  token,
  onBack,
  onReplace,
  onSignOut,
  onChooseOrg,
  onChooseProject,
}: {
  account: AccountSession
  token: string
  onBack: () => void
  onReplace: (token: string) => void
  onSignOut: () => void
  onChooseOrg: (orgId: string) => void
  onChooseProject: (projectId: string) => void
}) {
  const [nextKey, setNextKey] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const orgName = account.orgs.find((org) => org.id === account.orgId)?.name
  const projectName = account.projects.find((project) => project.id === account.projectId)?.name

  async function replace() {
    const value = nextKey.trim()
    if (!value || checking) return
    setChecking(true)
    setError(null)
    try {
      await connectAccount(createStepBotClient(value))
      setNextKey('')
      onReplace(value)
    } catch (cause) {
      setError(toStepBotError(cause).message)
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[440px] flex-col bg-white">
      <header className="flex items-center gap-2 px-3 pt-4">
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-neutral-200"
          onClick={onBack}
          aria-label="返回"
        >
          <ChevronLeft className="size-5" />
        </button>
        <h1 className="text-[17px] font-medium">我的</h1>
      </header>
      <div className="flex-1 overflow-y-auto px-5 pt-8 pb-8">
        <p className="text-[17px] font-medium">{account.user.displayName}</p>
        {account.user.email ? <p className="mt-1 text-sm text-neutral-400">{account.user.email}</p> : null}
        <p className="mt-6 text-sm text-neutral-500">
          当前密钥 <span className="font-mono text-neutral-800">{maskToken(token)}</span>
        </p>
        <p className="mt-2 text-sm leading-6 text-neutral-400">密钥只存在这台浏览器里，不会发给 Step Bot 的服务器。</p>
        {account.orgs.length > 1 ? (
          <label className="mt-6 block space-y-1.5 text-sm">
            <span className="font-medium">组织</span>
            <select
              className="h-12 w-full rounded-2xl border-0 bg-[#f3f3f5] px-3"
              value={account.orgId}
              onChange={(event) => onChooseOrg(event.target.value)}
            >
              {account.orgs.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="mt-6 text-sm text-neutral-400">
            空间：{orgName} / {projectName}
          </p>
        )}
        {account.projects.length > 1 ? (
          <label className="mt-4 block space-y-1.5 text-sm">
            <span className="font-medium">项目</span>
            <select
              className="h-12 w-full rounded-2xl border-0 bg-[#f3f3f5] px-3"
              value={account.projectId}
              onChange={(event) => onChooseProject(event.target.value)}
            >
              {account.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <form
          className="mt-8 space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            void replace()
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="replace-key">更换密钥</Label>
            <Input
              id="replace-key"
              type="password"
              autoComplete="off"
              value={nextKey}
              placeholder="贴上新的个人令牌"
              className="h-12 rounded-2xl border-0 bg-[#f3f3f5] px-4"
              onChange={(event) => setNextKey(event.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <Button type="submit" className="h-12 w-full rounded-full" disabled={checking || nextKey.trim().length === 0}>
            {checking ? '正在确认…' : '更新密钥'}
          </Button>
          <Button type="button" variant="outline" className="h-12 w-full rounded-full" onClick={onSignOut}>
            清除密钥并退出
          </Button>
        </form>
      </div>
    </div>
  )
}
