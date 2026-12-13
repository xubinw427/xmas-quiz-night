import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useCountUp } from '../hooks/useCountUp'
import { useHotkeys } from '../hooks/useHotkeys'
import { useRemote } from '../hooks/useRemote'
import { useAutoTimer, useStillScored } from '../hooks/useRound'
import type { GuessKind } from '../lib/room'
import { scoreGuesses, type GuessResult } from '../lib/scoring'
import { sounds } from '../lib/sound'
import { useRoom } from '../store/room'
import { useGame } from '../store/store'
import { useTimer } from '../store/timer'
import type { Team } from '../types'
import { HostBar, Kbd } from './GameHeader'
import { NumberLine, type Scale } from './NumberLine'
import { TimerRing } from './TimerRing'

/** 猜什么数（现在只有豆瓣评分；“哪年发生的”改成了选择题，见 ChoiceRound） */
export type GuessSpec = {
  /** 手机上用哪种输入和校验 */
  kind: GuessKind
  /** 揭晓前 / 揭晓后的英文眉题 */
  eyebrow: [string, string]
  /** 输入框上方的说明，如“各队写下猜的评分（0–10）” */
  ask: string
  parse: (raw: string) => number | null
  placeholder: string
  inputMode: 'decimal' | 'numeric'
  /** 填了但解析不了时的提示 */
  invalid: string
  /** 揭晓时答案上方的小字，如“豆瓣评分” */
  answerLabel: string
  /** 答案后面的小字，如“/ 10” */
  answerSuffix?: string
  /** 数字从多少开始滚到答案 */
  countFrom: (answer: number) => number
  scale: Scale
  /** 猜中时的说法，如“一分不差”“年份完全对” */
  exact: string
  /** 差值的单位，如“年” */
  diffUnit?: string
  /** “部”“题”，用在“下一部”“跳过这部” */
  unit: string
  /** 揭晓按钮上的字，如“揭晓评分” */
  revealText: string
}

/**
 * 各队同时写一个数，揭晓后一分不差 +2，否则最接近的 +1（并列都给），自动加分。
 * 不影响连对，也不轮换作答队。撤销这次加分会回到填分状态，已填的数保留，可以改了重新揭晓。
 * 开着手机抢答时各队在手机上交，大屏只显示“已交”，免得先报数的队被后面的队针对；没交的队主持人照样能代填。
 */
