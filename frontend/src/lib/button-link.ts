import { cn } from 'cn'
import type { VariantProps } from 'class-variance-authority'

import { buttonVariants } from '@/components/ui/button'

/**
 * The classes that make a link look like a `Button`.
 *
 * `buttonVariants` alone returns conflicting classes side by side (the base
 * `border-transparent` and the outline variant's `border-border`). `Button`
 * resolves them with `cn`, so a link has to do the same.
 */
export function buttonLinkClass(options?: VariantProps<typeof buttonVariants>, className?: string) {
  return cn(buttonVariants(options), className)
}
