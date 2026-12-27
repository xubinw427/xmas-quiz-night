/** 选择题选项的字母 */
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

/** 字符串 → 32 位整数，给随机数当种子（FNV-1a） */
function hash(s: string): number {
  let h = 2166136261
  for (const c of s) {
    h ^= c.codePointAt(0) ?? 0
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** 可复现的随机数（mulberry32）：同一个种子每次出同样的序列 */
function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 从 lo 到 hi（含）之间随机取一个整数 */
const between = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1))

/** 打乱（Fisher–Yates），用给定的随机数 */
function shuffled<T>(xs: readonly T[], rng: () => number): T[] {
  const a = xs.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export type YearChoiceOpts = {
  /** 选项不超过这一年（今年） */
  max: number
  /** 不拿来当干扰项的年份（题目说明里提到的，免得有人拿说明抬杠） */
  avoid?: readonly number[]
  /** 几年办一次：干扰项只出同一个周期上的年份 */
  every?: number
  /** 一定要当干扰项的年份（比如推迟举办的赛事原定的那一年） */
  trap?: readonly number[]
  /** 干扰项不早于 / 不晚于这一年（歌曲题：歌手出道、去世或解散的年份，出道前的年份一眼就能排除） */
  from?: number
  to?: number
}

/**
 * “哪年发生的”的四个选项：正确年份加三个干扰项，从早到晚排。
 * 同一道题每次都一样（拿题目 id 当种子），刷新页面不会变。
 * 答案排在 A、B、C、D 的机会一样（先定答案排第几，再在前后放干扰项；离今年太近、后面放不下的除外），
 * 免得“蒙最后一个”就能多对。
 * 普通的题：干扰项离答案不远不近，越早的事间隔越大（大家对老事件只知道个大概），相邻至少差 3 年；
 * 干扰项最晚到去年：题库里都是过去的事，选项里有“今年”一眼就能排除。
 * 周期性的赛事（every）：干扰项只出同一个周期上的年份；有陷阱年份（trap）的以它为周期的基准。
 * 有 from / to 的（歌曲题）：干扰项只在这几年里出（歌手出道前、去世后的年份一眼就能排除）。
 */
export function yearChoices(answer: number, seed: string, opts: YearChoiceOpts): number[] {
  const rng = seeded(hash(seed))
  const avoid = new Set(opts.avoid ?? [])
  const traps = (opts.trap ?? []).filter((t) => t !== answer && t <= opts.max)
  for (const t of traps) avoid.delete(t)

  if (opts.every) {
    // 周期上的候选年份：以陷阱年份（没有就用答案）为基准，前后各取几届
    const base = traps[0] ?? answer
    const cands: number[] = []
    for (let k = -6; k <= 6; k++) {
      const y = base + k * opts.every
      if (y !== answer && y <= opts.max && !avoid.has(y) && !traps.includes(y)) cands.push(y)
    }
    const below = cands.filter((y) => y < answer).sort((a, b) => b - a)
    const above = cands.filter((y) => y > answer).sort((a, b) => a - b)
    const need = 3 - traps.length
    const trapBelow = traps.filter((t) => t < answer).length
    // 答案排第几：在放得下的位置里随机挑
    const places = [0, 1, 2, 3].filter((p) => p - trapBelow >= 0 && p - trapBelow <= below.length && need - (p - trapBelow) >= 0 && need - (p - trapBelow) <= above.length)
    const p = places.length ? places[Math.floor(rng() * places.length)] : trapBelow
    const nb = Math.max(0, Math.min(below.length, p - trapBelow))
    const picked = [...traps, ...below.slice(0, nb), ...above.slice(0, need - nb)]
    return [...picked, answer].sort((a, b) => a - b)
  }

  const [lo, hi] = answer < 1950 ? [8, 20] : answer < 1990 ? [4, 12] : [3, 8]
  const top = Math.max(answer, Math.min(opts.max - 1, opts.to ?? Infinity))
  const bottom = Math.min(answer, opts.from ?? -Infinity)
  const room = top - answer
  const below = answer - bottom
  // 答案排第几（p）：前面放得下 p 个、后面放得下 3 - p 个（间隔至少 lo）的位置里随机挑。
  // 有 from 的歌曲题例外，答案尽量往后排：出道头几年的歌前面放不下干扰项，答案只能排前面，
  // 随机挑的话歌曲题里答案近一半排 A；尽量往后排，整体大约是 A 19%、B 30%、C 23%、D 27%
  const places = [0, 1, 2, 3].filter((p) => room >= (3 - p) * lo && below >= p * lo)
  for (const p of opts.from === undefined ? shuffled(places, rng) : places.reverse()) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const ys = [answer]
      let left = below
      for (let n = p; n > 0; n--) {
        // 前面还要放 n 个：这一个最多用掉“给后面每个留够 lo”之外的部分
        const g = between(rng, lo, Math.min(hi, left - (n - 1) * lo))
        ys.unshift(ys[0] - g)
        left -= g
      }
      left = room
      for (let n = 3 - p; n > 0; n--) {
        const g = between(rng, lo, Math.min(hi, left - (n - 1) * lo))
        ys.push(ys[ys.length - 1] + g)
        left -= g
      }
      if (ys.every((y) => y === answer || !avoid.has(y))) return ys
    }
  }
  // 兜底：干扰项先往答案前面放，范围里放不下再往后放，还不够就不管范围了
  const ys = [answer]
  for (let y = answer - lo; ys.length < 4 && y >= bottom; y -= lo) if (!avoid.has(y)) ys.unshift(y)
  for (let y = answer + lo; ys.length < 4 && y <= top; y += lo) if (!avoid.has(y)) ys.push(y)
  for (let y = ys[0] - lo; ys.length < 4; y -= lo) if (!avoid.has(y)) ys.unshift(y)
  return ys
}

/** 一道年份题的选项：说明和题面里出现的其他年份不拿来当干扰项（陷阱年份除外） */
export function yearOptions(q: { id: string; q: string; year: number; note?: string; every?: number; trap?: number[]; from?: number; to?: number }, max: number): string[] {
  const avoid = [...`${q.q} ${q.note ?? ''}`.matchAll(/\d{4}/g)].map((m) => Number(m[0])).filter((n) => n !== q.year)
  return yearChoices(q.year, q.id, { max, avoid, every: q.every, trap: q.trap, from: q.from, to: q.to }).map(String)
}
