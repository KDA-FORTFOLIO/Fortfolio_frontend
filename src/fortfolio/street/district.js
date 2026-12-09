import '../../../prototypes/gudgun/fortfolio/street/scene.js';
import atlas from '../../../prototypes/gudgun/fortfolio/street/village-buildings.png?url';
import tutorialHouse from '../../../prototypes/gudgun/fortfolio/street/house-yard-kiwoom.png?url';
import cars from '../../../prototypes/gudgun/fortfolio/street/cars.png?url';
import {cl, esc, sg} from '../display.ts';
import {SEC} from '../data.js';
import {mountHomeCamera} from './home-camera.js';
import {ZONES, damageState, levelFor} from './layout.js';

export const approvedAtlas = atlas;
export { tutorialHouse };
const scene = globalThis.KiwoomStreet;
const damageUrls = import.meta.glob('../../../docs/building-damage/frames/*/{minor,moderate,severe}.png', {eager:true,query:'?url',import:'default'});
const damageUrl = ({sector,level,damage}) => damageUrls[`../../../docs/building-damage/frames/${sector}-${level}/${damage}.png`];
scene.loadArt(atlas, cars, damageUrl, tutorialHouse);
export const approvedBounds = scene.BOUNDS;
const zone = sector => ({it:'tech', industrial:'industry'})[sector] ?? sector;
const damageTint = {normal:0, minor:1, moderate:2, severe:3};
const MIN_PIXEL_RATIO = 1.7;
const MAX_CANVAS_EDGE = 2200;

