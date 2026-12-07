import type { GameCard } from '../../api'
import ad from '../../../prototypes/gudgun/fortfolio/img/cards/ad.png'
import chip from '../../../prototypes/gudgun/fortfolio/img/cards/chip.png'
import china from '../../../prototypes/gudgun/fortfolio/img/cards/china.png'
import crisis from '../../../prototypes/gudgun/fortfolio/img/cards/crisis.png'
import drug from '../../../prototypes/gudgun/fortfolio/img/cards/drug.png'
import fx from '../../../prototypes/gudgun/fortfolio/img/cards/fx.png'
import oil from '../../../prototypes/gudgun/fortfolio/img/cards/oil.png'
import order from '../../../prototypes/gudgun/fortfolio/img/cards/order.png'
import rate from '../../../prototypes/gudgun/fortfolio/img/cards/rate.png'
import virus from '../../../prototypes/gudgun/fortfolio/img/cards/virus.png'

export const learningCardArt = { ad, chip, china, crisis, drug, fx, oil, order, rate, virus }

// Each of the server's 48 cards borrows the learning art closest to its event; the art key also picks the card color.
const artCards: Record<keyof typeof learningCardArt, string[]> = {
  rate: ['tightening_shock', 'taper_tantrum', 'higher_for_longer_2023', 'fed_tightening_2018', 'volatility_shock_2018', 'emerging_selloff_2006'],
  crisis: ['financial_crisis', 'us_downgrade', 'svb_collapse', 'card_crisis', 'subprime_2007', 'bear_stearns_funds_2007',
    'euro_debt_2010', 'euro_debt_2011', 'euro_debt_2012', 'pf_credit_crunch', 'brexit_vote', 'sept11', 'kim_jongil_death_2011',
    'fire_and_fury_2017', 'us_election_2020', 'tax_reform_2025'],
  virus: ['pandemic', 'swine_flu_2009', 'covid_second_wave_2020', 'covid_korea_2020'],
  oil: ['war_outbreak', 'mideast_missile_2006', 'arab_spring_2011', 'iran_israel_2024'],
  fx: ['yen_carry_unwind', 'yuan_devaluation', 'msci_outflow_2019'],
  chip: ['memory_winter', 'dotcom_crash', 'ai_bubble_fear_2025', 'midterm_ai_rout_2026', 'japan_export_curbs', 'note7_turmoil_2016'],
  china: ['china_shock_2004', 'shanghai_crash_2007', 'china_crash_2016', 'china_tightening_2010', 'trade_war', 'trade_talks_2019'],
  order: ['tariff_shock_2025', 'tohoku_quake'],
  ad: ['retail_frenzy_2021'],
  drug: [],
}
const artKey = Object.fromEntries(Object.entries(artCards).flatMap(([key, codes]) =>
  codes.map(code => [code, key as keyof typeof learningCardArt])))
export const serverCardKey = (code: string) => artKey[code]

// The art key also gives the card its color (a village sector) and its type label.
export const artSector = {
  chip: 'it', oil: 'energy', rate: 'finance', fx: 'finance', crisis: 'finance', virus: 'health',
  china: 'materials', ad: 'media', drug: 'health', order: 'industrial',
} as const satisfies Record<keyof typeof learningCardArt, string>
export const artType: Record<keyof typeof learningCardArt, string> = {
  rate: '금리', crisis: '금융 불안', virus: '감염병', oil: '유가·전쟁', fx: '환율',
  chip: '반도체·기술', china: '중국·무역', order: '공급망', ad: '소비 위축', drug: '제약',
}

export function serverCardArt(code: string) {
  const key = serverCardKey(code)
  return key && learningCardArt[key]
}

export const cardType = (card?: GameCard) => {
  const key = card && serverCardKey(card.code)
  return key ? artType[key] : '유형 미확인'
}
export const cardLabel = (card?: GameCard) => card ? `${card.name} · ${cardType(card)}` : '카드 정보 없음'
