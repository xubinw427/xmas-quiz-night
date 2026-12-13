import { describe, expect, it } from 'vitest'
import { initialState, reducer, revive, type Action, type State } from './reducer'

const run = (actions: Action[], s: State = initialState()) => actions.reduce(reducer, s)

describe('reducer', () => {
  it('判对加分、三连有提示事件', () => {
    const s = run([
      { type: 'judge', team: 0, ok: true },
      { type: 'judge', team: 0, ok: true },
      { type: 'judge', team: 0, ok: true },
    ])
    expect(s.teams[0].score).toBe(4)
    expect(s.event?.tone).toBe('triple')
  })

  it('撤销恢复上一步的分数和连对', () => {
    const s = run([
      { type: 'judge', team: 1, ok: true },
      { type: 'judge', team: 1, ok: true },
      { type: 'undo' },
    ])
    expect(s.teams[1]).toMatchObject({ score: 1, streak: 1 })
    expect(s.history).toHaveLength(1)
  })

  it('豆瓣加分一次性加给多个队，可整体撤销', () => {
    let s = run([{ type: 'award', awards: [{ team: 0, points: 2 }, { team: 2, points: 1 }], note: 'x' }])
    expect(s.teams.map((t) => t.score)).toEqual([2, 0, 1])
    s = reducer(s, { type: 'undo' })
    expect(s.teams.map((t) => t.score)).toEqual([0, 0, 0])
  })

  it('抽题记为出过，并累计出题数', () => {
    const s = run([
      { type: 'draw', deck: 'poems', id: 'po1' },
      { type: 'draw', deck: 'poems', id: 'po2' },
    ])
    expect(s.used.poems).toEqual(['po1', 'po2'])
    expect(s.current.poems).toBe('po2')
    expect(s.asked).toBe(2)
  })

  it('重洗某个范围只清掉这个范围的记录', () => {
    const s = run([
      { type: 'draw', deck: 'spots', id: 'ms001' },
      { type: 'draw', deck: 'spots', id: 'ms050' },
      { type: 'resetDeck', deck: 'spots', ids: ['ms001'] },
    ])
    expect(s.used.spots).toEqual(['ms050'])
  })

  it('队伍数量限制在 2–4，删队后作答队下标正确', () => {
    let s = run([{ type: 'addTeam' }, { type: 'addTeam' }])
    expect(s.teams).toHaveLength(4)
    s = run([{ type: 'setActive', team: 3 }, { type: 'removeTeam', team: 1 }], s)
    expect(s.active).toBe(2)
    s = run([{ type: 'removeTeam', team: 0 }, { type: 'removeTeam', team: 0 }, { type: 'removeTeam', team: 0 }], s)
    expect(s.teams).toHaveLength(2)
  })

  it('轮换作答队', () => {
    const s = run([{ type: 'rotate' }, { type: 'rotate' }, { type: 'rotate' }])
    expect(s.active).toBe(0)
  })

  it('新一局清零分数但保留出过的题', () => {
    const s = run([
      { type: 'judge', team: 0, ok: true },
      { type: 'draw', deck: 'years', id: 'y3' },
      { type: 'newGame' },
    ])
    expect(s.teams[0].score).toBe(0)
    expect(s.used.years).toEqual(['y3'])
  })
})

describe('revive', () => {
  it('坏数据回退到默认值', () => {
    expect(revive(null).teams).toHaveLength(3)
    expect(revive({ teams: [] }).teams).toHaveLength(3)
    expect(revive({ settings: { timerSec: 60 } }).settings).toMatchObject({ timerSec: 60, sound: true })
  })

  it('保留存下来的分数和出题记录', () => {
    const s = run([{ type: 'judge', team: 2, ok: true }, { type: 'draw', deck: 'douban', id: '1291546' }])
    const back = revive(JSON.parse(JSON.stringify({ ...s, event: undefined })))
    expect(back.teams[2].score).toBe(1)
    expect(back.used.douban).toEqual(['1291546'])
    expect(back.event).toBeNull()
  })
})
