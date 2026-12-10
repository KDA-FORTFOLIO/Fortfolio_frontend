import { ICON } from './data.js';

const ic=(d: string,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.split('|').map(p=>`<path d="${p}"/>`).join('')}</svg>`;
const I={
undo:"M9 14 4 9l5-5|M4 9h10.500a5.500 5.500 0 0 1 0 11H10",refresh:"M20 7v5h-5|M4 17v-5h5|M6 9a7 7 0 0 1 12-1l2 4|M4 12l2 4a7 7 0 0 0 12-1",
more:"M5 12h.1M12 12h.1M19 12h.1",dots:"M12 5h.1M12 12h.1M12 19h.1",logout:"M14 4h5v16h-5|M15 12H4m4-4-4 4 4 4",power:"M12 3v8|M6.3 6.3a8 8 0 1 0 11.4 0",home:"M3 11 12 4l9 7|M5.500 10v10h13V10|M10 20v-5.500h4V20",settings:"M10.300 3h3.400l.5 2.600 1.700 1 2.500-.9 1.700 2.900-2 1.800v2.200l2 1.800-1.700 2.900-2.500-.9-1.700 1-.5 2.600h-3.400l-.5-2.600-1.700-1-2.500.9-1.700-2.900 2-1.800v-2.200l-2-1.8 1.700-2.900 2.500.9 1.700-1z|M15.200 11.500a3.200 3.200 0 1 1-6.400 0 3.200 3.200 0 0 1 6.400 0z",sound:"M4 9.500h3.500L12 5.500v13l-4.500-4H4z|M16 9a4.500 4.500 0 0 1 0 6|M18.500 6.500a8 8 0 0 1 0 11",mute:"M4 9.500h3.500L12 5.500v13l-4.500-4H4z|M16 9.500l5 5|M21 9.500l-5 5",skip:"M5 6l7 6-7 6z|M13 6l7 6-7 6z",trash:"M4 7h16|M9 7V4h6v3|M6.500 7l1 13h9l1-13",exit:"M10 4H5v16h5|M9 12h11m-4-4 4 4-4 4",
store:"M4 11v9h16v-9|M3 9l2-5h14l2 5|M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0|M10 20v-5h4v5",coin:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z|M8 9l2 7 2-6 2 6 2-7|M7 12h10",back:"M15 5l-7 7 7 7",fwd:"M9 5l7 7-7 7",x:"M6 6l12 12M18 6 6 18",attack:"M5 21V4|M5 4.5h13l-2.5 4 2.5 4H5",trade:"M8 20V4M4 8l4-4 4 4|M16 4v16M12 16l4 4 4-4",learn:"M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13.5c-3.5 0-6.5.5-8.5 2z|M12 6.5V20",bell:"M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z|M10 21.5h4",search:"M16.5 10.5a6 6 0 1 1-12 0a6 6 0 1 1 12 0|M15 15l5 5",lock:"M5.500 11h13v10h-13z|M8.500 11V8a3.500 3.500 0 0 1 7 0v3",stress:"M13 3 5 13.500h6L10 21l8-10.500h-6z",boss:"M4 20V8l3 2 2-5 3 4 3-4 2 5 3-2v12z|M10 20v-5h4v5",friends:"M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M3 20v-2a6 6 0 0 1 12 0v2|M16 5a3 3 0 0 1 0 6|M17 14a5 5 0 0 1 4 5v1",crown:"M4 18 3 8l5 4 4-7 4 7 5-4-1 10z",build:"M3 11 12 4l9 7|M5.500 10v10h13V10|M10 20v-5.500h4V20",list:"M9 6h11M9 12h11M9 18h11|M4.500 6h.1M4.500 12h.1M4.500 18h.1",
it:ICON.chip,energy:"M9 3h6M10 3v6l-5.2 8.8A2.1 2.1 0 0 0 6.6 21h10.8a2.1 2.1 0 0 0 1.8-3.2L14 9V3|M7.3 15h9.4",materials:"M12 3 21 7.500 12 12 3 7.500z|M3 12l9 4.500 9-4.500|M3 16.500 12 21l9-4.500",industrial:ICON.china,mobility:"M4 17v-5l2.200-5h11.600L20 12v5z|M4 12h16|M6.500 17v2.500M17.500 17v2.500",finance:"M3 9.500 12 4l9 5.500z|M5.500 11v7M10 11v7M14 11v7M18.500 11v7|M3 21h18",consumer:ICON.ad,health:"M12 20s-8.500-4.800-8.500-11A4.600 4.600 0 0 1 12 6.500 4.600 4.600 0 0 1 20.500 9c0 6.200-8.500 11-8.500 11z",media:"M3 5h18v14H3z|M10 9l5.500 3-5.500 3z",
adventure:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z|M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5z",
swords:"M14.500 17.500 3 6V3h3l11.500 11.500|M13 19l6-6|M16 16l4 4|M19 21l2-2|M14.500 6.500 18 3h3v3l-3.500 3.500|M5 14l4 4|M7 17l-3 3|M3 19l2 2",
quest:"M9 4h6v3H9z|M8 5.500H6.500a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6.500a1 1 0 0 0-1-1H16|M8.500 13.500l2.200 2.200 4.300-4.700",
shield:"M12 3 4 6v6c0 5 4 7 8 9 4-2 8-4 8-9V6z|M9 12l2 2 4-4",record:"M12 2.500 3.500 5.700v6.100c0 5.300 4.200 7.800 8.500 9.700 4.300-1.900 8.500-4.400 8.500-9.700V5.700z|M12 6l1.700 2.200v5h-3.400v-5z|M8.300 13.700h7.400M12 14v3.200",check:"m5 12 4 4L19 6"};

// 프로필 아이콘의 기본 그림: [이름, 바탕색, 모양]. 키우마 자세와 함께 골라요.
const BADGES: Record<string, [string, string, string]> = {
  house: ['집', '#d3147a', 'M12 3 2.5 11h2.8v9.5h5v-6h3.4v6h5V11h2.8z'],
  star: ['별', '#f0a500', 'm12 2.6 2.8 6 6.6.8-4.9 4.5 1.3 6.5-5.8-3.3-5.8 3.3 1.3-6.5-4.9-4.5 6.6-.8z'],
  heart: ['하트', '#e5484d', 'M12 20.5C5 16 2.5 12.6 2.5 9A5 5 0 0 1 12 6.8 5 5 0 0 1 21.5 9c0 3.6-2.5 7-9.5 11.5z'],
  crown: ['왕관', '#c58a00', 'M3.5 19 2.2 7l5.6 4.2L12 4l4.2 7.2L21.8 7l-1.3 12z'],
  tree: ['나무', '#2f9e55', 'M12 2 6 10h3l-5 7h6.5v5h3v-5H20l-5-7h3z'],
  flower: ['꽃', '#ef5b9c', 'M12 11c-3-1-4-2.6-4-4.5a4 4 0 0 1 8 0c0 1.9-1 3.5-4 4.5zm1 1c1-3 2.6-4 4.5-4a4 4 0 0 1 0 8c-1.9 0-3.5-1-4.5-4zm-1 1c3 1 4 2.600 4 4.500a4 4 0 0 1-8 0c0-1.9 1-3.500 4-4.500zm-1-1c-1 3-2.6 4-4.5 4a4 4 0 0 1 0-8c1.9 0 3.500 1 4.500 4z'],
  sun: ['해', '#f5843b', 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1.5h2V5h-2zm0 17.5h2v3.5h-2zM1.5 11H5v2H1.5zM19 11h3.5v2H19zM3.5 4.9l1.4-1.4 2.5 2.5L6 7.4zM16.6 18l1.4-1.4 2.5 2.5-1.4 1.4zM3.5 19.1 6 16.6 7.4 18l-2.5 2.5zM16.6 6l2.5-2.5 1.4 1.4L18 7.4z'],
  moon: ['달', '#4f55b8', 'M20.5 14.8A9 9 0 0 1 9.2 3.5a9 9 0 1 0 11.3 11.3z'],
  bolt: ['번개', '#7a5cd6', 'M13.5 2 4.5 13.5h6L9.5 22l10-12H13z'],
  leaf: ['잎', '#6aa821', 'M20.5 3.5C9 3.5 4 8.5 4 15c0 1.5.3 2.8.9 3.9L3 21l1.5 1.3 2-2.3c1 .6 2.2 1 3.5 1 7 0 10.5-6.500 10.500-17.500z'],
  coin: ['동전', '#b8860b', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-5 6h2l1.500 6L12 9l1.500 5L15 8h2l-3 9h-1.200L12 13.500 11.200 17H10z'],
  gem: ['보석', '#0e9fb8', 'M7 3h10l4.500 6L12 21 2.500 9z'],
  cat: ['고양이', '#9a6a45', 'M4 3l4.5 4h7L20 3v10a8 8 0 0 1-16 0zm5 8.500a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm6 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z'],
  fish: ['물고기', '#2f86d6', 'M3 7l4.500 3C9 7.500 11.500 6 14.500 6c4 0 7 3 7.500 6-.5 3-3.500 6-7.500 6-3 0-5.500-1.500-7-4L3 17l1.500-5zm14 2.500a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z'],
  rocket: ['로켓', '#3d6fd6', 'M12 2c4 2.5 5 7 4 13H8C7 9 8 4.500 12 2zm0 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7.5 11 4 15v4l4-2.500zm9 0 3.500 4v4l-4-2.500zM10 16.500h4L12 22z'],
  compass: ['나침반', '#38625e', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm5 5-3 7-7 3 3-7zM12 11l-1 2 2-1z'],
  skyline: ['도시', '#45587b', 'M2 21v-8h5v8zm6 0V7h5v14zm6 0V3h8v18zM16 6v3h2V6zm0 5v3h2v-3zm-6-1v3h1v-3z'],
  bridge: ['다리', '#926449', 'M2 18h20v3H2zm3-11h2v11H5zm12 0h2v11h-2zM2 15c4-1 6-4 6-7 2 4 6 4 8 0 0 3 2 6 6 7v2H2z'],
  shop: ['상점', '#a93a73', 'M4 4h16l2 6a3 3 0 0 1-2 3v8h-6v-5h-4v5H4v-8a3 3 0 0 1-2-3zm2 3-1 3h14l-1-3z'],
  cloud: ['구름', '#416c9b', 'M6 18a4 4 0 1 1 .4-8 5.8 5.8 0 0 1 10.7.3A4 4 0 1 1 18 18z'],
  sail: ['돛단배', '#236d87', 'M11 2v12H3zm2 4 7 8h-7zM2 16h20l-4 5H6z'],
  flag: ['깃발', '#d9542c', 'M4.5 2h2.200v20H4.500zM8 4h12l-3 4.500 3 4.500H8z'],
}

const tierMarks: Record<string, string> = {
  브론즈: 'm12 6 5 6-5 6-5-6z',
  실버: 'm6 9 6 4 6-4|m6 13 6 4 6-4',
  골드: 'm12 5 2 5 5 .4-4 3.3 1.3 5-4.3-2.8-4.3 2.8 1.3-5-4-3.3 5-.4z',
  플래티넘: 'm12 5 5.5 3.2v7.6L12 19l-5.5-3.2V8.2z|M9.5 12h5m-2.5-2.5v5',
  다이아몬드: 'm5 10 3-4h8l3 4-7 8z|M5 10h14m-9 0 2 8 2-8',
  영웅: 'm12 6 1.5 3.5 3.8.3-2.9 2.5.9 3.7-3.3-2-3.3 2 .9-3.7-2.9-2.5 3.8-.3z|M5 6h14v6c0 4-3 6-7 6s-7-2-7-6z|M5 8H2.5v2.5a3 3 0 0 0 3 3m13.5-5.5h2.5v2.5a3 3 0 0 1-3 3M12 18v3m-4 0h8',
}

// 티어는 방패에 날개와 보석을 더해 구분해요.
// 왼쪽 반만 그리고 거울처럼 뒤집어 좌우를 맞춰요.
const mirrored = (paths: string) => `${paths}<g transform="matrix(-1 0 0 1 120 0)">${paths}</g>`
const feather = (d: string, className = 'ff-tier-wing') => `<path class="${className}" d="${d}"/>`
const wingTop = feather('M40 34 4 6l7 24 27 18z')
const wingHigh = feather('M40 40 2 28l13 18 23 10z')
const wingMid = feather('M40 50 7 51l15 13 20 3z', 'ff-tier-wing ff-tier-wing--hi')
const blade = feather('M36 30 20 22l6 22 10 6z')
const bladeLow = feather('M36 48 22 54l8 12 12 0z', 'ff-tier-wing ff-tier-wing--hi')
const gem = (x: number, y: number, r: number) => `<path class="ff-tier-gem" d="M${x} ${y - r}l${r * .8} ${r}-${r * .8} ${r}-${r * .8}-${r}z"/>`
// 영웅 빛: 방패 뒤에서 사방으로 퍼지는 빛줄기. 끝으로 갈수록 가늘어지고 옅어져요.
// 위아래는 창 안에 들어오도록 짧게, 양옆은 길게 그려요.
const rayLength = (angle: number) => 1 / Math.hypot(Math.cos(angle) / 92, Math.sin(angle) / 64)
const heroRays = Array.from({ length: 14 }, (_, index) => {
  const angle = index * Math.PI * 2 / 14 + Math.PI / 14
  const length = rayLength(angle) * (index % 2 ? .8 : 1)
  const spread = index % 2 ? .1 : .13
  const point = (a: number, r: number) => `${(60 + Math.cos(a) * r).toFixed(1)} ${(52 + Math.sin(a) * r).toFixed(1)}`
  return `M${point(angle - spread, 26)}L${point(angle, length)}L${point(angle + spread, 26)}z`
}).join('')
const heroGlow = `<defs>
    <radialGradient id="ff-hero-glow"><stop class="ff-glow-a" offset="0"/><stop class="ff-glow-b" offset="1"/></radialGradient>
    <radialGradient id="ff-hero-rays" gradientUnits="userSpaceOnUse" cx="60" cy="52" r="92"><stop class="ff-ray-a" offset=".3"/><stop class="ff-ray-b" offset=".78"/><stop class="ff-ray-c" offset="1"/></radialGradient>
    <filter id="ff-hero-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>
  </defs>
  <ellipse cx="60" cy="52" rx="58" ry="50" fill="url(#ff-hero-glow)"/>
  <path d="${heroRays}" fill="url(#ff-hero-rays)" filter="url(#ff-hero-soft)"/>`

const tierOrnaments = [
  { size: .7, back: '', front: '' },
  { size: .76, back: mirrored(blade), front: '' },
  { size: .82, back: mirrored(blade + bladeLow), front: `<path class="ff-tier-crest" d="M45 25 43 9l10 8 7-13 7 13 10-8-2 16z"/>` },
  { size: .88, back: mirrored(wingHigh + wingMid), front: `<path class="ff-tier-crest" d="M45 25 41 8l11 7 8-14 8 14 11-7-4 17z"/>${gem(60, 17, 6)}` },
  { size: .94, back: mirrored(wingTop + wingHigh + wingMid), front: `<path class="ff-tier-crest" d="M42 27 38 9l13 8 9-16 9 16 13-8-4 18z"/>${gem(60, 17, 9)}<path class="ff-tier-crest" d="M60 100 49 79h22z"/>` },
  { size: 1, back: mirrored(wingTop + wingHigh + wingMid + feather('M40 54 16 68l14 9 11-9z')), front: `<path class="ff-tier-crest" d="M40 27 36 9l14 8 10-15 10 15 14-8-4 18z"/>${gem(60, 17, 8)}<path class="ff-tier-crest" d="M60 100 47 80h26z"/>${gem(60, 88, 5)}` },
]
const tierRank = ['브론즈', '실버', '골드', '플래티넘', '다이아몬드', '영웅']

/** compact: 작은 아이콘 자리. 크기 차이 없이 방패를 크게 두고 장식만 달라요. */
function tierEmblem(tier: string, compact = false) {
  const rank = Math.max(0, tierRank.indexOf(tier))
  const mark = tierMarks[tierRank[rank]]
  const { size, back, front } = tierOrnaments[rank]
  const scale = compact ? 1 : size
  return `<svg class="ff-tier-emblem" viewBox="${compact ? '6 0 108 104' : '0 0 120 104'}" aria-hidden="true">
    <g transform="translate(${60 * (1 - scale)} ${52 * (1 - scale)}) scale(${scale})">
      ${tier === '영웅' && !compact ? heroGlow : ''}
      ${back}
      <path class="ff-tier-ribbon" d="m48 70-6 24 18-8 18 8-6-24z"/>
      <path class="ff-tier-frame" d="m60 16 29 10v23c0 16-12 26-29 35-17-9-29-19-29-35V26z"/>
      <path class="ff-tier-face" d="m60 22 23 8v19c0 12-9 20-23 28-14-8-23-16-23-28V30z"/>
      <path class="ff-tier-shine" d="m40 31 20-6 17 6c-12 0-23 8-37 23z"/>
      <g class="ff-tier-mark" transform="translate(41 29) scale(1.58)">${mark.split('|').map(path => `<path d="${path}"/>`).join('')}</g>
      ${front}
    </g>
  </svg>`
}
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

export { BADGES, I, ic, tierEmblem, won, swon, r1, sg, cl, esc, r100 }
