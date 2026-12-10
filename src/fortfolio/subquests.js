// 퀘스트 30개(6단계 × 5개)와 단계 보상 상자. 목록표·계획서(2026-12-09 확정)를 그대로 옮겼어요.
// 실제 계정은 서버가 판정하고 상자를 열어 마을에 넣어요(GET /subquests, applyServer). 모의 화면만 이 기기에서 판정해요(S.sq).
import { I, ic, esc, tierEmblem, won } from './display.ts';
import { CHEST_TIERS, chestMarkup } from './reward-chest/index.js';
import './subquests.css';

const KIND = { adv: '모험', bat: '전투', shop: '상점', town: '마을' };
const SECTOR_COUNT = 9;

// 상자에서 나오는 1주 가격 구간(원). 서버(app/services/subquests.py STAGES)와 같아요. 영웅은 상한이 없어요.
const BOX_MAX = [30_000, 50_000, 80_000, 130_000, 220_000, Infinity];
export const boxRange = index => [index === 0 ? 10_000 : BOX_MAX[index - 1] + 1, BOX_MAX[index]];

const adv = (id, text, why, rule) => ({ id, kind: 'adv', text, why, ...rule });
const bat = (id, text, why, stars, times = 1) => ({ id, kind: 'bat', text, why, stars, times });
const shop = (id, text, why, hint, ev) => ({ id, kind: 'shop', text, why, hint, ev });
const town = (id, text, why, rule) => ({ id, kind: 'town', text, why, ...rule });
const INFO = '종목 주문 화면 → 정보 보기 →';

