// 키움 거리 어댑터. 앱의 보유·현금·앵커·피해를 받아 DOM 마크업과 캔버스를 만들어요.
// 돈과 보유는 부르는 쪽 장부가 기준이에요. 여기서는 저장하지 않고 계산한 앵커만 돌려줘요.
import { esc, sg, cl, r1 } from '../display.ts';
import { ATLAS, FOOT, P, W, ZONES, buildingAnchor, cameraLimits, damageState, frameCamera, planStreet, screen, spriteRect, streetBounds } from './layout.js';
import { paintStreet, pickStreet } from './draw.js';
import atlasUrl from '../../../docs/building-damage/village-buildings.png?url';
import carsUrl from './cars.png?url';

// 파손 그림은 인계 폴더의 검수본을 그대로 써요. 정상 단계는 아틀라스로 그려요.
const damageUrls = import.meta.glob('../../../docs/building-damage/frames/*/{minor,moderate,severe}.png', {eager: true, query: '?url', import: 'default'});
export const damageUrl = ({sector, level, damage}) => damageUrls[`../../../docs/building-damage/frames/${sector}-${level}/${damage}.png`];
const DAMAGE_NAME = {minor: '경미한 파손', moderate: '중간 파손', severe: '심각한 파손'};
const buildingLabel = s => [s.name, `${ZONES[s.sector].sector} 구역`, DAMAGE_NAME[s.damage]].filter(Boolean).join(', ');

function frameAsset(stock, hasDamageArt) {
  if (hasDamageArt) return {
    kind: 'damage-png', url: damageUrl(stock), sourceRect: [0, 0, ATLAS.cellW, ATLAS.cellH],
  };
  return {
    kind: stock.damage === 'normal' ? 'atlas' : 'atlas-tint', url: atlasUrl,
    sourceRect: [ZONES[stock.sector].atlas * ATLAS.cellW, (stock.level - 1) * ATLAS.cellH, ATLAS.cellW, ATLAS.cellH],
  };
}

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
 * @param {boolean} [input.interactive] 건물을 누르고 확대할 수 있는지
 * @param {'home' | 'self' | 'sample' | 'learn' | 'battle'} [input.layout] 아래를 가리는 UI에 맞춘 여백
 */
