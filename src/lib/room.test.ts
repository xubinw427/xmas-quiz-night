import { describe, expect, it } from 'vitest'
import { emptyRoom, roomReducer, type Room, type RoomAction } from './room'

const teams = [
  { id: 'red', name: '红队', color: '#d0574b', score: 0 },
  { id: 'green', name: '绿队', color: '#5f9b7c', score: 0 },
]
const run = (r: Room, ...actions: RoomAction[]) => actions.reduce(roomReducer, r)

/** 两队、每队一人、第 q1 题已开抢 */
function ready(): Room {
  return run(
    emptyRoom('e1'),
    { type: 'teams', teams },
    { type: 'join', player: 'a', name: '小明' },
    { type: 'join', player: 'b', name: '小红' },
    { type: 'pick', player: 'a', team: 'red' },
    { type: 'pick', player: 'b', team: 'green' },
    { type: 'open', qid: 'q1' },
  )
}

describe('roomReducer 报名和选队', () => {
  it('报名、改名不会重复加人，也不会丢掉已选的队', () => {
    const r = run(ready(), { type: 'join', player: 'a', name: '  阿明  ' })
    expect(r.players).toHaveLength(2)
    expect(r.players[0]).toEqual({ id: 'a', name: '阿明', team: 'red' })
  })

  it('空名字不能报名，名字太长会截断', () => {
    expect(run(emptyRoom('e'), { type: 'join', player: 'x', name: '   ' }).players).toHaveLength(0)
    expect(run(emptyRoom('e'), { type: 'join', player: 'x', name: '一二三四五六七八九十' }).players[0].name).toBe('一二三四五六七八')
  })

  it('服务器重启后带着原来的队重新报名', () => {
    const r = run(emptyRoom('e2'), { type: 'teams', teams }, { type: 'join', player: 'a', name: '小明', team: 'red' })
    expect(r.players[0].team).toBe('red')
  })

  it('可以退出队伍重选，选不存在的队无效', () => {
    let r = run(ready(), { type: 'pick', player: 'a', team: null })
    expect(r.players[0].team).toBeNull()
    r = run(r, { type: 'pick', player: 'a', team: 'blue' })
    expect(r.players[0].team).toBeNull()
  })

  it('队伍列表里没有这队时抢不了，队伍回来后恢复', () => {
    let r = run(ready(), { type: 'teams', teams: teams.slice(0, 1) }, { type: 'buzz', player: 'b', qid: 'q1' })
    expect(r.round?.winner).toBeNull()
    r = run(r, { type: 'teams', teams }, { type: 'buzz', player: 'b', qid: 'q1' })
    expect(r.round?.winner?.team).toBe('green')
  })

  it('主持人可以把人移出', () => {
    expect(run(ready(), { type: 'kick', player: 'a' }).players.map((p) => p.id)).toEqual(['b'])
  })
})

