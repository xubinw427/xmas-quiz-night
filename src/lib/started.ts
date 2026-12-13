/**
 * 手机抢答时“这个游戏已经开过场了”记在 sessionStorage 里（值是当时的路由）：
 * 大屏中途刷新、中途换筛选范围都不用再开一次场；换页面时清掉，下次进来照样先停在玩法说明。
 */
const KEY = 'xmas-quiz-night/started'

export function recallStart(): string | null {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function rememberStart(route: string) {
  try {
    sessionStorage.setItem(KEY, route)
  } catch {
    // 存不了就每次都开场
  }
}

export function forgetStart() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // 同上
  }
}
