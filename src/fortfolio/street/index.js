// 키움 거리 어댑터. 앱의 보유·현금·앵커·피해를 받아 DOM 마크업과 캔버스를 만들어요.
// 돈과 보유는 부르는 쪽 장부가 기준이에요. 여기서는 저장하지 않고 계산한 앵커만 돌려줘요.
import { esc, sg, cl, r1, won } from '../display.ts';
import { ATLAS, FOOT, H, P, PLAZA, W, ZONES, cashInFrame, damageState, frameCamera, planStreet, screen, spriteRect } from './layout.js';
import { paintStreet, pickStreet } from './draw.js';
import atlasUrl from '../../../docs/building-damage/village-buildings.png?url';
import carsUrl from './cars.png?url';

// 파손 그림은 인계 폴더의 검수본을 그대로 써요. 정상 단계는 아틀라스로 그려요.
const damageUrls = import.meta.glob('../../../docs/building-damage/frames/*/{minor,moderate,severe}.png', {eager: true, query: '?url', import: 'default'});
const damageUrl = ({sector, level, damage}) => damageUrls[`../../../docs/building-damage/frames/${sector}-${level}/${damage}.png`];
const DAMAGE_NAME = {minor: '경미한 파손', moderate: '중간 파손', severe: '심각한 파손'};

// 화면은 draw()마다 새로 만들어져서 그림은 한 번만 받아 둬요.
const decoded = new Map();
const loading = new Map();
function loadImage(url) {
  if (decoded.has(url)) return Promise.resolve();
  if (!loading.has(url)) {
    const image = new Image();
    image.src = url;
    loading.set(url, image.decode().then(() => { decoded.set(url, image); }).finally(() => loading.delete(url)));
  }
  return loading.get(url);
}
loadImage(atlasUrl).catch(() => {});
loadImage(carsUrl).catch(() => {});

// 파손 그림은 지붕이 낮아져요. 불투명한 첫 줄(342×636 프레임 좌표)에 변화율 표시를 맞춰요.
const roofs = new WeakMap();
function roofRow(image) {
  if (!roofs.has(image)) {
    const canvas = Object.assign(document.createElement('canvas'), {width: ATLAS.cellW, height: ATLAS.cellH});
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    ctx.drawImage(image, 0, 0);
    const first = ctx.getImageData(0, 0, canvas.width, canvas.height).data.findIndex((value, i) => i % 4 === 3 && value > 96);
    roofs.set(image, first < 0 ? 0 : Math.floor(first / 4 / canvas.width));
  }
  return roofs.get(image);
}

const percent = (n, total) => `${(100 * n) / total}%`;

/**
 * @param {object} input
 * @param {{id: string, name: string, sector: string, value: number, change?: number}[]} input.holdings
 *   sector는 data.js의 업종 키, value는 평가금액(원), change는 피해 화면의 가격 변화율(%, 하락은 음수)
 * @param {number} input.cash 주문 가능 현금(원)
 * @param {[string, string, number][]} [input.anchors] 저장해 둔 [id, 블록, 필지]
 * @param {boolean} [input.interactive] 건물·현금을 누를 수 있는지
 * @param {'home' | 'self'} [input.layout] 아래를 가리는 UI에 맞춘 여백
 */
