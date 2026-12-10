// 승인 키움 거리 village.js에서 장면과 필지 배정만 가져왔다. 화면 상태는 굳건이 소유한다.
const KiwoomStreet = (() => {
'use strict';
const W = 390;
const H = 456;
const OX = 195;
const OY = 258;
const FOOT = 76;            // 건물 바닥 마름모 너비. 단계가 올라도 같고 높이와 외형만 바뀐다
const ATLAS = {cellW: 342, cellH: 636, anchorX: 171, anchorY: 518, foot: 246};
const BOUNDS = {
  0: [[45,428,297,582],[45,217,297,582],[45,133,297,582]],
  1: [[45,435,297,582],[45,272,297,583],[45,187,297,582]],
  2: [[62,407,249,568],[50,406,292,579],[45,224,302,582]],
  3: [[86,407,259,561],[64,361,283,571],[45,157,297,582]],
  4: [[85,405,254,560],[66,235,276,570],[47,90,293,579]],
  5: [[76,422,268,565],[50,348,294,577],[38,313,304,583]],
  6: [[84,438,249,578],[59,320,275,584],[47,222,292,592]],
  7: [[85,392,255,560],[58,237,272,573],[49,146,291,586]],
  8: [[82,419,253,561],[53,209,280,582],[46,101,289,593]],
  9: [[57,429,270,552],[74,366,269,569],[52,246,288,577]],
};
// 지붕·간판·떨어진 소품을 뺀 본체의 좌우와 바닥 끝. 스프라이트 칸 안의 픽셀 좌표예요.
const GROUND_PLATES = [
  [[46,295,580],[46,295,580],[46,295,580]],
  [[79,240,547],[68,272,547],[46,295,580]],
  [[87,247,566],[60,290,553],[45,300,580]],
  [[86,257,560],[64,281,569],[46,295,581]],
  [[86,253,559],[67,274,568],[48,291,578]],
  [[77,267,564],[51,293,575],[39,302,581]],
  [[84,247,576],[59,274,582],[47,291,590]],
  [[85,254,559],[59,270,572],[49,290,584]],
  [[83,251,560],[54,278,581],[47,287,592]],
  [[58,269,550],[74,267,568],[53,287,576]],
];

// 업종 색은 앱의 sector-* 토큰을 쓴다.
const ZONES = {
  materials: {color: '#8bc34a', pattern: 'tile'},
  finance: {sector: '금융 및 부동산', color: '#3d5285', tint: .22, pattern: 'slab'},
  mobility: {sector: '모빌리티', color: '#2fa7e6', pattern: 'bay'},
  tech: {sector: '정보기술', color: '#6555b5', pattern: 'slab'},
  media: {sector: '미디어·콘텐츠', color: '#c94fd0', pattern: 'tile'},
  health: {sector: '헬스케어', color: '#19b39b', pattern: 'path'},
  consumer: {sector: '소비재', color: '#ef5b9c', pattern: 'tile'},
  energy: {sector: '에너지화학', color: '#dc843f', pattern: 'path'},
  industry: {sector: '산업재', color: '#d9a300', tint: .24, pattern: 'tile'},
  etf: {sector: 'ETF', color: '#d3147a', pattern: 'slab'},
};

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
// 내 마을은 분수가 있는 원형 광장이 한가운데(0, 0)예요. 길은 광장·큰길·보유 업종 구역 둘레에만 놓고 나머지는 들판이에요.
const HUB = {u: 0, v: 0, half: 54, loop: 52, island: 45.5, ring: 39.5};
const FORK = 80;            // 큰길이 광장 쪽으로 휘기 시작하는 거리
const ROAD = 6.5;           // 큰길 반폭
const LANE = 6;             // 구역 둘레 돌길 반폭
const BEND = 24;            // 길이 꺾이는 모서리를 둥글리는 길이
const ROUND = 12;           // 회전교차로 반지름
const FILLET = 15;          // 갈림길 안쪽 모서리의 둥근 정도
const PAD_ROUND = 13;       // 구역 바닥 모서리
const VERGE = 12;           // 도로 중심선에서 구역 바닥까지
const SLOT = 42;            // 건물 한 채의 자리
const LONG = VERGE * 2 + SLOT * 2;   // 구역의 긴 변(도로 중심선 기준). 한 줄에 두 채가 서요.
// 업종이 앉는 자리. axis는 긴 변의 축(0: u, 1: v), from은 긴 변의 시작, dir은 건물이 늘 때 넓어지는 방향이에요.
// near는 광장 쪽 도로이고, behind는 그 자리 구역 뒤에 이어 붙는다는 뜻이에요. 앞에 적은 자리부터 채워요.
// 세로로 긴 휴대폰에 한눈에 들어오도록 위아래로 쌓지 않고 양옆으로 어긋나게 붙여요.
const SEATS = [
  {axis: 0, from: -162, dir: -1, near: -54},      // 광장 위
  {axis: 1, from: -54, dir: 1, near: 54},         // 오른쪽 아래
  {axis: 1, from: -54, dir: -1, near: -54},       // 왼쪽 위
  {axis: 0, from: -54, dir: 1, near: 54},         // 왼쪽 아래
  {axis: 0, from: -54, dir: -1, near: -54},       // 오른쪽 위
  {axis: 0, from: 54, dir: 1, near: 54},          // 광장 아래
  {axis: 0, from: -162, dir: -1, behind: 0},      // 광장 위 구역의 오른쪽 위
  {axis: 0, from: 54, dir: 1, behind: 5},         // 광장 아래 구역의 왼쪽 아래
  {axis: 1, from: -162, dir: -1, near: -162},     // 광장 위 구역의 왼쪽 위
  {axis: 1, from: 54, dir: 1, near: 162},         // 광장 아래 구역의 오른쪽 아래
];
const RAY = 162;            // 큰길에서 갈라져 화면 위·아래로 뚫리는 길
// 뚫린 길은 구역을 지나면 S자로 굽어 나가요. [조절점, 끝]을 시작점에서 잰 [바깥쪽, 진행 방향] 거리로 적어요.
const TAIL = [[[0, 34], [20, 62]], [[40, 90], [24, 128]], [[8, 166], [-8, 192]], [[-24, 218], [-8, 252]], [[8, 286], [24, 312]], [[40, 338], [40, 380]], [[40, 422], [22, 452]]];

function seatRects(counts) {
  const spans = [];
  return SEATS.map(({axis, from, dir, near, behind}, i) => {
    const start = near ?? spans[behind].far;
    const depth = counts[i] ? VERGE * 2 + SLOT * Math.ceil(counts[i] / 2) : 0;
    const far = start + dir * depth;
    spans.push({near: start, far});
    if (!depth) return null;
    const long = [from, from + LONG];
    const deep = [Math.min(start, far), Math.max(start, far)];
    const [us, vs] = axis ? [deep, long] : [long, deep];
    return {rect: [us[0], vs[0], us[1], vs[1]], near: start, axis, dir};
  });
}

// 같은 직선 위의 길은 하나로 이어요. 겹쳐 그리면 중앙선 점선이 뭉쳐요.
function mergeStraight(segments) {
  const lines = new Map();
  for (const [a, b] of segments) {
    const axis = a[1] === b[1] ? 0 : 1;
    const at = a[1 - axis];
    const key = `${axis}:${at}`;
    if (!lines.has(key)) lines.set(key, {axis, at, spans: []});
    lines.get(key).spans.push([Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis])]);
  }
  return [...lines.values()].flatMap(({axis, at, spans}) => {
    const merged = [];
    for (const [start, end] of spans.sort(([a], [b]) => a - b)) {
      const last = merged.at(-1);
      if (last && start <= last[1]) last[1] = Math.max(last[1], end);
      else merged.push([start, end]);
    }
    return merged.map(([start, end]) => ({axis, at, start, end}));
  });
}

// 곧은 길이 만나는 자리마다 어느 방향으로 길이 나 있는지 모아요. 방향은 [u, v] 단위 벡터예요.
function junctions(straight, extra) {
  const nodes = new Map();
  const add = ([u, v], dir, main) => {
    const key = `${u},${v}`;
    if (!nodes.has(key)) nodes.set(key, {u, v, arms: new Map()});
    const arms = nodes.get(key).arms;
    arms.set(String(dir), {dir, main: main || !!arms.get(String(dir))?.main});
  };
  const spots = [];
  for (const a of straight) {
    for (const end of [a.start, a.end]) spots.push(a.axis ? [a.at, end] : [end, a.at]);
    for (const b of straight) {
      if (a.axis || !b.axis) continue;
      if (b.at >= a.start && b.at <= a.end && a.at >= b.start && a.at <= b.end) spots.push([b.at, a.at]);
    }
  }
  for (const spot of spots) {
    for (const road of straight) {
      const along = spot[road.axis];
      if (spot[1 - road.axis] !== road.at || along < road.start || along > road.end) continue;
      if (along < road.end) add(spot, road.axis ? [0, 1] : [1, 0], road.main);
      if (along > road.start) add(spot, road.axis ? [0, -1] : [-1, 0], road.main);
    }
  }
  for (const [spot, dir] of extra) add(spot, dir, true);
  return [...nodes.values()].map(node => ({...node, arms: [...node.arms.values()]}));
}

// 큰길 넷은 곧게 가다가 광장 앞에서 둥글게 휘어, 광장의 위·아래·왼쪽·오른쪽에서 회전 차로로 들어와요.
// 구역 둘레는 돌길이고, 모서리는 둥글게 꺾이며 큰 갈림길에는 꽃섬 회전교차로가 놓여요.
function hubStreets(areas) {
  const {half, loop} = HUB;
  const neck = loop / Math.SQRT2;
  const big = [], small = [], curves = [], starts = [];
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      big.push([[x * half, y * FORK], [x * half, y * FAR]], [[x * FORK, y * half], [x * FAR, y * half]]);
      // [시작, 회전 차로에 닿는 끝, 조절점]
      curves.push([[x * half, y * FORK], [x * neck, y * neck], [x * half, y * half], true],
        [[x * FORK, y * half], [x * neck, y * neck], [x * half, y * half], true]);
    }
  }
  const onAvenue = (a, b) => [0, 1].some(axis => a[axis] === b[axis] && Math.abs(a[axis]) === half);
  for (const area of areas.filter(Boolean)) {
    const corners = rectPoints(area.rect);
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 4];
      if (!onAvenue(a, b)) small.push([a, b]);
    });
  }
  // 위·아래로 뚫리는 길. 구역에 닿는 동안은 곧고 그다음부터 굽어요.
  for (const side of [-1, 1]) {
    const x = side * RAY;
    const reach = Math.max(half, ...areas.filter(area => area && (area.rect[0] === x || area.rect[2] === x))
      .map(area => side * (side < 0 ? area.rect[1] : area.rect[3])));
    if (reach > half) big.push([[x, side * half], [x, side * reach]]);
    let from = [x, side * reach];
    for (const [bend, to] of TAIL) {
      const at = ([out, ahead]) => [x + side * out, side * (reach + ahead)];
      curves.push([from, at(to), at(bend), true]);
      from = at(to);
    }
    starts.push([[x, side * reach], [0, side]]);
  }
  const straight = [...mergeStraight(big).map(road => ({...road, main: true})), ...mergeStraight(small).map(road => ({...road, main: false}))];
  const nodes = junctions(straight, starts);
  const corners = nodes.filter(({arms}) => arms.length === 2 && arms[0].dir[0] * arms[1].dir[0] + arms[0].dir[1] * arms[1].dir[1] === 0);
  const point = (road, along) => (road.axis ? [road.at, along] : [along, road.at]);
  const trimmed = straight.map(road => {
    const turns = along => corners.some(node => (road.axis ? node.u === road.at && node.v === along : node.v === road.at && node.u === along));
    return [point(road, road.start + (turns(road.start) ? BEND : 0)), point(road, road.end - (turns(road.end) ? BEND : 0)), null, road.main];
  });
  for (const {u, v, arms} of corners) {
    const [a, b] = arms.map(({dir: [du, dv]}) => [u + du * BEND, v + dv * BEND]);
    curves.push([a, b, [u, v], arms.some(arm => arm.main)]);
  }
  const forks = nodes.filter(({arms}) => arms.length > 2);
  // 네 갈래 길과, 큰길에서 뚫린 길이 갈라지는 어귀에는 회전교차로
  const rounds = forks.filter(({u, v, arms}) => arms.length === 4 || (Math.abs(u) === RAY && Math.abs(v) === half));
  // 돌길을 먼저, 큰길을 나중에 그려요.
  return {roads: [...trimmed, ...curves].sort((a, b) => a[3] - b[3]), forks, rounds};
}

// 광장 네 접속부와 큰길의 횡단보도
const HUB_CROSSINGS = [-1, 1].flatMap(side => [
  ...[true, false].map(alongU => ({alongU, center: side * HUB.loop, half: ROAD, at: 0})),
  ...[-98, 98].flatMap(at => [true, false].map(alongU => ({alongU, center: side * HUB.half, half: ROAD, at}))),
]);

function roadSamples(roads) {
  return roads.flatMap(([a, b, bend]) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5) + 1;
    return Array.from({length: steps + 1}, (_, i) => {
      const t = i / steps;
      return [0, 1].map(k => (bend ? (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * bend[k] + t * t * b[k] : a[k] + (b[k] - a[k]) * t));
    });
  });
}

// 길·광장·구역이 아닌 들판을 꾸며요. 길을 기준으로 질서 있게 놓고, 들판에는 숲과 연못만 드물게 둬요.
//  1) 길마다 40 간격의 자리 세 곳마다 가로등 하나(나머지는 가끔 나무·덤불), 양옆으로 지그재그. 갈림길·회전교차로 근처는 비워요.
//  2) 큰 빈 들판에 나무를 한 그루씩 드문드문, 연못 한 곳.
// 자리마다 같은 난수를 써서 건물이 늘어도 남은 것은 움직이지 않아요. 구역 안에는 놓지 않아요.
const STATION = 40;
function scatter(roads, areas, junctions = []) {
  const random = seeded(7351);
  const near = roadSamples(roads);
  const items = [];
  const free = (u, v, room) => Math.hypot(u, v) >= 84
    && !areas.some(area => area && u > area.rect[0] - 14 && u < area.rect[2] + 14 && v > area.rect[1] - 14 && v < area.rect[3] + 14)
    && !near.some(([a, b]) => Math.abs(a - u) < room && Math.abs(b - v) < room);
  const hubLamps = [[-63, 0], [0, 63], [63, 0], [0, -63]];
  // 가로등은 다른 가로등과만 간격을 재요(나무 때문에 빠지지 않게). 나머지는 모든 물체와 잰다.
  const apart = (u, v, gap, kind) => {
    const pool = kind === 'lamp' ? items.filter(item => item.kind === 'lamp') : items;
    return !pool.some(item => Math.hypot(item.u - u, item.v - v) < gap)
      && !items.some(item => Math.hypot(item.u - u, item.v - v) < 7)
      && !hubLamps.some(([a, b]) => Math.hypot(a - u, b - v) < gap * .8);
  };
  const put = (kind, u, v, gap = 8, room = 9, turn = random()) => {
    if (!free(u, v, room) || !apart(u, v, gap, kind)) return false;
    items.push({kind, u, v, turn});
    return true;
  };

  // 1) 길가
  for (const road of roads) {
    const pts = roadSamples([road]);
    const tree = random() < .75 ? 'tree' : 'pine';
    const offset = (road[3] ? ROAD : LANE) + 9;
    let travelled = 0, next = STATION / 2 + random() * 8, n = -1;
    pts.forEach(([u, v], i) => {
      if (i) travelled += Math.hypot(u - pts[i - 1][0], v - pts[i - 1][1]);
      if (travelled < next) return;
      next += STATION;
      n++;
      const prev = pts[Math.max(0, i - 1)], after = pts[Math.min(pts.length - 1, i + 1)];
      const length = Math.hypot(after[0] - prev[0], after[1] - prev[1]) || 1;
      const [du, dv] = [(after[0] - prev[0]) / length, (after[1] - prev[1]) / length];
      if (junctions.some(j => Math.hypot(j.u - u, j.v - v) < 28)) return;
      const lamp = n % 3 === 0;                       // 가로등은 세 자리에 하나
      const lampSide = Math.floor(n / 3) % 2 ? 1 : -1;
      const side = lamp ? lampSide : n % 3 === 1 ? -lampSide : lampSide;
      const [pu, pv] = [u - dv * offset * side, v + du * offset * side];
      const across = Math.abs(du) > Math.abs(dv) ? .8 : .2;
      if (lamp) {
        put('lamp', pu, pv, 70, 9);
      } else {
        const roll = random();
        if (roll > .5) return;                        // 나무는 가끔씩만
        put(roll < .4 ? tree : 'bush', pu, pv, 14, 9, across);
      }
    });
  }

  // 2) 들판: 길·구역에서 가장 멀리 떨어진 큰 빈터부터 골라요. 연못 한 곳, 나머지는 나무 한 그루씩.
  const clearance = (u, v) => {
    let best = Infinity;
    for (const [a, b] of near) best = Math.min(best, Math.hypot(a - u, b - v));
    for (const area of areas) {
      if (!area) continue;
      const [x0, y0, x1, y1] = area.rect;
      best = Math.min(best, Math.hypot(Math.max(x0 - u, 0, u - x1), Math.max(y0 - v, 0, v - y1)));
    }
    return best;
  };
  const fields = [];
  for (let row = -240; row <= 240; row += 20) {
    for (let col = -240; col <= 240; col += 20) {
      // 화면에 실제로 보이는 범위(광장 둘레)에서만 골라요.
      if (Math.hypot(col, row) < 100 || Math.abs(col - row) > 125 || (col + row) / 2 < -200 || (col + row) / 2 > 190 || !free(col, row, 8)) continue;
      fields.push({u: col, v: row, room: clearance(col, row)});
    }
  }
  fields.sort((x, y) => y.room - x.room || x.u - y.u || x.v - y.v);
  const chosen = [];
  let ponds = 0;
  for (const {u: cu, v: cv, room} of fields) {
    if (chosen.length >= 5 || room < 24) break;
    if (chosen.some(([a, b]) => Math.hypot(a - cu, b - cv) < 90)) continue;
    chosen.push([cu, cv]);
    if (ponds < 1 && room >= 30) {
      ponds++;
      items.push({kind: 'pond', u: cu, v: cv, turn: random()});
    } else {
      put(random() < .3 ? 'pine' : 'tree', cu, cv, 20, 9);   // 뭉치지 않게 한 그루씩
    }
  }
  return items;
}

