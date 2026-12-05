// 승인 시안(kiwoom-street-original-tuned/village.js)의 캔버스 그리기를 옮긴 파일이에요.
// 보유·현금·선택 상태는 view로 받아요. 도로·구역·도시 그림 값은 시안과 맞춰 두세요.
import {
  ATLAS, BLOCKS_BY_ID, FOOT, OX, OY, P, PLAZA, ZONES,
  buildingAnchor, layoutLots, plotRect, rectPoints, spriteRect, world,
} from './layout.js';

let ctx, view, lots;          // 그리기와 판정은 동기라서 부를 때마다 다시 채워요

const overlaps = ([u0, v0, u1, v1], [a, b, c, d]) => u0 < c && u1 > a && v0 < d && v1 > b;

// 큰길을 기준으로 북쪽과 남쪽 간선이 어긋나 합류한다. 북쪽 간선은 뒤편 도로와도 만난다.
const MAIN = {v: 35, half: 11, top: 17, bottom: 73};
const NORTH = {u: 12, half: 10};
const SOUTH = {u: -82, half: 11};
const BACK = {v: -62, half: 9};
const REAR_STREET = {v: -108, half: 9};
const FRONT_STREET = {v: 143, half: 9};
const FAR = 460;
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
  ink: '#1b2350', brand: '#d3147a', cash: '#e272ae', city: '#cdd3de', cityLine: '#c8ceda', walk: '#e9ecf1', joint: '#d6dae4',
  kerb: '#fcfdfe', kerbShade: '#a3abbe', asphalt: '#676e86', asphaltEdge: '#5b6279', paint: '#f2f4f9',
  center: '#e9cd7e', paving: '#eef0f4',
};

/* ---------- 그리기 도구 ---------- */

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
const cityColor = color => cityFade && color.startsWith('#') ? mix(color, '#dce0e8', cityFade) : color;

function backgroundFade(u, v) {
  if (!lots.size) return .2;
  const distance = Math.min(...[...lots.values()].map(({rect: [a, b, c, d]}) =>
    Math.hypot(Math.max(a - u, 0, u - c), Math.max(b - v, 0, v - d))));
  const t = Math.min(1, distance / 210);
  return .04 + .58 * t * t * (3 - 2 * t);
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
  ['slab', -148, -196, -84, -122, 20, 3], ['garden', -76, -196, -46, -122, 0, 0], ['pair', 40, -178, 85, -123, 17, 0], ['court', 103, -178, 148, -123, 15, 2],
  ['hall', -236, -194, -158, -118, 17, 2], ['slab', -118, -296, -30, -210, 22, 0], ['deck', 29, -282, 56, -208, 10, 3], ['steps', 68, -290, 148, -204, 26, 1],
  ['slab', -240, -300, -132, -208, 18, 1], ['hall', -330, -250, -250, -110, 18, 0], ['slab', 160, -276, 250, -200, 20, 3], ['slab', 240, -190, 320, -90, 17, 0],
  ['slab', -150, -420, -20, -310, 24, 2], ['slab', 30, -420, 130, -310, 22, 1], ['slab', -330, -420, -170, -314, 22, 3],
  // 큰길 아래쪽(앞): 낮게
  ['pair', -150, 76, -97, 142, 11, 2], ['slab', -240, 76, -158, 152, 10, 0], ['court', -138, 150, -97, 224, 9, 1], ['hall', -59, 158, -15, 204, 8, 0],
  ['garden', -59, 212, 0, 268, 0, 0], ['solar', 12, 158, 68, 206, 8, 2], ['yard', 12, 214, 68, 270, 0, 0], ['slab', 95, 176, 172, 236, 8, 0],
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
      area(u0, v0, u1, v1, '#dde2e7');
      const mu = u0 + (u1 - u0) * .56, mv = v0 + (v1 - v0) * .45;
      for (const [a, b, c, d] of [[u0 + 4, v0 + 4, mu - 3, v1 - 4], [mu + 3, v0 + 4, u1 - 4, mv - 3], [mu + 3, mv + 3, u1 - 4, v1 - 4]]) area(a, b, c, d, '#c3d1cd');
    });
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

