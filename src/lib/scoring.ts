import type { Team } from '../types'

/** 连对几题奖励一次 */
export const STREAK_FOR_BONUS = 3

/**
 * 判对 / 判错。
 * 答对 +1，连对数 +1；每连对满 3 题再奖励 +1（第 3、6、9…题）。答错连对数归零。
 */
export function applyJudge(teams: readonly Team[], idx: number, ok: boolean): { teams: Team[]; bonus: boolean } {
  const t = teams[idx]
  if (!t) return { teams: teams.slice(), bonus: false }
  let next: Team
  let bonus = false
  if (ok) {
    const streak = t.streak + 1
    bonus = streak % STREAK_FOR_BONUS === 0
    next = {
      ...t,
      score: t.score + 1 + (bonus ? 1 : 0),
      streak,
      best: Math.max(t.best, streak),
      triples: t.triples + (bonus ? 1 : 0),
    }
  } else {
    next = { ...t, streak: 0 }
  }
  return { teams: teams.map((x, i) => (i === idx ? next : x)), bonus }
}

/** 把输入框里的评分解析成 0–10、一位小数；无效时返回 null */
export function parseGuess(raw: string): number | null {
  const s = raw.trim().replace(/[，,。]/g, '.')
  if (!s) return null
  const n = Number(s)
  if (!Number.isFinite(n) || n < 0 || n > 10) return null
  return Math.round(n * 10) / 10
}


export type GuessResult = { team: number; guess: number; diff: number; points: number }

/**
 * 猜豆瓣评分的计分：一分不差 +2；否则差距最小的队（可并列）+1。
 */
export function scoreGuesses(guesses: readonly (number | null)[], rating: number): GuessResult[] {
  const valid: Omit<GuessResult, 'points'>[] = []
  guesses.forEach((g, team) => {
    if (g === null) return
    valid.push({ team, guess: g, diff: Math.round(Math.abs(g - rating) * 10) / 10 })
  })
  if (!valid.length) return []
  const best = Math.min(...valid.map((v) => v.diff))
  return valid.map((v) => ({ ...v, points: v.diff === 0 ? 2 : v.diff === best ? 1 : 0 }))
}

/** 分数最高的队；并列或全是 0 分时返回 -1 */
export function leaderIndex(teams: readonly Team[]): number {
  let best = -1
  let top = 0
  let tie = false
  teams.forEach((t, i) => {
    if (t.score > top) {
      top = t.score
      best = i
      tie = false
    } else if (t.score === top && top > 0) {
      tie = true
    }
  })
  return tie ? -1 : best
}
