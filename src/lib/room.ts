/**
 * 手机抢答的房间状态。服务器（server/buzz.ts，Vite 插件）和网页共用这份类型和纯函数。
 * 动作都来自网络，字段不对时原样返回旧状态。
 */

export type RoomTeam = { id: string; name: string; color: string; score: number }
export type Player = { id: string; name: string; team: string | null }
export type Round = {
  /** 题目 id */
  qid: string
  /** 出题前的倒计时，手机显示“准备” */
  ready: boolean
  /** 现在能不能抢 */
  open: boolean
  /** 计时到了，停止抢答 */
  timeUp: boolean
  /**
   * 抢到的人，判错后清空。checking：他在手机上看了答案；ok：他自己判的对错，大屏照这个计分。
   * 答案不放在房间状态里（所有手机都收得到），只在 check 请求的响应里发给抢到的人，见 server/buzz.ts
   */
  winner: { team: string; player: string; checking: boolean; ok: boolean | null } | null
  /** 这题答错出局的队 */
  out: string[]
}
/**
 * 各队同时交答案的题，大屏揭晓前只显示谁交了：
 * rating 是猜豆瓣评分（交一个数），choice 是选择题（哪年发生的，从 options 里选一个）
 */
export type GuessKind = 'rating' | 'choice'
export type GuessBox = {
  qid: string
  kind: GuessKind
  /** 题面，如片名，手机上显示 */
  title: string
  /** 选择题的选项 */
  options?: string[]
  open: boolean
  /** 队 id → 交的数 / 选的选项（原样的字符串）和谁交的；同队后交的覆盖先交的 */
  values: Record<string, { v: string; by: string }>
}
/**
 * 汉字听写：大屏给拼音和释义，各队在手机上手写，揭晓时大屏亮出正确写法和各队写的字，各队自己判对错。
 * 一笔是一串坐标 [x0, y0, x1, y1, …]，每个字的格子是 CELL×CELL，格子横着排（字多了换行，见 padGrid）。
 */
export type WriteBox = {
  qid: string
  /** 几个字 */
  n: number
  pinyin: string
  hint: string
  open: boolean
  /** 揭晓后的正确写法；没揭晓是 null */
  answer: string | null
  /** 队 id → 谁交的、写的笔画。笔画只发给大屏（server/buzz.ts 里给手机的那份是空的），省流量，也免得互相看到 */
  pads: Record<string, { by: string; strokes: number[][] }>
  /** 揭晓后各队自己判的对错，判了不能改 */
  ok: Record<string, boolean>
}
/** 手写格子的边长（坐标单位） */
export const CELL = 300
/** n 个字的格子怎么排：两个字并排，三四个字排成两行两列 */
export function padGrid(n: number): { cols: number; rows: number } {
  const cols = Math.min(2, Math.max(1, n))
  return { cols, rows: Math.max(1, Math.ceil(n / cols)) }
}
const MAX_STROKES = 120
const MAX_POINTS = 8000

/** 揭晓时发给抢到的人核对的答案 */
export type Answer = { text: string; also?: string }
/**
 * 大屏现在按空格会干什么（出第一题 / 揭晓 / 下一题），主持人的手机上照这个显示一个按钮。
 * confirm：要点两次才算（比如没人答就提前揭晓）
 */
export type Cue = { label: string; confirm: boolean }
export type Room = {
  /** 服务器每次启动随机生成；手机发现它变了就自动重新报名 */
  epoch: string
  teams: RoomTeam[]
  players: Player[]
  round: Round | null
  guess: GuessBox | null
  write: WriteBox | null
  /** 主持人（玩家 id），在大屏的组队页指定；他的手机上多一个翻题按钮，不用守着电脑 */
  host: string | null
  cue: Cue | null
  /** 主持人在手机上按了几次、按的是哪个提示。大屏看到 n 变了、label 和自己当前的提示一样才执行 */
  press: { n: number; label: string }
}

