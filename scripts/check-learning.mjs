import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARD_SECTOR, IMP, K, LEGACY_STAGES, PRACTICE, STAGES, STOCKS } from '../src/fortfolio/data.js';
import { planStreet, streetBounds, spriteRect } from '../src/fortfolio/street/layout.js';

const { learningHoldings, learningResult } = await import('../src/fortfolio/learning.js');
const stage = LEGACY_STAGES[0];   // 실제 계정(서버 마을 1~15)이 쓰는 예전 단계표로 결과 계약을 확인해요
const holdings = learningHoldings(stage);
const result = learningResult('1:1', stage, 'chip', holdings);
assert.equal(result.source, 'education');
assert.equal(result.attemptId, '1:1');
assert.equal(result.targetId, '1');
assert.equal(result.cardId, 'chip');
assert.equal(result.villageReturnPercent, -24.1);
assert.deepEqual(result.buildings.map(({id, returnPercent, fromStage, toStage}) =>
  [id, returnPercent, fromStage, toStage]), [
  ['learning:1:삼성전자', -28, 'normal', 'severe'],
  ['learning:1:SK하이닉스', -28, 'normal', 'severe'],
  ['learning:1:KB금융', -2, 'normal', 'normal'],
]);

const crisis = learningResult('1:2', stage, 'crisis', holdings);
assert.deepEqual(crisis.buildings.map(b => b.toStage), ['moderate', 'moderate', 'severe']);
assert.deepEqual(learningResult('1:3', stage, 'drug', holdings).buildings.map(b => b.toStage),
  ['normal', 'normal', 'normal']);

const manifest = JSON.parse(readFileSync(new URL('../docs/building-damage/manifest.json', import.meta.url)));
const baseline = planStreet(holdings);
const after = planStreet(holdings.map((h, i) => ({...h, loss: -crisis.buildings[i].returnPercent})), baseline.anchors);
assert.deepEqual(after.anchors, baseline.anchors);
assert.deepEqual(after.placed.map(s => spriteRect(s)), baseline.placed.map(s => spriteRect(s)));
assert.deepEqual(streetBounds(after.placed), streetBounds(baseline.placed));
for (const [i, stock] of baseline.placed.entries()) {
  assert.ok(manifest.assets[`${stock.sector}-${stock.level}`][crisis.buildings[i].toStage]);
}

// 모험 1~8단계: 업종 하나씩, 소비재 제외, 카드 4장(정답 1·오답 3), 정답만 크게 흔들어요
const lessons = STAGES.slice(0, 8);
assert.deepEqual(lessons.map(v => v.id), [1, 2, 3, 4, 5, 6, 7, 8]);
assert.deepEqual(lessons.map(v => v.s).sort(), ['energy', 'finance', 'health', 'industrial', 'it', 'materials', 'media', 'mobility']);
for (const village of lessons) {
  const {lesson} = village;
  assert.ok(village.hold.every(([, sector]) => sector === village.s), village.t + ': 한 업종만');
  assert.equal(village.hold.reduce((sum, [, , weight]) => sum + weight, 0), 100);
  assert.equal(lesson.wrong.length, 3);
  assert.equal(new Set([lesson.right, ...lesson.wrong]).size, 4);
  const at = K.indexOf(village.s);
  assert.ok(IMP[lesson.right][at] <= -25, village.t + ': 정답 카드는 크게');
  for (const wrong of lesson.wrong) {
    assert.ok(IMP[wrong][at] > -2, village.t + ': 오답 카드는 거의 영향 없음');
    assert.notEqual(CARD_SECTOR[wrong], village.s);
  }
  const holdings = learningHoldings(village);
  assert.ok(learningResult('x', village, lesson.right, holdings).buildings.every(b => b.toStage === 'severe'));
  for (const wrong of lesson.wrong) assert.ok(learningResult('x', village, wrong, holdings).buildings.every(b => b.toStage === 'normal'));
}
for (const village of [PRACTICE, ...STAGES]) {
  const holdings = learningHoldings(village);
  assert.equal(new Set(holdings.map(h => h.id)).size, holdings.length);
  assert.equal(planStreet(holdings).unplaced.length, 0);
}
// ETF는 게임에서 뺐어요: 어떤 마을·종목에도 ETF가 없고, 모든 건물에 파손 그림이 있어요
assert.ok(!Object.values(STOCKS).some(([, sector]) => sector === 'etf'));
const lastStage = LEGACY_STAGES.at(-1);
assert.ok([PRACTICE, ...STAGES, ...LEGACY_STAGES].every(v => v.hold.every(([, sector]) => sector !== 'etf')));
for (const b of learningResult('15:1', lastStage, 'crisis', learningHoldings(lastStage)).buildings) assert.notEqual(b.toStage, 'normal');
console.log('학습 결과 계약, 정상/경미/중간/심각, 필지·프레임 고정, ETF 없음 확인');
