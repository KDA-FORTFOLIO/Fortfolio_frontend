import '../../../prototypes/gudgun/fortfolio/street/scene.js';
import atlas from '../../../prototypes/gudgun/fortfolio/street/village-buildings.png?url';
import tutorialHouse from '../../../prototypes/gudgun/fortfolio/street/house-yard-kiwoom.png?url';
import cars from '../../../prototypes/gudgun/fortfolio/street/cars.png?url';
import {cl, esc, sg} from '../display.ts';
import {SEC, groupOf} from '../data.js';
import {mountHomeCamera} from './home-camera.js';
import {ZONES, damageState, levelFor, lossOf} from './layout.js';

export const approvedAtlas = atlas;
export { tutorialHouse };
const scene = globalThis.KiwoomStreet;
const damageUrls = import.meta.glob('../../../docs/building-damage/frames/*/{minor,moderate,severe}.png', {eager:true,query:'?url',import:'default'});
const damageUrl = ({sector,level,damage}) => damageUrls[`../../../docs/building-damage/frames/${sector}-${level}/${damage}.png`];
scene.loadArt(atlas, cars, damageUrl, tutorialHouse);
export const approvedBounds = scene.BOUNDS;
const zone = sector => ({it:'tech', industrial:'industry'})[sector] ?? sector;
const damageTint = {normal:0, minor:1, moderate:2, severe:3};
// 건물 위 숫자: 전투에서는 약점(시장 평균보다 더 떨어진 %p), 약점이 없으면 '방어'(2026-12-10). 그 밖에는 가격 변화율이에요.
const tagOf = ({change, weak}) => weak == null ? {text: sg(change), cls: cl(change)}
  : weak >= 0.05 ? {text: sg(-weak) + 'p', cls: 'weak'} : {text: '방어', cls: 'shield'};
// 한 업종 종목이 많으면 여러 칸짜리 마을(town) 하나로 합쳐 그려요. 그 조각들은 자기 종목 id가 없어서
// 피해(가격 변화·약점)를 구성 종목 값을 비중대로 섞어 받고, 이름표는 뒷줄 가운데 조각 하나에만 달아요(2026-12-10).
const TAG_PIECE = 1;
const tagShown = ({change, piece}) => change != null && (!piece || piece.i === TAG_PIECE);
const valueFor = (stock, map) => {
  if (!map) return undefined;
  if (!stock.members) return map.get(stock.id);
  const known = stock.members.filter(member => map.get(member.id) != null);
  const weight = known.reduce((sum, member) => sum + member.weight, 0);
  return known.length ? known.reduce((sum, member) => sum + member.weight * map.get(member.id), 0) / (weight || 1) : undefined;
};
const MIN_PIXEL_RATIO = 1.7;
const artImage = Object.assign(new Image(), {src: atlas});        // 무너짐 연출이 건물 한 채를 옮겨 그릴 때 써요
const houseImage = Object.assign(new Image(), {src: tutorialHouse}); // 튜토리얼 집(굳건주식)이 지어지는 연출에 써요
const HOUSE_GROUND = [194 / 388, 198 / 295];                         // 집 그림(388×295)에서 땅에 닿는 점(scene.js HOUSE.ax·ay)
const MAX_CANVAS_EDGE = 2200;

