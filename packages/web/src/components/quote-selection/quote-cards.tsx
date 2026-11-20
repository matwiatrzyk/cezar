import { CornerUpLeftIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MessageQuote } from './types'

const hasRowKey = (quote: MessageQuote) => Boolean(quote.rowKey)

function sourceLabel(quote: MessageQuote, taskDescription: boolean): string {
  if (taskDescription && quote.role === 'user' && quote.ref === 0) return 'From the task description'
  if (taskDescription && quote.role === 'assistant' && quote.ref === 0) return 'From the reply to the task'
  const label = quote.role === 'assistant' ? 'From assistant message' : 'From your earlier message'
  return quote.ref === undefined ? label : `${label} #${quote.ref}`
}

export function QuoteCards({ quotes, onJump, canJump: canJumpProp, taskDescription = canJumpProp === undefined, className }: {
  quotes: readonly MessageQuote[]
  onJump?: (quote: MessageQuote) => void
  /** Whether the host can resolve this quote's source. The task thread resolves a `rowKey`. */
  canJump?: (quote: MessageQuote) => boolean
  /** A user quote with ref 0 is the task's prompt. Defaults on only for the task thread's default
   *  `canJump`: a host that resolves its own sources (the manager chat) has a seq 0 message. */
  taskDescription?: boolean
  className?: string
}) {
  const canJump = canJumpProp ?? hasRowKey
  if (!quotes.length) return null
  return (
    <section data-slot="quote-cards" aria-label="Quoted messages" className={cn('my-2 flex flex-col gap-2', className)}>
      {quotes.map((quote) => {
        const label = sourceLabel(quote, taskDescription)
        return (
          <article key={quote.id} data-slot="quote-card" className="rounded-md border border-border bg-muted/20 px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{label}</span>
              {onJump && canJump(quote) ? (
                <button type="button" aria-label={`Jump to message: ${label}`} onClick={() => onJump(quote)} className="inline-flex items-center gap-1 font-medium text-foreground hover:underline">
                  <CornerUpLeftIcon aria-hidden="true" className="size-3.5" />Jump to message
                </button>
              ) : null}
            </div>
            <div className={quote.code ? 'mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-background p-2 font-mono text-xs' : 'mt-1 border-l-2 border-border pl-2 text-sm whitespace-pre-wrap italic'}>{quote.excerpt}</div>
            {quote.body ? <p className="mt-2 whitespace-pre-wrap text-sm">{quote.body}</p> : null}
          </article>
        )
      })}
    </section>
  )
}
