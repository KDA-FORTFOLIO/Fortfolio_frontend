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

const artKey: Partial<Record<string, keyof typeof learningCardArt>> = {
  tightening_shock: 'rate',
  financial_crisis: 'crisis',
  pandemic: 'virus',
  supply_oil_shock: 'oil',
  won_crash: 'fx',
}
export const serverCardKey = (code: string) => artKey[code]

export function serverCardArt(code: string) {
  const key = serverCardKey(code)
  return key && learningCardArt[key]
}
