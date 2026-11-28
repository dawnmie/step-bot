import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export function CreateAgentScreen({
  inviting,
  onBack,
  onCreate,
}: {
  inviting: string | null
  onBack: () => void
  onCreate: (name: string, role: string) => void
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState('')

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
        <h1 className="text-[17px] font-medium">请一位小助手</h1>
      </header>
      <form
        className="flex flex-1 flex-col px-5 pt-8"
        onSubmit={(event) => {
          event.preventDefault()
          if (!name.trim() || inviting) return
          onCreate(name.trim(), role.trim())
        }}
      >
        <p className="text-sm leading-6 text-neutral-400">
          主助手会把 TA 请出来。请好之后，你可以直接跟这位小助手说话。
        </p>
        <div className="mt-8 space-y-2">
          <Label htmlFor="helper-name">怎么称呼</Label>
          <Input
            id="helper-name"
            value={name}
            maxLength={64}
            placeholder="比如：写作助手"
            className="h-12 rounded-2xl border-0 bg-[#f3f3f5] px-4"
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="mt-5 space-y-2">
          <Label htmlFor="helper-role">请 TA 做什么</Label>
          <Textarea
            id="helper-role"
            value={role}
            placeholder="比如：帮我把句子改得自然一点"
            className="min-h-28 rounded-2xl border-0 bg-[#f3f3f5] px-4"
            onChange={(event) => setRole(event.target.value)}
          />
        </div>
        {inviting ? <p className="mt-4 text-sm text-neutral-400">正在请「{inviting}」…</p> : null}
        <Button
          type="submit"
          className="mt-auto mb-[max(1.25rem,env(safe-area-inset-bottom))] h-12 rounded-full"
          disabled={inviting !== null || name.trim().length === 0}
        >
          请 TA 过来
        </Button>
      </form>
    </div>
  )
}
