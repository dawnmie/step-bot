import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { maskToken } from '@/omnara/browser-store'
import { connectAccount, createStepBotClient, toStepBotError, type AccountSession } from '@/omnara'

export function SettingsDialog({
  open,
  onOpenChange,
  account,
  token,
  onReplace,
  onSignOut,
  onChooseOrg,
  onChooseProject,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: AccountSession
  token: string
  onReplace: (token: string) => void
  onSignOut: () => void
  onChooseOrg: (orgId: string) => void
  onChooseProject: (projectId: string) => void
}) {
  const [nextKey, setNextKey] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  async function replace() {
    const value = nextKey.trim()
    if (!value || checking) return
    setChecking(true)
    setError(null)
    try {
      await connectAccount(createStepBotClient(value))
      setNextKey('')
      onReplace(value)
      onOpenChange(false)
    } catch (cause) {
      setError(toStepBotError(cause).message)
    } finally {
      setChecking(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>密钥和空间</DialogTitle>
          <DialogDescription>
            {account.user.displayName}
            {account.user.email ? ` · ${account.user.email}` : ''}。密钥只存在这台浏览器里。
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm">
          当前密钥 <span className="font-mono">{maskToken(token)}</span>
        </p>
        {account.orgs.length > 1 ? (
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">组织</span>
            <select
              className="h-10 w-full rounded-lg border bg-card px-3"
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
        ) : null}
        {account.projects.length > 1 ? (
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">项目</span>
            <select
              className="h-10 w-full rounded-lg border bg-card px-3"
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
        ) : (
          <p className="text-sm text-muted-foreground">
            使用默认空间：{account.orgs.find((org) => org.id === account.orgId)?.name} /{' '}
            {account.projects.find((project) => project.id === account.projectId)?.name}
          </p>
        )}
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            void replace()
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="replace-key">更换密钥</Label>
            <Input
              id="replace-key"
              type="password"
              autoComplete="off"
              value={nextKey}
              placeholder="贴上新的个人令牌"
              className="h-11"
              onChange={(event) => setNextKey(event.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={checking || nextKey.trim().length === 0}>
              {checking ? '正在确认…' : '更新密钥'}
            </Button>
            <Button type="button" variant="outline" onClick={onSignOut}>
              清除密钥并退出
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
