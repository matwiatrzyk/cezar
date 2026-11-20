import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { QuoteCards } from './quote-cards'

afterEach(cleanup)

const quote = (role: 'assistant' | 'user', rowKey?: string) => ({
  id: `${role}-1`, role, rowKey, ref: 7, excerpt: 'quoted text', code: false, body: '',
})

describe('QuoteCards', () => {
  it('labels both source roles clearly and only offers navigation for addressable sources', () => {
    render(<QuoteCards quotes={[quote('assistant', 'turn-seq-7:answer'), quote('user')]} onJump={vi.fn()} />)

    expect(screen.getByText('From assistant message #7')).toBeTruthy()
    expect(screen.getByText('From your earlier message #7')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Jump to message' })).toHaveLength(1)
  })

  it('lets the host decide which sources it can jump to', () => {
    render(<QuoteCards quotes={[quote('assistant')]} onJump={vi.fn()} canJump={(item) => item.ref !== undefined} />)
    expect(screen.getAllByRole('button', { name: 'Jump to message' })).toHaveLength(1)
  })
})
