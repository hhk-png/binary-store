import { describe, expect, it } from 'vitest'
import { loadBinary } from '../src/index'

describe('first', () => {
  it('binaryStore', async () => {
    const store = await loadBinary(new Uint8Array([1, 2, 3]))
    expect(store.currentArrayBuffer).toEqual(new Uint8Array([1, 2, 3]).buffer)
    expect(true).toBe(true)
  })
})
