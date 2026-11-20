import type { MessageQuote } from './quote-selection'

/** Reveal the task row captured with a draft quote; works with flat and virtualized rows. */
export function revealQuotedTaskRow(quote: Pick<MessageQuote, 'rowKey'>, revealRow: (key: string, inset: number) => boolean): boolean {
  return quote.rowKey !== undefined ? revealRow(quote.rowKey, 72) : false
}

export function quoteBodyProps(quote: Pick<MessageQuote, 'role' | 'ref'>, rowKey?: string): Record<string, string> {
  return {
    'data-quote-body': '',
    'data-quote-role': quote.role,
    ...(quote.ref === undefined ? {} : { 'data-quote-ref': String(quote.ref) }),
    ...(rowKey === undefined ? {} : { 'data-row-key': rowKey }),
  }
}
