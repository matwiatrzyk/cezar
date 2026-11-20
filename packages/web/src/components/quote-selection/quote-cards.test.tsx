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
    expect(screen.getAllByRole('button', { name: /^Jump to message/ })).toHaveLength(1)
  })

  it('lets the host decide which sources it can jump to', () => {
    render(<QuoteCards quotes={[quote('assistant')]} onJump={vi.fn()} canJump={(item) => item.ref !== undefined} />)
    expect(screen.getAllByRole('button', { name: /^Jump to message/ })).toHaveLength(1)
  })

  it('names each jump by its source, so the buttons are told apart', () => {
    render(<QuoteCards quotes={[quote('assistant', 'turn-seq-7:a'), { ...quote('user', 'turn-seq-9:user'), id: 'u', ref: 9 }]} onJump={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Jump to message: From assistant message #7' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Jump to message: From your earlier message #9' })).toBeTruthy()
  })

  it('reads a task quote with ref 0 as the task description, and a manager seq 0 as a message', () => {
    const first = { ...quote('user', 'task'), ref: 0 }
    const task = render(<QuoteCards quotes={[first]} onJump={vi.fn()} />)
    expect(screen.getByText('From the task description')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Jump to message: From the task description' })).toBeTruthy()
    task.unmount()

    // The manager passes its own canJump; its seq 0 is an ordinary message.
    render(<QuoteCards quotes={[first]} onJump={vi.fn()} canJump={(item) => item.ref !== undefined} />)
    expect(screen.getByText('From your earlier message #0')).toBeTruthy()
    expect(screen.queryByText('From the task description')).toBeNull()
  })

  it('reads an assistant quote with ref 0 as the reply to the task, in a task only', () => {
    const reply = { ...quote('assistant', 'reply'), ref: 0, rowKey: 'turn-fallback-reply' }
    const task = render(<QuoteCards quotes={[reply]} onJump={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Jump to message: From the reply to the task' })).toBeTruthy()
    task.unmount()
    render(<QuoteCards quotes={[reply]} onJump={vi.fn()} canJump={(item) => item.ref !== undefined} />)
    expect(screen.getByText('From assistant message #0')).toBeTruthy()
  })
})