export const QUEST_STAGES = [
  { name: '첫걸음', learn: '시가총액·PER 처음 찾기, 모험·전투 한 번씩, 첫 건물 두 채', quests: [
    adv('1a', '1-2 화학 항구 깨기', '카드와 업종의 관계', { stageIds: [2] }),
    bat('1b', '별 1개 받기', '평균 마을보다 더 무너뜨리면 별', 1),
    shop('1c', '시가총액 1조 원 이상 종목 사기', '시가총액 = 회사의 크기', `${INFO} 지표 탭에서 시가총액을 볼 수 있어요`, 'cap'),
    shop('1d', 'PER 15배 이하 종목 사기', 'PER이 낮으면 버는 돈에 비해 싸요. 적자 종목은 PER이 없어요', `${INFO} 지표 탭에서 PER을 볼 수 있어요`, 'per'),
    town('1e', '서로 다른 종목 2개 갖기', '마을에 첫 건물들 세우기', { own: 2 }),
  ] },
  { name: '섹터·업종 알기', learn: '섹터가 섞인 마을, 같은 업종 1등 회사, 총자산 200만 원', quests: [
    adv('2a', '1장 다섯 마을 모두 깨기', '업종마다 약한 사건이 달라요', { chapter: 0 }),
    bat('2b', '한 판에 별 2개', '상대 마을의 업종 비중을 보고 카드 고르기', 2),
    shop('2c', '서로 다른 섹터 3곳 건물 갖기', '섹터는 상점 첫 화면의 큰 묶음이에요', '상점 첫 화면에서 섹터를 골라 종목을 사요', null),
    shop('2d', '비교 탭에서 같은 업종 시총 1위 종목 사기', '업종 대표 기업 찾기', `${INFO} 비교 탭에서 같은 업종 회사들과 견줘요`, 'top'),
    town('2e', '총자산 200만 원 이상', '모험·전투 보상으로 마을 키우기', { assets: 2_000_000 }),
  ] },
  { name: '숫자 읽기', learn: 'ROE, 이어지는 흑자, 총자산 500만 원', quests: [
    adv('3a', '2-2 약초 마을 깨기', '한 회사 사건이 업종 전체를 흔들어요', { stageIds: [7] }),
    bat('3b', '2번 연속 별 2개 이상', '한 번 운이 아니라 이어서 잘하기', 2, 2),
    shop('3c', 'ROE 10% 이상 종목 사기', '회사 돈으로 얼마나 잘 버나', `${INFO} 지표 탭에서 ROE를 볼 수 있어요`, 'roe'),
    shop('3d', '3년 연속 영업이익 흑자 종목 사기', '한 해만 보지 않고 이어서 보기', `${INFO} 손익 탭에서 영업이익을 볼 수 있어요`, 'profit3'),
    town('3e', '총자산 500만 원 이상', '마을 키우기', { assets: 5_000_000 }),
  ] },
  { name: '위험 보기', learn: '부채비율, 유동비율, 여러 회사에 나눠 담기', quests: [
    adv('4a', '2장 모두 깨기', '무역·환율 사건', { chapter: 1 }),
    bat('4b', '한 판에 별 3개', '카드 세 장 모두 맞히기', 3),
    shop('4c', '부채비율 100% 이하 종목 사기', '빚이 적은 회사', `${INFO} 재무상태 탭에서 부채비율을 볼 수 있어요`, 'debt'),
    shop('4d', '유동비율 150% 이상 종목 사기', '1년 안에 갚을 빚보다 1년 안에 현금이 될 자산이 많은 회사', `${INFO} 재무상태 탭에서 유동비율을 볼 수 있어요`, 'current'),
    town('4e', '서로 다른 종목 5개 갖기', '여러 회사에 나눠 담기', { own: 5 }),
  ] },
  { name: '값 따져 보기', learn: 'PBR, 늘어나는 매출, 수익 내고 팔기', quests: [
    adv('5a', '3-2 방패 마을 깨기', '덜 흔들리는 마을은 별 받기가 어려워요', { stageIds: [13] }),
    bat('5b', '3번 연속 별 3개', '카드 세 장을 매번 정확히 고르기', 3, 3),
    shop('5c', 'PBR 1배 이하이면서 흑자인 종목 사기', '회사가 가진 것보다 싸게 거래되는 종목', `${INFO} 지표 탭에서 PBR과 PER을 볼 수 있어요`, 'pbr'),
    shop('5d', '매출 3년 연속 증가 종목 사기', '성장하는 회사', `${INFO} 손익 탭에서 매출액을 볼 수 있어요`, 'rev3'),
    town('5e', '산 값보다 비싸게 팔아 수익 내기', '사는 것만큼 파는 때도 중요해요', { sell: true }),
  ] },
  { name: '고수의 길', learn: '배운 숫자 함께 쓰기, 업종 안 비교, 모험 완주, 연속 승리, 섹터 모으기', quests: [
    adv('6a', '모험 마을 모두 깨기', '모든 업종과 사건', { all: true }),
    bat('6b', '5번 연속 별 3개', '어떤 상대를 만나도 흔들리지 않는 실력', 3, 5),
    shop('6c', 'PER 15배 이하, ROE 10% 이상, 부채비율 100% 이하를 모두 맞는 종목 사기', '배운 숫자를 한 번에 쓰기', `${INFO} 지표 탭(PER·ROE)과 재무상태 탭(부채비율)을 봐요`, 'triple'),
    shop('6d', '같은 업종에서 영업이익률 1위 종목 사기', '같은 업종 안에서 장사를 가장 잘하는 회사 찾기', `${INFO} 비교 탭에서 영업이익률(영업이익÷매출)을 견줘요`, 'opm1'),
    town('6e', '섹터 도감 완성 (섹터 9곳 모두에서 1종목 이상)', '2단계(섹터 3곳)의 완성판이에요', { dex: true }),
  ] },
].map((stage, index) => ({ ...stage, index, tier: CHEST_TIERS[index] }));