describe('roomReducer 抢答', () => {
  it('先到先得，后来的不算', () => {
    const r = run(ready(), { type: 'buzz', player: 'b', qid: 'q1' }, { type: 'buzz', player: 'a', qid: 'q1' })
    expect(r.round?.winner).toEqual({ team: 'green', player: 'b', checking: false, ok: null })
  })

  it('没开抢、题号对不上、没选队都抢不了', () => {
    const closed = run(ready(), { type: 'close', qid: 'q1' }, { type: 'buzz', player: 'a', qid: 'q1' })
    expect(closed.round?.winner).toBeNull()
    expect(run(ready(), { type: 'buzz', player: 'a', qid: 'q0' }).round?.winner).toBeNull()
    const noTeam = run(ready(), { type: 'pick', player: 'a', team: null }, { type: 'buzz', player: 'a', qid: 'q1' })
    expect(noTeam.round?.winner).toBeNull()
  })

  it('答错的队本题出局，其他队可以接着抢', () => {
    let r = run(ready(), { type: 'buzz', player: 'a', qid: 'q1' }, { type: 'wrong', qid: 'q1' })
    expect(r.round).toMatchObject({ winner: null, out: ['red'], open: true })
    r = run(r, { type: 'buzz', player: 'a', qid: 'q1' })
    expect(r.round?.winner).toBeNull()
    r = run(r, { type: 'buzz', player: 'b', qid: 'q1' })
    expect(r.round?.winner?.team).toBe('green')
  })

  it('换题清空抢答和出局；同一题重开保留', () => {
    const buzzed = run(ready(), { type: 'buzz', player: 'a', qid: 'q1' })
    expect(run(buzzed, { type: 'close', qid: 'q1' }, { type: 'open', qid: 'q1' }).round?.winner?.team).toBe('red')
    expect(run(buzzed, { type: 'open', qid: 'q2' }).round).toEqual({ qid: 'q2', ready: false, open: true, timeUp: false, winner: null, out: [] })
  })

  it('上一题迟到的 close 不会关掉新题', () => {
    const r = run(ready(), { type: 'open', qid: 'q2' }, { type: 'close', qid: 'q1' })
    expect(r.round).toMatchObject({ qid: 'q2', open: true })
  })

  it('出题前倒数时不能抢，倒数完开抢；迟到的 ready 不会把已开的题关回去', () => {
    let r = run(ready(), { type: 'ready', qid: 'q2' })
    expect(r.round).toMatchObject({ qid: 'q2', ready: true, open: false })
    expect(run(r, { type: 'buzz', player: 'a', qid: 'q2' }).round?.winner).toBeNull()
    r = run(r, { type: 'open', qid: 'q2' }, { type: 'ready', qid: 'q2' })
    expect(r.round).toMatchObject({ ready: false, open: true })
    expect(run(r, { type: 'buzz', player: 'a', qid: 'q2' }).round?.winner?.team).toBe('red')
  })

  it('时间到停止抢答，计时重新开始后能接着抢，已出局的队还是出局', () => {
    let r = run(ready(), { type: 'buzz', player: 'a', qid: 'q1' }, { type: 'wrong', qid: 'q1' }, { type: 'close', qid: 'q1', timeUp: true })
    expect(r.round).toMatchObject({ open: false, timeUp: true, out: ['red'] })
    expect(run(r, { type: 'buzz', player: 'b', qid: 'q1' }).round?.winner).toBeNull()
    r = run(r, { type: 'open', qid: 'q1' })
    expect(r.round).toMatchObject({ open: true, timeUp: false, out: ['red'] })
  })

  it('抢到的人先看答案才能自己判，判过一次就不能改；别人不能替他判', () => {
    const won = run(ready(), { type: 'buzz', player: 'a', qid: 'q1' })
    expect(run(won, { type: 'verdict', player: 'a', qid: 'q1', ok: true }).round?.winner?.ok).toBeNull()
    expect(run(won, { type: 'check', player: 'b', qid: 'q1' }).round?.winner?.checking).toBe(false)
    let r = run(won, { type: 'check', player: 'a', qid: 'q1' }, { type: 'verdict', player: 'b', qid: 'q1', ok: true })
    expect(r.round?.winner).toMatchObject({ checking: true, ok: null })
    r = run(r, { type: 'verdict', player: 'a', qid: 'q1', ok: false }, { type: 'verdict', player: 'a', qid: 'q1', ok: true })
    expect(r.round?.winner?.ok).toBe(false)
    // 大屏照判错处理后，这队出局，别的队接着抢
    r = run(r, { type: 'wrong', qid: 'q1' }, { type: 'buzz', player: 'b', qid: 'q1' })
    expect(r.round?.winner).toMatchObject({ team: 'green', checking: false, ok: null })
  })

  it('大屏换页面：抢答题和交数都清掉，人和队伍不动', () => {
    const r = run(ready(), { type: 'buzz', player: 'a', qid: 'q1' }, { type: 'idle' })
    expect(r).toMatchObject({ round: null, guess: null })
    expect(r.players).toHaveLength(2)
    expect(roomReducer(r, { type: 'idle' })).toBe(r)
  })

  it('乱七八糟的输入不报错', () => {
    const r = ready()
    expect(roomReducer(r, { type: 'teams', teams: 'x' } as unknown as RoomAction)).toBe(r)
    expect(roomReducer(r, { type: 'nope' } as unknown as RoomAction)).toBe(r)
  })
})

