export type Rng = () => number

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function pickOne<T>(arr: readonly T[], rng: Rng = Math.random): T | undefined {
  return arr.length ? arr[Math.floor(rng() * arr.length)] : undefined
}