export type RoomAction =
  // 主持人
  | { type: 'teams'; teams: RoomTeam[] }
  | { type: 'kick'; player: string }
  /** 大屏换了页面：上一个页面留下的抢答题和交数都清掉，手机回到“等主持人出题” */
  | { type: 'idle' }
  | { type: 'host'; player: string | null }
  | { type: 'cue'; cue: Cue | null }
  | { type: 'ready'; qid: string; answer?: Answer }
  | { type: 'open'; qid: string; answer?: Answer }
  | { type: 'close'; qid: string; timeUp?: boolean }
  | { type: 'wrong'; qid: string }
  | { type: 'guessOpen'; qid: string; kind: GuessKind; title: string; options?: string[] }
  /** clear：换题、离开页面时连交的数一起清掉，手机回到抢答器 */
  | { type: 'guessClose'; qid: string; clear?: boolean }
  | { type: 'writeOpen'; qid: string; n: number; pinyin: string; hint: string }
  /** 揭晓时带上正确写法；clear：换题、离开页面时清掉 */
  | { type: 'writeClose'; qid: string; answer?: string; clear?: boolean }
  // 手机
  | { type: 'join'; player: string; name: string; team?: string | null }
  | { type: 'pick'; player: string; team: string | null }
  /** lag：手机估的单程网络延迟（毫秒），服务器用它把按下的时刻往前推，见 server/buzz.ts */
  | { type: 'buzz'; player: string; qid: string; lag?: number }
  | { type: 'check'; player: string; qid: string }
  | { type: 'verdict'; player: string; qid: string; ok: boolean }
  | { type: 'guess'; player: string; qid: string; value: string }
  | { type: 'write'; player: string; qid: string; strokes: number[][] }
  | { type: 'writeOk'; player: string; qid: string; ok: boolean }
  /** 主持人的手机：按了翻题按钮。label 是他按的时候看到的提示，对不上（大屏已经变了）就不算 */
  | { type: 'press'; player: string; label: string }

export const NAME_MAX = 8
const MAX_PLAYERS = 40

export function emptyRoom(epoch: string): Room {
  return { epoch, teams: [], players: [], round: null, guess: null, write: null, host: null, cue: null, press: { n: 0, label: '' } }
}

const text = (x: unknown, max = 64): string | null => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : null)

