import { CardRound, type CardQ } from '../components/CardRound'
import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { StartGate } from '../components/StartGate'
import { quotes } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'
import type { Quote } from '../types'

function toCard(q: Quote): CardQ {
  return {
    id: q.id,
    name: q.quote,
    quote: true,
    // 不写是电影还是电视剧，免得成了提示
    tag: '台词',
    ask: '出自哪部？',
    answer: `《${q.work}》`,
    note: [q.who, q.note].filter(Boolean).join('　·　') || undefined,
    also: q.accept.length ? `答${q.accept.map((a) => `《${a}》`).join('、')}也算对` : undefined,
  }
}

export function Quotes() {
  const deck = useDeck('quotes', quotes)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="IX" title="台词出自哪" />
        <div className="filters">
          <span className="muted small">还有 {deck.fresh} 句没出 · 电影、电视剧、动画、综艺都有</span>
        </div>
        {deck.current ? (
          <StartGate rule="大屏出一句台词，说出是哪部作品里的。">
            <CardRound key={deck.current.id} q={toCard(deck.current)} n={deck.total - deck.fresh} onNext={advance} />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what="台词" />
        ) : null}
      </div>
    </div>
  )
}
