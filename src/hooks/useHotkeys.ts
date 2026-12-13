import { useEffect, useRef } from 'react'

export type KeyMap = Record<string, (e: KeyboardEvent) => void>

function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
}

/** 把按键统一成 'Space' / 'ArrowRight' / 't' / '1' / 'Shift+1' / 'Mod+z' 这样的名字 */
export function keyName(e: KeyboardEvent): string {
  if (e.code === 'Space') return 'Space'
  const digit = /^Digit(\d)$/.exec(e.code)?.[1]
  if (digit) return e.shiftKey ? `Shift+${digit}` : digit
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
  if (e.metaKey || e.ctrlKey) return `Mod+${k}`
  return k
}

/**
 * 全局快捷键。输入框里打字、或有弹窗打开时不触发。
 * map 每次渲染都可以是新对象，不会重复绑定。
 */
export function useHotkeys(map: KeyMap, enabled = true) {
  const ref = useRef(map)
  useEffect(() => {
    ref.current = map
  })
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || isTyping(e.target)) return
      if (document.querySelector('dialog[open]')) return
      const name = keyName(e)
      // 焦点在按钮或链接上时，Enter 留给它本身
      if (name === 'Enter' && e.target instanceof HTMLElement && ['BUTTON', 'A'].includes(e.target.tagName)) return
      const fn = ref.current[name]
      if (!fn) return
      // 让空格键在按钮上也只触发我们的动作
      e.preventDefault()
      fn(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
