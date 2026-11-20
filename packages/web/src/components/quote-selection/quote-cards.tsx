import { CornerUpLeftIcon } from 'lucide-react'
import type { MessageQuote } from './types'

export function QuoteCards({ quotes, onJump }: { quotes: readonly MessageQuote[]; onJump?: (quote: MessageQuote) => void }) {
  if (!quotes.length) return null
  return <section data-slot="quote-cards" aria-label="Quoted messages" className="my-2 flex flex-col gap-2">{quotes.map((quote) => <article key={quote.id} data-slot="quote-card" className="rounded-md border border-border bg-muted/20 px-3 py-2"><div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{quote.role === 'assistant' ? 'From assistant message' : 'From your earlier message'}{quote.ref === undefined ? '' : ` #${quote.ref}`}</span>{onJump && quote.rowKey ? <button type="button" onClick={() => onJump(quote)} className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"><CornerUpLeftIcon className="size-3.5" />Jump to message</button> : null}</div><div className={quote.code ? 'mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-background p-2 font-mono text-xs' : 'mt-1 border-l-2 border-border pl-2 text-sm italic'}>{quote.excerpt}</div>{quote.body ? <p className="mt-2 whitespace-pre-wrap text-sm">{quote.body}</p> : null}</article>)}</section>
}
