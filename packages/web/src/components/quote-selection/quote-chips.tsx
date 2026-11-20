import { QuoteIcon, MessageCircleIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import type { MessageQuote } from './types'

export function QuoteChips({ quotes, onEdit, onRemove }: { quotes: readonly MessageQuote[]; onEdit: (quote: MessageQuote) => void; onRemove: (id: string) => void }) {
  if (!quotes.length) return null
  return <div data-slot="quote-chips" className="flex flex-wrap gap-1.5">{quotes.map((quote) => <QuoteChip key={quote.id} quote={quote} onEdit={onEdit} onRemove={onRemove} />)}</div>
}

function QuoteChip({ quote, onEdit, onRemove }: { quote: MessageQuote; onEdit: (quote: MessageQuote) => void; onRemove: (id: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState(quote.body)
  if (editing) return <span data-slot="quote-chip-editor" className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-1"><input autoFocus value={body} onChange={(event) => setBody(event.target.value)} aria-label="Note on quote" className="h-7 min-w-32 bg-transparent px-1 text-xs outline-none" onKeyDown={(event) => { if (event.key === 'Enter') { onEdit({ ...quote, body }); setEditing(false) } }} /><button type="button" aria-label="Save quote note" onClick={() => { onEdit({ ...quote, body }); setEditing(false) }}>Save</button></span>
  return <span data-slot="quote-chip" className="flex max-w-[300px] items-center rounded-md border border-border bg-muted/40 text-xs"><button type="button" onClick={() => setEditing(true)} className="flex min-w-0 items-center gap-1.5 truncate px-2 py-1.5 text-left hover:bg-muted"><QuoteIcon className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{quote.excerpt.slice(0, 60)}</span>{quote.body ? <MessageCircleIcon className="size-3 shrink-0" aria-label="Has note" /> : null}</button><button type="button" aria-label="Remove quote" onClick={() => onRemove(quote.id)} className="px-1.5 py-1.5 text-soft-foreground hover:text-foreground"><XIcon className="size-3.5" /></button></span>
}
