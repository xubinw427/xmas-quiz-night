import { applyJudge } from '../lib/scoring'
import type { DeckId, Settings, Team } from '../types'

export const TEAM_COLORS = ['#d0574b', '#5f9b7c', '#c9a96a', '#6f8fc9']
export const DEFAULT_NAMES = ['红队', '绿队', '金队', '蓝队']
export const MIN_TEAMS = 2
export const MAX_TEAMS = 4
const MAX_HISTORY = 40

/** tag：这一步是哪次判分（抢答时是“题目 id/抢到的人”），用来看这次判分有没有被撤销 */
export type Snapshot = { teams: Team[]; active: number; tag?: string }

export type GameEvent = {
  id: number
  tone: 'triple' | 'good' | 'bad' | 'info'
  text: string
}

export type State = {
  teams: Team[]
  /** 当前作答的队 */
  active: number
  /** 每个游戏已经出过的题 */
  used: Partial<Record<DeckId, string[]>>
  /** 每个游戏当前这道题，刷新页面也能接着出 */
  current: Partial<Record<DeckId, string>>
  settings: Settings
  /** 撤销用的计分快照 */
  history: Snapshot[]
  /** 今晚一共出了多少题 */
  asked: number
  /** 最近一次需要提示的事件（不持久化） */
  event: GameEvent | null
}

export type Action =
  | { type: 'judge'; team: number; ok: boolean; tag?: string }
  | { type: 'adjust'; team: number; delta: number }
  | { type: 'award'; awards: { team: number; points: number }[]; note?: string; tag?: string }
  | { type: 'undo' }
  | { type: 'setActive'; team: number }
  | { type: 'rotate' }
  | { type: 'draw'; deck: DeckId; id: string | null }
  | { type: 'resetDeck'; deck: DeckId; ids: string[] }
  | { type: 'resetAllDecks' }
  | { type: 'renameTeam'; team: number; name: string }
  | { type: 'setTeamColor'; team: number; color: string }
  | { type: 'addTeam' }
  | { type: 'removeTeam'; team: number }
  | { type: 'newGame' }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'notify'; tone: GameEvent['tone']; text: string }

let teamSeq = 0
export function makeTeam(i: number): Team {
  teamSeq += 1
  return {
    id: `t${Date.now().toString(36)}${teamSeq}`,
    name: DEFAULT_NAMES[i] ?? `第${i + 1}队`,
    color: TEAM_COLORS[i % TEAM_COLORS.length],
    score: 0,
    streak: 0,
    best: 0,
    triples: 0,
  }
}

export const DEFAULT_SETTINGS: Settings = { timerSec: 30, sound: true, autoRotate: true, buzz: false, studySec: 90 }

export function initialState(): State {
  return {
    teams: [0, 1, 2].map(makeTeam),
    active: 0,
    used: {},
    current: {},
    settings: DEFAULT_SETTINGS,
    history: [],
    asked: 0,
    event: null,
  }
}

let eventSeq = 0
const ev = (tone: GameEvent['tone'], text: string): GameEvent => ({ id: ++eventSeq, tone, text })

