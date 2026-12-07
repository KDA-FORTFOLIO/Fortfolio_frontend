// 성장 연출: 랭킹(티어)이 오르내리거나 건물이 커지고 작아질 때 보여 줘요.
// 마을 화면을 그릴 때마다 지금 상태를 지난번 저장한 상태와 비교해서, 달라진 것만 한 번씩 재생해요.
// 처음 들어온 사람은 비교할 기록이 없으니 저장만 해요. 마을 코드는 건드리지 않고 건물 버튼(.ff-vt[data-k])만 읽어요.
import './progress.css';

// 티어 순서(낮은 → 높은). 시제품의 '영웅'과 서버의 '마스터'를 같은 칸으로 봐요
const ORDER = ['브론즈', '실버', '골드', '플래티넘', '다이아몬드', '마스터'];
const rankOf = label => (label === '영웅' ? 5 : ORDER.indexOf(label));
const COLOR = {
  브론즈: ['#f3c29a', '#c47a45', '#7d4520'], 실버: ['#ffffff', '#c3ccd8', '#7c8798'],
  골드: ['#fff3b0', '#f5b93a', '#b06d0a'], 플래티넘: ['#e9fffb', '#7fdcd0', '#2c8f86'],
  다이아몬드: ['#eef5ff', '#8fb6ff', '#3f5fd6'], 마스터: ['#fbe9ff', '#d58bff', '#7a2fb8'], 영웅: ['#fbe9ff', '#d58bff', '#7a2fb8'],
};
const COOLDOWN = 60_000;     // 시세가 경계에서 오르내릴 때 같은 연출이 반복되지 않게, 1분 안에 또 바뀌면 조용히 반영해요

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let playing = null;          // 지금 재생 중인 연출(겹치지 않게)

/**
 * 마을 화면을 그린 뒤 불러요.
 * @param {{ key: string, tier: string, stage: () => HTMLElement | null, name?: (id: string) => string }} input
 *   key: 저장 키(계정별), tier: 지금 티어 이름, stage: 마을 영역(.ff-stage), name: 건물 id → 종목 이름
 */
export function checkProgress({ key, tier, stage, name = id => id }) {
  const root = stage();
  const buttons = root ? [...root.querySelectorAll('.ff-vt[data-k]')] : [];
  const now = Date.now();
  const levels = Object.fromEntries(buttons.map(b => [b.dataset.k, +b.dataset.level || 1]));
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { saved = null; }
  const next = { tier, tierAt: saved?.tierAt || 0, b: {} };
  for (const [id, level] of Object.entries(levels)) next.b[id] = { level, at: saved?.b?.[id]?.at || 0 };

  const events = [];
  if (saved) {
    const was = rankOf(saved.tier), is = rankOf(tier);
    if (was >= 0 && is >= 0 && was !== is) {
      if (now - (saved.tierAt || 0) > COOLDOWN) events.push({ kind: 'rank', up: is > was, from: saved.tier, to: tier });
      next.tierAt = now;
    }
    for (const [id, level] of Object.entries(levels)) {
      const old = saved.b?.[id];
      if (!old) { events.push({ kind: 'building', id, dir: 'new', level, name: name(id) }); next.b[id].at = now; continue; }
      if (old.level === level) continue;
      if (now - (old.at || 0) > COOLDOWN) events.push({ kind: 'building', id, dir: level > old.level ? 'up' : 'down', from: old.level, level, name: name(id) });
      next.b[id].at = now;
    }
  }
  try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* 저장 못 해도 연출만 빠져요 */ }
  if (events.length) play(stage, events);
  return events;
}

/** 연출을 재생해요. 건물 먼저(동시에), 그다음 랭킹. 개발 중 미리보기에서도 이걸 직접 불러요 */
export function play(stage, events) {
  playing?.stop();
  const buildings = events.filter(e => e.kind === 'building');
  const rank = events.find(e => e.kind === 'rank');
  let stopped = false, street, card;
  const run = (async () => {
    if (buildings.length) {
      street = streetFx(stage, buildings);
      await wait(rank ? 1700 : 0);
    }
    if (rank && !stopped) card = rankCard(stage, rank);
  })();
  playing = { stop() { stopped = true; street?.stop(); card?.close(); } };
  return run;
}
const wait = ms => new Promise(r => setTimeout(r, ms));

