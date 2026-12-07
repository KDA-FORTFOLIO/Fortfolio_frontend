import { stressTest } from '../api';
import { STOCKS, impact, total } from './data.js';
import { damageState } from './street/layout.js';
import { sampleHoldings } from './street/sample.js';

export const learningHoldings = stage => sampleHoldings('learning:' + stage.id, stage.hold);

// Replay always uses the original portfolio and the existing educational impact table.
export function learningResult(attemptId, stage, cardId, holdings) {
  const buildings = holdings.map(({id, name, sector}) => {
    const returnPercent = impact(cardId, name, sector);
    return Object.freeze({id, returnPercent, fromStage: 'normal', toStage: damageState(-returnPercent)});
  });
  return Object.freeze({
    source: 'education',
    attemptId,
    targetId: String(stage.id),
    cardId,
    villageReturnPercent: total(cardId, stage.hold),
    buildings: Object.freeze(buildings),
  });
}

// 실제 계정: 서버 카드를 같은 마을에 서버에서 적용해요(저장 없음). KODEX 200처럼 모델이 없는 종목은 시장 평균으로 계산돼요.
const CODES = { ...Object.fromEntries(Object.values(STOCKS).map(([name, , , , code]) => [name, code])), 삼성전기: '009150' };
export async function learningServerResult(attemptId, stage, cardId, holdings) {
  const run = await stressTest(cardId, holdings.map(({ id, name, value }) => ({ symbol: CODES[name] ?? id, name, weight: value })));
  const byName = new Map(run.impact_details.map(row => [row.name, row]));
  const details = holdings.map(({ name, value }) => ({ name, weight: value, ...byName.get(name) }));
  const buildings = holdings.map(({ id, name }) => {
    const returnPercent = (byName.get(name)?.impact_pct ?? 0) * 100;
    return Object.freeze({ id, returnPercent, fromStage: 'normal', toStage: damageState(-returnPercent) });
  });
  return Object.freeze({
    source: 'server',
    attemptId,
    targetId: String(stage.id),
    cardId,
    villageReturnPercent: Number(run.weighted_return_pct) * 100,
    buildings: Object.freeze(buildings),
    details,
  });
}
