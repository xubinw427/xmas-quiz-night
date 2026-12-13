import { useEffect } from 'react'

/**
 * 开着这个页面时别让屏幕自己熄掉。
 * 手机：iPhone 默认 30 秒没碰就锁屏，锁了要先解锁才能抢。
 * 大屏：聊天、背卡的时候没人碰电脑，电视黑屏很扫兴；电脑一睡眠，抢答服务也断了。
 * Wake Lock 只在安全环境下有（localhost 和 npm run share 的 HTTPS 链接；局域网 http 地址没有）；
 * 切走再回来会被系统释放，回来时重新申请。
 */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let asking = false
    const ask = () => {
      if (lock || asking || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      asking = true
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          lock = l
          l.addEventListener('release', () => {
            lock = null
          })
        })
        .catch(() => {})
        .finally(() => {
          asking = false
        })
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    // 有的浏览器要用户点过才给
    document.addEventListener('pointerdown', ask)
    return () => {
      document.removeEventListener('visibilitychange', ask)
      document.removeEventListener('pointerdown', ask)
      void lock?.release()
    }
  }, [])
}
