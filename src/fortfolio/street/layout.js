// 키움 거리의 배치 규칙. 캔버스·DOM 없이 계산만 해요.
// 승인 시안의 기본 필지와 그 위아래에 이어지는 확장 행을 사용해요.

// 장면은 390 × 456. 땅은 월드 좌표 (u, v)로 그린다. u는 화면 오른쪽 아래, v는 왼쪽 아래 방향이다.
const W = 390;
const H = 456;
const OX = 195;
const OY = 258;
const FOOT = 76;            // 건물 바닥 마름모 너비. 단계가 올라도 같고 높이와 외형만 바뀐다
const ATLAS = {cellW: 342, cellH: 636, anchorX: 171, anchorY: 518, foot: 246};
const LEVEL_KRW = [500_000, 3_000_000];                    // 평가금액 단계 1·2·3의 경계
const MIN_DAMAGE_LOSS = 5;
const DAMAGE_LOSS = [[25, 'severe'], [15, 'moderate'], [MIN_DAMAGE_LOSS, 'minor']]; // 종목별 누적 하락률(%)
// 전투 피해(2026-12-10): 카드마다 시장 평균(그 카드 시기 국내 전 종목의 평균 변화)보다 더 떨어진 만큼만 '약점'(%p)으로 쌓아요.
// 평균만큼은 모든 마을이 함께 맞는 피해라 건물 단계를 올리지 않아요. 약점 2·6·12%p에서 1·2·3단계예요.
// 그림 단계는 여러 곳(배치, 파손 그림, 장면)에서 하락률로 정하므로, 약점을 같은 단계가 나오는 하락률로 바꿔 넘겨요.
const WEAK_LOSS = [[0, 0], [2, MIN_DAMAGE_LOSS], [6, 15], [12, 25]];   // [약점 %p, 같은 단계의 하락률 %]

// 아틀라스 칸별 1~3단계의 [왼쪽, 위, 오른쪽, 아래] 그림 범위
const BOUNDS = {
  0: [[45,428,297,582],[45,217,297,582],[45,133,297,582]],
  1: [[45,435,297,582],[45,272,297,582],[45,187,297,582]],
  2: [[62,407,249,568],[50,406,292,579],[45,224,302,582]],
  3: [[86,407,259,561],[64,361,283,571],[45,157,297,582]],
  4: [[85,405,254,560],[66,235,276,570],[47,90,293,579]],
  5: [[76,422,268,565],[50,348,294,577],[38,313,304,583]],
  6: [[84,438,249,578],[59,320,275,584],[47,222,292,592]],
  7: [[85,392,255,560],[58,237,272,573],[49,146,291,586]],
  8: [[82,419,253,561],[53,209,280,582],[46,101,289,593]],
  9: [[57,429,270,552],[74,366,269,569],[52,246,288,577]],
};

// 업종 키는 앱(data.js)의 키예요. atlas는 승인 아틀라스의 열 번호예요.
const ZONES = {
  energy: {atlas: 0, sector: '에너지화학', color: '#dc843f', pattern: 'path'},
  materials: {atlas: 1, sector: '소재', color: '#8bc34a', pattern: 'path'},
  industrial: {atlas: 2, sector: '산업재', color: '#d9a300', tint: .24, pattern: 'tile'},
  mobility: {atlas: 3, sector: '모빌리티', color: '#2fa7e6', pattern: 'bay'},
  it: {atlas: 4, sector: '정보기술', color: '#6555b5', pattern: 'slab'},
  finance: {atlas: 5, sector: '금융 및 부동산', color: '#3d5285', tint: .22, pattern: 'slab'},
  consumer: {atlas: 6, sector: '소비재', color: '#ef5b9c', pattern: 'tile'},
  health: {atlas: 7, sector: '헬스케어', color: '#19b39b', pattern: 'path'},
  media: {atlas: 8, sector: '미디어·콘텐츠', color: '#c94fd0', pattern: 'tile'},
};

