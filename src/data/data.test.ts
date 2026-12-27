import { describe, expect, it } from 'vitest'
import { dictation, foods, lyrics, poems, provinces, quotes, trivia, words, world, years } from '.'
import { yearOptions } from '../lib/choices'

const dups = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i)

describe('古诗词题库', () => {
  it('每条都有上句、下句、诗题和朝代，难度是 1–3', () => {
    for (const p of poems) {
      expect(p.up && p.down && p.title && p.dynasty, JSON.stringify(p)).toBeTruthy()
      expect([1, 2, 3]).toContain(p.level)
    }
  })

  it('上句不重复', () => {
    expect(dups(poems.map((p) => p.up))).toEqual([])
  })
})

describe('年份题库', () => {
  it('年份是 1800 到今年之间的整数', () => {
    const thisYear = new Date().getFullYear()
    for (const y of years) expect(Number.isInteger(y.year) && y.year >= 1800 && y.year <= thisYear, y.q).toBe(true)
  })

  it('每道题都能出四个选项：含正确答案、不超过今年、不用说明里提到的年份（陷阱年份除外）', () => {
    const thisYear = new Date().getFullYear()
    for (const y of years) {
      const opts = yearOptions(y, thisYear).map(Number)
      expect(new Set(opts).size, y.q).toBe(4)
      expect(opts, y.q).toContain(y.year)
      expect(Math.max(...opts), y.q).toBeLessThanOrEqual(thisYear)
      const mentioned = [...`${y.q} ${y.note}`.matchAll(/\d{4}/g)].map((m) => Number(m[0])).filter((n) => n !== y.year && !y.trap?.includes(n))
      for (const n of mentioned) expect(opts, `${y.q}：说明里有 ${n}`).not.toContain(n)
      for (const t of y.trap ?? []) expect(opts, `${y.q}：陷阱年份 ${t}`).toContain(t)
      // 不是周期性赛事的，干扰项不出“今年”（题库里都是过去的事，一眼就能排除）
      if (!y.every) for (const o of opts) if (o !== y.year) expect(o, y.q).toBeLessThan(thisYear)
      for (const o of opts) expect(o >= (y.from ?? 0) && o <= (y.to ?? thisYear), `${y.q}：${o}`).toBe(true)
    }
  })

  it('周期性的赛事：干扰项都在同一个周期上（不然一眼就能排除）', () => {
    const thisYear = new Date().getFullYear()
    for (const y of years) {
      if (!y.every) continue
      const base = y.trap?.[0] ?? y.year
      for (const o of yearOptions(y, thisYear).map(Number)) {
        if (o !== y.year) expect(Math.abs((o - base) % y.every), `${y.q}：${o}`).toBe(0)
      }
    }
  })

  it('答案排在 A、B、C、D 的次数差不多（不能“蒙最后一个”就多对）', () => {
    const thisYear = new Date().getFullYear()
    const pos = [0, 0, 0, 0]
    for (const y of years) pos[yearOptions(y, thisYear).indexOf(String(y.year))]++
    for (const n of pos) expect(n / years.length, pos.join('/')).toBeGreaterThan(0.15)
    for (const n of pos) expect(n / years.length, pos.join('/')).toBeLessThan(0.35)
  })

  it('分类只有五种，事件不重复', () => {
    for (const y of years) expect(['科技', '娱乐', '音乐', '体育', '历史']).toContain(y.cat)
    expect(dups(years.map((y) => y.q))).toEqual([])
  })
})

describe('美食特产题库', () => {
  const valid = new Set([...provinces.map((p) => p.short), '台湾', '香港', '澳门'])

  it('答案和“也算对”都是有效的省份', () => {
    for (const f of foods) {
      expect(valid.has(f.prov), `${f.name}：${f.prov}`).toBe(true)
      for (const a of f.accept) expect(valid.has(a) && a !== f.prov, `${f.name}：${a}`).toBe(true)
    }
  })

  it('名字里不直接带出答案省份，名字不重复', () => {
    for (const f of foods) expect(f.name.includes(f.prov), f.name).toBe(false)
    expect(dups(foods.map((f) => f.name))).toEqual([])
  })
})

describe('世界知多少题库', () => {
  it('每条都有题面和答案，类别只有品牌和首都，题面不重复', () => {
    for (const w of world) {
      expect(w.q && w.a, JSON.stringify(w)).toBeTruthy()
      expect(['品牌', '首都']).toContain(w.kind)
    }
    expect(dups(world.map((w) => w.q))).toEqual([])
  })

  it('品牌名里不直接带出国家', () => {
    for (const w of world) if (w.kind === '品牌') expect(w.q.includes(w.a), w.q).toBe(false)
  })
})

describe('这字怎么念题库', () => {
  it('拼音的音节数和字数一样，词不重复，分类有效', () => {
    for (const w of words) {
      expect(w.pinyin.split(' ').length, w.word).toBe([...w.word].length)
      expect(['常读错', '生僻字', '难词', '人名', '姓氏', '地名']).toContain(w.tag)
    }
    expect(dups(words.map((w) => w.word))).toEqual([])
  })
})

describe('常识问答题库', () => {
  it('每条都有题面和答案，分类有效，题面不重复、不太长', () => {
    for (const t of trivia) {
      expect(t.q && t.a, JSON.stringify(t)).toBeTruthy()
      expect(['文化', '历史', '地理', '自然', '人体', '数理', '文体', '生活']).toContain(t.cat)
      expect(t.q.length, t.q).toBeLessThanOrEqual(36)
    }
    expect(dups(trivia.map((t) => t.q))).toEqual([])
  })

  it('题面里不直接带出答案（“是 A 还是 B”这种二选一的除外）', () => {
    for (const t of trivia) if (!t.q.includes('还是')) expect(t.q.includes(t.a), t.q).toBe(false)
  })
})

describe('汉字听写词库', () => {
  it('2–4 个字，拼音的音节数和字数一样，难度 1–3，词不重复', () => {
    for (const d of dictation) {
      const n = [...d.word].length
      expect(n >= 2 && n <= 4, d.word).toBe(true)
      expect(d.pinyin.split(' ').length, d.word).toBe(n)
      expect([1, 2, 3]).toContain(d.level)
    }
    expect(dups(dictation.map((d) => d.word))).toEqual([])
  })

  it('大屏上的释义里不出现要写的字（很虚的字除外）', () => {
    const FREE = '的不一之而是有人'
    for (const d of dictation) {
      const leaked = [...d.word].filter((ch) => !FREE.includes(ch) && d.hint.includes(ch))
      expect(leaked, `${d.word}：${d.hint}`).toEqual([])
    }
  })

  it('不和“这字怎么念”的词重复（同一晚上先玩哪个都不会漏题）', () => {
    const read = new Set(words.map((w) => w.word))
    expect(dictation.filter((d) => read.has(d.word)).map((d) => d.word)).toEqual([])
  })
})

describe('歌词题库', () => {
  it('每条都有上句、下句、歌名和歌手，上句不重复', () => {
    for (const l of lyrics) expect(l.up && l.down && l.song && l.singer, JSON.stringify(l)).toBeTruthy()
    expect(dups(lyrics.map((l) => l.up))).toEqual([])
  })
})

describe('台词题库', () => {
  it('每条都有台词和出处，出处不带书名号，台词不重复', () => {
    for (const q of quotes) {
      expect(q.quote && q.work, JSON.stringify(q)).toBeTruthy()
      expect(/[《》]/.test(q.work + q.accept.join('')), q.work).toBe(false)
    }
    expect(dups(quotes.map((q) => q.quote))).toEqual([])
  })
})