export function streetVillage({holdings, cash, anchors, interactive = false, layout = 'home'}) {
  const plan = planStreet(holdings.map(h => ({...h, loss: h.change == null ? undefined : -h.change})), anchors);
  const fits = !plan.unplaced.length;
  if (!fits) return {fits, unplaced: plan.unplaced, anchors: plan.anchors};

  const placed = plan.placed.map(s => ({...s, damage: damageState(s.loss)}));
  const camera = frameCamera(placed);
  const total = cash + placed.reduce((sum, s) => sum + s.value, 0);
  const cashRatio = total > 0 ? cash / total : 0;
  const cashShare = `${Math.round(100 * cashRatio)}%`;
  const inFrame = cashInFrame(camera);
  const [cx, cy] = screen(camera, ...P(PLAZA.u, PLAZA.v, 2));
  const box = (x, y, w, h) => `left:${percent(x, W)};top:${percent(y, H)};width:${percent(w, W)};height:${percent(h, H)}`;

  const buildings = placed.map((s, i) => {
    const r = spriteRect(s);
    const [x, y] = screen(camera, r.x, r.y);
    const label = [s.name, `${ZONES[s.sector].sector} 구역`, DAMAGE_NAME[s.damage]].filter(Boolean).join(', ');
    const common = `class="ff-vt" data-k="${esc(s.id)}" data-v="${esc(s.name)}" data-sector="${s.sector}" data-level="${s.level}" data-damage="${s.damage}" data-site="${s.block}:${s.slot}" aria-label="${esc(label)}" style="${box(x, y, r.w * camera.zoom, r.h * camera.zoom)}"`;
    const tag = s.change == null ? '' : `<span class="vtag ${cl(r1(s.change))}" data-tag="${esc(s.id)}" style="--n:${i};left:${percent(x + r.w * camera.zoom / 2, W)};top:${percent(Math.max(18, y), H)}">${sg(s.change)}</span>`;
    return (interactive ? `<button type="button" ${common} data-a="bld"></button>` : `<i role="img" ${common}></i>`) + tag;
  }).join('');
  const plaza = !interactive ? '' : inFrame
    ? `<button type="button" class="ff-st-plaza" aria-label="현금 광장" aria-pressed="false" style="${box(cx - 44, cy - 22, 88, 44)}"></button>`
    : '<button type="button" class="ff-st-cash" aria-pressed="false">현금</button>';
  const chip = inFrame ? `<span class="ff-st-chip" style="left:${percent(cx, W)};top:${percent(cy, H)}">현금 ${cashShare}</span>` : '';
  const marker = !interactive ? '' : `<span class="ff-st-marker" role="status" hidden style="left:${percent(Math.max(80, Math.min(W - 80, cx)), W)};top:${percent(Math.min(cy - 24, H - 90), H)}"><b>현금 광장</b><small>게임 현금 ${won(cash)} · ${cashShare}</small></span>`;
  const markup = `<div class="ff-street ff-street--${layout}" role="group" aria-label="키움 거리, 건물 ${placed.length}채"><canvas aria-hidden="true"></canvas><div class="ff-st-safe"><div class="ff-st-frame">${buildings}${plaza}${chip}${marker}</div></div><p class="ff-st-error" hidden>그림을 불러오지 못했어요</p></div>`;

  // 그려진 마크업에 캔버스를 붙여요. 돌려주는 pick(event)는 누른 건물의 버튼을 찾아요.
  function mount(root, signal) {
    const canvas = root.querySelector('canvas');
    const frame = root.querySelector('.ff-st-frame');
    const buttons = new Map([...frame.querySelectorAll('.ff-vt')].map(el => [el.dataset.k, el]));
    let view = null, cashSelected = false;

    function paint() {
      if (!view || signal.aborted) return;
      const c = canvas.getBoundingClientRect(), f = frame.getBoundingClientRect();
      if (!c.width || !f.width) return;
      const ratio = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      const width = Math.round(c.width * ratio), height = Math.round(c.height * ratio);
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, {width, height});
      const scale = width / c.width;
      view.cashSelected = cashSelected;
      view.frame = {scale: f.width * scale / W, x: (f.left - c.left) * scale, y: (f.top - c.top) * scale};
      paintStreet(canvas, view);
      root.dataset.ready = '';
    }

    function selectCash(next) {
      if (!interactive || next === cashSelected) return;
      cashSelected = next;
      frame.querySelector('.ff-st-marker').hidden = !next;
      frame.querySelector('.ff-st-chip')?.toggleAttribute('hidden', next);
      frame.querySelector('.ff-st-plaza, .ff-st-cash').setAttribute('aria-pressed', String(next));
      paint();
    }

    function pick(event) {
      if (!interactive) return null;
      if (event.target.closest('.ff-st-cash')) { selectCash(!cashSelected); return null; }
      if (!view) return event.target.closest('[data-a]');
      const f = frame.getBoundingClientRect();
      const hit = pickStreet(view, (event.clientX - f.left) * W / f.width, (event.clientY - f.top) * H / f.height);
      selectCash(hit === 'cash' && !cashSelected);
      return hit && hit !== 'cash' ? buttons.get(hit.id) : null;
    }

    // 키보드·보조기기로 누른 현금 버튼. 손가락 탭은 pick이 맡아요.
    frame.querySelector('.ff-st-plaza, .ff-st-cash')?.addEventListener('click', event => {
      if (!event.detail) selectCash(!cashSelected);
    }, {signal});

    const damaged = placed.filter(s => s.damage !== 'normal' && damageUrl(s));
    const urls = [atlasUrl, carsUrl, ...damaged.map(damageUrl)];
    function start() {
      if (signal.aborted) return;
      if (!decoded.has(atlasUrl) || !decoded.has(carsUrl)) {
        root.classList.add('ff-street--noart');         // 그림이 없어도 종목은 누를 수 있게 둬요
        root.querySelector('.ff-st-error').hidden = false;
        return;
      }
      view = {
        placed, camera, cashRatio,
        art: {
          atlas: decoded.get(atlasUrl), cars: decoded.get(carsUrl),
          damaged: new Map(damaged.filter(s => decoded.has(damageUrl(s))).map(s => [s.id, decoded.get(damageUrl(s))])),
        },
      };
      for (const s of placed) {
        const image = view.art.damaged.get(s.id);
        const tag = image && [...frame.querySelectorAll('.vtag')].find(el => el.dataset.tag === s.id);
        if (!tag) continue;
        const r = spriteRect(s);
        const roof = r.y + (roofRow(image) - r.sy % ATLAS.cellH) * FOOT / ATLAS.foot;
        tag.style.top = percent(Math.max(18, screen(camera, 0, roof)[1]), H);
      }
      paint();
    }
    // 받아 둔 그림이면 화면에 보이기 전에 바로 그려서 다시 그릴 때 깜빡이지 않아요.
    if (urls.every(url => decoded.has(url))) start();
    else Promise.allSettled(urls.map(loadImage)).then(start);

    const observer = new ResizeObserver(paint);
    observer.observe(root);
    signal.addEventListener('abort', () => observer.disconnect());
    return pick;
  }

  return {fits, unplaced: [], anchors: plan.anchors, markup, mount};
}
