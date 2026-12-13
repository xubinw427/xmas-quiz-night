import { ConfirmButton } from '../components/ConfirmButton'
import { CrownIcon } from '../components/Icons'
import { Img, PosterFallback } from '../components/Img'
import { movieById } from '../data'
import { go } from '../hooks/useHashRoute'
import { ROMAN } from '../lib/assets'
import { useGame } from '../store/store'
import type { Team } from '../types'

export function Final() {
  const { state, dispatch } = useGame()
  const ranked = state.teams.map((t, i) => ({ t, i })).sort((a, b) => b.t.score - a.t.score || a.i - b.i)
  const top = ranked[0]?.t
  const tie = ranked.length > 1 && ranked[1].t.score === top?.score
  const noScore = !top || top.score === 0
  // 领奖台顺序：第二名、第一名、第三名…
  const podium = ranked.length >= 3 ? [ranked[1], ranked[0], ...ranked.slice(2)] : ranked
  const watched = (state.used.douban ?? []).slice(-10).reverse().map((id) => movieById.get(id)).filter((m) => !!m)

  return (
    <div className="page">
      <div className="wrap stack-48">
        <header className="topbar">
          <div className="topbar__left">
            <a className="btn" href="#/">
              ← 回首页
            </a>
          </div>
          <span className="muted small">
            今晚共出 <b className="num ivory big-num">{state.asked}</b> 题
          </span>
        </header>

        <div className="final-head">
          <span className="eyebrow">FINAL SCORE</span>
          <h1 className="final-title">
            {noScore ? (
              '还没开始计分'
            ) : tie ? (
              '比分并列，再来一题决胜负？'
            ) : (
              <>
                今晚的冠军，<span style={{ color: top.color }}>{top.name}</span>。
              </>
            )}
          </h1>
        </div>

        <section className="podium" aria-label="名次">
          {podium.map(({ t, i }) => {
            const rank = ranked.findIndex((r) => r.i === i)
            return <Step key={t.id} team={t} rank={rank} first={rank === 0 && !noScore} />
          })}
        </section>

        {watched.length ? (
          <section className="stack-18 rule-top">
            <span className="label">今晚猜过的电影</span>
            <div className="strip">
              {watched.map((m) => (
                <Img key={m.id} src={m.poster} alt={`《${m.title}》海报`} className="strip__poster" fallback={<PosterFallback title={m.title} className="strip__poster" />} />
              ))}
            </div>
          </section>
        ) : null}

        <div className="row row--center">
          <ConfirmButton className="btn btn-xl btn-gold" confirmText="再点一次：分数清零" onConfirm={() => {
            dispatch({ type: 'newGame' })
            go('/')
          }}>
            再来一局（分数清零）
          </ConfirmButton>
          <a className="btn btn-xl" href="#/">
            接着玩，保留分数
          </a>
        </div>
      </div>
    </div>
  )
}

function Step({ team, rank, first }: { team: Team; rank: number; first: boolean }) {
  const heights = [250, 170, 120, 90]
  return (
    <div className={`step ${first ? 'step--first' : ''}`}>
      {first ? (
        <span style={{ color: team.color }}>
          <CrownIcon />
        </span>
      ) : (
        <span className="step__rank">{ROMAN[rank]}</span>
      )}
      <span className="step__name">
        <span className="dot" style={{ background: team.color }} />
        {team.name}
      </span>
      <span className="step__score num" style={first ? { color: team.color } : undefined}>
        {team.score}
      </span>
      <div className="step__base" style={{ height: heights[rank] ?? 80, ...(first ? { borderColor: team.color } : {}) }}>
        {first ? <span className="step__roman">I</span> : null}
        <span className="step__stats">
          最长连对 {team.best}
          {team.triples ? `　·　三连 ${team.triples} 次` : ''}
        </span>
      </div>
    </div>
  )
}
