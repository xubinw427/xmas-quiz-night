import { useCallback, useEffect, useMemo, useState } from 'react'
import { Exhausted } from '../components/Exhausted'
import { BuzzBanner, BuzzHint, BuzzJudge, GameHeader, JudgeButtons, Kbd, LeadIn } from '../components/GameHeader'
import { Img } from '../components/Img'
import { TimerRing } from '../components/TimerRing'
import { spots } from '../data'
import { useCountdown } from '../hooks/useCountdown'
import { useBuzzRound } from '../hooks/useBuzz'
import { useHotkeys } from '../hooks/useHotkeys'
import { useRemote } from '../hooks/useRemote'
import { useAdvance, useAutoTimer, useJudge, useLeadIn, useReveal } from '../hooks/useRound'
import { shuffle } from '../lib/random'
import { useGame } from '../store/store'
import type { Spot } from '../types'

type Scope = 'all' | '国内' | '国外'
type Diff = 0 | 1 | 2 | 3
/** 只有“先背后考”：设置 → 背卡 → 逐张考 */
type Mode = { kind: 'setup' } | { kind: 'study'; ids: string[] } | { kind: 'exam'; ids: string[]; idx: number }

const STUDY_SIZE = 12
const STUDY_OPTIONS = [60, 90, 120]
const spotById = new Map(spots.map((s) => [s.id, s]))
const stars = (n: number) => '★'.repeat(n)

export function Spots() {
  const [scope, setScope] = useState<Scope>('all')
  const [diff, setDiff] = useState<Diff>(0)
  const [mode, setMode] = useState<Mode>({ kind: 'setup' })
  const { state, dispatch } = useGame()
  const { buzz, studySec } = state.settings

  const pool = useMemo(() => spots.filter((s) => (scope === 'all' || s.scope === scope) && (diff === 0 || s.difficulty === diff)), [scope, diff])
  const usedSet = useMemo(() => new Set(state.used.spots ?? []), [state.used.spots])
  const fresh = pool.filter((s) => !usedSet.has(s.id))
  const size = Math.min(STUDY_SIZE, fresh.length)

  const startStudy = () => {
    setMode({ kind: 'study', ids: shuffle(fresh).slice(0, STUDY_SIZE).map((s) => s.id) })
    window.scrollTo({ top: 0 })
  }

  const startExam = useCallback((ids: string[]) => {
    setMode({ kind: 'exam', ids: shuffle(ids), idx: 0 })
    window.scrollTo({ top: 0 })
  }, [])

  // 考试时每出一张就记为“出过”
  const examId = mode.kind === 'exam' ? mode.ids[mode.idx] : undefined
  useEffect(() => {
    if (examId && state.current.spots !== examId) dispatch({ type: 'draw', deck: 'spots', id: examId })
  }, [examId, state.current.spots, dispatch])

  const examStep = useCallback(() => {
    if (mode.kind !== 'exam') return
    if (mode.idx + 1 < mode.ids.length) {
      setMode({ ...mode, idx: mode.idx + 1 })
      return
    }
    dispatch({ type: 'notify', tone: 'info', text: `这一轮考完了，一共 ${mode.ids.length} 张` })
    setMode({ kind: 'setup' })
  }, [mode, dispatch])
  const examNext = useAdvance(examStep)

  if (mode.kind === 'study') {
    return <Study ids={mode.ids} seconds={studySec} onStart={() => startExam(mode.ids)} onCancel={() => setMode({ kind: 'setup' })} />
  }

  if (mode.kind === 'exam') {
    const spot = examId ? spotById.get(examId) : undefined
    return (
      <div className="page page--flush">
        {spot ? (
          <SpotRound
            key={spot.id}
            spot={spot}
            onNext={examNext}
            label={`第 ${mode.idx + 1} / ${mode.ids.length} 张　·　${spot.scope}　·　难度 ${stars(spot.difficulty)}`}
          />
        ) : null}
        <section className="wrap spot-below">
          <button type="button" className="btn" onClick={() => setMode({ kind: 'setup' })}>
            结束这一轮
          </button>
        </section>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="II" title="名胜答答答" />
        <section className="spot-setup stack-26">
          <div className="section-head">
            <div className="stack-8">
              <span className="eyebrow">STUDY, THEN {buzz ? 'BUZZ' : 'ANSWER'}</span>
              <h2 className="h2">
                先一起背 {size || STUDY_SIZE} 处名胜，再一张张{buzz ? '抢答' : '轮流答'}
              </h2>
              <span className="muted">背卡 {studySec} 秒，时间到自动开始；考的时候顺序会打乱，只给照片。</span>
            </div>
            <button type="button" className="btn btn-xl btn-gold" onClick={startStudy} disabled={!size}>
              开始背卡 · {studySec}″
            </button>
          </div>
          <div className="filters">
            <div className="chips" role="radiogroup" aria-label="范围">
              {(['all', '国内', '国外'] as Scope[]).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={scope === s} className={`chip ${scope === s ? 'chip--on' : ''}`} onClick={() => setScope(s)}>
                  {s === 'all' ? '全部' : s}
                </button>
              ))}
            </div>
            <div className="chips" role="radiogroup" aria-label="难度">
              {([0, 1, 2, 3] as Diff[]).map((d) => (
                <button key={d} type="button" role="radio" aria-checked={diff === d} className={`chip ${diff === d ? 'chip--on' : ''}`} onClick={() => setDiff(d)}>
                  {d === 0 ? '所有难度' : stars(d)}
                </button>
              ))}
            </div>
            <div className="chips" role="radiogroup" aria-label="背卡时间">
              {STUDY_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={studySec === n}
                  className={`chip ${studySec === n ? 'chip--on' : ''}`}
                  onClick={() => dispatch({ type: 'settings', patch: { studySec: n } })}
                >
                  背 {n} 秒
                </button>
              ))}
            </div>
            <span className="muted small">这个范围还有 {fresh.length} 处没出</span>
          </div>
          {!size ? <Exhausted onReshuffle={() => dispatch({ type: 'resetDeck', deck: 'spots', ids: pool.map((s) => s.id) })} what="名胜" /> : null}
        </section>
      </div>
    </div>
  )
}

