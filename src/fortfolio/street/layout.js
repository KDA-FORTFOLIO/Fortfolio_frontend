// 키움 거리의 배치 규칙. 캔버스·DOM 없이 계산만 해요.
// 승인 시안(kiwoom-street-original-tuned/village.js)의 좌표·필지·카메라 값을 그대로 옮겼어요.

// 장면은 390 × 456. 땅은 월드 좌표 (u, v)로 그린다. u는 화면 오른쪽 아래, v는 왼쪽 아래 방향이다.
const W = 390;
const H = 456;
const OX = 195;
const OY = 258;
const FOOT = 76;            // 건물 바닥 마름모 너비. 단계가 올라도 같고 높이와 외형만 바뀐다
const ATLAS = {cellW: 342, cellH: 636, anchorX: 171, anchorY: 518, foot: 246};
const LEVEL_KRW = [500_000, 2_000_000];                    // 평가금액 단계 1·2·3의 경계
const DAMAGE_LOSS = [[25, 'severe'], [15, 'moderate'], [5, 'minor']]; // 종목 손실률(%) 경계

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
  industrial: {atlas: 2, sector: '산업재', color: '#667e9a', pattern: 'tile'},
  mobility: {atlas: 3, sector: '모빌리티', color: '#2fa7e6', pattern: 'bay'},
  it: {atlas: 4, sector: '정보기술', color: '#6555b5', pattern: 'slab'},
  finance: {atlas: 5, sector: '금융 및 부동산', color: '#3d5285', tint: .22, pattern: 'slab'},
  consumer: {atlas: 6, sector: '소비재', color: '#ef5b9c', pattern: 'tile'},
  health: {atlas: 7, sector: '헬스케어', color: '#19b39b', pattern: 'path'},
  media: {atlas: 8, sector: '미디어·콘텐츠', color: '#c94fd0', pattern: 'tile'},
  etf: {atlas: 9, sector: 'ETF', color: '#d3147a', pattern: 'slab'},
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

const levelFor = value => LEVEL_KRW.filter(min => value >= min).length + 1;
// loss: 종목 손실률(%). 오르거나 값이 없으면 정상이에요.
const damageState = loss => DAMAGE_LOSS.find(([min]) => loss >= min)?.[1] ?? 'normal';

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

// 같은 업종 가까이의 빈자리. 한 블록은 한 업종만 받아요. 자리가 없으면 null.
function placement(sector, placed) {
  const peers = placed.filter(s => s.sector === sector);
  const sources = peers.length ? peers : placed;
  const cost = distances(sources.length ? sources.map(s => s.block) : ['start']);
  const free = [...blockIds].sort((a, b) => cost.get(a) - cost.get(b));
  for (const block of free) {
    const taken = placed.filter(s => s.block === block);
    if (taken.some(s => s.sector !== sector)) continue;
    const slot = BLOCKS_BY_ID[block].anchors.findIndex((_, i) => taken.every(s => s.slot !== i));
    if (slot !== -1) return {block, slot};
  }
  return null;
}

/**
 * 보유 종목에 필지를 배정해요. 저장된 앵커는 그대로 지키고, 새 종목만 빈자리에 넣어요.
 * 자리를 못 받은 종목은 unplaced에 담아요. 버리지 않으니 부르는 쪽이 대신 그릴 방법을 정해야 해요.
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
    const [u, v] = BLOCKS_BY_ID[block].anchors[slot];
    const value = Number.isFinite(holding.value) ? holding.value : 0;
    placed.push({...holding, value, level: levelFor(value), block, slot, u, v});
  };
  for (const holding of holdings) {
    if (!Object.hasOwn(ZONES, holding.sector)) { unplaced.push(holding); continue; }
    const [, block, slot] = anchors.get(holding.id) ?? [];
    const valid = Object.hasOwn(BLOCKS_BY_ID, block) && Boolean(BLOCKS_BY_ID[block].anchors[slot])
      && placed.every(s => s.block !== block || (s.sector === holding.sector && s.slot !== slot));
    if (valid) put(holding, block, slot);
    else waiting.push(holding);
  }
  for (const holding of waiting) {
    const spot = placement(holding.sector, placed);
    if (spot) put(holding, spot.block, spot.slot);
    else unplaced.push(holding);
  }
  return {placed, unplaced, anchors: placed.map(({id, block, slot}) => [id, block, slot])};
}

function plotRect(block, slot) {
  const {rect: [a, b, c, d], anchors} = BLOCKS_BY_ID[block];
  if (anchors.length === 1) return [a, b, c, d];
  const split = (anchors[0][1] + anchors[1][1]) / 2;
  return slot === 0 ? [a, split, c, d] : [a, b, c, split];
}

function layoutLots(placed) {
  return new Map([...new Set(placed.map(s => s.block))].map(block => {
    const stocks = placed.filter(s => s.block === block);
    const key = stocks[0].sector;
    const site = BLOCKS_BY_ID[block];
    const rect = stocks.length === 1 ? plotRect(block, stocks[0].slot) : site.rect;
    return [block, {...ZONES[key], key, site, rect, points: rectPoints(rect), road: rect[1] >= 73 ? 'v0' : 'v1'}];
  }));
}

function buildingAnchor({u, v, block}) {
  const [du, dv] = BLOCKS_BY_ID[block].setback ?? [0, 0];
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

function frameCamera(placed) {
  if (!placed.length) return {zoom: 1, x: 0, y: 0};
  // 레벨을 바꿔도 카메라가 움직이지 않도록 각 건물의 세 실루엣을 모두 포함한다.
  const sprites = placed.flatMap(stock => [1, 2, 3].map(level => spriteRect(stock, level, [stock.u, stock.v])));
  const moved = placed.flatMap(stock => [1, 2, 3].map(level => spriteRect(stock, level)));
  const context = placed.flatMap(({u, v}) => [P(u + 28, v), P(u, v + 30)]);
  const left = Math.min(...sprites.map(r => r.x), ...context.map(([x]) => x));
  const right = Math.max(...sprites.map(r => r.x + r.w), ...context.map(([x]) => x));
  const top = Math.min(...sprites.map(r => r.y));
  const bottom = Math.max(...sprites.map(r => r.y + r.h), ...context.map(([, y]) => y));
  const limit = Math.max(1.1, 1.38 - Math.max(0, placed.length - 2) * .07);
  const movedLeft = Math.min(...moved.map(r => r.x));
  const movedRight = Math.max(...moved.map(r => r.x + r.w));
  const zoom = Math.min(limit, (W - 38) / (right - left), (H - 140) / (bottom - top), (W - 20) / (movedRight - movedLeft));
  // 도로에서 물린 자리도 화면 안에 가두되, 평소 확대 중심은 배정된 자리를 따른다.
  const x = Math.max(10 - movedLeft * zoom, Math.min(W - 10 - movedRight * zoom, W / 2 - (left + right) * zoom / 2));
  const y = H / 2 - (top + bottom) * zoom / 2 - 9;
  return {zoom, x, y};
}

function cashInFrame(camera) {
  const [x, y] = screen(camera, ...P(PLAZA.u, PLAZA.v, 2));
  const r = (PLAZA.r + 3) * camera.zoom;
  return x >= r * 1.45 && x <= W - r * 1.45 && y >= r * .75 && y <= H - r * .75 - 19;
}

export {
  ATLAS, BLOCKS_BY_ID, FOOT, H, OX, OY, P, PLAZA, W, ZONES,
  buildingAnchor, cashInFrame, damageState, frameCamera, layoutLots, levelFor, planStreet, plotRect, rectPoints, screen, spriteRect, world,
};
