import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARD_SECTOR, IMP, K, LEGACY_STAGES, PRACTICE, STAGES, STOCKS } from '../src/fortfolio/data.js';
import { damageState, lossOf, planStreet, streetBounds, spriteRect, weakLoss } from '../src/fortfolio/street/layout.js';

const { learningHoldings, learningResult, serverPlay, stack } = await import('../src/fortfolio/learning.js');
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
// 전투 피해(2026-12-10): 시장 평균(market)보다 더 떨어진 만큼(약점 %p)만 쌓아 단계가 올라요. 2·6·12%p에서 1·2·3단계
assert.deepEqual([0, 1.9, 2, 5.9, 6, 11.9, 12, 30].map(w => damageState(weakLoss(w))),
  ['normal', 'normal', 'minor', 'minor', 'moderate', 'moderate', 'severe', 'severe']);
assert.equal(lossOf({change: -30}), 30);                       // 약점이 없으면 예전처럼 가격 변화율
assert.equal(lossOf({change: -30, weak: 0}), 0);               // 평균만큼 떨어진 건물은 멀쩡해요
const bank = [{id: 'kb'}, {id: 'shinhan'}];
const play = (market, kb, shinhan) => ({card: 'x', market, hit: new Map([['kb', kb], ['shinhan', shinhan]])});
// 금융위기(평균 −41%)에 은행이 −36%·−45%: 많이 떨어져도 평균만큼은 회색이라 kb는 그대로, shinhan만 약점 4%p
let [one] = stack(bank, [play(-41, -36, -45)]);
assert.deepEqual(one.buildings.map(b => [b.returnPercent, b.weakPercent, b.toStage]), [[-36, 0, 'normal'], [-45, 4, 'minor']]);
// 작은 위기(평균 −3%)에 −10%: 약점 7%p가 쌓여 2단계
const steps = stack(bank, [play(-41, -36, -45), play(-3, -10, -3)]);
assert.deepEqual(steps.at(-1).buildings.map(b => [b.weakPercent, b.toStage]), [[7, 'moderate'], [4, 'minor']]);
// 평균을 모르는 카드가 끼면 예전처럼 가격 변화율로 그려요(체험·모험 학습)
assert.deepEqual(stack(bank, [{card: 'x', hit: new Map([['kb', -16]])}])[0].buildings.map(b => [b.weakPercent, b.toStage]),
  [[null, 'moderate'], [null, 'normal']]);
// 미리보기 카드는 서버가 보낸 시장 평균(공격과 같은 선)을 코스피 변화보다 먼저 써요
const preview = {weighted_return_pct: '-0.12', market_return_pct: '-0.15', star: false, impact_details: []};
assert.equal(serverPlay('x', preview, -10).market, -15);
assert.equal(serverPlay('x', preview, -10).star, false);
assert.equal(serverPlay('x', {...preview, market_return_pct: undefined, star: undefined}, -10).market, -10);
console.log('학습 결과 계약, 정상/경미/중간/심각, 필지·프레임 고정, ETF 없음, 전투 약점 단계 확인');