// 한 업종이 5종목 이상이면(TOWN_MAX 채를 넘으면) 건물들을 하나로 합친 "업종 마을"로 그려요. 종목 수와 상관없이 같은 모양이에요.
// 3×3 칸에 뒤는 높게, 앞은 낮게 세워요.
const TOWN_MAX = 4;
const TOWN_CELLS = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2], [0, 2], [2, 2]];
const slotsOf = members => (members[0]?.piece ? 4 : members.length);
function foldTowns(stocks) {
  const groups = new Map();
  for (const stock of stocks) {
    if (!groups.has(stock.zone)) groups.set(stock.zone, []);
    groups.get(stock.zone).push(stock);
  }
  const out = [];
  for (const [zone, list] of groups) {
    if (list.length <= TOWN_MAX) { out.push(...list); continue; }
    const weight = list.reduce((sum, stock) => sum + stock.weight, 0);
    // 가격 변화율·전투 약점(weak, %p)·그림 단계의 하락률(loss)을 비중으로 평균해요
    const mean = key => {
      const known = list.filter(stock => stock[key] != null);
      return known.length ? known.reduce((sum, stock) => sum + stock.weight * stock[key], 0) / known.reduce((sum, stock) => sum + stock.weight, 0) : undefined;
    };
    const [change, weak, loss] = [mean('change'), mean('weak'), mean('loss')];
    const first = list[0];
    TOWN_CELLS.forEach(([col, row], i) => out.push({
      ...first, id: `town:${zone}#${i}`, town: `town:${zone}`, name: `${first.sectorName ?? zone} 마을`,
      weight, change, weak, loss, count: list.length, merged: true, members: list.map(({id, name, weight, value, change, weak, qty}) => ({id, name, weight, value, change, weak, qty})), piece: {i, col, row},
    }));
  }
  return out;
}

// seats는 자리 순서(가까운 자리부터)대로 적은 업종이에요. 적히지 않은 업종은 남은 자리에 차례로 앉아요.
function planDistricts(stocks, seats = [], fixedSeats = false) {
  const groups = new Map();
  for (const stock of stocks) {
    if (!groups.has(stock.zone)) groups.set(stock.zone, []);
    groups.get(stock.zone).push(stock);
  }
  const order = SEATS.map((_, i) => (groups.has(seats[i]) ? seats[i] : null));
  for (const key of groups.keys()) {
    if (!order.includes(key)) order[order.indexOf(null)] = key;
  }
  // 업종이 꼭 넷이면 위쪽 업종을 오른쪽 위로 내려, 분수 네 면을 빈틈없이 둘러싸요.
  if (!fixedSeats && groups.size === 4 && order.slice(0, 4).every(Boolean)) [order[0], order[4]] = [null, order[0]];
  const areas = seatRects(order.map(key => (key ? slotsOf(groups.get(key)) : 0)));
  const districts = [], gaps = [];
  const sites = new Map();
  order.forEach((key, i) => {
    if (!key) return;
    const members = groups.get(key);
    const {rect: [a, b, c, d], near, axis, dir} = areas[i];
    const rect = [a + VERGE, b + VERGE, c - VERGE, d - VERGE];
    districts.push({key, rect});
    const middle = (axis ? (b + d) : (a + c)) / 2;
    const point = (along, deep) => (axis ? [deep, along] : [along, deep]);
    if (members[0]?.piece) {
      const cell = SLOT * 2 / 3;
      const spread = cell * .74;   // 바닥 그림이 구역 밖으로 나가지 않도록 칸 간격보다 좁게 모아요
      const spots = members.map(stock => {
        const [u, v] = point(middle + (stock.piece.col - 1) * spread, near + dir * (VERGE + SLOT + (stock.piece.row - 1) * spread));
        return {stock, u, v};
      });
      // 화면 뒤쪽(u+v가 작은 쪽)일수록 높은 건물
      const order = [...spots].sort((x, y) => x.u + x.v - (y.u + y.v));
      order.forEach((spot, rank) => {
        const level = rank < order.length / 3 ? 3 : rank < order.length * 2 / 3 ? 2 : 1;
        const {du, dv, radius} = footprint({...spot.stock, level});
        const size = Math.min(1, (spread - 1) / ((radius + 2.8) * 2));
        sites.set(spot.stock.id, {block: `district-${key}`, slot: spot.stock.piece.i, u: spot.u - du * size, v: spot.v - dv * size, district: rect, size, level});
      });
      return;
    }
    members.forEach((stock, slot) => {
      // 같은 업종은 긴 변을 따라 두 채씩 서고, 늘어나면 광장 바깥쪽으로 줄이 생겨요.
      const row = Math.floor(slot / 2);
      const inRow = Math.min(2, members.length - row * 2);
      const along = middle + (inRow === 1 ? 0 : (slot % 2 - .5) * SLOT);
      const deep = near + dir * (VERGE + SLOT * (row + .5));
      const {du, dv, radius} = footprint(stock);
      const size = Math.min(1, (SLOT - 2) / ((radius + 2.8) * 2));
      const [u, v] = point(along, deep);
      sites.set(stock.id ?? stock.name, {block: `district-${key}`, slot, u: u - du * size, v: v - dv * size, district: rect, size});
      // 한 채만 선 줄의 남는 양끝은 작은 정원이에요.
      if (inRow === 1) {
        for (const side of [-1, 1]) {
          const [gu, gv] = point(middle + side * 31, deep);
          gaps.push({kind: side < 0 ? 'tree' : 'flowers', u: gu, v: gv, turn: (slot + (side + 1) / 2) / 7 % 1});
        }
      }
    });
  });
  const streets = hubStreets(areas);
  const clear = item => !streets.rounds.some(node => Math.hypot(node.u - item.u, node.v - item.v) < 30);
  const lamps = [[-63, 0], [0, 63], [63, 0], [0, -63]].map(([u, v]) => ({kind: 'lamp', u, v}));
  return {districts, sites, ...streets, areas, scenery: [...lamps, ...scatter(streets.roads, areas, [...streets.forks, ...streets.rounds]).filter(clear)]};
}

const links = [
  ['start', 'east'], ['start', 'backMid'], ['start', 'westMid'], ['start', 'frontMid'],
  ['east', 'backEast'], ['east', 'outerEast'], ['east', 'frontMid'], ['backMid', 'backEast'],
  ['westMid', 'west'], ['westMid', 'frontWest'], ['frontMid', 'frontWest'],
];
const blockIds = Object.keys(BLOCKS_BY_ID);
const MAIN = {v: 35, half: 11, top: 17, bottom: 73};
const NORTH = {u: 12, half: 10};
const SOUTH = {u: -82, half: 11};
const BACK = {v: -62, half: 9};
const REAR_STREET = {v: -108, half: 9};
const FRONT_STREET = {v: 143, half: 9};
const FAR = 460;
const PLAZA = {rect: [97, 73, 172, 168], u: 133, v: 114, r: 36, ring: 28.5};
const WEST_STREET = {u: -80, half: 7.5, from: BACK.v, to: MAIN.v};
const EAST_STREET = {u: 94, half: 8.5, from: REAR_STREET.v, to: MAIN.v};
const CENTER_STREET = {u: 4, half: 9.5, from: MAIN.v, to: FRONT_STREET.v};
const PLAZA_STREET = {u: 85, half: 7, from: MAIN.v, to: FAR};
const SECTOR_STREETS = [WEST_STREET, EAST_STREET, CENTER_STREET, PLAZA_STREET];
const ARTERIAL_BEDS = [
  [-FAR, MAIN.v - MAIN.half, FAR, MAIN.v + MAIN.half],
  [NORTH.u - NORTH.half, -FAR, NORTH.u + NORTH.half, MAIN.v],
  [SOUTH.u - SOUTH.half, MAIN.v, SOUTH.u + SOUTH.half, FAR],
  [-FAR, BACK.v - BACK.half, NORTH.u, BACK.v + BACK.half],
];
const LOCAL_BEDS = [
  [NORTH.u, REAR_STREET.v - REAR_STREET.half, EAST_STREET.u + EAST_STREET.half, REAR_STREET.v + REAR_STREET.half],
  [SOUTH.u - SOUTH.half, FRONT_STREET.v - FRONT_STREET.half, PLAZA_STREET.u + PLAZA_STREET.half, FRONT_STREET.v + FRONT_STREET.half],
  ...SECTOR_STREETS.map(({u, half, from, to}) => [u - half, from, u + half, to]),
];

const C = {
  ink: '#1b2350', brand: '#d3147a', cash: '#e272ae', city: '#d4e9be', walk: '#f5f5eb', joint: '#dddfd2',
  kerb: '#fffef7', kerbShade: '#bac5b3', asphalt: '#596b77', asphaltEdge: '#4d606b', paint: '#fffdf5',
  center: '#f0dfab', paving: '#f4f5eb',
};


const atlas = new Image();
const cars = new Image();
const houseArt = new Image();
// 굳건주식(튜토리얼 집)은 키움 거리 색감에 맞춘 house-yard-kiwoom.png를 쓴다.
const HOUSE_URL = 'street/house-yard-kiwoom.png';
const HOUSE = {w: 388, h: 295, ax: 194, ay: 198, scale: .78};
let ready, resolveDamage;
function loadArt(atlasUrl = 'street/village-buildings.png', carsUrl = 'street/cars.png', damageUrl, houseUrl = HOUSE_URL) {
  resolveDamage = damageUrl;
  atlas.src = atlasUrl;
  cars.src = carsUrl;
  houseArt.src = houseUrl;
  ready = Promise.all([atlas.decode(), cars.decode(), houseArt.decode()]);
  ready.catch(() => {});
}
let canvas, ctx, viewport, selected, cashShare, coinTier, mine, crossings, town, districts;
const owned = () => mine;
// 가로등 간격과 앞 건물에 가리는 범위는 투영된 화면 좌표로 비교해요.
function clearStreetLamps(scenery, sprites) {
  const lamps = [];
  return scenery.filter(item => {
    if (item.kind !== 'lamp') return true;
    const [x, y] = P(item.u, item.v);
    const behind = sprites.some(({u, v, sprite}) => item.u + item.v < u + v &&
      x > sprite.x - 4 && x < sprite.x + sprite.w + 4 && y > sprite.y && y - 24 < sprite.y + sprite.h);
    if (behind || lamps.some(([a, b]) => Math.abs(x - a) < 26 && Math.abs(y - b) < 64)) return false;
    lamps.push([x, y]);
    return true;
  });
}
const levelFor = stock => stock.level;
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

function placement(stock, mine) {
  const peers = mine.filter(s => s.zone === stock.zone);
  const sources = peers.length ? peers : mine;
  const cost = distances(sources.length ? sources.map(s => s.block) : ['start']);
  const free = [...blockIds].sort((a, b) => cost.get(a) - cost.get(b));
  for (const block of free) {
    const taken = mine.filter(s => s.block === block);
    if (taken.some(s => s.zone !== stock.zone)) continue;
    const slot = BLOCKS_BY_ID[block].anchors.findIndex((_, i) => taken.every(s => s.slot !== i));
    if (slot !== -1) return {block, slot};
  }
  // 굳건은 승인 시안보다 보유 종목 수가 많을 수 있다. 남은 앵커부터 채운다.
  for (const block of free) {
    const slot = BLOCKS_BY_ID[block].anchors.findIndex((_, i) => mine.every(s => s.block !== block || s.slot !== i));
    if (slot !== -1) return {block, slot};
  }
  return null;
}

const P = (u, v, h = 0) => [OX + u - v, OY + (u + v) / 2 - h];

const rectPoints = ([u0, v0, u1, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const overlaps = ([u0, v0, u1, v1], [a, b, c, d]) => u0 < c && u1 > a && v0 < d && v1 > b;
let lots = [];
let camera = {zoom: 1, x: 0, y: 0};
const screen = (x, y) => [x * camera.zoom + camera.x, y * camera.zoom + camera.y];

function plotRect(block, slot) {
  const {rect: [a, b, c, d], anchors} = BLOCKS_BY_ID[block];
  if (anchors.length === 1) return [a, b, c, d];
  const split = (anchors[0][1] + anchors[1][1]) / 2;
  return slot === 0 ? [a, split, c, d] : [a, b, c, split];
}

function footprint(stock) {
  const [left, right, bottom] = GROUND_PLATES[stock.atlas][stock.level - 1];
  const scale = FOOT / ATLAS.foot;
  const radius = (right - left) / 4;
  const dx = ((left + right) / 2 - ATLAS.anchorX) * scale;
  const dy = (bottom - radius - ATLAS.anchorY) * scale;
  return {du: dy + dx / 2, dv: dy - dx / 2, radius: radius * scale};
}

function layoutLots(mine) {
  return mine.map(stock => {
    const {block, slot, zone: key, size = 1} = stock;
    const [anchorU, anchorV] = buildingAnchor(stock);
    const {du, dv, radius} = footprint(stock);
    const u = anchorU + du * size, v = anchorV + dv * size;
    const half = (radius + 2.8) * size;
    const [a, b, c, d] = stock.district ?? plotRect(block, slot);
    // 옛 필지는 배치 한계로만 사용해요. 색, 연석, 선택 영역은 이 건물의 필지에 맞춰요.
    const rect = [Math.max(a, u - half), Math.max(b, v - half), Math.min(c, u + half), Math.min(d, v + half)];
    return {...ZONES[key], block, key, rect};
  });
}

function frame(mine) {
  if (!mine.length) return {zoom: 1, x: 0, y: 0};
  // 레벨을 바꿔도 카메라가 움직이지 않도록 각 건물의 세 실루엣을 모두 포함한다.
  const sprites = mine.flatMap(stock => [1, 2, 3].map(level => spriteRect(stock, level, [stock.u, stock.v])));
  const moved = mine.flatMap(stock => [1, 2, 3].map(level => spriteRect(stock, level)));
  const context = mine.flatMap(({u, v}) => [P(u + 28, v), P(u, v + 30)]);
  const left = Math.min(...sprites.map(r => r.x), ...context.map(([x]) => x));
  const right = Math.max(...sprites.map(r => r.x + r.w), ...context.map(([x]) => x));
  const top = Math.min(...sprites.map(r => r.y));
  const bottom = Math.max(...sprites.map(r => r.y + r.h), ...context.map(([, y]) => y));
  const limit = Math.max(1.1, 1.38 - Math.max(0, mine.length - 2) * .07);
  const movedLeft = Math.min(...moved.map(r => r.x));
  const movedRight = Math.max(...moved.map(r => r.x + r.w));
  const zoom = Math.min(limit, (W - 38) / (right - left), (H - 140) / (bottom - top), (W - 20) / (movedRight - movedLeft));
  // 도로에서 물린 자리도 화면 안에 가두되, 평소 확대 중심은 배정된 자리를 따른다.
  const x = Math.max(10 - movedLeft * zoom, Math.min(W - 10 - movedRight * zoom, W / 2 - (left + right) * zoom / 2));
  const y = H / 2 - (top + bottom) * zoom / 2 - 9;
  return {zoom, x, y};
}

// 바닥에 칠하는 것은 월드 좌표 그대로 그린다. 차선·횡단보도·줄눈의 투시가 저절로 맞는다.
function flat(paint) {
  ctx.save();
  ctx.transform(1, .5, -1, .5, OX, OY);
  paint();
  ctx.restore();
}
function area(u0, v0, u1, v1, fill) { ctx.fillStyle = cityColor(fill); ctx.fillRect(u0, v0, u1 - u0, v1 - v0); }
function line(u0, v0, u1, v1, color, width, dash = []) {
  ctx.beginPath();
  ctx.moveTo(u0, v0);
  ctx.lineTo(u1, v1);
  ctx.strokeStyle = cityColor(color);
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}
function joints([u0, v0, u1, v1], step, color, width = .6, axis = 'both') {
  if (axis !== 'v') for (let u = u0 + step; u < u1; u += step) line(u, v0, u, v1, color, width);
  if (axis !== 'u') for (let v = v0 + step; v < v1; v += step) line(u0, v, u1, v, color, width);
}

function poly(points, fill, stroke, width = .6) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = cityColor(fill); ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function seg(a, b, color, width) {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.strokeStyle = cityColor(color);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}
function oval(x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// 직육면체. 보이는 면은 왼쪽(v1), 오른쪽(u1), 윗면이다.
function box(u0, v0, u1, v1, h0, h1, [left, right, top], edge) {
  poly([P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)], left, edge);
  poly([P(u1, v1, h0), P(u1, v0, h0), P(u1, v0, h1), P(u1, v1, h1)], right, edge);
  poly([P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)], top, edge);
}

// 왼쪽 위에서 드는 빛. 바닥에 오른쪽으로 눕는 옅은 그림자.
function cast(u0, v0, u1, v1, h, alpha = .12) {
  const d = Math.min(14, h * .65);
  poly([P(u0, v1), P(u1, v1), P(u1 + d, v1 - d * .25), P(u1 + d, v0 - d * .25), P(u1, v0), P(u0, v0)], `rgba(27, 35, 80, ${alpha * (1 - cityFade)})`);
}

function softShade(x, y, rx, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, .48);
  const g = ctx.createRadialGradient(0, 0, rx * .25, 0, 0, rx);
  g.addColorStop(0, `rgba(27, 35, 80, ${alpha})`);
  g.addColorStop(1, 'rgba(27, 35, 80, 0)');
  oval(0, 0, rx, rx, g);
  ctx.restore();
}