describe('roomReducer 主持人用手机翻题', () => {
  const hosted = () => run(ready(), { type: 'host', player: 'a' }, { type: 'cue', cue: { label: '下一题', confirm: false } })

  it('只能指定报了名的人；再指定别人就换人，传 null 取消；被移出就没有主持人了', () => {
    expect(run(ready(), { type: 'host', player: 'zz' }).host).toBeNull()
    expect(run(ready(), { type: 'host', player: 'a' }, { type: 'host', player: 'b' }).host).toBe('b')
    expect(run(ready(), { type: 'host', player: 'a' }, { type: 'host', player: null }).host).toBeNull()
    expect(run(ready(), { type: 'host', player: 'a' }, { type: 'kick', player: 'a' }).host).toBeNull()
  })

  it('主持人按一次算一次；别人按不算', () => {
    let r = run(hosted(), { type: 'press', player: 'b', label: '下一题' })
    expect(r.press.n).toBe(0)
    r = run(r, { type: 'press', player: 'a', label: '下一题' }, { type: 'press', player: 'a', label: '下一题' })
    expect(r.press).toEqual({ n: 2, label: '下一题' })
  })

  it('他按的时候看到的提示和大屏现在的对不上，不算；大屏没有可按的也不算', () => {
    let r = run(hosted(), { type: 'cue', cue: { label: '揭晓评分', confirm: true } }, { type: 'press', player: 'a', label: '下一题' })
    expect(r.press.n).toBe(0)
    r = run(r, { type: 'cue', cue: null }, { type: 'press', player: 'a', label: '揭晓评分' })
    expect(r.press.n).toBe(0)
  })

  it('大屏换页面时清掉提示，主持人还是他', () => {
    expect(run(hosted(), { type: 'idle' })).toMatchObject({ cue: null, host: 'a' })
  })
})

describe('roomReducer 汉字听写', () => {
  const writing = () => run(ready(), { type: 'writeOpen', qid: 'd1', n: 2, pinyin: 'gān gà', hint: '处境为难' })
  const line = [10, 10, 50.4, 60, 90, 90]

  it('开始听写时清掉抢答题；每队一份，同队后交的覆盖先交的；坐标取整', () => {
    let r = writing()
    expect(r.round).toBeNull()
    r = run(r, { type: 'join', player: 'c', name: '小刚' }, { type: 'pick', player: 'c', team: 'red' })
    r = run(r, { type: 'write', player: 'a', qid: 'd1', strokes: [line] }, { type: 'write', player: 'c', qid: 'd1', strokes: [line, line] })
    expect(r.write?.pads.red).toEqual({ by: 'c', strokes: [[10, 10, 50, 60, 90, 90], [10, 10, 50, 60, 90, 90]] })
  })

  it('空的、乱写的数据不收；揭晓后不收', () => {
    let r = run(writing(), { type: 'write', player: 'a', qid: 'd1', strokes: [] })
    r = run(r, { type: 'write', player: 'a', qid: 'd1', strokes: 'x' as unknown as number[][] })
    r = run(r, { type: 'write', player: 'a', qid: 'd1', strokes: [[1], ['a', 'b'] as unknown as number[]] })
    expect(r.write?.pads).toEqual({})
    r = run(r, { type: 'writeClose', qid: 'd1', answer: '尴尬' }, { type: 'write', player: 'a', qid: 'd1', strokes: [line] })
    expect(r.write).toMatchObject({ open: false, answer: '尴尬', pads: {} })
  })

  it('揭晓后各队自己判，一队只能判一次；没揭晓不能判', () => {
    let r = run(writing(), { type: 'writeOk', player: 'a', qid: 'd1', ok: true })
    expect(r.write?.ok).toEqual({})
    r = run(r, { type: 'writeClose', qid: 'd1', answer: '尴尬' })
    r = run(r, { type: 'writeOk', player: 'a', qid: 'd1', ok: true }, { type: 'writeOk', player: 'a', qid: 'd1', ok: false }, { type: 'writeOk', player: 'b', qid: 'd1', ok: false })
    expect(r.write?.ok).toEqual({ red: true, green: false })
  })

  it('换题清掉；换成抢答题也清掉', () => {
    expect(run(writing(), { type: 'writeClose', qid: 'd1', clear: true }).write).toBeNull()
    expect(run(writing(), { type: 'ready', qid: 'q9' }).write).toBeNull()
  })
})

