import { impact, total } from './data.js';
import { damageState, lossOf } from './street/layout.js';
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
// 카드마다 평균 마을(market, %)이 있으면 건물 단계는 약점(평균보다 더 떨어진 만큼, %p)을 쌓아 정해요(2026-12-10).
// weakPercent: 쌓인 약점, null이면 평균을 모르는 카드가 있어 예전처럼 가격 변화율로 정해요(체험·모험 학습).
export function stack(holdings, plays) {
  const total = new Map(holdings.map(({ id }) => [id, 0]));
  const weak = new Map(holdings.map(({ id }) => [id, 0]));
  let relative = true;
  return plays.map(({ card, hit, market }) => {
    if (market == null) relative = false;
    const targets = holdings.map(({ id }) => ({ id, loss: -(hit.get(id) ?? 0) }));
    const buildings = holdings.map(({ id }) => {
      const change = hit.get(id) ?? 0;
      const returnPercent = Math.max(-100, total.get(id) + change);
      total.set(id, returnPercent);
      const weakPercent = Math.min(100, weak.get(id) + (relative ? Math.max(0, market - change) : 0));
      weak.set(id, weakPercent);
      return Object.freeze({
        id, returnPercent, weakPercent: relative ? weakPercent : null, fromStage: 'normal',
        toStage: damageState(lossOf({ change: returnPercent, weak: relative ? weakPercent : null })),
      });
    });
    return { card, targets, buildings };
  });
}

// 낸 카드 한 장의 영향. 첫째·둘째 장은 저장·정산이 없는 stress-test로 먼저 보여 줘요(서버 공격과 같은 계산이에요).
// 평균 마을은 서버가 보낸 값(공격과 같은 선)을 먼저 쓰고, 예전 서버면 market(코스피 변화)으로 대신해요.
export function serverPlay(card, result, market) {
  const line = result.market_return_pct != null ? Number(result.market_return_pct) * 100 : market == null ? undefined : Number(market);
  return {
    card,
    change: Number(result.weighted_return_pct) * 100,
    market: line,
    star: result.star ?? undefined,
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
    market: result.market_return_pct == null ? undefined : Number(result.market_return_pct) * 100,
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
