import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createUndoableDelete } from './undoableDelete'

describe('createUndoableDelete', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('runs the delete after the grace period', async () => {
    const run = vi.fn(async (_id: string) => {})
    const q = createUndoableDelete(run, 5000)
    q.schedule('a')
    expect(run).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(5000)
    expect(run).toHaveBeenCalledWith('a')
  })

  it('undo within the grace period cancels the delete', async () => {
    const run = vi.fn(async (_id: string) => {})
    const q = createUndoableDelete(run, 5000)
    q.schedule('a')
    expect(q.undo('a')).toBe(true)
    await vi.advanceTimersByTimeAsync(6000)
    expect(run).not.toHaveBeenCalled()
    expect(q.undo('a')).toBe(false) // nothing left to undo
  })

  it('flush runs every pending delete at once', async () => {
    const run = vi.fn(async (_id: string) => {})
    const q = createUndoableDelete(run, 5000)
    q.schedule('a')
    q.schedule('b')
    await q.flush()
    expect(run.mock.calls.map((c) => c[0]).sort()).toEqual(['a', 'b'])
    await vi.advanceTimersByTimeAsync(6000)
    expect(run).toHaveBeenCalledTimes(2)
  })
})
