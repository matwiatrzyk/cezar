import type { ReactNode } from 'react'
import { QuoteChips } from './quote-selection'
import type { MessageQuote } from './quote-selection'

/** Quote draft surface shared by task composers. The host owns persistence and send ordering. */
export function TaskQuoteDraftItems({ quotes, onEdit, onRemove, children }: {
  quotes: readonly MessageQuote[]
  onEdit: (quote: MessageQuote) => void
  onRemove: (id: string) => void
  children?: ReactNode
}) {
  return <>{quotes.length ? <QuoteChips quotes={quotes} onEdit={onEdit} onRemove={onRemove} /> : null}{children}</>
}

/** Both task send paths call this with the same held quote list, so a rejected send can retain it. */
export async function submitTaskQuotes<T>(quotes: { submit: <R>(send: (held: readonly MessageQuote[]) => Promise<R>) => Promise<R> }, send: (held: readonly MessageQuote[]) => Promise<T>): Promise<T> {
  return quotes.submit(send)
}