// ── 퀘스트 방법: 어디를 눌러서 무엇을 하면 깨지는지. 퀘스트 옆 [방법]을 누르면 팝업으로 보여 줘요.
const MAP = { go: 'map', label: '모험으로 가기' }, SHOP = { go: 'trade', label: '상점으로 가기' }, BATTLE = { go: 'battle', label: '전투하러 가기' };
const stepsInfo = (tab, where, tail) => [
  '마을 화면 아래 [상점]을 눌러요.',
  '섹터를 하나 고르고 종목을 눌러요. 종목 목록을 [시총순]으로 놓으면 큰 회사부터 보여요.',
  `주문 화면 가운데 [정보 보기]를 누르고 [${tab}] 탭에서 ${where}`,
  tail,
];
const buy = '조건에 맞으면 주문 화면에서 1주 [매수]해요. 조건에 안 맞으면 닫고 다른 종목을 살펴봐요.';
const AGAIN = '전에 깬 마을이면 [다시 하기]로 한 번 더 깨요.';
const advance = (name, extra) => [
  '마을 화면 아래 [모험]을 눌러요.',
  `지도에서 '${name}'을(를) 눌러 [시작]해요. ${extra}`,
  '카드를 골라 쓰고 별을 하나 이상 받으면 깬 거예요.',
  AGAIN,
];
const fight = (...tail) => ['마을 화면 아래 [전투]를 눌러요.', '상대 마을의 건물과 업종 비중을 살펴보고 [전투]를 눌러요.', ...tail];
export const GUIDES = {
  '1a': { ...MAP, steps: advance('화학 항구', '첫 마을 반도체 골짜기를 먼저 깨야 열려요.') },
  '1b': { ...BATTLE, steps: fight('카드 세 장을 내서 상대 마을을 평균 마을보다 더 무너뜨리면(약점) 별을 받아요. 별 1개면 충분해요.') },
  '1c': { ...SHOP, steps: stepsInfo('지표', '시가총액을 봐요. 1조 원 이상이어야 해요.', buy) },
  '1d': { ...SHOP, steps: stepsInfo('지표', 'PER을 봐요. 15배 이하여야 하고, 적자 종목은 PER이 없어서 안 돼요.', buy) },
  '1e': { ...SHOP, steps: ['마을 아래 [상점]에서 서로 다른 종목을 2개 사요.', '이미 가진 종목을 더 사도 종목 수는 그대로예요. 다른 종목을 골라요.', '산 종목은 마을에 건물로 생겨요.'] },
  '2a': { ...MAP, steps: ['마을 화면 아래 [모험]을 눌러요.', '1장의 마을을 아래부터 차례로 깨요. 마지막은 네 갈래 요새예요.', '다섯 마을에서 모두 별을 받으면 돼요.', AGAIN] },
  '2b': { ...BATTLE, steps: fight('업종 비중이 큰 건물이 가장 아파할 카드를 골라 내요. 한 판에서 별 2개 이상 받으면 돼요.') },
  '2c': { ...SHOP, steps: ['마을 아래 [상점]을 눌러요.', '첫 화면의 큰 묶음(섹터)이 정보기술, 모빌리티, 금융 및 부동산 등이에요.', '서로 다른 섹터 3곳에서 종목을 하나씩 사서 마을에 건물을 세워요.'] },
  '2d': { ...SHOP, steps: stepsInfo('비교', '같은 업종에서 시가총액이 큰 다른 회사 5곳이 나와요.', '지금 종목보다 큰 회사가 없으면 이 종목이 1위예요. 그때 1주 [매수]해요.') },
  '2e': { ...BATTLE, steps: ['모험과 전투에서 보상을 받으면 현금이 늘어요.', '산 주식 값이 오르면 총자산도 늘어요.', '마을 화면 아래 총자산에서 지금 금액을 확인해요. 200만 원 이상이면 돼요.'] },
  '3a': { ...MAP, steps: advance('약초 마을', '2장의 두 번째 마을이에요. 1장을 모두 깨야 2장이 열려요.') },
  '3b': { ...BATTLE, steps: fight('두 판 연속으로 별 2개 이상 받아요.', '별을 못 받은 판이 나오면 처음부터 다시 세요.') },
  '3c': { ...SHOP, steps: stepsInfo('지표', 'ROE를 봐요. 10% 이상이어야 해요.', buy) },
  '3d': { ...SHOP, steps: stepsInfo('손익', '영업이익을 봐요. 최근 3년이 모두 흑자(+)여야 해요.', buy) },
  '3e': { ...BATTLE, steps: ['모험과 전투 보상, 주식 값 상승으로 총자산이 늘어요.', '마을 화면 아래 총자산에서 지금 금액을 확인해요. 500만 원 이상이면 돼요.'] },
  '4a': { ...MAP, steps: ['마을 화면 아래 [모험]을 눌러요.', '2장의 마을을 아래부터 차례로 깨요. 마지막은 무역 성이에요.', '2장 마을에서 모두 별을 받으면 돼요.', AGAIN] },
  '4b': { ...BATTLE, steps: fight('카드 세 장을 모두 맞혀 한 판에서 별 3개를 받아요.') },
  '4c': { ...SHOP, steps: stepsInfo('재무상태', '부채비율을 봐요. 100% 이하여야 해요(빚이 적은 회사).', buy) },
  '4d': { ...SHOP, steps: stepsInfo('재무상태', '유동비율을 봐요. 150% 이상이어야 해요.', buy) },
  '4e': { ...SHOP, steps: ['마을 아래 [상점]에서 서로 다른 종목을 5개 가져요.', '지금 가진 종목은 마을 화면 아래 [총자산]을 끌어올리면 볼 수 있어요.', '여러 회사에 나눠 담을수록 한 회사가 흔들려도 덜 아파요.'] },
  '5a': { ...MAP, steps: advance('방패 마을', '3장의 두 번째 마을이에요. 2장을 모두 깨야 3장이 열려요.') },
  '5b': { ...BATTLE, steps: fight('세 판 연속으로 별 3개를 받아요.', '별 3개가 아닌 판이 나오면 처음부터 다시 세요.') },
  '5c': { ...SHOP, steps: stepsInfo('지표', 'PBR과 PER을 봐요. PBR이 1배 이하이고, PER이 있어야(흑자) 해요.', buy) },
  '5d': { ...SHOP, steps: stepsInfo('손익', '매출액을 봐요. 최근 3년 동안 해마다 늘었어야 해요.', buy) },
  '5e': { ...SHOP, steps: ['마을 화면 아래 [총자산]을 열어 가진 종목을 봐요.', '산 값(평균 매수가)보다 지금 값이 높은 종목의 [매도]를 눌러요.', '수수료와 세금을 빼고도 이익이 남아야 해요. 1주만 팔아도 돼요.'] },
  '6a': { ...MAP, steps: ['마을 화면 아래 [모험]을 눌러요.', '1장부터 3장까지 모든 마을을 차례로 깨요.', '게임에 있는 마을을 모두 깨면 돼요.', AGAIN] },
  '6b': { ...BATTLE, steps: fight('다섯 판 연속으로 별 3개를 받아요.', '별 3개가 아닌 판이 나오면 처음부터 다시 세요.') },
  '6c': { ...SHOP, steps: [
    '마을 아래 [상점]에서 종목을 골라 [정보 보기]를 눌러요.',
    '[지표] 탭에서 PER 15배 이하, ROE 10% 이상인지 봐요.',
    '[재무상태] 탭에서 부채비율이 100% 이하인지 봐요.',
    '세 조건이 모두 맞는 종목을 1주 [매수]해요.',
  ] },
  '6d': { ...SHOP, steps: stepsInfo('비교', '같은 업종 회사들의 영업이익과 매출액을 봐요.', '영업이익률(영업이익 ÷ 매출)이 가장 높은 종목을 1주 [매수]해요.') },
  '6e': { ...SHOP, steps: ['마을 아래 [상점]을 눌러요.', '섹터 9곳(정보기술·모빌리티·금융 및 부동산·헬스케어·산업재·소재·에너지화학·소비재·미디어·콘텐츠)에서 종목을 하나씩 사요.', '이미 가진 섹터는 건너뛰고, 아직 없는 섹터를 채워요.'] },
};

