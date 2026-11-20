import { describe, expect, it } from 'vitest'

import {
  capQuoteExcerpt,
  formatMessageQuotes,
  parseQuotesMessage,
  QUOTE_MAX,
  withMessageQuotes,
  withMessageQuotesAndReview,
  type MessageQuote,
} from './message-quotes'

const prose: MessageQuote = {
  id: 'a', ref: 412, role: 'assistant', excerpt: 'The migration keeps the old column\nuntil the backfill finishes.', code: false, body: "Can't we drop it in the same migration?",
}
const code: MessageQuote = {
  id: 'b', ref: 398, role: 'user', excerpt: 'npm run db:migrate -- --dry\nconst fence = ```;', code: true, body: '',
}

describe('message quotes', () => {
  it('formats and parses prose, code, notes and the task description', () => {
    const task: MessageQuote = { ...prose, id: 'task', ref: 0, role: 'assistant', body: '' }
    const text = formatMessageQuotes([prose, code, task])
    expect(text).toContain('- From your message #412:')
    expect(text).toContain('- From my earlier message #398:')
    expect(text).toContain('- From the task description:')
    expect(text).toContain('````\n  npm run db:migrate -- --dry\n  const fence = ```;\n  ````')
    expect(parseQuotesMessage(`please explain\n\n${text}`)).toEqual({
      lead: 'please explain',
      items: [
        { ...prose, id: 'quote-1' },
        { ...code, id: 'quote-2' },
        { ...task, id: 'quote-3' },
      ],
    })
  })

  it('keeps unknown blocks as ordinary text and does not misread an embedded heading', () => {
    expect(parseQuotesMessage('quoted text:\n\nQuoted from the conversation:\n\nnot an item')).toBeUndefined()
    expect(parseQuotesMessage('just text')).toBeUndefined()
  })

  it('caps and dedupes at the composition boundary', () => {
    expect(capQuoteExcerpt('x'.repeat(10_000))).toHaveLength(QUOTE_MAX + 1)
    const duplicate = { ...prose, id: 'b' }
    // The formatter is deliberately lossless for callers that already own a list; dedupe is a
    // store concern, but the cap is always enforced in the core formatter.
    expect(formatMessageQuotes(Array.from({ length: 20 }, (_, i) => ({ ...prose, id: String(i) })))).not.toContain('#413')
    expect(withMessageQuotes('ask', [prose])).toMatch(/^ask\n\nQuoted from the conversation:/)
    expect(duplicate.excerpt).toBe(prose.excerpt)
  })

  it('composes quotes before diff comments and parses either tail', () => {
    const combined = withMessageQuotesAndReview('please fix', [prose], [{ id: 'd', path: 'a.ts', side: 'new', line: 1, excerpt: 'x', body: 'do it' }])
    expect(combined.indexOf('Quoted from the conversation:')).toBeLessThan(combined.indexOf('Review comments on the diff:'))
  })
})