// 개발 서버에서만: 콘솔이나 미리보기에서 연출을 바로 볼 수 있게 열어 둬요. 배포 빌드에는 없어요
// 예) __ffProgress.rank('브론즈', '실버')   __ffProgress.building('ss', 'up')
if (import.meta.env?.DEV) {
  const stage = () => document.querySelector('.ff-stage');
  const buildingName = (stage, id) => { const el = stage()?.querySelector(`.ff-vt[data-k="${CSS.escape(id)}"]`); return el?.dataset.v || el?.getAttribute('aria-label') || id; };
  window.__ffProgress = {
    rank: (from, to) => play(stage, [{ kind: 'rank', up: rankOf(to) > rankOf(from), from, to }]),
    building: (id, dir = 'up', level = dir === 'down' ? 1 : 3) => play(stage, [{ kind: 'building', id, dir, level,
      name: buildingName(stage, id) }]),
    play: events => play(stage, events),
  };
}

// ── 랭킹 카드: 마을 위로 큰 배지가 떨어지고, 오르면 빛줄기와 꽃가루, 내리면 금이 가고 회색 비
function rankCard(stage, { up, from, to }) {
  const host = stage()?.closest('.ff-phone') || document.body;
  const [hi, mid, lo] = COLOR[to] || COLOR.브론즈;
  const [fhi, fmid, flo] = COLOR[from] || COLOR.브론즈;
  const el = document.createElement('div');
  el.className = `ff-rank ${up ? 'is-up' : 'is-down'}${host === document.body ? ' is-fixed' : ''}${reduced() ? ' is-still' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', up ? `${to} 승급` : `${to}로 내려감`);
  el.style.cssText = `--hi:${hi};--mid:${mid};--lo:${lo};--fhi:${fhi};--fmid:${fmid};--flo:${flo}`;
  el.innerHTML = `
    <canvas aria-hidden="true"></canvas>
    <div class="ff-rank-rays" aria-hidden="true"></div>
    <div class="ff-rank-body">
      <div class="ff-rank-badges" aria-hidden="true">
        <span class="ff-rank-old"><i>${esc(from)}</i></span>
        <span class="ff-rank-arrow">${up ? '▲' : '▼'}</span>
        <span class="ff-rank-new"><i>${esc(to)}</i><b class="ff-rank-shine"></b><b class="ff-rank-crack"></b></span>
      </div>
      <h2 aria-live="polite">${up ? `${esc(to)} 승급!` : `${esc(to)}로 내려갔어요`}</h2>
      <p>${up ? '랭킹이 올랐어요. 마을이 한 단계 성장했어요.' : '괜찮아요. 마을을 다시 키우면 금방 올라가요.'}</p>
      <div class="ff-rank-km"><img src="${new URL(`../img/pose-${up ? 'cheer' : 'sad'}.png`, import.meta.url).href}" data-pose="${up ? 'cheer' : 'sad'}" alt=""></div>
      <button type="button" class="ff-btn ff-btn--pri">${up ? '좋아요' : '다시 해 볼게요'}</button>
    </div>`;
  host.appendChild(el);
  const canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d');
  let raf = 0, last = 0, closed = false;
  const parts = [];
  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = el.clientWidth * dpr; canvas.height = el.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  const W = () => el.clientWidth, H = () => el.clientHeight;
  // 배지가 착지하는 순간 꽃가루(오름) / 회색 빗방울과 조각(내림)
  const burst = () => {
    const cx = W() / 2, cy = H() * 0.33;
    const colors = up ? [hi, mid, '#ff6fb5', '#6fd3ff', '#ffe066', '#ffffff'] : ['#9aa3b5', '#7c8597', '#c3c9d4'];
    for (let i = 0; i < (up ? 140 : 26); i++) {
      const a = up ? rnd(-Math.PI, 0) : rnd(0.2, Math.PI - 0.2), sp = up ? rnd(3, 11) : rnd(1, 3);
      parts.push({ x: cx + rnd(-20, 20), y: cy + rnd(-10, 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (up ? 2 : 0),
        w: up ? rnd(5, 9) : rnd(3, 6), h: up ? rnd(8, 14) : rnd(3, 6), r: rnd(0, 6), vr: rnd(-0.3, 0.3),
        c: colors[i % colors.length], life: up ? rnd(2400, 3600) : rnd(1400, 2200), t: 0, shard: !up });
    }
  };
  let rain = 0;
  function frame(now) {
    if (closed) return;
    const dt = Math.min(50, now - (last || now)); last = now;
    ctx.clearRect(0, 0, W(), H());
    if (!up) {                                   // 내림: 가는 회색 비
      rain += dt;
      while (rain > 28) { rain -= 28; parts.push({ x: rnd(0, W()), y: -10, vx: -0.6, vy: rnd(7, 10), w: 1.2, h: rnd(10, 18), r: 0.08, vr: 0, c: 'rgba(190,200,220,.45)', life: 1600, t: 0, drop: true }); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t > p.life || p.y > H() + 20) { parts.splice(i, 1); continue; }
      const k = dt / 16;
      if (!p.drop) { p.vy += 0.22 * k; p.vx *= 0.99; p.r += p.vr * k; }
      p.x += p.vx * k; p.y += p.vy * k;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (p.life - p.t) / 500);
      ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      if (p.shard) { ctx.beginPath(); ctx.moveTo(-p.w, -p.h / 2); ctx.lineTo(p.w, 0); ctx.lineTo(-p.w / 3, p.h); ctx.closePath(); ctx.fill(); }
      else if (p.drop) ctx.fillRect(0, 0, p.w, p.h);
      else { ctx.scale(1, Math.cos(p.t / 90)); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }   // 꽃가루가 뒤집히며 반짝여요
      ctx.restore();
    }
    raf = requestAnimationFrame(frame);
  }
  const landing = setTimeout(burst, reduced() ? 0 : 620);
  if (!reduced()) raf = requestAnimationFrame(frame);
  const button = el.querySelector('button');
  setTimeout(() => button.focus({ preventScroll: true }), 50);
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(landing); clearTimeout(auto);
    cancelAnimationFrame(raf);
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), reduced() ? 0 : 260);
  }
  const auto = setTimeout(close, 7000);
  button.addEventListener('click', close);
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return { close };
}

// ── 건물 연출: 커지면 금빛 기둥·반짝이·땅 고리, 작아지면 먼지·부스러기·흔들림, 새 건물은 공사 먼지와 반짝이
function streetFx(stage, events) {
  const layer = document.createElement('div');
  layer.className = 'ff-pfx';
  layer.innerHTML = '<canvas aria-hidden="true"></canvas><div class="ff-pfx-tags" aria-live="polite"></div>';
  document.body.appendChild(layer);
  const canvas = layer.querySelector('canvas'), ctx = canvas.getContext('2d'), tags = layer.querySelector('.ff-pfx-tags');
  let box = { x: 0, y: 0, w: 1, h: 1 }, raf = 0, last = 0, t = 0, stopped = false;
  const parts = [];
  const still = reduced();
  function sync() {
    const el = stage();
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.left !== box.x || r.top !== box.y || r.width !== box.w || r.height !== box.h) {
      box = { x: r.left, y: r.top, w: r.width, h: r.height };
      Object.assign(layer.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = r.width * dpr; canvas.height = r.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return true;
  }
  // 건물 버튼 상자에서 지면(아래 81%)과 몸체 높이를 읽어요. 줌·카메라가 움직여도 매 프레임 따라가요
  function spot(id) {
    const el = stage()?.querySelector(`.ff-vt[data-k="${CSS.escape(id)}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width) return null;
    return { x: r.left - box.x + r.width / 2, ground: r.top - box.y + r.height * 0.84, w: Math.max(38, r.width), top: r.top - box.y };   // 내 마을은 건물이 작아서 효과 크기는 최소 38px
  }
  sync();
  // 이름표: 건물 위에 떠올랐다 사라져요
  const tagEls = events.map((e, i) => {
    const tag = document.createElement('div');
    tag.className = `ff-pfx-tag is-${e.dir}`;
    tag.style.setProperty('--d', `${i * 0.18}s`);
    tag.innerHTML = e.dir === 'new'
      ? `<b>${esc(e.name)}</b><span>새 건물 완공</span>`
      : `<b>${esc(e.name)}</b><span>Lv.${e.level} ${e.dir === 'up' ? '▲ 커졌어요' : '▼ 작아졌어요'}</span>`;
    tags.appendChild(tag);
    return tag;
  });
  // 처음 한 번 효과 입자를 뿌려요
  for (const e of events) {
    const s = spot(e.id);
    if (!s) continue;
    if (e.dir === 'down') {
      for (let i = 0; i < 16; i++) parts.push({ id: e.id, kind: 'dust', ox: rnd(-0.45, 0.45), oy: rnd(-4, 4), vx: rnd(-0.5, 0.5), vy: rnd(-0.35, -0.05), r: rnd(6, 13), g: 0, life: rnd(1100, 1800), t: rnd(-200, 0) });
      for (let i = 0; i < 10; i++) parts.push({ id: e.id, kind: 'bit', ox: rnd(-0.3, 0.3), oy: -s.w * rnd(0.5, 0.9), vx: rnd(-1.4, 1.4), vy: rnd(-2.2, -0.6), r: rnd(1.5, 3), g: 0.18, life: rnd(700, 1100), t: rnd(-150, 0), rot: rnd(0, 6) });
    } else {
      const n = e.dir === 'up' ? 26 : 16;
      for (let i = 0; i < n; i++) parts.push({ id: e.id, kind: 'spark', ox: rnd(-0.35, 0.35), oy: rnd(-4, 2), vx: rnd(-0.15, 0.15), vy: rnd(-1.6, -0.6), r: rnd(1.6, 3.4), g: -0.012, life: rnd(1100, 1900), t: rnd(-700, 0), tw: rnd(0, 6) });
      if (e.dir === 'new') for (let i = 0; i < 10; i++) parts.push({ id: e.id, kind: 'dust', ox: rnd(-0.45, 0.45), oy: rnd(-3, 3), vx: rnd(-0.6, 0.6), vy: rnd(-0.3, -0.05), r: rnd(5, 10), g: 0, life: rnd(900, 1400), t: rnd(-100, 0) });
    }
  }
  if (!still && events.some(e => e.dir === 'down')) {
    stage()?.querySelector('.ff-street, .ff-village')?.animate(
      [0, 1, 2, 3, 4, 5].map(i => ({ transform: i === 5 ? 'none' : `translate(${rnd(-3, 3) * (1 - i / 5)}px,${rnd(-2, 2) * (1 - i / 5)}px)` })), { duration: 320, delay: 150 });
  }
  const DURATION = 2600;
  function frame(now) {
    if (stopped) return;
    const dt = Math.min(50, now - (last || now)); last = now; t += dt;
    if (!sync()) { raf = requestAnimationFrame(frame); return; }
    ctx.clearRect(0, 0, box.w, box.h);
    for (const [i, e] of events.entries()) {
      const s = spot(e.id);
      const tag = tagEls[i];
      if (!s) { tag.hidden = true; continue; }
      tag.hidden = false;
      tag.style.left = `${s.x}px`; tag.style.top = `${s.top}px`;
      if (still) continue;
      const k = Math.max(0, Math.min(1, t / 1600));
      if (e.dir === 'up' || e.dir === 'new') {
        // 땅 고리: 바닥에서 납작한 타원이 퍼져요
        const ring = Math.min(1, t / 900);
        ctx.save();
        ctx.globalAlpha = (1 - ring) * 0.9;
        ctx.strokeStyle = e.dir === 'up' ? '#ffd65a' : '#ffffff';
        ctx.lineWidth = 3 * (1 - ring) + 1;
        ctx.beginPath(); ctx.ellipse(s.x, s.ground, s.w * (0.25 + ring * 0.45), s.w * (0.12 + ring * 0.22), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // 빛 기둥: 위로 솟았다가 사그라들어요
        if (e.dir === 'up') {
          const a = Math.sin(Math.PI * Math.min(1, t / 1500)) * 0.85;
          const h = s.w * 2.2, wd = s.w * (0.34 + 0.06 * Math.sin(t / 90));
          const gr = ctx.createLinearGradient(0, s.ground, 0, s.ground - h);
          gr.addColorStop(0, `rgba(255,196,40,${a * 0.8})`); gr.addColorStop(0.55, `rgba(255,222,110,${a * 0.4})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.save(); ctx.fillStyle = gr;
          ctx.beginPath(); ctx.moveTo(s.x - wd / 2, s.ground); ctx.lineTo(s.x - wd * 0.3, s.ground - h); ctx.lineTo(s.x + wd * 0.3, s.ground - h); ctx.lineTo(s.x + wd / 2, s.ground); ctx.closePath(); ctx.fill();
          const core = ctx.createLinearGradient(0, s.ground, 0, s.ground - h * 0.9);      // 가운데 흰 빛줄기
          core.addColorStop(0, `rgba(255,255,255,${a * 0.9})`); core.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = core; ctx.fillRect(s.x - wd * 0.09, s.ground - h * 0.9, wd * 0.18, h * 0.9);
          ctx.globalCompositeOperation = 'lighter';
          // 건물 몸이 잠깐 환하게(성장하는 순간의 번쩍임)
          const f = Math.max(0, 1 - Math.abs(t - 420) / 320);
          if (f > 0) {
            const rg = ctx.createRadialGradient(s.x, s.ground - s.w * 0.45, 0, s.x, s.ground - s.w * 0.45, s.w * 0.7);
            rg.addColorStop(0, `rgba(255,255,230,${f * 0.75})`); rg.addColorStop(1, 'rgba(255,255,230,0)');
            ctx.fillStyle = rg; ctx.fillRect(s.x - s.w, s.ground - s.w * 1.4, s.w * 2, s.w * 1.6);
          }
          ctx.restore();
        }
      } else {
        // 작아짐: 바닥에 잿빛 그림자가 번졌다 사라져요
        const a = Math.sin(Math.PI * k) * 0.35;
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#3b3f4c';
        ctx.beginPath(); ctx.ellipse(s.x, s.ground, s.w * 0.55, s.w * 0.25, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    // 이름표끼리 겹치면 나중 것을 위로 올려요(가까운 건물 두 채가 함께 바뀔 때)
    const placed = [];
    for (const tag of tagEls) {
      if (tag.hidden) continue;
      const w = tag.offsetWidth, h = tag.offsetHeight;
      const x = Math.min(Math.max(4, parseFloat(tag.style.left) - w / 2), box.w - w - 4);   // 화면 밖으로 나가지 않게
      let y = Math.max(6, parseFloat(tag.style.top) - h);
      for (let guard = 0; guard < 6; guard++) {
        const hit = placed.find(p => x < p.x + p.w + 4 && x + w + 4 > p.x && y < p.y + p.h + 4 && y + h + 4 > p.y);
        if (!hit) break;
        y = hit.y - h - 6 >= 6 ? hit.y - h - 6 : hit.y + hit.h + 8;   // 위에 자리가 없으면 아래로
      }
      tag.style.left = `${x + w / 2}px`;
      tag.style.top = `${y + h}px`;
      placed.push({ x, y, w, h });
    }
    // 입자
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t < 0) continue;
      if (p.t > p.life) { parts.splice(i, 1); continue; }
      const s = spot(p.id);
      if (!s) continue;
      const kk = dt / 16;
      p.vy += p.g * kk; p.oy += p.vy * kk; p.ox += p.vx * kk / s.w;
      const x = s.x + p.ox * s.w, y = s.ground + p.oy, life = p.t / p.life;
      ctx.save();
      if (p.kind === 'spark') {
        const tw = 0.5 + 0.5 * Math.sin(p.t / 70 + p.tw);
        ctx.globalAlpha = (1 - life) * (0.35 + tw * 0.65);
        ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        const r = p.r * (0.7 + tw * 0.6);
        ctx.fillStyle = '#ffbf1f';                                                       // 금빛 십자 반짝이 + 흰 가운데
        ctx.fillRect(-r / 2, -r * 1.7, r, r * 3.4); ctx.fillRect(-r * 1.7, -r / 2, r * 3.4, r);
        ctx.fillStyle = '#fff'; ctx.fillRect(-r / 2, -r / 2, r, r);
      } else if (p.kind === 'dust') {
        ctx.globalAlpha = Math.sin(Math.PI * life) * 0.55;
        ctx.fillStyle = '#b9ab95';
        ctx.beginPath(); ctx.arc(x, y, p.r * (0.7 + life * 0.9), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = 1 - life;
        ctx.fillStyle = '#7d7468';
        ctx.translate(x, y); ctx.rotate(p.rot + p.t / 120);
        ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 1.4);
      }
      ctx.restore();
    }
    if (t < DURATION || parts.length) raf = requestAnimationFrame(frame);
    else setTimeout(stop, 600);
  }
  raf = requestAnimationFrame(frame);
  if (still) setTimeout(stop, 2600);
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    layer.classList.add('is-leaving');
    setTimeout(() => layer.remove(), 300);
  }
  return { stop };
}