// 필지 배정과 저장은 슬롯 앵커를 쓴다. 동쪽 지선 양옆 건물만 필지 안쪽으로 물린다.
const BLOCKS_BY_ID = {
  start: {rect: [36.5, -93, 82, 17], anchors: [[66, -11], [66, -68]], setback: [-9, 0]},
  east: {rect: [108, -94, 157, 17], anchors: [[120, -11], [120, -68]], setback: [11, -4]},
  backMid: {rect: [38, -178, 85, -123], anchors: [[66, -144]]},
  backEast: {rect: [103, -178, 150, -123], anchors: [[120, -144]]},
  outerEast: {rect: [162, -100, 218, 17], anchors: [[190, -11], [190, -68]]},
  westMid: {rect: [-67.8, -40, -22, 17], anchors: [[-50, -11]]},
  west: {rect: [-142, -40, -89.5, 17], anchors: [[-114, -11]]},
  frontMid: {rect: [19.5, 73, 71, 132], anchors: [[40, 108]]},
  frontWest: {rect: [-60, 73, -8.8, 132], anchors: [[-32, 108]]},
};
const links = [
  ['start', 'east'], ['start', 'backMid'], ['start', 'westMid'], ['start', 'frontMid'],
  ['east', 'backEast'], ['east', 'outerEast'], ['east', 'frontMid'], ['backMid', 'backEast'],
  ['westMid', 'west'], ['westMid', 'frontWest'], ['frontMid', 'frontWest'],
];
const blockIds = Object.keys(BLOCKS_BY_ID);

const PLAZA = {rect: [97, 73, 172, 168], u: 133, v: 114, r: 36, ring: 28.5};

