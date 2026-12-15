import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

export function IconButton({ className, type = 'button', ...props }: ComponentProps<'button'>) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-full border border-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-800/35 disabled:opacity-40',
        className,
      )}
      {...props}
    />
  )
}