describe('roomReducer 手机交数（猜评分 / 年份）', () => {
  const guessing = () => run(ready(), { type: 'guessOpen', qid: 'm1', kind: 'rating', title: '《霸王别姬》' })

  it('开始收数时清掉抢答题；每队一个数，同队后交的覆盖先交的', () => {
    let r = guessing()
    expect(r.round).toBeNull()
    r = run(r, { type: 'join', player: 'c', name: '小刚' }, { type: 'pick', player: 'c', team: 'red' })
    r = run(r, { type: 'guess', player: 'a', qid: 'm1', value: ' 8.5 ' }, { type: 'guess', player: 'b', qid: 'm1', value: '9' })
    r = run(r, { type: 'guess', player: 'c', qid: 'm1', value: '9.6' })
    expect(r.guess?.values).toEqual({ red: { v: '9.6', by: 'c' }, green: { v: '9', by: 'b' } })
  })

  it('关了就不收；题号不对、没选队、空的都不收；重开保留已交的', () => {
    let r = run(guessing(), { type: 'guess', player: 'a', qid: 'm1', value: '8' }, { type: 'guessClose', qid: 'm1' })
    r = run(r, { type: 'guess', player: 'b', qid: 'm1', value: '7' })
    expect(Object.keys(r.guess?.values ?? {})).toEqual(['red'])
    r = run(r, { type: 'guessOpen', qid: 'm1', kind: 'rating', title: '' })
    expect(r.guess).toMatchObject({ open: true, values: { red: { v: '8' } } })
    r = run(r, { type: 'guess', player: 'b', qid: 'm0', value: '7' }, { type: 'guess', player: 'b', qid: 'm1', value: '   ' })
    r = run(r, { type: 'pick', player: 'b', team: null }, { type: 'guess', player: 'b', qid: 'm1', value: '7' })
    expect(Object.keys(r.guess?.values ?? {})).toEqual(['red'])
  })

  it('选择题：只收选项里的，同队后选的覆盖先选的；选项不够、重复的开不了', () => {
    let r = run(ready(), { type: 'guessOpen', qid: 'y1', kind: 'choice', title: '香港回归', options: ['1990', '1997', '2001', '2008'] })
    expect(r.guess).toMatchObject({ kind: 'choice', options: ['1990', '1997', '2001', '2008'] })
    r = run(r, { type: 'guess', player: 'a', qid: 'y1', value: '1999' }, { type: 'guess', player: 'b', qid: 'y1', value: '2001' })
    expect(r.guess?.values).toEqual({ green: { v: '2001', by: 'b' } })
    r = run(r, { type: 'guess', player: 'b', qid: 'y1', value: '1997' })
    expect(r.guess?.values.green?.v).toBe('1997')
    expect(run(ready(), { type: 'guessOpen', qid: 'y2', kind: 'choice', title: '', options: ['1997'] }).guess).toBeNull()
    expect(run(ready(), { type: 'guessOpen', qid: 'y2', kind: 'choice', title: '', options: ['1997', '1997'] }).guess).toBeNull()
  })

  it('换成抢答题、离开页面时清掉收数；别的题的清除不算', () => {
    expect(run(guessing(), { type: 'ready', qid: 'q9' }).guess).toBeNull()
    expect(run(guessing(), { type: 'guessClose', qid: 'm0', clear: true }).guess?.qid).toBe('m1')
    expect(run(guessing(), { type: 'guessClose', qid: 'm1', clear: true }).guess).toBeNull()
  })
})
