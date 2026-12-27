import { describe, expect, it } from 'vitest'
import { yearChoices, yearOptions } from './choices'

describe('yearChoices', () => {
  it('四个选项，从早到晚，含正确答案，相邻至少差 3 年', () => {
    for (const answer of [1820, 1912, 1949, 1969, 1997, 2008, 2015]) {
      for (const seed of ['y0', 'y1', 'y2', 'y37', 'abc']) {
        const ys = yearChoices(answer, seed, { max: 2026 })
        expect(ys).toHaveLength(4)
        expect(ys).toContain(answer)
        for (let i = 1; i < 4; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('同一道题每次都一样，换一道题就不一样', () => {
    expect(yearChoices(2008, 'y5', { max: 2026 })).toEqual(yearChoices(2008, 'y5', { max: 2026 }))
    const all = new Set(['y1', 'y2', 'y3', 'y4', 'y5', 'y6'].map((s) => yearChoices(2008, s, { max: 2026 }).join()))
    expect(all.size).toBeGreaterThan(1)
  })

  it('答案在不同的位置都出现过（不总是第一个或最后一个）', () => {
    const pos = new Set(Array.from({ length: 40 }, (_, i) => yearChoices(1997, `y${i}`, { max: 2026 }).indexOf(1997)))
    expect(pos.size).toBe(4)
  })

  it('不超过今年；离今年很近的事，干扰项都在前面', () => {
    for (let i = 0; i < 20; i++) {
      const ys = yearChoices(2024, `y${i}`, { max: 2026 })
      expect(Math.max(...ys)).toBeLessThanOrEqual(2026)
      expect(ys).toContain(2024)
    }
  })

  it('周期性的赛事只出同一周期的年份；有陷阱年份时一定放进去', () => {
    for (let i = 0; i < 20; i++) {
      const ys = yearChoices(2008, `y${i}`, { max: 2026, every: 4 })
      for (const y of ys) expect(Math.abs((y - 2008) % 4)).toBe(0)
      const tokyo = yearChoices(2021, `y${i}`, { max: 2026, every: 4, trap: [2020], avoid: [2020] })
      expect(tokyo).toContain(2020)
      expect(tokyo).toContain(2021)
      for (const y of tokyo) if (y !== 2021) expect(Math.abs((y - 2020) % 4)).toBe(0)
    }
  })

  it('离今年很近的事，答案后面也能放干扰项（不总是最后一个）', () => {
    const pos = new Set(Array.from({ length: 30 }, (_, i) => yearChoices(2022, `y${i}`, { max: 2026 }).indexOf(2022)))
    expect(pos.has(3)).toBe(true)
    expect(pos.size).toBeGreaterThan(1)
  })

  it('歌曲题的干扰项不早于歌手出道、不晚于去世；前面放得下时答案不排第一', () => {
    for (let i = 0; i < 30; i++) {
      const jay = yearChoices(2001, `y${i}`, { max: 2026, from: 2000 })
      expect(jay[0]).toBe(2001)
      const leslie = yearChoices(2000, `y${i}`, { max: 2026, from: 1977, to: 2003 })
      expect(leslie).toContain(2000)
      expect(leslie[0]).not.toBe(2000)
      for (let k = 0; k < 4; k++) expect(leslie[k] >= 1977 && leslie[k] <= 2003 && (k === 0 || leslie[k] - leslie[k - 1] >= 3)).toBe(true)
    }
  })

  it('不用说明里提到的年份当干扰项', () => {
    const q = { id: 'y20', q: '世界上第一个网站对公众开放', year: 1991, note: '1990 年 12 月先在内部上线，1991 年 8 月对外开放' }
    for (let i = 0; i < 30; i++) expect(yearOptions({ ...q, id: `y${i}` }, 2026)).not.toContain('1990')
  })
})
