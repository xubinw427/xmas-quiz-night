import { useGame } from '../store/store'

/**
 * 点一下就能改的队名（组队页、首页计分板）。看着是普通文字，鼠标移上去有下划线，点进去就是输入框；
 * 回车或点别处就改好了，清空了会变回“第几队”。“队伍设置”弹窗里也能改，是同一个名字。
 */
export function TeamName({ index, className = '' }: { index: number; className?: string }) {
  const { state, dispatch } = useGame()
  const t = state.teams[index]
  if (!t) return null
  const n = Math.max(2, [...t.name].length)
  return (
    <input
      className={`team-name ${className}`}
      value={t.name}
      maxLength={8}
      // 宽度跟着字数走：中文字差不多一个 em 宽，再加上字间距（组队页 1px）、左右内边距和边框
      style={{ width: `calc(${n}em + ${n}px + 18px)` }}
      aria-label={`第 ${index + 1} 队队名，点一下可以改`}
      title="点一下改队名"
      autoComplete="off"
      spellCheck={false}
      onChange={(e) => dispatch({ type: 'renameTeam', team: index, name: e.target.value })}
      onBlur={(e) => {
        if (!e.target.value.trim()) dispatch({ type: 'renameTeam', team: index, name: `第${index + 1}队` })
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
      }}
    />
  )
}
