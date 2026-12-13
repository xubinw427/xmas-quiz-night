import { useMemo, useState } from 'react'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { StartGate } from '../components/StartGate'
import { WriteRound } from '../components/WriteRound'
import { dictation } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'

type Level = 0 | 1 | 2 | 3
const LEVELS: { key: Level; label: string }[] = [
  { key: 0, label: '全部' },
  { key: 1, label: '★ 提笔忘字' },
  { key: 2, label: '★★ 容易写错' },
  { key: 3, label: '★★★ 难字' },
]

/** 汉字听写：《下一个是谁》评论区里观众提的点子（“汉字听写大会”） */
export function DictationGame() {
  const [level, setLevel] = useState<Level>(0)
  const pool = useMemo(() => (level === 0 ? dictation : dictation.filter((d) => d.level === level)), [level])
  const deck = useDeck('dictation', pool)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="XI" title="汉字听写" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="难度">
            {LEVELS.map((l) => (
              <button key={l.key} type="button" role="radio" aria-checked={level === l.key} className={`chip ${level === l.key ? 'chip--on' : ''}`} onClick={() => setLevel(l.key)}>
                {l.label}
              </button>
            ))}
          </div>
          <span className="muted small">这个范围还有 {deck.fresh} 个词没出 · 各队同时写，不轮换</span>
        </div>
        {deck.current ? (
          <StartGate rule="大屏给出拼音和意思，各队把这个词写出来。" how="write">
            {/* 各队同时写，不轮换作答队 */}
            <WriteRound key={deck.current.id} item={deck.current} n={deck.total - deck.fresh} onNext={() => advance(false)} />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what="词" />
        ) : null}
      </div>
    </div>
  )
}