const P = (u, v, h = 0) => [OX + u - v, OY + (u + v) / 2 - h];
const world = (x, y) => { const X = x - OX, Y = y - OY; return [X / 2 + Y, Y - X / 2]; };
const rectPoints = ([u0, v0, u1, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const screen = (camera, x, y) => [x * camera.zoom + camera.x, y * camera.zoom + camera.y];

const ROW_COLUMNS = [0, -102, 102];
function extensionRow(row) {
  const north = row % 2 === 0;
  return {north, y: OY + (north ? -1 : 1) * ((north ? 225 : 239) + Math.floor(row / 2) * 164)};
}
const extensionKey = (row, column) => `row-${row}-${column}`;

function streetBlock(block) {
  if (Object.hasOwn(BLOCKS_BY_ID, block)) return BLOCKS_BY_ID[block];
  const match = /^row-(0|[1-9]\d*)-([0-2])$/.exec(block);
  if (!match || !Number.isSafeInteger(Number(match[1]))) return;
  const row = Number(match[1]);
  const [u, v] = world(OX + ROW_COLUMNS[Number(match[2])], extensionRow(row).y);
  return {row, anchors: [[u, v]], rect: [u - 24, v - 24, u + 24, v + 24]};
}

function extensionLots(placed) {
  const rows = new Set(placed.map(stock => streetBlock(stock.block).row));
  rows.delete(undefined);
  return [...rows].map(row => ({
    ...extensionRow(row),
    blocks: ROW_COLUMNS.map((_, column) => extensionKey(row, column)),
  }));
}

const levelFor = value => LEVEL_KRW.filter(min => value >= min).length + 1;
// loss: 종목 손실률(%). 오르거나 값이 없으면 정상이에요.
const damageState = loss => DAMAGE_LOSS.find(([min]) => loss >= min)?.[1] ?? 'normal';
// 약점(%p) → 그림 단계를 정하는 하락률(%). 구간 사이는 곧게 잇고, 12%p를 넘으면 1:1로 늘어요.
const weakLoss = weak => {
  if (!(weak > 0)) return 0;
  const at = WEAK_LOSS.findIndex(([w]) => weak < w);
  if (at < 0) return WEAK_LOSS.at(-1)[1] + weak - WEAK_LOSS.at(-1)[0];
  const [[w0, l0], [w1, l1]] = [WEAK_LOSS[at - 1], WEAK_LOSS[at]];
  return l0 + (weak - w0) / (w1 - w0) * (l1 - l0);
};
// 건물 그림의 하락률: 약점(weak)이 있으면 약점으로, 없으면(체험·모험 학습·내 마을) 가격 변화율로 정해요.
const lossOf = ({change, weak}) => weak != null ? weakLoss(weak) : change == null ? undefined : -change;

function distances(sources) {
  const cost = new Map(sources.map(id => [id, 0]));
  const pending = new Set(blockIds);
  while (pending.size) {
    const current = [...pending].sort((a, b) => (cost.get(a) ?? Infinity) - (cost.get(b) ?? Infinity))[0];
    pending.delete(current);
    const [u, v] = BLOCKS_BY_ID[current].anchors[0];
    for (const [a, b] of links) {
      const next = a === current ? b : b === current ? a : null;
      if (!pending.has(next)) continue;
      const [x, y] = BLOCKS_BY_ID[next].anchors[0];
      const path = (cost.get(current) ?? Infinity) + Math.abs(x - u) + Math.abs(y - v);
      if (path < (cost.get(next) ?? Infinity)) cost.set(next, path);
    }
  }
  return cost;
}

// 기본 필지의 빈자리부터 같은 업종 가까이에 채워요. 한 기본 블록은 한 업종을 받아요.
function placement(sector, placed) {
  const peers = placed.filter(s => s.sector === sector);
  const sources = peers.length ? peers : placed;
  const local = sources.filter(s => Object.hasOwn(BLOCKS_BY_ID, s.block));
  const cost = distances(local.length ? local.map(s => s.block) : ['start']);
  const free = [...blockIds].sort((a, b) => cost.get(a) - cost.get(b));
  for (const block of free) {
    const taken = placed.filter(s => s.block === block);
    if (taken.some(s => s.sector !== sector)) continue;
    const slot = BLOCKS_BY_ID[block].anchors.findIndex((_, i) => taken.every(s => s.slot !== i));
    if (slot !== -1) return {block, slot};
  }
  const rows = extensionLots(placed);
  const taken = new Set(placed.map(s => s.block));
  const available = rows.flatMap(row => row.blocks.filter(block => !taken.has(block)));
  if (available.length) {
    const distance = block => {
      const [[u, v]] = streetBlock(block).anchors;
      return peers.length ? Math.min(...peers.map(s => (s.u - u) ** 2 + (s.v - v) ** 2)) : 0;
    };
    return {block: available.sort((a, b) => distance(a) - distance(b))[0], slot: 0};
  }
  const occupiedRows = new Set(placed.map(s => streetBlock(s.block).row));
  let row = 0;
  while (occupiedRows.has(row)) row++;
  return {block: extensionKey(row, 0), slot: 0};
}

/**
 * 보유 종목에 필지를 배정해요. 저장된 앵커는 그대로 지키고, 새 종목만 빈자리에 넣어요.
 * 아틀라스에 없는 업종은 unplaced로 돌려줘요.
 *
 * holdings: [{id, name, sector, value, loss?}]  value는 원, loss는 손실률(%)
 * saved:    [[id, block, slot]]
 */
function planStreet(holdings, saved = []) {
  const anchors = new Map(Array.isArray(saved) ? saved.map(entry => [entry?.[0], entry]) : []);
  const placed = [];
  const waiting = [];
  const unplaced = [];
  const put = (holding, block, slot) => {
    const [u, v] = streetBlock(block).anchors[slot];
    const value = Number.isFinite(holding.value) ? holding.value : 0;
    placed.push({...holding, value, level: levelFor(value), block, slot, u, v});
  };
  for (const holding of holdings) {
    if (!Object.hasOwn(ZONES, holding.sector)) { unplaced.push(holding); continue; }
    const [, block, slot] = anchors.get(holding.id) ?? [];
    const valid = Number.isInteger(slot) && Boolean(streetBlock(block)?.anchors[slot])
      && placed.every(s => s.block !== block || (s.sector === holding.sector && s.slot !== slot));
    if (valid) put(holding, block, slot);
    else waiting.push(holding);
  }
  for (const holding of waiting) {
    const {block, slot} = placement(holding.sector, placed);
    put(holding, block, slot);
  }
  const stable = placed.map(({id, block, slot}) => [id, block, slot]).sort(([a], [b]) => String(a).localeCompare(String(b)));
  return {placed, unplaced, anchors: stable};
}

function plotRect(block, slot) {
  const {rect: [a, b, c, d], anchors} = streetBlock(block);
  if (anchors.length === 1) return [a, b, c, d];
  const split = (anchors[0][1] + anchors[1][1]) / 2;
  return slot === 0 ? [a, split, c, d] : [a, b, c, split];
}

function layoutLots(placed) {
  return new Map([...new Set(placed.map(s => s.block))].map(block => {
    const stocks = placed.filter(s => s.block === block);
    const key = stocks[0].sector;
    const site = streetBlock(block);
    const rect = stocks.length === 1 ? plotRect(block, stocks[0].slot) : site.rect;
    return [block, {...ZONES[key], key, site, rect, points: rectPoints(rect), road: rect[1] >= 73 ? 'v0' : 'v1'}];
  }));
}

function buildingAnchor({u, v, block}) {
  const [du, dv] = streetBlock(block).setback ?? [0, 0];
  return [u + du, v + dv];
}

function spriteRect(stock, level = stock.level, anchor = buildingAnchor(stock)) {
  const column = ZONES[stock.sector].atlas;
  const [l, t, r, b] = BOUNDS[column][level - 1];
  const k = FOOT / ATLAS.foot;
  const [x, y] = P(...anchor, 2);
  return {
    sx: column * ATLAS.cellW + l, sy: (level - 1) * ATLAS.cellH + t, sw: r - l, sh: b - t,
    x: x + (l - ATLAS.anchorX) * k, y: y + (t - ATLAS.anchorY) * k, w: (r - l) * k, h: (b - t) * k,
  };
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function streetBounds(placed) {
  // Keep the framing steady across price and damage changes.
  if (!placed.length) return [18, 40, W - 18, H - 30];
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const stock of placed) {
    for (const level of [1, 2, 3]) {
      const {x, y, w, h} = spriteRect(stock, level);
      bounds[0] = Math.min(x, bounds[0]);
      bounds[1] = Math.min(y, bounds[1]);
      bounds[2] = Math.max(x + w, bounds[2]);
      bounds[3] = Math.max(y + h, bounds[3]);
    }
  }
  return bounds;
}

const FRAME_PAD = 18;
function cameraLimits(bounds, count, height) {
  const [left, top, right, bottom] = bounds;
  const widthFit = (W - 2 * FRAME_PAD) / (right - left);
  const heightFit = Math.max(1, height - 2 * FRAME_PAD) / (bottom - top);
  const preferred = count <= 1 ? 1.17 : count <= 3 ? 1.23 : 1.1;
  const cap = count <= 1 ? 1.38 : 1.68;
  const horizontalMax = Math.min(widthFit, cap);
  // Use the whole-town view at maximum zoom unless the town is much taller than the viewport.
  const max = !count ? Math.min(widthFit, heightFit, preferred)
    : Math.min(horizontalMax, horizontalMax > heightFit * 1.65 ? heightFit * 2 : heightFit);
  const fit = Math.min(preferred, heightFit, max * (count > 3 ? .91 : 1));
  return {fit, max};
}

function frameCamera(bounds, height, zoom, y) {
  const [left, top, right, bottom] = bounds;
  const center = (height - (top + bottom) * zoom) / 2;
  const minY = height - FRAME_PAD - bottom * zoom;
  const maxY = FRAME_PAD - top * zoom;
  return {
    zoom,
    x: (W - (left + right) * zoom) / 2,
    y: minY < maxY - .001 ? clamp(y ?? center, minY, maxY) : center,
  };
}

export {
  ATLAS, BLOCKS_BY_ID, FOOT, H, LEVEL_KRW, MIN_DAMAGE_LOSS, OX, OY, P, PLAZA, W, ZONES,
  buildingAnchor, cameraLimits, damageState, extensionLots, frameCamera, layoutLots, levelFor, lossOf, planStreet, plotRect, rectPoints, screen, spriteRect, streetBlock, streetBounds, weakLoss, world,
};
