// 공격 연출. 마을(.ff-stage) 위에 캔버스를 겹쳐 카드별 연출을 재생해요.
// 마을 코드는 건드리지 않아요. 건물 위치는 키움 거리의 건물 버튼(.ff-vt[data-k])에서 읽어요.
// 그림은 Kenney(CC0) 임시 소스예요. UX/UI 그림이 오면 아래 ART의 파일만 바꿔요.
import { MIN_DAMAGE_LOSS } from '../street/layout.js';
import missileUrl from './missile.png?url';
import flameUrl from './flame.png?url';
import puffUrl from './puff.png?url';
import explosionUrl from './explosion.png?url';
import gasUrl from './gas.png?url';

const ART = {
  missile: { src: missileUrl, w: 58, h: 21 },                 // 머리가 오른쪽(→). 화면에 그리는 크기(CSS px)
  flame: { src: flameUrl, w: 28, h: 15 },
  puff: { src: puffUrl },                                    // 흰 연기. 코드에서 색을 입혀요
  explosion: { src: explosionUrl, frame: 160, frames: 9, fps: 24 },
  gas: { src: gasUrl, frame: 128, frames: 9 },               // 초록 가스 9종
};
// ── 카드 → 연출
// 연출은 카드 "유형"(데이터분석 8라운드 방식의 9개 유형)에 붙여요. 카드가 37장·93장으로 늘어도 유형만 알면 연출이 붙어요.
// 고르는 순서: ① 시제품 카드 키(CARD_FX) → ② 서버가 준 유형 → ③ 카드 이름·코드의 단어로 추정한 유형 → ④ 미사일
import { bed, sfx } from '../sound/index.js';
import { HIT_COLOR, hitEffect } from './hit.js';

export const TYPE_FX = {
  crisis: 'quake',      // 금융위기 → 지진 (시장 전체가 흔들림)
  rate: 'flood',        // 금리 급등 → 홍수 (금리가 차오름)
  cycle: 'lightning',   // 산업 사이클(AI·IT·D램) → 번개 (먹구름에서 가지 친 번개가 내리꽂힘)
  trade: 'typhoon',     // 관세·무역 → 태풍 (바다 건너에서 몰려옴)
  war: 'missile',       // 전쟁·지정학 → 미사일
  pandemic: 'gas',      // 팬데믹 → 초록 가스
  oil: 'fire',          // 유가 급등 → 산불·폭염 (기름과 불)
  fx: 'cash',           // 환율·외환 → 지폐 폭풍 (원화가 바람에 휩쓸려 날아감)
  regulation: 'chain',  // 규제 → 쇠사슬과 도장 (건물이 묶이고 '규제' 도장이 찍힘)
};
// 문서·서버가 쓰는 유형 이름 → 위 유형 키
const TYPE_NAME = {
  금융위기: 'crisis', '금리 급등': 'rate', '산업 사이클': 'cycle', '관세·무역': 'trade', '전쟁·지정학': 'war',
  팬데믹: 'pandemic', '유가 급등': 'oil', '환율·외환': 'fx', 규제: 'regulation',
};
// 유형 필드가 없을 때: 카드 이름·코드에 든 단어로 추정해요. 위에서부터 먼저 맞는 것을 써요
const TYPE_WORDS = [
  ['war', /전쟁|북핵|핵실험|핵 보유|미사일|테러|지정학|war|geopolit/i],          // 전쟁이 먼저: "이란 전쟁·호르무즈", "북한 핵·사스"
  ['pandemic', /코로나|팬데믹|사스|메르스|변이|감염|pandemic|virus|covid/i],
  ['oil', /유가|오일|원유|호르무즈|oil/i],
  ['rate', /금리|긴축|테이퍼|국채|매파|버냉키|연준|검은 10월|tighten|taper|rate|yield/i],
  ['trade', /관세|무역|수출규제|차이나 쇼크|tariff|trade/i],
  ['fx', /위안화|환율|외환|원화|달러|플라자|두바이 합의|won|currency|yuan|fx/i],
  ['regulation', /규제|카카오|플랫폼|regulat|platform/i],
  ['cycle', /AI|IT|나스닥|D램|반도체|거품|회계부정|chip|nasdaq|tech|dram/i],
  ['crisis', /리먼|금융|서브프라임|신용|재정|디폴트|두바이 쇼크|라이브도어|위기|crisis|default|credit|lehman/],
];
// 시제품 카드(data.js의 CARD)는 화면에서 6장이 겹치지 않게 직접 짝지었어요
export const CARD_FX = {
  chip: 'missile',      // 반도체 경기 둔화
  virus: 'gas',         // 감염병 충격
  crisis: 'quake',      // 금융위기
  rate: 'flood',        // 금리 급등
  oil: 'fire',          // 유가 급등
  china: 'typhoon',     // 중국 경기 둔화
  ad: 'fire',           // 소비·광고 위축 (반도체 골짜기 패에서 6개가 겹치지 않게)
  drug: 'flood',        // 약값 인하 (반도체 골짜기 패에서 6개가 겹치지 않게)
  fx: TYPE_FX.fx, order: TYPE_FX.cycle,
};
// 서버 카드 46장(최종 덱, 2026-12-08. 김정일 사망·이집트 시위는 빠짐)과 업종 특화 15장은 사건 내용에 맞춰 연출을 한 장씩 정했어요. 카드 그림·색(art.ts)과는 따로예요.
//   지진: 금융 시스템·땅이 무너진 사건   미사일: 전쟁·테러·북한   홍수: 금리가 차오름   불: 유가·과열·거품이 타 버림
//   번개: 갑자기 내리친 기술·정치 충격   태풍: 중국·무역에서 몰려온 바람   가스: 감염병   돈다발: 환율·외국인 돈이 빠져나감
//   쇠사슬: 규제·제재·정책이 발을 묶음
export const CODE_FX = {
  // 지진 (7)
  financial_crisis: 'quake', subprime_2007: 'quake', bear_stearns_funds_2007: 'quake', svb_collapse: 'quake',
  card_crisis: 'quake', pf_credit_crunch: 'quake', tohoku_quake: 'quake',
  // 미사일 (5)
  war_outbreak: 'missile', sept11: 'missile', mideast_missile_2006: 'missile', iran_israel_2024: 'missile', fire_and_fury_2017: 'missile',
  // 홍수 (4)
  tightening_shock: 'flood', taper_tantrum: 'flood', higher_for_longer_2023: 'flood', fed_tightening_2018: 'flood',
  // 불 (4): AI 거품이 타오르다 꺼지는 두 장(AI 거품 우려·중간선거 주간 AI 폭락)을 함께 불로
  dotcom_crash: 'fire', ai_bubble_fear_2025: 'fire', midterm_ai_rout_2026: 'fire', retail_frenzy_2021: 'fire',
  // 번개 (4)
  volatility_shock_2018: 'lightning', memory_winter: 'lightning', brexit_vote: 'lightning', us_election_2020: 'lightning',
  // 태풍 (5)
  china_shock_2004: 'typhoon', shanghai_crash_2007: 'typhoon', china_crash_2016: 'typhoon', trade_war: 'typhoon', trade_talks_2019: 'typhoon',
  // 가스 (4)
  pandemic: 'gas', swine_flu_2009: 'gas', covid_second_wave_2020: 'gas', covid_korea_2020: 'gas',
  // 돈다발 (8)
  yen_carry_unwind: 'cash', yuan_devaluation: 'cash', msci_outflow_2019: 'cash', emerging_selloff_2006: 'cash',
  us_downgrade: 'cash', euro_debt_2010: 'cash', euro_debt_2011: 'cash', euro_debt_2012: 'cash',
  // 쇠사슬 (5): 한미약품 사태·국정농단(note7_turmoil_2016 코드)은 늑장 공시·수사가 발을 묶는 사건이라 쇠사슬로
  japan_export_curbs: 'chain', tariff_shock_2025: 'chain', china_tightening_2010: 'chain', tax_reform_2025: 'chain',
  note7_turmoil_2016: 'chain',
  // 업종 특화 15장: 사건이 어느 업종에 닿는지보다, 사건이 벌어진 방식에 맞춰 위 기준을 그대로 써요.
  //   불: 유가가 급락   태풍: 중국·무역발 충격   돈다발: 보조금·배당처럼 돈이 빠져나감   미사일: 북한
  //   번개: 갑자기 터진 기술·임상 소식   홍수: 메모리 공급이 넘침   쇠사슬: 수출 규제·감리·게임 규제안   지진: 임상 실패로 기대가 무너짐
  oil_recession_2022: 'fire',
  china_commodity_crackdown_2021: 'typhoon', us_232_autos_2018: 'typhoon', china_hallyu_ban_2016: 'typhoon',
  trump_ira_2024: 'cash', ex_dividend_2021: 'cash',
  nk_summit_cancel_2018: 'missile',
  apple_car_2021: 'lightning', deepseek_2025: 'lightning', sillajen_trial_2019: 'lightning',
  memory_winter_2024: 'flood',
  us_fdpr_2024: 'chain', samsung_bio_audit_2018: 'chain', china_game_rule_2023: 'chain',
  hlb_trial_2019: 'quake',
};
/** 카드 → 유형 키. type은 서버 유형(한글 이름 또는 키), 없으면 이름·코드로 추정해요 */
export function cardType({ card = '', type, name = '' } = {}) {
  const t = type == null ? '' : String(type).trim();
  if (TYPE_FX[t]) return t;
  if (TYPE_NAME[t]) return TYPE_NAME[t];
  const text = `${name} ${card}`;
  return TYPE_WORDS.find(([, re]) => re.test(text))?.[0] || PRACTICE_TYPE[t] || null;
}
// 모의 연습(battle/rules.ts) 27장의 옛 유형 이름. 이름으로 못 정할 때만 써요
const PRACTICE_TYPE = {
  '복합 위기': 'crisis', '한국 시장 하락': 'crisis', '원/달러 상승': 'fx', '금리 상승': 'rate', '금리 하락': 'rate',
  '나스닥 하락': 'cycle', '대형주 하락': 'cycle', '사건 고유': 'regulation', '유가 하락': 'oil', '유가 상승': 'oil',
};
export const EFFECTS = ['missile', 'gas', 'quake', 'typhoon', 'flood', 'fire', 'lightning', 'cash', 'chain'];
// 개발 서버에서만: 주소에 ?fx=lightning 처럼 붙이면 어떤 카드를 써도 그 연출이 나와요(미리보기용). 배포 빌드에서는 무시해요
const DEV_FX = import.meta.env?.DEV ? new URLSearchParams(location.search).get('fx') : null;
/** 카드 → 연출 이름(EFFECTS 중 하나) */
export function effectFor({ card = '', key, type, name } = {}) {
  if (DEV_FX && EFFECTS.includes(DEV_FX)) return DEV_FX;
  // 서버 카드 코드 → 정해 둔 연출. 목록에 없는 새 카드는 그림 키(key) → 유형 → 이름 순으로 추정해요
  return CODE_FX[card] || CARD_FX[card] || CARD_FX[key] || TYPE_FX[cardType({ card, type, name })] || 'missile';
}

const TIMING = { alert: 460, flight: 720, stagger: 150, spread: 2200, settle: 260, quake: 2400, crack: 1700, pass: 2600, rise: 1500, burn: 2400, inflate: 1100, storm: 2200, chain: 900, lock: 650, focus: 500, drain: 1300 };
export const HIT_LOSS = MIN_DAMAGE_LOSS;

