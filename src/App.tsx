import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { SettingsDialog } from './components/SettingsDialog'
import { Toasts } from './components/Toasts'
import { useHashRoute } from './hooks/useHashRoute'
import { useHotkeys, type KeyMap } from './hooks/useHotkeys'
import { useWakeLock } from './hooks/useWakeLock'
import { forgetStart } from './lib/started'
import { DictationGame } from './pages/Dictation'
import { Douban } from './pages/Douban'
import { Buzzer } from './pages/Buzzer'
import { Final } from './pages/Final'
import { Home } from './pages/Home'
import { Lobby } from './pages/Lobby'
import { Lyrics } from './pages/Lyrics'
import { Poems } from './pages/Poems'
import { ProvinceGame } from './pages/Province'
import { Quotes } from './pages/Quotes'
import { Spots } from './pages/Spots'
import { Trivia } from './pages/Trivia'
import { Words } from './pages/Words'
import { World } from './pages/World'
import { Years } from './pages/Years'
import type { RoomTeam } from './lib/room'
import { RoomProvider, useRoom } from './store/room'
import { GameProvider, useGame } from './store/store'
import { TimerProvider, useTimer } from './store/timer'
import { toggleFullscreen, UiCtx } from './store/ui'

export default function App() {
  return (
    <GameProvider>
      <TimerProvider>
        <Shell />
      </TimerProvider>
    </GameProvider>
  )
}

const PAGES: Record<string, ComponentType> = {
  '/': Home,
  '/douban': Douban,
  '/spots': Spots,
  '/province': ProvinceGame,
  '/poems': Poems,
  '/years': Years,
  '/world': World,
  '/words': Words,
  '/lyrics': Lyrics,
  '/quotes': Quotes,
  '/trivia': Trivia,
  '/dictation': DictationGame,
  '/final': Final,
  '/lobby': Lobby,
  '/buzz': Buzzer,
}

const TITLES: Record<string, string> = {
  '/douban': '猜豆瓣评分',
  '/spots': '名胜答答答',
  '/province': '猜省份',
  '/poems': '诗词接下句',
  '/years': '哪年发生的',
  '/world': '世界知多少',
  '/words': '这字怎么念',
  '/lyrics': '歌词接下句',
  '/quotes': '台词出自哪',
  '/trivia': '常识问答',
  '/dictation': '汉字听写',
  '/final': '今晚战报',
  '/lobby': '手机抢答',
  '/buzz': '抢答器',
}

function Shell() {
  const route = useHashRoute()
  const { state, dispatch } = useGame()
  const timer = useTimer()
  const [settings, setSettings] = useState(false)
  useWakeLock()

  // 换页面：回到顶部、更新标签页标题（计时由每道题自己开始和停止）
  useEffect(() => {
    window.scrollTo({ top: 0 })
    document.title = TITLES[route] ? `${TITLES[route]} · 圣诞闯关夜` : '圣诞闯关夜'
  }, [route])

  // 全局快捷键：T 暂停 / 继续计时、F 全屏、Z 撤销、1–4 给对应队 +1、Shift+数字 −1
  const keys: KeyMap = {
    t: timer.toggle,
    f: toggleFullscreen,
    z: () => dispatch({ type: 'undo' }),
    'Mod+z': () => dispatch({ type: 'undo' }),
  }
  state.teams.forEach((_, i) => {
    keys[String(i + 1)] = () => dispatch({ type: 'adjust', team: i, delta: 1 })
    keys[`Shift+${i + 1}`] = () => dispatch({ type: 'adjust', team: i, delta: -1 })
  })
  // 手机抢答器页面不需要主持人快捷键
  const isPhone = route === '/buzz'
  useHotkeys(keys, !isPhone)

  const ui = useMemo(() => ({ openSettings: () => setSettings(true), toggleFullscreen }), [])
  const Page = PAGES[route] ?? Home

  return (
    <UiCtx.Provider value={ui}>
      <RoomProvider active={state.settings.buzz || route === '/lobby' || isPhone} host={!isPhone}>
        {isPhone ? null : <HostSync route={route} />}
        <main>
          <Page key={route} />
        </main>
        <Toasts />
        <SettingsDialog open={settings} onClose={() => setSettings(false)} />
      </RoomProvider>
    </UiCtx.Provider>
  )
}

/** 大屏把队伍和比分同步给手机；服务器重启（epoch 变了）后再推一次 */
function HostSync({ route }: { route: string }) {
  const { state } = useGame()
  const { room, send } = useRoom()
  const epoch = room?.epoch
  const teams = JSON.stringify(state.teams.map(({ id, name, color, score }): RoomTeam => ({ id, name, color, score })))
  useEffect(() => {
    if (epoch) void send({ type: 'teams', teams: JSON.parse(teams) as RoomTeam[] })
  }, [epoch, teams, send])

  // 换页面时把上一页留在服务器上的抢答题 / 交数清掉（比如中途回首页、去看战报），手机不会一直停在“某队抢到了”。
  // 刚打开或刷新大屏时：在游戏页上就不清，由游戏页接着原来那题；在首页、组队页、战报页就清掉，
  // 免得上次大屏关掉（浏览器崩了、标签页被关了）时开着的题一直挂在手机上
  const prev = useRef<string | null>(null)
  useEffect(() => {
    if (prev.current === route) return
    const first = prev.current === null
    prev.current = route
    if (first) {
      if (!GAME_ROUTES.has(route)) void send({ type: 'idle' })
      return
    }
    forgetStart()
    void send({ type: 'idle' })
  }, [route, send])
  return null
}

/** 自己会把题目状态发给抢答服务器的页面 */
const GAME_ROUTES = new Set(['/douban', '/spots', '/province', '/poems', '/years', '/world', '/words', '/lyrics', '/quotes', '/trivia', '/dictation'])
