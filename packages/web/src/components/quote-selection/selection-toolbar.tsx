import { QuoteIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { captureFromSelection, type QuoteCapture } from './types'

export function useMessageSelection(onCapture: (capture: QuoteCapture) => void): QuoteCapture | null {
  const [capture, setCapture] = useState<QuoteCapture | null>(null)
  const pending = useRef<number | null>(null)
  useEffect(() => {
    const update = () => {
      if (pending.current !== null) return
      pending.current = requestAnimationFrame(() => {
        pending.current = null
        const next = typeof window.getSelection === 'function' ? captureFromSelection(window.getSelection()!) : null
        setCapture(next)
        if (next) onCapture(next)
      })
    }
    document.addEventListener('selectionchange', update)
    return () => {
      document.removeEventListener('selectionchange', update)
      if (pending.current !== null) cancelAnimationFrame(pending.current)
    }
  }, [onCapture])
  return capture
}

export function SelectionToolbar({ capture, onQuote, onDismiss }: {
  capture: QuoteCapture
  onQuote: (capture: QuoteCapture) => void
  onDismiss: () => void
}) {
  const [position, setPosition] = useState({ left: 0, top: 0 })
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null
    const rect = range?.getClientRects().item(range.getClientRects().length - 1) ?? range?.getBoundingClientRect()
    if (!rect) return
    const width = ref.current?.offsetWidth ?? 80
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + rect.width / 2 - width / 2))
    const above = rect.top - 44
    setPosition({ left, top: above >= 8 ? above : rect.bottom + 8 })
  }, [capture])
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onDismiss() }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onDismiss])
  return (
    <div ref={ref} role="toolbar" data-slot="quote-selection-toolbar" style={{ left: position.left, top: position.top }} className="fixed z-50 rounded-md border border-border bg-background p-1 shadow-modal">
      <Button size="sm" variant="outline" onPointerDown={(event) => event.preventDefault()} onClick={() => onQuote(capture)}>
        <QuoteIcon aria-hidden="true" className="size-3.5" /> Quote
      </Button>
    </div>
  )
}