export function GuessRound({
  qid,
  brief,
  spec,
  answer,
  aside,
  title,
  meta,
  note,
  onNext,
}: {
  qid: string
  /** 手机上显示的题面，如片名 */
  brief: string
  spec: GuessSpec
  answer: number
  /** 左边的配图（豆瓣海报） */
  aside?: ReactNode
  title: ReactNode
  meta?: ReactNode
  /** 揭晓后答案下面的补充说明 */
  note?: ReactNode
  onNext: () => void
}) {
  const { state, dispatch } = useGame()
  const { room, send } = useRoom()
  const timer = useTimer()
  useAutoTimer()
  const [guesses, setGuesses] = useState<string[]>(() => state.teams.map(() => ''))
  const phones = state.settings.buzz
  const box = phones && room?.guess?.qid === qid ? room.guess : null
  // 手机上交的优先；没交的用主持人代填的
  const raws = state.teams.map((t, i) => box?.values[t.id]?.v ?? guesses[i] ?? '')
  // 有人的队里还没在手机上交的
  const waiting = box ? state.teams.filter((t) => !box.values[t.id] && room?.players.some((p) => p.team === t.id)) : []
  const allIn = !!box && Object.keys(box.values).length > 0 && waiting.length === 0
  const [results, setResults] = useState<GuessResult[] | null>(null)
  // 揭晓加分前的 teams；这次加分被撤销后回到填分状态，可以改了重新揭晓
  const [before, setBefore] = useState<Team[] | null>(null)
  const awarded = useStillScored(before)
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const parsed = raws.map((raw) => spec.parse(raw))
  const filled = parsed.filter((g) => g !== null).length
  const revealed = results !== null && (before === null || awarded)
  const shown = spec.countFrom(answer) + useCountUp(answer - spec.countFrom(answer), revealed)
  const fmt = spec.scale.fmt

  // 手机收数：出题就开，揭晓时关（手机上还看得到自己交的数；撤销回到填分状态会重新开），
  // 换题、离开页面时清掉，手机回到抢答器
  const epoch = room?.epoch
  useEffect(() => {
    if (!phones) return
    void send(revealed ? { type: 'guessClose', qid } : { type: 'guessOpen', qid, kind: spec.kind, title: brief })
  }, [phones, revealed, qid, spec.kind, brief, epoch, send])
  useEffect(() => {
    if (phones) return () => void send({ type: 'guessClose', qid, clear: true })
  }, [phones, qid, send])

  // 刚揭晓的一小会儿空格不算“下一题”，免得连按两下把答案跳过去
  const revealedAt = useRef(0)
  const next = () => {
    if (Date.now() - revealedAt.current > 700) onNext()
  }
  const reveal = () => {
    if (revealed) return
    revealedAt.current = Date.now()
    const r = scoreGuesses(parsed, answer)
    const awards = r.filter((x) => x.points > 0).map((x) => ({ team: x.team, points: x.points }))
    setResults(r)
    setBefore(awards.length ? state.teams : null)
    if (timer.running) timer.toggle()
    const names = (pts: number) => r.filter((x) => x.points === pts).map((x) => state.teams[x.team]?.name ?? '')
    const exact = names(2)
    const close = names(1)
    const text = exact.length
      ? `${exact.join('、')}${spec.exact} +2${close.length ? `，${close.join('、')} +1` : ''}`
      : close.length
        ? `${close.join('、')}最接近 +1`
        : ''
    dispatch({ type: 'award', awards, note: text })
    if (!text && state.settings.sound) sounds.reveal()
  }

  useHotkeys({
    Space: () => (revealed ? next() : reveal()),
    ArrowRight: () => (revealed ? onNext() : undefined),
    Enter: () => (revealed ? next() : reveal()),
  })

  // 主持人的手机：没揭晓时是“揭晓评分”（还有队没交就要点两次），揭晓后是“下一部”
  useRemote(revealed ? `下一${spec.unit}` : spec.revealText, revealed ? onNext : reveal, !revealed && !allIn)

  const byTeam = new Map((results ?? []).map((x) => [x.team, x]))

  return (
    <>
      <section className="movie rise">
        {aside}
        <div className="movie__info">
          <span className="eyebrow">{revealed ? spec.eyebrow[1] : spec.eyebrow[0]}</span>
          <h2 className="movie__title">{title}</h2>
          {meta ? <span className="movie__meta">{meta}</span> : null}

          {!revealed ? (
            <div className="guesses">
              <div className="guesses__head">
                <span className="label">{phones ? '各队在手机上交，揭晓前只显示交没交' : spec.ask}</span>
                <TimerRing size={64} />
              </div>
              <div className="guesses__grid">
                {state.teams.map((t, i) => {
                  const raw = guesses[i] ?? ''
                  const bad = raw.trim() !== '' && parsed[i] === null
                  if (box?.values[t.id]) {
                    return (
                      <div key={t.id} className="guess guess--sent">
                        <span className="guess__team">
                          <span className="dot" style={{ background: t.color }} />
                          {t.name}
                        </span>
                        <span className="guess__sent">已交 ✓</span>
                      </div>
                    )
                  }
                  return (
                    <label key={t.id} className={`guess ${bad ? 'guess--bad' : ''}`}>
                      <span className="guess__team">
                        <span className="dot" style={{ background: t.color }} />
                        {t.name}
                      </span>
                      <input
                        ref={(el) => {
                          inputs.current[i] = el
                        }}
                        className={`guess__input num ${phones ? 'guess__input--wait' : ''}`}
                        inputMode={spec.inputMode}
                        autoComplete="off"
                        // 手机交数时占位别用示例数字，和旁边的“已交”放一起像是真填了
                        placeholder={phones ? '还没交' : spec.placeholder}
                        value={raw}
                        aria-invalid={bad}
                        onChange={(e) => setGuesses((g) => g.map((x, j) => (j === i ? e.target.value : x)))}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter') return
                          e.preventDefault()
                          const nextInput = inputs.current.slice(i + 1).find((el) => el)
                          if (nextInput) nextInput.focus()
                          else reveal()
                        }}
                      />
                      {bad ? <span className="guess__err">{spec.invalid}</span> : null}
                    </label>
                  )
                })}
              </div>
            </div>
          ) : (
            <>
              <div className="rating">
                <div className="rating__col">
                  <span className="label">{spec.answerLabel}</span>
                  <span className="rating__num num" aria-live="polite">
                    {fmt(shown)}
                  </span>
                </div>
                {spec.answerSuffix ? <span className="rating__of">{spec.answerSuffix}</span> : null}
              </div>
              {note ? <p className="guess-note">{note}</p> : null}
              <NumberLine
                value={answer}
                scale={spec.scale}
                marks={(results ?? []).map((r) => ({
                  label: `${state.teams[r.team]?.name ?? ''} ${fmt(r.guess)}`,
                  value: r.guess,
                  color: state.teams[r.team]?.color ?? '#999',
                  win: r.points > 0,
                }))}
              />
            </>
          )}
        </div>
      </section>

      {revealed ? (
        <section className="results rise" aria-label="本题得分">
          {state.teams.map((t, i) => {
            const r = byTeam.get(i)
            const win = (r?.points ?? 0) > 0
            return (
              <div key={t.id} className={`results__row ${win ? 'results__row--win' : ''}`}>
                <span className="results__team">
                  <span className="dot" style={{ background: t.color }} />
                  {t.name}
                  {r?.points === 2 ? <span className="gold small"> · {spec.exact}</span> : r?.points === 1 ? <span className="gold small"> · 最接近</span> : null}
                </span>
                <span className="results__guess">{r ? `猜 ${fmt(r.guess)}　差 ${fmt(r.diff)}${spec.diffUnit ?? ''}` : '没填'}</span>
                <span className={`results__pts num ${win ? 'gold' : 'faint'}`}>+{r?.points ?? 0}</span>
              </div>
            )
          })}
        </section>
      ) : null}

      <HostBar
        hint={
          revealed ? (
            <>
              最接近的一队 +1，{spec.exact} +2，已经自动加好　<Kbd>→</Kbd> 下一{spec.unit}
            </>
          ) : (
            phones ? (
              <>
                {allIn ? <span className="gold">都交齐了</span> : waiting.length ? `还没交：${waiting.map((t) => t.name).join('、')}` : '各队在手机上交'}　<Kbd>空格</Kbd> 揭晓
              </>
            ) : (
              <>
                已填 {filled} / {state.teams.length} 队　<Kbd>Enter</Kbd> 跳到下一队 / 揭晓
              </>
            )
          )
        }
      >
        {revealed ? (
          <>
            {awarded ? (
              <button type="button" className="btn btn-lg" onClick={() => dispatch({ type: 'undo' })}>
                撤销加分，重新填
              </button>
            ) : null}
            <button type="button" className="btn btn-lg btn-gold" onClick={onNext}>
              下一{spec.unit} →
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-lg" onClick={onNext}>
              跳过这{spec.unit}
            </button>
            <button type="button" className="btn btn-lg btn-gold" onClick={reveal}>
              {filled ? spec.revealText : '直接揭晓'}
            </button>
          </>
        )}
      </HostBar>
    </>
  )
}