export const blankState = () => ({ v: 1, claimed: [], done: {}, streak: 0, rewards: [] });
export const questState = S => (S.sq ??= blankState());

// ── 실제 계정: 서버 판정을 그대로 써요. 서버 과제 key → 이 파일의 퀘스트 id 끝 글자.
const TASK_LETTER = { adventure: 'a', battle: 'b', shop1: 'c', shop2: 'd', village: 'e' };
/** GET /subquests 결과로 진행을 덮어써요. 새로 깬 퀘스트를 돌려줘요(알림용). */
export function applyServer(state, rows) {
  const before = state.server ? state.done : null;
  state.server = true;
  state.done = {};
  state.titles = {};
  state.claimed = rows.filter(row => row.box).map(row => row.stage - 1);
  for (const row of rows) for (const task of row.tasks) {
    const id = `${row.stage}${TASK_LETTER[task.key]}`;
    state.titles[id] = task.title;
    if (task.done) state.done[id] = true;
  }
  const quests = QUEST_STAGES.flatMap(stage => stage.quests);
  return before ? quests.filter(quest => state.done[quest.id] && !before[quest.id]) : [];
}
/** GET /tier/boxes 결과로 받은 티어 상자를 덮어써요. */
export function applyTierServer(state, boxes, month) {
  state.tierGot = boxes.filter(box => box.box.startsWith('f')).map(box => box.rank);
  state.month = boxes.some(box => box.box === `m${month}`) ? month : null;
}
const questText = (state, quest) => state.titles?.[quest.id] ?? quest.text;
const currentStage = state => state.claimed.length;

