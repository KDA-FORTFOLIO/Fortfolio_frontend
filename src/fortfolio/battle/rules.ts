export const RULES = {
  confirmed: { impactFormula: 'exp(b·s + δ + E) − 1' },
  proposal: { handSize: 6, pickCount: 2, comparison: 'same-pair-reference-village', settlement: 'proportional' },
  pending: {
    rate: 0.02, perBattleCap: 0.004, monthlyCap: 0.01,
    timing: 'undecided', shield: 'undecided', attackTickets: 'undecided',
    attackerReward: 'undecided', insufficientCash: 'undecided',
  },
} as const
