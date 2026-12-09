// 타격 이펙트: 공격 연출이 건물에 닿는 순간, 그 건물에 '실제로 무슨 일이 생겼는지'를 보여 주는 짧은 이펙트예요.
// 빛나는 별·고리 같은 게임식 장식 대신, 귀여운 아이소 마을에 어울리는 물리적인 피해(파편·연기·물·불·지폐)로 표현해요.
// 건물 몸체(지면 마름모를 세운 기둥) 위에 붙어서 일어나고, 1~1.4초 안에 사라져요.
//   미사일(전쟁):        벽에 그을린 자국 + 튀어 나가 땅에 통통 튀는 콘크리트·벽돌 조각 + 피어오르는 검은 연기 + 바닥 흙먼지
//   가스(팬데믹):        탁한 올리브빛 안개가 건물 양옆에서 감싸며 기어오르고, 바이러스 알갱이가 둥실 떠올라요
//   지진(금융위기):      밑동에서 흙먼지가 땅을 따라 퍼지고, 벽에 '하락 차트' 모양 금이 가며, 지붕 조각이 떨어져요
//   홍수(긴축 쇼크):     물이 밑동을 덮쳐 물보라가 일고, 벽에 물이 차올랐다 빠지며 물방울이 튀어요
//   불(닷컴 붕괴):       창문 세 곳이 차례로 깨지며 불길이 솟고, 유리 조각이 떨어지고, 창에서 연기가 나요
//   번개(메모리 겨울):   지붕에 떨어진 전기가 건물 모서리를 타고 내려가고, 지붕에서 불티가 쏟아지며 연기가 나요
//   태풍(무역전쟁):      지붕 기와·간판 조각이 뜯겨 바람 방향으로 날아가고, 비가 비스듬히 때려요
//   돈다발(엔캐리 청산): 창문으로 지폐가 팔랑팔랑 빠져나가고, 문 앞으로 동전이 쏟아져 굴러요
//   쇠사슬(수출 규제):   사슬이 조이는 양쪽 모서리에서 쇳불티와 먼지가 삐져나오고, 벽에 빨간 '압류' 도장 잉크가 번져요
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const TAU = Math.PI * 2;
const clamp = k => Math.max(0, Math.min(1, k));
const eo = k => 1 - (1 - clamp(k)) ** 3;                  // 빠르게 나왔다가 천천히 멈춰요
const fade = (t, from, to) => 1 - clamp((t - from) / (to - from));
const to = (c, i, x, y) => { if (i) c.lineTo(x, y); else c.moveTo(x, y); };   // 첫 점은 옮기고, 그다음부터 이어 그려요
function path(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => to(c, i, x, y)); }

/** 연출별 대표 색(맞은 건물이 번쩍이는 색). 카드 불빛(app.css data-fx)의 --fx3과 같아요 */
export const HIT_COLOR = {
  missile: '#ff7a2f', fire: '#e5484d', quake: '#a87a4a', flood: '#2f8fe0', lightning: '#9b7bff',
  typhoon: '#3fa9a5', gas: '#7fae2e', cash: '#2fae5c', chain: '#d7263d',
};

// ── 건물 몸체: 지면 마름모(왼쪽 x-f, 앞 x·g+f/2, 오른쪽 x+f)를 h만큼 세운 기둥이에요(index.js groundPaint와 같은 모양)
function geo(s, x, y, S) {
  return s ? { x: s.x, g: s.ground, f: s.w * 0.29, h: s.body * 0.97 } : { x, g: y + 24 * S, f: 18 * S, h: 48 * S };
}
const baseY = (G, px) => G.g + G.f / 2 * (1 - Math.min(1, Math.abs(px - G.x) / G.f));
/** 벽 위의 점. u는 -1(왼쪽 모서리)~0(앞 모서리)~1(오른쪽 모서리), v는 0(밑동)~1(지붕선) */
const facePt = (G, u, v) => { const px = G.x + u * G.f; return [px, baseY(G, px) - v * G.h]; };

// ── 파편: 속도·중력·공기 저항으로 날고, fy(바닥)에 닿으면 통통 튀다 멈춰요
function burst(n, make) { return Array.from({ length: n }, make); }
function stepAll(ps, dt) {
  const s = dt / 1000;
  for (const p of ps) {
    p.age += dt;
    if (p.age < 0) continue;
    const drag = p.drag ? Math.pow(p.drag, s * 60) : 1;
    p.vx *= drag; p.vy = p.vy * drag + (p.g || 0) * s;
    p.x += p.vx * s; p.y += p.vy * s;
    if (p.spin) p.rot += p.spin * s;
    if (p.fy != null && p.y > p.fy && p.vy > 0) {
      p.y = p.fy;
      if (p.vy > 70) { p.vy *= -0.32; p.vx *= 0.55; p.spin = (p.spin || 0) * 0.5; }
      else { p.vy = 0; p.vx *= 0.6; p.g = 0; p.spin = 0; }
    }
  }
}
const alive = p => p.age >= 0 && p.age < p.life;
const outro = (p, from = 0.7) => 1 - clamp((p.age / p.life - from) / (1 - from));   // 수명 끝 무렵에만 흐려져요

