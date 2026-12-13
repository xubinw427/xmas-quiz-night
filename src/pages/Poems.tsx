import { useMemo, useState } from 'react'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { LineRound } from '../components/LineRound'
import { StartGate } from '../components/StartGate'
import { poems } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'

type Level = 0 | 1 | 2 | 3
const LEVELS: { key: Level; label: string }[] = [
  { key: 0, label: '所有难度' },
  { key: 1, label: '★ 简单' },
  { key: 2, label: '★★ 中等' },
  { key: 3, label: '★★★ 难' },
]

export function Poems() {
  const [level, setLevel] = useState<Level>(0)
  const pool = useMemo(() => (level === 0 ? poems : poems.filter((p) => p.level === level)), [level])
  const deck = useDeck('poems', pool)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="IV" title="诗词接下句" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="难度">
            {LEVELS.map((l) => (
              <button key={l.key} type="button" role="radio" aria-checked={level === l.key} className={`chip ${level === l.key ? 'chip--on' : ''}`} onClick={() => setLevel(l.key)}>
                {l.label}
              </button>
            ))}
          </div>
          <span className="muted small">这个范围还有 {deck.fresh} 句没出</span>
        </div>
        {deck.current ? (
          <StartGate rule="大屏出上句，接下一句。">
            <LineRound
              key={deck.current.id}
              id={deck.current.id}
              up={deck.current.up}
              down={deck.current.down}
              source={`《${deck.current.title}》　${deck.current.dynasty}${deck.current.author ? ` · ${deck.current.author}` : ''}`}
              alt={deck.current.alt}
              eyebrow="VERSE"
              n={deck.total - deck.fresh}
              onNext={advance}
            />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what="诗句" />
        ) : null}
      </div>
    </div>
  )
}
