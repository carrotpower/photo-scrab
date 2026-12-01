import type { ReactNode } from 'react'

interface Props {
  title: string
  description?: string
  action?: ReactNode
}

/** An empty screen is an invitation: say what to do next, then offer the button that does it. */
export function EmptyState({ title, description, action }: Props) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <div className="paper flex h-40 w-[113px] items-end justify-center pb-4" aria-hidden>
        <div className="h-px w-16 bg-rule" />
      </div>
      <h2 className="mt-3 text-lg font-semibold">{title}</h2>
      {description && <p className="max-w-xs text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
