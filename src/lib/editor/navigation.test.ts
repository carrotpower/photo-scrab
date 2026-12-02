import { describe, it, expect } from 'vitest'
import { neighborIds } from './navigation'

describe('neighborIds', () => {
  const order = ['a', 'b', 'c']
  it('gives both neighbours in the middle', () => {
    expect(neighborIds(order, 'b')).toEqual({ prev: 'a', next: 'c', index: 1 })
  })
  it('has no prev at the start and no next at the end', () => {
    expect(neighborIds(order, 'a')).toEqual({ prev: null, next: 'b', index: 0 })
    expect(neighborIds(order, 'c')).toEqual({ prev: 'b', next: null, index: 2 })
  })
  it('knows nothing about an id that is not in the order', () => {
    expect(neighborIds(order, 'zz')).toEqual({ prev: null, next: null, index: -1 })
  })
})
