import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SelectionToolbar, useMessageSelection } from './selection-toolbar'
import { captureFromSelection, type QuoteCapture } from './types'

function select(node: Node, start = 0, end = node.textContent?.length ?? 0) {
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, end)
  const selection = window.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
}

async function selectionChanged() {
  await act(async () => {
    document.dispatchEvent(new Event('selectionchange'))
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
  })
}

afterEach(() => {
  cleanup()
  window.getSelection()?.removeAllRanges()
})

describe('captureFromSelection', () => {
  function body() {
    render(
      <div data-quote-body data-quote-role="assistant" data-quote-ref="4" data-quote-ts="2026-11-20T10:00:00Z">
        <p data-testid="prose">Some prose to quote.</p>
        <div data-quote-excluded><p data-testid="card">Session card title</p></div>
        <p data-testid="after">Trailing prose.</p>
      </div>,
    )
  }

  it('captures prose inside one body with its role, ref and time', () => {
    body()
    select(screen.getByTestId('prose').firstChild!, 5, 10)
    expect(captureFromSelection(window.getSelection()!)).toMatchObject({ excerpt: 'prose', role: 'assistant', ref: 4, ts: '2026-11-20T10:00:00Z', code: false })
  })

  it('offers nothing for a selection inside, or across, an excluded element', () => {
    body()
    select(screen.getByTestId('card').firstChild!, 0, 7)
    expect(captureFromSelection(window.getSelection()!)).toBeNull()

    const range = document.createRange()
    range.setStart(screen.getByTestId('prose').firstChild!, 0)
    range.setEnd(screen.getByTestId('after').firstChild!, 8)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
    expect(captureFromSelection(window.getSelection()!)).toBeNull()
  })
})

function Host({ onQuote }: { onQuote: (capture: QuoteCapture) => void }) {
  const capture = useMessageSelection()
  return (
    <>
      <div data-quote-body data-quote-role="user" data-quote-ref="2"><p data-testid="text">Quote me please.</p></div>
      <button type="button">Elsewhere</button>
      {capture ? <SelectionToolbar capture={capture} onQuote={onQuote} /> : null}
    </>
  )
}

describe('useMessageSelection + SelectionToolbar', () => {
  it('keeps the capture when a tap on the toolbar collapses the selection first', async () => {
    const onQuote = vi.fn()
    render(<Host onQuote={onQuote} />)
    select(screen.getByTestId('text').firstChild!, 0, 8)
    await selectionChanged()
    const quote = await screen.findByRole('button', { name: /Quote/ })

    // Touch: the tap collapses the selection before `click` fires.
    fireEvent.pointerDown(quote)
    window.getSelection()!.removeAllRanges()
    await selectionChanged()
    fireEvent.click(screen.getByRole('button', { name: /Quote/ }))

    expect(onQuote).toHaveBeenCalledWith(expect.objectContaining({ excerpt: 'Quote me', role: 'user', ref: 2 }))
    expect(screen.queryByRole('toolbar')).toBeNull()
  })

  it('hides on a click elsewhere and on Escape', async () => {
    render(<Host onQuote={vi.fn()} />)
    select(screen.getByTestId('text').firstChild!, 0, 8)
    await selectionChanged()
    await screen.findByRole('toolbar')
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }))
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull())

    select(screen.getByTestId('text').firstChild!, 6, 8)
    await selectionChanged()
    await screen.findByRole('toolbar')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('toolbar')).toBeNull()
  })
})
