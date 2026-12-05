import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRACTICE, STAGES } from '../src/fortfolio/data.js';
import { planStreet, streetBounds, spriteRect } from '../src/fortfolio/street/layout.js';

const { learningHoldings, learningResult } = await import('../src/fortfolio/learning.js');
const stage = STAGES[0];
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

for (const village of [PRACTICE, ...STAGES]) {
  const holdings = learningHoldings(village);
  assert.equal(new Set(holdings.map(h => h.id)).size, holdings.length);
  assert.equal(planStreet(holdings).unplaced.length, 0);
}
const etfStage = STAGES.at(-1);
const etf = learningResult('15:1', etfStage, 'crisis', learningHoldings(etfStage)).buildings[0];
assert.equal(etf.toStage, 'moderate');
assert.ok(!Object.keys(manifest.assets).some(key => key.startsWith('etf-')));
console.log('학습 결과 계약, 정상/경미/중간/심각, 필지·프레임 고정, ETF 예외 확인');
