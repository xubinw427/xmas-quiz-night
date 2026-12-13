import { useState, type CSSProperties, type ReactNode } from 'react'
import { imageUrl } from '../lib/assets'

type Props = {
  src: string
  alt: string
  className?: string
  style?: CSSProperties
  /** 图片缺失时显示的内容 */
  fallback: ReactNode
  eager?: boolean
}

/** 图片放在 public/images 下；没解压或缺图时显示 fallback，不会出现破图 */
export function Img({ src, alt, className, style, fallback, eager }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  if (failed === src) return <>{fallback}</>
  return (
    <img
      src={imageUrl(src)}
      alt={alt}
      className={className}
      style={style}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(src)}
    />
  )
}

/** 海报缺失时的占位：竖排片名 */
export function PosterFallback({ title, year, className }: { title: string; year?: number; className?: string }) {
  return (
    <div className={`poster-fallback ${className ?? ''}`} role="img" aria-label={`《${title}》`}>
      <span className="poster-fallback__title">{title}</span>
      {year ? <span className="poster-fallback__year">{year}</span> : null}
    </div>
  )
}
