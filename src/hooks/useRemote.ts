import { useEffect, useRef } from 'react'
import { useRoom } from '../store/room'
import { useGame } from '../store/store'

/**
 * 主持人用手机翻题（大屏这边）。label 是大屏现在按空格会干的事（“出第一题”“下一题”“揭晓评分”……），
 * 发给服务器后，主持人的手机上就显示这个按钮；他按了就执行 run。label 为 null 表示现在没什么可按的。
 * confirm：手机上要点两次（没人答就提前揭晓这种，按错了就白费一题）。
 * 只在开着手机抢答时有用；一个页面上同时只能有一个地方用它。
 */
export function useRemote(label: string | null, run: () => void, confirm = false) {
  const { state } = useGame()
  const { room, send } = useRoom()
  const on = state.settings.buzz
  const epoch = room?.epoch

  // epoch 变了说明服务器重启过，重新发一次
  useEffect(() => {
    if (on) void send({ type: 'cue', cue: label ? { label, confirm } : null })
  }, [on, label, confirm, epoch, send])
  // 换提示时不先清空（手机上的按钮会闪一下），离开时才清
  useEffect(() => {
    if (on) return () => void send({ type: 'cue', cue: null })
  }, [on, send])

  // 按一次执行一次。刚挂载、或者服务器重启后，先记下当前的次数，之前按的不算；
  // 他按的那个提示和现在的不一样（连点两下，第二下到的时候已经翻到下一题了）也不算
  const fn = useRef(run)
  useEffect(() => {
    fn.current = run
  })
  const press = room?.press
  const seen = useRef('')
  useEffect(() => {
    if (!on || !epoch || !press) return
    const key = `${epoch}/${press.n}`
    const fresh = seen.current.startsWith(`${epoch}/`) && seen.current !== key
    seen.current = key
    if (fresh && label && press.label === label) fn.current()
  }, [on, epoch, press, label])
}
