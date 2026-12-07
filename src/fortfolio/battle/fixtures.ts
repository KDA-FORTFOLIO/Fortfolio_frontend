import { stressTest, type GameCard } from '../../api'
import { GROUPS } from '../data.js'
import { RULES } from './rules.ts'

export const SECTORS = ['정보기술', '산업재', '소재', '경기소비재', '필수소비재', '헬스케어', '금융', '에너지', '커뮤니케이션'] as const
// group is a KRICS group code, used by the server for a symbol it has no model of.
export type Holding = { name: string; symbol: string; sector: number; weight: number; group?: string }
const holdings = (rows: [string, string, number, number][]): Holding[] =>
  rows.map(([name, symbol, sector, weight]) => ({ name, symbol, sector, weight }))

const offensive = holdings([
  ['한미반도체', '042700', 0, 20], ['두산에너빌리티', '034020', 1, 17], ['SK하이닉스', '000660', 0, 15],
  ['이수페타시스', '007660', 0, 13], ['포스코퓨처엠', '003670', 2, 9], ['한화에어로스페이스', '012450', 1, 7],
  ['엘앤에프', '066970', 2, 6], ['두산', '000150', 1, 5], ['현대차', '005380', 3, 4], ['NAVER', '035420', 8, 4],
])
const diversified = holdings([
  ['삼성전자', '005930', 0, 12], ['현대로템', '064350', 1, 11], ['POSCO홀딩스', '005490', 2, 11], ['현대차', '005380', 3, 11],
  ['KT&G', '033780', 4, 11], ['삼성바이오로직스', '207940', 5, 11], ['KB금융', '105560', 6, 11],
  ['SK이노베이션', '096770', 7, 11], ['NAVER', '035420', 8, 11],
])
const defensive = holdings([
  ['KT&G', '033780', 4, 10], ['오리온', '271560', 4, 10], ['한국전력', '015760', 7, 10], ['KT', '030200', 8, 10],
  ['SK텔레콤', '017670', 8, 10], ['삼성화재', '000810', 6, 10], ['농심', '004370', 4, 10], ['유한양행', '000100', 5, 10],
  ['기업은행', '024110', 6, 10], ['GS', '078930', 7, 10],
])
// Baseline: the 24 KRICS groups at equal weight, each priced by the server's sector average.
const kricsSector: Record<string, number> = { '10': 7, '20': 2, '30': 1, '40': 3, '50': 0, '60': 6, '70': 4, '80': 5, '90': 8 }
const groups = Object.entries(GROUPS)
  .flatMap(([top, rows]) => rows.map(([group, name]) => ({ group, name, sector: kricsSector[top] })))
export const REFERENCE: Holding[] = groups.map(({ group, name, sector }) =>
  ({ name: `${name} 평균`, symbol: 'G' + group, group, sector, weight: 100 / groups.length }))

export type Target = { name: string; holdings: Holding[]; cash?: number; referenceMissing?: boolean }
export const TARGETS: Target[] = [
  { name: '공격형', holdings: offensive },
  { name: '분산형', holdings: diversified },
  { name: '방어형', holdings: defensive },
  { name: '동률 샘플', holdings: REFERENCE },
  { name: '기준선 누락 샘플', holdings: diversified, referenceMissing: true },
  { name: '현금 부족 샘플', holdings: offensive, cash: 0 },
  { name: '빈 마을', holdings: [] },
]

export const ASSETS = 10_000_000
export const DEFAULT_CASH = 1_000_000

const weighted = (rows: Holding[], values: number[]) =>
  rows.reduce((sum, row, i) => sum + row.weight * values[i] / 100, 0)
const combine = (a: number, b: number) => a + b + a * b / 100

// Each card is played on the server on the same holdings; the second stage is the change after the first.
async function score(rows: Holding[], cards: GameCard[]) {
  const runs = await Promise.all(cards.map(card => stressTest(card.code,
    rows.map(row => ({ symbol: row.symbol, name: row.name, weight: row.weight, asset_group: row.group })))))
  const [first, second] = runs.map(run => {
    const impact = new Map(run.impact_details.map(row => [row.symbol, row.impact_pct * 100]))
    return rows.map(row => impact.get(row.symbol) ?? 0)
  })
  const cumulative = first.map((value, i) => combine(value, second[i]))
  const firstTotal = weighted(rows, first)
  const total = weighted(rows, cumulative)
  const stages = [firstTotal, (total - firstTotal) / (1 + firstTotal / 100), total]
  return { stages, detail: rows.map((row, i) => ({ ...row, values: [first[i], second[i], cumulative[i]] })) }
}

export async function compare(target: Target, hand: GameCard[], cards: GameCard[]) {
  if (cards.length !== RULES.proposal.pickCount || new Set(cards).size !== cards.length ||
      cards.some(card => !hand.includes(card))) return null
  const [targetScore, reference] = await Promise.all([
    target.holdings.length ? score(target.holdings, cards) : null,
    target.referenceMissing ? null : score(REFERENCE, cards),
  ])
  const gap = targetScore && reference ? Math.round((reference.stages[2] - targetScore.stages[2]) * 10) / 10 : null
  return { target, cards, targetScore, reference, gap }
}

export type BattleResult = NonNullable<Awaited<ReturnType<typeof compare>>>

export function penalty(gap: number) {
  const { rate, perBattleCap, monthlyCap } = RULES.pending
  return Math.round(ASSETS * Math.min(Math.max(0, gap / 100) * rate, perBattleCap, monthlyCap))
}