// ── 사기 퀘스트 판정: 종목 정보(GET /stocks/{symbol}/info, 재무는 백만원·비율은 %)로 계산해요.
const num = value => (value == null || value === '' || Number.isNaN(Number(value)) ? null : Number(value));
const years = info => [...(info.financials ?? [])].sort((a, b) => a.year - b.year);
const latest = info => {
  const row = years(info).at(-1);
  if (!row) return {};
  const ratio = (top, bottom) => (num(top) != null && num(bottom) ? num(top) / num(bottom) * 100 : null);
  return {
    debt: num(row.debt_ratio) ?? ratio(row.liabilities, row.equity),
    current: num(row.current_ratio) ?? ratio(row.current_assets, row.current_liabilities),
    margin: num(row.operating_margin) ?? ratio(row.operating_income, row.revenue),
  };
};
const per = info => num(info.indicators?.per);
const roe = info => num(info.indicators?.roe);
const cap = info => num(info.indicators?.market_cap) ?? num(info.market_cap);
const cheap = info => per(info) != null && per(info) > 0 && per(info) <= 15;
const strong = info => roe(info) != null && roe(info) >= 10;
const lean = info => latest(info).debt != null && latest(info).debt <= 100;

export const CONDITIONS = {
  cap: info => cap(info) != null && cap(info) >= 1e12,
  per: cheap,
  roe: strong,
  profit3: info => { const rows = years(info).slice(-3); return rows.length === 3 && rows.every(row => num(row.operating_income) > 0); },
  debt: lean,
  current: info => latest(info).current != null && latest(info).current >= 150,
  pbr: info => num(info.indicators?.pbr) != null && num(info.indicators.pbr) <= 1 && per(info) != null && per(info) > 0,
  rev3: info => {
    const rows = years(info).slice(-4);
    return rows.length === 4 && rows.every((row, i) => num(row.revenue) != null && (i === 0 || num(row.revenue) > num(rows[i - 1].revenue)));
  },
  triple: info => cheap(info) && strong(info) && lean(info),
  // 같은 업종 시총 큰 회사 5곳(peers)보다 크면 1위예요. 비교 대상이 없으면 혼자 있는 업종이라 1위예요.
  top: info => cap(info) != null && (info.peers ?? []).every(peer => peer.market_cap == null || cap(info) >= peer.market_cap),
  opm1: info => {
    const mine = latest(info).margin;
    const others = (info.peers ?? []).map(peer => num(peer.latest?.operating_margin)).filter(value => value != null);
    return mine != null && others.length > 0 && others.every(value => mine > value);
  },
};

// 모의 화면(?demo=1)에서만 써요. 지표가 없어서, 종목 코드로 항상 같은 '예시 지표'를 만들어요.
const hash = text => [...text].reduce((sum, char) => (sum * 131 + char.charCodeAt(0)) >>> 0, 7);
const frac = (seed, slot) => (Math.imul((seed >>> slot) ^ (seed << (slot + 3)) | 1, 2654435761) >>> 0) % 1000 / 1000;
function sampleFacts(code) {
  const seed = hash(code);
  const revenue0 = 1e5 * 10 ** (frac(seed, 1) * 2.4);
  const growth = Array.from({ length: 3 }, (_, i) => -.1 + frac(seed, 2 + i) * .38);
  const margin = -.03 + frac(seed, 6) * .22;
  const rows = [revenue0];
  growth.forEach(rate => rows.push(rows.at(-1) * (1 + rate)));
  return {
    cap: 10 ** (11 + frac(seed, 0) * 3.6),
    per: frac(seed, 7) < .15 ? null : 4 + frac(seed, 8) * 30,
    pbr: .3 + frac(seed, 9) * 3,
    roe: -5 + frac(seed, 10) * 30,
    financials: rows.map((revenue, i) => ({
      year: 2021 + i, revenue, operating_income: revenue * (margin + (frac(seed, 11 + i) - .4) * .06),
      debt_ratio: 30 + frac(seed, 4) * 250, current_ratio: 80 + frac(seed, 5) * 250,
    })),
  };
}
export function sampleInfo(code, siblings = []) {
  const mine = sampleFacts(code);
  const peers = siblings.filter(other => other !== code).map(other => {
    const facts = sampleFacts(other);
    const last = facts.financials.at(-1);
    return { symbol: other, market_cap: facts.cap, latest: { operating_margin: last.operating_income / last.revenue * 100 } };
  }).sort((a, b) => b.market_cap - a.market_cap).slice(0, 5);
  return { symbol: code, market_cap: mine.cap, indicators: { per: mine.per, pbr: mine.pbr, roe: mine.roe, market_cap: mine.cap }, financials: mine.financials, peers };
}