/** @param {{holdings: {id:string,name:string,sector:string,value:number,change?:number,level?:number}[], cash:number, interactive?:boolean, seats?:string[], layout?:string, tutorial?:boolean, preview?:{id:string,name:string,sector:string,value:number}}} input */
export function districtStreet({holdings, cash, interactive, seats, layout = 'home', tutorial = false, preview}) {
  const total = holdings.reduce((sum, item) => sum + item.value, 0);
  const makeStock = item => {
    const sector = Object.hasOwn(ZONES, item.sector) ? item.sector : 'industrial';
    return {...item, sector, sectorName: SEC[sector], weight: 100 * item.value / (total || 1), zone: zone(sector),
      atlas: ZONES[sector].atlas, house: item.id === 'gk', level: item.level ?? levelFor(item.value),
      loss: lossOf(item), damage: damageTint[damageState(lossOf(item))]};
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
    // 무너짐 연출 판: 캔버스 바로 위, 건물 단추·가격표 아래. 마을을 다시 배치해도(layer.innerHTML) 지워지지 않아요
    const collapseLayer = document.createElement('div');
    collapseLayer.className = 'district-collapse';
    collapseLayer.setAttribute('aria-hidden', 'true');
    canvas.after(collapseLayer);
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
        const {left,top,width,height,id,name,block,slot,level,town,piece,members} = sprite;
        const tagged = tagShown(sprite);
        const label = tagged ? tagOf(sprite) : null;
        const attributes = `class="ff-vt" data-k="${esc(town ?? id)}"${members ? ` data-members="${esc(members.map(member => member.id).join(' '))}"` : ''}${piece?.i ? ' tabindex="-1"' : ''} data-site="${esc(block)}:${slot}" data-level="${level}" data-damage="${damageState(lossOf(sprite))}" data-sprite="${i}"${sprite.id === plan.previewSprite ? ' data-preview' : ''} aria-label="${esc(name)}" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px"`;
        const tag=`<span class="vtag ${label?.cls ?? ''}" data-tag="${i}" style="--n:${i};left:${left+width/2}px;top:${top}px" ${tagged?'':'hidden'}>${label?.text ?? ''}</span>`;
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
    // 주문 화면: 주문 창(차트 등)이 나중에 커지면 '주문 후' 이름표가 올라가요. 그때 건물을 이름표 위로 다시 맞춰요.
    const cover = layout === 'product-preview' && root.closest('.ff-stage')?.querySelector('.ff-order-preview-label');
    if (cover) {
      let coverTop = cover.offsetTop;
      const follow = new ResizeObserver(() => {
        if (!cover.isConnected || cover.offsetTop === coverTop) return;
        coverTop = cover.offsetTop;
        layoutDistrict();
      });
      for (const part of cover.parentElement.children) follow.observe(part);
      signal.addEventListener('abort', () => follow.disconnect(), {once: true});
    }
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
      const bounds = root.getBoundingClientRect(), scale = bounds.width / root.clientWidth || 1;
      return {
        top: head ? (head.getBoundingClientRect().bottom - bounds.top) / scale + 8 : 8,
        bottom: acts ? (acts.getBoundingClientRect().top - bounds.top) / scale - 18 : root.clientHeight - 12,
      };
    }
    // 필지 아래나 위에 붙이고, 두 자리 모두 화면 조작부와 겹치면 선택할 때 지도를 옮겨요.
    function placeCard(recenter = false) {
      const card = root.querySelector('.vmembers');
      const box = card && selectedBox();
      if (!box) return;
      const safe = safeArea();
      card.style.setProperty('--vm-area', `${Math.max(0, safe.bottom - safe.top)}px`);
      const wide = card.offsetWidth;
      card.style.left = `${Math.max(10, Math.min(root.clientWidth - wide - 10, (box.left + box.right - wide) / 2))}px`;
      const lastTop = safe.bottom - card.offsetHeight;
      const below = box.bottom + 10, above = box.top - card.offsetHeight - 30;
      const fit = y => Math.max(safe.top, Math.min(lastTop, y));
      const belowShift = fit(below) - below, aboveShift = fit(above) - above;
      const useBelow = Math.abs(belowShift) <= Math.abs(aboveShift);
      const shift = useBelow ? belowShift : aboveShift;
      if (recenter && shift && camera) {
        camera.reveal(0, shift);
      } else {
        card.style.top = `${fit(useBelow ? below : above)}px`;
      }
    }
    function renderHomeLabel(recenter = false) {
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
      const rows = peers.map(m => `<div class="own"><button type="button" class="own-i" data-a="held:${esc(m.id)}" aria-label="${esc(m.name)} 보유 종목에서 보기"><b>${esc(m.name)}</b>${m.qty ? `<small class="qty-tag">${Number(m.qty).toLocaleString()}주</small>` : ''}<span class="own-w"><i style="--w:${Math.max(4, share(m)).toFixed(0)}%"></i>${Math.round(share(m))}%</span>${groupOf(m.name) ? `<small class="own-g">${esc(groupOf(m.name))}</small>` : ''}</button><div class="own-b"><button type="button" class="ff-btn ff-btn--buy" data-a="quick:buy:${esc(m.id)}" aria-label="${esc(m.name)} 더 짓기">더 짓기</button><button type="button" class="ff-btn ff-btn--flat" data-a="quick:sell:${esc(m.id)}" aria-label="${esc(m.name)} 팔기">팔기</button></div></div>`).join('');
      root.insertAdjacentHTML('beforeend', `<section class="vmembers" style="--c:var(--sector-${stock.sector})" aria-label="${esc(title)} 종목"><header><i aria-hidden="true"></i><h3>${esc(title)}</h3><span>${Math.round(sum)}%</span></header><div class="vm-list">${rows}</div></section>`);
      // 아래에 더 있으면 하단에 화살표 표시
      const card = root.querySelector('.vmembers');
      const list = card.querySelector('.vm-list');
      placeCard(recenter);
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
      renderHomeLabel(true);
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
          const stage = damageState(lossOf(stock));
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

    // ── 무너짐: 건물 그림은 모두 캔버스 한 장에 그려져 있어서, 맞은 건물의 '지금 모습'을 그 자리에 잠깐 덧그려 두고
    //    아래 캔버스는 바로 새 파손 그림으로 바꿔요. 덧그린 건물이 번쩍·움찔한 뒤 흔들리며 주저앉아 사라지면 무너진 건물이 드러나요.
    //    흙먼지가 밑동에서 피어올라 바뀌는 순간을 가려 줘요.
    function buildingCopy(stock, {house = false} = {}) {
      if (stock.house) return house ? houseCopy(stock) : null;        // 튜토리얼 집은 아틀라스 칸이 아니라서 무너짐에서는 건너뛰어요
      const {cellW, cellH, anchorX, anchorY} = scene.ATLAS, {sx, sy, sw, sh} = stock.sprite;
      const kx = stock.width / sw, ky = stock.height / sh, ox = sx % cellW, oy = sy % cellH;
      const frameArt = scene.damageFrame(stock)?.image;                // 이미 파손된 건물은 그 파손 그림에서 시작해요
      const img = frameArt?.naturalWidth ? frameArt : artImage;
      if (!img.naturalWidth) return null;
      const box = {left: stock.left - ox * kx, top: stock.top - oy * ky, width: cellW * kx, height: cellH * ky};
      const copy = document.createElement('canvas'), ratio = Math.min(3, (window.devicePixelRatio || 1) * 1.5);
      copy.width = Math.max(1, Math.round(box.width * ratio));
      copy.height = Math.max(1, Math.round(box.height * ratio));
      const g = copy.getContext('2d');
      if (img === frameArt) g.drawImage(img, 0, 0, copy.width, copy.height);
      else g.drawImage(img, sx - ox, sy - oy, cellW, cellH, 0, 0, copy.width, copy.height);
      Object.assign(copy.style, {left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
        transformOrigin: `${anchorX / cellW * 100}% ${anchorY / cellH * 100}%`});
      return {copy, box, ground: [box.left + anchorX / cellW * box.width, box.top + anchorY / cellH * box.height]};
    }
    // 튜토리얼 집은 그림 한 장이라 그 자리(스프라이트 칸)에 그대로 옮겨 그려요.
    function houseCopy(stock) {
      if (!houseImage.naturalWidth) return null;
      const box = {left: stock.left, top: stock.top, width: stock.width, height: stock.height};
      const copy = document.createElement('canvas'), ratio = Math.min(3, (window.devicePixelRatio || 1) * 1.5);
      copy.width = Math.max(1, Math.round(box.width * ratio));
      copy.height = Math.max(1, Math.round(box.height * ratio));
      copy.getContext('2d').drawImage(houseImage, 0, 0, copy.width, copy.height);
      Object.assign(copy.style, {left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
        transformOrigin: `${HOUSE_GROUND[0] * 100}% ${HOUSE_GROUND[1] * 100}%`});
      return {copy, box, ground: [box.left + HOUSE_GROUND[0] * box.width, box.top + HOUSE_GROUND[1] * box.height]};
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const rnd = (a, b) => a + Math.random() * (b - a);
    function crumble({copy, box, ground}, stage, color, soft) {
      collapseLayer.append(copy);
      if (soft) {                                                      // 맞지 않고 조금만 내린 건물: 부드럽게 바뀌기만 해요
        copy.animate([{opacity: 1}, {opacity: 0}], {duration: 450, easing: 'ease-in', fill: 'forwards'}).finished.then(() => copy.remove(), () => copy.remove());
        return;
      }
      const big = {severe: 1, moderate: .65, minor: .3}[stage] ?? .3, lean = rnd(-1, 1) * 3 * big, ms = 700 + 450 * big;
      copy.animate([
        {transform: 'none', filter: 'brightness(1)', opacity: 1},
        {transform: 'scale(1.05, .9)', filter: `brightness(2.3) drop-shadow(0 0 6px ${color})`, opacity: 1, offset: .08},   // 맞는 순간 번쩍·움찔
        {transform: 'translateX(-2px) scale(.98, 1.03)', filter: `brightness(1.3) drop-shadow(0 0 3px ${color})`, opacity: 1, offset: .17},
        {transform: 'translateX(2px)', filter: 'brightness(1)', opacity: 1, offset: .25},
        {transform: 'translateX(-1.5px)', filter: 'brightness(1)', opacity: 1, offset: .33},
        {transform: `translate(1px, ${2 * big}%) rotate(${lean * .4}deg) scaleY(${1 - .06 * big})`, filter: 'brightness(.95)', opacity: .95, offset: .48},   // 흔들리다
        {transform: `translate(0, ${10 * big}%) rotate(${lean}deg) scaleY(${1 - .32 * big})`, filter: 'brightness(.85)', opacity: 0},                    // 주저앉으며 사라져요
      ], {duration: ms, easing: 'cubic-bezier(.45, 0, .75, 1)', fill: 'forwards'}).finished.then(() => copy.remove(), () => copy.remove());
      const size = box.width * (.32 + .18 * big), puffs = Math.round(5 + 6 * big);
      for (let i = 0; i < puffs; i++) {                                // 흙먼지: 무너지기 시작할 때 밑동에서 옆으로 퍼지며 피어올라요
        const dust = document.createElement('i'), an = rnd(-Math.PI, 0) * .9 - .15, d = size * rnd(.5, 1.2);
        dust.className = 'district-dust';
        Object.assign(dust.style, {left: `${ground[0] + rnd(-.18, .18) * box.width}px`, top: `${ground[1] - rnd(0, .12) * box.height}px`, width: `${size}px`, height: `${size}px`});
        collapseLayer.append(dust);
        dust.animate([
          {transform: 'translate(-50%, -50%) scale(.3)', opacity: 0},
          {transform: 'translate(-50%, -50%) scale(.75)', opacity: .9, offset: .18},
          {transform: `translate(calc(-50% + ${Math.cos(an) * d}px), calc(-50% + ${Math.sin(an) * d * .45 - size * .25}px)) scale(${1.4 + big * .6})`, opacity: 0},
        ], {duration: rnd(900, 1300) + 300 * big, delay: ms * .3 + rnd(0, 140), easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards'}).finished.then(() => dust.remove(), () => dust.remove());
      }
      for (let i = 0; i < Math.round(6 * big); i++) {                  // 크게 무너질 때는 조각이 튀었다 떨어져요
        const chip = document.createElement('b'), dx = rnd(-.45, .45) * box.width, up = rnd(.08, .2) * box.height, w = rnd(2, 4);
        chip.className = 'district-chip';
        Object.assign(chip.style, {left: `${ground[0]}px`, top: `${ground[1] - box.height * rnd(.15, .4)}px`, width: `${w}px`, height: `${w * .7}px`});
        collapseLayer.append(chip);
        chip.animate([
          {transform: 'translate(0, 0) rotate(0deg)', opacity: 1},
          {transform: `translate(${dx * .5}px, ${-up}px) rotate(${rnd(-200, 200)}deg)`, opacity: 1, offset: .35},
          {transform: `translate(${dx}px, ${box.height * .3}px) rotate(${rnd(-400, 400)}deg)`, opacity: 0},
        ], {duration: rnd(600, 850), delay: ms * .3, easing: 'ease-in', fill: 'backwards'}).finished.then(() => chip.remove(), () => chip.remove());
      }
    }

    // changes: 건물별 가격 변화율, weaks: 전투의 약점(%p, 없으면 가격 변화율로 그려요)
    function commitDamage(changes, {weaks, animate = [], soft = [], color = '#fff'} = {}) {
      const moving = [];
      if (current && !still.matches && (animate.length || soft.length)) {
        current.sprites.forEach(stock => {
          // 묶음 마을은 구성 종목이 맞아도 움직여요. 맞은 종목(animate)이 있으면 그쪽이 먼저예요.
          const ids = [stock.id, stock.town, ...(stock.members?.map(member => member.id) ?? [])];
          const key = ids.find(k => k != null && animate.includes(k)) ?? ids.find(k => k != null && soft.includes(k));
          if (key == null) return;
          const next = damageState(lossOf({change: valueFor(stock, changes), weak: valueFor(stock, weaks)}));
          // 모습이 그대로면 건너뛰어요. 묶음 마을은 종목마다 맞아서, 모습이 바뀔 때만 한 번 무너져요
          if ((soft.includes(key) || stock.members) && next === damageState(lossOf(stock))) return;
          const made = buildingCopy(stock);
          if (made) moving.push([made, next, soft.includes(key) && !animate.includes(key)]);
        });
      }
      const update = stock => {
        stock.change = valueFor(stock, changes);
        stock.weak = valueFor(stock, weaks);
        stock.loss = lossOf(stock);
        stock.damage = damageTint[damageState(stock.loss)];
      };
      stocks.forEach(update);
      if (!current) return;
      current.sprites.forEach((stock, index) => {
        update(stock);
        layer.querySelector(`[data-sprite="${index}"]`).dataset.damage = damageState(stock.loss);
        const tag = layer.querySelector(`[data-tag="${index}"]`);
        tag.hidden = !tagShown(stock);
        const shown = tag.hidden ? null : tagOf(stock);
        tag.textContent = shown?.text ?? '';
        tag.className = `vtag ${shown?.cls ?? ''}`;
      });
      const stage = root.closest('.ff-stage');
      const view = camera?.state;
      if (layout === 'battle' && stage?.dataset.mode === 'adventure' && view
          && (view.zoom !== 1 || view.x || view.y) && changes.size) {
        const bounds = root.getBoundingClientRect();
        // 모험 화면 위쪽은 업종 칩(.scoutc) 대신 마을 패널(.ff-raid-hud)이에요. 둘 다 없으면 거리 위 끝까지 봐요.
        const topBottom = stage.querySelector('.scoutc, .ff-raid-hud')?.getBoundingClientRect().bottom ?? bounds.top;
        const clipped = Array.from(layer.querySelectorAll('.vtag:not([hidden])')).some(tag => {
          const badge = tag.getBoundingClientRect();
          return badge.top < topBottom + 4 || badge.left < bounds.left
            || badge.right > bounds.right || badge.bottom > bounds.bottom;
        });
        if (clipped) camera.fit();
      }
      ++generation;
      scene.paintReady(canvas, current, selectedId ? {buildingId: selectedId} : undefined);
      moving.forEach(([made, stage, gentle]) => crumble(made, stage, color, gentle));
    }

    // 처음 산 종목: 마을의 빈 필지에 비계가 서고, 건물이 아래층부터 한 층씩 올라간 뒤 흙먼지가 걷혀요.
    // 건물은 캔버스에서 잠깐 빼 두고(빈 필지), 무너짐 연출과 같은 판 위에 그 건물 그림을 덧그려 올려요.
    async function construct(id) {
      await ready;
      if (!current || signal.aborted || still.matches) return;
      const stock = current.sprites.find(sprite => sprite.id === id);
      if (!stock || stock.building) return;
      const art = stock.house ? houseImage : artImage;
      if (!art.naturalWidth) await art.decode().catch(() => {});
      const made = buildingCopy(stock, {house: true});
      if (!made || signal.aborted) return;
      const {copy, box, ground} = made;
      const repaint = () => { ++generation; scene.paintReady(canvas, current, selectedId ? {buildingId: selectedId} : undefined); };
      stock.building = true;
      repaint();
      // 홈 지도가 화면보다 넓어서 새 건물이 밖에 있으면 보이게 옮겨요.
      const view = camera?.state;
      if (view) {
        const toRoot = (value, offset, size, pan) => offset + size / 2 + pan + (value - size / 2) * view.zoom;
        const mx = toRoot(stock.left + stock.width / 2, frame.offsetLeft, frame.offsetWidth, view.x);
        const my = toRoot(stock.top + stock.height / 2, frame.offsetTop, frame.offsetHeight, view.y);
        camera.reveal(root.clientWidth / 2 - mx, root.clientHeight * .4 - my);
      }
      const pct = value => `${Math.max(0, Math.min(100, (value - box.top) / box.height * 100))}%`;
      const from = pct(ground[1]), to = pct(stock.top - 2);
      const scaffold = document.createElement('i');
      scaffold.className = 'district-scaffold';
      Object.assign(scaffold.style, {left: `${stock.left + stock.width * .1}px`, top: `${stock.top}px`, width: `${stock.width * .8}px`, height: `${ground[1] - stock.top}px`});
      const site = document.createElement('i');
      site.className = 'district-site';
      Object.assign(site.style, {left: `${ground[0]}px`, top: `${ground[1]}px`, width: `${stock.width * .9}px`});
      collapseLayer.append(site, scaffold, copy);
      const floors = Math.max(3, Math.min(8, Math.round(stock.height / 18)));
      const done = [
        site.animate([{opacity: 0, transform: 'translate(-50%, -50%) scale(.6)'}, {opacity: 1, transform: 'translate(-50%, -50%)', offset: .15}, {opacity: 1, transform: 'translate(-50%, -50%)', offset: .85}, {opacity: 0, transform: 'translate(-50%, -50%)'}],
          {duration: 2600, easing: 'ease-out', fill: 'forwards'}).finished,
        scaffold.animate([{clipPath: 'inset(100% 0 0 0)', opacity: 1}, {clipPath: 'inset(0 0 0 0)', opacity: 1, offset: .25}, {clipPath: 'inset(0 0 0 0)', opacity: 1, offset: .8}, {clipPath: 'inset(0 0 0 0)', opacity: 0}],
          {duration: 2400, delay: 150, easing: 'ease-out', fill: 'both'}).finished,
        copy.animate([{clipPath: `inset(${from} 0 0 0)`}, {clipPath: `inset(${to} 0 0 0)`}],
          {duration: 1400, delay: 650, easing: `steps(${floors}, end)`, fill: 'both'}).finished,
        copy.animate([{transform: 'none'}, {transform: 'scale(1.04, .96)', offset: .4}, {transform: 'none'}],
          {duration: 320, delay: 2050, easing: 'ease-out'}).finished,
      ];
      const size = stock.width * .5;
      for (let i = 0; i < 10; i++) {                                   // 다 지으면 밑동에서 흙먼지가 퍼지며 걷혀요
        const dust = document.createElement('i'), an = rnd(-Math.PI, 0) * .9 - .15, d = size * rnd(.6, 1.3);
        dust.className = 'district-dust';
        Object.assign(dust.style, {left: `${ground[0] + rnd(-.25, .25) * stock.width}px`, top: `${ground[1] - rnd(0, .06) * stock.height}px`, width: `${size}px`, height: `${size}px`});
        collapseLayer.append(dust);
        done.push(dust.animate([
          {transform: 'translate(-50%, -50%) scale(.3)', opacity: 0},
          {transform: 'translate(-50%, -50%) scale(.8)', opacity: .9, offset: .2},
          {transform: `translate(calc(-50% + ${Math.cos(an) * d}px), calc(-50% + ${Math.sin(an) * d * .45 - size * .2}px)) scale(1.6)`, opacity: 0},
        ], {duration: rnd(1000, 1400), delay: 1900 + rnd(0, 200), easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards'}).finished.then(() => dust.remove(), () => dust.remove()));
      }
      await Promise.allSettled(done);
      stock.building = false;
      [site, scaffold, copy].forEach(node => node.remove());
      if (!signal.aborted) repaint();
    }

    async function prepareDamage(buildings) {
      const update = ++damageUpdate;
      const changes = new Map(buildings.map(b => [b.id, b.returnPercent]));
      const weaks = buildings.some(b => b.weakPercent != null) ? new Map(buildings.map(b => [b.id, b.weakPercent])) : undefined;
      await ready;
      await scene.preload(stocks.map(stock => {
        const next = {change: changes.get(stock.id), weak: weaks?.get(stock.id)};
        return {...stock, ...next, loss: lossOf(next)};
      }));
      const shown = new Set();
      const reveal = () => {
        if (signal.aborted || update !== damageUpdate) return false;
        ++damageUpdate;
        commitDamage(changes, {weaks, soft: [...changes.keys()].filter(id => !shown.has(id))});   // 맞지 않은 건물은 부드럽게 바꿔요
        return true;
      };
      // 공격 연출이 이 건물에 닿은 순간: 그 건물만 먼저 무너져요. 나머지는 지금 모습 그대로 둬요
      reveal.hit = (id, color) => {
        if (signal.aborted || update !== damageUpdate || shown.has(id) || !changes.has(id)) return;
        shown.add(id);
        const now = new Map(stocks.filter(stock => stock.change != null).map(stock => [stock.id, stock.change]));
        shown.forEach(key => now.set(key, changes.get(key)));
        const nowWeak = weaks && new Map(stocks.filter(stock => stock.weak != null).map(stock => [stock.id, stock.weak]));
        shown.forEach(key => nowWeak?.set(key, weaks.get(key)));
        commitDamage(now, {weaks: nowWeak, animate: [id], color});
      };
      return reveal;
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
      frame.insertAdjacentHTML('beforeend', `<p class="vinfo" role="status" style="--c:var(--sector-${sprite.sector});left:clamp(70px,${sprite.left + sprite.width / 2}px,calc(100% - 70px));top:${Math.max(36, sprite.top + sprite.height * .12)}px"><small><i aria-hidden="true"></i>${esc(SEC[sprite.sector] ?? '')}${!sprite.town && groupOf(sprite.name) ? `<em>· ${esc(groupOf(sprite.name))}</em>` : ''}</small><b>${esc(sprite.town ? many : sprite.name)}</b></p>`);
      revealInfo(frame.querySelector('.vinfo'), sprite);
      return true;
    }

    return {ready, pick, selectHome, scene: snapshot, prepareDamage, resetDamage, construct, inspect, clearInspect, repaint: () => paintCanvas(true)};
  }
  return {markup,mount};
}