function seeded(seed) { return () => (seed = (seed * 48271) % 2147483647) / 2147483647; }

const mix = (a, b, t) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

/* ---------- 도시 블록 배경: 흰 모형 도시. 외곽선과 색을 빼서 보유 건물 뒤에 둔다 ---------- */

let cityFade = 0;
const cityColor = color => cityFade && color.startsWith('#') ? mix(color, '#ecf3e3', cityFade) : color;

function backgroundFade(u, v) {
  if (!lots.length) return .2;
  const distance = Math.min(...lots.map(({rect: [a, b, c, d]}) =>
    Math.hypot(Math.max(a - u, 0, u - c), Math.max(b - v, 0, v - d))));
  const t = Math.min(1, distance / 210);
  return .12 + .39 * t * t * (3 - 2 * t);
}

function backgroundPaint(u, v, paint) {
  cityFade = backgroundFade(u, v);
  try { paint(); } finally { cityFade = 0; }
}

// [형태, u0, v0, u1, v1, 높이, 색]. 이웃한 블록은 형태를 겹치지 않게 손으로 놓는다.
const BLOCKS = [
  // 위쪽 구역 바로 뒤
  ['hall', -142, -112, -82, -78, 13, 0], ['court', -74, -112, -14, -78, 16, 2], ['deck', 38, -93, 82, -56, 8, 1], ['solar', 108, -93, 148, -56, 12, 0],
  ['steps', -40, -160, -8, -122, 15, 2],
  ['pair', -222, -110, -154, -78, 15, 1], ['garden', -222, -36, -152, 14, 0, 0], ['slab', -312, -117, -232, -78, 14, 3],
  ['slab', 164, -100, 216, -44, 14, 1], ['yard', 164, -32, 216, 14, 0, 0],
  // 먼 블록은 크게, 적게
  ['garden', -148, -196, -84, -122, 0, 0], ['garden', -76, -196, -46, -122, 0, 0], ['pair', 40, -178, 85, -123, 17, 0], ['court', 103, -178, 148, -123, 15, 2],
  ['hall', -236, -194, -158, -118, 17, 2], ['slab', -118, -296, -30, -210, 22, 0], ['deck', 29, -282, 56, -208, 10, 3], ['steps', 68, -290, 148, -204, 26, 1],
  ['slab', -240, -300, -132, -208, 18, 1], ['hall', -330, -250, -250, -110, 18, 0], ['slab', 160, -276, 250, -200, 20, 3], ['slab', 240, -190, 320, -90, 17, 0],
  ['slab', -150, -420, -20, -310, 24, 2], ['slab', 30, -420, 130, -310, 22, 1], ['slab', -330, -420, -170, -314, 22, 3],
  // 큰길 아래쪽(앞): 낮게
  ['pair', -150, 76, -97, 142, 11, 2], ['slab', -240, 76, -158, 152, 10, 0], ['court', -138, 150, -97, 224, 9, 1], ['hall', -59, 158, -15, 204, 8, 0],
  ['garden', -59, 212, 0, 268, 0, 0], ['garden', 12, 158, 68, 206, 0, 0], ['yard', 12, 214, 68, 270, 0, 0], ['garden', 95, 176, 172, 236, 0, 0],
  ['pair', 180, 74, 254, 142, 9, 1], ['yard', 180, 150, 262, 204, 0, 0], ['slab', -252, 164, -148, 234, 9, 3], ['slab', -132, 232, -97, 300, 8, 2],
];

const TONES = [
  ['#dde1ea', '#c6cddc', '#f2f3f7'],
  ['#d6dbe6', '#bcc4d6', '#e6e9f0'],
  ['#e3e5ec', '#cbd0dc', '#f7f8fa'],
  ['#ced4e1', '#b3bbce', '#d3d9e5'],       // 짙은 평지붕
];

function windows(u0, v0, u1, v1, h0, h1) {
  for (let h = h0 + 4.5; h < h1 - 2; h += 5) {
    seg(P(u0 + 3, v1, h), P(u1 - 3, v1, h), '#aab5cc', 1.4);
    seg(P(u1, v1 - 3, h), P(u1, v0 + 3, h), '#97a3bd', 1.4);
  }
}

function volume(u0, v0, u1, v1, h0, h1, tone) {
  box(u0, v0, u1, v1, h0, h1, tone);
  if (h1 - h0 >= 8) windows(u0, v0, u1, v1, h0, h1);
  // 옥상 난간: 밝은 테두리와 한 단 낮은 안쪽
  if (u1 - u0 > 9 && v1 - v0 > 9) {
    const i = 2.2;
    poly([P(u0 + i, v0 + i, h1), P(u1 - i, v0 + i, h1), P(u1 - i, v1 - i, h1), P(u0 + i, v1 - i, h1)], mix(tone[2], tone[0], .6));
    seg(P(u0 + i, v0 + i, h1), P(u1 - i, v0 + i, h1), mix(tone[1], tone[0], .3), .8);
    seg(P(u0 + i, v0 + i, h1), P(u0 + i, v1 - i, h1), mix(tone[1], tone[0], .3), .8);
  }
  seg(P(u0, v1, h1), P(u1, v1, h1), '#ffffff', .8);
  seg(P(u1, v1, h1), P(u1, v0, h1), '#ffffff', .8);
}

const FORMS = {
  slab(u0, v0, u1, v1, h, tone) {
    volume(u0, v0, u1, v1, 0, h, tone);
    box(u0 + 9, v0 + 9, u0 + 21, v0 + 17, h, h + 3, ['#d3d8e4', '#bcc4d5', '#eef0f5']);
  },
  hall(u0, v0, u1, v1, h, tone) {            // 긴 지붕에 천창 두 줄
    volume(u0, v0, u1, v1, 0, h, tone);
    for (const t of [.3, .62]) box(u0 + 7, v0 + (v1 - v0) * t, u1 - 7, v0 + (v1 - v0) * t + 6, h, h + 2, ['#cfd7e5', '#bec7da', '#e6ebf3']);
  },
  court(u0, v0, u1, v1, h, tone) {           // ㄷ자 동과 안뜰
    const w = (u1 - u0) * .3, d = (v1 - v0) * .34;
    box(u0 + w, v0 + d, u1 - w, v1 - 3, 0, 1.4, ['#bfcbca', '#adbbbb', '#cfdbd7']);
    volume(u0, v0, u1, v0 + d, 0, h, tone);
    volume(u0, v0 + d, u0 + w, v1, 0, h * .78, tone);
    volume(u1 - w, v0 + d, u1, v1, 0, h * .62, tone);
  },
  steps(u0, v0, u1, v1, h, tone) {           // 두 번 물러난 층
    volume(u0, v0, u1, v1, 0, h * .42, tone);
    volume(u0 + 8, v0 + 7, u1 - 17, v1 - 15, h * .42, h * .74, TONES[0]);
    volume(u0 + 15, v0 + 12, u1 - 31, v1 - 28, h * .74, h, TONES[2]);
  },
  pair(u0, v0, u1, v1, h, tone) {            // 높이가 다른 두 동과 사이 마당
    const w = (u1 - u0) * .42;
    volume(u0, v0, u0 + w, v1, 0, h, tone);
    volume(u1 - w, v0 + 8, u1, v1 - 5, 0, h * .64, TONES[2]);
  },
  deck(u0, v0, u1, v1, h) {                  // 옥상 주차장
    box(u0, v0, u1, v1, 0, h, ['#d5dae5', '#bfc6d7', '#c7cddb']);
    seg(P(u0, v1, h * .5), P(u1, v1, h * .5), '#9aa6c0', 2);
    seg(P(u1, v1, h * .5), P(u1, v0, h * .5), '#8c99b5', 2);
    for (let u = u0 + 9; u < u1 - 5; u += 10) seg(P(u, v0 + 5, h), P(u, v0 + (v1 - v0) * .42, h), '#eef0f5', 1);
    seg(P(u0 + 5, v0 + (v1 - v0) * .42, h), P(u1 - 5, v0 + (v1 - v0) * .42, h), '#eef0f5', 1);
  },
  solar(u0, v0, u1, v1, h, tone) {           // 지붕의 패널 묶음
    volume(u0, v0, u1, v1, 0, h, tone);
    for (let v = v0 + 8; v < v1 - 13; v += 12) box(u0 + 8, v, u1 - 8, v + 7, h, h + 1.2, ['#bac3d8', '#a9b2ca', '#ccd4e4']);
  },
  garden(u0, v0, u1, v1) {                   // 낮은 잔디 마당
    flat(() => {
      area(u0, v0, u1, v1, '#eaf1db');
      const mu = u0 + (u1 - u0) * .56, mv = v0 + (v1 - v0) * .45;
      for (const [a, b, c, d] of [[u0 + 4, v0 + 4, mu - 3, v1 - 4], [mu + 3, v0 + 4, u1 - 4, mv - 3], [mu + 3, mv + 3, u1 - 4, v1 - 4]]) area(a, b, c, d, '#a5c984');
    });
    for (const [u, v] of [[u0 + 11, v0 + 12], [u0 + 16, v1 - 11], [u1 - 12, v1 - 13]]) {
      const [x, y] = P(u, v);
      seg([x, y], [x, y - 6], '#6b8051', 2);
      oval(x + 1, y - 9, 5, 5.5, cityColor('#76a956'));
      oval(x, y - 11, 3.7, 3.7, cityColor('#98c66e'));
    }
  },
  yard(u0, v0, u1, v1) {                     // 지상 주차장
    flat(() => {
      area(u0, v0, u1, v1, '#c4cad7');
      for (let u = u0 + 8; u < u1 - 3; u += 12) line(u, v0 + 4, u, v0 + 21, '#e6e9f0', 1);
    });
  },
};

function massing() {
  return BLOCKS.map(([form, u0, v0, u1, v1, h, tone]) => ({
    depth: (u0 + u1 + v0 + v1) / 2,
    rect: [u0, v0, u1, v1],
    draw() {
      backgroundPaint((u0 + u1) / 2, (v0 + v1) / 2, () => {
        if (h) cast(u0, v0, u1, v1, h);
        FORMS[form](u0, v0, u1, v1, h, TONES[tone]);
      });
    },
  }));
}

/* ---------- 바닥: 도시 바탕, 보도, 아스팔트, 노면 표시 ---------- */

const speckle = (() => {
  const random = seeded(4099);
  return Array.from({length: 900}, () => [random() * 620 - 310, random(), random() < .5]);
})();

