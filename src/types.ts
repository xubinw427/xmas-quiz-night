export type Team = {
  id: string
  name: string
  color: string
  score: number
  /** 当前连对题数 */
  streak: number
  /** 今晚最长连对 */
  best: number
  /** 拿到三连奖励的次数 */
  triples: number
}

export type Settings = {
  timerSec: number
  sound: boolean
  /** 每题结束后自动换下一队作答（轮流作答时） */
  autoRotate: boolean
  /** 手机抢答：谁先抢到谁答 */
  buzz: boolean
  /** 名胜背卡的秒数 */
  studySec: number
}

export type DeckId = 'douban' | 'spots' | 'province' | 'poems' | 'years' | 'world' | 'words' | 'lyrics' | 'quotes' | 'trivia' | 'dictation'

export type Movie = {
  id: string
  title: string
  year: number
  rating: number
  region: string
  director: string
  /** 相对 public/images 的路径 */
  poster: string
  top250: boolean
}

export type Province = { name: string; short: string }

export type Place = {
  id: string
  name: string
  full: string
  /** 0 省会 · 1 地级市 · 2 县级 */
  level: 0 | 1 | 2
  /** provinces 数组里的下标 */
  prov: number
}

export type Spot = {
  id: string
  name: string
  accept: string[]
  country: string
  scope: '国内' | '国外'
  difficulty: number
  image: string
  hint: string
  credit: { author: string; license: string; url: string }
}

export type Poem = {
  id: string
  up: string
  down: string
  title: string
  /** 《诗经》《论语》等没有具体作者时为空 */
  author: string
  dynasty: string
  /** 1 简单 · 2 中等 · 3 难 */
  level: 1 | 2 | 3
  /** 常见的另一种写法，揭晓时提示也算对 */
  alt?: string
}

export type YearQ = {
  id: string
  q: string
  year: number
  cat: '科技' | '娱乐' | '音乐' | '体育' | '历史'
  note: string
  /** 几年一次（奥运会、世界杯、美国大选 4 年，世博会 5 年）：选项只出同一个周期上的年份，不然一眼就能排除 */
  every?: number
  /** 一定要放进选项的“陷阱”年份，比如东京奥运会原定的 2020 年（实际 2021 年办） */
  trap?: number[]
  /** 歌曲题：干扰项不早于歌手出道那年、不晚于歌手去世或乐队解散那年，不然一眼就能排除 */
  from?: number
  to?: number
}

/** 美食特产：猜省份里的一个分类 */
export type Food = {
  id: string
  name: string
  /** 省份简称，也可能是台湾、香港、澳门 */
  prov: string
  /** 也算对的其他省份 */
  accept: string[]
  note: string
}

/** 世界知多少：品牌是哪国的、首都是哪 */
export type WorldQ = {
  id: string
  kind: '品牌' | '首都'
  /** 品牌名或国家名 */
  q: string
  /** 品牌的英文名，可能为空 */
  sub: string
  a: string
  /** 也算对的其他答案 */
  accept: string[]
  note: string
}

/** 这字怎么念 */
export type Word = {
  id: string
  word: string
  /** 带声调，音节用空格隔开，轻声不标调 */
  pinyin: string
  /** 常见错读，可能为空 */
  wrong: string
  note: string
  /** 分类：常读错（词）/ 生僻字 / 难词 / 人名 / 姓氏 / 地名。姓氏问的是作姓时的读音 */
  tag: WordTag
}
export type WordTag = '常读错' | '生僻字' | '难词' | '人名' | '姓氏' | '地名'

/** 常识问答：口答，答案短而唯一 */
export type Trivia = {
  id: string
  q: string
  a: string
  /** 也算对的其他说法 */
  accept: string[]
  note: string
  cat: TriviaCat
}
export type TriviaCat = '文化' | '历史' | '地理' | '自然' | '人体' | '数理' | '文体' | '生活'

/** 汉字听写：大屏给拼音和释义，各队写出来 */
export type Dictation = {
  id: string
  word: string
  /** 带声调，音节用空格隔开，轻声不标调 */
  pinyin: string
  /** 释义，里面不能出现要写的字 */
  hint: string
  /** 1 提笔忘字 / 2 常写错 / 3 难字 */
  level: 1 | 2 | 3
  /** 常见的错误写法，可能为空 */
  wrong: string
}

/** 歌词接下句 */
export type Lyric = {
  id: string
  up: string
  down: string
  song: string
  singer: string
  /** 副歌重复时的另一种下句，或常见的记法，揭晓时提示也算对 */
  alt?: string
}

/** 台词出自哪 */
export type Quote = {
  id: string
  quote: string
  /** 出处，不带书名号 */
  work: string
  /** 谁说的，可能为空 */
  who: string
  /** 也算对的其他出处 */
  accept: string[]
  note: string
}