/** @param {{holdings: {id:string,name:string,sector:string,value:number,change?:number,level?:number}[], cash:number, interactive?:boolean, seats?:string[], layout?:string, tutorial?:boolean, preview?:{id:string,name:string,sector:string,value:number}}} input */
export function districtStreet({holdings, cash, interactive, seats, layout = 'home', tutorial = false, preview}) {
  const total = holdings.reduce((sum, item) => sum + item.value, 0);
  const makeStock = item => {
    const sector = Object.hasOwn(ZONES, item.sector) ? item.sector : 'etf';
    return {...item, sector, sectorName: SEC[sector], weight: 100 * item.value / (total || 1), zone: zone(sector),
      atlas: ZONES[sector].atlas, house: item.id === 'gk', level: item.level ?? levelFor(item.value),
      damage: damageTint[damageState(-item.change)]};
  };
  const stocks = holdings.filter(item => item.value > 0).map(makeStock);
  const projected = preview && {...makeStock(preview), hide: preview.value <= 0};
  const home = interactive && layout === 'home';
  const inspectBuildings = ['learn','battle','self'].includes(layout);
  const gestures = (home && !tutorial) || inspectBuildings;
  const markup = `<div class="ff-street ff-street--district ff-street--${layout}${gestures ? ' ff-street--gestures' : ''}" ${preview?'aria-hidden="true"':`role="group" aria-label="키움 거리, 건물 ${stocks.length}채"`}><div class="district-frame"><canvas aria-hidden="true"></canvas><div class="district-buildings"></div></div>${interactive && !home && stocks.length ? '<div class="ff-st-zoom" aria-label="거리 보기"><button type="button" data-zoom="in" aria-label="확대">+</button><button type="button" data-zoom="out" aria-label="축소">−</button><button type="button" data-zoom="fit" aria-label="전체 보기">전체</button></div>' : ''}<p class="ff-st-error" hidden>그림을 불러오지 못했어요</p></div>`;
  function mount(root, signal) {
    const frame = root.querySelector('.district-frame');
    const layer = root.querySelector('.district-buildings');
    const canvas = root.querySelector('canvas');
    const fountain = inspectBuildings ? document.createElement('span') : null;
    if (fountain) {
      fountain.className = 'district-fountain-anchor';
      fountain.setAttribute('aria-hidden', 'true');
      frame.append(fountain);
    }
    let selectedId, camera;
    let current, zoom = 1, generation = 0, paintFrame = 0, damageUpdate = 0;
    async function paintCanvas(force = false) {
      if (!current || signal.aborted) return;
      const {width, height} = current.fitted;
      // The phone preview can scale the whole app before the player's zoom is applied.
      const displayScale = root.getBoundingClientRect().width / root.clientWidth;
      const ratio = Math.min(
        Math.max(MIN_PIXEL_RATIO, (window.devicePixelRatio || 1) * displayScale) * zoom,
        (gestures ? 3000 : MAX_CANVAS_EDGE) / Math.max(width, height),
      );
      const pixelsWide = Math.max(1, Math.round(width * ratio));
      const pixelsHigh = Math.max(1, Math.round(height * ratio));
      if (!force && canvas.width === pixelsWide && canvas.height === pixelsHigh) return;
      if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
      }
      const next = ++generation;
      const isCurrent = () => !signal.aborted && next === generation;
      try {
        await scene.paint(canvas, current, selectedId ? {buildingId: selectedId} : undefined, isCurrent);
        if (isCurrent()) root.dataset.ready = '';
      } catch {
        if (isCurrent()) root.querySelector('.ff-st-error').hidden = false;
      }
    }
    function scheduleCanvasPaint() {
      if (paintFrame) return;
      paintFrame = requestAnimationFrame(() => {
        paintFrame = 0;
        paintCanvas();
      });
    }
    function layoutDistrict() {
      const width = frame.clientWidth, height = frame.clientHeight;
      // 홈은 화면보다 넓게 그려요. 구도 계산은 보이는 영역 기준에 여분만 더해요.
      const side = (width - root.clientWidth) / 2, spare = (height - root.clientHeight) / 2;
      if (!width || !height || signal.aborted) return;
      const stage = root.closest('.ff-stage');
      const controls = layout === 'home' && stage?.querySelector('.acts');
      const header = controls && stage.querySelector('.ff-home-head');
      let fountainCenter = layout === 'home';
      if (controls) {
        const map = root.getBoundingClientRect();
        const phone = root.closest('.ff-phone').getBoundingClientRect();
        const handle = stage.querySelector('.ff-sheet-grab .hd').getBoundingClientRect();
        const midpoint = (phone.top + handle.top + handle.height / 2) / 2;
        fountainCenter = (midpoint - map.top) * root.clientHeight / map.height + spare;
      }
      // Keep the battle's safe area fixed across selection, processing and results.
      const launchHead = layout === 'launch' && stage.querySelector('.ff-launch-head');
      const launchCopy = layout === 'launch' && stage.querySelector('.ff-launch-copy');
      // 모험·전투는 위쪽 둥근 줄(.ff-hud)이 마을 위에 떠 있어요. 그 아래부터 마을을 둬요.
      const hud = stage?.querySelector(':scope > .ff-hud, :scope > .ff-battle-part > .ff-hud');
      const chips = stage?.querySelector('.scoutc');
      const below = chips ? chips.offsetTop + chips.offsetHeight + 6 : hud ? hud.offsetTop + hud.offsetHeight + 6 : 0;
      // Adventure damage labels rise above the building instead of taking space inside its sprite.
      const damageLabelSpace = stage?.dataset.mode === 'adventure' ? 14 : 0;
      // 끌고 줄이는 화면은 frame이 더 크니, 아래 여백은 보이는 높이를 기준으로 잡아요.
      const view = root.clientHeight;
      const productCover = layout === 'product-preview' && stage?.querySelector('.ff-order-preview-label');
      const margins = {
        home: controls ? [header.offsetTop + header.querySelector('h1').offsetHeight + 8, root.clientHeight - controls.offsetTop + 8] : [10, Math.min(view * .55, 225)],
        self: [10, Math.min(view * .55, 225)],
        sample: [10, Math.min(view * .39, 240)],
        launch: [launchHead ? launchHead.offsetHeight - 14 : 20, height - (launchCopy ? launchCopy.offsetTop : height) + 6],
        learn: [Math.max(10, below), Math.min(view * .46, 232)],
        battle: [hud ? below + damageLabelSpace : 54, Math.min(view * .46, 252)],
        scout: [8, 10],
        'product-preview': [8, productCover ? root.clientHeight - productCover.offsetTop + 4 : 30],
      };
      const [top, bottom] = margins[layout].map(margin => margin + spare);
      const plan = scene.layout(stocks, width, height, top, bottom,
        cash/(total+cash||1), true, seats?.map(value => value && zone(value)), cash, fountainCenter, projected, layout === 'launch', side, Boolean(seats));
      current = plan;
      if (fountain && plan.fountain) {
        fountain.style.left = `${plan.fountain.x}px`;
        fountain.style.top = `${plan.fountain.y}px`;
      }
      layer.innerHTML = plan.sprites.map((sprite, i) => {
        const {left,top,width,height,id,name,change,block,slot,level,town,piece} = sprite;
        const tagged = change != null && !piece;
        const attributes = `class="ff-vt" data-k="${esc(town ?? id)}"${piece?.i ? ' tabindex="-1"' : ''} data-site="${esc(block)}:${slot}" data-level="${level}" data-damage="${damageState(-change)}" data-sprite="${i}"${sprite.id === plan.previewSprite ? ' data-preview' : ''} aria-label="${esc(name)}" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px"`;
        const tag=`<span class="vtag ${cl(change)}" data-tag="${i}" style="--n:${i};left:${left+width/2}px;top:${top}px" ${tagged?'':'hidden'}>${tagged?sg(change):''}</span>`;
        const info = attributes.replace(`aria-label="${esc(name)}"`, `aria-label="${esc(name)}, ${esc(SEC[sprite.sector] ?? '')}"`);
        return (interactive ? `<button type="button" data-a="bld" ${home && !tutorial ? `aria-pressed="${id === selectedId}"` : ''} ${attributes}></button>`
          : inspectBuildings ? `<button type="button" data-inspect aria-expanded="false" ${info}></button>` : `<i role="img" ${info}></i>`) + tag;
      }).join('');
      if (selectedId) renderHomeLabel();
      return paintCanvas(true);
    }
    const ready = layoutDistrict();
    const observer = new ResizeObserver(() => {
      if (frame.clientWidth !== current?.fitted.width || frame.clientHeight !== current?.fitted.height) layoutDistrict();
    });
    observer.observe(root);
    window.addEventListener('resize', scheduleCanvasPaint, {signal});
    signal.addEventListener('abort', () => {
      observer.disconnect();
      cancelAnimationFrame(paintFrame);
    }, {once:true});
    let x = 0, y = 0, moved = false;
    const transform = () => {
      const clamp = (value, max) => Math.max(-max, Math.min(max, value));
      x=clamp(x, root.clientWidth*(zoom-1)/2);
      y=clamp(y, root.clientHeight*(zoom-1)/2);
      frame.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
    };
    if (gestures) {
      camera = mountHomeCamera(root, frame, signal, (scale, offsetX, offsetY) => {
        zoom = scale;
        frame.style.transform = `translate(${offsetX}px,${offsetY}px) scale(${zoom})`;
        // 지도를 옮기거나 줄이면 열린 종목 창도 선택한 건물을 따라가요.
        if (home && selectedId && current) placeCard();
      }, scheduleCanvasPaint);
    }
    if (!gestures && !home && interactive && stocks.length) {
      const pointers=new Map();
      frame.addEventListener('pointerdown',event=>{
        if(event.button!==0||pointers.size>=2)return;
        if(!pointers.size)moved=false;
        pointers.set(event.pointerId,[event.clientX,event.clientY]);
        frame.setPointerCapture(event.pointerId);
      },{signal});
      frame.addEventListener('pointermove',event=>{
        const old=pointers.get(event.pointerId);
        if(!old)return;
        const next=[event.clientX,event.clientY], dx=next[0]-old[0],dy=next[1]-old[1];
        if(!moved&&pointers.size===1&&Math.hypot(dx,dy)<6)return;
        moved=true;
        if(pointers.size===2){
          const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)[1];
          const distance=point=>Math.hypot(point[0]-other[0],point[1]-other[1]);
          zoom=Math.max(1,Math.min(2.5,zoom*distance(next)/Math.max(1,distance(old))));
        }else{
          const scale=root.getBoundingClientRect().width/root.clientWidth;
          x+=dx/scale;y+=dy/scale;
        }
        pointers.set(event.pointerId,next);transform();
      },{signal});
      for (const type of ['pointerup','pointercancel','lostpointercapture']) {
        frame.addEventListener(type,event=>{
          const wasPinching = pointers.size === 2;
          // Keep pinch movement immediate and rasterize at the settled zoom.
          if (pointers.delete(event.pointerId) && wasPinching) scheduleCanvasPaint();
        },{signal});
      }
      frame.addEventListener('click',event=>{if(moved&&event.detail)event.stopPropagation();},{signal});
    }
    root.querySelector('.ff-st-zoom')?.addEventListener('click', event => {
      const key = event.target.closest('[data-zoom]')?.dataset.zoom;
      if (!key) return;
      event.stopPropagation();
      zoom = key === 'fit' ? 1 : Math.max(1, Math.min(2.5, zoom * (key === 'in' ? 1.25 : .8)));
      transform();
      scheduleCanvasPaint();
    }, {signal});
    const pick = event => {
      if (!interactive || !current) return null;
      return [...layer.querySelectorAll('button')].reverse().find(button => {
        const r = button.getBoundingClientRect(), x = (event.clientX-r.left)/r.width, y = (event.clientY-r.top)/r.height;
        return x>=0 && x<1 && y>=0 && y<1 && scene.hasPixel(current.sprites[button.dataset.sprite].sprite,x,y);
      });
    };
    // 선택한 업종의 건물과 색 필지가 지금 화면에서 차지하는 자리
    function selectedBox() {
      const picked = current.sprites.find(sprite => (sprite.town ?? sprite.id) === selectedId);
      if (!picked) return null;
      const group = current.sprites.filter(sprite => picked.town ? sprite.town === picked.town : sprite.zone === picked.zone);
      const view = camera?.state ?? {zoom: 1, x: 0, y: 0};
      const toX = value => frame.offsetLeft + frame.offsetWidth / 2 + view.x + (value - frame.offsetWidth / 2) * view.zoom;
      const toY = value => frame.offsetTop + frame.offsetHeight / 2 + view.y + (value - frame.offsetHeight / 2) * view.zoom;
      return {
        left: toX(Math.min(...group.map(s => Math.min(s.left, s.plot?.left ?? s.left)))),
        right: toX(Math.max(...group.map(s => Math.max(s.left + s.width, s.plot?.right ?? 0)))),
        top: toY(Math.min(...group.map(s => s.top))),
        bottom: toY(Math.max(...group.map(s => Math.max(s.top + s.height, s.plot?.bottom ?? 0)))),
      };
    }
    function safeArea() {
      const stage = root.closest('.ff-stage');
      const head = stage.querySelector('.ff-home-head'), acts = stage.querySelector('.acts');
      return {top: head ? head.offsetTop + head.querySelector('h1').offsetHeight + 8 : 8, bottom: acts ? acts.offsetTop - 18 : root.clientHeight - 12};
    }
    // 정보창은 색 필지 바로 아래에 붙어요. 아래 자리가 없으면 건물 위로 올려 필지를 가리지 않아요.
    function placeCard() {
      const card = root.querySelector('.vmembers');
      const box = card && selectedBox();
      if (!box) return;
      const safe = safeArea();
      const wide = card.offsetWidth;
      card.style.left = `${Math.max(10, Math.min(root.clientWidth - wide - 10, (box.left + box.right - wide) / 2))}px`;
      const below = box.bottom + 10, above = box.top - card.offsetHeight - 30;
      const top = below + card.offsetHeight <= safe.bottom + 1 || above < safe.top ? below : above;
      card.style.top = `${Math.max(safe.top, Math.min(safe.bottom - card.offsetHeight, top))}px`;
    }
    function renderHomeLabel() {
      const stock = current.sprites.filter(sprite => (sprite.town ?? sprite.id) === selectedId).sort((a, b) => a.top - b.top)[0];
      frame.toggleAttribute('data-focus', Boolean(stock));
      frame.querySelector('.vsel')?.remove();
      root.querySelector('.vmembers')?.remove();
      if (!stock) return;
      const {width, height} = current.fitted;
      const mid = 100 * (stock.left + stock.width / 2) / width;
      const top = 100 * Math.max(30, stock.top - 6) / height;
      // 어느 섹터를 눌러도 같은 창: 섹터 이름과 합계 비중, 그 섹터의 종목 목록
      const town = Boolean(stock.town);
      const peers = (town ? stock.members : current.sprites.filter(sprite => !sprite.town && sprite.zone === stock.zone)
        .map(({id, name, weight, change, qty}) => ({id, name, weight, change, qty}))).slice().sort((x, y) => y.weight - x.weight);
      const sum = peers.reduce((total, member) => total + member.weight, 0);
      const title = town ? stock.name : SEC[stock.sector];
      frame.insertAdjacentHTML('beforeend', `<button type="button" class="vsel" data-k="${esc(stock.town ?? stock.id)}" style="left:clamp(72px,${mid}%,calc(100% - 72px));top:${top}%">${esc(stock.name)}</button>`);
      const share = m => sum > 0 ? 100 * m.weight / sum : 0;
      const rows = peers.map(m => `<div class="own"><button type="button" class="own-i" data-a="held:${esc(m.id)}" aria-label="${esc(m.name)} 보유 종목에서 보기"><b>${esc(m.name)}</b>${m.qty ? `<small class="qty-tag">${Number(m.qty).toLocaleString()}주</small>` : ''}<span class="own-w"><i style="--w:${Math.max(4, share(m)).toFixed(0)}%"></i>${Math.round(share(m))}%</span></button><div class="own-b"><button type="button" class="ff-btn ff-btn--buy" data-a="quick:buy:${esc(m.id)}" aria-label="${esc(m.name)} 더 짓기">더 짓기</button><button type="button" class="ff-btn ff-btn--flat" data-a="quick:sell:${esc(m.id)}" aria-label="${esc(m.name)} 팔기">팔기</button></div></div>`).join('');
      root.insertAdjacentHTML('beforeend', `<section class="vmembers" style="--c:var(--sector-${stock.sector})" aria-label="${esc(title)} 종목"><header><i aria-hidden="true"></i><h3>${esc(title)}</h3><span>${Math.round(sum)}%</span></header><div class="vm-list">${rows}</div></section>`);
      // 아래에 더 있으면 하단에 화살표 표시
      const card = root.querySelector('.vmembers');
      const list = card.querySelector('.vm-list');
      placeCard();
      const more = () => card.toggleAttribute('data-more', list.scrollHeight - list.scrollTop - list.clientHeight > 4);
      list.addEventListener('scroll', more, {passive: true});
      requestAnimationFrame(more);
    }
    function selectHome(id) {
      if (!home || tutorial || !current || selectedId === id) return;
      selectedId = id;
      layer.querySelectorAll('button').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.k === id));
      });
      renderHomeLabel();
      // 정보창을 먼저 화면에 띄운 뒤 마을을 다시 칠해요. 바로 칠하면 칠하는 동안 안 눌린 것처럼 보여요.
      requestAnimationFrame(() => setTimeout(() => paintCanvas(true)));
    }
    function snapshot() {
      const {fitted, framing, sprites} = current;
      const scale = framing.zoom * fitted.scale;
      const css = frame.getBoundingClientRect().width / fitted.width;
      const {cellW, cellH, anchorX, anchorY, foot} = scene.ATLAS;
      return {
        camera: {...framing},
        buildings: sprites.map(stock => {
          const stage = damageState(-stock.change);
          const frame = scene.damageFrame(stock);
          const damaged = Boolean(frame?.image.naturalWidth);
          const [groundX, groundY] = stock.ground;
          return {
            id: stock.id, sector: stock.sector, level: stock.level, site: `${stock.block}:${stock.slot}`,
            depth: stock.u + stock.v, stage,
            kind: damaged ? 'damage-png' : stage === 'normal' ? 'atlas' : 'atlas-tint',
            url: damaged ? frame.path : atlas,
            sourceRect: [damaged ? 0 : stock.atlas * cellW, damaged ? 0 : (stock.level - 1) * cellH, cellW, cellH],
            groundAnchor: [anchorX, anchorY],
            anchorCss: [
              (fitted.x + framing.x * fitted.scale + groundX * scale) * css,
              (fitted.y + framing.y * fitted.scale + groundY * scale) * css,
            ],
            scale: scale * css * scene.FOOT / foot * (stock.size ?? 1),
          };
        }),
      };
    }

    function commitDamage(changes) {
      const update = stock => {
        stock.change = changes.get(stock.id);
        stock.damage = damageTint[damageState(-stock.change)];
      };
      stocks.forEach(update);
      if (!current) return;
      current.sprites.forEach((stock, index) => {
        update(stock);
        layer.querySelector(`[data-sprite="${index}"]`).dataset.damage = damageState(-stock.change);
        const tag = layer.querySelector(`[data-tag="${index}"]`);
        tag.hidden = stock.change == null || Boolean(stock.piece);
        tag.textContent = tag.hidden ? '' : sg(stock.change);
        tag.className = `vtag ${cl(stock.change)}`;
      });
      const stage = root.closest('.ff-stage');
      const view = camera?.state;
      if (layout === 'battle' && stage?.dataset.mode === 'adventure' && view
          && (view.zoom !== 1 || view.x || view.y) && changes.size) {
        const bounds = root.getBoundingClientRect();
        const chips = stage.querySelector('.scoutc').getBoundingClientRect();
        const clipped = Array.from(layer.querySelectorAll('.vtag:not([hidden])')).some(tag => {
          const badge = tag.getBoundingClientRect();
          return badge.top < chips.bottom + 4 || badge.left < bounds.left
            || badge.right > bounds.right || badge.bottom > bounds.bottom;
        });
        if (clipped) camera.fit();
      }
      ++generation;
      scene.paintReady(canvas, current, selectedId ? {buildingId: selectedId} : undefined);
    }

    async function prepareDamage(buildings) {
      const update = ++damageUpdate;
      const changes = new Map(buildings.map(b => [b.id, b.returnPercent]));
      await ready;
      await scene.preload(stocks.map(stock => ({...stock, change: changes.get(stock.id)})));
      return () => {
        if (signal.aborted || update !== damageUpdate) return false;
        ++damageUpdate;
        commitDamage(changes);
        return true;
      };
    }

    function resetDamage() {
      ++damageUpdate;
      commitDamage(new Map());
    }

    // 학습·전투 마을: 건물을 누르면 그 위에 업종과 종목 이름을 잠깐 띄워요. 같은 건물을 다시 누르거나 빈 곳을 누르면 닫혀요.
    let inspected;
    function clearInspect() {
      frame.querySelector('.vinfo')?.remove();
      layer.querySelector('[data-inspect][aria-expanded="true"]')?.setAttribute('aria-expanded','false');
    }
    // 정보창이 위쪽 이름표·업종 칸, 아래 카드·버튼, 화면 밖에 가려지면 지도를 옮겨 보여 줘요.
    // 지도 끝이라 더 못 옮기는 만큼은 정보창만 안쪽으로 밀어요.
    function revealInfo(info, sprite) {
      const view = camera?.state, stage = root.closest('.ff-stage');
      if (!view || !stage) return;
      const bounds = root.getBoundingClientRect(), scale = bounds.width / root.clientWidth;
      const covers = selector => [...stage.querySelectorAll(selector)]
        .map(element => element.getBoundingClientRect()).filter(rect => rect.height);
      const top = Math.max(8, ...covers('.ff-hud-title, .scoutc, .ff-raid-hud').map(rect => (rect.bottom - bounds.top) / scale + 6));
      const bottom = Math.min(root.clientHeight - 8, ...covers('.raid-actions, .raid-count, .battle-hand-row, .battle-preview-focus, .raid-result')
        .map(rect => (rect.top - bounds.top) / scale - 6));
      const toRoot = (value, offset, size, pan) => offset + size / 2 + pan + (value - size / 2) * view.zoom;
      const x = value => toRoot(value, frame.offsetLeft, frame.offsetWidth, view.x);
      const y = value => toRoot(value, frame.offsetTop, frame.offsetHeight, view.y);
      const half = info.offsetWidth * view.zoom / 2, height = info.offsetHeight * view.zoom;
      const mid = x(info.offsetLeft), foot = y(info.offsetTop);
      // 정보창과 함께 건물 몸통도 조금 보이게 해요.
      const body = Math.min(48, sprite.height * view.zoom * .6);
      const shift = (start, end, min, max) => start < min ? min - start : end > max ? Math.max(min - start, max - end) : 0;
      const dx = shift(mid - half, mid + half, 8, root.clientWidth - 8);
      const dy = shift(foot - height, foot + body, top, bottom);
      const [movedX, movedY] = camera.reveal(dx, dy);
      info.style.marginLeft = `${(dx - movedX) / view.zoom}px`;
      info.style.marginTop = `${(dy - movedY) / view.zoom}px`;
    }
    function inspect(event, tile) {
      if (!current || !inspectBuildings || layer.inert) return;
      const tiles = [...layer.querySelectorAll('[data-inspect]')].reverse();
      const hit = tile ?? tiles.find(tile => {
        const r = tile.getBoundingClientRect(), x = (event.clientX - r.left) / r.width, y = (event.clientY - r.top) / r.height;
        return x >= 0 && x < 1 && y >= 0 && y < 1 && scene.hasPixel(current.sprites[tile.dataset.sprite].sprite, x, y);
      });
      const shown = frame.querySelector('.vinfo');
      clearInspect();
      const sprite = hit && current.sprites[hit.dataset.sprite];
      if (!sprite || (shown && inspected === sprite.id)) { inspected = undefined; return Boolean(hit); }
      inspected = sprite.id;
      hit.setAttribute('aria-expanded','true');
      const many = sprite.town ? `${sprite.count}종목` : '';
      frame.insertAdjacentHTML('beforeend', `<p class="vinfo" role="status" style="--c:var(--sector-${sprite.sector});left:clamp(70px,${sprite.left + sprite.width / 2}px,calc(100% - 70px));top:${Math.max(36, sprite.top + sprite.height * .12)}px"><small><i aria-hidden="true"></i>${esc(SEC[sprite.sector] ?? '')}</small><b>${esc(sprite.town ? many : sprite.name)}</b></p>`);
      revealInfo(frame.querySelector('.vinfo'), sprite);
      return true;
    }

    return {ready, pick, selectHome, scene: snapshot, prepareDamage, resetDamage, inspect, clearInspect, repaint: () => paintCanvas(true)};
  }
  return {markup,mount};
}
