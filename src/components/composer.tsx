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
      className="rounded-[28px] bg-[#f3f3f5] px-3 py-2"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Textarea
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        className="max-h-32 min-h-10 resize-none border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}
      />
      <div className="flex items-center justify-end gap-2 px-1 pb-1">
        {busy ? (
          <Button type="button" variant="outline" className="h-9 rounded-full bg-white" onClick={onStop}>
            停一下
          </Button>
        ) : null}
        <Button type="submit" className="h-9 rounded-full px-4" disabled={disabled || sending || value.trim().length === 0}>
          发送
        </Button>
      </div>
    </form>
  )
}
