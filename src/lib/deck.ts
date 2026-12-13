import { pickOne, type Rng } from './random'

/** 从题池里随机抽一道没出过的题；全部出过时返回 null */
export function drawNext<T>(
  pool: readonly T[],
  used: ReadonlySet<string>,
  idOf: (item: T) => string,
  rng: Rng = Math.random,
): T | null {
  return pickOne(
    pool.filter((item) => !used.has(idOf(item))),
    rng,
  ) ?? null
}

export function countFresh<T>(pool: readonly T[], used: ReadonlySet<string>, idOf: (item: T) => string): number {
  let n = 0
  for (const item of pool) if (!used.has(idOf(item))) n++
  return n
}
