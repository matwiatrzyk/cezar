import type { ReactNode } from 'react'
import { QuoteCards } from './quote-selection'
import type { MessageQuote } from './quote-selection'

/** Presentational task-message quote block; the transcript supplies the jump resolver. */
export function TaskQuoteCards({ quotes, onJump, children }: { quotes: readonly MessageQuote[]; onJump?: (quote: MessageQuote) => void; children?: ReactNode }) {
  return <>{children}{quotes.length ? <QuoteCards quotes={quotes} onJump={onJump} /> : null}</>
}

export function QuoteMessageBody({ lead, quotes, onJump }: { lead: ReactNode; quotes: readonly MessageQuote[]; onJump?: (quote: MessageQuote) => void }) {
  return <div data-slot="quote-message-body">{lead}<TaskQuoteCards quotes={quotes} onJump={onJump} /></div>
}
