import { useEffect, useState, type ReactNode } from 'react'

/** 危险操作：第一次点击变成“确认？”，3 秒内再点一次才执行 */
export function ConfirmButton({
  children,
  confirmText,
  onConfirm,
  className = 'btn',
}: {
  children: ReactNode
  confirmText: string
  onConfirm: () => void
  className?: string
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const id = window.setTimeout(() => setArmed(false), 3000)
    return () => window.clearTimeout(id)
  }, [armed])
  return (
    <button
      type="button"
      className={`${className} ${armed ? 'btn-danger' : ''}`}
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else setArmed(true)
      }}
    >
      {armed ? confirmText : children}
    </button>
  )
}
