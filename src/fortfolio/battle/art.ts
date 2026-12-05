const images = import.meta.glob('../../../prototypes/gudgun/fortfolio/img/cards/*.png', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>

export const learningCardArt = Object.fromEntries(Object.entries(images).map(([path, url]) => [
  path.slice(path.lastIndexOf('/') + 1, -4), url,
]))

const artKey: Record<string, string> = {
  tightening_shock: 'rate',
  financial_crisis: 'crisis',
  pandemic: 'virus',
  supply_oil_shock: 'oil',
  won_crash: 'fx',
}
export const serverCardArt = (code: string) => learningCardArt[artKey[code]]
