import { ICON } from './data.js';

const ic=(d: string,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.split('|').map(p=>`<path d="${p}"/>`).join('')}</svg>`;
const I={
more:"M5 12h.1M12 12h.1M19 12h.1",dots:"M12 5h.1M12 12h.1M12 19h.1",logout:"M14 4h5v16h-5|M15 12H4m4-4-4 4 4 4",power:"M12 3v8|M6.3 6.3a8 8 0 1 0 11.4 0",home:"M3 11 12 4l9 7|M5.500 10v10h13V10|M10 20v-5.500h4V20",settings:"M4 6h16M4 12h16M4 18h16|M8 4v4M16 10v4M10 16v4",exit:"M10 4H5v16h5|M9 12h11m-4-4 4 4-4 4",
store:"M4 11v9h16v-9|M3 9l2-5h14l2 5|M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0|M10 20v-5h4v5",coin:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z|M8 9l2 7 2-6 2 6 2-7|M7 12h10",back:"M15 5l-7 7 7 7",fwd:"M9 5l7 7-7 7",x:"M6 6l12 12M18 6 6 18",attack:"M5 21V4|M5 4.5h13l-2.5 4 2.5 4H5",trade:"M8 20V4M4 8l4-4 4 4|M16 4v16M12 16l4 4 4-4",learn:"M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13.5c-3.5 0-6.5.5-8.5 2z|M12 6.5V20",bell:"M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z|M10 21.5h4",search:"M16.5 10.5a6 6 0 1 1-12 0a6 6 0 1 1 12 0|M15 15l5 5",lock:"M5.500 11h13v10h-13z|M8.500 11V8a3.500 3.500 0 0 1 7 0v3",stress:"M13 3 5 13.500h6L10 21l8-10.500h-6z",boss:"M4 20V8l3 2 2-5 3 4 3-4 2 5 3-2v12z|M10 20v-5h4v5",crown:"M4 18 3 8l5 4 4-7 4 7 5-4-1 10z",build:"M3 11 12 4l9 7|M5.500 10v10h13V10|M10 20v-5.500h4V20",list:"M9 6h11M9 12h11M9 18h11|M4.500 6h.1M4.500 12h.1M4.500 18h.1",
it:ICON.chip,energy:"M9 3h6M10 3v6l-5.2 8.8A2.1 2.1 0 0 0 6.6 21h10.8a2.1 2.1 0 0 0 1.8-3.2L14 9V3|M7.3 15h9.4",materials:"M12 3 21 7.500 12 12 3 7.500z|M3 12l9 4.500 9-4.500|M3 16.500 12 21l9-4.500",industrial:ICON.china,mobility:"M4 17v-5l2.200-5h11.600L20 12v5z|M4 12h16|M6.500 17v2.500M17.500 17v2.500",finance:"M3 9.500 12 4l9 5.500z|M5.500 11v7M10 11v7M14 11v7M18.500 11v7|M3 21h18",consumer:ICON.ad,health:"M12 20s-8.500-4.800-8.500-11A4.600 4.600 0 0 1 12 6.500 4.600 4.600 0 0 1 20.500 9c0 6.200-8.500 11-8.500 11z",media:"M3 5h18v14H3z|M10 9l5.500 3-5.500 3z"};
const won = (value: number) => {
  const rounded = Math.round(value)
  return (rounded < 0 ? '−' : '') + Math.abs(rounded).toLocaleString() + '원'
}
const swon = (value: number) => (Math.round(value) === 0 ? '' : value < 0 ? '−' : '+') + won(Math.abs(value))
const r1 = (value: number) => Math.sign(value) * Math.round(Math.abs(value) * 10 + 1e-9) / 10
const sg = (value: number) => {
  const rounded = r1(value)
  return rounded === 0 ? '0.0%' : (rounded < 0 ? '−' : '+') + Math.abs(rounded).toFixed(1) + '%'
}
const cl = (value: number) => value < 0 ? 'down' : value > 0 ? 'up' : ''
const esc = (value: unknown) => String(value).replace(/[&<>"']/g, char => '&#' + char.charCodeAt(0) + ';')

function r100(values: number[]) {
  const total = values.reduce((sum, value) => sum + value, 0)
  if (!total) return values.map(() => 0)

  const exact = values.map(value => value / total * 100)
  const weights = exact.map(Math.floor)
  const remaining = 100 - weights.reduce((sum, weight) => sum + weight, 0)
  exact.map((value, index) => ({ remainder: value - weights[index], index }))
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, remaining)
    .forEach(({ index }) => weights[index]++)
  return weights
}

export { I, ic, won, swon, r1, sg, cl, esc, r100 }
