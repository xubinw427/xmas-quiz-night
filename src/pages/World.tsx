import { useMemo, useState } from 'react'
import { CardRound, type CardQ } from '../components/CardRound'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { StartGate } from '../components/StartGate'
import { world } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'
import type { WorldQ } from '../types'

type Kind = 'all' | WorldQ['kind']
const KINDS: { key: Kind; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: '品牌', label: '品牌是哪国的' },
  { key: '首都', label: '首都是哪' },
]

function toCard(w: WorldQ): CardQ {
  return {
    id: w.id,
    name: w.q,
    sub: w.sub || undefined,
    tag: w.kind,
    ask: w.kind === '品牌' ? '是哪个国家的品牌？' : '首都是哪里？',
    answer: w.a,
    note: w.note || undefined,
    also: w.accept.length ? `答${w.accept.join('、')}也算对` : undefined,
  }
}

export function World() {
  const [kind, setKind] = useState<Kind>('all')
  const pool = useMemo(() => (kind === 'all' ? world : world.filter((w) => w.kind === kind)), [kind])
  const deck = useDeck('world', pool)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="VI" title="世界知多少" />
        <div className="filters">
          <div className="chips" role="radiogroup" aria-label="题型">
            {KINDS.map((k) => (
              <button key={k.key} type="button" role="radio" aria-checked={kind === k.key} className={`chip ${kind === k.key ? 'chip--on' : ''}`} onClick={() => setKind(k.key)}>
                {k.label}
              </button>
            ))}
          </div>
          <span className="muted small">这个范围还有 {deck.fresh} 题没出</span>
        </div>
        {deck.current ? (
          <StartGate rule="品牌是哪个国家的，国家的首都是哪里。">
            <CardRound key={deck.current.id} q={toCard(deck.current)} n={deck.total - deck.fresh} onNext={advance} />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} />
        ) : null}
      </div>
    </div>
  )
}
