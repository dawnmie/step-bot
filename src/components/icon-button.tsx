import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

export function IconButton({ className, type = 'button', ...props }: ComponentProps<'button'>) {
  return <button type={type} className={cn('raised-icon size-11', className)} {...props} />
}