export function roomReducer(r: Room, a: RoomAction): Room {
  switch (a.type) {
    case 'teams': {
      if (!Array.isArray(a.teams)) return r
      const teams = a.teams.slice(0, 8).map((t) => ({
        id: String(t?.id),
        name: String(t?.name).slice(0, 16),
        color: String(t?.color).slice(0, 16),
        score: Number(t?.score) || 0,
      }))
      // 不动玩家的选队：队伍对不上的人在手机上会看到选队页、也抢不了，
      // 但如果只是另一台设备误开了大屏推来别的队伍，原来的大屏再推一次就恢复
      return { ...r, teams }
    }
    case 'kick':
      return { ...r, players: r.players.filter((p) => p.id !== a.player), host: r.host === a.player ? null : r.host }
    case 'idle':
      return r.round || r.guess || r.write || r.cue ? { ...r, round: null, guess: null, write: null, cue: null } : r
    case 'host': {
      const host = a.player === null ? null : r.players.some((p) => p.id === a.player) ? a.player : r.host
      return host === r.host ? r : { ...r, host }
    }
    case 'cue': {
      const label = a.cue ? text(a.cue.label, 24) : null
      const cue = label ? { label, confirm: a.cue?.confirm === true } : null
      if (cue?.label === r.cue?.label && cue?.confirm === r.cue?.confirm) return r
      return { ...r, cue }
    }
    case 'writeOpen': {
      const qid = text(a.qid)
      const n = Math.floor(Number(a.n))
      if (!qid || !(n >= 1 && n <= 8)) return r
      if (r.write?.qid === qid) return r
      const write: WriteBox = { qid, n, pinyin: text(a.pinyin, 80) ?? '', hint: text(a.hint, 80) ?? '', open: true, answer: null, pads: {}, ok: {} }
      return { ...r, write, round: null, guess: null }
    }
    case 'writeClose': {
      const w = r.write
      if (!w || w.qid !== a.qid) return r
      if (a.clear === true) return { ...r, write: null }
      return w.open ? { ...r, write: { ...w, open: false, answer: text(a.answer, 16) } } : r
    }
    case 'write': {
      const w = r.write
      const team = r.players.find((p) => p.id === a.player)?.team
      if (!w || !w.open || w.qid !== a.qid || !team || !r.teams.some((t) => t.id === team)) return r
      const strokes = cleanStrokes(a.strokes)
      if (!strokes.length) return r
      return { ...r, write: { ...w, pads: { ...w.pads, [team]: { by: a.player, strokes } } } }
    }
    case 'writeOk': {
      const w = r.write
      const team = r.players.find((p) => p.id === a.player)?.team
      // 揭晓了才能判；一队只判一次，谁先点算谁的
      if (!w || w.open || w.qid !== a.qid || !team || team in w.ok || typeof a.ok !== 'boolean') return r
      if (!r.teams.some((t) => t.id === team)) return r
      return { ...r, write: { ...w, ok: { ...w.ok, [team]: a.ok } } }
    }
    case 'press':
      if (!r.host || a.player !== r.host || !r.cue || a.label !== r.cue.label) return r
      return { ...r, press: { n: r.press.n + 1, label: r.cue.label } }
    case 'ready':
    case 'open': {
      const qid = text(a.qid)
      if (!qid) return r
      const open = a.type === 'open'
      // 同一题再开（比如 React 开发模式下 effect 跑两次、计时重新开始）不清掉已经抢到的人和出局的队；
      // 已经开抢了，迟到的 ready 不会把它关回倒计时
      if (r.round?.qid === qid) {
        const round = r.round
        if (!open) return r
        return round.open ? r : { ...r, round: { ...round, ready: false, open: true, timeUp: false } }
      }
      return { ...r, round: { qid, ready: !open, open, timeUp: false, winner: null, out: [] }, guess: null, write: null }
    }
    case 'close': {
      const round = r.round
      if (!round || round.qid !== a.qid) return r
      const timeUp = a.timeUp === true
      if (!round.open && !round.ready && round.timeUp === timeUp) return r
      return { ...r, round: { ...round, ready: false, open: false, timeUp } }
    }
    case 'wrong': {
      const round = r.round
      if (!round || round.qid !== a.qid || !round.winner) return r
      return { ...r, round: { ...round, winner: null, out: [...round.out, round.winner.team] } }
    }
    case 'check':
    case 'verdict': {
      const round = r.round
      const w = round?.winner
      if (!round || !w || round.qid !== a.qid || w.player !== a.player || w.ok !== null) return r
      if (a.type === 'check') return w.checking ? r : { ...r, round: { ...round, winner: { ...w, checking: true } } }
      if (!w.checking || typeof a.ok !== 'boolean') return r
      return { ...r, round: { ...round, winner: { ...w, ok: a.ok } } }
    }
    case 'guessOpen': {
      const qid = text(a.qid)
      if (!qid || (a.kind !== 'rating' && a.kind !== 'choice')) return r
      if (r.guess?.qid === qid) return r.guess.open ? r : { ...r, guess: { ...r.guess, open: true } }
      const guess: GuessBox = { qid, kind: a.kind, title: text(a.title, 80) ?? '', open: true, values: {} }
      if (a.kind === 'choice') {
        const options = Array.isArray(a.options) ? a.options.slice(0, 6).map((o) => text(o, 12)).filter((o): o is string => !!o) : []
        if (options.length < 2 || new Set(options).size !== options.length) return r
        guess.options = options
      }
      return { ...r, guess, round: null, write: null }
    }
    case 'guessClose':
      if (!r.guess || r.guess.qid !== a.qid) return r
      if (a.clear === true) return { ...r, guess: null }
      return r.guess.open ? { ...r, guess: { ...r.guess, open: false } } : r
    case 'guess': {
      const g = r.guess
      const team = r.players.find((p) => p.id === a.player)?.team
      const v = text(a.value, 12)
      if (!g || !g.open || g.qid !== a.qid || !v || !team || !r.teams.some((t) => t.id === team)) return r
      // 选择题只收选项里的
      if (g.kind === 'choice' && !g.options?.includes(v)) return r
      if (g.values[team]?.v === v && g.values[team]?.by === a.player) return r
      return { ...r, guess: { ...g, values: { ...g.values, [team]: { v, by: a.player } } } }
    }
    case 'join': {
      const id = text(a.player)
      const name = text(a.name, NAME_MAX)
      if (!id || !name) return r
      const team = typeof a.team === 'string' && r.teams.some((t) => t.id === a.team) ? a.team : null
      if (r.players.some((p) => p.id === id)) {
        return { ...r, players: r.players.map((p) => (p.id === id ? { ...p, name, team: p.team ?? team } : p)) }
      }
      if (r.players.length >= MAX_PLAYERS) return r
      return { ...r, players: [...r.players, { id, name, team }] }
    }
    case 'pick': {
      if (a.team !== null && !r.teams.some((t) => t.id === a.team)) return r
      if (!r.players.some((p) => p.id === a.player)) return r
      return { ...r, players: r.players.map((p) => (p.id === a.player ? { ...p, team: a.team } : p)) }
    }
    case 'buzz': {
      const round = r.round
      const team = r.players.find((p) => p.id === a.player)?.team
      if (!round || round.qid !== a.qid || !round.open || round.winner) return r
      if (!team || round.out.includes(team) || !r.teams.some((t) => t.id === team)) return r
      return { ...r, round: { ...round, winner: { team, player: a.player, checking: false, ok: null } } }
    }
    default:
      return r
  }
}

/** 手机传来的笔画：只留数字，取整，限制笔数和总点数 */
function cleanStrokes(raw: unknown): number[][] {
  if (!Array.isArray(raw)) return []
  const out: number[][] = []
  let points = 0
  for (const s of raw.slice(0, MAX_STROKES)) {
    if (!Array.isArray(s)) continue
    const line = s.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).map((v) => Math.round(v))
    const even = line.slice(0, line.length - (line.length % 2))
    if (even.length < 2) continue
    points += even.length
    if (points > MAX_POINTS) break
    out.push(even)
  }
  return out
}
