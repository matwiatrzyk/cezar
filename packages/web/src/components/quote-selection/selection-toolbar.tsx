import { QuoteIcon, XIcon } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { QUOTE_MAX } from '@/lib/message-quotes'
import { captureFromSelection, captureRange, QUOTE_ACTION_ATTR, type QuoteCapture } from './types'

const GAP = 8
const HEIGHT = 44

/**
 * The last valid capture. A collapsed selection keeps it: on touch, tapping the toolbar collapses
 * the selection before `click` (spec 2026-11-20, § 1). A new non-empty selection replaces it; a
 * pointerdown outside every `data-quote-action` element, or its source leaving the DOM, drops it.
 */
export function useMessageSelection(): QuoteCapture | null {
  const [capture, setCapture] = useState<QuoteCapture | null>(null)
  const pending = useRef<number | null>(null)
  useEffect(() => {
    const update = () => {
      if (pending.current !== null) return
      pending.current = requestAnimationFrame(() => {
        pending.current = null
        const selection = typeof window.getSelection === 'function' ? window.getSelection() : null
        if (!selection || selection.isCollapsed) {
          setCapture((current) => (current && !current.source.isConnected ? null : current))
          return
        }
        setCapture(captureFromSelection(selection))
      })
    }
    const outside = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest(`[${QUOTE_ACTION_ATTR}]`)) return
      setCapture(null)
    }
    document.addEventListener('selectionchange', update)
    document.addEventListener('pointerdown', outside, true)
    return () => {
      document.removeEventListener('selectionchange', update)
      document.removeEventListener('pointerdown', outside, true)
      if (pending.current !== null) cancelAnimationFrame(pending.current)
    }
  }, [])
  return capture
}

function anchorRect(capture: QuoteCapture): DOMRect | undefined {
  const selection = window.getSelection()
  const live = selection && !selection.isCollapsed && selection.rangeCount ? selection.getRangeAt(0) : undefined
  const range = live ?? captureRange(capture)
  if (!range || typeof range.getClientRects !== 'function') return undefined
  const rects = range.getClientRects()
  return rects.item(rects.length - 1) ?? range.getBoundingClientRect()
}

/** Floating "Quote" action at the selection. Hides itself after Quote, Esc, or ✕ for that capture. */
export function SelectionToolbar({ capture, onQuote, onDismiss, showClose = false, placement = 'above' }: {
  capture: QuoteCapture
  onQuote: (capture: QuoteCapture) => void
  onDismiss?: () => void
  /** A ✕ beside Quote, for hosts with no other obvious way out (the manager chat). */
  showClose?: boolean
  /** `below` on touch, where the native selection callout owns the space above. */
  placement?: 'above' | 'below'
}) {
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const [dismissed, setDismissed] = useState<QuoteCapture | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const hidden = dismissed === capture
  const dismiss = useCallback(() => {
    setDismissed(capture)
    onDismiss?.()
  }, [capture, onDismiss])

  const place = useCallback(() => {
    const rect = anchorRect(capture) ?? capture.source.getBoundingClientRect()
    // Off screen or gone: a fixed toolbar would float over unrelated text.
    if (!capture.source.isConnected || rect.bottom < 0 || rect.top > window.innerHeight) {
      setPosition(null)
      return
    }
    const width = ref.current?.offsetWidth ?? 80
    const left = Math.max(GAP, Math.min(window.innerWidth - width - GAP, rect.left + rect.width / 2 - width / 2))
    const above = rect.top - HEIGHT
    const below = rect.bottom + GAP
    setPosition({ left, top: placement === 'below' || above < GAP ? below : above })
  }, [capture, placement])

  useLayoutEffect(() => {
    if (!hidden) place()
  }, [hidden, place])

  useEffect(() => {
    if (hidden) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss() }
    // Capture phase: the transcript scroller is not the window, and scroll does not bubble.
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      window.removeEventListener('keydown', onKey)
    }
  }, [dismiss, hidden, place])

  if (hidden) return null
  const truncated = capture.excerpt.length === QUOTE_MAX && capture.excerpt.endsWith('…')
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Quote selection"
      data-slot="quote-selection-toolbar"
      {...{ [QUOTE_ACTION_ATTR]: '' }}
      style={position ? { left: position.left, top: position.top } : { visibility: 'hidden', left: 0, top: 0 }}
      className="fixed z-50 flex items-center gap-1 rounded-md border border-border bg-background p-1 shadow-modal"
    >
      <Button
        size="sm"
        variant="outline"
        className="pointer-coarse:min-h-11"
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => {
          onQuote(capture)
          dismiss()
        }}
      >
        <QuoteIcon aria-hidden="true" className="size-3.5" /> {truncated ? `Quote (first ${QUOTE_MAX} characters)` : 'Quote'}
      </Button>
      {showClose ? (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Close quote selection"
          className="pointer-coarse:size-11"
          onPointerDown={(event) => event.preventDefault()}
          onClick={dismiss}
        >
          <XIcon aria-hidden="true" className="size-3.5" />
        </Button>
      ) : null}
    </div>
  )
}