export function streetVillage({holdings, cash, anchors, interactive = false, layout = 'home'}) {
  const plan = planStreet(holdings.map(h => ({...h, loss: h.change == null ? undefined : -h.change})), anchors);
  const placed = plan.placed.map(s => ({...s, damage: damageState(s.loss)}));
  const bounds = streetBounds(placed);
  const total = cash + placed.reduce((sum, s) => sum + s.value, 0);
  const cashRatio = total > 0 ? Math.min(1, Math.max(0, cash / total)) : 0;
  const buildings = placed.map((s, i) => {
    const common = `class="ff-vt" data-k="${esc(s.id)}" data-v="${esc(s.name)}" data-sector="${s.sector}" data-level="${s.level}" data-damage="${s.damage}" data-site="${s.block}:${s.slot}" aria-label="${esc(buildingLabel(s))}"`;
    const tag = `<span class="vtag" data-tag="${esc(s.id)}" style="--n:${i}" hidden></span>`;
    return (interactive ? `<button type="button" ${common} data-a="bld"></button>` : `<i role="img" ${common}></i>`) + tag;
  }).join('');
  const controls = interactive && placed.length ? `<div class="ff-st-zoom" role="group" aria-label="거리 보기">
    <button type="button" data-zoom="in" aria-label="확대">+</button>
    <button type="button" data-zoom="out" aria-label="축소" disabled>−</button>
    <button type="button" data-zoom="fit" aria-label="전체 보기">전체</button>
  </div>` : '';
  const unplaced = plan.unplaced.length ? `<div class="ff-st-unplaced"><b>거리에 표시할 수 없는 종목</b>${plan.unplaced.map(h => interactive
    ? `<button type="button" data-a="bld" data-k="${esc(h.id)}">${esc(h.name)}</button>` : `<span>${esc(h.name)}</span>`).join(' ')}</div>` : '';
  const markup = `<div class="ff-street ff-street--${layout}${controls ? ' ff-street--zoom' : ''}" role="group" aria-label="키움 거리, 건물 ${placed.length}채"><canvas aria-hidden="true"></canvas><div class="ff-st-safe"><div class="ff-st-frame">${buildings}</div></div>${controls}${unplaced}<p class="ff-st-error" hidden>그림을 불러오지 못했어요</p></div>`;

  function mount(root, signal) {
    const canvas = root.querySelector('canvas');
    const frame = root.querySelector('.ff-st-frame');
    const controls = root.querySelector('.ff-st-zoom');
    const buttons = new Map([...frame.querySelectorAll('.ff-vt')].map(el => [el.dataset.k, el]));
    const tags = new Map([...frame.querySelectorAll('.vtag')].map(el => [el.dataset.tag, el]));
    const sprites = placed.map(stock => {
      const rect = spriteRect(stock);
      return {stock, rect, roof: rect.y};
    });
    let view, camera, limits, height, raf, damageUpdate = 0;

    function updateDamageArt() {
      const images = view?.art.damaged;
      images?.clear();
      for (const sprite of sprites) {
        const {stock, rect} = sprite;
        const image = stock.damage === 'normal' ? undefined : decoded.get(damageUrl(stock));
        if (image) images?.set(stock.id, image);
        sprite.roof = image ? rect.y + (roofRow(image) - rect.sy % ATLAS.cellH) * FOOT / ATLAS.foot : rect.y;

        const button = buttons.get(stock.id), tag = tags.get(stock.id);
        button.dataset.damage = stock.damage;
        button.dataset.frameKind = frameAsset(stock, Boolean(image)).kind;
        button.setAttribute('aria-label', buildingLabel(stock));
        tag.hidden = stock.change == null;
        if (!tag.hidden) {
          tag.textContent = sg(stock.change);
          tag.className = 'vtag ' + cl(r1(stock.change));
        }
      }
    }

    function paint() {
      if (raf !== undefined) cancelAnimationFrame(raf);
      raf = undefined;
      const c = canvas.getBoundingClientRect(), f = frame.getBoundingClientRect();
      if (!c.width || !f.width || !f.height) return;
      const nextHeight = f.height * W / f.width;
      if (nextHeight !== height) {
        height = nextHeight;
        limits = cameraLimits(bounds, placed.length, height);
        camera = frameCamera(bounds, height, limits.fit);
      }
      for (const {stock, rect, roof} of sprites) {
        const [x, y] = screen(camera, rect.x, rect.y);
        const w = rect.w * camera.zoom, h = rect.h * camera.zoom;
        Object.assign(buttons.get(stock.id).style, {
          left: percent(x, W), top: percent(y, height), width: percent(w, W), height: percent(h, height),
        });
        const tag = tags.get(stock.id);
        tag.style.left = percent(x + w / 2, W);
        tag.style.top = percent(Math.max(13, screen(camera, 0, roof)[1]), height);
      }
      if (controls) {
        controls.querySelector('[data-zoom="in"]').disabled = camera.zoom >= limits.max - .0001;
        controls.querySelector('[data-zoom="out"]').disabled = camera.zoom <= limits.fit + .0001;
      }
      if (!view) return;
      const ratio = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      const width = Math.round(c.width * ratio), pixelsHigh = Math.round(c.height * ratio);
      if (canvas.width !== width || canvas.height !== pixelsHigh) Object.assign(canvas, {width, height: pixelsHigh});
      const scale = width / c.width;
      view.camera = camera;
      view.frame = {scale: f.width * scale / W, x: (f.left - c.left) * scale, y: (f.top - c.top) * scale, height};
      paintStreet(canvas, view);
      root.dataset.ready = '';
    }
    function repaint() {
      raf ??= requestAnimationFrame(paint);
    }

    // Width is always centered. Only towns that exceed the safe height can pan.
    function move(zoom, from = height / 2, to = from) {
      if (!limits) return;
      zoom = Math.min(limits.max, Math.max(limits.fit, zoom));
      camera = frameCamera(bounds, height, zoom, to - (from - camera.y) * zoom / camera.zoom);
      if (view) view.camera = camera;
      repaint();
    }

    const pointers = new Map();
    let moved = false;
    function point(event) {
      const f = frame.getBoundingClientRect();
      return [(event.clientX - f.left) * W / f.width, (event.clientY - f.top) * W / f.width];
    }

    function pick(event) {
      if (!interactive) return null;
      if (event.target.closest('.ff-st-unplaced')) return event.target.closest('[data-a]');
      if (!view) return event.target.closest('[data-a]');
      const [x, y] = point(event);
      if (y < 0 || y > height) return null;
      const hit = pickStreet(view, x, y);
      return hit ? buttons.get(hit.id) : null;
    }

    if (controls) {
      controls.addEventListener('click', event => {
        event.stopPropagation();
        if (!limits) return;
        const action = event.target.closest('button')?.dataset.zoom;
        if (action === 'in') move(camera.zoom * 1.22);
        if (action === 'out') move(camera.zoom / 1.22);
        if (action === 'fit') move(limits.fit);
        // At either limit, keep the next action reachable by keyboard.
        if (!event.detail && ((action === 'in' && camera.zoom === limits.max)
          || (action === 'out' && camera.zoom === limits.fit))) {
          controls.querySelector('[data-zoom="fit"]').focus();
        }
      }, {signal});
      controls.addEventListener('keydown', event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        move(camera.zoom, height / 2, height / 2 + (event.key === 'ArrowUp' ? 48 : -48));
      }, {signal});
      frame.addEventListener('focusin', event => {
        const sprite = sprites.find(({stock}) => stock.id === event.target.dataset.k);
        if (!sprite || !camera) return;
        const y = screen(camera, 0, sprite.rect.y + sprite.rect.h / 2)[1];
        if (y < 22 || y > height - 22) move(camera.zoom, y, height / 2);
      }, {signal});

      canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || pointers.size >= 2) return;
        if (!pointers.size) moved = false;
        pointers.set(event.pointerId, point(event));
        if (pointers.size === 2) moved = true;
        canvas.setPointerCapture(event.pointerId);
      }, {signal});
      canvas.addEventListener('pointermove', event => {
        const previous = pointers.get(event.pointerId);
        if (!previous || !camera) return;
        const next = point(event);
        if (pointers.size === 2) {
          const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
          const distance = ([x, y]) => Math.hypot(x - other[0], y - other[1]);
          move(camera.zoom * distance(next) / Math.max(1, distance(previous)),
            (previous[1] + other[1]) / 2, (next[1] + other[1]) / 2);
        } else {
          if (!moved && Math.hypot(next[0] - previous[0], next[1] - previous[1]) < 7) return;
          moved = true;
          move(camera.zoom, previous[1], next[1]);
        }
        pointers.set(event.pointerId, next);
      }, {signal});
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        canvas.addEventListener(type, event => pointers.delete(event.pointerId), {signal});
      }
      canvas.addEventListener('click', event => {
        if (moved) event.stopPropagation();
      }, {signal});
    }

    const urls = [atlasUrl, carsUrl, ...placed.filter(s => s.damage !== 'normal').map(damageUrl).filter(Boolean)];
    function start() {
      if (signal.aborted) return;
      if (decoded.has(atlasUrl) && decoded.has(carsUrl)) {
        view = {
          placed, cashRatio,
          art: {atlas: decoded.get(atlasUrl), cars: decoded.get(carsUrl), damaged: new Map()},
        };
      } else {
        root.classList.add('ff-street--noart');
        root.querySelector('.ff-st-error').hidden = false;
      }
      updateDamageArt();
      paint();
    }
    const ready = urls.every(url => decoded.has(url))
      ? Promise.resolve(start()) : Promise.allSettled(urls.map(loadImage)).then(start);
    if (!view) paint();

    // CSS 좌표는 직전 paint에서 사용한 카메라와 프레임을 그대로 따른다.
    function scene() {
      const bounds = frame.getBoundingClientRect();
      const cssScale = bounds.width / W;
      return {
        camera: camera && {...camera},
        buildings: sprites.map(({stock}) => {
          const [u, v] = buildingAnchor(stock);
          const projected = camera && screen(camera, ...P(u, v, 2));
          return {
            id: stock.id, sector: stock.sector, level: stock.level, site: `${stock.block}:${stock.slot}`,
            depth: u + v,
            stage: stock.damage, ...frameAsset(stock, Boolean(view?.art.damaged.has(stock.id))),
            groundAnchor: [ATLAS.anchorX, ATLAS.anchorY],
            anchorCss: projected?.map(n => n * cssScale),
            scale: camera && camera.zoom * cssScale * FOOT / ATLAS.foot,
          };
        }),
      };
    }

    function commitDamage(pending) {
      for (const {stock, change, damage} of pending) Object.assign(stock, {change, damage});
      updateDamageArt();
      paint();
    }

    async function prepareDamage(buildings) {
      const update = ++damageUpdate;
      const byId = new Map(buildings.map(b => [b.id, b]));
      const pending = placed.map(stock => {
        const next = byId.get(stock.id);
        return {stock, change: next?.returnPercent, damage: next?.toStage ?? 'normal'};
      });
      const damageAssets = pending.filter(s => s.damage !== 'normal')
        .map(({stock, damage}) => damageUrl({...stock, damage})).filter(Boolean);
      await ready;
      await Promise.allSettled(damageAssets.map(loadImage));
      return () => {
        if (signal.aborted || update !== damageUpdate) return false;
        damageUpdate++;
        commitDamage(pending);
        return true;
      };
    }

    function resetDamage() {
      damageUpdate++;
      commitDamage(placed.map(stock => ({stock, change: undefined, damage: 'normal'})));
    }

    const observer = new ResizeObserver(repaint);
    observer.observe(root);
    signal.addEventListener('abort', () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    });
    return {pick, ready, scene, prepareDamage, resetDamage};
  }

  return {unplaced: plan.unplaced, anchors: plan.anchors, markup, mount};
}
