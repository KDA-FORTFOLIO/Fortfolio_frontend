export const RULES = {
  confirmed: { poolSize: 27, impactFormula: 'exp(b·s + δ + E) − 1' },
  proposal: { handSize: 6, pickCount: 2, comparison: 'same-pair-reference-village', settlement: 'proportional' },
  pending: {
    rate: 0.02, perBattleCap: 0.004, monthlyCap: 0.01,
    timing: 'undecided', shield: 'undecided', attackTickets: 'undecided',
    attackerReward: 'undecided', insufficientCash: 'undecided',
  },
} as const

const groups = [
  ['복합 위기', '리먼 파산', '코로나 팬데믹', '미국 신용등급 강등', '엔캐리 청산', '현대 유동성 위기', '유가 마이너스'],
  ['한국 시장 하락', '외환위기 2차 하락', '9·11 테러', '서브프라임 1차', '위안화 절하 쇼크'],
  ['원/달러 상승', '아시아 외환위기', '엔저 쇼크', '3월 위기설'],
  ['금리 상승', '테이퍼 탠트럼', '긴축 쇼크', '고금리 장기화'],
  ['나스닥 하락', '중국 증시 폭락', '볼마겟돈', '트럼프 상호관세'],
  ['사건 고유', '유로존 위기 2차', '일본 수출규제', '플랫폼 규제'],
  ['대형주 하락', 'AI 반도체 붕괴', 'AI 수익성 우려'],
  ['금리 하락', '유럽 재정위기 1차'],
  ['유가 하락', '오미크론 변이 쇼크'],
  ['유가 상승', '호르무즈 봉쇄'],
] as const

export type CardType = typeof groups[number][0]
export const CARD_TYPES = groups.map(([type]) => type)

export const CARDS = groups.flatMap(([type, ...names]) => names.map(name => ({ name, type })))
const exampleHand = [0, 22, 14, 21, 18, 5]
export const HANDS = [exampleHand, ...Array.from({ length: 5 }, (_, index) =>
  Array.from({ length: RULES.proposal.handSize }, (_, slot) => (index * 6 + slot) % CARDS.length))]
