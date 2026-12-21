import type * as React from 'react'
import { Loader2 } from 'lucide-react'
import { cn, initials } from '@/lib/utils'
import { formatVND } from '@/lib/money'
import { EmptyIllustration, type IllustrationKind } from './illustrations'

export function PageHeader({
  title,
  description,
  action,
  back,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  back?: React.ReactNode
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2">
        {back}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

/** Danh sách rỗng: hình minh họa + một câu hướng dẫn + một nút hành động. */
export function EmptyState({
  illustration,
  title,
  description,
  action,
}: {
  illustration: IllustrationKind
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <EmptyIllustration kind={illustration} className="mb-5 h-36 w-auto" />
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function MoneyText({ amount, className }: { amount: number; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{formatVND(amount)}</span>
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary',
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-muted-foreground', className)} aria-label="Đang tải" />
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner className="size-8" />
    </div>
  )
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md bg-destructive-soft px-4 py-3 text-sm text-destructive">
      {message}
    </div>
  )
}