// ── 진행 확인
// 보유 종목·총자산('갖기', '이상')은 지금 상태를 바로 읽어요.
// 모험·전투·사기·팔기는 그 단계가 열린 뒤에 한 것만 세요. 앞에서 해 둔 건 넘어오지 않아요.
function liveStatus(quest, ctx, state) {
  if (quest.kind === 'adv') {
    if (state.server) return null; // 서버가 판정해요. 열린 뒤에 깬 곳 수는 여기서 몰라서 숫자를 안 보여요.
    const ids = quest.all ? ctx.stages.map(stage => stage.id)
      : quest.chapter != null ? ctx.stages.filter(stage => stage.c === quest.chapter).map(stage => stage.id) : quest.stageIds;
    const cleared = ids.filter(id => state.adv?.includes(id)).length;
    return { done: cleared === ids.length, text: ids.length > 1 ? `${cleared}/${ids.length}곳` : '' };
  }
  if (quest.own) return { done: ctx.held.length >= quest.own, text: `${Math.min(ctx.held.length, quest.own)}/${quest.own}개` };
  if (quest.assets) return { done: ctx.total >= quest.assets, text: `${won(ctx.total)} / ${won(quest.assets)}` };
  if (quest.dex) { const n = new Set(ctx.held.map(row => row.s)).size; return { done: n >= SECTOR_COUNT, text: `${Math.min(n, SECTOR_COUNT)}/${SECTOR_COUNT}곳` }; }
  if (quest.id === '2c') { const n = new Set(ctx.held.map(row => row.s)).size; return { done: n >= 3, text: `${Math.min(n, 3)}/3곳` }; }
  return null;
}

export function stageStatus(state, ctx, index) {
  const stage = QUEST_STAGES[index];
  const now = currentStage(state);
  const claimed = index < now, locked = index > now;
  const items = stage.quests.map(quest => {
    if (claimed) return { quest, done: true, text: '' };
    if (locked) return { quest, done: false, text: '' };
    const live = liveStatus(quest, ctx, state);
    const recorded = Boolean(state.done[quest.id]);
    if (state.server) return { quest, done: recorded, text: live?.text ?? '' };  // 서버가 판정해요
    let text = live?.text ?? '';
    if (quest.kind === 'bat' && quest.times > 1 && !recorded) text = `연속 ${Math.min(state.streak ?? 0, quest.times)}/${quest.times}`;
    return { quest, done: recorded || Boolean(live?.done), text: recorded && live ? live.text : text };
  });
  const count = items.filter(item => item.done).length;
  return { stage, items, count, claimed, locked, claimable: !claimed && !locked && count === items.length };
}

/** 받을 수 있는 상자가 있으면 그 단계 번호, 없으면 -1. */
export const claimableStage = (state, ctx) => {
  const index = currentStage(state);
  return index < QUEST_STAGES.length && stageStatus(state, ctx, index).claimable ? index : -1;
};

/** 지금 상태로 새로 깬 퀘스트들(한 번 깬 것은 기록해서 되돌아가지 않아요). */
export function syncLive(state, ctx) {
  if (state.server) return [];
  const index = currentStage(state);
  if (index >= QUEST_STAGES.length) return [];
  const fresh = [];
  for (const { quest, done } of stageStatus(state, ctx, index).items) {
    if (done && !state.done[quest.id]) { state.done[quest.id] = true; fresh.push(quest); }
  }
  return fresh;
}

const stageQuests = (state, kind) => (!state.server && currentStage(state) < QUEST_STAGES.length ? QUEST_STAGES[currentStage(state)].quests.filter(quest => quest.kind === kind) : []);

