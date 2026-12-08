// 공격 연출(attack-fx)과 스테이지 손패가 쓰는 사건 갈래예요. 카드 그림은 card-preview.js의 46장이에요.
const eventCards: Record<string, string[]> = {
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
}
const eventKey = Object.fromEntries(Object.entries(eventCards).flatMap(([key, codes]) =>
  codes.map(code => [code, key])))
export const serverCardKey = (code: string): string | undefined => eventKey[code]
