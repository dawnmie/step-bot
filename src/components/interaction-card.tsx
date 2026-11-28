import { useState } from 'react'
import type { InteractionAnswer } from '@omnara/sdk'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { PendingInteraction } from '@/omnara'

export function InteractionCard({
  interaction,
  currentAgentId,
  onResolve,
}: {
  interaction: PendingInteraction
  currentAgentId: string
  onResolve: (interaction: PendingInteraction, answers: InteractionAnswer[]) => Promise<void>
}) {
  const [picked, setPicked] = useState<Record<number, number[]>>({})
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [denyOpen, setDenyOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggle(questionIndex: number, optionIndex: number, multiple: boolean) {
    setPicked((prev) => {
      const current = prev[questionIndex] ?? []
      if (!multiple) return { ...prev, [questionIndex]: [optionIndex] }
      const next = current.includes(optionIndex)
        ? current.filter((index) => index !== optionIndex)
        : [...current, optionIndex]
      return { ...prev, [questionIndex]: next }
    })
  }

  async function submit(answers: InteractionAnswer[]) {
    setBusy(true)
    setError(null)
    try {
      await onResolve(interaction, answers)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '没有送出，请再试一次。')
    } finally {
      setBusy(false)
    }
  }

  const permission = interaction.kind === 'permission' && interaction.questions.length === 1
  const question = interaction.questions[0]
  const fromOther = interaction.agentId !== currentAgentId

  return (
    <section className="rounded-2xl bg-card p-4 ring-1 ring-primary/30">
      <p className="text-xs font-medium tracking-wide text-primary">
        {interaction.kind === 'permission' ? '需要你点头' : '想问你'}
        {fromOther ? ` · ${interaction.agentName}` : ''}
      </p>
      <h3 className="mt-1 text-base font-medium">{interaction.title}</h3>
      {interaction.context.length > 0 ? (
        <dl className="mt-3 space-y-2">
          {interaction.context.map((item) => (
            <div key={`${item.label}-${item.value}`}>
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="font-mono text-sm leading-6 break-all">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {permission && question ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void submit([{ option_indices: [0] }])}>
              {question.options[0]?.label || '允许'}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDenyOpen(true)}>
              {question.options[1]?.label || '拒绝'}
            </Button>
          </div>
          {denyOpen ? (
            <div className="space-y-2">
              {question.options[1]?.allowsText ? (
                <Textarea
                  value={notes[0] ?? ''}
                  placeholder="可以补一句原因，也可以不写"
                  onChange={(event) => setNotes({ 0: event.target.value })}
                />
              ) : null}
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  void submit([
                    {
                      option_indices: [1],
                      ...(notes[0]?.trim() ? { text: notes[0].trim() } : {}),
                    },
                  ])
                }
              >
                确认拒绝
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {interaction.questions.map((item, questionIndex) => (
            <fieldset key={item.prompt} className="space-y-2">
              <legend className="text-sm font-medium">{item.prompt}</legend>
              <div className="flex flex-wrap gap-2">
                {item.options.map((option, optionIndex) => {
                  const active = (picked[questionIndex] ?? []).includes(optionIndex)
                  return (
                    <Button
                      key={option.label}
                      type="button"
                      size="sm"
                      variant={active ? 'default' : 'outline'}
                      disabled={busy}
                      onClick={() => toggle(questionIndex, optionIndex, item.multiple)}
                    >
                      {option.label}
                    </Button>
                  )
                })}
              </div>
              {item.options.some(
                (option, optionIndex) =>
                  option.allowsText && (picked[questionIndex] ?? []).includes(optionIndex),
              ) ? (
                <Textarea
                  value={notes[questionIndex] ?? ''}
                  placeholder="想补充的话写在这里"
                  onChange={(event) => setNotes((prev) => ({ ...prev, [questionIndex]: event.target.value }))}
                />
              ) : null}
            </fieldset>
          ))}
          <Button
            type="button"
            disabled={busy}
            onClick={() => {
              const answers: InteractionAnswer[] = interaction.questions.map((item, questionIndex) => {
                const indices = picked[questionIndex] ?? []
                const note = notes[questionIndex]?.trim()
                const allows = item.options.some(
                  (option, optionIndex) => option.allowsText && indices.includes(optionIndex),
                )
                return {
                  option_indices: indices,
                  ...(allows && note ? { text: note } : {}),
                }
              })
              if (answers.some((answer) => answer.option_indices.length === 0)) {
                setError('每个问题都选一个再送出。')
                return
              }
              void submit(answers)
            }}
          >
            送出回答
          </Button>
        </div>
      )}
      {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
    </section>
  )
}