/** 사기: 지금 단계의 상점 퀘스트 중 이 종목이 조건에 맞는 것을 깬 걸로 기록해요. */
export function recordBuy(state, info) {
  const fresh = [];
  for (const quest of stageQuests(state, 'shop')) {
    if (quest.ev && !state.done[quest.id] && CONDITIONS[quest.ev](info)) { state.done[quest.id] = true; fresh.push(quest); }
  }
  return fresh;
}
/** 팔기: 수수료·세금을 빼고 남았을 때만 깬 걸로 쳐요. */
export function recordSell(state, profit) {
  const fresh = [];
  if (profit > 0) for (const quest of stageQuests(state, 'town')) {
    if (quest.sell && !state.done[quest.id]) { state.done[quest.id] = true; fresh.push(quest); }
  }
  return fresh;
}
/** 모험 마을을 깼어요(예전에 깬 곳을 다시 깨도 세요). 지금 단계의 모험 퀘스트에만 쌓여요. */
export function recordAdventure(state, stageId) {
  if (stageQuests(state, 'adv').length && !state.adv?.includes(stageId)) (state.adv ??= []).push(stageId);
}
/** 전투 결과: 별이 모자라면 연속이 끊겨 처음부터 다시 세요. */
export function recordBattle(state, stars) {
  const quest = stageQuests(state, 'bat')[0];
  if (!quest || state.done[quest.id]) return [];
  if (stars < quest.stars) { state.streak = 0; return []; }
  state.streak = (state.streak ?? 0) + 1;
  if (state.streak < quest.times) return [];
  state.done[quest.id] = true;
  return [quest];
}

/** 상자를 받아요: 다음 단계가 열리고, 연속 기록과 깬 마을은 새로 세요. */
export function recordClaim(state, index, reward) {
  if (!state.claimed.includes(index)) state.claimed.push(index);
  state.streak = 0;
  state.adv = [];
  state.rewards.push({ stage: index, ...reward, at: Date.now() });
}

// ── 티어 보상: 티어마다 처음 달성할 때 1개(건너뛴 티어 포함), 매월 1일 이후 첫 확인 때 그때 티어로 1개.
/** tierCtx = { best: 가장 높았던 티어 번호, now: 지금 티어 번호, month: 'YYYY-MM'(한국 시간) } */
export function tierRewards(state, tierCtx) {
  const got = state.tierGot ?? [];
  const list = [];
  // 브론즈 첫 달성 상자는 환영 선물로 남아 있는 동안 퀘스트 창에서만 받아요.
  for (let rank = 0; rank <= tierCtx.best; rank++) if (!got.includes(rank) && !(rank === 0 && state.welcome)) list.push({ id: `f${rank}`, rank, kind: 'first', claimed: false });
  list.push({ id: 'm', rank: tierCtx.now, kind: 'month', claimed: state.month === tierCtx.month });
  return list;
}
export const tierClaimable = (state, tierCtx) => tierRewards(state, tierCtx).filter(item => !item.claimed).length;
export function recordTierClaim(state, item, tierCtx, reward) {
  if (item.kind === 'first') (state.tierGot ??= []).push(item.rank);
  else state.month = tierCtx.month;
  if (item.id === 'f0') delete state.welcome;
  state.rewards.push({ tier: item.id, rank: item.rank, ...reward, at: Date.now() });
}

// ── 환영 선물: 튜토리얼을 마치면 퀘스트 창이 브론즈 상자 하나로 먼저 열려요.
// welcome 'new' = 퀘스트를 아직 안 눌러 봄(버튼 강조), 'seen' = 눌러 봤지만 아직 안 받음. 받으면 tierGot에 0이 들어가요.
export const startWelcome = state => { if (!state.tierGot?.includes(0)) state.welcome ??= 'new'; };
export const welcomePending = state => Boolean(state.welcome) && !state.tierGot?.includes(0);
export const welcomeView = () => `<div class="ff-quest-welcome" data-tier="${CHEST_TIERS[0]}">
  <div class="ff-quest-chest">${chestMarkup(0)}</div>
  <button type="button" class="ff-btn ff-btn--pri" data-a="welcomeClaim">환영 선물 받기</button>
</div>`;

