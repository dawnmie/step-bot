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
import { Textarea } from '@/components/ui/textarea'
import { readSubagentRole } from '@/omnara/browser-store'
import type { AgentSummary } from '@/omnara'
import { activityLabel } from '@/ui/format'

export function SubagentDialog({
  open,
  onOpenChange,
  childrenAgents,
  selectedId,
  inviting,
  disabled,
  onOpenAgent,
  onInvite,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  childrenAgents: AgentSummary[]
  selectedId: string | null
  inviting: string | null
  disabled: boolean
  onOpenAgent: (id: string) => void
  onInvite: (name: string, role: string) => void
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState('')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>小助手</DialogTitle>
          <DialogDescription>
            请一位小助手分担一件具体的事。主助手会把 TA 请出来，之后你可以直接跟 TA 说话。小助手和这场对话共用云电脑。
          </DialogDescription>
        </DialogHeader>
        {disabled ? (
          <p className="text-sm text-muted-foreground">只有进行中的对话可以请小助手。先写下一句，开始一场对话。</p>
        ) : null}
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (!name.trim() || disabled) return
            onInvite(name.trim(), role.trim())
            setName('')
            setRole('')
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="helper-name">怎么称呼</Label>
            <Input
              id="helper-name"
              value={name}
              maxLength={64}
              placeholder="比如：写作助手"
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="helper-role">请 TA 做什么</Label>
            <Textarea
              id="helper-role"
              value={role}
              placeholder="比如：帮我把句子改得自然一点"
              onChange={(event) => setRole(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={disabled || inviting !== null || name.trim().length === 0}>
            {inviting ? `正在请「${inviting}」…` : '请 TA 过来'}
          </Button>
        </form>
        <ul className="max-h-56 space-y-2 overflow-y-auto">
          {childrenAgents.length === 0 ? (
            <li className="text-sm text-muted-foreground">还没有小助手。</li>
          ) : (
            childrenAgents.map((agent) => {
              const duty = readSubagentRole(agent.id)
              return (
                <li key={agent.id}>
                  <button
                    type="button"
                    className={
                      agent.id === selectedId
                        ? 'w-full rounded-2xl bg-secondary px-3 py-2 text-left'
                        : 'w-full rounded-2xl px-3 py-2 text-left hover:bg-muted'
                    }
                    onClick={() => {
                      onOpenAgent(agent.id)
                      onOpenChange(false)
                    }}
                  >
                    <span className="block text-sm font-medium">{agent.name}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {activityLabel(agent.activity, agent.archived)}
                      {duty ? ` · ${duty}` : ''}
                    </span>
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
