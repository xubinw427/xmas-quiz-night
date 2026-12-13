import { useEffect, useRef, useState } from 'react'
import { sounds } from '../lib/sound'
import type { GameEvent } from '../store/reducer'
import { useGame } from '../store/store'

/** 屏幕底部的提示条：三连、加分、撤销等。读屏器也会念出来 */
export function Toasts() {
  const { state } = useGame()
  const [items, setItems] = useState<GameEvent[]>([])
  const timers = useRef(new Set<number>())
  const shown = useRef(new Set<number>())
  const ev = state.event
  const sound = state.settings.sound

  useEffect(() => {
    if (!ev || shown.current.has(ev.id)) return
    shown.current.add(ev.id)
    setItems((xs) => [...xs, ev].slice(-3))
    if (sound) {
      if (ev.tone === 'triple') sounds.triple()
      else if (ev.tone === 'good') sounds.correct()
      else if (ev.tone === 'bad') sounds.wrong()
    }
    const id = window.setTimeout(() => {
      timers.current.delete(id)
      setItems((xs) => xs.filter((x) => x.id !== ev.id))
    }, ev.tone === 'triple' ? 3600 : 2400)
    timers.current.add(id)
  }, [ev, sound])

  useEffect(() => {
    const all = timers.current
    return () => all.forEach((id) => window.clearTimeout(id))
  }, [])

  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`}>
          {t.tone === 'triple' ? <span className="toast__badge">三连</span> : null}
          {t.text}
        </div>
      ))}
    </div>
  )
}
