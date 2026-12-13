import { Exhausted } from '../components/Exhausted'
import { GameHeader } from '../components/GameHeader'
import { LineRound } from '../components/LineRound'
import { StartGate } from '../components/StartGate'
import { lyrics } from '../data'
import { useDeck } from '../hooks/useDeck'
import { useAdvance } from '../hooks/useRound'

export function Lyrics() {
  const deck = useDeck('lyrics', lyrics)
  const advance = useAdvance(deck.next)

  return (
    <div className="page">
      <div className="wrap stack-40">
        <GameHeader numeral="VIII" title="歌词接下句" />
        <div className="filters">
          <span className="muted small">还有 {deck.fresh} 句没出 · 唱出来也行</span>
        </div>
        {deck.current ? (
          <StartGate rule="大屏出一句歌词，接下一句，唱出来也行。">
            <LineRound
              key={deck.current.id}
              id={deck.current.id}
              up={deck.current.up}
              down={deck.current.down}
              source={`《${deck.current.song}》　${deck.current.singer}`}
              alt={deck.current.alt}
              eyebrow="LYRIC"
              n={deck.total - deck.fresh}
              onNext={advance}
            />
          </StartGate>
        ) : deck.exhausted ? (
          <Exhausted onReshuffle={deck.reshuffle} what="歌词" />
        ) : null}
      </div>
    </div>
  )
}