function roadSurfaces(arterialBeds, localBeds) {
  // 같은 층의 도로를 한 경로에 채워 교차로 안쪽에 연석이 남지 않는다.
  for (const [arterial, local, fill] of [
    [6, 5.5, C.walk], [3, 1.8, C.kerbShade], [2.2, 1.25, C.kerb],
    [.2, .2, C.asphaltEdge], [-1.2, -.8, C.asphalt],
  ]) {
    ctx.beginPath();
    for (const [beds, grow] of [[arterialBeds, arterial], [localBeds, local]]) {
      for (const [a, b, c, d] of beds) ctx.rect(a - grow, b - grow, c - a + 2 * grow, d - b + 2 * grow);
    }
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function zebraCrossings() {
  for (const {alongU, center, half: roadHalf, at} of crossings) {
    const low = center - roadHalf + 1.5, high = center + roadHalf - 1.5;
    const stripe = (a, b, c, d, paint) => {
      if (alongU) area(a, b, c, d, paint);
      else area(b, a, d, c, paint);
    };
    stripe(at - 4.5, low, at + 4.5, high, C.asphalt);
    for (let offset = low + .6; offset + 1.7 <= high; offset += 3.3) {
      stripe(at - 3.7, offset, at + 3.7, offset + 1.7, C.paint);
    }
  }
}

const STONE_ROAD = {edge: '#b9aa8e', face: '#d8cbb0', joint: '#c3b393'};

function districtGround() {
  flat(() => {
    const {half, loop} = HUB;
    const main = new Path2D(), lane = new Path2D();
    for (const [a, b, bend, big] of town.roads) {
      const path = big ? main : lane;
      path.moveTo(...a);
      if (bend) path.quadraticCurveTo(...bend, ...b);
      else path.lineTo(...b);
    }
    const ring = new Path2D();
    ring.arc(HUB.u, HUB.v, loop, 0, Math.PI * 2);
    // 광장 둘레와 갈림길 사이, 구역 바닥 둘레는 잔디 자투리 없이 포장으로 채워요.
    area(-half, -half, half, half, C.walk);
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        ctx.beginPath();
        [[30, 30], [half, FORK + 6], [68, 68], [FORK + 6, half]].forEach(([u, v]) => ctx.lineTo(x * u, y * v));
        ctx.fillStyle = C.walk;
        ctx.fill();
      }
    }
    for (const {rect: [a, b, c, d]} of districts) area(a - 4, b - 4, c + 4, d + 4, C.walk);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const lay = (path, width, color, dash = []) => {
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
      ctx.setLineDash([]);
    };
    // 갈림길 안쪽 모서리를 둥글게 메워요. pick은 [큰길이 낀 모서리인지]를 골라요.
    const fillets = (grow, color, pick) => {
      const radius = FILLET - (grow + .8);
      for (const {u, v, arms} of town.forks) {
        for (const a of arms) {
          for (const b of arms) {
            if (a.dir[0] || !b.dir[0] || !pick(a.main, b.main)) continue;
            const wa = (a.main ? ROAD : LANE) + grow, wb = (b.main ? ROAD : LANE) + grow;
            const at = (i, j) => [u + b.dir[0] * (wa + i), v + a.dir[1] * (wb + j)];
            ctx.beginPath();
            ctx.moveTo(...at(radius, 0));
            ctx.quadraticCurveTo(...at(0, 0), ...at(0, radius));
            ctx.lineTo(...at(-1.5, -1.5));
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
          }
        }
      }
    };
    const disc = (u, v, radius, color) => { ctx.beginPath(); ctx.arc(u, v, radius, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); };
    const rounds = (grow, color) => town.rounds.forEach(({u, v}) => disc(u, v, ROUND + grow, color));
    const any = () => true;
    for (const [grow, color] of [[5.5, C.walk], [1.8, C.kerbShade], [1.25, C.kerb]]) {
      lay(lane, (LANE + grow) * 2, color);
      lay(main, (ROAD + grow) * 2, color);
      lay(ring, (ROAD + grow) * 2, color);
      fillets(grow, color, any);
      rounds(grow, color);
    }
    // 돌길: 옅은 돌바닥에 가로 줄눈
    lay(lane, (LANE + .2) * 2, STONE_ROAD.edge);
    fillets(.2, STONE_ROAD.edge, any);
    lay(lane, (LANE - .8) * 2, STONE_ROAD.face);
    fillets(-.8, STONE_ROAD.face, any);
    ctx.lineCap = 'butt';
    lay(lane, (LANE - 1.6) * 2, STONE_ROAD.joint, [.8, 6.2]);
    lay(lane, .7, STONE_ROAD.joint);
    ctx.lineCap = 'round';
    // 큰길: 아스팔트와 노란 점선
    const both = (a, b) => a && b;
    lay(main, (ROAD + .2) * 2, C.asphaltEdge);
    lay(ring, (ROAD + .2) * 2, C.asphaltEdge);
    fillets(.2, C.asphaltEdge, both);
    lay(main, (ROAD - .8) * 2, C.asphalt);
    fillets(-.8, C.asphalt, both);
    ctx.lineCap = 'butt';
    lay(main, .8, C.center, [6, 7]);
    lay(ring, (ROAD - .8) * 2, C.asphalt);
    lay(ring, .8, C.center, [6, 7]);
    zebraCrossings();
    // 회전교차로: 둥근 차로 가운데 꽃섬
    rounds(.2, C.asphaltEdge);
    rounds(-.8, C.asphalt);
    for (const {u, v} of town.rounds) {
      ctx.strokeStyle = C.center;
      ctx.lineWidth = .7;
      ctx.setLineDash([3.4, 4]);
      ctx.beginPath();
      ctx.arc(u, v, ROUND - 4.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      disc(u, v, 6, C.kerbShade);
      disc(u, v, 5.2, C.kerb);
      disc(u, v, 3.8, '#9fcf7c');
      ['#f08cb4', '#ffd45a', '#ffffff', '#f08cb4', '#ffd45a'].forEach((color, i) => disc(u + Math.cos(i * 1.257) * 2.3, v + Math.sin(i * 1.257) * 2.3, .95, color));
    }
  });
  // 보유 업종 구역은 바닥 전체를 업종 색으로 칠해요.
  for (const {key, rect} of districts) districtPad(rect, ZONES[key]);
  for (const item of town.scenery) SCENERY_GROUND[item.kind]?.(item);
}

// 모서리가 둥근 사각형을 점으로 풀어요. 순서는 rectPoints와 같아요.
function roundedRect([u0, v0, u1, v1], r = PAD_ROUND) {
  return [[u1 - r, v0 + r, -.5], [u1 - r, v1 - r, 0], [u0 + r, v1 - r, .5], [u0 + r, v0 + r, 1]]
    .flatMap(([u, v, start]) => Array.from({length: 7}, (_, i) => {
      const t = (start + i / 12) * Math.PI;
      return [u + Math.cos(t) * r, v + Math.sin(t) * r];
    }));
}

function districtPad(rect, zone) {
  const edge = roundedRect(rect);
  const trace = points => { ctx.beginPath(); points.forEach(([u, v]) => ctx.lineTo(u, v)); ctx.closePath(); };
  const side = mix('#dbded0', zone.color, .52);
  flat(() => {
    for (const lift of [0, -1]) { ctx.save(); ctx.translate(lift, lift); trace(edge); ctx.fillStyle = side; ctx.fill(); ctx.restore(); }
    ctx.translate(-2, -2);
    trace(edge);
    ctx.fillStyle = mix('#fbfaf2', zone.color, (zone.tint ?? .33) + .17);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const joint = mix('#f7f6ea', zone.color, .55);
    if (zone.pattern === 'slab') joints(rect, 14, joint, .7);
    if (zone.pattern === 'tile') joints(rect, 8, joint, .55);
    if (zone.pattern === 'path') joints(rect, 11, joint, .7, 'v');
    if (zone.pattern === 'bay') joints(rect, 9.4, joint, .6, 'u');
    ctx.restore();
    trace(roundedRect([rect[0] + .9, rect[1] + .9, rect[2] - .9, rect[3] - .9], PAD_ROUND - .9));
    ctx.strokeStyle = mix('#687466', zone.color, .6);
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}

/* ---------- 들판의 작은 것들 ---------- */

function leaf(x, y, rx, ry, dark, light) {
  oval(x + 1, y + 1, rx, ry, dark);
  oval(x - 1, y - 1, rx * .74, ry * .74, light);
}

// 바닥에 붙은 것
const SCENERY_GROUND = {
  flowers({u, v, turn}) {
    const [x, y] = P(u, v);
    oval(x, y, 10, 5, '#b9d99b');
    const petals = ['#f08cb4', '#ffd45a', '#ffffff', '#a99bf0'][Math.floor(turn * 4)];
    for (const [dx, dy] of [[-6, 0], [-2, -2.4], [3, -1.6], [6, 1], [1, 2.2], [-3, 2]]) {
      oval(x + dx, y + dy, 1.7, 1.3, petals);
      oval(x + dx, y + dy, .6, .5, '#f4a62a');
    }
  },
  pond({u, v}) {
    const [x, y] = P(u, v);
    oval(x, y + 1, 21, 11, '#f1efdf');
    oval(x, y + 1.6, 18, 9, '#6fb4cc');
    oval(x, y + 2.4, 17, 8, '#a5dbe8');
    oval(x - 6, y, 4, 2, '#7fb865');
    oval(x + 7, y + 4, 3, 1.5, '#7fb865');
    seg([x + 1, y - 1], [x + 9, y - 1], '#effbff', 1);
  },
};

// 서 있는 것. 건물과 앞뒤를 맞춰 그려요.
const SCENERY = {
  tree({u, v, turn}) {
    const [x, y] = P(u, v);
    const k = (.85 + turn * .35) * .74;
    softShade(x + 3, y + 1, 9 * k, .2);
    seg([x, y], [x, y - 7 * k], '#8a6a4a', 2.4);
    const [dark, light] = turn > .93 ? ['#e58fb0', '#f6b9cf'] : ['#6fa653', '#96c870'];
    leaf(x, y - 12 * k, 7.4 * k, 7 * k, dark, light);
    leaf(x - 4 * k, y - 9 * k, 4.6 * k, 4.2 * k, dark, light);
    leaf(x + 4.5 * k, y - 9.5 * k, 4.2 * k, 4 * k, dark, light);
  },
  pine({u, v, turn}) {
    const [x, y] = P(u, v);
    const k = (.85 + turn * .3) * .74;
    softShade(x + 3, y + 1, 7 * k, .2);
    seg([x, y], [x, y - 4], '#7d5f43', 2);
    [[7, 3, 12], [5.6, 8, 11], [4, 13, 9]].forEach(([w, base, tall]) => {
      poly([[x - w * k, y - base * k], [x, y - (base + tall) * k], [x, y - (base - 2) * k]], '#78ae62');
      poly([[x + w * k, y - base * k], [x, y - (base + tall) * k], [x, y - (base - 2) * k]], '#568f4c');
    });
  },
  bush({u, v, turn}) {
    const [x, y] = P(u, v);
    softShade(x + 2, y + 1, 9, .16);
    leaf(x - 4, y - 3, 4.6, 3.8, '#6d9f55', '#94c473');
    leaf(x + 4, y - 2.6, 4.2, 3.4, '#6d9f55', '#94c473');
    leaf(x, y - 5, 5.4, 4.6, '#75a95a', '#a0cf7c');
    if (turn > .5) for (const [dx, dy] of [[-4, -5], [1, -8], [4, -3]]) oval(x + dx, y + dy, 1.1, 1.1, '#fff4f8');
  },
  bench({u, v, turn}) {
    const along = turn > .5;
    const [w, d] = along ? [14, 4.4] : [4.4, 14];
    const [a, b] = [u - w / 2, v - d / 2];
    cast(a, b, a + w, b + d, 5, .1);
    box(a, b, a + w, b + d, 2.6, 4.2, ['#b98552', '#9c6c40', '#dcae78']);
    box(a, b, a + (along ? w : 1.4), b + (along ? 1.4 : d), 4.2, 8, ['#a87746', '#8d5f38', '#cf9f69']);
    seg(P(a + 1, b + d - 1), P(a + 1, b + d - 1, 2.6), '#5d6577', 1.2);
    seg(P(a + w - 1, b + d - 1), P(a + w - 1, b + d - 1, 2.6), '#5d6577', 1.2);
  },
  lamp({u, v}) {
    const [x, y] = P(u, v);
    softShade(x + 2, y + 1, 5, .2);
    oval(x, y, 2.6, 1.4, '#8c95a8');
    seg([x, y], [x, y - 18], '#59627a', 1.7);
    oval(x, y - 20.5, 3.4, 3.4, '#fff1b8');
    oval(x - 1, y - 21.5, 1.4, 1.4, '#ffffff');
    seg([x - 3.4, y - 24], [x + 3.4, y - 24], '#59627a', 1.8);
  },
  rocks({u, v}) {
    const [x, y] = P(u, v);
    softShade(x + 2, y + 1, 8, .16);
    leaf(x - 3, y - 2, 4.8, 3.4, '#aeb6bd', '#d7dde0');
    leaf(x + 4, y - 1, 3.4, 2.4, '#a3abb4', '#cbd2d7');
  },
};

function ground() {
  flat(() => {
    const far = FAR;
    joints([-far, -far, far, far], 31, '#a1b89255', .55);

    const {v, half, top, bottom} = MAIN;
    const s0 = NORTH.u - NORTH.half, s1 = NORTH.u + NORTH.half;
    // 큰길의 넓은 보도 위로 차도와 그 양쪽 보도를 한 번에 잇는다.
    area(-far, top - 1, far, bottom + 1, C.walk);
    joints([-far, top, far, v - half], 7, C.joint, .55, 'u');
    joints([-far, v + half, far, bottom], 7, C.joint, .55, 'u');
    line(-far, v + half + 10, far, v + half + 10, C.joint, .8);
    line(-far, bottom - 6, far, bottom - 6, C.joint, .55);
    area(110, -115, 217, -101, C.walk);
    area(150, -109, 162, v - half, C.walk);

    roadSurfaces(ARTERIAL_BEDS, LOCAL_BEDS);

    // 하나의 포장 질감을 큰길과 네 지선에 같이 쓴다.
    for (const [u, t, light] of speckle) {
      const fill = light ? '#ffffff17' : '#1b235024';
      const across = v - half + 2 + t * (half * 2 - 4);
      area(u, across, u + 1.1, across + 1.1, fill);
      for (const street of SECTOR_STREETS) {
        if (u < street.from + 2 || u > street.to - 2) continue;
        const along = street.u - street.half + 2 + t * (street.half * 2 - 4);
        area(along, u, along + 1.1, u + 1.1, fill);
      }
    }

    // 교차로를 비우고 각 진입로에 횡단보도와 중앙선을 둔다.
    const crosswalk = (u, at, width) => {
      for (let a = u - width / 2; a < u + width / 2 - 2; a += 4.4) area(a, at - 4, a + 2.3, at + 4, C.paint);
    };
    for (const crossing of [-28, 120]) {
      for (let s = v - half + 2.2; s < v + half - 3; s += 5.2) area(crossing - 6, s, crossing + 6, s + 2.8, C.paint);
    }
    crosswalk(NORTH.u, top - 6, 14);
    crosswalk(SOUTH.u, 56, 16);
    crosswalk(EAST_STREET.u, 15, 12);
    crosswalk(CENTER_STREET.u, 57, 14);
    crosswalk(PLAZA_STREET.u, 57, 10);
    zebraCrossings();
    const stopRight = s1 + 9;
    area(stopRight, v - half + 1.8, stopRight + 2.2, v - .8, C.paint);
    area(-38, v + .8, -35.8, v + half - 1.8, C.paint);
    area(s0 + 1.8, top - 17, NORTH.u - .5, top - 14.8, C.paint);

    const mainRuns = [[-far, -100], [-64, -39], [stopRight + 2.2, 67], [128, far]];
    for (const [from, to] of mainRuns) {
      line(from, v, to, v, C.center, 1.2, [11, 8]);
      for (const e of [v - half + 2.6, v + half - 2.6]) line(from, e, to, e, '#f2f4f955', .8);
    }
    for (const [u, from, to] of [
      [NORTH.u, -far, -121], [NORTH.u, -95, -75], [NORTH.u, -49, top - 17],
      [SOUTH.u, 63, 130], [SOUTH.u, 156, far],
    ]) line(u, from, u, to, C.center, 1.1, [8, 7]);
    for (const [u, from, to] of [
      [WEST_STREET.u, -48, 20], [EAST_STREET.u, -97, 8],
      [CENTER_STREET.u, 64, 130], [PLAZA_STREET.u, 64, 130], [PLAZA_STREET.u, 156, far],
    ]) line(u, from, u, to, C.center, .9, [6, 6]);
    for (const [at, from, to] of [
      [BACK.v, -far, -100], [BACK.v, -64, NORTH.u - 14],
      [REAR_STREET.v, NORTH.u + 13, EAST_STREET.u - 17],
      [FRONT_STREET.v, SOUTH.u + 14, CENTER_STREET.u - 17],
      [FRONT_STREET.v, CENTER_STREET.u + 17, PLAZA_STREET.u - 15],
    ]) line(from, at, to, at, C.center, 1.1, [8, 7]);
    // 맨홀 둘
    for (const [mu, mv] of [[-96, v + 5], [104, v - 5]]) {
      ctx.beginPath();
      ctx.arc(mu, mv, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = '#59607a';
      ctx.fill();
      ctx.strokeStyle = '#8990a8';
      ctx.lineWidth = .7;
      ctx.stroke();
    }
  });
}

/* ---------- 업종 구역 ---------- */

// 낮은 단(2px) 위의 구역 바닥
function slab([u0, v0, u1, v1], top, side) {
  box(u0, v0, u1, v1, 0, 2, [side, mix(side, '#59607a', .18), top]);
}

function zonePad(rect, zone) {
  const [u0, v0, u1, v1] = rect;
  const tint = mix('#fbfaf2', zone.color, (zone.tint ?? .33) + .17);
  const joint = mix('#f7f6ea', zone.color, .55);
  slab(rect, tint, mix('#dbded0', zone.color, .52));
  flat(() => {
    ctx.translate(-2, -2);
    if (zone.pattern === 'slab') joints(rect, 14, joint, .7);
    if (zone.pattern === 'tile') joints(rect, 8, joint, .55);
    if (zone.pattern === 'path') joints(rect, 11, joint, .7, 'v');
    if (zone.pattern === 'bay') joints(rect, 9.4, joint, .6, 'u');
    ctx.strokeStyle = mix('#687466', zone.color, .6);
    ctx.lineWidth = 1;
    ctx.strokeRect(u0 + .9, v0 + .9, u1 - u0 - 1.8, v1 - v0 - 1.8);
  });
}

function zoneGround(zone) {
  const {block} = zone;
  zonePad(zone.rect, zone);
  const [u0, , u1, v1] = BLOCKS_BY_ID[block].rect;
  const frontage = block === 'frontMid' && zone.key === 'finance' || block === 'frontWest' && zone.key === 'consumer';
  const shopfront = v1 === MAIN.top && ['mobility', 'media', 'health'].includes(zone.key);
  if (frontage || shopfront) flat(() => entrances[zone.key]((u0 + u1) / 2, zone));
}

// 입구 표시. 위쪽 구역은 큰길 쪽, 소비재는 넓은 아래 보도, 금융은 건물에 가리지 않는 골목 쪽에 둔다.
const frontWalk = () => MAIN.v - MAIN.half - 2.8;
const entrances = {
  mobility(mid, {color}) {                      // 차가 드나드는 낮춘 연석
    area(mid - 13, 7, mid + 13, frontWalk() + 1.6, mix('#e6eaf1', color, .38));
    for (const u of [mid - 13, mid + 11.4]) area(u, 7, u + 1.6, frontWalk() + 1.6, '#ffffff');
  },
  media(mid, {color}) {                         // 바닥 조명 점
    area(mid - 11, 7, mid + 11, frontWalk(), mix('#eef0f4', color, .36));
    for (const du of [-6.5, 0, 6.5]) area(mid + du - 1.4, 12.5, mid + du + 1.4, 15.3, '#ffffff');
  },
  health(mid, {color}) {                        // 바닥의 흰 십자
    area(mid - 11, 5, mid + 11, frontWalk(), mix('#eef0f4', color, .46));
    area(mid - 5, 10.6, mid + 5, 13.8, '#ffffff');
    area(mid - 1.6, 7.2, mid + 1.6, 17.2, '#ffffff');
  },
  consumer(mid, {color}) {                      // 줄무늬 보행 포장
    const from = MAIN.v + MAIN.half + 2.8;
    area(mid - 9, from, mid + 9, 73, mix('#eef0f4', color, .2));
    for (let v = from + 2; v < 71; v += 6) area(mid - 9, v, mid + 9, v + 2.8, mix('#ffffff', color, .42));
  },
  finance(mid, {color}) {                       // 골목에서 오르는 계단
    area(55, 98, 72, 122, mix('#ffffff', color, .34));
    for (let u = 69.6; u < 72; u += 2.4) line(u, 98, u, 122, mix('#ffffff', color, .78), .9);
  },
};

// 금융 구역 입구의 낮은 돌 문기둥 둘
function financeGate(stock) {
  const {color} = ZONES.finance;
  return [[70, 95], [70, 125]].map(([u, v]) => ({depth: u + v, stock, draw: () => {
    cast(u - 2.2, v - 2.2, u + 2.2, v + 2.2, 10, .14);
    box(u - 2.2, v - 2.2, u + 2.2, v + 2.2, 0, 10, [mix(color, '#ffffff', .2), color, mix(color, '#ffffff', .3)]);
    box(u - 3, v - 3, u + 3, v + 3, 10, 12.2, ['#eef0f6', '#cfd5e3', '#ffffff']);
  }}));
}

/* ---------- 아직 보유하지 않은 자리: 낮은 도시 공간 ---------- */

const planter = (u0, v0, u1, v1) => () => {
  cast(u0, v0, u1, v1, 4, .08);
  box(u0, v0, u1, v1, 0, 3.4, ['#dfe3eb', '#c8cedc', '#f5f6f9']);
  box(u0 + 1.4, v0 + 1.4, u1 - 1.4, v1 - 1.4, 3.4, 5.2, ['#93aba2', '#819a92', '#abc0b7']);
};
const bench = (u0, v0, u1, v1) => () => {
  cast(u0, v0, u1, v1, 3, .09);
  box(u0, v0, u1, v1, 2, 3.8, ['#a9b2c8', '#8f99b2', '#e9ecf3']);
};
const kiosk = (u0, v0, u1, v1) => () => {
  cast(u0, v0, u1, v1, 9);
  volume(u0, v0, u1, v1, 0, 8, TONES[0]);
  box(u0 - 2, v0 - 2, u1 + 2, v1 + 2, 8, 10, ['#cbd2e0', '#b6bed1', '#f1f3f7']);
};

// 승용차 그림: 열은 색(1 남보라, 2 하늘, 3 청록, 5 흰색), 행은 방향(0 +u, 1 -u, 2 +v, 3 -v)
function car(u, v, column, row, w = 27) {
  const [x, y] = P(u, v);
  softShade(x + 2, y + 1, w * .5, .26);
  ctx.save();
  if (cityFade) ctx.filter = `saturate(${1 - cityFade})`;
  carSprite(ctx, column, row, x, y, w);
  ctx.restore();
}
function carSprite(g, column, row, x, y, w) {
  const h = w * .75;
  g.drawImage(cars, column * 120, row * 90, 120, 90, x - w / 2, y - h * .62, w, h);
}
const parked = (u, v, column, row) => ({depth: u + v, draw: () => car(u, v, column, row, 25)});
const prop = (u, v, draw) => ({depth: u + v, draw});

function lotGround(u0, v0, u1, v1) {
  slab([u0, v0, u1, v1], '#c6ccda', '#bcc3d3');
}

const vacant = {
  start: {
    ground() {
      lotGround(...plotRect('start', 0));
      flat(() => {
        ctx.translate(-2, -2);
        for (let u = 46; u <= 74; u += 13) { line(u, -36, u, -17, C.paint, 1); line(u, -5, u, 13, C.paint, 1); }
        line(46, -17, 75, -17, C.paint, 1);
      });
    },
    objects: () => [parked(54, -27, 5, 2), parked(70, 5, 1, 3)],
  },
  east: {
    ground() { lotGround(...plotRect('east', 0)); },
    objects: () => [parked(113, -27, 2, 2), parked(131, 5, 5, 3), prop(147, -4, planter(142, -36, 148, 13))],
  },
  westMid: {
    ground() {
      const rect = plotRect('westMid', 0);
      slab(rect, C.paving, '#c9cfdc');
      flat(() => { ctx.translate(-2, -2); joints(rect, 9.3, '#dde1ea', .7); });
    },
    objects: () => [
      prop(-51, -26, kiosk(-61, -34, -40, -17)), prop(-34, -27, planter(-44, -34, -26, -28)),
      prop(-34, -6, bench(-46, -8, -32, -4)), prop(-58, 4, planter(-61, -2, -55, 12)), prop(-38, 7, bench(-46, 5, -32, 9)),
    ],
  },
  west: {
    ground() {
      const rect = plotRect('west', 0);
      slab(rect, '#d9e0e2', '#c2cad2');
      flat(() => {
        ctx.translate(-2, -2);
        area(-134, -32, -101, 9, '#b9cac4');
        area(-118, -40, -110, 17, C.paving);
        area(rect[0], -15, rect[2], -8, C.paving);
      });
    },
    objects: () => [prop(-127, -27, planter(-138, -36, -120, -29)), prop(-110, 9, planter(-119, 7, -101, 13)), prop(-109, -26, bench(-116, -28, -102, -24)), prop(-130, 3, bench(-134, -2, -130, 11))],
  },
  frontWest: {
    ground() {
      const rect = plotRect('frontWest', 0);
      slab(rect, C.paving, '#c9cfdc');
      flat(() => {
        ctx.translate(-2, -2);
        joints(rect, 8, '#dde1ea', .6);
        area(-57, 81, -37, 128, '#b9cac4');
        area(-29, 81, -15, 106, '#bccdc6');
      });
    },
    objects: () => [prop(-21, 120, kiosk(-30, 112, -13, 132)), prop(-47, 95, planter(-54, 87, -41, 104)), prop(-47, 123, bench(-50, 116, -44, 130)), prop(-20, 92, planter(-26, 86, -16, 98))],
  },
};

/* ---------- 현금 광장: 보유 건물이 아닌 자리. 바닥의 고리가 총자산 중 현금 비율이다 ---------- */

function basin({u, v, r, ring}) {
  const disc = (radius, fill) => { ctx.beginPath(); ctx.arc(u, v, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
  disc(r + 2.4, '#c3c9d8');
  disc(r + 1, '#ffffff');
  disc(r - 1.2, '#eef0f5');
  const arc = (from, to, color, width) => { ctx.beginPath(); ctx.arc(u, v, ring, from, to); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };
  arc(0, Math.PI * 2, '#d3d8e5', 2.8);
  // 위쪽(화면 12시)부터 시계 방향. 단계 비교 중에는 금액이 없어 비워 둔다.
  if (cashShare != null) {
    const start = Math.PI * 1.25;
    arc(start, start + Math.PI * 2 * cashShare, C.cash, 2.8);
  }
  disc(ring - 6, '#a5afbe');
  ctx.translate(-4, -4);
  disc(ring - 6, '#f9fbff');
  disc(ring - 9, '#78b9cf');
  disc(ring - 11, '#b6e0ea');
  arc(Math.PI * .17, Math.PI * .83, '#f1fcff', 1.25);
  arc(Math.PI * 1.2, Math.PI * 1.62, '#e5f7fa', 1);
}

function plazaGround() {
  if (districts) return flat(hubGround);
  const {rect} = PLAZA;
  slab(rect, C.paving, '#c4cad9');
  flat(() => {
    ctx.translate(-2, -2);
    joints(rect, 9.5, '#dfe2ea', .6);
    basin(PLAZA);
  });
}

// 내 마을의 원형 광장은 바닥과 현금 비중 고리를 그려요. 분수와 동전은 건물과 같은 깊이 순서에 놓아요.
function hubGround() {
  const {u, v, island, ring} = HUB;
  const disc = (radius, fill) => { ctx.beginPath(); ctx.arc(u, v, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
  disc(island, C.kerbShade);
  disc(island - 1, C.kerb);
  disc(island - 2.6, '#ece6d3');
  for (let i = 0; i < 24; i++) {
    const t = i * Math.PI / 12;
    line(u + Math.cos(t) * (ring + 2.5), v + Math.sin(t) * (ring + 2.5), u + Math.cos(t) * (island - 2.6), v + Math.sin(t) * (island - 2.6), '#d3cab0', .8);
  }
  const arc = (from, to, color) => { ctx.beginPath(); ctx.arc(u, v, ring, from, to); ctx.strokeStyle = color; ctx.lineWidth = 3.2; ctx.stroke(); };
  arc(0, Math.PI * 2, '#d8d3c2');
  // 위쪽(화면 12시)부터 시계 방향의 분홍 고리가 총자산 중 현금 비율이에요.
  if (cashShare != null) arc(Math.PI * 1.25, Math.PI * (1.25 + 2 * cashShare), C.cash);
}

function fountainJets() {
  const [x, y] = P(PLAZA.u, PLAZA.v, 6);
  oval(x, y, 6, 3, '#edf5fa');
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 1);
  ctx.quadraticCurveTo(x - 8, y - 16, x, y - 5);
  ctx.quadraticCurveTo(x + 8, y - 16, x + 12, y + 1);
  ctx.moveTo(x, y - 1);
  ctx.lineTo(x, y - 18);
  ctx.strokeStyle = '#72b4cf';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.strokeStyle = '#eafaff';
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

/* ---------- 분수 광장 ---------- */

const cashLevel = amount => amount >= 2_000_000 ? 3 : amount >= 500_000 ? 2 : 1;
const HUB_FRAME_TOP = -89;
const FOUNTAINS = {
  1: {pool: {radius: 18.75, rim: 21.9, height: 7.85},
    bowl: {radius: 6.35, rim: 9.55, height: 26.5, petals: 6}, joints: 10, apron: 26.55},
  2: {pool: {radius: 21.7, rim: 25.05, height: 9.45},
    bowl: {radius: 8.2, rim: 11.7, height: 34.6, petals: 8}, joints: 12},
  3: {pool: {radius: 28.8, rim: 32.55, height: 13.2},
    bowl: {radius: 14.1, rim: 18.15, height: 48, petals: 10},
    crown: {radius: 6.1, rim: 9.15, height: 69, petals: 6}, joints: 18},
};
const FOUNTAIN_STONE = ['#dad8ce', '#b6b8b1', '#949c98', '#f1eee2'];
const FOUNTAIN_TRIM = ['#e3e1d6', '#c8cac0', '#a4aea6', '#fbf7ea'];
const FOUNTAIN_PETALS = ['#b8c1bc', '#9ba9a7', '#708789', '#e7eddf'];
const BOWL_WATER = ['#33799e', '#4aa6ce', '#7bc8df'];
const UNDERWATER_PILES = [
  {x: -.47, y: .45, counts: [2, 5, 7]},
  {x: .42, y: .36, counts: [1, 4, 7]},
  {x: -.05, y: .66, counts: [0, 3, 8]},
  {x: -.66, y: -.17, counts: [0, 2, 5]},
  {x: .65, y: -.2, counts: [0, 0, 6]},
  {x: .17, y: -.52, counts: [0, 0, 4]},
];
const COIN_OFFSETS = [
  [0, 0, 0], [3.15, .85, 0], [-2.7, 1.55, 0], [1.7, -1.35, 1],
  [-1.45, -.9, 1], [-4.55, -.05, 0], [.1, .55, 2], [4.5, -.75, 0],
];
const PLAZA_COIN_PILES = [
  [[.81, 2, .7]],
  [[.47, 3, .6], [1.18, 2, -.8], [2.39, 6, .4]],
  [[.32, 6, -.55], [.62, 2, .16], [1.09, 8, -.8], [1.94, 4, .25], [2.58, 7, -.65], [2.86, 2, .15]],
];

function plazaCoinPiles(night = false) {
  if (!coinTier) return;
  const {pool, apron} = FOUNTAINS[coinTier];
  for (const [angle, count, inset] of PLAZA_COIN_PILES[coinTier - 1]) {
    const radius = (apron ?? pool.rim) + (coinTier === 3 ? 2.7 : 3.6) + inset;
    const [x, y] = fountainPoint(radius, angle, 0);
    if (!night) softShade(x, y + .8, 3.2 + count * .36, .23);
    const random = seeded(Math.round(angle * 1307));
    const coins = COIN_OFFSETS.slice(0, count).map(([along, across, stack]) => {
      const offset = (random() - .5) * 1.8;
      const [cx, cy] = fountainPoint(radius + across * .49, angle + (along + offset) / (radius * 1.4), .9 + stack * 1.65);
      return {cx, cy, size: 2.05 + random() * .75, tilt: .9 + random() * .46, stack};
    }).sort((a, b) => a.stack - b.stack || a.cy - b.cy);
    for (const {cx, cy, size, tilt} of coins) {
      oval(cx, cy + .78, size, tilt, night ? '#55493c' : '#906137');
      oval(cx, cy, size, tilt, night ? '#8f7850' : '#dfad42');
      oval(cx - .19, cy - .18, size * .68, tilt * .65, night ? '#a58d62' : '#ffe192');
    }
  }
}

function stoneBasin(radius, base, rim, colors) {
  const rx = radius * Math.SQRT2, ry = radius / Math.SQRT2;
  const side = ctx.createLinearGradient(-rx, 0, rx, 0);
  side.addColorStop(0, colors[0]);
  side.addColorStop(.52, colors[1]);
  side.addColorStop(1, colors[2]);
  ctx.beginPath();
  ctx.ellipse(0, -base, rx, ry, 0, 0, Math.PI);
  ctx.ellipse(0, -rim, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = side;
  ctx.fill();
  oval(0, -rim, rx, ry, colors[3]);
}

function waterPath(g, {radius, height}) {
  g.beginPath();
  g.ellipse(0, -height, radius * Math.SQRT2 - 1, radius / Math.SQRT2 - .8, 0, 0, Math.PI * 2);
}

function underwaterCoins(pool) {
  const {radius, height} = pool;
  ctx.save();
  waterPath(ctx, pool);
  ctx.clip();
  for (const {x, y, counts} of UNDERWATER_PILES) {
    const count = counts[coinTier - 1];
    if (!count) continue;
    const cx = x * radius * Math.SQRT2, cy = -height + y * radius / Math.SQRT2;
    const size = coinTier === 1 ? .85 : 1;
    for (const [dx, dy, stack] of COIN_OFFSETS.slice(0, count)) {
      const x = cx + dx * size, y = cy + (dy - stack * .84) * size;
      oval(x, y + .55 * size, 2.52 * size, 1.26 * size, '#7c866b');
      oval(x, y, 2.52 * size, 1.26 * size, '#d5c184');
      oval(x - .15, y - .16, 1.73 * size, .78 * size, '#ebdca0');
    }
  }
  waterPath(ctx, pool);
  ctx.fillStyle = '#66bcc126';
  ctx.fill();
  ctx.restore();
}

function fountainWater(pool, bottom) {
  const {radius, height: h} = pool;
  const rx = radius * Math.SQRT2, ry = radius / Math.SQRT2;
  const water = ctx.createLinearGradient(0, -h - ry, 0, -h + ry);
  water.addColorStop(0, bottom ? '#2985ad' : BOWL_WATER[0]);
  water.addColorStop(.47, bottom ? '#52b3cd' : BOWL_WATER[1]);
  water.addColorStop(1, bottom ? '#94d2dc' : BOWL_WATER[2]);
  oval(0, -h, rx, ry, '#73969b');
  waterPath(ctx, pool);
  ctx.fillStyle = water;
  ctx.fill();
  if (bottom && coinTier) underwaterCoins(pool);

  ctx.beginPath();
  ctx.ellipse(-.6, -h - .1, rx - 2.7, ry - 1.8, 0, .11 * Math.PI, .83 * Math.PI);
  ctx.strokeStyle = '#e8faf3';
  ctx.lineWidth = .9;
  ctx.stroke();
}

function fountainPoint(radius, angle, height) {
  return [Math.cos(angle) * radius * Math.SQRT2,
    -height + Math.sin(angle) * radius / Math.SQRT2];
}

function fountainSpills({pool, bowl}, widthScale = 1) {
  const step = Math.PI * 2 / bowl.petals;
  const reach = Math.min(pool.radius - 2.1, bowl.rim + .62);
  return Array.from({length: bowl.petals / 2 + 1}, (_, i) => {
    const angle = step * i;
    const inlet = fountainPoint(bowl.radius - 1.65, angle, bowl.height);
    const lip = fountainPoint(bowl.rim - .06, angle, bowl.height - .05);
    const land = fountainPoint(reach, angle, pool.height);
    const shoulder = fountainPoint(bowl.rim + 1.46, angle, bowl.height - 3.7);
    const reachLip = fountainPoint(bowl.radius + .67, angle, bowl.height + .06);
    // Matching tangents let one ribbon roll over the lip without breaking there.
    const bendOver = [lip[0] - (shoulder[0] - lip[0]) * .51, lip[1] - (shoulder[1] - lip[1]) * .51];
    const tip = [land[0], land[1] - (land[1] - lip[1]) * .33];
    const reachLength = Math.hypot(lip[0] - inlet[0], lip[1] - inlet[1]);
    const fallLength = Math.hypot(land[0] - lip[0], land[1] - lip[1]);
    return {feed: [inlet, reachLip, bendOver, lip], fall: [lip, shoulder, tip, land],
      feedShare: reachLength / (reachLength + fallLength), width: (3.22 + bowl.radius * .085 + (i % 2) * .26) * widthScale};
  });
}

function spillPoint({feed, fall, feedShare}, progress) {
  const feeding = progress < feedShare;
  const t = feeding ? progress / feedShare : (progress - feedShare) / (1 - feedShare);
  const a = 1 - t;
  const [from, first, second, to] = feeding ? feed : fall;
  return [
    from[0] * a ** 3 + 3 * first[0] * a * a * t + 3 * second[0] * a * t * t + to[0] * t ** 3,
    from[1] * a ** 3 + 3 * first[1] * a * a * t + 3 * second[1] * a * t * t + to[1] * t ** 3,
  ];
}

function surfaceGlint(g, spill, from, to) {
  g.beginPath();
  g.moveTo(...spillPoint(spill, from));
  g.lineTo(...spillPoint(spill, (from + to) / 2));
  g.lineTo(...spillPoint(spill, to));
  g.stroke();
}

function flowerPetal(bowl, angle, front) {
  const {rim, height, petals} = bowl;
  const half = Math.PI / petals;
  const a = fountainPoint(rim * .94, angle - half * .91, height - .15);
  const b = fountainPoint(rim * .94, angle + half * .91, height - .15);
  const tip = fountainPoint(rim * .99, angle, height + rim * .195);
  const shoulderA = fountainPoint(rim * 1.01, angle - half * .57, height + rim * .21);
  const shoulderB = fountainPoint(rim * 1.01, angle + half * .57, height + rim * .21);
  const heel = fountainPoint(rim * .77, angle, height - rim * .41);
  const face = ctx.createLinearGradient(tip[0], tip[1], heel[0], heel[1]);
  face.addColorStop(0, front ? '#edf2e1' : '#dfebdf');
  face.addColorStop(.38, front ? '#c5d5cc' : '#a7c4c4');
  face.addColorStop(1, front ? '#90a9a9' : '#789caa');
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.quadraticCurveTo(...shoulderA, ...tip);
  ctx.quadraticCurveTo(...shoulderB, ...b);
  ctx.quadraticCurveTo(...heel, ...a);
  ctx.closePath();
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = '#f2f5e856';
  ctx.lineWidth = .64;
  ctx.stroke();
}

function fountainFlower(bowl, finial = true) {
  const {rim, height, petals} = bowl;
  const angles = Array.from({length: petals}, (_, i) => (i + .5) * Math.PI * 2 / petals);
  stoneBasin(rim * .76, height - rim * .51, height - 2.1, FOUNTAIN_PETALS);
  stoneBasin(rim, height - 2.5, height, FOUNTAIN_PETALS);
  angles.filter(angle => angle > Math.PI).forEach(angle => flowerPetal(bowl, angle, false));
  fountainWater(bowl, false);
  angles.filter(angle => angle < Math.PI).forEach(angle => flowerPetal(bowl, angle, true));

  if (!finial) return;
  const sphere = rim * .265, center = -height - sphere * 1.94;
  stoneBasin(rim * .38, height - .15, height + rim * .11, FOUNTAIN_TRIM);
  stoneBasin(rim * .28, height + rim * .10, height + rim * .29, FOUNTAIN_STONE);
  const light = ctx.createRadialGradient(-sphere * .37, center - sphere * .42, .18, 0, center, sphere * 1.1);
  light.addColorStop(0, '#fff9dd');
  light.addColorStop(.36, '#ebeed9');
  light.addColorStop(.75, '#b6c2b9');
  light.addColorStop(1, '#79929a');
  oval(0, center + .67, sphere * 1.05, sphere * .98, '#6e8992');
  oval(0, center, sphere, sphere * .97, light);
  oval(-sphere * .32, center - sphere * .37, sphere * .32, sphere * .18, '#fcfce480');
}

function fountainBase(pool, joints) {
  const {rim, radius, height} = pool;
  stoneBasin(rim + .55, 0, 2.4, FOUNTAIN_STONE);
  stoneBasin(rim - .65, 2.4, height - .5, FOUNTAIN_STONE);
  stoneBasin(rim, height - 2, height, FOUNTAIN_TRIM);
  fountainWater(pool, true);
  for (let i = 0; i < joints; i++) {
    const angle = i * Math.PI * 2 / joints;
    seg(fountainPoint(radius + .8, angle, height), fountainPoint(rim - .4, angle, height), '#d0d1c6', .55);
  }
}

function spillRibbon(spill, width, bias) {
  const left = [], right = [];
  const steps = [...Array.from({length: 8}, (_, i) => i * spill.feedShare / 8),
    ...Array.from({length: 17}, (_, i) => spill.feedShare + i * (1 - spill.feedShare) / 16)];
  for (const t of steps) {
    const [x, y] = spillPoint(spill, t);
    const from = spillPoint(spill, Math.max(0, t - .015));
    const into = spillPoint(spill, Math.min(1, t + .015));
    const dx = into[0] - from[0], dy = into[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const edge = Math.sin(t * Math.PI * 3) * Math.sin(t * Math.PI) * .17;
    const fan = width * (.48 + .43 * t ** 1.36) / 2;
    const offset = (bias + edge) * t;
    left.push([x - dy / length * (fan + offset), y + dx / length * (fan + offset)]);
    right.push([x + dy / length * (fan - offset), y - dx / length * (fan - offset)]);
  }
  return [...left, ...right.reverse()];
}

function drawFlowerSpills({pool, bowl}, spills) {
  ctx.save();
  waterPath(ctx, pool);
  ctx.clip();
  for (const {fall, width} of spills) {
    const [x, y] = fall[3];
    oval(x, y + .38, width * .78, width * .22, '#b4e7ed87');
    oval(x + .3, y - .08, width * .38, width * .11, '#edfdf79a');
  }
  ctx.restore();

  for (const spill of spills) {
    const {feed, fall, width} = spill, [inlet] = feed;
    const ry = bowl.radius / Math.SQRT2;
    const place = Math.max(0, Math.min(1, (inlet[1] + bowl.height + ry) / (2 * ry)));
    const sharedTint = place < .47
      ? mix(BOWL_WATER[0], BOWL_WATER[1], place / .47)
      : mix(BOWL_WATER[1], BOWL_WATER[2], (place - .47) / .53);
    const water = ctx.createLinearGradient(inlet[0], inlet[1], fall[3][0], fall[3][1]);
    water.addColorStop(0, sharedTint);
    water.addColorStop(.16, mix(sharedTint, '#71c5db', .42));
    water.addColorStop(.38, '#75c4d6bb');
    water.addColorStop(.74, '#59adbf9e');
    water.addColorStop(1, '#8ed4dfae');
    const glint = ctx.createLinearGradient(inlet[0], inlet[1], fall[3][0], fall[3][1]);
    glint.addColorStop(0, '#e6fcf500');
    glint.addColorStop(.15, '#e6fcf531');
    glint.addColorStop(.38, '#e6fcf588');
    glint.addColorStop(1, '#e6fcf55e');
    const ribbonWidth = width * 1.2;
    poly(spillRibbon(spill, ribbonWidth, 0), water);
    poly(spillRibbon(spill, ribbonWidth * .25, ribbonWidth * -.085), glint);
  }
}

function hubFountainPlaza() {
  const model = FOUNTAINS[coinTier ?? 1], {pool, bowl, crown, apron, joints} = model;
  const [x, y] = P(HUB.u, HUB.v);
  ctx.save();
  ctx.translate(x, y);

  softShade(2.5, 3, (apron ?? pool.rim) * 1.48, .17);
  if (apron) {
    stoneBasin(apron, 0, 1.65, ['#cfc7b6', '#c4bcaa', '#b1ac9f', '#e0d9c8']);
    for (let i = 0; i < 14; i++) {
      const angle = (i + .5) * Math.PI / 7;
      seg(fountainPoint(pool.rim + .7, angle, 1.65), fountainPoint(apron - .43, angle, 1.65), '#c4bba8', .62);
    }
  }
  fountainBase(pool, joints);
  if (crown) {
    // Beaded carving along the front wall keeps the large basin readable at village scale.
    for (let i = 1; i < joints; i++) {
      const [x, y] = fountainPoint(pool.rim - .55, Math.PI * i / joints, pool.height - 5.1);
      oval(x, y, 1.3, 1.45, '#9aa39d');
      oval(x - .2, y - .38, .87, .93, '#e0ddd0');
    }
  }

  const stem = bowl.rim * .37;
  oval(1, -pool.height + .75, stem * 2.55, stem * .97, '#277ea078');
  stoneBasin(stem * 1.5, pool.height - 1.15, pool.height + 2.9, FOUNTAIN_STONE);
  stoneBasin(stem * 1.14, pool.height + 2.9, pool.height + 4.8, FOUNTAIN_TRIM);
  stoneBasin(stem * .86, pool.height + 4.8, bowl.height - 6.25, FOUNTAIN_STONE);
  stoneBasin(stem * 1.2, bowl.height - 7, bowl.height - 4.35, FOUNTAIN_TRIM);
  fountainFlower(bowl, !crown);
  if (crown) {
    stoneBasin(4.6, bowl.height - .4, bowl.height + 2.4, FOUNTAIN_TRIM);
    stoneBasin(3.1, bowl.height + 2.4, crown.height - 5, FOUNTAIN_STONE);
    fountainFlower(crown);
    const upper = {pool: bowl, bowl: crown};
    drawFlowerSpills(upper, fountainSpills(upper, .74));
  }
  drawFlowerSpills(model, fountainSpills(model));
  plazaCoinPiles();
  ctx.restore();
}

function animateWaterHighlights(g, pool, spills, time) {
  g.save();
  g.lineCap = 'round';
  spills.forEach((spill, i) => {
    const {fall, width} = spill;
    g.strokeStyle = '#e7fcf8';
    for (let n = 0; n < 2; n++) {
      const phase = (time * 1.06 + i * .193 + n * .49) % 1;
      const t = phase * (.76 + .24 * phase);
      g.globalAlpha = .53 * Math.sin(phase * Math.PI);
      g.lineWidth = .48 + t * .33;
      surfaceGlint(g, spill, t, Math.min(1, t + .125));
    }

    const [x, y] = fall[3], splash = (time * .91 + i * .26) % 1;
    g.save();
    waterPath(g, pool);
    g.clip();
    g.strokeStyle = '#e3f9ff';
    g.lineWidth = .55;
    g.globalAlpha = (1 - splash) * .52;
    g.beginPath();
    g.ellipse(x, y, width * (.36 + splash * .58), width * (.11 + splash * .20), 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  });
  g.restore();
}

// A coin disappears below the surface before its ripple widens away.
function paintCoinToss(g, pool, progress, night) {
  const rx = pool.radius * Math.SQRT2, ry = pool.radius / Math.SQRT2;
  const landingX = rx * .46, landingY = -pool.height + ry * .71;
  const flightEnd = .63;
  if (progress < flightEnd) {
    const t = progress / flightEnd, fromX = pool.rim * Math.SQRT2 - 1;
    const x = fromX + (landingX - fromX) * t;
    const y = 6 + (landingY - 6) * t - 52 * t * (1 - t);
    g.globalAlpha = Math.min(1, t * 8);
    g.beginPath();
    g.ellipse(x, y, 1.04 + 1.6 * Math.abs(Math.cos(t * Math.PI * 2)), 2.95, -.31, 0, Math.PI * 2);
    g.fillStyle = night ? '#b09a72' : '#ead299';
    g.fill();
    g.strokeStyle = night ? '#756347' : '#a47b46';
    g.lineWidth = .77;
    g.stroke();
    g.globalAlpha = 1;
    return;
  }

  const t = (progress - flightEnd) / (1 - flightEnd);
  g.save();
  waterPath(g, pool);
  g.clip();
  g.globalAlpha = (1 - t) * .92;
  g.beginPath();
  g.ellipse(landingX, landingY, 1.9 + t * 5.6, .77 + t * 2.1, 0, 0, Math.PI * 2);
  g.strokeStyle = '#f3fffc';
  g.lineWidth = .85;
  g.stroke();
  g.restore();
}

function villageOverlay(name, left, top, width, height) {
  const base = canvas;
  const [hubX, hubY] = P(HUB.u, HUB.v);
  const unit = camera.zoom * viewport.scale;
  const layer = document.createElement('canvas');
  layer.className = name;
  layer.setAttribute('aria-hidden', 'true');
  layer.width = Math.ceil(width * unit * base.width / viewport.width);
  layer.height = Math.ceil(height * unit * base.height / viewport.height);
  Object.assign(layer.style, {
    right: 'auto', bottom: 'auto',
    left: `${(viewport.x + (camera.x + (hubX + left) * camera.zoom) * viewport.scale) / viewport.width * 100}%`,
    top: `${(viewport.y + (camera.y + (hubY + top) * camera.zoom) * viewport.scale) / viewport.height * 100}%`,
    width: `${width * unit / viewport.width * 100}%`, height: `${height * unit / viewport.height * 100}%`,
  });
  const g = layer.getContext('2d');
  const pixelX = layer.width / width, pixelY = layer.height / height;
  const local = target => target.setTransform(pixelX, 0, 0, pixelY, -left * pixelX, -top * pixelY);
  const world = target => {
    local(target);
    target.translate(-hubX, -hubY);
  };
  return {layer, g, local, world};
}

function animateFountain(objects, night) {
  const base = canvas;
  base.parentElement?.querySelector(':scope > canvas.vfx')?.remove();
  if (!districts || selected) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const model = FOUNTAINS[coinTier ?? 1], spills = fountainSpills(model);
  const upper = model.crown && fountainSpills({pool: model.bowl, bowl: model.crown}, .74);
  const hasCoins = !!coinTier;
  const {layer, g, local, world} = villageOverlay('vfx', -51, -83, 105, 104);
  if (night) layer.style.opacity = '.65';
  const mask = document.createElement('canvas');
  mask.width = layer.width;
  mask.height = layer.height;
  const m = mask.getContext('2d');
  onto(m, () => {
    world(m);
    objects.slice(objects.findIndex(item => item.plaza) + 1).forEach(item => item.draw());
  });

  // Only the small overlay is repainted, even when the preview batches browser frames.
  let start;
  const tick = () => {
    if (!layer.isConnected) return;
    g.resetTransform();
    g.clearRect(0, 0, layer.width, layer.height);
    if (motion.matches || document.hidden) {
      start = undefined;
      setTimeout(tick, 500);
      return;
    }
    const now = performance.now();
    start ??= now;
    const time = (now - start) / 1000;
    g.globalCompositeOperation = 'source-over';
    local(g);
    animateWaterHighlights(g, model.pool, spills, time);
    if (upper) animateWaterHighlights(g, model.bowl, upper, time);
    const toss = (time - 2) % 9;
    if (hasCoins && toss >= 0 && toss < .83) paintCoinToss(g, model.pool, toss / .83, night);
    g.resetTransform();
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(mask, 0, 0);
    setTimeout(tick, 34);
  };
  base.after(layer);
  tick();
}

const plazaObjects = () => (districts ? [prop(HUB.u, HUB.v, hubFountainPlaza)] : [
  prop(PLAZA.u, PLAZA.v, fountainJets),
  prop(104, 87, planter(99, 77, 106, 93)),
  prop(160, 80, planter(150, 76, 168, 82)),
  prop(103, 155, bench(100, 147, 105, 163)),
]).map(item => ({...item, plaza: true}));

/* ---------- 거리: 차량, 보도 소품, 신호등 하나 ---------- */

const sidewalkProps = [
  bench(25, 56, 37, 60),
  planter(-38, -51, -30, -45),
  () => {
    cast(25, -153, 28, -150, 4, .08);
    box(25, -153, 28, -150, 0, 4.8, ['#8e99ae', '#79869c', '#c3cad7']);
  },
];

const traffic = () => (districts ? [] : [
  parked(47, MAIN.v - 5.4, 5, 1),               // 신호에 멈춘 차
  parked(-122, MAIN.v + 5.4, 2, 0),
]);

// 분수의 은은한 푸른 빛
function waterGlow(x, y, rx, ry, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, `rgba(166, 228, 255, ${opacity})`);
  glow.addColorStop(1, '#a6e4ff00');
  oval(0, 0, 1, 1, glow);
  ctx.restore();
}

function lampGlow(x, y, rx, ry, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, `rgba(255, 227, 157, ${opacity})`);
  glow.addColorStop(1, '#ffe39d00');
  oval(0, 0, 1, 1, glow);
  ctx.restore();
}

// 밤에는 건물마다 가로등처럼 은은하게 빛나요. 건물 그림을 따뜻한 빛으로 한 번 더 얹고, 둘레와 바닥에 빛을 번지게 해요.
const lightLayer = document.createElement('canvas');
// 건물 그림에 따뜻한 빛깔을 입힌 것을 칸·단계마다 한 번만 만들어 둬요.
const warmSprites = new Map();
function warmSprite(column, level) {
  const key = column * 4 + level;
  if (!warmSprites.has(key) && atlas.naturalWidth && column < 9) {
    const [l, t, r, b] = BOUNDS[column][level - 1];
    const layer = Object.assign(document.createElement('canvas'), {width: r - l, height: b - t});
    const g = layer.getContext('2d');
    g.drawImage(atlas, column * ATLAS.cellW + l, (level - 1) * ATLAS.cellH + t, r - l, b - t, 0, 0, r - l, b - t);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(22, 30, 70, .3)';
    g.fillRect(0, 0, r - l, b - t);
    g.fillStyle = 'rgba(255, 190, 110, .2)';
    g.fillRect(0, 0, r - l, b - t);
    warmSprites.set(key, layer);
  }
  return warmSprites.get(column * 4 + level);
}

function glowBuilding(stock) {
  if (stock.house) return;
  const s = spriteRect(stock);
  const size = stock.size ?? 1;
  const [gx, gy] = P(...buildingAnchor(stock), 2);
  // 바닥에 번지는 빛, 건물 둘레의 빛
  lampGlow(gx, gy + 1, FOOT * 1.1 * size, FOOT * .54 * size, .4);
  lampGlow(s.x + s.w / 2, s.y + s.h * .6, s.w * .85, s.h * .62, .24);
  // 부서진 건물은 멀쩡한 그림으로 덮지 않고 파손된 모습을 밝혀 다시 그려요.
  if (stock.damage || damageFrame(stock)?.image.naturalWidth) {
    ctx.save();
    ctx.filter = 'sepia(.16) brightness(.9)';
    building(stock, false);
    ctx.restore();
    return;
  }
  // 건물 그림은 반투명하게 덧씌우지 않고, 따뜻한 빛을 머금은 불투명한 그림으로 다시 그려요.
  const warm = warmSprite(stock.atlas, levelFor(stock));
  if (warm) ctx.drawImage(warm, s.x, s.y, s.w, s.h);
}

function glowFountain(item) {
  const [x, y] = P(HUB.u, HUB.v);
  waterGlow(x, y - 2, HUB.ring * 1.7, HUB.ring * .85, .24);
  waterGlow(x, y - 20, 22, 20, .2);
  // 분수 자체는 불투명하게, 밤빛에 맞춰 살짝만 밝혀 다시 그려요.
  paintToned('brightness(.82) saturate(1.1)', itemBounds(item), () => item.draw());
}

// ctx.filter를 켠 채 그리면 그리기 명령마다 캔버스 전체를 다시 합성해 몇 초씩 멈춰요.
// 작은 판에 필터 없이 그린 뒤 필터는 한 번만 걸어요.
const toned = document.createElement('canvas');
function paintToned(filter, bounds, paint) {
  const {a, d, e, f} = ctx.getTransform();
  const x = Math.floor(bounds.x * a + e), y = Math.floor(bounds.y * d + f);
  toned.width = Math.ceil(bounds.w * a) + 1;
  toned.height = Math.ceil(bounds.h * d) + 1;
  onto(toned.getContext('2d'), () => { ctx.setTransform(a, 0, 0, d, e - x, f - y); paint(); });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = filter;
  ctx.drawImage(toned, x, y);
  ctx.restore();
}

// 물체 하나가 차지하는 범위(넉넉히 잡아요). 범위를 모르는 물체는 캔버스 전체를 써요.
function itemBounds(item) {
  if (item.stock) {
    const {x, y, w, h} = spriteRect(item.stock);
    return {x: x - w / 2, y: y - h / 4, w: w * 2, h: h * 1.6};
  }
  if (item.scenery) {
    const [x, y] = P(item.scenery.u, item.scenery.v);
    return {x: x - 24, y: y - 44, w: 48, h: 60};
  }
  if (item.plaza) {
    const [x, y] = P(HUB.u, HUB.v);
    return {x: x - 72, y: y - 100, w: 144, h: 144};
  }
}

// 뒤 건물의 빛이 앞 건물·나무를 뚫고 나오지 않도록, 깊이 순서대로 빛을 그리고 뒤따르는 물체로 지워요.
function paintNightGlow(objects) {
  lightLayer.width = canvas.width;
  lightLayer.height = canvas.height;
  onto(lightLayer.getContext('2d'), () => {
    worldTransform();
    for (const item of objects) {
      ctx.globalCompositeOperation = 'destination-out';
      item.draw();
      ctx.globalCompositeOperation = 'source-over';
      if (item.stock) glowBuilding(item.stock);
      else if (item.draw === hubFountainPlaza) glowFountain(item);
      else if (item.scenery?.kind === 'lamp') {
        const [x, y] = P(item.scenery.u, item.scenery.v, 20.5);
        lampGlow(x, y, 10, 9.2, .47);
        oval(x, y, 2.8, 2.8, '#ffedbb');
      }
    }
  });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(lightLayer, 0, 0);
  ctx.restore();
}

function lightVillageAtNight(objects) {
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#7495c4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#1724472c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();

  if (objects) paintNightGlow(objects);
  ctx.save();
  ctx.translate(...P(HUB.u, HUB.v));
  plazaCoinPiles(true);
  ctx.restore();
}

function headlight(g, u, v, du, dv) {
  const roadPoint = (ahead, aside) => P(u + du * ahead - dv * aside, v + dv * ahead + du * aside, .24);
  const front = roadPoint(4.4, 0), far = roadPoint(15, 0);
  const beam = g.createLinearGradient(...front, ...far);
  beam.addColorStop(0, '#fff0b86b');
  beam.addColorStop(.44, '#ffe6a833');
  beam.addColorStop(1, '#ffe6a800');
  g.beginPath();
  g.moveTo(...roadPoint(4, -1.25));
  g.lineTo(...roadPoint(15, -2.45));
  g.quadraticCurveTo(...roadPoint(17, 0), ...roadPoint(15, 2.45));
  g.lineTo(...roadPoint(4, 1.25));
  g.fillStyle = beam;
  g.fill();
}

const TRAFFIC_RADIUS = HUB.loop + 2.1;
const TRAFFIC_TURN = .16;

function avenueApproach(angle, direction, leaving, rounds) {
  const u = Math.sign(Math.cos(angle)), v = Math.sign(Math.sin(angle));
  const axis = u === v * direction ? 0 : 1;
  const signs = [u, v], sign = signs[axis], cross = 1 - axis;
  const center = signs.map(s => s * HUB.half);
  const fork = center.map((value, i) => i === axis ? sign * FORK : value);
  const neck = signs.map(s => s * HUB.loop / Math.SQRT2);
  const side = (axis ? -sign : sign) * (leaving ? -1 : 1);
  const straight = [];
  for (let d = 232; d >= FORK; d -= 2) {
    const position = center.slice();
    position[axis] = sign * d;
    for (const {u, v} of rounds) {
      const point = [u, v];
      const gap = Math.abs(point[axis] - position[axis]);
      if (point[cross] === center[cross] && gap < 12) position[cross] += side * 7.1 * Math.cos(gap * Math.PI / 24) ** 2;
    }
    position[cross] += side * 2.1;
    straight.push(position);
  }
  const curve = t => fork.map((value, i) => (1 - t) ** 2 * value + 2 * (1 - t) * t * center[i] + t ** 2 * neck[i] + (i === cross ? side * 2.1 * (1 - t) : 0));
  const merge = Array.from({length: 10}, (_, i) => curve((i + 1) * .076));
  const from = merge.at(-1), previous = merge.at(-2);
  const a = angle + direction * TRAFFIC_TURN;
  const to = [Math.cos(a) * TRAFFIC_RADIUS, Math.sin(a) * TRAFFIC_RADIUS];
  const control1 = from.map((x, i) => x + (x - previous[i]) * 3);
  const control2 = [to[0] + Math.sin(a) * direction * 4.8, to[1] - Math.cos(a) * direction * 4.8];
  const turn = Array.from({length: 10}, (_, i) => {
    const t = (i + 1) / 10, k = 1 - t;
    return from.map((x, j) => x * k ** 3 + 3 * control1[j] * k ** 2 * t + 3 * control2[j] * k * t ** 2 + to[j] * t ** 3);
  });
  const points = [...straight, ...merge, ...turn];
  return leaving ? points.reverse() : points;
}

function trafficRoute(start, rounds) {
  const end = start + Math.PI / 2;
  const arc = Array.from({length: 29}, (_, i) => {
    const a = start + TRAFFIC_TURN + (Math.PI / 2 - TRAFFIC_TURN * 2) * (i + 1) / 30;
    return [Math.cos(a) * TRAFFIC_RADIUS, Math.sin(a) * TRAFFIC_RADIUS];
  });
  const points = [...avenueApproach(start, 1, false, rounds), ...arc, ...avenueApproach(end, -1, true, rounds)];
  let length = 0;
  return points.slice(1).map(([u, v], i) => {
    const [fromU, fromV] = points[i], span = Math.hypot(u - fromU, v - fromV);
    const segment = {u: fromU, v: fromV, du: (u - fromU) / span, dv: (v - fromV) / span, start: length};
    length += span;
    return {...segment, end: length};
  });
}

function animateTraffic(objects, night) {
  const base = canvas;
  base.parentElement?.querySelector(':scope > canvas.vtraffic')?.remove();
  if (!districts || selected || !cars.naturalWidth) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const [hubX, hubY] = P(HUB.u, HUB.v);
  const unit = viewport.scale * camera.zoom;
  const left = -(viewport.x + camera.x * viewport.scale) / unit - hubX;
  const top = -(viewport.y + camera.y * viewport.scale) / unit - hubY;
  const {layer, g, world} = villageOverlay('vtraffic', left, top, viewport.width / unit, viewport.height / unit);
  world(g);
  const {a, d, e, f} = g.getTransform();
  g.resetTransform();
  const routes = [.25, 1.25].map((turn, i) => {
    const path = trafficRoute(Math.PI * turn, town.rounds);
    return {path, length: path.at(-1).end, offset: i ? .28 : .57, column: i ? 5 : 2};
  });

  // Store silhouettes in small tiles. The moving cars redraw only the pixels around them.
  const masks = [];
  for (const item of objects) {
    let bounds;
    if (item.stock) bounds = spriteRect(item.stock);
    if (item.scenery) {
      const [x, y] = P(item.scenery.u, item.scenery.v);
      bounds = {x: x - 18, y: y - 32, w: 36, h: 44};
    }
    if (item.plaza) bounds = {x: hubX - 63, y: hubY - 83, w: 126, h: 118};
    if (!bounds) continue;
    const x = Math.max(0, Math.floor(bounds.x * a + e)), y = Math.max(0, Math.floor(bounds.y * d + f));
    const width = Math.min(layer.width, Math.ceil((bounds.x + bounds.w) * a + e)) - x;
    const height = Math.min(layer.height, Math.ceil((bounds.y + bounds.h) * d + f)) - y;
    if (width <= 0 || height <= 0) continue;
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const m = mask.getContext('2d');
    onto(m, () => { m.setTransform(a, 0, 0, d, e - x, f - y); item.draw(); });
    masks.push({depth: item.depth, mask, x, y});
  }

  const scratch = document.createElement('canvas');
  scratch.width = Math.ceil(58 * a);
  scratch.height = Math.ceil(40 * d);
  const s = scratch.getContext('2d');
  let dirty = [];
  let start, frozen = false;
  const tick = () => {
    if (!layer.isConnected) return;
    const reduced = motion.matches;
    if (document.hidden || (reduced && frozen)) {
      start = undefined;
      setTimeout(tick, 500);
      return;
    }
    const now = performance.now();
    start ??= now;
    frozen = reduced;
    for (const [x, y] of dirty) g.clearRect(x, y, scratch.width, scratch.height);
    dirty = [];
    const vehicles = routes.map(({path, length, offset, column}) => {
      const distance = ((now - start) * .016 + length * offset) % length;
      const {u, v, du, dv, start: segmentStart} = path.find(part => part.end > distance);
      const along = distance - segmentStart;
      return {u: u + du * along, v: v + dv * along, du, dv, column, alpha: Math.min(1, distance / 16, (length - distance) / 16)};
    }).sort((a, b) => a.u + a.v - b.u - b.v);
    for (const {u, v, du, dv, column, alpha} of vehicles) {
      const [x, y] = P(u, v);
      const left = Math.floor((x - 29) * a + e), top = Math.floor((y - 20) * d + f);
      if (left + scratch.width < 0 || left > layer.width || top + scratch.height < 0 || top > layer.height) continue;
      const row = Math.abs(du) > Math.abs(dv) ? (du > 0 ? 0 : 1) : (dv > 0 ? 2 : 3);
      s.resetTransform();
      s.clearRect(0, 0, scratch.width, scratch.height);
      s.globalCompositeOperation = 'source-over';
      s.setTransform(a, 0, 0, d, e - left, f - top);
      if (night) headlight(s, u, v, du, dv);
      s.beginPath();
      s.ellipse(x, y + .8, 5.6, 2.55, 0, 0, Math.PI * 2);
      s.fillStyle = '#1f23384a';
      s.fill();
      if (night) s.filter = 'brightness(.75) saturate(.78)';
      carSprite(s, column, row, x, y, 14);
      s.filter = 'none';
      s.resetTransform();
      s.globalCompositeOperation = 'destination-out';
      for (const cover of masks) {
        if (cover.depth <= u + v || cover.x + cover.mask.width < left || cover.x > left + scratch.width || cover.y + cover.mask.height < top || cover.y > top + scratch.height) continue;
        s.drawImage(cover.mask, cover.x - left, cover.y - top);
      }
      g.globalAlpha = alpha;
      g.drawImage(scratch, left, top);
      dirty.push([left, top]);
    }
    setTimeout(tick, reduced ? 500 : 40);
  };
  base.after(layer);
  tick();
}

// 큰길과 차로가 만나는 곳의 차량 신호등 하나. -u 방향 차의 정지선 곁, 뒤에 건물이 겹치지 않는 아래 모퉁이.
const signal = {u: NORTH.u + NORTH.half + 4, v: MAIN.v + MAIN.half + 5};
function drawSignal() {
  const {u, v} = signal;
  const [x, y] = P(u, v);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(.76, .76);
  ctx.translate(-x, -y);
  const rim = '#d9dfe8';
  const pole = '#515b72';
  softShade(x + 3, y + 1, 8, .22);
  oval(x, y, 3, 1.6, '#959eb0');
  seg(P(u, v), P(u, v, 29), rim, 4.2);
  seg(P(u, v, 27), P(u, v - 12, 27), rim, 3.4);
  seg(P(u, v), P(u, v, 29), pole, 2.2);
  seg(P(u, v, 27), P(u, v - 12, 27), pole, 1.5);
  const head = [u - 2, v - 25, u + 2, v - 9, 23.5, 30.5];
  const [u0, v0, u1, v1, h0, h1] = head;
  poly([P(u0, v1, h0), P(u1, v1, h0), P(u1, v0, h0), P(u1, v0, h1), P(u0, v0, h1), P(u0, v1, h1)], null, rim, 2.6);
  box(...head, ['#555e74', '#424a60', '#656f83']);
  // 운전자 기준 왼쪽부터 빨강·노랑·초록
  [['#b66762', 12.8], ['#6f6957', 17], ['#576a63', 21.2]].forEach(([color, dv]) => {
    const [lx, ly] = P(u + 2, v - dv, 27);
    oval(lx, ly, 1.7, 2.1, color);
  });
  ctx.restore();
}

/* ---------- 장면 ---------- */

const city = massing();

function buildingAnchor({u, v, block, district}) {
  if (district) return [u, v];
  const [du, dv] = BLOCKS_BY_ID[block].setback ?? [0, 0];
  return [u + du, v + dv];
}

function spriteRect(stock, level = levelFor(stock), anchor = buildingAnchor(stock)) {
  if (stock.house) {
    const k = FOOT / ATLAS.foot * (stock.size ?? 1) * HOUSE.scale;
    const [x, y] = P(...anchor, 2);
    return {sx: 0, sy: 0, sw: HOUSE.w, sh: HOUSE.h, x: x - HOUSE.ax * k, y: y - HOUSE.ay * k, w: HOUSE.w * k, h: HOUSE.h * k, house: true};
  }
  const [l, t, r, b] = BOUNDS[stock.atlas][level - 1];
  const k = FOOT / ATLAS.foot * (stock.size ?? 1);
  const [x, y] = P(...anchor, 2);
  return {
    sx: stock.atlas * ATLAS.cellW + l, sy: (level - 1) * ATLAS.cellH + t, sw: r - l, sh: b - t,
    x: x + (l - ATLAS.anchorX) * k, y: y + (t - ATLAS.anchorY) * k, w: (r - l) * k, h: (b - t) * k,
  };
}

// 아틀라스 칸을 자르거나 덧그리지 않고 그대로 옮긴다
function building(stock, shade = true) {
  if (stock.building) return;                // 짓는 중인 건물은 빈 필지로 두고, 마을 위 연출 판에서 올라가요
  const s = spriteRect(stock);
  const [x, y] = P(...buildingAnchor(stock), 2);
  if (shade) softShade(x + 5, y + 3, FOOT * .52 * (stock.size ?? 1), .2);
  const frame = stock.house ? null : damageFrame(stock)?.image;
  if (frame?.naturalWidth) {
    const k = FOOT / ATLAS.foot * (stock.size ?? 1);
    ctx.drawImage(frame, s.x - (s.sx % ATLAS.cellW) * k, s.y - (s.sy % ATLAS.cellH) * k, ATLAS.cellW * k, ATLAS.cellH * k);
  } else {
    ctx.save();
    if (stock.damage) ctx.filter = ['none', 'saturate(.75)', 'grayscale(.85) brightness(.9)', 'grayscale(1) brightness(.8)'][stock.damage];
    const height = stock.damage === 3 ? .55 : 1;
    ctx.drawImage(stock.house ? houseArt : atlas, s.sx, s.sy, s.sw, s.sh, s.x, y + (s.y - y) * height, s.w, s.h * height);
    ctx.restore();
  }
}

// 깊이 순서로 정렬한 서 있는 물체들. stock이 있는 것만 종목이 열린다.
function sceneObjects() {
  // 내 마을은 배경 건물 대신 들판의 나무와 소품을 둬요.
  const background = districts
    ? town.scenery.filter(item => SCENERY[item.kind]).map(item => ({depth: item.u + item.v, scenery: item, draw: () => SCENERY[item.kind](item)}))
    : city.filter(item => !lots.some(lot => overlaps(lot.rect, item.rect)));
  const objects = [...background, ...traffic(), ...plazaObjects()];
  if (!districts) objects.push({depth: signal.u + signal.v, draw: drawSignal});
  for (const key of districts ? [] : vacantKeys()) {
    const [u, v] = BLOCKS_BY_ID[key].anchors[0];
    for (const {depth, draw} of vacant[key].objects()) objects.push({depth, draw: () => backgroundPaint(u, v, draw)});
  }
  for (const stock of owned()) {
    const [u, v] = buildingAnchor(stock);
    objects.push({depth: u + v, stock, draw: () => building(stock)});
  }
  const finance = owned().find(s => s.block === 'frontMid' && s.zone === 'finance');
  if (finance) objects.push(...financeGate(finance));
  return objects.sort((a, b) => a.depth - b.depth);
}

function vacantKeys() {
  const front = new Set(owned().filter(stock => stock.slot === 0).map(stock => stock.block));
  return Object.keys(vacant).filter(key => !front.has(key));
}

function paintGround() {
  if (districts) districtGround();
  else {
    ground();
    for (const key of vacantKeys()) backgroundPaint(...BLOCKS_BY_ID[key].anchors[0], vacant[key].ground);
  }
  if (!districts) for (const zone of lots) zoneGround(zone);
  plazaGround();
}

/* ---------- 선택: 그 업종 구역만 밝게 두고 흰 선을 두른다 ---------- */

const mask = document.createElement('canvas');
const stamp = document.createElement('canvas');

function onto(target, paint) {
  const main = ctx;
  ctx = target;
  ctx.save();
  try { paint(); } finally { ctx.restore(); ctx = main; }
}

const selectedPolygons = () => selected === 'cash' ? [rectPoints(PLAZA.rect)]
  : (districts ?? lots).filter(lot => lot.key === selected.zone).map(lot => (districts ? roundedRect(lot.rect) : rectPoints(lot.rect)));

function canvasTransform() {
  const {width, height, scale, x, y} = viewport;
  ctx.setTransform(canvas.width / width * scale, 0, 0, canvas.height / height * scale, x * canvas.width / width, y * canvas.height / height);
}

function worldTransform() {
  canvasTransform();
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.zoom, camera.zoom);
}

function dimOthers(objects) {
  mask.width = canvas.width;
  mask.height = canvas.height;
  const m = mask.getContext('2d');
  const o = stamp.getContext('2d');
  const zoneKey = selected === 'cash' ? null : selected.zone;
  const inZone = item => item.stock && item.stock.zone === zoneKey;
  m.fillStyle = C.ink;
  m.fillRect(0, 0, mask.width, mask.height);
  onto(m, () => {
    worldTransform();
    ctx.globalCompositeOperation = 'destination-out';
    for (const points of selectedPolygons()) poly(points.map(([u, v]) => P(u, v, 2)), '#000');
  });
  const first = zoneKey ? objects.findIndex(inZone) : 0;
  let world;
  onto(m, () => { worldTransform(); world = ctx.getTransform(); });
  const {a, d, e, f} = world;
  objects.slice(first).forEach(item => {
    // 물체마다 캔버스 전체를 합성하지 않고, 그 물체가 있는 자리만 다뤄요.
    const bounds = itemBounds(item);
    const x = bounds ? Math.max(0, Math.floor(bounds.x * a + e)) : 0;
    const y = bounds ? Math.max(0, Math.floor(bounds.y * d + f)) : 0;
    const width = (bounds ? Math.min(mask.width, Math.ceil((bounds.x + bounds.w) * a + e)) : mask.width) - x;
    const height = (bounds ? Math.min(mask.height, Math.ceil((bounds.y + bounds.h) * d + f)) : mask.height) - y;
    if (width <= 0 || height <= 0) return;
    stamp.width = width;
    stamp.height = height;
    onto(o, () => { ctx.setTransform(a, 0, 0, d, e - x, f - y); item.draw(); });
    const lit = inZone(item) || (!zoneKey && item.plaza);   // 광장을 고르면 광장 소품도 밝게
    if (!lit) {
      o.save();
      o.setTransform(1, 0, 0, 1, 0, 0);
      o.globalCompositeOperation = 'source-in';
      o.fillStyle = C.ink;
      o.fillRect(0, 0, stamp.width, stamp.height);
      o.restore();
    }
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = lit ? 'destination-out' : 'source-over';
    m.drawImage(stamp, x, y);
  });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = .26;
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
  // 구역 둘레 흰 선. 뒤쪽 두 변은 구역 건물에, 모든 변은 앞에 선 신호등에 가려진다.
  const layer = document.createElement('canvas');
  layer.width = canvas.width;
  layer.height = canvas.height;
  onto(layer.getContext('2d'), () => {
    worldTransform();
    const edges = selectedPolygons().flatMap(points => points.map((a, i) => [a, points[(i + 1) % points.length]]));
    const front = ([a, b]) => b[1] > a[1] || b[0] < a[0];
    const stroke = ([a, b]) => seg(P(...a, 2), P(...b, 2), '#ffffff', 2.4 / camera.zoom);
    edges.filter(edge => !front(edge)).forEach(stroke);
    ctx.globalCompositeOperation = 'destination-out';
    objects.filter(inZone).forEach(item => item.draw());
    ctx.globalCompositeOperation = 'source-over';
    edges.filter(front).forEach(stroke);
    ctx.globalCompositeOperation = 'destination-out';
    if (zoneKey && !districts) drawSignal();
  });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = '#1b235066';
  ctx.shadowBlur = 6;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}

function paintPreview(objects) {
  const target = objects.findIndex(item => item.stock?.preview);
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  if (target < 0) return;

  // Keep foreground silhouettes in front of the one sprite restored to color.
  stamp.width = canvas.width;
  stamp.height = canvas.height;
  onto(stamp.getContext('2d'), () => {
    worldTransform();
    building(objects[target].stock, false);
    ctx.globalCompositeOperation = 'destination-out';
    objects.slice(target + 1).forEach(item => item.draw());
  });
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(stamp, 0, 0);
  ctx.restore();
}

function draw(previewing) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.city;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  worldTransform();
  ctx.imageSmoothingQuality = 'high';

  const night = districts && document.documentElement.dataset.ffTime === 'night';
  paintGround();
  if (night) for (const lamp of town.scenery) {
    if (lamp.kind !== 'lamp') continue;
    const [x, y] = P(lamp.u, lamp.v);
    lampGlow(x, y + 1, 14.5, 6.5, .48);
  }
  if (!districts) sidewalkProps.forEach(drawProp => drawProp());
  const objects = sceneObjects();
  objects.forEach(o => o.draw());

  if (night) lightVillageAtNight(objects);
  if (previewing) return paintPreview(objects);
  if (selected) dimOthers(objects);
  animateFountain(objects, night);
  animateTraffic(objects, night);
}


const damageFrames = new Map();
function damageFrame(stock) {
  const loss = stock.loss ?? -stock.change;   // 전투에서는 약점으로 바꾼 하락률(loss)을 받아요
  const stage = loss >= 25 ? 'severe' : loss >= 15 ? 'moderate' : loss >= 5 ? 'minor' : '';
  if (!stage || stock.sector === 'etf') return null;
  const path = resolveDamage?.({...stock, damage: stage}) ?? `../../../docs/building-damage/frames/${stock.sector}-${stock.level}/${stage}.png`;
  if (!damageFrames.has(path)) {
    const image = Object.assign(new Image(), {src: path});
    damageFrames.set(path, {image, path, ready: image.decode().catch(() => {})});
  }
  return damageFrames.get(path);
}

function layout(stocks, width, height, top, bottom, share, expand = true, seats, cashAmount, centerFountain = false, projection, focusBuildings = false, side = 0, fixedSeats = false) {
  const placed = [];
  const folded = expand ? foldTowns(stocks) : stocks;
  const town = expand ? planDistricts(folded, seats, fixedSeats) : null;
  for (const stock of folded) {
    const site = town ? town.sites.get(stock.id ?? stock.name) : placement(stock, placed);
    if (!site) {
      const grouped = placed.findLast(item => item.zone === stock.zone) ?? placed.at(-1);
      const weight = grouped.weight + stock.weight;
      for (const key of ['change', 'weak', 'loss']) {
        if (grouped[key] != null || stock[key] != null) {
          grouped[key] = ((grouped[key] ?? 0) * grouped.weight + (stock[key] ?? 0) * stock.weight) / weight;
        }
      }
      grouped.weight = weight;
      grouped.count = (grouped.count ?? 1) + 1;
      grouped.name = `외 ${grouped.count}종목`;
      grouped.merged = true;
      grouped.damage = damageLevel(grouped.loss != null ? -grouped.loss : grouped.change);
      continue;
    }
    const [u, v] = town ? [site.u, site.v] : BLOCKS_BY_ID[site.block].anchors[site.slot];
    placed.push({...stock, ...site, u, v});
  }
  let framing;
  // side: 화면 밖까지 넓게 그릴 때의 좌우 여분. 구도는 보이는 폭에 맞춰요.
  const scale = Math.min((width - 2 * side) / W, Math.max(1, height - top - bottom) / H);
  const fitted = {width, height, scale, x: (width - W * scale) / 2, y: top + (height - top - bottom - H * scale) / 2};
  let previewTarget;
  if (projection && town) {
    const pieces = placed.filter(stock => stock.town && stock.zone === projection.zone);
    const member = pieces[0]?.members.findIndex(item => item.id === projection.id) ?? -1;
    const original = placed.find(stock => stock.id === projection.id)
      ?? pieces.find(stock => stock.piece.i === (member < 0 ? 4 : member % pieces.length));
    const site = original ?? planDistricts([...folded, projection], seats, fixedSeats).sites.get(projection.id);
    if (site) {
      const {block, slot, u, v, size, district} = site;
      previewTarget = {...projection, block, slot, u, v, size, district, preview: true};
      if (original && original.id === projection.id && projection.hide) placed.splice(placed.indexOf(original), 1);
      else if (original && !projection.hide) placed[placed.indexOf(original)] = previewTarget;
      else if (!projection.hide) placed.push(previewTarget);
    }
  }
  // 주문 화면은 가장 높은 3단계 건물이 다 들어오는 크기로 잡아요.
  const preview = previewTarget && spriteRect(previewTarget, 3);
  if (focusBuildings && placed.length) {
    const sprites = placed.map(stock => spriteRect(stock));
    const left = Math.min(...sprites.map(rect => rect.x));
    const right = Math.max(...sprites.map(rect => rect.x + rect.w));
    const north = Math.min(...sprites.map(rect => rect.y));
    const south = Math.max(...sprites.map(rect => rect.y + rect.h));
    const k = Math.min(width * .96 / (right - left), Math.max(1, height - top - bottom) / (south - north));
    const zoom = k / scale;
    // Anchor to the top of the safe area so the village rises toward the title instead of floating at the center.
    framing = {zoom, x: W / 2 - (left + right) / 2 * zoom, y: (top - fitted.y) / scale - north * zoom};
  } else if (preview) {
    const {x, y, w, h} = preview;
    const centerX = x + w / 2, centerY = y + h / 2;
    const visibleHeight = height - top - bottom;
    // Keep the zoom fixed as the target changes level so the other buildings keep their size.
    const zoom = Math.min(visibleHeight / ((h + 36) * scale), width / (220 * scale));
    // 건물(팔면 빈 필지)이 주문 창 바로 위, '주문 후' 이름표 위에 오도록 아래쪽에 맞춰요.
    framing = {zoom, x: W / 2 - centerX * zoom, y: (top + visibleHeight - 6 - fitted.y) / scale - (centerY + h / 2) * zoom};
  } else if (town) {
    // 광장은 좌우 한가운데 두고, 보유 구역과 건물이 화면을 채울 만큼 가까이 봐요. 건물 없는 들판은 잘려도 돼요.
    const [hubX, hubY] = P(HUB.u, HUB.v);
    const reach = HUB.island * Math.SQRT2;
    const points = [
      [hubX - reach, hubY], [hubX + reach, hubY], [hubX, hubY + reach / 2], [hubX, hubY + HUB_FRAME_TOP + 6],
      ...town.districts.flatMap(({rect}) => roundedRect(rect).map(([u, v]) => P(u, v))),
      ...placed.flatMap(stock => {
        const {x, y, w, h} = spriteRect(stock);
        return [[x, y], [x + w, y + h]];
      }),
    ];
    const half = Math.max(...points.map(([x]) => Math.abs(x - hubX)));
    const north = Math.min(...points.map(([, y]) => y));
    const south = Math.max(...points.map(([, y]) => y));
    const floor = Math.max(top + 1, height - bottom - (centerFountain ? 0 : 2));
    const midpoint = (top + floor) / 2;
    let focusY = hubY;
    let centerY = midpoint;
    if (typeof centerFountain === 'number') {
      const {pool, bowl, crown, apron} = FOUNTAINS[cashLevel(cashAmount)];
      const peak = crown ?? bowl;
      // Center the visible fountain from its finial to the basin's front edge.
      focusY += ((apron ?? pool.rim) / Math.SQRT2 - peak.height - peak.rim * .265 * 2.94) / 2;
      centerY = centerFountain;
    }
    const verticalScale = centerFountain
      ? Math.min(Math.max(1, centerY - top - 2) / (focusY - north),
        Math.max(1, floor - centerY - 2) / (south - focusY))
      : (floor - top) / (south - north);
    const k = Math.min(1.7 * scale, (width / 2 - side - 3) / half, verticalScale);
    if (!centerFountain) centerY += (hubY - (north + south) / 2) * k;
    const zoom = k / scale;
    framing = {zoom, x: W / 2 - hubX * zoom, y: (centerY - fitted.y) / scale - focusY * zoom};
  } else {
    framing = frame(placed);
  }
  const sprites = placed.sort((a, b) => {
    const depth = stock => buildingAnchor(stock).reduce((x, y) => x + y);
    return depth(a) - depth(b);
  }).map(stock => {
    const sprite = spriteRect(stock);
    const k = framing.zoom * scale;
    // 업종 필지(색 바닥)가 화면에서 차지하는 범위. 정보창이 이 영역을 피해요.
    const pad = stock.district && roundedRect(stock.district).map(([u, v]) => P(u, v));
    const plot = pad && {left: fitted.x + framing.x * scale + Math.min(...pad.map(([x]) => x)) * k, right: fitted.x + framing.x * scale + Math.max(...pad.map(([x]) => x)) * k,
      top: fitted.y + framing.y * scale + Math.min(...pad.map(([, y]) => y)) * k, bottom: fitted.y + framing.y * scale + Math.max(...pad.map(([, y]) => y)) * k};
    return {...stock, sprite, plot, ground: P(...buildingAnchor(stock), 2), left: fitted.x + framing.x * scale + sprite.x * k,
      top: fitted.y + framing.y * scale + sprite.y * k, width: sprite.w * k, height: sprite.h * k};
  });
  if (town) town.scenery = clearStreetLamps(town.scenery, sprites);
  const coinTier = cashAmount > 0 ? cashLevel(cashAmount) : null;
  let fountain;
  if (town) {
    const [x, y] = P(HUB.u, HUB.v, FOUNTAINS[coinTier ?? 1].bowl.height);
    fountain = {
      x: fitted.x + (framing.x + x * framing.zoom) * scale,
      y: fitted.y + (framing.y + y * framing.zoom) * scale,
    };
  }
  return {sprites, previewSprite: previewTarget?.id, previewing: Boolean(projection), framing, fitted, share, coinTier, fountain, crossings: town ? HUB_CROSSINGS : [], town};
}

function preload(stocks) {
  if (!ready) loadArt();
  return Promise.all([ready, ...stocks.map(damageFrame).filter(Boolean).map(frame => frame.ready)]);
}

async function paint(target, scene, focus, isCurrent) {
  await preload(scene.sprites);
  if (isCurrent()) paintReady(target, scene, focus);
}

function paintReady(target, scene, focus) {
  canvas = target;
  ctx = canvas.getContext('2d');
  if (ctx.reset) ctx.reset();
  else target.width = target.width;
  ({sprites: mine, framing: camera, fitted: viewport, share: cashShare, coinTier, crossings, town} = scene);
  districts = town?.districts;
  selected = typeof focus === 'string'
    ? mine.find(stock => stock.name === focus)
    : focus && mine.find(stock => (stock.town ?? stock.id) === focus.buildingId);
  lots = layoutLots(mine);
  draw(scene.previewing);
}

const damageLevel = change => change <= -40 ? 3 : change <= -20 ? 2 : change <= -2 ? 1 : 0;
const hitCanvas = Object.assign(document.createElement('canvas'), {width: 1, height: 1});
const hitContext = hitCanvas.getContext('2d', {willReadFrequently: true});
const hasPixel = (sprite, x, y) => {
  const art = sprite.house ? houseArt : atlas;
  if (!art.naturalWidth) return true;
  const g = hitContext;
  g.clearRect(0, 0, 1, 1);
  g.drawImage(art, Math.floor(sprite.sx + x * sprite.sw), Math.floor(sprite.sy + y * sprite.sh), 1, 1, 0, 0, 1, 1);
  return g.getImageData(0, 0, 1, 1).data[3] > 96;
};
return {layout, paint, paintReady, preload, damageFrame, damageLevel, hasPixel, loadArt, BOUNDS, ATLAS, FOOT, HOUSE_URL};
})();

globalThis.KiwoomStreet = KiwoomStreet;
