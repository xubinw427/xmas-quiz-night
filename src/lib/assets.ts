/** 图片放在 public/images 下，目录结构和两个压缩包一致 */
export function imageUrl(path: string): string {
  return `${import.meta.env.BASE_URL}images/${path.split('/').map(encodeURIComponent).join('/')}`
}

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

/** 1–3999 转罗马数字，用在题号上 */
export function toRoman(n: number): string {
  if (n <= 0 || n >= 4000) return String(n)
  const map: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ]
  let out = ''
  for (const [v, s] of map) while (n >= v) { out += s; n -= v }
  return out
}
