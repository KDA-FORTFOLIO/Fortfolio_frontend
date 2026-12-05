// 키움 거리의 자산과 앵커 계약을 확인해요. 의존성 없이 `npm run check:street`로 실행해요.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BLOCKS_BY_ID, P, W, cameraLimits, damageState, frameCamera, levelFor, planStreet, screen, spriteRect, streetBounds } from '../src/fortfolio/street/layout.js';

const root = new URL('../', import.meta.url);
const hash = path => createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex');

// ── 자산: 승인본과 바이트가 같아야 해요
const manifest = JSON.parse(readFileSync(new URL('docs/building-damage/manifest.json', root)));
assert.equal(hash(`docs/building-damage/${manifest.normalAtlas.path}`), manifest.normalAtlas.sha256, '아틀라스');
const frames = Object.values(manifest.assets).flatMap(states => Object.values(states));
assert.equal(frames.length, 108, '파손 프레임 수');
for (const frame of frames) assert.equal(hash(`docs/building-damage/${frame.path}`), frame.sha256, frame.path);
assert.equal(hash('src/fortfolio/street/cars.png'), '917b6e147e882dca84919d29bbe47dd9baba21634923b2d55554f2d3596eb10d', '차량 그림');
assert.equal(hash('docs/kiwoom-street/approved-preview.html'), 'bc8d09f31b2483d304a3bceebe523a601c9b34a9644f63aeb1f4c34b661a1cf8', '승인 미리보기');

// ── 배치: 보유 종목은 필지를 받거나 unplaced에 남아야 해요
const many = (count, sector = 'it') => Array.from({length: count}, (_, i) => ({id: `${sector}${i}`, name: `${sector}${i}`, sector, value: 100_000}));
const sites = plan => Object.fromEntries(plan.placed.map(s => [s.id, `${s.block}:${s.slot}`]));
const slots = Object.values(BLOCKS_BY_ID).reduce((sum, block) => sum + block.anchors.length, 0);
assert.equal(slots, 12);

for (const count of [0, 1, 12, 13, 30]) {
  const plan = planStreet(many(count));
  assert.equal(plan.placed.length, count);
  assert.equal(plan.placed.length + plan.unplaced.length, count, '빠지는 종목이 없어야 해요');
  assert.equal(new Set(Object.values(sites(plan))).size, plan.placed.length, '필지는 겹치지 않아요');
}
const sectors = ['energy', 'materials', 'industrial', 'mobility', 'it', 'finance', 'consumer', 'health', 'media', 'etf'];
assert.equal(planStreet(sectors.flatMap(sector => many(1, sector))).unplaced.length, 0);
const full = planStreet(many(12));
const growing = planStreet(many(19), full.anchors);
assert.equal(growing.placed.length, 19);
for (const [id, site] of Object.entries(sites(full))) assert.equal(sites(growing)[id], site);
for (const stock of growing.placed.slice(12)) {
  const [x, y] = P(stock.u, stock.v);
  assert.ok(x >= 80 && x <= 310 && (y < 70 || y > 450), '새 필지는 화면 위아래에 생겨요');
  const sprite = spriteRect(stock, 3);
  for (const other of growing.placed.filter(s => s.id !== stock.id)) {
    const r = spriteRect(other, 3);
    assert.ok(sprite.x >= r.x + r.w || r.x >= sprite.x + sprite.w
      || sprite.y >= r.y + r.h || r.y >= sprite.y + sprite.h, '새 건물 실루엣은 인접 건물과 겹치지 않아요');
  }
}
assert.deepEqual(sites(planStreet(many(19).reverse(), growing.anchors)), sites(growing));
const gap = planStreet(many(19).filter(s => s.id !== 'it3'), growing.anchors);
assert.deepEqual(sites(planStreet(many(19), gap.anchors)), sites(growing));
assert.equal(planStreet([{id: 'x', name: 'x', sector: 'unknown', value: 1}]).unplaced.length, 1);

// ── 앵커: 저장한 자리는 순서가 바뀌거나 다른 종목을 팔고 사도 유지돼요
const held = [...many(2, 'finance'), ...many(2, 'mobility'), ...many(1, 'health')];
const first = planStreet(held);
const again = planStreet([...held].reverse(), first.anchors);
assert.deepEqual(sites(again), sites(first));
assert.deepEqual(again.anchors, first.anchors);
const sold = planStreet([...held.slice(1), ...many(1, 'media')], first.anchors);
for (const stock of held.slice(1)) assert.equal(sites(sold)[stock.id], sites(first)[stock.id]);
assert.ok(!sold.anchors.some(([id]) => id === held[0].id), '판 종목의 자리는 비워요');
const broken = planStreet(held, [['finance0', 'nowhere', 0], ['finance1', 'start', 9], ['mobility0', 'start', 0], ['mobility1', 'start', 0], null]);
assert.equal(broken.placed.length, held.length, '잘못 저장된 앵커는 다시 배정해요');
assert.equal(new Set(Object.values(sites(broken))).size, held.length);

// ── 카메라: 320px/390px에서 HUD를 제외한 영역에 맞추고 아주 긴 마을만 세로로 이동해요.
for (const [width, safeHeight] of [[320, 288], [390, 564]]) {
  const height = safeHeight * W / width;
  for (const holdings of [[], many(1), many(2), held, sectors.flatMap(sector => many(2, sector)), many(90)]) {
    const {placed} = planStreet(holdings);
    const bounds = streetBounds(placed);
    const [left, top, right, bottom] = bounds;
    const {fit, max} = cameraLimits(bounds, placed.length, height);
    const fitted = frameCamera(bounds, height, fit);
    assert.ok(max >= fit);
    assert.ok(screen(fitted, left, top)[1] >= 0 && screen(fitted, right, bottom)[1] <= height);
    const up = frameCamera(bounds, height, max, Infinity);
    const down = frameCamera(bounds, height, max, -Infinity);
    assert.equal(up.x, down.x);
    assert.ok(screen(up, left, top)[0] > 0 && screen(down, right, bottom)[0] < W);
    assert.ok(screen(up, left, top)[1] >= 0 && screen(down, right, bottom)[1] <= height);
    if (holdings.length <= held.length) assert.equal(up.y, down.y);
    if (holdings.length === 90) assert.ok(up.y > down.y, '아주 긴 마을은 세로로 훑을 수 있어요');
  }
}

assert.deepEqual([499_999, 500_000, 2_000_000].map(levelFor), [1, 2, 3]);
assert.deepEqual([undefined, -10, 4.9, 5, 15, 25, 80].map(damageState), ['normal', 'normal', 'normal', 'minor', 'moderate', 'severe', 'severe']);

console.log(`키움 거리 확인 통과: 파손 프레임 ${frames.length}장, 아틀라스·차량·미리보기 해시, 기본 필지 ${slots}곳·확장·앵커·카메라`);