function SpotRound({ spot, onNext, label }: { spot: Spot; onNext: (passTurn: boolean) => void; label: string }) {
  const { revealed, reveal, settled } = useReveal()
  const left = useLeadIn()
  const answer = { text: spot.name, also: spot.accept.length ? `也算对：${spot.accept.join('、')}` : undefined }
  const buzz = useBuzzRound(spot.id, revealed, reveal, left === 0, answer)
  const ready = buzz.ready
  useAutoTimer(ready)
  const { judged, judge } = useJudge()
  const next = () => onNext(revealed)
  useHotkeys({
    Space: () => (revealed ? settled() && next() : ready && reveal()),
    ArrowRight: next,
  })
  useRemote(!ready || buzz.pending ? null : revealed ? '下一张' : '都不会，揭晓答案', revealed ? next : reveal, !revealed)

  return (
    <section className="spot-hero">
      <Img
        key={spot.id}
        src={spot.image}
        alt={revealed ? spot.name : '名胜照片，猜猜是哪里'}
        // 倒数时照片先藏着（照样加载），倒数完大家同时看到
        className={`spot-hero__img ${ready ? '' : 'spot-hero__img--wait'}`}
        eager
        fallback={
          <div className="spot-hero__img spot-hero__img--empty">
            <span>没找到这张照片</span>
            <span className="small">把「名胜图片」压缩包解压到 public/images 里就有了，这张先跳过吧</span>
          </div>
        }
      />
      <div className="spot-hero__scrim" aria-hidden="true" />
      <div className="spot-hero__inner wrap">
        <GameHeader glass numeral="II" title="名胜答答答" />
        <div className="spot-hero__bottom rise">
          <div className="spot-hero__q">
            <span className="eyebrow">{label}</span>
            {ready ? <h2 className="spot-hero__title">{revealed ? spot.name : '这是哪里？'}</h2> : <LeadIn left={left} />}
            {revealed ? (
              <span className="spot-hero__sub">
                {spot.country}
                {spot.accept.length ? `　·　也算对：${spot.accept.join('、')}` : ''}
              </span>
            ) : null}
            {revealed ? (
              <div className="hint">
                <span className="hint__tag">简介</span>
                <span>{spot.hint}</span>
              </div>
            ) : null}
          </div>
          <div className="spot-hero__actions">
            <TimerRing size={64} />
            {!revealed ? (
              <>
                <BuzzJudge buzz={buzz} />
                <button type="button" className="btn btn-lg btn-gold" onClick={reveal} disabled={!ready}>
                  揭晓答案
                </button>
              </>
            ) : (
              <>
                {buzz.on ? <BuzzJudge buzz={buzz} /> : <JudgeButtons judged={judged} onJudge={judge} />}
                <button type="button" className="btn btn-lg btn-gold" onClick={next}>
                  下一张 →
                </button>
              </>
            )}
          </div>
        </div>
        <p className="spot-hero__keys">
          {buzz.on ? (
            <BuzzHint buzz={buzz} />
          ) : (
            <>
              <Kbd>空格</Kbd> 揭晓 / 下一张　<Kbd>Y</Kbd>/<Kbd>N</Kbd> 判对错　<Kbd>T</Kbd> 暂停计时
            </>
          )}
        </p>
      </div>
      <BuzzBanner buzz={buzz} />
      {revealed ? (
        <a className="spot-hero__credit" href={spot.credit.url} target="_blank" rel="noreferrer">
          照片：{spot.credit.author} · {spot.credit.license} · 维基共享资源
        </a>
      ) : (
        <span className="spot-hero__credit">
          照片：{spot.credit.author} · {spot.credit.license} · 维基共享资源
        </span>
      )}
    </section>
  )
}

function Study({ ids, seconds, onStart, onCancel }: { ids: string[]; seconds: number; onStart: () => void; onCancel: () => void }) {
  const left = useCountdown(seconds, onStart)
  const list = ids.map((id) => spotById.get(id)).filter((s): s is Spot => !!s)
  useHotkeys({ Space: onStart, Enter: onStart, Escape: onCancel })
  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="II" title="名胜答答答 · 背卡" />
        <div className="section-head">
          <div className="stack-8">
            <span className="eyebrow">STUDY · 背卡</span>
            <h2 className="h2">记住这 {list.length} 处</h2>
            <span className="muted">时间到自动开始闭卷考试，顺序会打乱。</span>
          </div>
          <div className="study-clock">
            <span className={`study-clock__num num ${left <= 10 ? 'study-clock__num--urgent' : ''}`}>{left}</span>
            <span className="muted small">秒</span>
          </div>
        </div>
        <div className="study-grid">
          {list.map((s) => (
            <figure key={s.id} className="study-card rise">
              <Img src={s.image} alt={s.name} className="study-card__img" eager fallback={<div className="study-card__img study-card__img--empty">{s.hint}</div>} />
              <figcaption className="study-card__cap">
                <span className="study-card__name">{s.name}</span>
                <span className="muted small">{s.country}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="row row--end">
          <button type="button" className="btn btn-lg" onClick={onCancel}>
            不背了
          </button>
          <button type="button" className="btn btn-lg btn-gold" onClick={onStart}>
            提前开始考试
          </button>
        </div>
      </div>
    </div>
  )
}
