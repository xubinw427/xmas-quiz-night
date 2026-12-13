import { useEffect, useState } from 'react'

const read = () => window.location.hash.replace(/^#/, '') || '/'

/** 极简 hash 路由：#/douban 之类，浏览器后退键可用，刷新停在原页面 */
export function useHashRoute(): string {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => setRoute(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function go(path: string) {
  window.location.hash = path
}
