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

// 전투·모험은 카드를 한 장 낼 때마다 피해를 더해 가며 보여 줘요. 한 건물의 피해는 100%를 넘지 않아요.
export function stack(holdings, plays) {
  const total = new Map(holdings.map(({ id }) => [id, 0]));
  return plays.map(({ card, hit }) => {
    const targets = holdings.map(({ id }) => ({ id, loss: -(hit.get(id) ?? 0) }));
    const buildings = holdings.map(({ id }) => {
      const returnPercent = Math.max(-100, total.get(id) + (hit.get(id) ?? 0));
      total.set(id, returnPercent);
      return Object.freeze({ id, returnPercent, fromStage: 'normal', toStage: damageState(-returnPercent) });
    });
    return { card, targets, buildings };
  });
}

// 낸 카드 한 장의 영향. 첫째·둘째 장은 저장·정산이 없는 stress-test로 먼저 보여 줘요(서버 공격과 같은 계산이에요).
export function serverPlay(card, result, market) {
  return {
    card,
    change: Number(result.weighted_return_pct) * 100,
    market: market == null ? undefined : Number(market),
    rows: result.impact_details.map(row => ({ name: row.name, change: row.impact_pct * 100, reason: row.reason })),
    hit: new Map(result.impact_details.map(row => [row.symbol, row.impact_pct * 100])),
  };
}
export function practicePlay(stage, card, holdings, order) {
  const play = learningResult(`${stage.id}:${order}`, stage, card, holdings);
  return { card, change: play.villageReturnPercent, hit: new Map(play.buildings.map(b => [b.id, b.returnPercent])) };
}

// 서버가 기록한 3장 공격(POST /attacks, POST /quests/{code}/attack)을 화면에서 쓰는 모양으로 바꿔요.
function serverResult(stage, holdings, run) {
  const results = [...run.card_results].sort((a, b) => a.play_order - b.play_order);
  const steps = stack(holdings, results.map(result => ({
    card: result.card_code,
    hit: new Map(result.impact_details.map(row => [row.symbol, row.impact_pct * 100])),
  })));
  return {
    targetId: String(stage.id),
    villageReturnPercent: Math.max(-100, Number(run.weighted_return_pct) * 100),
    buildings: Object.freeze(steps.at(-1).buildings),
    steps,
    cards: results.map(result => ({
      card: result.card_code,
      change: Number(result.weighted_return_pct) * 100,
      market: Number(result.market_return_pct) * 100,
      star: result.star,
      rows: result.impact_details.map(row => ({ name: row.name, change: row.impact_pct * 100, reason: row.reason })),
    })),
    stars: run.stars,
    reward: Number(run.reward),
  };
}
export const attackServerResult = (stage, holdings, attack) =>
  Object.freeze({ ...serverResult(stage, holdings, attack), source: 'attack', attemptId: attack.id, fee: Number(attack.fee) });
export const questServerResult = (stage, holdings, run) =>
  Object.freeze({ ...serverResult(stage, holdings, run), source: 'quest', attemptId: run.quest.code, success: run.success, stars: run.success ? 1 : 0 });

// 체험 모드 전투: 같은 3장 규칙을 교육용 영향표로 계산해요.
export function practiceRaidResult(stage, cards, holdings) {
  const plays = cards.map((card, i) => learningResult(`${stage.id}:${i}`, stage, card, holdings));
  const steps = stack(holdings, plays.map((play, i) => ({
    card: cards[i],
    hit: new Map(play.buildings.map(b => [b.id, b.returnPercent])),
  })));
  return Object.freeze({
    source: 'education',
    attemptId: String(stage.id),
    targetId: String(stage.id),
    villageReturnPercent: Math.max(-100, plays.reduce((sum, play) => sum + play.villageReturnPercent, 0)),
    buildings: Object.freeze(steps.at(-1).buildings),
    steps,
    cards: plays.map((play, i) => ({
      card: cards[i],
      change: play.villageReturnPercent,
      rows: holdings.map(({ name }, at) => ({ name, change: play.buildings[at].returnPercent })),
    })),
  });
}
