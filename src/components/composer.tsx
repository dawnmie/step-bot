import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

export function Composer({
  disabled,
  busy,
  sending,
  placeholder,
  onSend,
  onStop,
}: {
  disabled: boolean
  busy: boolean
  sending: boolean
  placeholder: string
  onSend: (text: string) => void
  onStop: () => void
}) {
  const [value, setValue] = useState('')

  function submit() {
    const text = value.trim()
    if (!text || disabled || sending) return
    setValue('')
    onSend(text)
  }

  return (
    <form
      className="rounded-3xl bg-card p-2 ring-1 ring-foreground/10"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Textarea
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        className="max-h-40 min-h-12 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}
      />
      <div className="flex items-center justify-between gap-2 px-2 pb-1">
        <p className="text-xs text-muted-foreground">Enter 发送，Shift+Enter 换行</p>
        <div className="flex gap-2">
          {busy ? (
            <Button type="button" variant="outline" onClick={onStop}>
              停一下
            </Button>
          ) : null}
          <Button type="submit" disabled={disabled || sending || value.trim().length === 0}>
            发送
          </Button>
        </div>
      </div>
    </form>
  )
}
