import { impact, total } from './data.js';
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
