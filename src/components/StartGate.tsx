import { useEffect, useState, type ReactNode } from 'react'
import { useHotkeys } from '../hooks/useHotkeys'
import { recallStart, rememberStart } from '../lib/started'
import { useRemote } from '../hooks/useRemote'
import { useGame } from '../store/store'
import { HostBar, Kbd } from './GameHeader'

/** 这个游戏在手机上怎么玩：抢答 / 各队交一个数 / 各队手写 */
type How = 'buzz' | 'guess' | 'choice' | 'write'
const HOW: Record<How, string> = {
  buzz: '每题先倒数 3 秒再出题，手机上抢。抢到的人先大声说答案，再在手机上核对。',
  guess: '每队在手机上交一个数，揭晓前大屏只显示交没交。',
  choice: '每队在手机上选一个，揭晓前大屏只显示选没选。',
  write: '每队在手机上手写，揭晓时大屏亮出各队写的字，各队对照着自己判。',
}

/**
 * 手机抢答时，进一个游戏先停在这儿：主持人讲规则、选范围，大家拿好手机，按空格才出第一题。
 * 不然一进来就倒数出题，第一题没人反应得过来；想换范围又得白白换掉一题。
 * 没开抢答时不拦：进来就出题、自动计时是用户要的。
 */
export function StartGate({ rule, how = 'buzz', children }: { rule: string; how?: How; children: ReactNode }) {
  const { state } = useGame()
  const buzz = state.settings.buzz
  const [started, setStarted] = useState(() => !buzz || recallStart() === location.hash)
  // 记在 sessionStorage 里：大屏中途刷新、中途换筛选范围（题目会短暂卸载）都不用再开一次场。
  // 换页面时由 App 清掉（forgetStart），下次进来照样先停
  useEffect(() => {
    if (started && buzz) rememberStart(location.hash)
  }, [started, buzz])
  if (started) return <>{children}</>
  return <Gate rule={rule} how={how} onStart={() => setStarted(true)} />
}

/** 单独一个组件：按钮的提示（useRemote）跟着它一起挂载、卸载，不和开场后题目自己的提示打架 */
function Gate({ rule, how, onStart }: { rule: string; how: How; onStart: () => void }) {
  useHotkeys({ Space: onStart, Enter: onStart })
  useRemote('出第一题', onStart)
  return (
    <>
      <section className="gate rise">
        <span className="eyebrow">HOW TO PLAY</span>
        <p className="gate__rule">{rule}</p>
        <p className="gate__how">{HOW[how]}</p>
      </section>
      <HostBar
        hint={
          <>
            范围可以先在上面选好　<Kbd>空格</Kbd> 出第一题
          </>
        }
      >
        <button type="button" className="btn btn-lg btn-gold" onClick={onStart}>
          开始，出第一题 →
        </button>
      </HostBar>
    </>
  )
}