function snap(s: State, tag?: string): State['history'] {
  return [...s.history, tag ? { teams: s.teams, active: s.active, tag } : { teams: s.teams, active: s.active }].slice(-MAX_HISTORY)
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'judge': {
      const t = s.teams[a.team]
      if (!t) return s
      const { teams, bonus } = applyJudge(s.teams, a.team, a.ok)
      return {
        ...s,
        teams,
        history: snap(s, a.tag),
        event: bonus
          ? ev('triple', `三连！${t.name}额外 +1`)
          : a.ok
            ? ev('good', `${t.name} +1`)
            : ev('bad', `${t.name}没答对`),
      }
    }
    case 'adjust': {
      const t = s.teams[a.team]
      if (!t) return s
      return {
        ...s,
        history: snap(s),
        teams: s.teams.map((x, i) => (i === a.team ? { ...x, score: x.score + a.delta } : x)),
        event: ev('info', `${t.name} ${a.delta > 0 ? '+' : '−'}${Math.abs(a.delta)}`),
      }
    }
    case 'award': {
      if (!a.awards.length) return a.note ? { ...s, event: ev('info', a.note) } : s
      const add = new Map(a.awards.map((x) => [x.team, x.points]))
      return {
        ...s,
        history: snap(s, a.tag),
        teams: s.teams.map((t, i) => (add.has(i) ? { ...t, score: t.score + (add.get(i) ?? 0) } : t)),
        event: a.note ? ev('good', a.note) : s.event,
      }
    }
    case 'undo': {
      const last = s.history[s.history.length - 1]
      if (!last) return { ...s, event: ev('info', '没有可以撤销的计分') }
      // 队伍增删后旧快照可能对不上，只按 id 恢复分数
      const byId = new Map(last.teams.map((t) => [t.id, t]))
      return {
        ...s,
        teams: s.teams.map((t) => {
          const old = byId.get(t.id)
          return old ? { ...t, score: old.score, streak: old.streak, best: old.best, triples: old.triples } : t
        }),
        active: Math.min(last.active, s.teams.length - 1),
        history: s.history.slice(0, -1),
        event: ev('info', '已撤销上一步'),
      }
    }
    case 'setActive':
      return a.team >= 0 && a.team < s.teams.length ? { ...s, active: a.team } : s
    case 'rotate':
      return { ...s, active: (s.active + 1) % s.teams.length }
    case 'draw': {
      if (a.id === null) {
        const current = { ...s.current }
        delete current[a.deck]
        return { ...s, current }
      }
      const used = s.used[a.deck] ?? []
      return {
        ...s,
        current: { ...s.current, [a.deck]: a.id },
        used: { ...s.used, [a.deck]: used.includes(a.id) ? used : [...used, a.id] },
        asked: s.asked + 1,
      }
    }
    case 'resetDeck': {
      const drop = new Set(a.ids)
      return { ...s, used: { ...s.used, [a.deck]: (s.used[a.deck] ?? []).filter((id) => !drop.has(id)) } }
    }
    case 'resetAllDecks':
      return { ...s, used: {}, current: {}, asked: 0, event: ev('info', '所有题库已重洗') }
    case 'renameTeam':
      return { ...s, teams: s.teams.map((t, i) => (i === a.team ? { ...t, name: a.name } : t)) }
    case 'setTeamColor':
      return { ...s, teams: s.teams.map((t, i) => (i === a.team ? { ...t, color: a.color } : t)) }
    case 'addTeam': {
      if (s.teams.length >= MAX_TEAMS) return s
      const taken = new Set(s.teams.map((t) => t.color))
      const t = makeTeam(s.teams.length)
      const color = TEAM_COLORS.find((c) => !taken.has(c)) ?? t.color
      return { ...s, teams: [...s.teams, { ...t, color }] }
    }
    case 'removeTeam': {
      if (s.teams.length <= MIN_TEAMS) return s
      const teams = s.teams.filter((_, i) => i !== a.team)
      const active = s.active > a.team ? s.active - 1 : Math.min(s.active, teams.length - 1)
      return { ...s, teams, active }
    }
    case 'newGame':
      return {
        ...s,
        history: snap(s),
        teams: s.teams.map((t) => ({ ...t, score: 0, streak: 0, best: 0, triples: 0 })),
        active: 0,
        event: ev('info', '分数已清零，新的一局开始'),
      }
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch } }
    case 'notify':
      return { ...s, event: ev(a.tone, a.text) }
  }
}

/** 从 localStorage 读回来的数据可能缺字段或被改坏，这里兜底 */
export function revive(raw: unknown): State {
  const base = initialState()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<State>
  const teams =
    Array.isArray(r.teams) && r.teams.length >= MIN_TEAMS && r.teams.length <= MAX_TEAMS
      ? r.teams.map((t, i) => ({ ...makeTeam(i), ...t }))
      : base.teams
  return {
    ...base,
    teams,
    active: typeof r.active === 'number' && r.active < teams.length ? r.active : 0,
    used: r.used && typeof r.used === 'object' ? r.used : {},
    current: r.current && typeof r.current === 'object' ? r.current : {},
    settings: { ...DEFAULT_SETTINGS, ...(r.settings ?? {}) },
    history: Array.isArray(r.history) ? r.history.slice(-MAX_HISTORY) : [],
    asked: typeof r.asked === 'number' ? r.asked : 0,
  }
}