// 연기·먼지·물보라 뭉치(index.js의 연기 그림에 색을 입힌 것). 커지면서 옅어져요
function puff(img, x, y, o = {}) {
  return { img, x, y, vx: o.vx || 0, vy: o.vy || 0, drag: o.drag ?? 0.95, g: o.g || 0, age: -(o.delay || 0), life: o.life || 900,
           s0: o.s0 || 8, s1: o.s1 || 26, a: o.a ?? 0.8, fr: o.fr };
}
function drawPuffs(c, ps, img, art) {
  for (const p of ps) {
    if (!alive(p)) continue;
    const im = img?.[p.img]; if (!im) continue;
    const k = p.age / p.life, sz = p.s0 + (p.s1 - p.s0) * eo(k * 1.3);
    c.globalAlpha = p.a * Math.min(1, k * 6) * (1 - k);
    if (p.fr != null && art?.gas) { const F = art.gas.frame; c.drawImage(im, p.fr * F, 0, F, F, p.x - sz / 2, p.y - sz / 2, sz, sz); }
    else c.drawImage(im, p.x - sz / 2, p.y - sz / 2, sz, sz);
  }
}

// 돌·벽돌 조각: 밝은 면과 그늘진 면 두 톤으로 그려서 마을 그림처럼 입체감이 나요
function drawChunks(c, ps, S) {
  for (const p of ps) {
    if (!alive(p)) continue;
    const r = p.r;
    c.globalAlpha = outro(p); c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
    c.fillStyle = p.col; c.strokeStyle = 'rgba(45,35,25,0.45)'; c.lineWidth = 0.7 * S;
    c.beginPath(); c.moveTo(-r, -r * 0.5); c.lineTo(r * 0.3, -r); c.lineTo(r, -r * 0.2); c.lineTo(r * 0.6, r * 0.8); c.lineTo(-r * 0.6, r * 0.7); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.moveTo(r * 0.6, r * 0.8); c.lineTo(r, -r * 0.2); c.lineTo(0, 0); c.lineTo(-r * 0.6, r * 0.7); c.closePath(); c.fill();
    c.restore();
  }
}
const CONCRETE = ['#d9d2c3', '#b9b1a2', '#9a9184', '#c97b5a', '#a65d43'];

// 불티·쇳불티: 날아가는 방향으로 짧은 선
function drawStreaks(c, ps, S, hot = '#fff6d0', cool = '#ff9a3d') {
  c.lineCap = 'round'; c.lineWidth = 1.3 * S;
  for (const p of ps) {
    if (!alive(p)) continue;
    const q = p.age / p.life;
    c.globalAlpha = 1 - q; c.strokeStyle = q < 0.35 ? hot : cool;
    c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); c.stroke();
  }
}

// 불혀: 바닥이 둥글고 끝이 흔들리는 물방울 모양 두 겹(주황 겉불, 노란 속불)
function tongue(c, x, y, w, h, sway) {
  c.beginPath(); c.moveTo(x - w / 2, y);
  c.quadraticCurveTo(x - w * 0.6, y - h * 0.5, x + sway, y - h);
  c.quadraticCurveTo(x + w * 0.6, y - h * 0.5, x + w / 2, y);
  c.quadraticCurveTo(x, y + w * 0.3, x - w / 2, y); c.closePath(); c.fill();
}
function flame(c, x, y, w, h, t, ph) {
  if (h <= 0.5) return;
  const sway = Math.sin(t / 60 + ph) * w * 0.35, flick = 0.85 + 0.15 * Math.sin(t / 37 + ph * 3);
  c.fillStyle = '#e8501f'; tongue(c, x, y, w, h * flick, sway);
  c.fillStyle = '#ff9a2e'; tongue(c, x, y, w * 0.72, h * 0.75 * flick, sway * 0.8);
  c.fillStyle = '#ffd95a'; tongue(c, x, y + w * 0.05, w * 0.4, h * 0.42 * flick, sway * 0.5);
}

