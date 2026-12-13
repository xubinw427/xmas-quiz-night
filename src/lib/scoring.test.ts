import { describe, expect, it } from 'vitest'
import { makeTeam } from '../store/reducer'
import { applyJudge, leaderIndex, parseGuess, scoreGuesses } from './scoring'

const teams = () => [makeTeam(0), makeTeam(1), makeTeam(2)]

describe('applyJudge', () => {
  it('答对 +1 并累计连对', () => {
    const { teams: t, bonus } = applyJudge(teams(), 0, true)
    expect(t[0]).toMatchObject({ score: 1, streak: 1, best: 1 })
    expect(bonus).toBe(false)
  })

  it('连对第 3 题额外 +1，第 6 题再奖励一次', () => {
    let t = teams()
    const bonuses: boolean[] = []
    for (let i = 0; i < 6; i++) {
      const r = applyJudge(t, 1, true)
      t = r.teams
      bonuses.push(r.bonus)
    }
    expect(bonuses).toEqual([false, false, true, false, false, true])
    expect(t[1]).toMatchObject({ score: 8, streak: 6, best: 6, triples: 2 })
  })

  it('答错连对归零，不扣分，最长连对保留', () => {
    let t = applyJudge(teams(), 2, true).teams
    t = applyJudge(t, 2, true).teams
    t = applyJudge(t, 2, false).teams
    expect(t[2]).toMatchObject({ score: 2, streak: 0, best: 2 })
  })

  it('不影响其他队', () => {
    const before = teams()
    const after = applyJudge(before, 0, true).teams
    expect(after[1]).toBe(before[1])
  })
})

describe('parseGuess', () => {
  it.each([
    ['7.8', 7.8],
    [' 9 ', 9],
    ['8，5', 8.5],
    ['6.66', 6.7],
    ['0', 0],
    ['10', 10],
  ])('%s → %s', (raw, want) => {
    expect(parseGuess(raw)).toBe(want)
  })

  it.each(['', 'abc', '-1', '10.1', '11'])('无效输入 %s → null', (raw) => {
    expect(parseGuess(raw)).toBeNull()
  })
})

describe('scoreGuesses', () => {
  it('一分不差 +2，其余最接近的 +1', () => {
    const r = scoreGuesses([9.2, 8.8, 9.6], 9.6)
    expect(r.map((x) => x.points)).toEqual([0, 0, 2])
  })

  it('没人猜中时最接近的队 +1，并列都给', () => {
    const r = scoreGuesses([7.0, 8.0, 9.0], 8.5)
    expect(r.map((x) => x.points)).toEqual([0, 1, 1])
  })

  it('跳过没填的队，差值不受浮点误差影响', () => {
    const r = scoreGuesses([null, 8.7, 8.4], 8.6)
    expect(r).toEqual([
      { team: 1, guess: 8.7, diff: 0.1, points: 1 },
      { team: 2, guess: 8.4, diff: 0.2, points: 0 },
    ])
  })

  it('都没填时没有结果', () => {
    expect(scoreGuesses([null, null], 7)).toEqual([])
  })
})

describe('leaderIndex', () => {
  it('唯一最高分才算领先', () => {
    const t = teams()
    expect(leaderIndex(t)).toBe(-1)
    t[1] = { ...t[1], score: 3 }
    expect(leaderIndex(t)).toBe(1)
    t[2] = { ...t[2], score: 3 }
    expect(leaderIndex(t)).toBe(-1)
  })
})