// ── 화면
/** 티어 창 아래에 놓는 티어 보상 구역. */
export function tierRewardView(state, tierCtx) {
  // 받은 상자는 목록에서 사라져요. 남은 게 없으면 구역 자체를 그리지 않아요.
  const items = tierRewards(state, tierCtx).filter(item => !item.claimed);
  if (!items.length) return '';
  const rows = items.map(item => {
    const tier = QUEST_STAGES[item.rank].tier;
    const name = item.kind === 'first' ? `${tier} 티어 첫 달성` : `월간 보상 · ${tier}`;
    return `<li data-tier="${tier}" data-claimed="${item.claimed}">
      <span class="ff-tier-reward-icon">${tierEmblem(tier, true)}</span>
      <b>${name}</b>
      ${item.claimed ? `<span class="ff-tier-reward-done">${ic(I.check, 14)} 받음</span>`
        : `<button type="button" class="ff-btn ff-btn--pri" data-a="tierClaim:${item.id}">상자 받기</button>`}</li>`;
  }).join('');
  return `<section class="ff-tier-rewards" aria-labelledby="ff-tier-rewards-title"><h3 id="ff-tier-rewards-title" class="sr-only">티어 보상</h3><ul>${rows}</ul></section>`;
}
export function questView(state, ctx, shown, helpId) {
  const now = currentStage(state);
  const index = Math.min(shown ?? now, QUEST_STAGES.length - 1);
  const status = stageStatus(state, ctx, index);
  const { stage } = status;
  const road = QUEST_STAGES.map(item => {
    const s = item.index < now ? 'done' : item.index === now ? 'now' : 'locked';
    return `<button type="button" data-a="questStage:${item.index}" data-state="${s}" data-tier="${item.tier}" aria-pressed="${item.index === index}"
      aria-label="${item.index + 1}단계 ${esc(item.name)}, ${s === 'done' ? '상자 받음' : s === 'locked' ? '잠김' : '진행 중'}">${tierEmblem(item.tier, true)}<b>${item.index + 1}</b></button>`;
  }).join('');
  const rows = status.items.map(({ quest, done, text }) => `<li data-done="${done}" data-kind="${quest.kind}">
    <div><span class="ff-quest-kind">${KIND[quest.kind]}</span><p>${esc(questText(state, quest))}${text && !status.locked ? `<em>${esc(text)}</em>` : ''}</p></div>
    ${done ? `<span class="ff-quest-mark">${ic(I.check, 15)}완료</span>`
      : `<button type="button" class="ff-quest-help-btn" data-a="questHelp:${quest.id}" aria-haspopup="dialog" aria-label="${esc(questText(state, quest))} 하는 방법">방법</button><span class="sr-only">미완료</span>`}</li>`).join('');
  const helpQuest = QUEST_STAGES.flatMap(item => item.quests).find(quest => quest.id === helpId);
  const guide = helpQuest && GUIDES[helpQuest.id];
  const help = guide ? `<div class="ff-quest-help" role="dialog" aria-modal="true" aria-labelledby="ff-quest-help-title">
    <div class="ff-quest-help-veil" data-a="questHelp:"></div>
    <section data-tier="${stage.tier}">
      <small><span class="ff-quest-kind">${KIND[helpQuest.kind]}</span> 퀘스트 방법</small>
      <h3 id="ff-quest-help-title">${esc(questText(state, helpQuest))}</h3>
      <ol>${guide.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol>
      <div class="ff-quest-help-actions"><button type="button" class="ff-btn ff-btn--flat" data-a="questHelp:">닫기</button><button type="button" class="ff-btn ff-btn--pri" data-a="go:${guide.go}">${guide.label}</button></div>
    </section></div>` : '';
  const action = status.claimed
    ? `<button type="button" class="ff-btn ff-btn--flat" disabled>${ic(I.check, 15)} 상자를 받았어요</button>`
    : status.locked
      ? `<button type="button" class="ff-btn ff-btn--flat" disabled>${ic(I.lock, 15)} ${index}단계 상자를 받으면 열려요</button>`
      : status.claimable
        ? `<button type="button" class="ff-btn ff-btn--pri" data-a="questClaim:${index}">보상 받기</button>`
        : `<div class="ff-quest-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${status.items.length}" aria-valuenow="${status.count}" aria-label="깬 퀘스트">
          <span>${status.items.length - status.count}개 더 깨면 열려요</span>
          <span class="ff-quest-progress-bar" aria-hidden="true" style="--quest-completion:${status.count / status.items.length * 100}%;--quest-total:${status.items.length}"></span>
        </div>`;
  const reward = status.claimed ? 'claimed' : status.locked ? 'locked' : status.claimable ? 'ready' : 'open';
  return `<div class="ff-quest-view" data-tier="${stage.tier}">
    <div class="ff-quest-road" role="group" aria-label="단계">${road}</div>
    <ol class="ff-quest-list" aria-label="퀘스트 목록">${rows}</ol>
    <div class="ff-quest-reward" data-state="${reward}">
      <span class="ff-quest-ribbon">${status.claimed ? '받은 보상' : '퀘스트 보상'}</span>
      <div class="ff-quest-loot"><div class="ff-quest-chest">${chestMarkup(index)}</div><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></div>
      <b>${stage.tier} 상자 · <em>주식 1주</em></b>
      ${action}
    </div>
    ${help}
  </div>`;
}
