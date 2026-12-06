// 카드 정보와 결과 표시 도우미. 데이터분석 "8라운드 방식"(팀공유_8라운드방식_설명.md) 기준이에요.
// 서버가 아직 보내지 않는 필드(유형, 등급, 세 몫, 해설)는 오면 바로 보이고, 없으면 조용히 빠져요.
import { esc, sg } from './display.ts';
import { cardType } from './attack-fx/index.js';

// 유형 키 → 화면 이름 (문서 4절의 9개 유형)
export const TYPE_LABEL = {
  crisis: '금융위기', rate: '금리 급등', cycle: '산업 사이클', trade: '관세·무역', war: '전쟁·지정학',
  pandemic: '팬데믹', oil: '유가 급등', fx: '환율·외환', regulation: '규제',
};
/** 카드 유형 이름. 서버의 category(유형)가 있으면 그것을, 없으면 이름·코드로 추정한 것을 써요 */
export function typeLabel(card = {}) {
  const key = cardType({ card: card.code, type: card.category, name: card.name });
  return key ? TYPE_LABEL[key] : '';
}

// 등급: 정식 / 주의(사유를 함께 보여 줘요) / 참고
const GRADE = { official: '정식', caution: '주의', reference: '참고', 정식: '정식', 주의: '주의', 참고: '참고' };
export function gradeLabel(card = {}) {
  const g = GRADE[card.grade];
  if (!g) return '';
  return g === '주의' && card.grade_reason ? `주의 · ${card.grade_reason}` : g;
}

/** 카드 기간 "2020.02.19 – 03.19". 서버가 start_date·end_date(YYYY-MM-DD)를 보내면 보여 줘요 */
export function periodLabel(card = {}) {
  const a = card.start_date, b = card.end_date;
  if (!a || !b) return '';
  const [ay, am, ad] = a.split('-'), [by, bm, bd] = b.split('-');
  return `${ay}.${am}.${ad} – ${by === ay ? '' : by + '.'}${bm}.${bd}`;
}

/** 서버 카드 얼굴에 넣을 조건 줄: 유형 · 등급 · 기간 (없는 것은 빠져요) */
export function cardConditions(card = {}) {
  const event = card.event_type === 'acute' ? '급성 위기' : card.event_type === 'chronic' ? '장기 위기' : '';
  return [typeLabel(card) || event, gradeLabel(card), periodLabel(card)].filter(Boolean);
}

// ── 종목 영향률의 세 몫: 시장 + 섹터·업종 + 종목 = 영향률
// 서버 행(impact_details)은 contrib_market·contrib_sector·contrib_stock을 impact_pct와 같은 단위(비율)로 보내요.
export function serverSplit(row = {}) {
  if (row.contrib_market == null || row.contrib_sector == null || row.contrib_stock == null) return null;
  return { market: row.contrib_market * 100, sector: row.contrib_sector * 100, stock: row.contrib_stock * 100 };
}
/** 세 몫 막대 + 숫자 한 줄. split이 없으면 빈 문자열 */
export function splitBar(split, note = '') {
  if (!split) return '';
  const parts = [['market', '시장', split.market], ['sector', '업종', split.sector], ['stock', '종목', split.stock]];
  const sum = parts.reduce((a, p) => a + Math.abs(p[2]), 0) || 1;
  const bar = parts.map(([k, , v]) => `<i class="${k}${v > 0 ? ' up' : ''}" style="width:${(Math.abs(v) / sum * 100).toFixed(1)}%"></i>`).join('');
  const text = parts.filter(p => Math.abs(p[2]) >= 0.05).map(([, label, v]) => `${label} ${sg(v)}`).join(' · ');
  return `<div class="ff-split" role="img" aria-label="${esc(text)}"><span class="ff-split-bar">${bar}</span><small>${esc(text)}${note ? ` <em>${esc(note)}</em>` : ''}</small></div>`;
}
/** 세 몫 범례 (목록 위에 한 번) */
export const splitKey = '<div class="ff-split-key"><span><i class="market"></i>시장</span><span><i class="sector"></i>업종</span><span><i class="stock"></i>종목</span></div>';

/** 신뢰 등급 C·D(신규 상장 등)는 참고용으로 약하게 표시해요 */
export const lowConfidence = row => row && ['C', 'D'].includes(String(row.confidence || '').toUpperCase());

// ── 해설: explanations.json(카드 원인·섹터 해설·종목 해설)이 오면 setExplanations로 넣어요
let EXPLAIN = null;
export function setExplanations(json) { EXPLAIN = json || null; }
/** 카드 원인 해설. 문서 7절대로 "이 위기 때문에"가 아니라 "그 사건에서는"으로 읽히게 써요 */
export function cardCause(code) {
  const text = EXPLAIN?.[code]?.cause;
  return text ? asEvent(text) : '';
}
export function sectorNote(code, sector) { return EXPLAIN?.[code]?.sectors?.[sector] || ''; }
/** "…때문에" 같은 인과 표현을 사건 기준 표현으로 바꿔요 */
export function asEvent(text) {
  return String(text).replace(/(이|가)?\s*위기\s*때문에/g, ' 사건에서는').replace(/때문에/g, '때').trim();
}