// 벽에 붙은 얼룩(그을음·잉크): 울퉁불퉁한 덩어리 + 주변 튄 자국
function blot(n, r) {
  return { edge: burst(n, () => rnd(0.7, 1.15) * r), drops: burst(6, () => ({ an: rnd(0, TAU), d: rnd(1.2, 1.9) * r, r: rnd(0.12, 0.3) * r })) };
}
function drawBlot(c, x, y, b, k, squash = 0.8) {
  c.beginPath();
  b.edge.forEach((r, i) => { const an = i / b.edge.length * TAU; to(c, i, x + Math.cos(an) * r * k, y + Math.sin(an) * r * k * squash); });
  c.closePath(); c.fill();
  for (const d of b.drops) { c.beginPath(); c.arc(x + Math.cos(d.an) * d.d * k, y + Math.sin(d.an) * d.d * k * squash, d.r * k, 0, TAU); c.fill(); }
}

// ── 연출별 타격 이펙트. (x, y)는 맞는 자리, S는 크기 배율(건물 크기·손실률), G는 건물 몸체
const HITS = {
  missile(x, y, S, G) {
    const scorch = blot(11, 9 * S);
    const chunks = burst(12, () => ({ x, y, vx: rnd(-1, 1) * rnd(90, 210) * S, vy: rnd(-260, -90) * S, g: 900, age: 0, life: rnd(900, 1200), rot: rnd(0, TAU), spin: rnd(-12, 12),
      r: rnd(1.8, 3.6) * S, col: pick(CONCRETE), fy: G.g + rnd(0, G.f * 0.6) }));
    const puffs = [
      ...burst(6, (_, i) => puff('smoke', x + rnd(-6, 6) * S, y + rnd(-4, 4) * S, { vx: rnd(-12, 12) * S, vy: rnd(-46, -24) * S, drag: 0.985, delay: i * 50, life: rnd(1000, 1300), s0: 10 * S, s1: rnd(30, 42) * S, a: 0.7 })),
      ...burst(6, () => puff('dust', G.x + rnd(-G.f, G.f), G.g + rnd(0, G.f * 0.4), { vx: rnd(-1, 1) * 60 * S, vy: rnd(-12, -4) * S, delay: rnd(120, 260), life: rnd(700, 950), s0: 8 * S, s1: rnd(20, 28) * S, a: 0.65 })),
    ];
    return { life: 1350, update(dt) { stepAll(chunks, dt); stepAll(puffs, dt); }, draw(c, t, img, art) {
      const k = eo(t / 90), a = fade(t, 700, 1300);                                     // 그을음: 순간 번지고 천천히 옅어져요(곧 파손 그림으로 바뀌어요)
      if (a > 0) { c.globalAlpha = 0.6 * a; c.fillStyle = '#2b2522'; drawBlot(c, x, y, scorch, k); }
      if (t < 120) { c.globalAlpha = 0.5 * (1 - t / 120); c.fillStyle = '#ffb35c'; drawBlot(c, x, y, scorch, k * 0.6); }   // 불붙는 순간의 짧은 주황 열기
      drawPuffs(c, puffs, img, art);
      drawChunks(c, chunks, S);
    } };
  },

  gas(x, y, S, G) {
    const wrap = burst(10, (_, i) => {                                                     // 건물 양옆에서 생겨 벽을 감싸며 안쪽·위로 기어가요
      const side = i % 2 ? 1 : -1, v = rnd(0.05, 0.75), [px, py] = facePt(G, side * rnd(1.05, 1.35), v);
      return puff('gas', px, py, { vx: -side * rnd(14, 30) * S, vy: rnd(-26, -10) * S, drag: 0.99, delay: i * 45, life: rnd(1000, 1300), s0: 12 * S, s1: rnd(30, 40) * S, a: 0.75, fr: Math.floor(rnd(0, 9)) });
    });
    const low = burst(5, (_, i) => puff('gasDark', G.x + rnd(-G.f, G.f), G.g + rnd(-2, G.f * 0.4), { vx: rnd(-20, 20) * S, vy: -rnd(4, 10) * S, delay: 80 + i * 60, life: rnd(1000, 1250), s0: 10 * S, s1: rnd(26, 34) * S, a: 0.55 }));
    const virus = burst(6, (_, i) => { const [px, py] = facePt(G, rnd(-0.8, 0.8), rnd(0.2, 0.7)); return { x: px, y: py, vx: rnd(-10, 10) * S, vy: -rnd(22, 40) * S, drag: 0.99, age: -(150 + i * 70), life: rnd(800, 1000), ph: rnd(0, TAU), r: rnd(2.6, 3.6) * S, rot: rnd(0, TAU), spin: rnd(-2, 2) }; });
    return { life: 1450, update(dt) { stepAll(wrap, dt); stepAll(low, dt); stepAll(virus, dt); }, draw(c, t, img, art) {
      drawPuffs(c, low, img, art);
      drawPuffs(c, wrap, img, art);
      for (const p of virus) {                                                           // 바이러스 알갱이: 동글동글 돌기 달린 공이 흔들리며 떠올라요
        if (!alive(p)) continue;
        const q = p.age / p.life, sc = Math.min(1, q * 5), vx = p.x + Math.sin(p.ph + p.age / 140) * 3 * S;
        c.globalAlpha = sc * outro(p, 0.6); c.fillStyle = '#97A866'; c.strokeStyle = '#3F4A26'; c.lineWidth = 0.8 * S;
        for (let i = 0; i < 7; i++) { const an = p.rot + i * TAU / 7; c.beginPath(); c.arc(vx + Math.cos(an) * p.r * 1.35 * sc, p.y + Math.sin(an) * p.r * 1.35 * sc, p.r * 0.32 * sc, 0, TAU); c.fill(); c.stroke(); }
        c.beginPath(); c.arc(vx, p.y, p.r * sc, 0, TAU); c.fill(); c.stroke();
      }
    } };
  },

  quake(x, y, S, G) {
    const dust = burst(14, (_, i) => {                                                  // 밑동에서 땅을 따라(아이소 타원) 퍼지는 흙먼지
      const an = i / 14 * TAU + rnd(-0.2, 0.2), ex = Math.cos(an), ey = Math.sin(an) * 0.5;
      return puff('dust', G.x + ex * G.f * 0.9, G.g + G.f * 0.15 + ey * G.f * 0.9, { vx: ex * rnd(70, 110) * S, vy: ey * rnd(70, 110) * S - 6 * S, drag: 0.93, delay: rnd(0, 60), life: rnd(800, 1050), s0: 10 * S, s1: rnd(24, 34) * S, a: 0.75 });
    });
    const ground = [[-1, 0.5], [1, 0.5], [-1, -0.5], [1, -0.5]].map(([dx, dy]) => {   // 땅의 금: 아이소 방향(2:1)으로 뻗어요
      const len = rnd(22, 36) * S, sx = G.x + dx * G.f * 0.6, sy = G.g + G.f * 0.2 + dy * G.f * 0.3, pts = [[sx, sy]];
      for (let i = 1; i <= 4; i++) { const k = i / 4; pts.push([sx + dx * len * k + rnd(-2, 2) * S, sy + dy * len * k + rnd(-2, 2) * S]); }
      return pts;
    });
    const crack = [];                                                                    // 벽의 금: 왼쪽 위에서 오른쪽 아래로 꺾여 내려가는 '하락 차트' 모양
    for (let i = 0; i <= 7; i++) { const k = i / 7; crack.push(facePt(G, -0.85 + 1.7 * k, 0.78 - 0.55 * k + (i % 2 ? 0.07 : -0.04) * (i && i < 7 ? 1 : 0))); }
    const chunks = burst(7, () => { const [px, py] = facePt(G, rnd(-0.9, 0.9), 1); return { x: px, y: py, vx: rnd(-40, 40) * S, vy: rnd(-90, -20) * S, g: 900, age: -rnd(60, 220), life: rnd(900, 1100), rot: rnd(0, TAU), spin: rnd(-8, 8), r: rnd(1.8, 3.2) * S, col: pick(CONCRETE), fy: G.g + rnd(G.f * 0.1, G.f * 0.7) }; });
    return { life: 1400, update(dt) { stepAll(dust, dt); stepAll(chunks, dt); }, draw(c, t, img, art) {
      const g = eo(t / 160), a = fade(t, 800, 1350);
      if (a > 0) {
        c.lineJoin = 'round'; c.lineCap = 'round';
        c.globalAlpha = 0.75 * a; c.strokeStyle = '#4a3726'; c.lineWidth = 1.6 * S;
        for (const pts of ground) { path(c, pts.slice(0, Math.max(2, Math.ceil(pts.length * g)))); c.stroke(); }
        const w = eo((t - 40) / 260);
        if (w > 0) {
          const n = Math.max(2, Math.ceil(crack.length * w));
          c.globalAlpha = 0.5 * a; c.strokeStyle = '#fff'; c.lineWidth = 2.6 * S; path(c, crack.slice(0, n)); c.stroke();   // 금 가장자리의 밝은 테두리(벽이 갈라진 단면)
          c.globalAlpha = 0.9 * a; c.strokeStyle = '#33261b'; c.lineWidth = 1.4 * S; path(c, crack.slice(0, n)); c.stroke();
        }
      }
      drawPuffs(c, dust, img, art);
      drawChunks(c, chunks, S);
    } };
  },

  flood(x, y, S, G) {
    const sheet = burst(10, (_, i) => { const u = -1.1 + 2.2 * i / 9, [px, py] = facePt(G, u, 0); return puff('spray', px, py + 2 * S, { vx: u * 20 * S, vy: -rnd(60, 110) * S, g: 160, drag: 0.96, delay: Math.abs(u) * 60, life: rnd(600, 800), s0: 8 * S, s1: rnd(20, 28) * S, a: 0.85 }); });
    const drops = burst(16, () => { const [px, py] = facePt(G, rnd(-1, 1), 0.05); return { x: px, y: py, vx: rnd(-1, 1) * rnd(40, 110) * S, vy: -rnd(140, 240) * S, g: 760, age: -rnd(0, 120), life: rnd(500, 700), r: rnd(1.3, 2.3) * S, col: Math.random() < 0.5 ? '#eaf6ff' : '#8fcaf5' }; });
    return { life: 1300, update(dt) { stepAll(sheet, dt); stepAll(drops, dt); }, draw(c, t, img, art) {
      const lvl = t < 260 ? eo(t / 260) * 0.24 : t < 600 ? 0.24 : 0.24 * (1 - eo((t - 600) / 600));   // 물이 차올랐다 빠져요
      if (lvl > 0.005) {
        const top = [];
        for (let i = 0; i <= 12; i++) { const u = -1 + i / 6, [px, py] = facePt(G, u, lvl); top.push([px, py + Math.sin(u * 5 + t / 80) * 1.3 * S]); }
        c.globalAlpha = 0.5; c.fillStyle = '#3d8fde';
        path(c, top); c.lineTo(G.x + G.f, G.g); c.lineTo(G.x, G.g + G.f / 2); c.lineTo(G.x - G.f, G.g); c.closePath(); c.fill();
        c.globalAlpha = 0.9; c.strokeStyle = '#f2faff'; c.lineWidth = 1.6 * S; c.lineJoin = 'round'; path(c, top); c.stroke();   // 물 위 거품선
      }
      drawPuffs(c, sheet, img, art);
      for (const p of drops) if (alive(p)) {                                             // 물방울: 날아가는 쪽으로 길쭉하게
        const an = Math.atan2(p.vy, p.vx), sp = Math.min(2.5, Math.hypot(p.vx, p.vy) / 120);
        c.globalAlpha = outro(p, 0.5); c.fillStyle = p.col;
        c.save(); c.translate(p.x, p.y); c.rotate(an); c.beginPath(); c.ellipse(0, 0, p.r * (1 + sp), p.r, 0, 0, TAU); c.fill(); c.restore();
      }
    } };
  },

  fire(x, y, S, G) {
    const wins = [[-0.6, rnd(0.55, 0.7)], [0.45, rnd(0.6, 0.75)], [-0.15, rnd(0.25, 0.4)]].map(([u, v], i) => {
      const [px, py] = facePt(G, u, v), slope = u < 0 ? 0.5 : -0.5;                    // 창문은 벽면 기울기를 따라 비스듬해요
      return { x: px, y: py, slope, d: i * 110, w: 5.5 * S, h: 6 * S, ph: rnd(0, TAU),
        glass: burst(5, () => ({ x: px, y: py, vx: rnd(-50, 50) * S + slope * -60 * S, vy: rnd(-70, -20) * S, g: 700, age: -i * 110, life: rnd(500, 700), rot: rnd(0, TAU), spin: rnd(-14, 14), r: rnd(1.2, 2) * S })) };
    });
    const smoke = wins.flatMap(w => burst(2, (_, j) => puff('smoke', w.x, w.y - 8 * S, { vx: rnd(-6, 10) * S, vy: -rnd(24, 36) * S, drag: 0.99, delay: w.d + 260 + j * 160, life: rnd(900, 1100), s0: 8 * S, s1: rnd(24, 32) * S, a: 0.6 })));
    const embers = burst(10, () => { const w = pick(wins); return { x: w.x + rnd(-3, 3) * S, y: w.y - 4 * S, vx: rnd(-25, 25) * S, vy: -rnd(50, 110) * S, drag: 0.97, g: -20, age: -(w.d + rnd(80, 500)), life: rnd(500, 800), ph: rnd(0, TAU) }; });
    const glass = wins.flatMap(w => w.glass);
    return { life: 1400, update(dt) { stepAll(glass, dt); stepAll(smoke, dt); stepAll(embers, dt); }, draw(c, t, img, art) {
      drawPuffs(c, smoke, img, art);
      for (const w of wins) {
        const u = t - w.d; if (u < 0) continue;
        const a = fade(u, 900, 1250);
        c.globalAlpha = 0.85 * a; c.fillStyle = '#2a1a14';                               // 깨져서 시커멓게 탄 창
        c.beginPath(); c.moveTo(w.x - w.w / 2, w.y - w.h / 2 - w.slope * w.w / 2); c.lineTo(w.x + w.w / 2, w.y - w.h / 2 + w.slope * w.w / 2);
        c.lineTo(w.x + w.w / 2, w.y + w.h / 2 + w.slope * w.w / 2); c.lineTo(w.x - w.w / 2, w.y + w.h / 2 - w.slope * w.w / 2); c.closePath(); c.fill();
        const fh = (u < 140 ? eo(u / 140) * 1.25 : 1.25 - 0.25 * eo((u - 140) / 200)) * 17 * S * a;   // 불길: 확 솟았다 자리 잡고 줄어요
        c.globalAlpha = 1; flame(c, w.x, w.y + w.h * 0.3, w.w * 1.9, fh, t, w.ph);
      }
      c.fillStyle = '#d9eefa'; c.strokeStyle = 'rgba(80,120,150,0.6)'; c.lineWidth = 0.5 * S;  // 유리 조각
      for (const p of glass) if (alive(p)) { c.globalAlpha = outro(p, 0.5); c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.moveTo(-p.r, p.r * 0.6); c.lineTo(p.r * 0.2, -p.r); c.lineTo(p.r, p.r * 0.7); c.closePath(); c.fill(); c.stroke(); c.restore(); }
      for (const p of embers) if (alive(p)) { const q = p.age / p.life; c.globalAlpha = (1 - q) * (0.6 + 0.4 * Math.sin(p.ph + p.age / 40)); c.fillStyle = q < 0.4 ? '#ffd34d' : '#ff6a1f'; c.beginPath(); c.arc(p.x + Math.sin(p.ph + p.age / 120) * 3 * S, p.y, 1.2 * S, 0, TAU); c.fill(); }
    } };
  },

  lightning(x, y, S, G) {
    let arcs = [], next = 0;
    const roof = [G.x, G.g - G.h - G.f / 2 + 4 * S];
    const edges = [-1, 0, 1].map(u => [facePt(G, u, 1), facePt(G, u, 0)]);              // 건물 세 모서리를 타고 땅까지 흘러내려요
    const sparks = burst(16, () => { const an = rnd(-Math.PI * 0.95, -Math.PI * 0.05); return { x: roof[0] + rnd(-4, 4) * S, y: roof[1], vx: Math.cos(an) * rnd(60, 170) * S, vy: Math.sin(an) * rnd(60, 170) * S, g: 650, drag: 0.98, age: -rnd(0, 120), life: rnd(500, 800), fy: G.g + rnd(0, G.f * 0.5) }; });
    const smoke = burst(3, (_, i) => puff('smoke', roof[0] + rnd(-5, 5) * S, roof[1] - 4 * S, { vx: rnd(-6, 10) * S, vy: -rnd(22, 34) * S, drag: 0.99, delay: 120 + i * 120, life: rnd(900, 1100), s0: 8 * S, s1: rnd(22, 30) * S, a: 0.55 }));
    return { life: 1300, update(dt, t) {
      stepAll(sparks, dt); stepAll(smoke, dt);
      if (t >= next && t < 420) {                                                       // 전기는 60ms마다 모양을 바꿔 지지직 떨려요
        next = t + 60;
        const jag = (a, b, n) => { const pts = [a]; for (let i = 1; i < n; i++) { const k = i / n; pts.push([a[0] + (b[0] - a[0]) * k + rnd(-2.5, 2.5) * S, a[1] + (b[1] - a[1]) * k]); } pts.push(b); return pts; };
        const reach = clamp(t / 180);                                                     // 위에서 아래로 내려가며 퍼져요
        arcs = edges.map(([top, bot]) => jag(top, [top[0] + (bot[0] - top[0]) * reach, top[1] + (bot[1] - top[1]) * reach], 6));
      }
    }, draw(c, t, img, art) {
      drawPuffs(c, smoke, img, art);
      const on = t < 420 && Math.floor(t / 60) % 3 !== 2;                                 // 두 번 깜빡여요
      if (on) {
        c.lineJoin = 'round'; c.lineCap = 'round';
        for (const pts of arcs) {
          c.globalAlpha = 0.7; c.strokeStyle = '#7a5cff'; c.lineWidth = 4.6 * S; path(c, pts); c.stroke();
          c.globalAlpha = 1; c.strokeStyle = '#f4f0ff'; c.lineWidth = 2 * S; path(c, pts); c.stroke();
        }
      }
      if (t < 260) { c.globalAlpha = 0.55 * fade(t, 0, 260); c.fillStyle = '#2b2440'; c.beginPath(); c.ellipse(roof[0], roof[1] + 2 * S, 6 * S, 3 * S, 0, 0, TAU); c.fill(); }   // 지붕 위 탄 자국
      drawStreaks(c, sparks, S, '#ffffff', '#c9b8ff');
    } };
  },

  typhoon(x, y, S, G) {
    const bits = burst(12, (_, i) => {                                                      // 지붕 기와·간판 조각이 뜯겨 오른쪽(바람 방향)으로 날아가요
      const [px, py] = facePt(G, rnd(-0.9, 0.9), rnd(0.75, 1.02));
      return { x: px, y: py, vx: rnd(150, 300) * S, vy: rnd(-110, -30) * S, g: 260, drag: 0.95, age: -i * 45, life: rnd(800, 1100), rot: rnd(0, TAU), spin: rnd(6, 16), flip: rnd(0, TAU),
               w: rnd(5.5, 9) * S, h: rnd(2.6, 4) * S, col: pick(['#b5654a', '#c9774f', '#8a8f99', '#e9c46a', '#f3efe6']) };
    });
    const spray = burst(6, (_, i) => { const [px, py] = facePt(G, -1.15, rnd(0.1, 0.8)); return puff('spray', px, py, { vx: rnd(110, 170) * S, vy: rnd(-12, 6) * S, drag: 0.96, delay: i * 50, life: rnd(600, 800), s0: 8 * S, s1: rnd(20, 26) * S, a: 0.7 }); });
    const rain = burst(22, () => ({ x: G.x + rnd(-G.f * 1.6, G.f * 0.8), y: G.g - G.h * rnd(0.1, 1.3), d: rnd(0, 420), len: rnd(7, 12) * S }));
    return { life: 1300, update(dt) { stepAll(bits, dt); stepAll(spray, dt); }, draw(c, t, img, art) {
      c.lineCap = 'round'; c.strokeStyle = '#cfe6f5'; c.lineWidth = 1 * S;              // 비스듬히 때리는 빗줄기
      for (const r of rain) {
        const u = (t - r.d) / 260; if (u < 0 || u > 1) continue;
        const px = r.x + u * 30 * S, py = r.y + u * 60 * S;
        c.globalAlpha = 0.75 * Math.sin(u * Math.PI); c.beginPath(); c.moveTo(px, py); c.lineTo(px - r.len * 0.45, py - r.len); c.stroke();
      }
      drawPuffs(c, spray, img, art);
      for (const p of bits) if (alive(p)) {                                              // 팔랑팔랑 뒤집히며(세로 폭이 변해요) 날아가요
        const sy = Math.abs(Math.cos(p.flip + p.age / 70)) * 0.85 + 0.15;
        c.globalAlpha = outro(p, 0.6); c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, sy);
        c.fillStyle = p.col; c.strokeStyle = 'rgba(45,35,25,0.45)'; c.lineWidth = 0.7 * S;
        c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
      }
    } };
  },

  cash(x, y, S, G) {
    const bills = burst(10, (_, i) => {                                                    // 창문으로 빠져나가는 지폐: 공기에 떠서 천천히 팔랑이며 내려와요
      const side = i % 2 ? 1 : -1, [px, py] = facePt(G, side * rnd(0.3, 0.8), rnd(0.35, 0.8));
      return { x: px, y: py, vx: side * rnd(60, 130) * S, vy: -rnd(30, 80) * S, g: 130, drag: 0.92, age: -i * 55, life: rnd(1000, 1250), rot: rnd(-0.6, 0.6), spin: rnd(-3, 3), flip: rnd(0, TAU), ph: rnd(0, TAU) };
    });
    const [dx, dy] = facePt(G, 0, 0);                                                   // 문 앞(앞 모서리 밑동)으로 쏟아지는 동전
    const coins = burst(9, () => ({ x: dx + rnd(-3, 3) * S, y: dy - 3 * S, vx: rnd(-1, 1) * rnd(30, 90) * S, vy: -rnd(60, 150) * S, g: 800, age: -rnd(80, 300), life: rnd(900, 1150), rot: rnd(0, TAU), spin: rnd(10, 20), r: rnd(2.2, 3) * S, fy: dy + rnd(2, 12) * S }));
    return { life: 1500, update(dt) { stepAll(bills, dt); stepAll(coins, dt); }, draw(c) {
      for (const p of bills) if (alive(p)) {
        const sy = Math.abs(Math.cos(p.flip + p.age / 110)) * 0.8 + 0.2;
        c.globalAlpha = outro(p, 0.65); c.save(); c.translate(p.x + Math.sin(p.ph + p.age / 160) * 4 * S, p.y); c.rotate(p.rot); c.scale(1, sy);
        c.fillStyle = '#7cc47f'; c.strokeStyle = '#2f7a43'; c.lineWidth = 0.7 * S;
        c.fillRect(-4 * S, -2.2 * S, 8 * S, 4.4 * S); c.strokeRect(-4 * S, -2.2 * S, 8 * S, 4.4 * S);
        c.fillStyle = '#d4efd2'; c.beginPath(); c.arc(0, 0, 1.2 * S, 0, TAU); c.fill(); c.restore();
      }
      for (const p of coins) if (alive(p)) {                                             // 금화: 빙글빙글 돌며(가로 폭이 변해요) 튀다 멈춰요
        const w = p.g ? Math.abs(Math.cos(p.rot)) * p.r + 0.5 : p.r, flat = p.g ? p.r : p.r * 0.5;
        c.globalAlpha = outro(p); c.fillStyle = '#e8b84a'; c.strokeStyle = '#a9781e'; c.lineWidth = 0.8 * S;
        c.beginPath(); c.ellipse(p.x, p.y, w, flat, 0, 0, TAU); c.fill(); c.stroke();
      }
    } };
  },

  chain(x, y, S, G) {
    const ink = blot(12, 7 * S);
    const drips = burst(3, () => ({ dx: rnd(-5, 5) * S, len: rnd(6, 12) * S, d: rnd(120, 260) }));
    const v = clamp((G.g - y) / G.h);                                                     // 도장 높이에서 사슬이 조여요
    const sides = [-1, 1].map(side => facePt(G, side, v));
    const sparks = sides.flatMap(([px, py], i) => burst(7, () => { const side = i ? 1 : -1, an = (side > 0 ? 0 : Math.PI) + rnd(-0.9, 0.9); return { x: px, y: py, vx: Math.cos(an) * rnd(90, 190) * S, vy: Math.sin(an) * rnd(90, 190) * S - 30 * S, g: 500, drag: 0.94, age: 0, life: rnd(260, 420) }; }));
    const dust = sides.flatMap(([px, py], i) => burst(3, () => puff('dust', px, py + rnd(-6, 6) * S, { vx: (i ? 1 : -1) * rnd(40, 70) * S, vy: rnd(-10, 4) * S, drag: 0.94, delay: rnd(0, 80), life: rnd(650, 850), s0: 6 * S, s1: rnd(16, 22) * S, a: 0.7 })));
    return { life: 1400, update(dt) { stepAll(sparks, dt); stepAll(dust, dt); }, draw(c, t, img, art) {
      drawPuffs(c, dust, img, art);
      const k = t < 70 ? eo(t / 70) * 1.15 : 1.15 - 0.15 * eo((t - 70) / 120), a = fade(t, 900, 1350);   // 빨간 '압류' 도장 잉크: 탁 찍혀 번지고 흘러내려요
      if (a > 0) {
        c.globalAlpha = 0.85 * a; c.fillStyle = '#c81e3a'; drawBlot(c, x, y, ink, k);
        c.strokeStyle = '#c81e3a'; c.lineCap = 'round'; c.lineWidth = 1.6 * S;
        for (const d of drips) { const l = d.len * eo((t - d.d) / 500); if (l > 0) { c.beginPath(); c.moveTo(x + d.dx, y + 3 * S); c.lineTo(x + d.dx, y + 3 * S + l); c.stroke(); c.beginPath(); c.arc(x + d.dx, y + 3 * S + l, 1.1 * S, 0, TAU); c.fill(); } }
      }
      drawStreaks(c, sparks, S, '#fff1c2', '#ff9a3d');
    } };
  },
};

/** 타격 이펙트 하나. playAttack의 그리기 목록에 넣는 {z, update, draw} 모양이에요. img·art는 index.js의 연기·가스 그림이에요 */
export function hitEffect(kind, x, y, { S = 1, s, img, art } = {}) {
  const fx = (HITS[kind] || HITS.missile)(x, y, S, geo(s, x, y, S));
  let t = 0;
  return { z: 6, update(dt) { t += dt; fx.update?.(dt, t); return t < fx.life; }, draw(c) {
    c.save(); fx.draw(c, t, img, art); c.restore();
  } };
}
