import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { getRunDrafts, putRunDraft } from '@/api/client'
import { queryKeys, useRunDrafts } from '@/api/queries'
import { DRAFT_TEXT_MAX } from '@open-mercato/cezar-api-client'
import { MESSAGE_QUOTES_SURFACE, normalizeMessageQuotes, type MessageQuote } from '@/lib/message-quotes'

export interface MessageQuotesState {
  quotes: MessageQuote[]
  add: (capture: Omit<MessageQuote, 'id' | 'body'>) => void
  update: (quote: MessageQuote) => void
  remove: (id: string) => void
  submit: <T>(send: (quotes: readonly MessageQuote[]) => Promise<T>) => Promise<T>
}

function parse(text: string): MessageQuote[] {
  try {
    const value: unknown = JSON.parse(text)
    return Array.isArray(value) ? normalizeMessageQuotes(value.filter((x): x is MessageQuote => Boolean(x && typeof x === 'object' && typeof (x as MessageQuote).id === 'string' && typeof (x as MessageQuote).excerpt === 'string'))) : []
  } catch { return [] }
}

export function useMessageQuotes(runId: string): MessageQuotesState {
  const queryClient = useQueryClient()
  const drafts = useRunDrafts(runId || undefined)
  const stored = drafts.data?.surfaces?.[MESSAGE_QUOTES_SURFACE]?.text ?? ''
  const [quotes, setQuotes] = useState<MessageQuote[]>(() => parse(stored))
  useEffect(() => { if (drafts.isSuccess) setQuotes(parse(stored)) }, [drafts.isSuccess, stored])
  const persist = useCallback((next: MessageQuote[]) => {
    const normalized = normalizeMessageQuotes(next)
    setQuotes(normalized)
    const text = normalized.length ? JSON.stringify(normalized) : ''
    if (text.length > DRAFT_TEXT_MAX) return
    queryClient.setQueryData(queryKeys.runs.drafts(runId), (old: any) => {
      const surfaces = { ...(old?.surfaces ?? {}) }
      if (text) surfaces[MESSAGE_QUOTES_SURFACE] = { text, images: [], updatedAt: new Date().toISOString() }
      else delete surfaces[MESSAGE_QUOTES_SURFACE]
      return { surfaces }
    })
    void putRunDraft(runId, MESSAGE_QUOTES_SURFACE, { text, images: [] }).catch(() => {})
  }, [queryClient, runId])
  const add = useCallback((capture: Omit<MessageQuote, 'id' | 'body'>) => persist([...quotes, { ...capture, id: crypto.randomUUID(), body: '' }]), [persist, quotes])
  const update = useCallback((quote: MessageQuote) => persist(quotes.map((item) => item.id === quote.id ? quote : item)), [persist, quotes])
  const remove = useCallback((id: string) => persist(quotes.filter((item) => item.id !== id)), [persist, quotes])
  const submit = useCallback(async <T>(send: (held: readonly MessageQuote[]) => Promise<T>) => {
    const held = quotes
    const result = await send(held)
    if (held.length) persist(quotes.filter((item) => !held.some((sent) => sent.id === item.id)))
    return result
  }, [persist, quotes])
  return useMemo(() => ({ quotes, add, update, remove, submit }), [quotes, add, update, remove, submit])
}
