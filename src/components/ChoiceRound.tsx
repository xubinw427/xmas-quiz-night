import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useHotkeys } from '../hooks/useHotkeys'
import { useRemote } from '../hooks/useRemote'
import { useAutoTimer, useStillScored } from '../hooks/useRound'
import { LETTERS } from '../lib/choices'
import { sounds } from '../lib/sound'
import { useRoom } from '../store/room'
import { useGame } from '../store/store'
import { useTimer } from '../store/timer'
import type { Team } from '../types'
import { HostBar, Kbd } from './GameHeader'
import { TimerRing } from './TimerRing'

/**
 * 选择题（哪年发生的）：几个选项里选一个，各队同时选，揭晓后选对的队各 +1。
 * 不影响连对，也不轮换作答队。撤销这次加分会回到选的状态，选过的保留，可以改了重新揭晓。
 * 开着手机抢答时各队在手机上选，大屏揭晓前只显示“已选”；
 * 没开（或者哪队没手机）时，各队同时亮出选项（举手指也行），主持人在大屏上点。
 */
export function ChoiceRound({
  qid,
  brief,
  title,
  meta,
  note,
  options,
  answer,
  onNext,
}: {
  qid: string
  /** 手机上显示的题面 */
  brief: string
  title: ReactNode
  meta?: ReactNode
  /** 揭晓后的补充说明 */
  note?: ReactNode
  options: string[]
  answer: string
  onNext: () => void
}) {
  const { state, dispatch } = useGame()
  const { room, send } = useRoom()
  const timer = useTimer()
  useAutoTimer()
  // 主持人在大屏上替各队点的（队 id → 选项）
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [shown, setShown] = useState(false)
  // 揭晓加分前的 teams；这次加分被撤销后回到选的状态
  const [before, setBefore] = useState<Team[] | null>(null)
  const awarded = useStillScored(before)
  const revealed = shown && (before === null || awarded)

  const phones = state.settings.buzz
  const box = phones && room?.guess?.qid === qid ? room.guess : null
  // 手机上选的优先；没选的用主持人在大屏上点的
  const pickOf = (t: Team): string | null => box?.values[t.id]?.v ?? (picks[t.id] || null)
  // 有人的队里还没在手机上选的
  const waiting = box ? state.teams.filter((t) => !box.values[t.id] && room?.players.some((p) => p.team === t.id)) : []
  const allIn = !!box && Object.keys(box.values).length > 0 && waiting.length === 0
  const picked = state.teams.filter((t) => pickOf(t) !== null).length

  // 手机收选项：出题就开，揭晓时关（撤销回到选的状态会重新开），换题、离开页面时清掉
  const epoch = room?.epoch
  const optKey = options.join('|')
  useEffect(() => {
    if (!phones) return
    void send(revealed ? { type: 'guessClose', qid } : { type: 'guessOpen', qid, kind: 'choice', title: brief, options: optKey.split('|') })
  }, [phones, revealed, qid, brief, optKey, epoch, send])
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
    const right = state.teams.map((t, i) => ({ t, i })).filter(({ t }) => pickOf(t) === answer)
    const awards = right.map(({ i }) => ({ team: i, points: 1 }))
    setShown(true)
    setBefore(awards.length ? state.teams : null)
    if (timer.running) timer.toggle()
    const text = right.length ? `${right.map(({ t }) => t.name).join('、')}选对了 +1` : ''
    dispatch({ type: 'award', awards, note: text })
    if (!text && state.settings.sound) sounds.reveal()
  }

  useHotkeys({
    Space: () => (revealed ? next() : reveal()),
    Enter: () => (revealed ? next() : reveal()),
    ArrowRight: () => (revealed ? onNext() : undefined),
  })
  // 主持人的手机：没揭晓时是“揭晓答案”（还有队没选就要点两次），揭晓后是“下一题”
  useRemote(revealed ? '下一题' : '揭晓答案', revealed ? onNext : reveal, !revealed && !allIn)

  const pick = (t: Team, o: string) => setPicks((p) => (p[t.id] === o ? { ...p, [t.id]: '' } : { ...p, [t.id]: o }))
  const label = (o: string | null) => (o ? `${LETTERS[options.indexOf(o)] ?? ''} ${o}` : '')

  return (
    <>
      <section className="choice rise">
        <div className="choice__top">
          <span className="eyebrow">{revealed ? 'ANSWER REVEALED' : 'WHICH YEAR'}</span>
          <TimerRing size={64} />
        </div>
        <h2 className="choice__title">{title}</h2>
        {meta ? <span className="movie__meta">{meta}</span> : null}

        <div className="choice__options">
          {options.map((o, k) => {
            const right = revealed && o === answer
            const who = revealed ? state.teams.filter((t) => pickOf(t) === o) : []
            return (
              <div key={o} className={`choice-opt ${right ? 'choice-opt--right' : revealed ? 'choice-opt--wrong' : ''}`} aria-label={right ? `正确答案 ${o}` : undefined}>
                <span className="choice-opt__letter">{LETTERS[k]}</span>
                <span className="choice-opt__text num">{o}</span>
                {who.length ? (
                  <span className="choice-opt__who">
                    {who.map((t) => (
                      <span key={t.id} className="dot" style={{ background: t.color }} title={t.name} />
                    ))}
                  </span>
                ) : null}
              </div>
            )
          })}
        </div>
        {revealed && note ? <p className="guess-note">{note}</p> : null}

        <div className="choice__teams">
          {state.teams.map((t) => {
            const mine = pickOf(t)
            const fromPhone = !!box?.values[t.id]
            return (
              <div key={t.id} className={`choice-team ${revealed && mine === answer ? 'choice-team--right' : ''}`}>
                <span className="guess__team">
                  <span className="dot" style={{ background: t.color }} />
                  {t.name}
                </span>
                {revealed ? (
                  <span className={mine === answer ? 'gold' : 'muted'}>{mine ? `选了 ${label(mine)}${mine === answer ? ' · +1' : ''}` : '没选'}</span>
                ) : fromPhone ? (
                  <span className="guess__sent">已选 ✓</span>
                ) : (
                  <span className="choice-team__btns" role="group" aria-label={`${t.name}选哪个`}>
                    {options.map((o, k) => (
                      <button
                        key={o}
                        type="button"
                        className={`chip ${picks[t.id] === o ? 'chip--on' : ''}`}
                        aria-pressed={picks[t.id] === o}
                        title={phones ? '这队没用手机的话，主持人替他们点' : undefined}
                        onClick={() => pick(t, o)}
                      >
                        {LETTERS[k]}
                      </button>
                    ))}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <HostBar
        hint={
          revealed ? (
            <>
              选对的队各 +1，已经自动加好　<Kbd>→</Kbd> 下一题
            </>
          ) : phones ? (
            <>
              {allIn ? <span className="gold">都选好了</span> : waiting.length ? `还没选：${waiting.map((t) => t.name).join('、')}` : '各队在手机上选'}　<Kbd>空格</Kbd> 揭晓
            </>
          ) : (
            <>
              各队同时亮出选项（举手指 1–4 也行），在大屏上替各队点；已选 {picked} / {state.teams.length} 队　<Kbd>空格</Kbd> 揭晓
            </>
          )
        }
      >
        {revealed ? (
          <>
            {awarded ? (
              <button type="button" className="btn btn-lg" onClick={() => dispatch({ type: 'undo' })}>
                撤销加分，重新选
              </button>
            ) : null}
            <button type="button" className="btn btn-lg btn-gold" onClick={onNext}>
              下一题 →
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-lg" onClick={onNext}>
              跳过这题
            </button>
            <button type="button" className="btn btn-lg btn-gold" onClick={reveal}>
              揭晓答案
            </button>
          </>
        )}
      </HostBar>
    </>
  )
}
