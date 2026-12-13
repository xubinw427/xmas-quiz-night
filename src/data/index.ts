import type { Dictation, Food, Lyric, Movie, Place, Poem, Province, Quote, Spot, Trivia, Word, WorldQ, YearQ } from '../types'
import dictationRaw from './dictation.json'
import foodsRaw from './foods.json'
import lyricsRaw from './lyrics.json'
import moviesRaw from './movies.json'
import placesRaw from './places.json'
import poemsRaw from './poems.json'
import quotesRaw from './quotes.json'
import rareRaw from './rare.json'
import spotsRaw from './spots.json'
import triviaRaw from './trivia.json'
import wordsRaw from './words.json'
import worldRaw from './world.json'
import yearsRaw from './years.json'

export const movies = moviesRaw as Movie[]

export const provinces = placesRaw.provinces as Province[]
export const places: Place[] = placesRaw.places.map((p, i) => ({ ...p, level: p.level as Place['level'], id: `p${i}` }))

export const spots = spotsRaw as Spot[]

export const poems: Poem[] = poemsRaw.map((p, i) => ({ ...p, level: p.level as Poem['level'], id: `po${i}` }))

export const years: YearQ[] = yearsRaw.map((y, i) => ({ ...y, cat: y.cat as YearQ['cat'], id: `y${i}` }))

export const foods: Food[] = foodsRaw.map((f, i) => ({ ...f, id: `f${i}` }))

export const world: WorldQ[] = worldRaw.map((w, i) => ({ ...w, kind: w.kind as WorldQ['kind'], id: `w${i}` }))

// words.json 是常读错的词；rare.json 是后来加的生僻字、难词、人名、姓氏、地名（自带 tag）
export const words: Word[] = [
  ...wordsRaw.map((w, i): Word => ({ ...w, tag: '常读错', id: `wd${i}` })),
  ...rareRaw.map((w, i): Word => ({ ...w, tag: w.tag as Word['tag'], id: `wr${i}` })),
]

export const trivia: Trivia[] = triviaRaw.map((t, i) => ({ ...t, cat: t.cat as Trivia['cat'], id: `tv${i}` }))

export const dictation: Dictation[] = dictationRaw.map((d, i) => ({ ...d, level: d.level as Dictation['level'], id: `dc${i}` }))

export const lyrics: Lyric[] = lyricsRaw.map((l, i) => ({ ...l, id: `ly${i}` }))

export const quotes: Quote[] = quotesRaw.map((q, i) => ({ ...q, id: `qt${i}` }))

/** 省份简称 → 全称；台湾、香港、澳门不在 provinces 里，原样显示 */
export const provinceName = (short: string) => provinces.find((p) => p.short === short)?.name ?? short

export const COUNTS = {
  douban: movies.length,
  spots: spots.length,
  province: places.length,
  poems: poems.length,
  years: years.length,
  foods: foods.length,
  world: world.length,
  words: words.length,
  lyrics: lyrics.length,
  quotes: quotes.length,
  trivia: trivia.length,
  dictation: dictation.length,
}
export const TOTAL = Object.values(COUNTS).reduce((a, b) => a + b, 0)

export const movieById = new Map(movies.map((m) => [m.id, m]))
