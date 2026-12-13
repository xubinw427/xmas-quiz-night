import type { ReactNode } from 'react'
import type { BuzzRound } from '../hooks/useBuzz'
import { useHotkeys } from '../hooks/useHotkeys'
import { useRoom } from '../store/room'
import { useGame } from '../store/store'
import { useUi } from '../store/ui'
import type { Team } from '../types'
import { GearIcon, UndoIcon } from './Icons'

/** 队伍胶囊：点一下切换作答的队（键盘 1–4 给对应队 +1，Shift+数字 −1） */
export function TeamPills({ compact = false }: { compact?: boolean }) {
  const { state, dispatch } = useGame()
  const { room } = useRoom()
  // 手机抢答时没有固定的作答队：只在有人抢到时标出他的队，答错出局的队划掉；题目没在抢就都不标
  const buzz = state.settings.buzz
  const round = buzz && room?.round?.open ? room.round : null
  return (
    <div className={`pills ${compact ? 'pills--compact' : ''}`} role="group" aria-label="选择作答的队">
      {state.teams.map((t, i) => {
        const on = buzz ? round?.winner?.team === t.id : i === state.active
        const out = !!round?.out.includes(t.id)
        return (
          <button
            key={t.id}
            type="button"
            className={`pill ${on ? 'pill--on' : ''} ${out ? 'pill--out' : ''}`}
            aria-pressed={on}
            onClick={() => dispatch({ type: 'setActive', team: i })}
            title={`设为作答队（键盘 ${i + 1} 给这队 +1）`}
          >
            <span className="dot" style={{ background: t.color }} />
            <span className="pill__name">
              {t.name}
              {on && !compact ? <span className="pill__tag"> · 作答中</span> : null}
              {out && !compact ? <span className="pill__tag pill__tag--out"> · 出局</span> : null}
            </span>
            <span key={t.score} className="pill__score num bump">
              {t.score}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function GameHeader({ numeral, title, glass = false }: { numeral: string; title: string; glass?: boolean }) {
  const { state, dispatch } = useGame()
  const { openSettings } = useUi()
  return (
    <header className={`topbar ${glass ? 'topbar--glass' : ''}`}>
      <div className="topbar__left">
        <a className="btn" href="#/">
          ← 全部游戏
        </a>
        <span className="numeral">{numeral}</span>
        <h1 className="topbar__title">{title}</h1>
      </div>
      <div className="topbar__right">
        <TeamPills />
        <button
          type="button"
          className="icon-btn"
          onClick={() => dispatch({ type: 'undo' })}
          disabled={!state.history.length}
          aria-label="撤销上一步计分（Z）"
          title="撤销上一步计分（Z）"
        >
          <UndoIcon />
        </button>
        <button type="button" className="icon-btn" onClick={openSettings} aria-label="队伍与设置" title="队伍与设置">
          <GearIcon />
        </button>
      </div>
    </header>
  )
}

/** 底部主持人操作栏 */
export function HostBar({ hint, children }: { hint: ReactNode; children: ReactNode }) {
  return (
    <nav className="hostbar" aria-label="主持人操作">
      <span className="hostbar__hint">{hint}</span>
      <div className="hostbar__actions">{children}</div>
    </nav>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>
}

/** 判对 / 判错 按钮组，作答队默认是顶部胶囊选中的队；按钮在的时候 Y / N 也能判 */
export function JudgeButtons({ judged, onJudge, team: forTeam }: { judged: boolean | null; onJudge: (ok: boolean) => void; team?: Team }) {
  const { state } = useGame()
  const team = forTeam ?? state.teams[state.active]
  useHotkeys({ y: () => onJudge(true), n: () => onJudge(false) }, judged === null)
  if (judged !== null) {
    return <span className={`judged ${judged ? 'judged--ok' : 'judged--bad'}`}>{judged ? `已判对 · ${team?.name ?? ''}` : '已判错'}</span>
  }
  return (
    <>
      <button type="button" className="btn btn-lg" onClick={() => onJudge(false)} title="判错（N）">
        判错
      </button>
      <button type="button" className="btn btn-lg btn-ok" onClick={() => onJudge(true)} title="判对（Y）">
        {team ? `${team.name}答对 +1` : '判对 +1'}
      </button>
    </>
  )
}

/** 主持人提示里固定的快捷键说明 */
export function KeyHint({ reveal = '揭晓' }: { reveal?: string }) {
  return (
    <>
      <Kbd>空格</Kbd> {reveal}　<Kbd>Y</Kbd>/<Kbd>N</Kbd> 判对错　<Kbd>→</Kbd> 下一题　<Kbd>T</Kbd> 暂停计时　<Kbd>Z</Kbd> 撤销
    </>
  )
}

/** 手机抢答：有人抢到时显示判分按钮 */
export function BuzzJudge({ buzz }: { buzz: BuzzRound }) {
  return buzz.pending ? <JudgeButtons judged={null} team={buzz.pending.team} onJudge={buzz.judge} /> : null
}

/** 手机抢答时主持人栏的状态说明 */
export function BuzzHint({ buzz }: { buzz: BuzzRound }) {
  if (!buzz.live) return <span className="bad-text">抢答器没连上：要用 npm run dev 或 npm run share 启动</span>
  if (!buzz.ready) return <span className="gold">倒数完出题，大家一起抢</span>
  const p = buzz.pending
  if (buzz.revealed) {
    // 揭晓后手机上不能再核对了，还没判的由主持人判
    return p ? (
      <>
        答案已揭晓　<Kbd>Y</Kbd>/<Kbd>N</Kbd> 判{p.name || p.team.name}对错　<Kbd>空格</Kbd> 下一题
      </>
    ) : (
      <>
        <Kbd>空格</Kbd> 下一题　<Kbd>Z</Kbd> 撤销上一步计分
      </>
    )
  }
  if (p) {
    return (
      <>
        {p.checking ? `${p.name || p.team.name}在手机上核对答案` : `${p.name || p.team.name}说完答案后在手机上自己核对`}
        ，也可以直接按 <Kbd>Y</Kbd>/<Kbd>N</Kbd> 判
      </>
    )
  }
  if (buzz.allOut || buzz.timeUp) return <span className="gold">{buzz.allOut ? '各队都答错了' : '时间到'}，马上揭晓</span>
  return (
    <>
      <span className="gold">手机抢答中</span>
      {buzz.out.length ? `　已出局：${buzz.out.map((t) => t.name).join('、')}` : ''}　<Kbd>空格</Kbd> 揭晓　<Kbd>→</Kbd> 下一题　<Kbd>T</Kbd> 暂停计时
    </>
  )
}

/** 有人抢到时大屏顶部的横幅 */
export function BuzzBanner({ buzz }: { buzz: BuzzRound }) {
  const p = buzz.pending
  if (!p) return null
  return (
    <div className="buzz-banner" role="status" aria-live="assertive" style={{ borderColor: p.team.color }}>
      <span className="buzz-banner__team" style={{ color: p.team.color }}>
        {p.team.name}
      </span>
      <span className="buzz-banner__text">{p.name ? `${p.name} 抢到了` : '抢到了'}</span>
      <span className="buzz-banner__sub">{buzz.revealed ? '答案已揭晓，主持人判' : p.checking ? '正在手机上核对答案…' : '请说答案'}</span>
    </div>
  )
}

/** 手机抢答时出题前的倒数，题目先藏着 */
export function LeadIn({ left }: { left: number }) {
  return (
    <div className="lead-in" role="status" aria-live="assertive">
      <span key={left} className="lead-in__num num">
        {left}
      </span>
      <span className="lead-in__text">拿好手机，准备抢</span>
    </div>
  )
}
