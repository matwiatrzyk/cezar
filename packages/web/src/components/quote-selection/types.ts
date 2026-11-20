export { QUOTE_MAX, QUOTES_MAX, type MessageQuote } from '@/lib/message-quotes'
import { capQuoteExcerpt } from '@/lib/message-quotes'
import type { MessageQuote } from '@/lib/message-quotes'

export type QuoteRole = MessageQuote['role']

export interface QuoteCapture extends Omit<MessageQuote, 'id' | 'body'> {
  source: HTMLElement
}

// Kept beside the capture, not on it: hosts spread a capture into a stored quote.
const ranges = new WeakMap<QuoteCapture, Range>()

/** A copy of the captured range: it outlives the selection, so the toolbar can follow scrolls. */
export function captureRange(capture: QuoteCapture): Range | undefined {
  return ranges.get(capture)
}

/** Marks a host element (a toolbar, a composer chip) whose pointerdown must not drop the capture. */
export const QUOTE_ACTION_ATTR = 'data-quote-action'

export function captureFromSelection(selection: Selection, root: ParentNode = document): QuoteCapture | null {
  if (selection.isCollapsed || !selection.rangeCount) return null
  const range = selection.getRangeAt(0)
  const elementOf = (node: Node): Element | null => node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement
  const body = elementOf(range.commonAncestorContainer)?.closest<HTMLElement>('[data-quote-body]')
  if (!body || !body.isConnected || !root.contains(body)) return null
  const startBody = elementOf(range.startContainer)?.closest('[data-quote-body]')
  const endBody = elementOf(range.endContainer)?.closest('[data-quote-body]')
  if (startBody !== body || endBody !== body) return null
  // Session cards, ask cards and the like sit inside a body but are never quotable.
  if (elementOf(range.commonAncestorContainer)?.closest('[data-quote-excluded]')) return null
  for (const excluded of body.querySelectorAll('[data-quote-excluded]')) {
    if (range.intersectsNode(excluded)) return null
  }
  // One cap rule for capture and storage; it keeps a code selection's first-line indent.
  const excerpt = capQuoteExcerpt(selection.toString())
  if (excerpt.trim() === '') return null
  const row = body.closest<HTMLElement>('[data-row-key]')
  const refValue = body.dataset.quoteRef
  const ref = refValue === undefined || refValue === '' ? undefined : Number(refValue)
  const role = body.dataset.quoteRole === 'user' ? 'user' : 'assistant'
  const code = Boolean(elementOf(range.commonAncestorContainer)?.closest('pre code'))
  const ts = body.dataset.quoteTs
  const capture: QuoteCapture = {
    source: body,
    excerpt,
    code,
    role,
    ...(Number.isFinite(ref) ? { ref } : {}),
    ...(row?.dataset.rowKey ? { rowKey: row.dataset.rowKey } : {}),
    ...(ts ? { ts } : {}),
  }
  ranges.set(capture, range.cloneRange())
  return capture
}
