import { CARDS, RULES } from './rules.ts'

export const SECTORS = ['정보기술', '산업재', '소재', '경기소비재', '필수소비재', '헬스케어', '금융', '에너지', '커뮤니케이션'] as const
export type Holding = { name: string; sector: number; weight: number }
const holdings = (rows: [string, number, number][]): Holding[] =>
  rows.map(([name, sector, weight]) => ({ name, sector, weight }))

const offensive = holdings([
  ['한미반도체', 0, 20], ['두산에너빌리티', 1, 17], ['SK하이닉스', 0, 15], ['이수페타시스', 0, 13],
  ['포스코퓨처엠', 2, 9], ['한화에어로스페이스', 1, 7], ['엘앤에프', 2, 6], ['두산', 1, 5],
  ['현대차', 3, 4], ['NAVER', 8, 4],
])
const diversified = holdings([
  ['삼성전자', 0, 12], ['현대로템', 1, 11], ['POSCO홀딩스', 2, 11], ['현대차', 3, 11], ['KT&G', 4, 11],
  ['삼성바이오로직스', 5, 11], ['KB금융', 6, 11], ['SK이노베이션', 7, 11], ['NAVER', 8, 11],
])
const defensive = holdings([
  ['KT&G', 4, 10], ['오리온', 4, 10], ['한국전력', 7, 10], ['KT', 8, 10], ['SK텔레콤', 8, 10],
  ['삼성화재', 6, 10], ['농심', 4, 10], ['유한양행', 5, 10], ['기업은행', 6, 10], ['GS', 7, 10],
])
export const REFERENCE = SECTORS.flatMap((_, sector) =>
  Array.from({ length: 10 }, (_, index): Holding => ({
    name: `대표 샘플 ${sector + 1}-${index + 1}`, sector, weight: 100 / 90,
  })))

export type Target = {
  name: string; holdings: Holding[]; example?: [number, number]; cash?: number; referenceMissing?: boolean
}
export const TARGETS: Target[] = [
  { name: '공격형', holdings: offensive, example: [-47.7, -65.8] },
  { name: '분산형', holdings: diversified, example: [-37.4, -57.7] },
  { name: '방어형', holdings: defensive, example: [-28.3, -38.5] },
  { name: '동률 샘플', holdings: REFERENCE, example: [-38.2, -52.2] },
  { name: '기준선 누락 샘플', holdings: diversified, referenceMissing: true },
  { name: '현금 부족 샘플', holdings: offensive, example: [-47.7, -65.8], cash: 0 },
  { name: '빈 마을', holdings: [] },
]

export const ASSETS = 10_000_000
export const DEFAULT_CASH = 1_000_000

const weighted = (rows: Holding[], values: number[]) =>
  rows.reduce((sum, row, i) => sum + row.weight * values[i] / 100, 0)
const combine = (a: number, b: number) => a + b + a * b / 100

function score(rows: Holding[], cards: number[], example?: [number, number]) {
  // Synthetic rates for the prototype. Documented aggregates calibrate only the worked example.
  const rates = (card: number) => rows.map((row, i) => -5 - ((row.sector * (card + 5) + i * 7 + card * 3) % 25))
  function workedExample([first, total]: [number, number]) {
    const offsets = rates(0)
    const mean = weighted(rows, offsets)
    const lehman = offsets.map(offset => first + offset - mean)
    const offsetsAI = rates(22)
    // Match the published cumulative sample while retaining variation by sector and stock.
    const afterLehman = rows.map((row, i) => ({ ...row, weight: row.weight * (1 + lehman[i] / 100) }))
    const shift = (total - first - weighted(afterLehman, offsetsAI)) / (1 + first / 100)
    const ai = offsetsAI.map(offset => offset + shift)
    return cards[0] === 0 ? [lehman, ai] : [ai, lehman]
  }
  const [first, second] = example ? workedExample(example) : cards.map(rates)
  const cumulative = first.map((value, i) => combine(value, second[i]))
  const firstTotal = weighted(rows, first)
  const total = weighted(rows, cumulative)
  const stages = [firstTotal, (total - firstTotal) / (1 + firstTotal / 100), total]
  return { stages, detail: rows.map((row, i) => ({ ...row, values: [first[i], second[i], cumulative[i]] })) }
}

export function compare(target: Target, hand: number[], cards: number[]) {
  if (cards.length !== RULES.proposal.pickCount || new Set(cards).size !== cards.length ||
      cards.some(card => !CARDS[card] || !hand.includes(card))) return null
  const examplePair = cards.includes(0) && cards.includes(22)
  const targetScore = target.holdings.length ? score(target.holdings, cards, examplePair ? target.example : undefined) : null
  const reference = target.referenceMissing ? null : score(REFERENCE, cards, examplePair ? [-38.2, -52.2] : undefined)
  const gap = targetScore && reference ? Math.round((reference.stages[2] - targetScore.stages[2]) * 10) / 10 : null
  return { target, cards, targetScore, reference, gap, examplePair }
}

export type BattleResult = NonNullable<ReturnType<typeof compare>>

export function penalty(gap: number) {
  const { rate, perBattleCap, monthlyCap } = RULES.pending
  return Math.round(ASSETS * Math.min(Math.max(0, gap / 100) * rate, perBattleCap, monthlyCap))
}
