import type { MessageQuote } from './quote-selection'

/** Compose review send-back content while retaining quotes until the delivery succeeds. */
export function submitReviewQuotes<T>(quotes: { submit: <R>(send: (held: readonly MessageQuote[]) => Promise<R>) => Promise<R> }, send: (held: readonly MessageQuote[]) => Promise<T>): Promise<T> {
  return quotes.submit(send)
}
