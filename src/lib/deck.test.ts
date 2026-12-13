import { describe, expect, it } from 'vitest'
import { countFresh, drawNext } from './deck'

const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
const idOf = (x: { id: string }) => x.id

describe('drawNext', () => {
  it('只抽没出过的题', () => {
    const used = new Set(['a', 'b', 'c'])
    for (let i = 0; i < 20; i++) expect(drawNext(items, used, idOf)?.id).toBe('d')
  })

  it('全部出过时返回 null', () => {
    expect(drawNext(items, new Set(['a', 'b', 'c', 'd']), idOf)).toBeNull()
  })

  it('按随机数挑选', () => {
    expect(drawNext(items, new Set(), idOf, () => 0)?.id).toBe('a')
    expect(drawNext(items, new Set(), idOf, () => 0.99)?.id).toBe('d')
  })

  it('countFresh 统计剩余题数', () => {
    expect(countFresh(items, new Set(['a', 'x']), idOf)).toBe(3)
  })
})