// ── 그림 준비: 한 번만 받아요
const IMG = {};
let ready;
function loadArt() {
  if (ready) return ready;
  ready = Promise.all(Object.entries(ART).map(([key, a]) => new Promise(resolve => {
    const image = new Image();
    image.onload = image.onerror = () => resolve();
    image.src = a.src;
    IMG[key] = image;
  }))).then(() => {
    IMG.smoke = tint(IMG.puff, '#3B3A3F');
    IMG.white = tint(IMG.puff, '#F4F6FA');
    IMG.gasDark = tint(IMG.puff, GAS.dark);
    IMG.gas = murk(IMG.gas, GAS.murk);          // 원본 초록 가스를 탁하게 덮어요
    IMG.dust = tint(IMG.puff, '#C8B597');
    IMG.spray = tint(IMG.puff, '#DCEBFA');
    IMG.cloud = tint(IMG.puff, '#A9B4C3');
  });
  return ready;
}
// 코로나 가스 색. 탁한 올리브빛으로 맞췄어요(원본 Kenney 가스는 밝은 연두색)
const GAS = { murk: 'rgba(92,100,56,0.45)', dark: '#4E5E34', haze: '98,116,62', virusFill: '#97A866', virusLine: '#3F4A26', alpha: 0.75 };
function murk(image, color) {          // 그림의 모양은 그대로 두고 색만 위에 덮어 칠해요
  const c = Object.assign(document.createElement('canvas'), { width: image.naturalWidth || image.width || 1, height: image.naturalHeight || image.height || 1 });
  const x = c.getContext('2d');
  x.drawImage(image, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}
function tint(image, color) {
  const c = Object.assign(document.createElement('canvas'), { width: image.naturalWidth || 1, height: image.naturalHeight || 1 });
  const x = c.getContext('2d');
  x.drawImage(image, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}
loadArt();

const rnd = (a, b) => a + Math.random() * (b - a);
// 둥근 사각형 경로. 오래된 웹뷰에는 ctx.roundRect가 없어서 직접 그려요
function rrect(c, x, y, w, h, r) {
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 공격 연출을 시작해요.
 * @param {object} input
 * @param {() => HTMLElement | null} input.stage 마을 영역(.ff-stage)을 찾는 함수. 화면을 다시 그려도 새 요소를 찾아요
 * @param {string} input.card 카드 키(data.js의 CARD) 또는 서버 카드 코드
 * @param {string} [input.key] 서버 카드가 빌려 쓰는 그림 키(art.ts serverCardKey). CODE_FX에 없는 카드일 때 써요
 * @param {string} [input.type] 서버가 준 카드 유형(예: '금리 급등' 또는 'rate'). 없으면 이름·코드로 추정해요
 * @param {string} [input.name] 카드 이름. 유형을 추정할 때 써요
 * @param {{id: string, loss: number, selector?: string}[]} input.targets 종목별 손실률(%, 내리면 양수).
 *   건물은 selector로 찾고, 없으면 키움 거리의 .ff-vt[data-k=id]로 찾아요
 * @param {(id: string, color: string) => void} [input.onHit] 연출이 건물에 닿는 순간 불러요. 마을이 그 건물을 바로 무너뜨려요(district.js)
 * @returns {{done: Promise<void>, aftermath: () => void, stop: () => void}}
 *   done: 착탄·확산이 끝나면(또는 건너뛰면) 풀려요. 이때 부르는 쪽이 파손 그림으로 다시 그려요.
 *   aftermath: 다시 그린 뒤 불러요. 파손된 건물에 연기·가스·물·잔해를 남겨요.
 */
export function playAttack({ stage, card, key, type, name, targets, onHit }) {
  const kind = effectFor({ card, key, type, name });
  const hits = targets.filter(t => t.loss >= HIT_LOSS).sort((a, b) => b.loss - a.loss);
  const layer = document.createElement('div');
  layer.className = 'ff-afx';
  layer.innerHTML = '<canvas aria-hidden="true"></canvas><button type="button" class="ff-afx-skip"><span>건너뛰기</span></button>';
  const canvas = layer.querySelector('canvas'), ctx = canvas.getContext('2d');
  const ground = document.createElement('canvas'), gctx = ground.getContext('2d');   // 땅에 그리는 것(금·물·그을음). 건물 몸체 자리는 지워요
  let live = [], spawned = [], raf = 0, last = 0, stopped = false, muted = false, box = { x: 0, y: 0, w: 1, h: 1, k: 1 };
  const add = e => { if (!muted || e.keep) spawned.push(e); return e; };   // 건너뛴 뒤에는 남은 연출이 새로 생기지 않아요
  // 날씨·확산 상태(0~1). 연출이 바꾸고, 건너뛰기와 aftermath는 최종 값으로 맞춰요
  const W = { dark: 0, rain: 0, heat: 0, crack: 0, water: 0, burn: 0 };

  // 오버레이를 마을 영역에 맞춰요. 화면이 다시 그려져도 매 프레임 새 위치를 따라가요.
  function sync() {
    const el = stage();
    if (!el) return false;
    if (layer.parentElement !== el) el.appendChild(layer);
    const r = el.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const k = el.offsetWidth ? r.width / el.offsetWidth : 1;           // 데스크톱 미리보기는 앱 전체를 확대·축소해요
    if (r.left !== box.x || r.top !== box.y || r.width !== box.w * box.k || r.height !== box.h * box.k) {
      box = { x: r.left, y: r.top, w: r.width / k, h: r.height / k, k };
      canvas.width = ground.width = Math.round(r.width * dpr);
      canvas.height = ground.height = Math.round(r.height * dpr);
    }
    follow(el, r, k);
    view(false);
    clip(el, r);
    return true;
  }
  // 지도 따라가기: 공격이 끝난 뒤 사용자가 지도를 끌거나 확대해도 연기·불·잔해가 건물에 붙어 있게 해요(2026-12-10).
  // 연출은 처음 본 지도 위치(세계 좌표)에 그리고, 지금 지도(.district-frame)가 옮겨지고 커진 만큼 캔버스를 따라 옮겨요.
  // 화면 전체를 덮는 것(어둠·비·번쩍임·하늘)은 screen: true 로 표시해서 지도와 상관없이 화면에 그대로 그려요.
  let cam0 = null, cam = { s: 1, x: 0, y: 0 };
  function follow(el, r, k) {
    const f = el.querySelector('.district-frame'), q = f?.getBoundingClientRect();
    if (!q?.width) return;
    const fx = (q.left - r.left) / k, fy = (q.top - r.top) / k, fw = q.width / k;
    cam0 ??= { x: fx, y: fy, w: fw };
    const sc = fw / cam0.w;
    cam = { s: sc, x: fx - sc * cam0.x, y: fy - sc * cam0.y };
  }
  function view(screen, c = ctx, cv = canvas) {
    c.setTransform(cv.width / box.w, 0, 0, cv.height / box.h, 0, 0);
    if (!screen) c.transform(cam.s, 0, 0, cam.s, cam.x, cam.y);
  }
  // 마을이 스크롤 칸(전투 결과 등) 안에 있으면, 칸 밖으로 밀려난 부분은 연출도 잘라요. 머리글 위로 연기가 번지지 않게
  let clipStage, scroller;
  function clip(el, r) {
    if (clipStage !== el) {
      clipStage = el;
      scroller = el.parentElement;
      while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    }
    if (!scroller) return;
    const s = scroller.getBoundingClientRect();
    const t = Math.max(0, s.top - r.top) / box.k, b = Math.max(0, r.bottom - s.bottom) / box.k;
    const value = t || b ? `inset(${t}px 0 ${b}px 0)` : '';
    if (layer.style.clipPath !== value) layer.style.clipPath = value;
  }
  // 건물 위치: 버튼 상자는 342×636 그림 칸이에요. 지면 앵커는 (171, 518)
  const LEVEL_H = { 1: 0.75, 2: 1.05, 3: 1.5 };              // 건물 몸체 높이(칸 너비 배수). 땅 그림을 지울 때 써요
  // 대전의 작은 창(.duel-pip)은 다른 사람 마을이라, 건물은 큰 마을에서만 찾아요.
  const buildings = () => [...(stage()?.querySelectorAll('.ff-vt') ?? [])].filter(b => !b.closest('.duel-pip'));
  // 묶음 마을에 합쳐진 종목은 자기 건물이 없어서, 그 마을의 칸 하나를 맞혀요.
  function building(t) {
    if (t.selector) return stage()?.querySelector(t.selector);
    const all = buildings(), own = all.find(b => b.dataset.k === String(t.id));
    if (own) return own;
    const pieces = all.filter(b => b.dataset.members?.split(' ').includes(String(t.id)));
    return pieces[pieces[0]?.dataset.members.split(' ').indexOf(String(t.id)) % pieces.length];
  }
  // 흔들 마을. 대전에선 바깥 판(.ff-village)에 작은 창도 들어 있어서 큰 마을 거리만 흔들어요.
  const shaken = () => stage()?.querySelector(stage().querySelector('.duel-pip') ? '.ff-street' : '.ff-street, .ff-village');
  function spot(t) {
    const el = building(t);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width) return null;
    const k = box.k * cam.s;                                     // 화면 위치를 세계 좌표(처음 본 지도 기준)로 바꿔요
    const x = ((r.left - box.x + r.width / 2) / box.k - cam.x) / cam.s, ground = ((r.top - box.y + r.height * 0.81) / box.k - cam.y) / cam.s, w = r.width / k;
    return { x, ground, hit: ground - r.height * 0.2 / k, w, body: w * (LEVEL_H[el.dataset.level] || 1.2) };
  }
  // 건물들이 있는 영역(땅 기준). 가스·불·물·금은 이 영역 안에서만 그려요
  function town() {
    const s = targets.map(t => spot(t)).filter(Boolean);
    if (!s.length) return { x0: box.w * 0.1, x1: box.w * 0.9, y0: box.h * 0.2, y1: box.h * 0.7, g0: box.h * 0.35, g1: box.h * 0.7, s };
    return { x0: Math.min(...s.map(p => p.x)) - 50, x1: Math.max(...s.map(p => p.x)) + 50,
             y0: Math.min(...s.map(p => p.hit)) - 50, y1: Math.max(...s.map(p => p.ground)) + 30,
             g0: Math.min(...s.map(p => p.ground)), g1: Math.max(...s.map(p => p.ground)), s };
  }
  // 땅 마름모: 건물 지면을 감싸는 아이소메트릭 마름모
  function diamond(a) {
    const cx = (a.x0 + a.x1) / 2, cy = (a.g0 + a.g1) / 2, hw = (a.x1 - a.x0) / 2 + 50, hh = Math.max(hw / 2, (a.g1 - a.g0) / 2 + 40);
    return { cx, cy, hw, hh, path(c) { c.beginPath(); c.moveTo(cx, cy - hh); c.lineTo(cx + hw, cy); c.lineTo(cx, cy + hh); c.lineTo(cx - hw, cy); c.closePath(); } };
  }
  const isoDist = (o, x, y) => Math.hypot(x - o.x, (y - o.y) * 2);
  // 땅 그림 효과: 오프스크린에 그린 뒤 건물 몸체·부지를 지우고 얹어요. 건물이 금·물·그을음을 가리는 것처럼 보여요
  function groundPaint(z, paint, keep = true) {
    return { z, keep, update() {}, draw(c) {
      const a = town();
      view(true, gctx, ground);
      gctx.clearRect(0, 0, box.w, box.h);
      view(false, gctx, ground);
      paint(gctx, a);
      gctx.globalCompositeOperation = 'destination-out';
      for (const s of a.s) {                                                         // 건물 몸체: 바닥 마름모를 위로 세운 육각기둥 모양
        const f = s.w * 0.29, g = s.ground + 1, h = s.body * 0.97;
        gctx.beginPath();
        gctx.moveTo(s.x - f, g); gctx.lineTo(s.x, g + f / 2); gctx.lineTo(s.x + f, g);
        gctx.lineTo(s.x + f, g - h); gctx.lineTo(s.x, g - h - f / 2); gctx.lineTo(s.x - f, g - h);
        gctx.closePath(); gctx.fill();
      }
      gctx.globalCompositeOperation = 'source-over';
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(ground, 0, 0); c.restore();
    } };
  }
  function shake(ms = 280, amp = 5, steps = 6) {
    const el = shaken();
    if (!muted && !stopped) IMPACT[kind]?.(amp);
    if (!el || reduced()) return;
    el.animate(Array.from({ length: steps }, (_, i) => {
      const e = Math.min(amp, 9) * (1 - i / steps) ** 2;
      const side = i % 2 ? 1 : -1;
      return { transform: i === steps - 1 ? 'none' : `translate(${e * side}px,${-e * .44}px) rotate(${e * side * .08}deg)` };
    }), { duration: ms, easing: 'ease-out' });
  }

  // ── 타격: 스킬 이펙트가 건물에 닿는 순간. 타격 이펙트(hit.js) + 건물 번쩍·움찔 + 히트 스톱
  let frozenUntil = 0;
  const hitPoint = s => kind === 'missile' ? { x: s.x, y: s.hit }
    : kind === 'lightning' ? { x: s.x, y: s.ground - s.body - 2 }
    : kind === 'quake' || kind === 'flood' ? { x: s.x, y: s.ground + 2 }
    : { x: s.x, y: s.ground - s.body * 0.45 };
  function landHit(h, s = spot(h), at) {
    if (!s || muted || stopped) return;
    const power = Math.max(0, Math.min(1, ((h.loss ?? HIT_LOSS) - HIT_LOSS) / 15));
    const S = Math.max(0.75, Math.min(1.5, s.w / 64)) * (0.85 + power * 0.35);
    const p = at || hitPoint(s);
    add(hitEffect(kind, p.x, p.y, { S, s, img: IMG, art: ART }));
    if (onHit) onHit(h.id, HIT_COLOR[kind]); else recoil(h);   // 키움 거리는 건물을 캔버스 한 장에 그려서, 무너짐은 마을 쪽이 맡아요
    frozenUntil = performance.now() + 40 + power * 25;
  }
  // 맞은 건물: 연출 색으로 하얗게 번쩍이고, 밑동을 축으로 '움찔' 눌렸다 튕겨요(scale은 파손 그림의 transform과 따로예요)
  function recoil(h) {
    const el = building(h);
    if (!el || reduced()) return;
    const base = getComputedStyle(el).filter, from = base === 'none' ? '' : base, col = HIT_COLOR[kind];
    el.animate([
      { filter: `${from} brightness(1)` },
      { filter: `${from} brightness(2.1) drop-shadow(0 0 6px ${col})`, offset: 0.15 },
      { filter: `${from} brightness(1.25) drop-shadow(0 0 3px ${col})`, offset: 0.5 },
      { filter: `${from} brightness(1)` },
    ], { duration: 420, easing: 'ease-out' });
    el.animate([{ scale: '1' }, { scale: '1.06 0.9', offset: 0.18 }, { scale: '0.98 1.04', offset: 0.5 }, { scale: '1' }], { duration: 380, easing: 'ease-out' });
  }

  // 지진 흔들림: 처음엔 잘게 떨리다(P파) 크게 좌우로 출렁이고(S파) 잦아들어요.
  // 마을과 연출 판을 같은 궤적으로 흔들어 금·먼지가 땅에 붙어 있고, 건물은 저마다 다른 박자로 밑동을 축으로 휘청여요.
  function rumble(ms, amp, sway = 0.3) {
    if (muted || stopped || reduced()) return;
    const n = Math.max(2, Math.round(ms / 33)), ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)], TAU = Math.PI * 2;
    const env = k => k < 0.12 ? 0.25 + k / 0.12 * 0.75 : k < 0.6 ? 1 : Math.pow((1 - k) / 0.4, 1.3);
    const frames = Array.from({ length: n + 1 }, (_, i) => {
      const k = i / n, s = i * 0.033, e = i === n ? 0 : env(k) * amp;
      const x = e * (0.6 * Math.sin(s * TAU * 2.2 + ph[0]) + 0.3 * Math.sin(s * TAU * 4.7 + ph[1]) + rnd(-0.25, 0.25));
      const y = e * 0.45 * (Math.sin(s * TAU * 3.1 + ph[2]) + rnd(-0.3, 0.3)), r = e * 0.07 * Math.sin(s * TAU * 1.7 + ph[1]);
      return { transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)` };
    });
    const el = shaken();
    el?.animate(frames, { duration: ms });
    canvas.animate(frames, { duration: ms });
    swayBuildings(ms, amp * sway, env);
  }
  // 건물 휘청임: transform은 파손 그림(납작해짐)이 쓰고 있어서 따로 쓰는 rotate 속성으로 흔들어요
  function swayBuildings(ms, deg, env = () => 1, lean = 0) {
    if (muted || stopped || reduced()) return;
    const n = Math.max(2, Math.round(ms / 33));
    buildings().forEach(b => {
      const p = rnd(0, 6), f = rnd(1.6, 2.6);
      b.animate(Array.from({ length: n + 1 }, (_, i) => {
        const k = i / n, e = i === n ? 0 : env(k);
        return { rotate: `${(e * (lean + deg * Math.sin(i * 0.033 * Math.PI * 2 * f + p))).toFixed(2)}deg` };
      }), { duration: ms });
    });
  }

  // 글씨가 있는 창(상단 버튼·결과 창·팝업) 자리는 매 프레임 지워서, 연출이 글씨를 덮지 않게 해요
  const COVER = '.ff-hud > *, .ff-pop, .ff-popsheet, [role="dialog"], .duel-pip';
  function keepClear() {
    const el = stage();
    if (!el) return;
    for (const u of el.querySelectorAll(COVER)) {
      const r = u.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const x = (r.left - box.x) / box.k, y = (r.top - box.y) / box.k, w = r.width / box.k, h = r.height / box.k;
      const cs = getComputedStyle(u), rad = parseFloat(cs.borderTopLeftRadius) || 0;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      if (rad && ctx.roundRect) ctx.roundRect(x, y, w, h, rad); else ctx.rect(x, y, w, h);
      ctx.fill();
      ctx.restore();
    }
  }
  function loop(now) {
    if (stopped) return;
    let dt = Math.min(100, now - (last || now));    // 프레임이 떨어지는 웹뷰에서도 연출 시간이 늘어지지 않게
    last = now;
    if (now < frozenUntil) dt *= 0.2;                  // 히트 스톱: 맞는 순간 아주 잠깐 거의 멈춰서 '퍽' 하는 손맛이 나요
    if (sync()) {
      view(true);                                      // 지우기는 지도 위치와 상관없이 화면 전체를 지워요
      ctx.clearRect(0, 0, box.w, box.h);
      live = live.filter(e => e.update(dt) !== false).concat(spawned.splice(0));
      live.sort((a, b) => (a.z || 0) - (b.z || 0)).forEach(e => { view(e.screen); e.draw(ctx); });
      view(true);
      keepClear();
    }
    raf = requestAnimationFrame(loop);
  }

  // 연출마다 끝까지 남는 바탕(날씨·금·물·그을음). 시작할 때 한 번 깔고, 건너뛰면 최종 값으로 맞춰요
  let based = false;
  function base() {
    if (based) return;
    based = true;
    if (kind === 'typhoon' || kind === 'flood' || kind === 'fire' || kind === 'lightning') add(weather());
    if (kind === 'quake') add(cracks());
    if (kind === 'flood') add(water());
    if (kind === 'fire') add(scorch());
  }
  const FINAL = {
    quake: { crack: 1 }, typhoon: { dark: 0.15, rain: 0.12 }, flood: { dark: 0.15, rain: 0.1, water: 0.92 },
    fire: { heat: 0.45, burn: 1, dark: 0.12 }, lightning: { dark: 0.15 },
  };

  // 효과음: 연출마다 배경음 하나(ambience)와 충격음. 소리 모듈이 꺼져 있으면 아무 소리도 안 나요
  let ambience = { stop() {} };
  // 맞는 순간(화면이 흔들릴 때) 연출에 맞는 충격음
  const IMPACT = {
    missile: amp => sfx('boom', amp >= 5 ? 1 : 0.55),
    quake: amp => { if (amp >= 5) sfx('quakeHit'); },
    typhoon: () => sfx('gust'),
    flood: amp => sfx('splash', amp >= 6 ? 1 : 0.7),
    fire: () => sfx('ignite'),
    cash: () => sfx('drain'),
    chain: () => sfx('stamp'),
  };

  // 건너뛰기: 날아가는 것은 지우고 바로 다음 단계로
  let finish;
  const done = new Promise(resolve => { finish = resolve; });
  const skip = () => {
    muted = true; live = live.filter(e => e.keep); spawned = spawned.filter(e => e.keep);
    ambience.stop(250);
    base(); Object.assign(W, FINAL[kind] || {});
    layer.classList.add('ff-afx--after'); finish();
  };
  layer.querySelector('.ff-afx-skip').addEventListener('click', skip);

  function stop() {
    stopped = true;
    cancelAnimationFrame(raf);
    ambience.stop(150);
    layer.remove();
    finish();
  }

  const ATTACK = { missile: missileAttack, gas: gasAttack, quake: quakeAttack, typhoon: typhoonAttack, flood: floodAttack, fire: fireAttack, lightning: lightningAttack, cash: cashAttack, chain: chainAttack };
  // 묶음 마을은 한 번만 쳐요(가장 많이 내린 종목으로). 종목 수만큼 치면 번개·사슬처럼 차례로 치는 연출이 그만큼 길어져요.
  function onePerTown() {
    const seen = new Set();
    hits.splice(0, hits.length, ...hits.filter(h => {
      const town = building(h)?.dataset.members;
      if (!town) return true;
      if (seen.has(town)) return false;
      seen.add(town);
      return true;
    }));
  }
  async function run() {
    await loadArt();
    if (stopped) return;
    onePerTown();
    if (reduced()) { skip(); return; }
    sync();
    raf = requestAnimationFrame(loop);
    base();
    ambience = bed(kind);
    await ATTACK[kind]();
    ambience.stop(1400);                                  // 연출이 끝나면 배경음은 천천히 잦아들어요
    if (!stopped && !muted) { layer.classList.add('ff-afx--after'); finish(); }
  }

  // ── 미사일: 조준 → 양옆 하늘에서 포물선 → 폭발
  // 미사일: 전투기가 화면 왼쪽에서 날아 들어오며 표적을 조준하고, 표적 바로 앞에서 날개 밑 미사일을 차례로 쏘고 지나가요
  async function missileAttack() {
    const aims = hits.length ? hits : targets.slice().sort((a, b) => b.loss - a.loss).slice(0, 1);   // 표적이 없으면 가장 많이 내린 건물에 작게
    // 조준이 잡히는 순간(250ms 뒤 + 초점 맞추기) 전투기가 가장 왼쪽 표적 조금 앞에 오도록 출발점을 정해요
    const LOCKED = 250 + TIMING.focus + 120, xs = aims.map(t => spot(t)?.x).filter(x => x != null);
    const v = (box.w + 220) / 2600, x0 = Math.max(-320, Math.min(-110, (xs.length ? Math.min(...xs) : box.w / 2) - 110 - v * LOCKED));
    const FLY = (box.w + 110 - x0) / v, jet = add(fighter(FLY, x0));
    add(vignette('229,72,77', TIMING.lock + 500));
    sfx('jet', FLY / 1000);
    await wait(250);
    if (muted) return;
    for (const t of aims) { const s = spot(t); if (s) add(reticle(s.x, s.hit, TIMING.lock + 200)); }   // 들어오면서 표적을 잡아요
    sfx('focus', TIMING.focus / 1000);
    await Promise.all(aims.map((t, i) => new Promise(resolve => {
      const ready = () => {                    // 조준이 끝나고, 전투기가 표적 바로 앞까지 왔을 때 쏴요
        const s = spot(t);
        if (stopped || muted || !s) return resolve();
        // 표적이 많아도 전투기가 사라지기(FLY) 전에 다 쏴요. 사라지면 jet.t가 멈춰서 영영 기다리게 돼요.
        if (jet.t < Math.min(LOCKED + i * TIMING.stagger, FLY * 0.8) || (jet.at().x < s.x - 100 && jet.t < FLY * 0.8)) return setTimeout(ready, 30);
        const from = jet.launch();                                     // 날개 밑에 걸린 미사일이 하나씩 떨어져 나가요
        sfx('whoosh');
        add(missile(from, { x: s.x, y: s.hit }, TIMING.flight, () => {
          const size = hits.length ? 80 + Math.min(50, t.loss * 2) : 50;
          add(explosion(s.x, s.hit, size));
          add(flash(140));
          landHit(t, s);
          shake(hits.length ? 300 : 180, hits.length ? 5 : 2);
          resolve();
        }, puff, { x: from.x + 46, y: from.y + 26 }));   // 떨어지듯 앞으로 빠졌다가 표적으로 꺾여 내리꽂혀요
      };
      ready();
    })));
    await wait(TIMING.settle);
  }
  // 화면 위쪽 UI(마을 이름 줄, 포트폴리오 카드, 소리 버튼 등)가 끝나는 높이. 하늘을 나는 것들은 이보다 아래로 날아야 보여요
  function skyTop() {
    const st = stage(); if (!st) return box.h * 0.1;
    let bottom = 0;
    for (const el of st.querySelectorAll('.ff-hud, .scoutc, .ff-afx-ctl, :scope > div:not([class])')) {
      const r = el.getBoundingClientRect();
      if (!r.height || el.closest('.ff-street')) continue;
      const b = (r.bottom - box.y) / box.k;
      if (b < box.h * 0.45) bottom = Math.max(bottom, b);
    }
    return Math.max(box.h * 0.06, bottom);
  }
  // 전투기: 위쪽 UI 바로 아래를 왼쪽→오른쪽으로 살짝 내려오며 가로질러요. 땅에는 옅은 그림자가 따라가요
  const JET_S = 1.1, JET_K = 0.72;          // 전투기 크기, 위에서 비스듬히 내려다보는 납작함
  const JET_SLOTS = [[2, 17], [2, -17], [-6, 29], [-6, -29]];   // 날개 밑 미사일 자리(앞뒤, 좌우): 가까운 안쪽 → 먼 안쪽 → 가까운 바깥 → 먼 바깥
  function fighter(ms, x0 = -110) {
    const top = Math.min(box.h * 0.4, skyTop() + 26), x1 = box.w + 110, y0 = top, y1 = top + box.h * 0.06, ang = Math.atan2(y1 - y0, x1 - x0);
    const jet = { z: 7, t: 0, fired: 0, at() { const k = Math.min(1, jet.t / ms); return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 6 }; },
      launch() {                                // 다음 미사일 자리의 화면 위치를 주고 그 미사일을 날개에서 떼요
        const p = jet.at(), [sx, sy] = JET_SLOTS[jet.fired % JET_SLOTS.length]; jet.fired++;
        return { x: p.x + sx * JET_S, y: p.y + (sy * JET_K + 3) * JET_S };
      },
      update(dt) { jet.t += dt; return jet.t < ms; },
      draw(c) {
        const p = jet.at();
        c.save(); c.globalAlpha = 0.13; c.fillStyle = '#1b2350';
        c.beginPath(); c.ellipse(p.x - 30, p.y + box.h * 0.36, 44, 11, 0, 0, 7); c.fill(); c.restore();
        c.save(); c.translate(p.x, p.y); c.rotate(ang); c.scale(JET_S, JET_S); drawJet(c, jet.t, jet.fired); c.restore();
      } };
    return jet;
  }
  // 오른쪽으로 날아가는 쌍발 전투기를 위에서 비스듬히 내려다본 모습(코드로 그려요): 넓게 젖힌 날개, 꼬리 날개 두 장, 엔진 불꽃 두 개, 날개 밑 미사일
  function drawJet(c, t, fired = 0) {
    const K = JET_K, OUT = '#252d3a', TOP = '#6f7f97', LIGHT = '#8a99b0', DARK = '#4d5a6e';
    const poly = (fill, pts, stroke = true) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); if (stroke) c.stroke(); };
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.save(); c.globalAlpha = 0.18; c.strokeStyle = '#eef3fa'; c.lineWidth = 1.1;      // 빠르게 지나가는 바람 줄
    for (const [y, l] of [[-18, 40], [-6, 66], [6, 54], [18, 36]]) { c.beginPath(); c.moveTo(-46, y); c.lineTo(-46 - l, y); c.stroke(); }
    c.restore();
    const F = ART.flame;                                                                  // 엔진 불꽃 두 개
    for (const y of [-5, 5]) { const fl = 0.75 + Math.random() * 0.4; c.drawImage(IMG.flame, -42 - F.w * fl * 0.75, y * K - F.h * 0.2, F.w * fl * 0.75, F.h * 0.4); }
    c.save(); c.scale(1, K); c.strokeStyle = OUT; c.lineWidth = 1;
    // 수평 꼬리날개
    poly(DARK, [[-27, -7], [-38, -21], [-45, -21], [-43, -7]]);
    poly(LIGHT, [[-27, 7], [-38, 21], [-45, 21], [-43, 7]]);
    // 주날개: 앞이 크게 젖혀진 넓은 삼각꼴(먼 쪽은 그늘, 가까운 쪽은 밝게)
    poly(DARK, [[14, -8], [-12, -38], [-22, -38], [-22, -8]]);
    poly(LIGHT, [[14, 8], [-12, 38], [-22, 38], [-22, 8]]);
    c.save(); c.strokeStyle = 'rgba(30,38,50,.3)'; c.lineWidth = 0.7;                    // 날개 패널 선, 플랩
    for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(-17, sg * 9); c.lineTo(-18, sg * 37); c.moveTo(5, sg * 14); c.lineTo(-17, sg * 14); c.moveTo(-4, sg * 26); c.lineTo(-17, sg * 26); c.stroke(); }
    c.restore();
    // 날개 밑 미사일(아직 안 쏜 것만): 날개 아래로 살짝 비어져 보여요
    JET_SLOTS.forEach(([x, y], i) => {
      if (i < fired) return;
      c.fillStyle = '#dde2ea'; c.beginPath(); c.roundRect(x - 9, y + 1, 18, 3, 1.5); c.fill(); c.stroke();
      c.fillStyle = '#c94a3d'; c.fillRect(x + 6.5, y + 1.2, 2, 2.6);
      c.fillStyle = '#7f8896'; c.fillRect(x - 9, y + 0.4, 2.2, 4.2);
    });
    // 몸통: 뾰족한 코 → 조종석 → 넓은 공기흡입구 → 엔진 두 개
    const body = c.createLinearGradient(0, -10, 0, 10); body.addColorStop(0, '#5c6b82'); body.addColorStop(0.45, '#8392aa'); body.addColorStop(1, '#5a687e');
    c.fillStyle = body; c.beginPath();
    c.moveTo(48, 0); c.quadraticCurveTo(38, -4.4, 26, -4.8); c.lineTo(16, -9.5); c.lineTo(-32, -9.5); c.lineTo(-40, -8); c.lineTo(-40, 8); c.lineTo(-32, 9.5); c.lineTo(16, 9.5); c.lineTo(26, 4.8); c.quadraticCurveTo(38, 4.4, 48, 0);
    c.closePath(); c.fill(); c.stroke();
    poly('#2b3341', [[18, -9.5], [8, -11.5], [-1, -11.5], [-1, -9.5]]); poly('#2b3341', [[18, 9.5], [8, 11.5], [-1, 11.5], [-1, 9.5]]);   // 공기흡입구
    c.save(); c.strokeStyle = 'rgba(30,38,50,.38)'; c.lineWidth = 0.7;                   // 엔진 사이 홈, 몸통 패널 선
    c.beginPath(); c.moveTo(-6, 0); c.lineTo(-40, 0); c.moveTo(10, -8); c.lineTo(10, 8); c.moveTo(-14, -9); c.lineTo(-14, 9); c.moveTo(38, -2.5); c.lineTo(38, 2.5); c.stroke(); c.restore();
    for (const y of [-5, 5]) { c.fillStyle = '#373f4d'; c.beginPath(); c.roundRect(-43, y - 3.6, 4, 7.2, 1.5); c.fill(); c.stroke(); }   // 엔진 노즐
    // 조종석 유리(앞뒤 두 자리)
    c.fillStyle = '#22314a'; c.beginPath(); c.ellipse(26, 0, 11, 3.8, 0, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(160,180,205,.5)'; c.beginPath(); c.moveTo(26, -3.6); c.lineTo(26, 3.6); c.stroke();
    c.fillStyle = 'rgba(220,235,255,.6)'; c.beginPath(); c.ellipse(30, -1.6, 4.2, 1.1, -0.1, 0, 7); c.fill();
    c.restore();
    // 수직 꼬리날개 두 장: 엔진 위에서 솟고 살짝 바깥으로 벌어져요(먼 쪽 먼저)
    c.strokeStyle = OUT; c.lineWidth = 1;
    for (const sg of [-1, 1]) {
      const b = sg * 6 * K, o = sg * 2.5;
      poly(sg < 0 ? DARK : TOP, [[-28, b], [-37, b - 12 + o], [-42, b - 12 + o], [-41, b]]);
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(-38.5, b - 10 + o, 2, 8);
    }
    if (Math.floor(t / 260) % 2) { c.fillStyle = '#ff5a5a'; c.beginPath(); c.arc(-17, 38 * K, 1.4, 0, 7); c.fill(); }   // 날개 끝 깜빡이
  }

  // ── 가스: 가스 탄두가 마을 한가운데 화수분(분수)에 떨어져 '퍽' 터지고, 버섯구름처럼 솟은 가스가 둥글게 확 퍼져 건물을 덮쳐요
  function fountainSpot() {                  // 화수분 꼭대기 표시(district-fountain-anchor) 바로 아래 물받이 가운데
    const r = stage()?.querySelector('.district-fountain-anchor')?.getBoundingClientRect();
    if (!r || (!r.x && !r.y)) return null;
    return { x: (r.left - box.x) / box.k, y: (r.top - box.y) / box.k + 10 };
  }
  const gasOrigin = a => fountainSpot() || { x: (a.x0 + a.x1) / 2, y: (a.g0 + a.g1) / 2 };   // 분수가 없는 거리에서는 건물들 가운데
  async function gasAttack() {
    const a = town(), o = gasOrigin(a);
    const R = Math.max(90, ...a.s.map(s => isoDist(o, s.x, s.ground))) + 60;   // 화수분에서 가장 먼 건물까지
    add(vignette(GAS.haze, TIMING.alert + TIMING.flight));
    add(reticle(o.x, o.y, TIMING.alert + TIMING.flight));
    sfx('focus', TIMING.focus / 1000);
    await wait(TIMING.alert);
    if (muted) return;
    sfx('whoosh');
    await new Promise(resolve => add(missile({ x: -50, y: Math.min(o.y - 60, skyTop() + 20) }, o, TIMING.flight, () => {
      if (!stopped && !muted) { sfx('gasBurst'); shake(320, 5); add(gasBlast(o)); }
      resolve();
    }, (x, y) => gasPuff(x, y, { s0: 6, s1: 18, life: 800, alpha: 0.55 }))));
    if (muted) return;
    await spread(1500, R, o, r => {
      for (let i = 0; i < 3; i++) {                                 // 10ms마다 세 덩이씩: 가스 벽이 둥글게 밀려 나가요
        const an = rnd(0, Math.PI * 2), rr = r * rnd(0.8, 1.02);
        const x = o.x + Math.cos(an) * rr, y = o.y + Math.sin(an) * rr / 2 - rnd(0, 30);
        if (x > a.x0 - 40 && x < a.x1 + 40 && y > a.y0 - 20 && y < a.y1 + 20) add(gasPuff(x, y, { dark: Math.random() < 0.35 }));
      }
    }, (s, h) => { for (let i = 0; i < 6; i++) add(gasPuff(s.x + rnd(-12, 12), s.hit + rnd(-6, 16), { alpha: 0.9, z: 3 })); landHit(h, s); },
    (c, r) => haze(c, o, r, 0.34));
    await wait(TIMING.settle);
  }
  function gasBlast(o) {                     // 탄두가 터지는 순간: 땅을 따라 번지는 충격 고리 + 솟아오르는 가스 기둥과 버섯 머리
    let t = 0, spawn = 0;
    return { z: 4, update(dt) {
      t += dt; spawn += dt;
      while (spawn > 30 && t < 650) {
        spawn -= 30;
        const k = t / 650, top = 18 + k * 46;
        add(gasPuff(o.x + rnd(-6, 6), o.y - rnd(0, top), { dark: Math.random() < 0.5, s0: 14, s1: rnd(30, 44), life: rnd(1100, 1500), alpha: 0.85, z: 4 }));   // 기둥
        if (t > 160) add(gasPuff(o.x + rnd(-1, 1) * (16 + k * 30), o.y - top + rnd(-8, 6), { s0: 18, s1: rnd(46, 64), life: rnd(1200, 1600), alpha: 0.85, z: 4 }));   // 버섯 머리
      }
      return t < 900;
    }, draw(c) {
      const k = 1 - (1 - Math.min(1, t / 520)) ** 3, a = Math.max(0, 1 - t / 700), r = 14 + k * 120;
      if (a <= 0) return;
      c.save(); c.translate(o.x, o.y); c.scale(1, 0.5);           // 땅을 따라 둥글게 퍼지는 충격 고리(아이소 타원)
      const g = c.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
      g.addColorStop(0, `rgba(${GAS.haze},0)`); g.addColorStop(0.75, `rgba(${GAS.haze},${0.55 * a})`); g.addColorStop(1, `rgba(${GAS.haze},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.restore();
    } };
  }
  // 원점 o에서 R까지 번지는 공통 틀: 매 10ms마다 front(r), 닿은 표적마다 reach(s), 매 프레임 paint(c, r)
  function spread(ms, R, o, front, reach, paint = () => {}) {
    const reached = new Set();
    return new Promise(resolve => {
      let t = 0, acc = 0;
      add({ z: 1, update(dt) {
        if (muted) { resolve(); return false; }
        t += dt; acc += dt;
        const p = Math.min(1, t / ms), r = (1 - (1 - p) ** 2) * R;
        while (acc > 10 && p < 1) { acc -= 10; front(r, p); }
        for (const h of hits) {
          if (reached.has(h.id)) continue;
          const s = spot(h);
          if (s && isoDist(o, s.x, s.ground) <= r) { reached.add(h.id); reach(s, h); }
        }
        if (p >= 1) { resolve(); return false; }
      }, draw(c) { paint(c, (1 - (1 - Math.min(1, t / ms)) ** 2) * R); } });
    });
  }

  // ── 지진: 약한 떨림·지진파 → 마을 한가운데 화수분(분수)에서 땅이 크게 쩍 갈라지고, 큰 금이 피해 받는 건물마다 달려가
  //    닿는 순간 그 건물이 '쿵' 맞아요. 건물 밑동에서는 잔금이 터져 나와요
  let crackSet = null;
  function quakePlan() {                     // 진앙 = 화수분(없으면 맞는 건물들 가운데). 금이 가장 먼 표적까지 닿을 만큼 반경을 잡아요
    const aims = aimsOf().map(h => ({ h, s: spot(h) })).filter(x => x.s);
    const a = town(), o = fountainSpot() || { x: (a.x0 + a.x1) / 2, y: (a.g0 + a.g1) / 2 + 6 };
    return { o, R: Math.max(110, ...aims.map(x => isoDist(o, x.s.x, x.s.ground) + 60)), aims };
  }
  // 갈라진 틈 한 줄: 뿌리 쪽 폭 w0 → 끝 폭 w1(0이면 뾰족). 틈 안은 짙은 흙빛, 둘레는 꺼진 그늘, 아래 가장자리는 빛 받은 턱
  function fissure(c, vis, w0, w1) {
    if (vis.length < 2) return;
    const L = [], Rt = [], n = vis.length - 1;
    vis.forEach(([x, y], i) => {
      const [ax, ay] = vis[Math.max(0, i - 1)], [bx, by] = vis[Math.min(n, i + 1)];
      const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len, u = i / n;
      const w = (w0 + (w1 - w0) * Math.pow(u, 0.8)) * (i && i < n ? 0.75 + 0.5 * ((i * 7919) % 5) / 4 : 1);
      L.push([x + nx * w / 2, y + ny * w / 4]); Rt.push([x - nx * w / 2, y - ny * w / 4]);
    });
    c.strokeStyle = 'rgba(70,48,30,.16)'; c.lineWidth = w0 + 4;
    c.beginPath(); vis.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    c.fillStyle = '#2B211C'; c.beginPath();
    L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); for (let i = n; i >= 0; i--) c.lineTo(...Rt[i]);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,244,226,.6)'; c.lineWidth = 0.9;
    c.beginPath(); Rt.forEach(([x, y], i) => (i ? c.lineTo(x, y + 0.6) : c.moveTo(x, y + 0.6))); c.stroke();
  }
  function cracks() {                        // 금: W.crack(0~1) × 반경만큼 자라요. 큰 금 끝은 지진파가 그 건물에 닿는 순간 건물에 닿아요
    return groundPaint(1, c => {
      if (W.crack <= 0) return;
      const { o, R, aims } = quakePlan(), r = W.crack * R;
      if (!crackSet) {
        let seed = 11; const srnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
        // 평면 좌표(진앙 기준, 세로는 화면의 2배 = 아이소 펼침)에서 자라고, 그릴 때 세로를 반으로 눌러요
        const wander = (x, y, ang, len) => {                                 // 목적지 없이 꺾이며 뻗는 잔금
          const pts = [[x, y]]; let d = 0, base = ang, zig = 1;
          while (d < len) { const seg = 3 + srnd() * 7; base += (srnd() - 0.5) * 0.3; zig = srnd() < 0.8 ? -zig : zig; const an = base + zig * (0.2 + srnd() * 0.5); x += Math.cos(an) * seg; y += Math.sin(an) * seg; d += seg; pts.push([x, y]); }
          return pts;
        };
        const seek = (x, y, tx, ty) => {                                     // 목적지(건물 밑동)까지 지그재그로 꺾이며 달려가는 큰 금
          const pts = [[x, y]]; let zig = 1, drift = 0, guard = 0;
          while (Math.hypot(tx - x, ty - y) > 10 && guard++ < 200) {
            const seg = 5 + srnd() * 9; drift = Math.max(-0.4, Math.min(0.4, drift + (srnd() - 0.5) * 0.25)); zig = srnd() < 0.8 ? -zig : zig;
            const an = Math.atan2(ty - y, tx - x) + drift + zig * (0.25 + srnd() * 0.4);
            x += Math.cos(an) * seg; y += Math.sin(an) * seg; pts.push([x, y]);
          }
          pts.push([tx, ty]); return pts;
        };
        const lens = pts => { let d = 0; return pts.map((p, i) => (i ? (d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0)); };
        const mains = aims.map(({ h, s }) => {
          const tx = s.x - o.x, ty = (s.ground - o.y) * 2, D = Math.hypot(tx, ty), an = Math.atan2(ty, tx);
          const pts = seek(Math.cos(an) * 20, Math.sin(an) * 20, tx, ty), d = lens(pts), total = d[d.length - 1] || 1;
          const branches = [];
          pts.forEach((p, i) => {                                            // 큰 금 중간중간 갈라지는 가지
            const u = d[i] / total;
            if (u > 0.12 && u < 0.85 && srnd() < 0.16) {
              const q = pts[Math.min(pts.length - 1, i + 1)], dir = Math.atan2(q[1] - p[1], q[0] - p[0]) + (srnd() < 0.5 ? -1 : 1) * (0.6 + srnd() * 0.5);
              branches.push({ at: u, pts: wander(p[0], p[1], dir, 14 + srnd() * 26) });
            }
          });
          const foot = s.w * 0.29, local = [0, 1, 2].map(k => {             // 건물 밑동 앞쪽 반원으로 터지는 잔금
            const a2 = (k + 0.2 + srnd() * 0.6) / 3 * Math.PI;
            return wander(tx + Math.cos(a2) * foot, ty + Math.sin(a2) * foot, a2 + (srnd() - 0.5) * 0.4, foot * (0.7 + srnd() * 0.6));
          });
          return { id: h.id, pts, d, total, D, branches, local };
        });
        const star = Array.from({ length: 6 }, (_, k) => wander(Math.cos(k * 1.05) * 18, Math.sin(k * 1.05) * 18, k * 1.05 + (srnd() - 0.5) * 0.5, 16 + srnd() * 22));   // 분수 둘레가 사방으로 쩍
        crackSet = { mains, star };
      }
      c.lineCap = 'round'; c.lineJoin = 'round';
      const scr = ([x, y]) => [o.x + x, o.y + y / 2];
      const cut = (pts, k) => {                                              // 앞에서부터 k(0~1)만큼만
        if (k >= 1) return pts.map(scr);
        const d = []; let sum = 0; pts.forEach((p, i) => d.push(i ? (sum += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0));
        const want = k * sum, out = [];
        for (let i = 0; i < pts.length; i++) {
          if (d[i] <= want) { out.push(scr(pts[i])); continue; }
          const f = (want - d[i - 1]) / (d[i] - d[i - 1] || 1);
          out.push(scr([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f])); break;
        }
        return out;
      };
      const k0 = Math.min(1, r / 40);
      for (const pts of crackSet.star) fissure(c, cut(pts, k0), 5, 0);
      for (const m of crackSet.mains) {
        const k = Math.min(1, r / Math.max(1, m.D)), arrived = k >= 1;
        for (const b of m.branches) if (k > b.at) fissure(c, cut(b.pts, Math.min(1, (k - b.at) / 0.15)), 4, 0);
        fissure(c, cut(m.pts, k), 10, arrived ? 3.5 : 1);                   // 분수 쪽이 넓고 건물 쪽으로 가늘어져요
        if (arrived) { const kl = Math.min(1, (r - m.D) / 40); for (const pts of m.local) fissure(c, cut(pts, kl), 4.5, 0); }
      }
    });
  }
  async function quakeAttack() {
    const { o, R } = quakePlan();
    add(vignette('181,101,42', TIMING.alert + 300));
    rumble(TIMING.alert + 300, 2.2, 0.25);                                          // 전진: 잘게 떨려요
    add(ring(o, 900, R * 0.5, 0.7));
    await wait(450);
    add(ring(o, 900, R * 0.5, 0.6));
    await wait(TIMING.alert - 150);
    if (muted) return;
    sfx('quakeHit'); sfx('quakeRoar', (TIMING.quake + 400) / 1000);
    rumble(TIMING.quake + 400, 11);                                                  // 본진: 크게 출렁여요
    add(ring(o, 1100, R * 0.9, 0.8)); add(ring(o, 1500, R * 1.1, 0.5));
    for (let i = 0; i < 10; i++) add(dust(o.x + rnd(-12, 12), o.y + rnd(-4, 6), { alpha: 0.7 }));
    await spread(TIMING.crack, R, o, () => {}, (s, h) => {
      landHit(h, s); sfx('thud'); shake(200, 5);                                     // 큰 금이 건물에 닿는 순간 '쿵'
      if (s.x > 0) for (let i = 0; i < 4; i++) add(dust(s.x + rnd(-s.w * 0.4, s.w * 0.4), s.ground - s.body * rnd(0.2, 0.9), { alpha: 0.55 }));   // 벽에서 먼지가 터져 나와요
      for (let i = 0; i < 9; i++) add(dust(s.x + rnd(-16, 16), s.hit + rnd(-4, 30)));
      for (let i = 0; i < 18; i++) add(debris(s.x, s.hit, s.ground + rnd(-2, 4)));
    }, (c, r) => { W.crack = r / R; });
    await wait(TIMING.quake - TIMING.crack);
  }
  function ring(o, ms, maxR, alpha) {        // 지진파: 진앙에서 퍼지는 고리
    let t = 0;
    return { z: 1, update(dt) { t += dt; return t < ms; }, draw(c) {
      const k = t / ms, r = 6 + k * maxR;
      c.strokeStyle = `rgba(110,70,35,${alpha * (1 - k)})`; c.lineWidth = 2;
      c.beginPath(); c.ellipse(o.x, o.y, r, r / 2, 0, 0, 7); c.stroke();
    } };
  }
  function dust(x, y, o = {}) {              // 흙먼지
    let t = 0; const life = o.life || rnd(1100, 1700), s0 = o.s0 || rnd(10, 18), s1 = o.s1 || rnd(32, 50);
    const vx = rnd(-0.02, 0.02), vy = rnd(-0.03, -0.01), a = o.alpha || 0.8;
    return { z: 3, update(dt) { t += dt; return t < life; }, draw(c) {
      const k = t / life, s = s0 + (s1 - s0) * Math.sqrt(k);
      c.globalAlpha = a * Math.min(1, k * 6) * (1 - k); c.drawImage(IMG.dust, x + vx * t - s / 2, y + vy * t - s / 2, s, s); c.globalAlpha = 1;
    } };
  }
  function debris(x, y, gy) {                // 떨어지는 잔해: 중력 + 한 번 튕김
    let vx = rnd(-0.05, 0.05), vy = rnd(-0.12, -0.02), px = x + rnd(-8, 8), py = y + rnd(-6, 10), t = 0, bounced = false;
    const s = rnd(1.6, 3.4), col = ['#6B7280', '#9CA3AF', '#8B6B4A', '#4B5563'][Math.floor(rnd(0, 4))], rot = rnd(0, 3);
    return { z: 4, update(dt) {
      t += dt; vy += 0.0009 * dt; px += vx * dt; py += vy * dt;
      if (py > gy) { if (bounced) return false; bounced = true; py = gy; vy *= -0.3; vx *= 0.5; }
      return t < 2200;
    }, draw(c) { c.save(); c.translate(px, py); c.rotate(rot + t / 200); c.fillStyle = col; c.fillRect(-s / 2, -s / 2, s, s * 0.8); c.restore(); } };
  }
  function rubble(t) {                       // 무너진 건물: 앞에 잔해 더미 + 먼지가 피어올라요
    let e = 0, bits = null;
    return { z: 3, keep: true, update(dt) {
      const s = spot(t); if (!s) return;
      bits ??= Array.from({ length: 9 }, () => [rnd(-0.32, 0.32), rnd(0.02, 0.12), rnd(2, 4), ['#6B7280', '#9CA3AF', '#8B6B4A'][Math.floor(rnd(0, 3))]]);
      e += dt; if (e > 480) { e = 0; add(dust(s.x + rnd(-10, 10), s.hit + rnd(0, 20), { alpha: 0.45, s1: rnd(24, 36) })); }
    }, draw(c) {
      const s = spot(t); if (!s || !bits) return;
      for (const [dx, dy, z, col] of bits) { c.fillStyle = col; c.fillRect(s.x + dx * s.w - z / 2, s.ground + dy * s.w - z / 2, z, z * 0.7); }
    } };
  }

  // ── 태풍: 하늘이 어두워지고 비바람 → 회오리 구름이 왼쪽에서 오른쪽으로 지나가며 번개, 지나간 건물부터 피해
  async function typhoonAttack() {
    const a = town();
    add(vignette('60,90,140', TIMING.alert + 200));
    add(tween('dark', 0.75, TIMING.alert)); add(tween('rain', 0.6, TIMING.alert));
    for (let i = 0; i < 8; i++) add(wind(a));
    swayBuildings(TIMING.alert, 1.2, k => k);                                       // 바람이 세지며 건물이 흔들리기 시작해요
    await wait(TIMING.alert);
    if (muted) return;
    const R = Math.min(240, (a.x1 - a.x0) * 0.75 + 60);              // 태풍 크기: 마을을 거의 덮을 만큼
    const C = add(typhoonCloud(R)), bolts = [0.2, 0.38, 0.55, 0.72, 0.88], cy = (a.y0 + a.g1) / 2 - 34, struck = new Set();
    swayBuildings(TIMING.pass, 2.2, k => Math.sin(k * Math.PI), 2.5);               // 지나가는 동안 바람 쪽(오른쪽)으로 기울어 휘청여요
    rumbleLite(TIMING.pass, 2.4);
    C.gy = (a.g0 + a.g1) / 2;                                          // 그림자가 드리우는 땅 높이
    add(tween('rain', 1, 500)); add(tween('dark', 1, 500));
    await new Promise(resolve => {
      let t = 0;
      add({ update(dt) {
        if (muted) { resolve(); return false; }
        t += dt; const k = Math.min(1, t / TIMING.pass);
        C.x = a.x0 - R + (a.x1 - a.x0 + R * 2) * k; C.y = cy + (0.5 - k) * 24; C.alpha = Math.min(1, k * 4, (1 - k) * 4);
        if (Math.random() < dt / 110) add(wind(a));
        if (bolts.length && k >= bolts[0]) {
          bolts.shift(); sfx('thunder', 0.7);
          const h = hits[Math.floor(rnd(0, hits.length))]; const s = h && spot(h); if (s) add(lightning(s.x, s.hit)); else add(flash(120));
        }
        for (const h of hits) {
          const s = spot(h);
          if (s && !struck.has(h.id) && C.x >= s.x) {
            struck.add(h.id); shake(420, 8, 10);
            add(flash(90)); landHit(h, s);
            for (let i = 0; i < 14; i++) add(spray(s.x + rnd(-14, 14), s.hit + rnd(0, 30)));
            for (let i = 0; i < 24; i++) add(flying(s.x, s.hit));
            for (let i = 0; i < 4; i++) add(dust(s.x + rnd(-12, 12), s.ground + rnd(-6, 4), { alpha: 0.5 }));
          }
        }
        if (k >= 1) { C.update = () => false; resolve(); return false; }
      }, draw() {} });
    });
  }
  function rumbleLite(ms, amp) {             // 태풍: 마을 전체가 바람에 계속 덜덜 떨려요(지진보다 잘고 빠르게)
    if (muted || stopped || reduced()) return;
    const el = shaken(), n = Math.round(ms / 40);
    el?.animate(Array.from({ length: n + 1 }, (_, i) => {
      const e = i === n ? 0 : amp * Math.sin(i / n * Math.PI);
      return { transform: `translate(${(e * rnd(-1, 1)).toFixed(2)}px,${(e * rnd(-0.4, 0.4)).toFixed(2)}px)` };
    }), { duration: ms });
  }
  function weather() {                       // 어둠·비·열기(폭염)를 W 값에 따라 그려요
    const drops = Array.from({ length: 160 }, () => ({ x: rnd(-60, 420), y: rnd(-20, 800), v: rnd(0.55, 0.8), l: rnd(9, 15) }));
    const hazeLines = Array.from({ length: 12 }, () => ({ x: rnd(0, 1), y: rnd(0.3, 1), ph: rnd(0, 6), v: rnd(0.012, 0.022) }));
    let t = 0;
    return { z: 6, keep: true, screen: true, update(dt) {
      t += dt;
      for (const d of drops) { d.x += d.v * 0.4 * dt; d.y += d.v * dt; if (d.y > box.h + 10 || d.x > box.w + 10) { d.y = rnd(-30, -5); d.x = rnd(-80, box.w); } }
      for (const h of hazeLines) { h.y -= h.v * dt / box.h; if (h.y < 0.15) { h.y = rnd(0.7, 1); h.x = rnd(0, 1); } }
    }, draw(c) {
      if (W.dark > 0.01) { c.fillStyle = `rgba(28,38,58,${W.dark * 0.3})`; c.fillRect(0, 0, box.w, box.h); }
      if (W.heat > 0.01) {
        c.fillStyle = `rgba(255,140,40,${0.13 * W.heat})`; c.fillRect(0, 0, box.w, box.h);
        const g = c.createRadialGradient(box.w * 0.92, 0, 0, box.w * 0.92, 0, box.w * 0.6);
        g.addColorStop(0, `rgba(255,236,170,${0.7 * W.heat})`); g.addColorStop(0.3, `rgba(255,190,90,${0.28 * W.heat})`); g.addColorStop(1, 'rgba(255,170,80,0)');
        c.fillStyle = g; c.fillRect(0, 0, box.w, box.h);
        c.strokeStyle = `rgba(255,255,255,${0.28 * W.heat})`; c.lineWidth = 1.2;
        for (const h of hazeLines) { c.beginPath(); for (let i = 0; i <= 8; i++) { const yy = h.y * box.h - i * 4, xx = h.x * box.w + Math.sin(i * 0.9 + t / 220 + h.ph) * 2.2; if (i) c.lineTo(xx, yy); else c.moveTo(xx, yy); } c.stroke(); }
      }
      if (W.rain > 0.01) {
        c.strokeStyle = `rgba(225,236,255,${0.25 + W.rain * 0.4})`; c.lineWidth = 1; c.beginPath();
        const n = Math.floor(drops.length * W.rain);
        for (let i = 0; i < n; i++) { const d = drops[i]; c.moveTo(d.x, d.y); c.lineTo(d.x - d.l * 0.4, d.y - d.l); }
        c.stroke();
      }
    } };
  }
  function tween(key, to, ms) {
    const from = W[key]; let t = 0;
    return { update(dt) { if (muted) return false; t += dt; const k = Math.min(1, t / ms); W[key] = from + (to - from) * k; return k < 1; }, draw() {} };
  }
  function wind(a) {                         // 바람 줄기
    let t = 0; const y0 = rnd(a.y0 - 30, a.y1 + 20), life = rnd(450, 750), len = rnd(70, 130);
    return { z: 5, update(dt) { t += dt; return t < life; }, draw(c) {
      const k = t / life, x = -120 + k * (box.w + 240);
      c.strokeStyle = `rgba(255,255,255,${0.7 * Math.sin(k * Math.PI)})`; c.lineWidth = rnd(1.4, 2.4);
      c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + len / 2, y0 - 8, x + len, y0 + 2); c.stroke();
    } };
  }
  // 태풍 구름: 위성사진처럼 작은 구름 수백 개로 나선 띠 4개(로그 나선)와 촘촘한 눈벽을 한 번 그려 두고,
  // 그 텍스처를 통째로 반시계로 돌려요. 눈은 뚫어 두고, 땅에 그림자와 비 커튼을 드리워 떠 있는 느낌을 줘요.
  function cloudTexture(R) {
    const S = Math.ceil(R * 2.9), c = Object.assign(document.createElement('canvas'), { width: S * 2, height: S * 2 }), x = c.getContext('2d');
    x.scale(2, 2); x.translate(S / 2, S / 2);
    const blob = (img, px, py, size, a) => { x.globalAlpha = a; x.drawImage(img, px - size / 2, py - size / 2, size, size); };
    const K = 2.3, r0 = R * 0.18, arm = (k, f) => { const r = R * (0.18 + f * 1.0), an = k * Math.PI / 2 + Math.log(r / r0) * K; return [r, an]; };
    for (let k = 0; k < 4; k++) for (let i = 0; i <= 70; i++) {                  // 띠의 바탕: 크고 옅은 구름으로 매끄럽게
      const f = i / 70, [r, an] = arm(k, f), j = rnd(-0.1, 0.1) * (1 + f);
      blob(IMG.white, Math.cos(an + j) * r, Math.sin(an + j) * r, R * (0.28 + f * 0.3), 0.16 * (1 - f * 0.5));
    }
    for (let k = 0; k < 4; k++) for (let i = 0; i < 150; i++) {                  // 띠의 결: 작고 진한 구름
      const f = Math.pow(Math.random(), 0.8), [r, an] = arm(k, f), j = rnd(-0.14, 0.14) * (1 + f * 1.6), rr = r * rnd(0.93, 1.07);
      blob(Math.random() < 0.25 ? IMG.cloud : IMG.white, Math.cos(an + j) * rr, Math.sin(an + j) * rr, R * rnd(0.06, 0.15) * (1 + f * 0.6), rnd(0.35, 0.7) * (1 - f * 0.45));
    }
    for (let i = 0; i < 200; i++) {                                               // 중심 구름: 눈 주변의 두꺼운 구름 덩어리
      const an = rnd(0, 6.283), r = R * Math.sqrt(rnd(0.04, 0.25));
      blob(Math.random() < 0.3 ? IMG.cloud : IMG.white, Math.cos(an) * r, Math.sin(an) * r, R * rnd(0.08, 0.16), rnd(0.25, 0.5));
    }
    for (let i = 0; i < 120; i++) {                                               // 눈벽: 눈을 감싸는 하얀 고리
      const an = rnd(0, 6.283), r = R * rnd(0.12, 0.22);
      blob(IMG.white, Math.cos(an) * r, Math.sin(an) * r, R * rnd(0.07, 0.13), rnd(0.55, 0.85));
    }
    for (let i = 0; i < 40; i++) {                                                // 바깥에 흩어진 구름
      const an = rnd(0, 6.283), r = R * rnd(1.0, 1.4);
      blob(IMG.white, Math.cos(an) * r, Math.sin(an) * r, R * rnd(0.08, 0.18), rnd(0.15, 0.35));
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out';            // 태풍의 눈을 뚫어요
    const eye = x.createRadialGradient(0, 0, 0, 0, 0, R * 0.12);
    eye.addColorStop(0, 'rgba(0,0,0,1)'); eye.addColorStop(0.6, 'rgba(0,0,0,0.85)'); eye.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = eye; x.beginPath(); x.arc(0, 0, R * 0.12, 0, 7); x.fill();
    const under = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }), u = under.getContext('2d');
    u.drawImage(c, 0, 0); u.globalCompositeOperation = 'source-atop'; u.fillStyle = '#7C8899'; u.fillRect(0, 0, c.width, c.height);   // 아랫면 그림자용
    return { top: c, under, S };
  }
  function typhoonCloud(R) {
    const SQ = 0.55, tex = cloudTexture(R);
    const rain = Array.from({ length: 46 }, (_, i) => ({ a: i * 2.4, f: 0.22 + ((i * 37) % 70) / 100, len: 0.55 + ((i * 13) % 40) / 100 }));
    const C = { z: 5, x: -999, y: 0, gy: 0, alpha: 0, t: 0, update(dt) { C.t += dt; }, draw(c) {
      if (C.alpha < 0.01) return;
      const cx = C.x, cy = C.y, gy = C.gy, rot = -C.t * 0.0011;
      // 1) 땅 그림자: 구름보다 살짝 오른쪽 아래
      c.save(); c.translate(cx + R * 0.1, gy); c.scale(1, SQ * 0.9);
      const sg = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.05);
      sg.addColorStop(0, `rgba(20,28,44,${0.3 * C.alpha})`); sg.addColorStop(1, 'rgba(20,28,44,0)');
      c.fillStyle = sg; c.beginPath(); c.arc(0, 0, R * 1.05, 0, 7); c.fill(); c.restore();
      // 2) 비 커튼: 나선 띠 아래로 떨어지는 빗줄기
      c.strokeStyle = `rgba(205,216,232,${0.4 * C.alpha})`; c.lineWidth = 1; c.beginPath();
      for (const d of rain) {
        const an = d.a + rot, x = cx + Math.cos(an) * R * d.f, y = cy + Math.sin(an) * R * d.f * SQ, len = (gy - y) * d.len;
        if (len > 4) { c.moveTo(x, y); c.lineTo(x - len * 0.22, y + len); }
      }
      c.stroke();
      // 3) 구름: 아랫면(회색)을 살짝 아래에, 윗면(흰색)을 위에. 비스듬히 눕혀 돌려요
      for (const [img, dy, a] of [[tex.under, 4, 0.55], [tex.top, 0, 0.95]]) {
        c.save(); c.globalAlpha = C.alpha * a; c.translate(cx, cy + dy); c.scale(1, SQ); c.rotate(rot);
        c.drawImage(img, -tex.S / 2, -tex.S / 2, tex.S, tex.S); c.restore();
      }
      // 4) 태풍의 눈: 뚫린 자리로 어두운 아래가 보여요
      c.save(); c.translate(cx, cy); c.scale(1, SQ);
      const eg = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.12);
      eg.addColorStop(0, `rgba(30,40,60,${0.45 * C.alpha})`); eg.addColorStop(1, 'rgba(30,40,60,0)');
      c.fillStyle = eg; c.beginPath(); c.arc(0, 0, R * 0.12, 0, 7); c.fill(); c.restore();
    } };
    return C;
  }
  function lightning(x2, y2) {               // 번개: 하늘에서 건물 꼭대기로, 화면 전체가 번쩍
    let t = 0; const pts = [[x2 + rnd(-40, 40), -10]];
    for (let i = 1; i <= 7; i++) { const k = i / 7; pts.push([pts[0][0] + (x2 - pts[0][0]) * k + (i < 7 ? rnd(-12, 12) : 0), -10 + (y2 + 10) * k]); }
    return { z: 7, update(dt) { t += dt; return t < 260; }, draw(c) {
      const a = t < 60 ? 1 : 1 - (t - 60) / 200;
      c.fillStyle = `rgba(255,255,255,${0.4 * a})`; c.fillRect(0, 0, box.w, box.h);
      c.lineJoin = 'round';
      for (const [w, col] of [[6, `rgba(150,190,255,${0.5 * a})`], [2.2, `rgba(255,255,255,${a})`]]) {
        c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      }
    } };
  }
  function spray(x, y, big = false) {        // 물보라. big은 홍수 물마루의 굵은 물보라
    let t = 0; const life = big ? rnd(500, 800) : rnd(700, 1100), s0 = rnd(8, 14), s1 = big ? rnd(30, 48) : rnd(24, 38), vx = big ? rnd(-0.03, 0.03) : rnd(0.02, 0.07), vy = big ? rnd(-0.09, -0.05) : rnd(-0.05, -0.02);
    return { z: 4, update(dt) { t += dt; return t < life; }, draw(c) {
      const k = t / life, s = s0 + (s1 - s0) * Math.sqrt(k);
      c.globalAlpha = 0.75 * Math.min(1, k * 6) * (1 - k); c.drawImage(IMG.spray, x + vx * t - s / 2, y + vy * t - s / 2, s, s); c.globalAlpha = 1;
    } };
  }
  function flying(x, y) {                    // 바람에 날아가는 잔해 (간판·지붕 조각)
    let vx = rnd(0.12, 0.28), vy = rnd(-0.14, -0.04), px = x + rnd(-8, 8), py = y + rnd(-4, 14), t = 0;
    const w = rnd(2.5, 5), h = rnd(1.2, 2.4), col = ['#9CA3AF', '#E5E7EB', '#6B7280', '#C2410C'][Math.floor(rnd(0, 4))], spin = rnd(0.01, 0.03);
    return { z: 4, update(dt) { t += dt; vy += 0.0003 * dt; px += vx * dt; py += vy * dt; return t < 1600 && px < box.w + 20; },
      draw(c) { c.save(); c.translate(px, py); c.rotate(t * spin); c.fillStyle = col; c.fillRect(-w / 2, -h / 2, w, h); c.restore(); } };
  }
  function puddle(t) {                       // 태풍 뒤: 건물 앞 물웅덩이와 퍼지는 물결
    let time = 0;
    return { z: 2, keep: true, update(dt) { time += dt; }, draw(c) {
      const s = spot(t); if (!s) return;
      const k = Math.min(1, time / 600);
      for (const [dx, dy, r] of [[-0.12, 0.24, 0.3], [0.18, 0.3, 0.2]]) {
        const x = s.x + dx * s.w, y = s.ground + dy * s.w, rr = r * s.w * k;
        c.fillStyle = `rgba(92,150,205,${0.55 * k})`; c.beginPath(); c.ellipse(x, y, rr, rr * 0.5, 0, 0, 7); c.fill();
        const q = (time / 900) % 1; c.strokeStyle = `rgba(230,244,255,${0.5 * (1 - q) * k})`; c.lineWidth = 1;
        c.beginPath(); c.ellipse(x, y, rr * q, rr * 0.5 * q, 0, 0, 7); c.stroke();
      }
    } };
  }

  // ── 홍수: 폭우 → 마을 왼쪽·오른쪽에서 파도가 빠르고 세게 밀려와 가운데서 부딪쳐요. 물이 닿은 건물부터 잠겨요.
  // 산불처럼 땅을 칸으로 나눠 칸마다 물이 닿는 시각을 다르게 줘요(거친 노이즈). 막 밀려온 물은 밝은 파랑과 흰 거품, 깊어질수록 짙은 파랑이에요.
  const floodTop = a => {                    // 물이 반드시 차오르는 높이: 크게 내린 건물이 모두 잠기는 높이까지
    const s = hits.map(h => spot(h)).filter(Boolean);
    return s.length ? Math.min(...s.map(p => p.ground)) - 8 : (a.g0 + a.g1) / 2;   // 잠길 표적이 없어도 마을 절반까지는 차올라요
  };
  const wet = new Set();                     // 물이 닿은 건물
  let pool = null;                           // 물이 번질 칸들
  const pondCanvas = document.createElement('canvas'), pctx = pondCanvas.getContext('2d');   // 물 덩어리를 한 번에 겹쳐 그리는 판
  function noiseOn(d) {                      // 마름모 위 7×7 거친 노이즈(0~1)
    const n = Array.from({ length: 49 }, () => Math.random());
    return (x, y) => {
      const u = (x - (d.cx - d.hw)) / (d.hw * 2) * 6, v = (y - (d.cy - d.hh)) / (d.hh * 2) * 6;
      const i = Math.max(0, Math.min(5, Math.floor(u))), j = Math.max(0, Math.min(5, Math.floor(v))), fu = u - i, fv = v - j, g = (p, q) => n[q * 7 + p];
      return (g(i, j) * (1 - fu) + g(i + 1, j) * fu) * (1 - fv) + (g(i, j + 1) * (1 - fu) + g(i + 1, j + 1) * fu) * fv;
    };
  }
  // 물 모양: 건물마다 둘레에 물이 고이는 정도를 겹쳐(메타볼) 이어 붙이고, 거친 노이즈로 가장자리를 들쭉날쭉하게 해요.
  // 마름모 판 전체를 칠하면 네모난 판처럼 보여서, 건물 사이 낮은 땅을 따라 고인 웅덩이 모양이 되게 했어요.
  function makePool(a) {
    const d = diamond(a), noise = noiseOn(d), top = floodTop(a), bottom = d.cy + d.hh, span = Math.max(30, bottom - top), cells = [], step = 8;
    const lots = targets.map(t => spot(t)).filter(Boolean).map(q => ({ x: q.x, y: q.ground + 4, r: q.w * 1.3 }));
    if (!lots.length) lots.push({ x: d.cx, y: d.cy, r: d.hw * 0.8 });
    const fine = Array.from({ length: 6 }, () => [rnd(0.05, 0.11), rnd(0.08, 0.16), rnd(0, 6)]);             // 잔물결 같은 작은 굴곡
    const wetness = (x, y) => lots.reduce((m, q) => m + Math.exp(-((isoDist(q, x, y) / q.r) ** 2)), 0)
      + (noise(x, y) - 0.5) * 0.75 + fine.reduce((m, [fx, fy, ph]) => m + Math.sin(x * fx + y * fy + ph) * 0.03, 0);
    const X0 = Math.min(...lots.map(q => q.x - q.r * 1.2)), X1 = Math.max(...lots.map(q => q.x + q.r * 1.2));
    const Y0 = Math.min(...lots.map(q => q.y - q.r * 0.6)), Y1 = Math.max(...lots.map(q => q.y + q.r * 0.6));
    for (let y = Y0; y <= Y1; y += step * 0.55) for (let x = X0; x <= X1; x += step) {
      const px = x + rnd(-3, 3), py = y + rnd(-1.5, 1.5);
      const wv = wetness(px, py);
      if (wv < 0.45) continue;
      const fromSide = Math.max(0, Math.min((px - (d.cx - d.hw)) / d.hw, (d.cx + d.hw - px) / d.hw * 1.15 + 0.08));   // 양옆에서 벽처럼 쓸고 와요. 오른쪽 파도는 조금 늦게
      const deep = Math.max(0, (bottom - py) / span);                               // 목표 높이 위(뒤쪽)는 늦게·일부만 잠겨요
      let t = (fromSide * 0.75 + Math.max(0, deep - 1) * 0.6) * (0.6 + noise(px, py) * 0.6 + rnd(-0.06, 0.06)) * TIMING.rise;
      if (deep <= 1) t = Math.min(t, TIMING.rise);
      else if (t > TIMING.rise * 1.05) continue;
      cells.push({ x: px, y: py, t, r: rnd(7, 10), ph: rnd(0, 6), glint: Math.random() < 0.16, left: px < d.cx, edge: wv < 0.62,
        junk: Math.random() < 0.05 ? { w: rnd(3, 6), h: rnd(1.6, 3), col: ['#8B6B4A', '#9CA3AF', '#E5E7EB', '#6B4F35'][Math.floor(rnd(0, 4))] } : null });
    }
    const near = {};                         // 건물마다 지면에 가장 가까운 칸: 이 칸이 잠기면 건물도 잠겨요
    for (const tg of targets) {
      const s = spot(tg); if (!s) continue;
      let best = null, bd = 1e9;
      for (const e of cells) { const dd = Math.hypot(e.x - s.x, (e.y - s.ground) * 2); if (dd < bd) { bd = dd; best = e; } }
      near[tg.id] = bd < 30 ? best : null;
    }
    return { cells, near, clock: 0 };
  }
  const poolWet = id => pool && pool.near[id] && pool.clock >= pool.near[id].t;
  function water() {                         // 물: 칸마다 물 덩어리가 자라 이어지고, 막 밀려온 가장자리엔 흰 거품
    return { ...groundPaint(1, (c, a) => {
      if (!pool) { if (W.water <= 0) return; pool = makePool(a); }
      const T = pool.clock;
      if (pondCanvas.width !== ground.width || pondCanvas.height !== ground.height) { pondCanvas.width = ground.width; pondCanvas.height = ground.height; }
      pctx.setTransform(ground.width / box.w, 0, 0, ground.height / box.h, 0, 0);
      // 물은 세 겹으로 얹어요: 젖은 땅(가장 넓고 옅게) → 얕은 물가(밝고 반투명) → 물(흙탕물 섞인 푸른 회색, 깊을수록 짙게)
      const layer = (scale, alpha, color) => {
        pctx.clearRect(0, 0, box.w, box.h);
        for (const e of pool.cells) {
          const age = T - e.t; if (age < 0) continue;
          const g = Math.min(1, age / 220);
          pctx.fillStyle = color(e, Math.min(1, age / 1400));
          pctx.beginPath(); pctx.ellipse(e.x, e.y, e.r * g * scale, e.r * 0.55 * g * scale, 0, 0, 7); pctx.fill();
        }
        c.globalAlpha = alpha; c.drawImage(pondCanvas, 0, 0, box.w, box.h); c.globalAlpha = 1;
      };
      layer(1.9, 0.22, () => 'rgb(64,70,58)');
      layer(1.4, 0.38, () => 'rgb(150,182,190)');
      layer(1, 0.84, (e, k) => e.edge ? `rgb(${Math.round(118 - 30 * k)},${Math.round(156 - 36 * k)},${Math.round(166 - 30 * k)})`
        : `rgb(${Math.round(104 - 52 * k)},${Math.round(150 - 58 * k)},${Math.round(176 - 62 * k)})`);
      for (const e of pool.cells) {                                                 // 물마루: 막 밀려온 칸은 하얗게 부서지는 거품
        const age = T - e.t; if (age < 0 || age > 420) continue;
        const g = Math.min(1, age / 220), k = 1 - age / 420, push = (e.left ? 1 : -1) * (1 - g) * 4;
        c.fillStyle = `rgba(245,250,255,${0.55 * k})`; c.beginPath(); c.ellipse(e.x + push, e.y, e.r * g * 1.1, e.r * 0.6 * g, 0, 0, 7); c.fill();
        c.strokeStyle = `rgba(255,255,255,${0.9 * k})`; c.lineWidth = 1.8; c.beginPath(); c.ellipse(e.x + push, e.y, e.r * g, e.r * 0.55 * g, 0, 0, 7); c.stroke();
      }
      c.strokeStyle = 'rgba(235,245,255,.5)'; c.lineWidth = 1; c.beginPath();       // 수면 반짝임
      for (const e of pool.cells) if (e.glint && T - e.t > 600) { const o = Math.sin(T / 420 + e.ph) * 3; c.moveTo(e.x - 3 + o, e.y); c.lineTo(e.x + 3 + o, e.y); }
      c.stroke();
      for (const e of pool.cells) if (e.junk && T - e.t > 500) {                    // 떠내려가는 잔해
        const j = e.junk; c.fillStyle = j.col;
        c.fillRect(e.x + Math.sin(T / 900 + e.ph) * 4 - j.w / 2, e.y + Math.sin(T / 600 + e.ph) - j.h / 2, j.w, j.h);
      }
    }), update(dt) {
      if (!pool) return;
      if (W.water >= 0.9 && pool.clock < TIMING.rise) pool.clock = TIMING.rise;      // 건너뛰면 다 찬 상태로
      pool.clock += dt;
    } };
  }
  async function floodAttack() {
    add(vignette('40,110,190', TIMING.alert + 200));
    add(tween('dark', 0.55, TIMING.alert)); add(tween('rain', 1, TIMING.alert));
    await wait(TIMING.alert);
    if (muted) return;
    W.water = 0.01;                                                                // water가 칸을 만들고 시계를 돌려요
    await new Promise(resolve => {
      add({ update() {
        if (muted) { resolve(); return false; }
        if (!pool) return;
        const T = pool.clock;
        for (const tg of targets) {
          if (wet.has(tg.id) || !poolWet(tg.id)) continue;
          wet.add(tg.id); add(submerged(tg, hits.includes(tg)));
          const s = spot(tg);
          if (s && hits.includes(tg)) { for (let i = 0; i < 8; i++) add(spray(s.x + rnd(-14, 14), s.ground + rnd(-10, 4))); landHit(tg, s); }
        }
        for (let i = 0; i < 6; i++) {                                               // 밀려오는 물마루마다 굵은 물보라
          const e = pool.cells[Math.floor(rnd(0, pool.cells.length))];
          if (e && T - e.t >= 0 && T - e.t < 260) add(spray(e.x, e.y - 2, true));
        }
        if (!pool.hit && T > 60) { pool.hit = 1; sfx('surge'); shake(260, 4); }                     // 양쪽에서 처음 덮칠 때
        if (!pool.met && T > TIMING.rise * 0.6) { pool.met = 1; shake(420, 6); }      // 가운데서 부딪칠 때
        if (T >= TIMING.rise) { W.water = 0.99; resolve(); return false; }
      }, draw() {} });
    });
  }
  function submerged(t, junk) {              // 잠긴 건물: 밑동을 덮는 물과 퍼지는 물결 (+ 떠다니는 잔해)
    let time = 0, bits = null;
    return { z: 2, keep: true, update(dt) { time += dt; }, draw(c) {
      const s = spot(t); if (!s) return;
      const k = Math.min(1, time / 500), rx = s.w * 0.42;
      c.fillStyle = `rgba(50,120,190,${0.55 * k})`; c.beginPath(); c.ellipse(s.x, s.ground + 2, rx * k, rx * 0.5 * k, 0, 0, 7); c.fill();
      c.strokeStyle = `rgba(235,246,255,${0.7 * k})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(s.x, s.ground + 2, rx * k, rx * 0.5 * k, 0, 0, Math.PI); c.stroke();
      const q = (time / 1100) % 1; c.strokeStyle = `rgba(235,246,255,${0.6 * (1 - q) * k})`; c.beginPath(); c.ellipse(s.x, s.ground + 2, rx * (1 + q * 0.6), rx * 0.5 * (1 + q * 0.6), 0, 0, 7); c.stroke();
      if (junk) {
        bits ??= Array.from({ length: 5 }, () => ({ dx: rnd(-1, 1), dy: rnd(0.05, 0.22), w: rnd(3, 6), h: rnd(1.6, 3), col: ['#8B6B4A', '#9CA3AF', '#E5E7EB', '#C2410C'][Math.floor(rnd(0, 4))], ph: rnd(0, 6), v: rnd(0.004, 0.009) }));
        for (const j of bits) { c.fillStyle = j.col; c.fillRect(s.x + j.dx * rx + Math.sin(time * j.v * 0.3 + j.ph) * 3 - j.w / 2, s.ground + j.dy * s.w + Math.sin(time * j.v + j.ph) * 1.2, j.w, j.h); }
      }
    } };
  }

  // ── 산불·폭염: 하늘·마을이 달아오름 → 가장 크게 맞은 건물에서 불이 붙어, 맞은 건물들의 부지로 들쭉날쭉 번져요.
  // 땅을 작은 칸으로 나눠 칸마다 불붙는 시각을 다르게 줘요(거친 노이즈). 불꽃 혀가 일렁이다 붉게 사그라들고 검은 재로 남아요.
  // 건물이 구석에 흩어진 마을에서 마을 전체를 태우면 빈 길·분수가 타 보여서, 맞은 건물 둘레만 태워요.
  const burnSpots = () => aimsOf().map(h => spot(h)).filter(Boolean);
  const fireOrigin = a => { const s = burnSpots()[0]; return s ? { x: s.x, y: s.ground + 4 } : { x: (a.x0 + a.x1) / 2, y: (a.g0 + a.g1) / 2 + 10 }; };
  const fireR = a => {                       // 맞은 건물 부지 끝까지 닿는 거리 + 여유
    const o = fireOrigin(a), s = burnSpots();
    return s.length ? Math.max(...s.map(p => isoDist(o, p.x, p.ground) + p.w * 0.9)) + 20 : (a.x1 - a.x0) * 0.6;
  };
  let field = null;                          // 불이 번질 칸들
  const blazing = new Set();                 // 불이 붙은 건물
  function makeField(a) {
    const o = fireOrigin(a), R = fireR(a), d = diamond(a), cells = [], step = 7;
    const lots = burnSpots().map(q => ({ x: q.x, y: q.ground, r: q.w * 0.9 }));
    const n = Array.from({ length: 49 }, () => Math.random());                     // 7×7 거친 노이즈
    const noise = (x, y) => {
      const u = (x - (d.cx - d.hw)) / (d.hw * 2) * 6, v = (y - (d.cy - d.hh)) / (d.hh * 2) * 6;
      const i = Math.max(0, Math.min(5, Math.floor(u))), j = Math.max(0, Math.min(5, Math.floor(v))), fu = u - i, fv = v - j, g = (p, q) => n[q * 7 + p];
      return (g(i, j) * (1 - fu) + g(i + 1, j) * fu) * (1 - fv) + (g(i, j + 1) * (1 - fu) + g(i + 1, j + 1) * fu) * fv;
    };
    for (let y = d.cy - d.hh; y <= d.cy + d.hh; y += step * 0.6) for (let x = d.cx - d.hw; x <= d.cx + d.hw; x += step) {
      const px = x + rnd(-2.5, 2.5), py = y + rnd(-1.5, 1.5);
      if (Math.abs(px - d.cx) / d.hw + Math.abs(py - d.cy) / d.hh > 0.97) continue;
      if (lots.length && !lots.some(q => isoDist(q, px, py) < q.r)) continue;          // 맞은 건물 부지 밖은 안 태워요
      const tIgn = isoDist(o, px, py) / R * (0.7 + noise(px, py) * 0.75 + rnd(-0.08, 0.08)) * TIMING.burn;
      if (tIgn > TIMING.burn * 1.05) continue;                                     // 끝까지 안 타는 칸: 가장자리가 들쭉날쭉해요
      cells.push({ x: px, y: py, t: tIgn, dur: rnd(650, 1050), ph: rnd(0, 6), h: rnd(9, 18), w: rnd(5, 8), st: 0, ember: Math.random() < 0.3 });
    }
    const map = Object.assign(document.createElement('canvas'), { width: ground.width, height: ground.height });
    const m = map.getContext('2d'); m.setTransform(ground.width / box.w, 0, 0, ground.height / box.h, 0, 0);
    return { cells, map, m, clock: 0 };
  }
  function stampBurnt(f, e) {                // 탄 땅: 검은 재 얼룩을 지도에 한 번 찍어 두어요
    const r = rnd(4.5, 7.5), v = rnd(0, 1), g = f.m.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 1.3);   // 진한 재·회색 재가 섞여 얼룩덜룩해요
    const col = v < 0.55 ? [24, 17, 13] : v < 0.85 ? [52, 42, 36] : [88, 80, 74];
    g.addColorStop(0, `rgba(${col},${rnd(0.45, 0.62)})`); g.addColorStop(0.6, `rgba(${col},.3)`); g.addColorStop(1, `rgba(${col},0)`);
    f.m.fillStyle = g; f.m.beginPath(); f.m.ellipse(e.x, e.y, r * 1.3, r * 0.7, 0, 0, 7); f.m.fill();
  }
  function flameTongue(c, x, y, h, w, ph, t) { // 불꽃 혀: 아래 노랑 → 주황 → 빨강 → 검붉게 사라짐
    if (h < 1) return;
    const tipX = x + Math.sin(t / 85 + ph) * w * 0.45, tipY = y - h * (0.8 + 0.2 * Math.sin(t / 60 + ph * 2));
    c.beginPath(); c.moveTo(x - w / 2, y);
    c.bezierCurveTo(x - w * 0.65, y - h * 0.45, tipX - w * 0.3, tipY + h * 0.35, tipX, tipY);
    c.bezierCurveTo(tipX + w * 0.3, tipY + h * 0.35, x + w * 0.65, y - h * 0.45, x + w / 2, y); c.closePath();
    const g = c.createLinearGradient(0, y, 0, tipY);
    g.addColorStop(0, 'rgba(255,236,160,.95)'); g.addColorStop(0.3, 'rgba(255,168,40,.92)');
    g.addColorStop(0.65, 'rgba(226,64,18,.8)'); g.addColorStop(1, 'rgba(70,16,8,0)');
    c.fillStyle = g; c.fill();
  }
  function scorch() {                        // 땅: 타는 칸은 불꽃과 붉은 빛, 다 탄 칸은 검은 재
    return { ...groundPaint(1, (c, a) => {
      if (!field) { if (W.burn <= 0) return; field = makeField(a); }
      const f = field, T = f.clock;
      c.drawImage(f.map, 0, 0, box.w, box.h);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const e of f.cells) {
        const age = T - e.t;
        if (age < 0) continue;
        if (age < e.dur) {
          const g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, 13);
          g.addColorStop(0, 'rgba(255,120,30,.55)'); g.addColorStop(1, 'rgba(255,60,10,0)');
          c.fillStyle = g; c.fillRect(e.x - 13, e.y - 13, 26, 26);
        } else if (age < e.dur + 1600) {                                           // 사그라드는 불씨
          c.fillStyle = `rgba(200,50,15,${0.4 * (1 - (age - e.dur) / 1600)})`; c.beginPath(); c.ellipse(e.x, e.y, 5, 2.6, 0, 0, 7); c.fill();
        }
        if (e.ember && age > e.dur) {                                               // 꺼지지 않은 불씨가 재 속에서 반짝여요
          const k = 0.35 + 0.35 * Math.sin(T / 140 + e.ph * 3);
          c.fillStyle = `rgba(255,${110 + Math.round(50 * k)},30,${k})`; c.beginPath(); c.arc(e.x + Math.sin(e.ph) * 2, e.y, 1.3, 0, 7); c.fill();
        }
      }
      c.restore();
      for (const e of f.cells) {
        const age = T - e.t;
        if (age >= 0 && age < e.dur) flameTongue(c, e.x, e.y, e.h * Math.min(1, age / 180) * Math.min(1, (e.dur - age) / (e.dur * 0.3)), e.w, e.ph, T);
      }
    }), update(dt) {
      if (!field) return;
      if (W.burn >= 1 && field.clock < TIMING.burn) field.clock = TIMING.burn;     // 건너뛰면 끝 무렵으로
      field.clock += dt;
      for (const e of field.cells) {
        const age = field.clock - e.t;
        if (!e.st && age >= e.dur) { e.st = 1; stampBurnt(field, e); }
        if (!muted && age > 0 && age < e.dur && Math.random() < dt / 2600) add(smoke(e.x, e.y - e.h, true));
      }
    } };
  }
  async function fireAttack() {
    const a = town();
    add(vignette('234,88,12', TIMING.alert + 300));
    add(tween('heat', 1, TIMING.alert + 300)); add(tween('dark', 0.25, TIMING.alert + 300));
    await wait(TIMING.alert + 300);
    if (muted) return;
    W.burn = 0.001;                                                                // scorch가 칸을 만들고 시계를 돌려요
    const o = fireOrigin(a), R = fireR(a);
    await new Promise(resolve => {
      add({ update() {
        if (muted) { resolve(); return false; }
        const T = field ? field.clock : 0;
        W.burn = Math.max(0.001, Math.min(0.999, T / TIMING.burn));
        for (const h of hits) {
          const s = spot(h);
          if (s && !blazing.has(h.id) && T >= isoDist(o, s.x, s.ground) / R * TIMING.burn * 0.9) { ignite(h); landHit(h, s); }
        }
        if (T >= TIMING.burn) { resolve(); return false; }
      }, draw() {} });
    });
  }
  function ignite(h) { if (blazing.has(h.id)) return; blazing.add(h.id); add(blaze(h)); shake(200, 2); }
  function blaze(t) {                        // 타는 건물: 몸체를 따라 불꽃 혀가 일렁이고 짙은 검은 연기 기둥이 올라가요
    const tongues = Array.from({ length: 8 }, () => ({ dx: rnd(-0.3, 0.3), dy: rnd(0, 1), h: rnd(14, 28), w: rnd(7, 12), ph: rnd(0, 6) }));
    let time = 0, e = 0;
    return { z: 3, keep: true, update(dt) {
      time += dt; e += dt;
      const s = spot(t); if (!s) return;
      if (e > 130) { e = 0; add(smoke(s.x + rnd(-8, 8), s.ground - s.body * rnd(0.6, 0.95), true)); }
    }, draw(c) {
      const s = spot(t); if (!s) return;
      const grow = Math.min(1, time / 500), cy = s.ground - s.body * 0.4;
      c.save(); c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(s.x, cy, 0, s.x, cy, s.w * 0.65);
      g.addColorStop(0, `rgba(255,110,30,${0.5 * grow})`); g.addColorStop(1, 'rgba(255,60,10,0)');
      c.fillStyle = g; c.fillRect(s.x - s.w * 0.65, cy - s.w * 0.65, s.w * 1.3, s.w * 1.3); c.restore();
      for (const q of tongues) flameTongue(c, s.x + q.dx * s.w, s.ground - q.dy * s.body * 0.85, q.h * grow, q.w, q.ph, time);
    } };
  }

  // 표적: 크게 내린 건물. 없으면 가장 많이 내린 건물 하나에 약하게
  const aimsOf = () => hits.length ? hits : targets.slice().sort((a, b) => b.loss - a.loss).slice(0, 1);

  // ── 산업 사이클 → 번개: 하늘이 어두워지고 먹구름이 몰려와 번쩍이다가, 가지 친 번개가 표적 건물 지붕에 차례로 내리꽂혀요
  async function lightningAttack() {
    const aims = aimsOf();
    add(vignette('70,90,160', TIMING.alert + 300));
    add(tween('dark', 0.85, TIMING.alert + 300));
    const sky = add(stormSky());
    sfx('rumbleFar');                                                              // 먹구름 속에서 천둥이 낮게 굴러와요
    await wait(TIMING.alert * 0.5);
    for (let i = 0; i < 2 && !muted; i++) { sky.glow(rnd(0.2, 0.8), 0.6); await wait(rnd(180, 300)); }
    await wait(TIMING.alert * 0.4);
    for (const t of aims) {
      if (muted) return;
      const s = spot(t); if (!s) continue;
      const tx = s.x + rnd(-s.w * 0.08, s.w * 0.08), ty = s.ground - s.body - 2;
      sfx('charge'); sky.glow(tx / box.w, 0.4);                                     // 내리치기 직전 공기가 지지직 타요
      await wait(280);
      if (muted) return;
      sky.glow(tx / box.w, 1);
      add(strike(tx + rnd(-60, 60), sky.base(), tx, ty, hits.length ? 1 : 0.6));
      sfx('thunder', hits.length ? 1 : 0.6);
      setTimeout(() => {
        if (muted) return;
        shake(hits.length ? 300 : 180, hits.length ? 5 : 2);
        for (let k = 0; k < 16; k++) add(impactSpark(tx, ty));
        landHit(t, spot(t), { x: tx, y: ty });
        for (let k = 0; k < 3; k++) add(smoke(tx + rnd(-5, 5), ty));
      }, 40);
      await wait(380);
    }
    for (let i = 0; i < 2 && !muted; i++) { await wait(rnd(150, 260)); sky.glow(rnd(0.1, 0.9), 0.5); sfx('distant'); }  // 멀리서 치는 번개
    await wait(TIMING.settle + 200);
  }
  // 번개 모양: 진짜 번개처럼 짧은 마디가 크게 꺾이며 내려와요.
  //  ① 마디마다 목표 쪽 방향에서 ±45°쯤 크게 틀고(지그재그), ② 천천히 한쪽으로 쏠리는 흐름이 있어 전체가 휘어지며,
  //  ③ 목표에 가까워질수록 꺾임이 줄어 지붕에 정확히 꽂히고, ④ 마디 가운데를 살짝 더 흔들어 잔떨림을 줘요
  function boltPoints(x1, y1, x2, y2, scale = 1) {
    const total = Math.hypot(x2 - x1, y2 - y1) || 1, pts = [[x1, y1]];
    let x = x1, y = y1, drift = rnd(-0.5, 0.5), guard = 0;
    while (guard++ < 160) {
      const dx = x2 - x, dy = y2 - y, rem = Math.hypot(dx, dy);
      if (rem < 12 * scale) break;
      drift = Math.max(-0.6, Math.min(0.6, drift + rnd(-0.35, 0.35)));
      const calm = Math.min(1, rem / (total * 0.3));                       // 끝 30%에서는 점점 곧게
      const an = Math.atan2(dy, dx) + (drift + rnd(-0.85, 0.85)) * calm;
      const seg = Math.min(rem, Math.max(7, Math.min(26, total * rnd(0.035, 0.08))) * scale);
      x += Math.cos(an) * seg; y += Math.sin(an) * seg; pts.push([x, y]);
    }
    pts.push([x2, y2]);
    const fine = [pts[0]];                                                   // 잔떨림
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay) || 1, o = rnd(-0.18, 0.18) * len;
      fine.push([(ax + bx) / 2 - (by - ay) / len * o, (ay + by) / 2 + (bx - ax) / len * o], pts[i]);
    }
    return fine;
  }
  function makeBolt(x1, y1, x2, y2) {        // 줄기 1개 + 위쪽에서 갈라지는 가지 2~4개(가지에서 잔가지가 또 갈라지기도 해요)
    const main = boltPoints(x1, y1, x2, y2), branches = [];
    const fork = (pts, from, to, n, depth) => {
      for (let b = 0; b < n; b++) {
        const i = Math.floor(pts.length * rnd(from, to)), [px, py] = pts[i], [qx, qy] = pts[Math.min(pts.length - 1, i + 2)];
        const an = Math.atan2(qy - py, qx - px) + (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 1.0);
        const len = Math.hypot(x2 - px, y2 - py) * rnd(0.22, 0.42) * (depth ? 0.6 : 1);
        if (len < 10) continue;
        const br = boltPoints(px, py, px + Math.cos(an) * len, py + Math.sin(an) * len, 0.7);
        branches.push(br);
        if (!depth && Math.random() < 0.6) fork(br, 0.3, 0.7, 1, 1);
      }
    };
    fork(main, 0.12, 0.6, 2 + Math.floor(rnd(0, 3)), 0);
    return { main, branches };
  }
  function strokePath(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
  function strike(x1, y1, x2, y2, power) {   // 번개 한 번: 2~3번 깜빡이고 남은 빛이 사라져요
    const bolt = makeBolt(x1, y1, x2, y2), flashes = [[0, 70], [110, 170], [230, 330]].slice(0, power >= 1 ? 3 : 2);
    let t = 0;
    return { z: 7, update(dt) { t += dt; return t < 520; }, draw(c) {
      const on = flashes.some(([a, b]) => t >= a && t < b), after = Math.max(0, 1 - (t - 330) / 190);
      const a = on ? 1 : t > 330 ? after * 0.35 : 0.15;
      if (on && t < 70) { c.fillStyle = `rgba(235,240,255,${0.45 * power * (1 - t / 70)})`; c.fillRect(0, 0, box.w, box.h); }   // 화면 번쩍
      if (a <= 0.01) return;
      c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
      c.shadowColor = 'rgba(150,185,255,.95)'; c.shadowBlur = 26;
      // 굵은 번개: 넓은 푸른 빛 → 연한 하늘색 몸통 → 하얀 심. 가지는 줄기의 절반 굵기예요
      for (const [w, col] of [[22, `rgba(120,160,255,${0.24 * a})`], [9, `rgba(200,220,255,${0.85 * a})`], [4, `rgba(255,255,255,${a})`]]) {
        c.strokeStyle = col;
        c.lineWidth = w; strokePath(c, bolt.main);
        c.lineWidth = w * 0.5; bolt.branches.forEach(b => strokePath(c, b));
      }
      c.restore();
      if (on) {                               // 맞은 자리의 하얀 섬광
        const g = c.createRadialGradient(x2, y2, 0, x2, y2, 30);
        g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); g.addColorStop(1, 'rgba(160,190,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x2, y2, 30, 0, 7); c.fill();
      }
    } };
  }
  function impactSpark(x, y) {               // 지붕에서 튀는 불꽃: 하얗게 시작해 주황으로 식으며 떨어져요
    const an = rnd(-Math.PI, 0), v = rnd(0.06, 0.2); let px = x, py = y, vx = Math.cos(an) * v, vy = Math.sin(an) * v, t = 0;
    const life = rnd(350, 650);
    return { z: 6, update(dt) { t += dt; vy += 0.0007 * dt; px += vx * dt; py += vy * dt; return t < life; }, draw(c) {
      const k = t / life;
      c.strokeStyle = k < 0.3 ? '#FFFFFF' : k < 0.6 ? '#FFE08A' : '#FF9A3D'; c.globalAlpha = 1 - k; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px - vx * 30, py - vy * 30); c.stroke(); c.globalAlpha = 1;
    } };
  }
  function stormSky() {                      // 먹구름: 화면 위쪽에 짙은 구름 띠. glow로 구름 속을 번쩍 밝혀요
    const puffs = Array.from({ length: 34 }, () => ({ x: rnd(-0.1, 1.1), y: rnd(0, 1), s: rnd(50, 95), v: rnd(0.004, 0.01), ph: rnd(0, 6) }));
    const glows = [];
    let t = 0;
    const S = { z: 6, keep: true, screen: true, update(dt) {
      t += dt;
      for (let i = glows.length - 1; i >= 0; i--) if ((glows[i].t += dt) > 260) glows.splice(i, 1);
    }, base: () => box.h * 0.14, glow(fx, power) { glows.push({ x: fx, p: power, t: 0 }); }, draw(c) {
      const k = Math.min(1, t / 700) * (W.dark > 0.2 ? 1 : W.dark / 0.2), h = box.h * 0.18;
      if (k <= 0.01) return;
      const g = c.createLinearGradient(0, 0, 0, h * 1.3);
      g.addColorStop(0, `rgba(22,26,40,${0.85 * k})`); g.addColorStop(1, 'rgba(22,26,40,0)');
      c.fillStyle = g; c.fillRect(0, 0, box.w, h * 1.3);
      for (const p of puffs) {
        c.globalAlpha = 0.8 * k;
        c.drawImage(IMG.smoke, (p.x * box.w + t * p.v) % (box.w * 1.2) - box.w * 0.1 - p.s / 2, p.y * h - p.s * 0.35 + Math.sin(t / 900 + p.ph) * 3, p.s, p.s * 0.6);
      }
      c.globalAlpha = 1;
      for (const gl of glows) {               // 구름 속 번쩍임
        const a = gl.p * (1 - gl.t / 260) * k, gx = gl.x * box.w;
        const r = c.createRadialGradient(gx, h * 0.5, 0, gx, h * 0.5, box.w * 0.45);
        r.addColorStop(0, `rgba(210,220,255,${0.55 * a})`); r.addColorStop(1, 'rgba(160,180,255,0)');
        c.fillStyle = r; c.fillRect(0, 0, box.w, h * 1.4);
      }
    } };
    return S;
  }
  function sparks(t) {                       // 번개 뒤: 맞은 건물에서 전기 스파크가 튀고 옅은 연기가 올라와요
    let e = 0; const zaps = [];
    return { z: 4, keep: true, update(dt) {
      const s = spot(t); if (!s) return;
      e += dt; if (e > 380) { e = 0; zaps.push({ x: s.x + rnd(-s.w * 0.25, s.w * 0.25), y: s.ground - s.body * rnd(0.3, 0.9), t: 0, seed: rnd(0, 9) }); }
      if (Math.random() < dt / 900) add(smoke(s.x + rnd(-4, 4), s.ground - s.body));
      for (let i = zaps.length - 1; i >= 0; i--) if ((zaps[i].t += dt) > 160) zaps.splice(i, 1);
    }, draw(c) {
      c.lineWidth = 1.4;
      for (const z of zaps) {
        c.strokeStyle = `rgba(150,220,255,${1 - z.t / 160})`; c.beginPath(); c.moveTo(z.x, z.y);
        for (let k = 1; k <= 4; k++) c.lineTo(z.x + Math.sin(z.seed + k * 2.1) * 5, z.y + k * 3);
        c.stroke();
      }
    } };
  }

  // ── 환율·외환 → 현금 유출: 원/달러 숫자가 치솟고, 맞은 건물 앞 땅에 소용돌이 구멍이 열려 건물에서 지폐·동전이 쏟아져 빨려 들어가요
  const drained = new Set();
  async function cashAttack() {
    const aims = aimsOf();
    add(vignette('70,160,90', TIMING.alert));
    add(ticker());
    await wait(TIMING.alert);
    for (const h of aims) {
      if (muted) return;
      const s = spot(h); if (!s) continue;
      drained.add(h.id);
      add(drainHole(h));
      add(lossTag(h));
      shake(260, 4); landHit(h, s, { x: s.x, y: s.ground - s.body * 0.3 });
      add(spill(h, TIMING.drain, 26));
      await wait(520);
    }
    await wait(TIMING.drain + TIMING.settle - 520);
  }
  const holeOf = s => ({ x: s.x, y: s.ground + s.w * 0.24, r: Math.max(14, s.w * 0.52) });
  function drainHole(h, opened = 0) {        // 땅에 열리는 소용돌이 구멍: 열렸다가 조금 줄어든 채 남아요(keep)
    let t = opened;
    return { z: 2, keep: true, update(dt) { t += dt; }, draw(c) {
      const s = spot(h); if (!s) return;
      const o = holeOf(s), k = Math.min(1, t / 300) * (t > TIMING.drain + 300 ? Math.max(0.55, 1 - (t - TIMING.drain - 300) / 800 * 0.45) : 1), r = o.r * k;
      if (r < 1) return;
      c.save(); c.translate(o.x, o.y); c.scale(1, 0.45);                               // 땅에 누운 원(아이소메트릭)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, 'rgba(8,14,10,.95)'); g.addColorStop(0.55, 'rgba(22,48,30,.8)'); g.addColorStop(1, 'rgba(40,90,55,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(160,230,170,.45)'; c.lineWidth = 1.2;                         // 빨려 들어가는 나선
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        for (let j = 0; j <= 20; j++) { const f = j / 20, an = t * 0.008 + i * 2.09 + f * 4, rr = r * (1 - f * 0.85); if (j) c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); else c.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        c.stroke();
      }
      c.restore();
    } };
  }
  function spill(h, ms, rate) {              // 건물에서 돈이 쏟아져 나와요: rate ms마다 지폐(가끔 동전) 하나
    let t = 0, acc = 0;
    return { update(dt) {
      if (muted) return false;
      t += dt; acc += dt;
      const s = spot(h); if (!s) return t < ms;
      while (acc > rate) { acc -= rate; add(cashBit(h, s, Math.random() < 0.25)); }
      return t < ms;
    }, draw() {} };
  }
  function cashBit(h, s, isCoin) {           // 창문으로 튀어나왔다가 구멍으로 빙글빙글 빨려 들어가는 지폐·동전
    const sx = rnd(-0.3, 0.3), sy = rnd(0.25, 0.9), out = rnd(0.25, 0.5) * (sx < 0 ? -1 : 1), up = rnd(8, 22);
    const spin = Math.random() < 0.5 ? 1 : -1, turns = rnd(1.1, 1.8), life = rnd(1000, 1400), ph = rnd(0, 6);
    let t = 0;
    const pos = sp => {                      // 0~0.25: 창문에서 튀어나와요 → 그 뒤: 구멍 둘레를 돌며 반지름이 줄어 빨려 들어가요
      const o = holeOf(sp), u = Math.min(1, t / life);
      const x0 = sp.x + sx * sp.w, y0 = sp.ground - sp.body * sy, x1 = x0 + out * sp.w, y1 = y0 - up;
      if (u < 0.25) { const e = 1 - (1 - u / 0.25) ** 2; return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, 1]; }
      const v = (u - 0.25) / 0.75, a0 = Math.atan2((y1 - o.y) * 2, x1 - o.x), r0 = Math.hypot(x1 - o.x, (y1 - o.y) * 2);
      const r = r0 * (1 - v) ** 1.6, an = a0 + spin * turns * Math.PI * 2 * v ** 1.3;
      return [o.x + Math.cos(an) * r, o.y + Math.sin(an) * r / 2, Math.max(0.25, 1 - v * 0.75)];
    };
    return { z: 4, update(dt) { t += dt; return t < life; }, draw(c) {
      const [x, y, size] = pos(spot(h) || s);
      if (isCoin) {
        const w = Math.abs(Math.cos(t / 60)) * 3.4 * size + 0.6;
        c.fillStyle = '#E8B84A'; c.strokeStyle = '#A9781E'; c.lineWidth = 0.8;
        c.beginPath(); c.ellipse(x, y, w, 3.4 * size, 0, 0, 7); c.fill(); c.stroke();
      } else drawNote(c, x, y, Math.sin(t / 140 + ph) * 0.9 + t * 0.004 * spin, Math.cos(t / 90 + ph), 1.1 * size);
    } };
  }
  function lossTag(h) {                      // 건물 위로 빨간 손실률이 떠올라요
    let t = 0; const txt = `−${Math.round(h.loss)}%`;
    return { z: 7, update(dt) { t += dt; return t < 1300; }, draw(c) {
      const s = spot(h); if (!s) return;
      const k = t / 1300, y = s.ground - s.body * 0.6 - 22 * Math.sqrt(k), sc = t < 160 ? 0.6 + t / 160 * 0.6 : Math.max(1, 1.2 - (t - 160) / 300 * 0.2);
      c.save(); c.globalAlpha = Math.min(1, (1 - k) * 3); c.translate(s.x, y); c.scale(sc, sc);
      c.font = '900 17px Pretendard, "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.95)'; c.strokeText(txt, 0, 0);
      c.fillStyle = '#E5484D'; c.fillText(txt, 0, 0); c.restore();
    } };
  }
  function drawNote(c, x, y, rot, flip, k = 1) {   // 지폐: 연두 종이, 짙은 테두리, 가운데 원
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, flip * k);
    c.fillStyle = '#8CC08A'; c.fillRect(-8, -4, 16, 8);
    c.strokeStyle = '#3E6B3D'; c.lineWidth = 0.8; c.strokeRect(-7, -3, 14, 6);
    c.fillStyle = '#5E9A5C'; c.beginPath(); c.arc(0, 0, 2, 0, 7); c.fill(); c.restore();
  }
  // 환율판 자리: 돈이 빠지는 건물을 가리지 않게 가장 아래 건물(과 그 앞 구멍)보다 밑에, 그 아래 버튼과는 겹치지 않게 놓아요
  function tickerY(h) {
    const el = stage(); if (!el) return 56;
    const controls = layer.lastElementChild, belowControls = controls.offsetTop + controls.offsetHeight + 8;
    const vts = buildings().map(b => b.getBoundingClientRect()).filter(r => r.width);
    if (!vts.length) return belowControls;
    const low = vts.reduce((m, r) => (r.top + r.height * 0.81 > m.top + m.height * 0.81 ? r : m));
    const want = (low.top + low.height * 0.81 - box.y) / box.k + Math.max(26, low.width / box.k * 0.62);
    let room = box.h;
    for (const b of el.querySelectorAll('button, a, [role="button"]')) {
      if (b.classList.contains('ff-vt')) continue;
      const r = b.getBoundingClientRect(), top = (r.top - box.y) / box.k;
      if (r.width && r.height && top > want - h && top < room) room = top;
    }
    return Math.max(belowControls, Math.min(want, room - h - 8));
  }
  function ticker() {                        // 환율판: 원/달러 숫자가 빨갛게 치솟아요
    let t = 0, y = null; const from = 1320, to = 1520;
    return { z: 7, update(dt) { t += dt; return t < TIMING.alert + TIMING.storm; }, draw(c) {
      const k = Math.min(1, t / (TIMING.alert + TIMING.storm * 0.6)), v = Math.round(from + (to - from) * (1 - (1 - k) ** 2));
      const a = Math.min(1, t / 200, (TIMING.alert + TIMING.storm - t) / 300);
      c.save(); c.globalAlpha = a;
      const w = 168, h = 34, x = box.w / 2 - w / 2;
      y ??= tickerY(h);
      c.fillStyle = 'rgba(20,26,44,.85)'; c.beginPath(); rrect(c, x, y, w, h, 10); c.fill();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#C9D1E0'; c.font = '600 11px Pretendard, "Malgun Gothic", sans-serif'; c.fillText('원/달러', x + 34, y + h / 2);
      c.fillStyle = '#FF6B6B'; c.font = '800 17px Pretendard, "Malgun Gothic", sans-serif'; c.fillText(`▲ ${v.toLocaleString('ko-KR')}`, x + 108, y + h / 2 + 1);
      c.restore();
    } };
  }
  function leaking(h) {                      // 현금 유출 뒤: 구멍이 남고, 건물에서 이따금 돈이 새어 나가 빨려 들어가요
    if (!drained.has(h.id)) { drained.add(h.id); add(drainHole(h, TIMING.drain + 1200)); }
    let e = 0;
    return { z: 4, keep: true, update(dt) {
      const s = spot(h); if (!s) return;
      e += dt; if (e > 650) { e = 0; add(cashBit(h, s, Math.random() < 0.3)); }
    }, draw() {} };
  }

  // ── 규제 → 쇠사슬과 도장: 맞은 건물에 쇠사슬이 X자로 감기고 자물쇠가 채워진 뒤, 빨간 '규제' 도장이 쾅 찍혀요
  const bound = new Set();
  async function chainAttack() {
    const aims = aimsOf();
    add(vignette('200,40,50', TIMING.alert));
    await wait(TIMING.alert * 0.6);
    for (const h of aims) {
      if (muted) return;
      bind(h, true);
      await wait(TIMING.chain + 300);
    }
    await wait(TIMING.settle + 200);
  }
  function bind(h, animate) {                // 사슬·자물쇠·도장을 건물에 남겨요(keep)
    if (bound.has(h.id)) return;
    bound.add(h.id);
    if (animate) sfx('grind', TIMING.chain / 1000);
    let time = animate ? 0 : 99999, stamped = !animate;
    add({ z: 5, keep: true, update(dt) {
      time += dt;
      if (!stamped && time > TIMING.chain + 120) { stamped = true; shake(240, 5); const s = spot(h); if (s) { add(stampRing(s.x, s.ground - s.body * 0.28, s.w)); if (animate) landHit(h, s, { x: s.x, y: s.ground - s.body * 0.28 }); } }
    }, draw(c) {
      const s = spot(h); if (!s) return;
      const k = Math.min(1, time / TIMING.chain), top = s.ground - s.body * 0.85, bot = s.ground - s.body * 0.12, hw = s.w * 0.36;
      chainLine(c, s.x - hw, top, s.x + hw, bot, k);
      chainLine(c, s.x + hw, top, s.x - hw, bot, k);
      if (k >= 1) padlock(c, s.x, (top + bot) / 2, Math.min(1, (time - TIMING.chain) / 120));
      const st = time - TIMING.chain - 120;
      if (st > -60) stamp(c, s.x, s.ground - s.body * 0.28, s.w, st);   // 자물쇠보다 조금 아래
    } });
  }
  function chainLine(c, x1, y1, x2, y2, k) { // 사슬: 고리를 번갈아 눕히고 세워 그려요
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(4, Math.floor(len / 5)), an = Math.atan2(y2 - y1, x2 - x1);
    for (let i = 0; i < n * k; i++) {
      const f = (i + 0.5) / n, x = x1 + (x2 - x1) * f, y = y1 + (y2 - y1) * f;
      c.save(); c.translate(x, y); c.rotate(an);
      c.strokeStyle = '#3F4652'; c.lineWidth = 2.6; c.beginPath();
      if (i % 2) c.ellipse(0, 0, 3.2, 1.3, 0, 0, 7); else c.ellipse(0, 0, 3.2, 2.2, 0, 0, 7);
      c.stroke(); c.strokeStyle = '#B8C0CC'; c.lineWidth = 1.2; c.stroke(); c.restore();
    }
  }
  function padlock(c, x, y, k) {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.strokeStyle = '#6B7280'; c.lineWidth = 2.2; c.beginPath(); c.arc(0, -4, 3.6, Math.PI, 0); c.stroke();
    c.fillStyle = '#E3A72F'; c.strokeStyle = '#8A5F14'; c.lineWidth = 1; c.beginPath(); rrect(c, -5, -4, 10, 9, 2); c.fill(); c.stroke();
    c.fillStyle = '#5B3C08'; c.fillRect(-0.8, -1, 1.6, 3.5); c.restore();
  }
  function stamp(c, x, y, w, st) {           // '규제' 도장: 크게 내려와 쾅 찍히고, 빨간 자국으로 남아요
    const k = st < 0 ? 1 + (-st / 60) * 1.4 : 1, a = st < 0 ? 0.5 : 0.92, sw = Math.max(34, w * 0.62), sh = sw * 0.46;
    c.save(); c.translate(x, y); c.rotate(-0.2); c.scale(k, k); c.globalAlpha = a;
    c.strokeStyle = '#D7263D'; c.lineWidth = 2.4; c.beginPath(); rrect(c, -sw / 2, -sh / 2, sw, sh, 4); c.stroke();
    c.lineWidth = 1; c.beginPath(); rrect(c, -sw / 2 + 3, -sh / 2 + 3, sw - 6, sh - 6, 3); c.stroke();
    c.fillStyle = '#D7263D'; c.font = `900 ${Math.round(sh * 0.55)}px Pretendard, "Malgun Gothic", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('규제', 0, 1); c.restore();
  }
  function stampRing(x, y, w) {
    let t = 0;
    return { z: 6, update(dt) { t += dt; return t < 300; }, draw(c) {
      const k = t / 300; c.strokeStyle = `rgba(215,38,61,${0.6 * (1 - k)})`; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x, y, w * (0.4 + k * 0.5), w * (0.2 + k * 0.25), 0, 0, 7); c.stroke();
    } };
  }

  // 다시 그린 뒤: 연출마다 피해 건물에 남는 것
  function aftermath() {
    if (stopped || reduced()) return;
    muted = false;
    if (!raf) raf = requestAnimationFrame(loop);
    sync();
    base();
    if (kind === 'typhoon') { add(tween('dark', FINAL.typhoon.dark, 1200)); add(tween('rain', FINAL.typhoon.rain, 900)); }
    if (kind === 'lightning') add(tween('dark', FINAL.lightning.dark, 1200));
    if (kind === 'flood') { add(tween('dark', FINAL.flood.dark, 1200)); add(tween('rain', FINAL.flood.rain, 900)); W.water = Math.max(W.water, FINAL.flood.water); }
    if (kind === 'fire') { add(tween('heat', FINAL.fire.heat, 1400)); add(tween('dark', FINAL.fire.dark, 1400)); W.burn = 1; }
    if (kind === 'quake') W.crack = 1;
    if (kind === 'gas') {
      const a = town(), o = gasOrigin(a), R = Math.hypot(a.x1 - a.x0, (a.y1 - a.y0) * 2);
      add({ z: 1, keep: true, t: 0, update(dt) { this.t += dt; }, draw(c) { haze(c, o, R, 0.2 + Math.sin(this.t / 700) * 0.03); } });
    }
    if (kind === 'flood' && !pool) { pool = makePool(town()); pool.clock = TIMING.rise; }   // 일찍 건너뛰어도 잠긴 건물을 표시해요
    if (kind === 'flood') for (const t of targets) {
      const s = spot(t);
      if (!wet.has(t.id) && s && poolWet(t.id)) { wet.add(t.id); add(submerged(t, hits.includes(t))); }
    }
    const LEFT = { missile: burning, gas: infected, quake: rubble, typhoon: puddle, flood: () => null, fire: h => { ignite(h); return null; },
                   lightning: sparks, cash: leaking, chain: h => { bind(h, false); return null; } };
    for (const h of hits) { const e = LEFT[kind](h); if (e) add(e); }
  }

  // ── 효과 부품
  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
  function vignette(rgb, ms) {
    let t = 0;
    return { z: 6, screen: true, update(dt) { t += dt; return t < ms; }, draw(c) {
      const a = 0.38 * Math.abs(Math.sin(t / ms * Math.PI * 3));
      const g = c.createRadialGradient(box.w / 2, box.h / 2, Math.min(box.w, box.h) * 0.45, box.w / 2, box.h / 2, Math.max(box.w, box.h) * 0.72);
      g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},${a})`);
      c.fillStyle = g; c.fillRect(0, 0, box.w, box.h);
    } };
  }
  function flash(ms) {
    let t = 0;
    return { z: 7, screen: true, update(dt) { t += dt; return t < ms; }, draw(c) { c.fillStyle = `rgba(255,255,255,${0.35 * (1 - t / ms)})`; c.fillRect(0, 0, box.w, box.h); } };
  }
  function reticle(x, y, ms) {               // 조준경: 크고 흐릿하게 흔들리던 원과 모서리 괄호가 좁혀 들며 초점을 맞추고, 고정되면 진하게 한 번 번쩍여요
    let t = 0;
    return { z: 5, update(dt) { t += dt; return t < ms; }, draw(c) {
      const k = Math.min(1, t / TIMING.focus), e = 1 - (1 - k) ** 3, locked = t >= TIMING.focus;
      const jx = locked ? 0 : (1 - e) * 4 * Math.sin(t / 37), jy = locked ? 0 : (1 - e) * 3 * Math.cos(t / 43);
      const cx = x + jx, cy = y + jy, r = 11 + (1 - e) * 26, b = r + 7, L = 6, rot = (1 - e) * 0.8;
      c.save(); c.strokeStyle = '#E5484D'; c.lineCap = 'round';
      c.globalAlpha = locked ? 1 : 0.45 + 0.4 * e;
      c.lineWidth = locked ? 2.2 : 1.4;
      c.beginPath(); c.arc(cx, cy, r, 0, 7);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.moveTo(cx + dx * (r - 4), cy + dy * (r - 4)); c.lineTo(cx + dx * (r + 5), cy + dy * (r + 5)); }
      c.stroke();
      c.translate(cx, cy); c.rotate(rot); c.lineWidth = locked ? 2.4 : 1.8;                // 모서리 괄호 4개가 돌며 모여요
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        c.beginPath(); c.moveTo(sx * b, sy * (b - L)); c.lineTo(sx * b, sy * b); c.lineTo(sx * (b - L), sy * b); c.stroke();
      }
      c.restore();
      if (locked) {
        const q = (t - TIMING.focus) / 260;
        if (q < 1) { c.strokeStyle = `rgba(229,72,77,${0.8 * (1 - q)})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 11 + q * 14, 0, 7); c.stroke(); }
        c.fillStyle = '#E5484D'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill();
      }
    } };
  }
  function puff(x, y) {
    let t = 0; const life = 620;
    return { z: 2, update(dt) { t += dt; return t < life; }, draw(c) {
      const k = t / life, r = 5 + k * 13;
      c.globalAlpha = 0.6 * (1 - k); c.drawImage(IMG.white, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
    } };
  }
  function missile(a, b, ms, onHit, trailOf = puff, bend) {
    const cp = bend || { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 70 };
    let t = 0, trail = 0, hit = false;
    const at = e => [(1 - e) ** 2 * a.x + 2 * (1 - e) * e * cp.x + e * e * b.x, (1 - e) ** 2 * a.y + 2 * (1 - e) * e * cp.y + e * e * b.y];
    return { z: 4, update(dt) {
      t = Math.min(1, t + dt / ms); trail += dt;
      if (trail > 24) { trail = 0; add(trailOf(...at(t * t))); }
      if (t >= 1 && !hit) { hit = true; onHit(); return false; }
    }, draw(c) {
      const e = t * t, [x, y] = at(e), M = ART.missile, F = ART.flame, fl = 0.8 + Math.random() * 0.4;
      const ang = Math.atan2(2 * (1 - e) * (cp.y - a.y) + 2 * e * (b.y - cp.y), 2 * (1 - e) * (cp.x - a.x) + 2 * e * (b.x - cp.x));
      c.save(); c.translate(x, y); c.rotate(ang); c.imageSmoothingQuality = 'high';
      c.drawImage(IMG.flame, -M.w / 2 - F.w * fl + 2, -F.h / 2, F.w * fl, F.h);
      c.drawImage(IMG.missile, -M.w / 2, -M.h / 2, M.w, M.h);
      c.restore();
    } };
  }
  function explosion(x, y, size) {
    const E = ART.explosion, ms = E.frames / E.fps * 1000; let t = 0;
    return { z: 5, update(dt) { t += dt; return t < ms; }, draw(c) {
      const i = Math.min(E.frames - 1, Math.floor(t / ms * E.frames));
      c.drawImage(IMG.explosion, i * E.frame, 0, E.frame, E.frame, x - size / 2, y - size / 2, size, size);
    } };
  }
  function smoke(x, y, heavy = false) {      // 연기. heavy는 산불의 짙은 검은 연기 기둥
    let t = 0; const life = heavy ? rnd(2000, 2800) : rnd(1500, 2200), s1 = heavy ? rnd(44, 70) : rnd(28, 42), a = heavy ? 0.72 : 0.5;
    return { z: 3, update(dt) { t += dt; return t < life; }, draw(c) {
      const k = t / life, s = 8 + s1 * Math.sqrt(k);
      c.globalAlpha = a * Math.min(1, k * 5) * (1 - k);
      c.drawImage(IMG.smoke, x + t * 0.008 - s / 2, y - t * 0.03 - s / 2, s, s); c.globalAlpha = 1;
    } };
  }
  function burning(t) {                       // 파손 건물: 불씨와 검은 연기가 계속 올라와요
    let e1 = 0, e2 = 0; const embers = [];
    return { z: 3, keep: true, update(dt) {
      const s = spot(t); if (!s) return;
      e1 += dt; e2 += dt;
      if (e1 > 70) { e1 = 0; embers.push({ x: s.x + rnd(-8, 8), y: s.hit + rnd(0, 10), t: 0, life: rnd(450, 750) }); }
      if (e2 > 260) { e2 = 0; add(smoke(s.x + rnd(-5, 5), s.hit - 2)); }
      for (let i = embers.length - 1; i >= 0; i--) if ((embers[i].t += dt) >= embers[i].life) embers.splice(i, 1);
    }, draw(c) {
      for (const p of embers) {
        const k = p.t / p.life;
        c.fillStyle = k < 0.3 ? '#FFD34D' : k < 0.65 ? '#FF8A1F' : '#E5484D'; c.globalAlpha = 1 - k;
        c.beginPath(); c.arc(p.x + Math.sin(p.t / 90) * 2, p.y - p.t * 0.03, Math.max(0.4, 2.8 * (1 - k)), 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    } };
  }
  function gasPuff(x, y, o = {}) {
    let t = 0; const life = o.life || rnd(1400, 2100), s0 = o.s0 || rnd(18, 28), s1 = o.s1 || rnd(48, 72);
    const fr = Math.floor(Math.random() * ART.gas.frames), vx = rnd(-0.012, 0.012), vy = rnd(-0.012, -0.002), a = o.alpha || GAS.alpha;
    return { z: o.z || 2, update(dt) { t += dt; return t < life; }, draw(c) {
      const k = t / life, s = s0 + (s1 - s0) * Math.sqrt(k);
      c.globalAlpha = a * Math.min(1, k * 6) * (1 - k);
      if (o.dark) c.drawImage(IMG.gasDark, x + vx * t - s / 2, y + vy * t - s / 2, s, s);
      else c.drawImage(IMG.gas, fr * ART.gas.frame, 0, ART.gas.frame, ART.gas.frame, x + vx * t - s / 2, y + vy * t - s / 2, s, s);
      c.globalAlpha = 1;
    } };
  }
  function virus(x, y) {
    let t = 0; const life = rnd(1300, 1800), vx = rnd(-0.01, 0.01), r = rnd(3, 4.4);
    return { z: 4, update(dt) { t += dt; return t < life; }, draw(c) {
      const k = t / life;
      c.save(); c.globalAlpha = Math.min(1, k * 5) * (1 - k); c.translate(x + vx * t, y - t * 0.026);
      c.strokeStyle = GAS.virusLine; c.lineWidth = 1.2; c.beginPath();
      for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; c.moveTo(Math.cos(an) * r, Math.sin(an) * r); c.lineTo(Math.cos(an) * (r + 2.4), Math.sin(an) * (r + 2.4)); }
      c.stroke(); c.fillStyle = GAS.virusFill; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke(); c.restore();
    } };
  }
  function infected(t) {                      // 감염 건물: 가스가 맴돌고 바이러스가 떠올라요
    let e1 = 0, e2 = 0;
    return { z: 3, keep: true, update(dt) {
      const s = spot(t); if (!s) return;
      e1 += dt; e2 += dt;
      if (e1 > 260) { e1 = 0; add(gasPuff(s.x + rnd(-12, 12), s.hit + rnd(-6, 14), { s0: 14, s1: rnd(30, 44), alpha: 0.85, z: 3 })); }
      if (e2 > 700) { e2 = 0; add(virus(s.x + rnd(-10, 10), s.hit - 4)); }
    }, draw() {} };
  }
  function haze(c, o, r, a) {
    if (r < 1) return;
    c.save(); c.translate(o.x, o.y); c.scale(1, 0.5);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(${GAS.haze},${a})`); g.addColorStop(0.85, `rgba(${GAS.haze},${a * 0.85})`); g.addColorStop(1, `rgba(${GAS.haze},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.restore();
  }

  run();
  return { done, aftermath, stop };
}