function ground() {
  flat(() => {
    const far = FAR;
    joints([-far, -far, far, far], 31, '#c6ccd9', .7);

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

    // 같은 층의 도로를 한 경로에 채워 교차로 안쪽에 연석이 남지 않는다.
    for (const [arterial, local, fill] of [
      [6, 5.5, C.walk], [3, 1.8, C.kerbShade], [2.2, 1.25, C.kerb],
      [.2, .2, C.asphaltEdge], [-1.2, -.8, C.asphalt],
    ]) {
      ctx.beginPath();
      for (const [beds, grow] of [[ARTERIAL_BEDS, arterial], [LOCAL_BEDS, local]]) {
        for (const [a, b, c, d] of beds) ctx.rect(a - grow, b - grow, c - a + 2 * grow, d - b + 2 * grow);
      }
      ctx.fillStyle = fill;
      ctx.fill();
    }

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

function zoneGround(key, zone) {
  const [u0, v0, u1, v1] = zone.rect;
  const tint = mix('#f2f3f7', zone.color, zone.tint ?? .15);
  const joint = mix('#eceef3', zone.color, (zone.tint ?? .15) + .12);
  const side = mix('#cfd4df', zone.color, .34);
  for (let i = 0; i < zone.points.length; i++) {
    const a = zone.points[i];
    const b = zone.points[(i + 1) % zone.points.length];
    if (b[1] > a[1] || b[0] < a[0]) {
      poly([P(...a), P(...b), P(...b, 2), P(...a, 2)], b[1] > a[1] ? mix(side, '#59607a', .18) : side);
    }
  }
  flat(() => {
    ctx.translate(-2, -2);                      // 2px 올린 윗면(화면 세로로 2)
    poly(zone.points, tint);
    ctx.clip();
    if (zone.pattern === 'slab') joints(zone.rect, 14, joint, .7);
    if (zone.pattern === 'tile') joints(zone.rect, 8, joint, .55);
    if (zone.pattern === 'path') joints(zone.rect, 11, joint, .7, 'v');
    if (zone.pattern === 'bay') joints(zone.rect, 9.4, joint, .6, 'u');
    ctx.strokeStyle = mix('#ffffff', zone.color, .48);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(u0 + .9, v0 + .9, u1 - u0 - 1.8, v1 - v0 - 1.8);
    if (zone.road === 'v0' || v1 === MAIN.top) {
      const edge = zone.road === 'v1' ? [v1 - 3.6, v1 - .6] : [v0 + .6, v0 + 3.6];
      area(u0 + 1.5, edge[0], u1 - 1.5, edge[1], mix('#ffffff', zone.color, .62));
    }
  });
  const frontage = key === 'frontMid' && zone.key === 'finance' || key === 'frontWest' && zone.key === 'consumer';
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
  finance(mid, {color}) {                       // 화강석 테두리와 골목에서 오르는 계단. 문기둥은 financeGate()
    ctx.translate(-2, -2);
    ctx.strokeStyle = mix('#ffffff', color, .62);
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 76, 39, 50);
    area(55, 98, 70, 122, mix('#ffffff', color, .5));
    ctx.translate(2, 2);
    area(68, 98, 72, 122, mix('#ffffff', color, .34));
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
  const h = w * .75;
  softShade(x + 2, y + 1, w * .5, .26);
  ctx.save();
  if (cityFade) ctx.filter = `saturate(${1 - cityFade})`;
  ctx.drawImage(view.art.cars, column * 120, row * 90, 120, 90, x - w / 2, y - h * .62, w, h);
  ctx.restore();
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

function plazaGround() {
  const {rect, u, v, r, ring} = PLAZA;
  slab(rect, C.paving, '#c4cad9');
  flat(() => {
    ctx.translate(-2, -2);
    joints(rect, 9.5, '#dfe2ea', .6);
    const disc = (radius, fill) => { ctx.beginPath(); ctx.arc(u, v, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
    disc(r + 2.4, '#c3c9d8');
    disc(r + 1, '#ffffff');
    disc(r - 1.2, '#eef0f5');
    const arc = (from, to, color, width) => { ctx.beginPath(); ctx.arc(u, v, ring, from, to); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };
    arc(0, Math.PI * 2, '#d3d8e5', 2.8);
    // 위쪽(화면 12시)부터 시계 방향.
    const start = Math.PI * 1.25;
    arc(start, start + Math.PI * 2 * view.cashRatio, view.cashSelected ? C.brand : C.cash, 2.8);
    disc(ring - 6, '#ffffff');
    ctx.strokeStyle = '#e1e4ec';
    ctx.lineWidth = .8;
    ctx.beginPath();
    ctx.arc(u, v, ring - 9.5, 0, Math.PI * 2);
    ctx.stroke();
  });
}

const plazaObjects = () => [
  prop(104, 87, planter(99, 77, 106, 93)),
  prop(160, 80, planter(150, 76, 168, 82)),
  prop(103, 155, bench(100, 147, 105, 163)),
].map(item => ({...item, plaza: true}));

/* ---------- 거리: 차량, 보도 소품, 신호등 하나 ---------- */

const sidewalkProps = [
  bench(25, 56, 37, 60),
  planter(-38, -51, -30, -45),
  () => {
    cast(25, -153, 28, -150, 4, .08);
    box(25, -153, 28, -150, 0, 4.8, ['#8e99ae', '#79869c', '#c3cad7']);
  },
];

const traffic = () => [
  parked(47, MAIN.v - 5.4, 5, 1),               // 신호에 멈춘 차
  parked(-122, MAIN.v + 5.4, 2, 0),
];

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

// 정상 건물은 아틀라스 칸을 자르거나 덧그리지 않고 그대로 옮긴다. 파손은 검수한 4상태 그림으로 바꾼다.
function building(stock) {
  const s = spriteRect(stock);
  const [x, y] = P(...buildingAnchor(stock), 2);
  const k = FOOT / ATLAS.foot;
  softShade(x + 5, y + 3, FOOT * .52, .2);
  const damaged = view.art.damaged.get(stock.id);
  if (damaged) {
    ctx.drawImage(damaged, x - ATLAS.anchorX * k, y - ATLAS.anchorY * k, ATLAS.cellW * k, ATLAS.cellH * k);
  } else if (stock.damage !== 'normal') {
    // 파손 그림이 없는 업종(ETF)이나 불러오기에 실패한 그림은 정상 그림의 색을 빼서 피해를 구분한다.
    ctx.drawImage(dulled(s), s.x, s.y, s.w, s.h);
  } else {
    ctx.drawImage(view.art.atlas, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
  }
}

// ctx.filter가 없는 웹뷰에서도 같게 보이도록 합성 모드로 색을 뺀다.
function dulled(s) {
  const layer = document.createElement('canvas');
  layer.width = s.sw;
  layer.height = s.sh;
  const l = layer.getContext('2d');
  const sprite = () => l.drawImage(view.art.atlas, s.sx, s.sy, s.sw, s.sh, 0, 0, s.sw, s.sh);
  sprite();
  l.globalCompositeOperation = 'saturation';
  l.fillStyle = '#808080';
  l.fillRect(0, 0, s.sw, s.sh);
  l.globalCompositeOperation = 'source-atop';
  l.fillStyle = 'rgba(27, 35, 80, .22)';
  l.fillRect(0, 0, s.sw, s.sh);
  l.globalCompositeOperation = 'destination-in';
  sprite();
  return layer;
}

// 깊이 순서로 정렬한 서 있는 물체들. stock이 있는 것만 종목이 열린다.
function sceneObjects() {
  const developed = [...lots.values()];
  const background = city.filter(item => !developed.some(lot => overlaps(lot.rect, item.rect)));
  const objects = [...background, ...traffic(), ...plazaObjects(), {depth: signal.u + signal.v, draw: drawSignal}];
  for (const key of vacantKeys()) {
    const [u, v] = BLOCKS_BY_ID[key].anchors[0];
    for (const {depth, draw} of vacant[key].objects()) objects.push({depth, draw: () => backgroundPaint(u, v, draw)});
  }
  for (const stock of view.placed) {
    const [u, v] = buildingAnchor(stock);
    objects.push({depth: u + v, stock, draw: () => building(stock)});
  }
  const finance = view.placed.find(s => s.block === 'frontMid' && s.sector === 'finance');
  if (finance) objects.push(...financeGate(finance));
  return objects.sort((a, b) => a.depth - b.depth);
}

function vacantKeys() {
  const front = new Set(view.placed.filter(stock => stock.slot === 0).map(stock => stock.block));
  return Object.keys(vacant).filter(key => !front.has(key));
}

function paintGround() {
  ground();
  for (const key of vacantKeys()) backgroundPaint(...BLOCKS_BY_ID[key].anchors[0], vacant[key].ground);
  for (const [key, zone] of lots) zoneGround(key, zone);
  plazaGround();
}

/* ---------- 캔버스와 선택 ---------- */

function onto(target, paint) {
  const main = ctx;
  ctx = target;
  ctx.save();
  try { paint(); } finally { ctx.restore(); ctx = main; }
}

function canvasTransform() {
  const {scale, x, y} = view.frame;
  ctx.setTransform(scale, 0, 0, scale, x, y);
}

function worldTransform() {
  canvasTransform();
  ctx.translate(view.camera.x, view.camera.y);
  ctx.scale(view.camera.zoom, view.camera.zoom);
}

// 현금 광장을 고르면 광장만 밝게 두고 흰 선을 두른다.
function dimOthers(objects) {
  const {width, height} = ctx.canvas;
  const [mask, stamp, layer] = [0, 1, 2].map(() => Object.assign(document.createElement('canvas'), {width, height}));
  const m = mask.getContext('2d');
  const o = stamp.getContext('2d');
  const plaza = rectPoints(PLAZA.rect);
  m.fillStyle = C.ink;
  m.fillRect(0, 0, width, height);
  onto(m, () => {
    worldTransform();
    ctx.globalCompositeOperation = 'destination-out';
    poly(plaza.map(([u, v]) => P(u, v, 2)), '#000');
  });
  objects.forEach(item => {
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, width, height);
    onto(o, () => { worldTransform(); item.draw(); });
    if (!item.plaza) {
      o.save();
      o.setTransform(1, 0, 0, 1, 0, 0);
      o.globalCompositeOperation = 'source-in';
      o.fillStyle = C.ink;
      o.fillRect(0, 0, width, height);
      o.restore();
    }
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = item.plaza ? 'destination-out' : 'source-over';
    m.drawImage(stamp, 0, 0);
  });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = .26;
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
  onto(layer.getContext('2d'), () => {
    worldTransform();
    plaza.forEach((a, i) => seg(P(...a, 2), P(...plaza[(i + 1) % plaza.length], 2), '#ffffff', 2.4 / view.camera.zoom));
  });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = '#1b235066';
  ctx.shadowBlur = 6;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}

// view: {placed, camera, cashRatio, cashSelected, frame: {scale, x, y}, art: {atlas, cars, damaged}}
function bindView(next, context) {
  view = next;
  ctx = context;
  lots = layoutLots(view.placed);
}

function paintStreet(canvas, next) {
  bindView(next, canvas.getContext('2d'));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.city;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  worldTransform();
  ctx.imageSmoothingQuality = 'high';

  paintGround();
  sidewalkProps.forEach(drawProp => drawProp());
  const objects = sceneObjects();
  objects.forEach(o => o.draw());

  if (view.cashSelected) dimOthers(objects);
}

// 탭 판정: 보이는 건물 그림, 보유 업종 구역 바닥, 광장 바닥만 열린다. 도로·보도·배경은 열리지 않는다.
let probeContext;

// 물체 하나를 누른 점 하나에만 그려 본다. 옅은 그림자는 몸통으로 치지 않는다.
function solidAt(paint, x, y) {
  probeContext ??= Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('2d', {willReadFrequently: true});
  probeContext.setTransform(1, 0, 0, 1, 0, 0);
  probeContext.clearRect(0, 0, 1, 1);
  onto(probeContext, () => { ctx.setTransform(1, 0, 0, 1, .5 - x, .5 - y); paint(); });
  return probeContext.getImageData(0, 0, 1, 1).data[3] > 140;
}

const inside = ([u0, v0, u1, v1], u, v) => u >= u0 && u <= u1 && v >= v0 && v <= v1;

// (x, y)는 390 × 456 장면 좌표. 건물이면 그 종목, 광장이면 'cash', 그 밖에는 null.
function pickStreet(next, x, y) {
  bindView(next, null);              // 판정은 solidAt의 한 점 캔버스에만 그려요
  const {zoom, x: cx, y: cy} = view.camera;
  const px = (x - cx) / zoom, py = (y - cy) / zoom;
  const front = sceneObjects().reverse().find(item => solidAt(item.draw, px, py));
  if (front?.stock) return front.stock;
  const [u, v] = world(px, py + 2);             // 구역 윗면은 2px 위에 있다
  if (inside(PLAZA.rect, u, v)) return 'cash';
  if (front) return null;                       // 배경 건물·차·신호등에 가린 곳
  const distance = s => (s.u - u) ** 2 + (s.v - v) ** 2;
  const near = view.placed.filter(s => inside(plotRect(s.block, s.slot), u, v)).sort((a, b) => distance(a) - distance(b));
  return near[0] ?? null;
}

export {paintStreet, pickStreet};
