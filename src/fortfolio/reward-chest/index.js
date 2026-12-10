// 퀘스트 단계 보상 상자: 성채 상자를 눌러 열면 종목 1주가 나와요.
// prototypes/tier-rewards 에서 고른 성채 상자 연출을 앱 안으로 옮긴 거예요(그림은 castle.js).
import { esc, ic, won } from '../display.ts';
import { loadingMarkup } from '../loading.js';
import { sfx } from '../sound/index.js';
import { CASTLE_LIGHT_LAYOUT, CASTLE_SIZE, paintCastle } from './castle.js';
import './reward-chest.css';

const palettes = [
  ['#ffe9b5', '#eda86b', '#ae633e', '#603223', '#351e28'],
  ['#f8fbff', '#c7d6eb', '#7c94b6', '#3a4b70', '#243147'],
  ['#fff4bc', '#ffcf5f', '#c98525', '#824717', '#4a2c26'],
  ['#e8fff0', '#80e5cc', '#459e94', '#226363', '#1c3e47'],
  ['#edf7ff', '#a4ceff', '#6085d8', '#394291', '#232953'],
  ['#fff0cf', '#dfb6ff', '#a96ad8', '#60378b', '#33204d'],
];
const emblems = [
  'M0 -11 8 0 0 11 -8 0Z',
  'M-10 -6 0 0 10 -6M-10 1 0 7 10 1',
  'M0 -13 3.9 -4 13 -3.8 6 2.2 8.1 11 0 6.2 -8.1 11 -6 2.2 -13 -3.8 -3.9 -4Z',
  'M0 -12 10 -6 10 6 0 12 -10 6 -10 -6ZM-5 0H5M0 -5V5',
  'M-12 -4 -6 -11H6L12 -4 0 11ZM-12 -4H12M-5 -4 0 11 5 -4',
  'M-8 -10H8V-2Q8 4 0 7Q-8 4 -8 -2ZM-8 -7H-13Q-13 0 -8 1M8 -7H13Q13 0 8 1M0 7V12M-5 12H5',
];
export const CHEST_TIERS = ['브론즈', '실버', '골드', '플래티넘', '다이아몬드', '영웅'];

const stockIcon = 'M12 2.5h7v19H5v-19h7z|M8 15l3-3 2 2 3-4|M8 7h8';
const motion = matchMedia('(prefers-reduced-motion: reduce)');

// 상자 안쪽 한 점에서 퍼지는 12개의 빛줄기: [각도, 길이, 굵기, 지연]
const rays = [
  [-176, .91, 12, 35], [-160, 1.08, 25, 0], [-146, .82, 11, 48],
  [-130, .94, 19, 12], [-114, .91, 11, 64], [-96, 1.06, 23, 5],
  [-79, .83, 9, 51], [-64, 1.03, 20, 21], [-45, .93, 11, 47],
  [-31, .99, 25, 0], [-22, .84, 9, 59], [-15, 1.06, 16, 27],
].map(([angle, reach, width, delay]) =>
  `<i class="unbox-ray" style="--angle:${angle}deg;--reach:${reach};--ray-width:${width}px;--ray-delay:${delay}ms"></i>`
).join('');

const renderCastle = (canvas, rank, state) => paintCastle(canvas, rank, palettes[rank], emblems[rank], state);

// 닫힌 상자 그림(목록·미리보기용). 열리는 연출은 openRewardChest 가 따로 그려요.
export function chestMarkup(rank, { open = false } = {}) {
  return `<div class="chest-art" data-rank="${rank}" aria-hidden="true">
    <div class="chest-shadow"></div>
    <div class="chest-assembly"><canvas class="chest-layer" data-layer="castle" width="${CASTLE_SIZE.width}" height="${CASTLE_SIZE.height}"></canvas>${open ?
      `<div class="castle-light-burst" style="${CASTLE_LIGHT_LAYOUT}"><div class="unbox-beam">${rays}</div></div>` : ''}
    </div>
  </div>`;
}

export function drawChests(container) {
  for (const art of container.querySelectorAll('.chest-art')) {
    renderCastle(art.querySelector('canvas'), Number(art.dataset.rank), {});
  }
}

// 뚜껑 각도(--lid)와 걸쇠(--latch)는 CSS 애니메이션 값이라, 매 프레임 읽어서 캔버스를 다시 그려요.
function followCastle(art, dialog) {
  const canvas = art.querySelector('canvas');
  const rank = Number(art.dataset.rank);
  let drawn = '0.000/0.000';
  const frame = () => {
    if (!art.isConnected || !dialog.open || dialog.hasAttribute('data-result')) return;
    const style = getComputedStyle(art);
    const state = { lid: parseFloat(style.getPropertyValue('--lid')) || 0, latch: parseFloat(style.getPropertyValue('--latch')) || 0 };
    const stamp = `${state.lid.toFixed(3)}/${state.latch.toFixed(3)}`;
    if (stamp !== drawn) {
      drawn = stamp;
      renderCastle(canvas, rank, state);
    }
    requestAnimationFrame(frame);
  };
  frame();
}

/**
 * 상자 열기 화면. '상자 받기'를 누르자마자 로딩 화면으로 뜨고, 종목이 정해지면 ready()로 상자를 보여줘요.
 * @param {{rank:number, onOpen?:()=>void, onClose?:()=>void}} options
 *   onOpen: 상자를 눌러 열기 시작한 순간. onClose: 화면이 닫힐 때.
 * @returns {{
 *   ready(result:{reward:{name:string,code:string,price:number}, note?:string, granted?:boolean}): boolean,
 *   fail(title:string, detail:string): void,
 * }}
 *   ready: 그새 화면이 닫혔으면 false. granted(이미 지급됨)면 결과를 보기 전에는 Esc로 닫히지 않아요.
 */
export function openRewardChest({ rank, onOpen, onClose }) {
  const tierName = CHEST_TIERS[rank];
  const phone = document.querySelector('.ff-phone');
  // 폰 틀(.ff-phone)은 화면을 다시 그릴 때마다 새로 만들어져요. 거기에 붙이면 상자가 통째로 사라져서 바깥에 붙여요.
  const root = document.getElementById('app') ?? document.body;
  const dialog = document.createElement('dialog');
  dialog.id = 'ff-unboxing';
  dialog.className = 'ff';
  dialog.setAttribute('aria-labelledby', 'unbox-title');
  dialog.setAttribute('data-loading', '');
  dialog.classList.toggle('instant', motion.matches);
  dialog.innerHTML = `<div class="unbox-screen" data-tier="${tierName}">
    <h2 id="unbox-title" class="sr-only" tabindex="-1">상자를 준비하고 있어요</h2>
    <div class="unbox-art">
      <div class="unbox-light"></div>
      <div class="unbox-wait">${loadingMarkup('상자를 준비하고 있어요', '', true)}</div>
      <button class="unbox-chest" type="button" data-open-chest aria-label="상자를 눌러 열어보세요" disabled>
        ${chestMarkup(rank, { open: true })}
      </button>
      <p class="unbox-hint" aria-hidden="true">상자를 눌러 열어보세요</p>
    </div>
    <div class="unbox-bottom"></div>
  </div>`;
  const heading = dialog.querySelector('#unbox-title');
  const chest = dialog.querySelector('[data-open-chest]');
  const bottom = dialog.querySelector('.unbox-bottom');

  // 폰 틀 안에서는 그 크기에 맞추고(홈 팝업과 같은 방식), 폰 화면(webview)에서는 화면 전체를 써요.
  const webview = document.documentElement.hasAttribute('data-webview');
  root.append(dialog);
  if (phone) dialog.style.borderRadius = getComputedStyle(phone).borderRadius;
  if (phone && !webview) {
    const bounds = phone.getBoundingClientRect();
    const scale = bounds.width / phone.offsetWidth || 1;
    Object.assign(dialog.style, {
      width: phone.offsetWidth + 'px', height: phone.offsetHeight + 'px', inset: 'auto',
      left: (bounds.left + bounds.width / 2) / scale + 'px', top: (bounds.top + bounds.height / 2) / scale + 'px',
      transform: 'translate(-50%,-50%)',
    });
  }

  let opened = false, granted = false, openTimer, focused;
  const showResult = () => {
    if (!dialog.open || dialog.hasAttribute('data-result')) return;
    clearTimeout(openTimer);
    renderCastle(dialog.querySelector('canvas'), rank, { lid: 1, latch: 1 });
    dialog.setAttribute('data-result', '');
    heading.textContent = '주식 1주를 받았어요!';
    const result = bottom.querySelector('.stock-result');
    result.inert = false;
    result.removeAttribute('aria-hidden');
    const confirm = result.querySelector('[data-confirm]');
    const focusConfirm = () => { if (dialog.open && confirm.isConnected) confirm.focus({ preventScroll: true }); };
    const appear = result.getAnimations().find(animation => animation.animationName?.startsWith('result-'));
    if (appear) appear.finished.then(focusConfirm, focusConfirm);
    else requestAnimationFrame(focusConfirm);
  };
  // 상자를 누르면 덜컹, 덜컹, 덜커덩: 세 번 흔들릴 때마다 조금씩 세게 흔들리다가 열려요.
  const shake = async () => {
    const assembly = dialog.querySelector('.chest-assembly');
    dialog.setAttribute('data-shaking', '');
    for (const power of [1, 1.45, 2]) {
      if (!dialog.open) return;
      sfx('chestShake', power);
      const tilt = deg => `rotate(${(deg * power).toFixed(2)}deg)`;
      const lift = `translateY(${(-1.5 * power).toFixed(2)}%)`;
      await assembly.animate([
        { transform: 'none' },
        { transform: `${lift} ${tilt(-5)}`, offset: .16 },
        { transform: `${lift} ${tilt(5)}`, offset: .36 },
        { transform: tilt(-3.5), offset: .56 },
        { transform: tilt(2), offset: .76 },
        { transform: 'none' },
      ], { duration: 340 + power * 40, easing: 'ease-out' }).finished.catch(() => {});
      await new Promise(done => setTimeout(done, power < 2 ? 260 : 140));
    }
    dialog.removeAttribute('data-shaking');
  };
  const begin = async () => {
    opened = true;
    onOpen?.();
    chest.disabled = true;
    heading.textContent = '상자를 여는 중이에요';
    heading.focus();
    if (!motion.matches) await shake();
    if (!dialog.open) return;
    sfx('chestOpen');
    dialog.setAttribute('data-opening', '');
    const art = dialog.querySelector('.chest-art');
    const hinge = art.getAnimations().find(animation => animation.animationName === 'castle-open');
    if (hinge) {
      followCastle(art, dialog);
      hinge.finished.then(() => { if (art.isConnected) showResult(); }, () => {});
    }
    // 애니메이션이 중간에 끊겨도 보상 카드는 꼭 나와요.
    openTimer = setTimeout(showResult, motion.matches ? 0 : hinge ? 1500 : 900);
  };

  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-confirm]')) dialog.close();
    else if (event.target.closest('[data-open-chest]') && !opened) begin();
  });
  // 준비 중·열리는 중이거나 이미 지급된 상자는 결과를 보기 전에는 Esc로 닫히지 않아요.
  dialog.addEventListener('cancel', event => {
    if (dialog.hasAttribute('data-result') || dialog.hasAttribute('data-failed')) return;
    if (dialog.hasAttribute('data-loading') || opened || granted) event.preventDefault();
  });
  // Esc가 뒤 화면까지 닫지 않게 여기서 멈춰요.
  dialog.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
  dialog.addEventListener('focusin', event => { focused = event.target; });

  // 상자가 떠 있는 동안 뒤 화면이 다시 그려지면 새로 열린 팝업이 상자를 덮어요. 그때 상자를 다시 맨 위로 올려요.
  const watcher = new MutationObserver(records => {
    if (!dialog.open || !records.some(({ target }) => target !== dialog && target.matches('dialog:modal'))) return;
    const back = focused;
    dialog.close();
    dialog.showModal();
    back?.focus({ preventScroll: true });
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // 맨 위로 다시 올리느라 잠깐 닫은 거예요.
    watcher.disconnect();
    clearTimeout(openTimer);
    dialog.remove();
    onClose?.();
  });

  dialog.showModal();
  heading.focus();
  watcher.observe(root, { subtree: true, attributes: true, attributeFilter: ['open'] });

  return {
    ready({ reward, note = '', granted: paid = false }) {
      if (!dialog.open) return false;
      granted = paid;
      bottom.innerHTML = `<section class="stock-result" inert aria-hidden="true">
        <div class="result-stock">
          <span class="result-icon">${ic(stockIcon, 26)}</span>
          <div><span class="stock-code">${esc(reward.code)} · 1주 ${won(reward.price)}</span><p id="stock-result-description">${esc(reward.name)} <strong>1주</strong></p></div>
        </div>
        ${note ? `<p class="result-note">${note}</p>` : ''}
        <button class="ff-btn ff-btn--pri confirm-button" type="button" data-confirm aria-describedby="stock-result-description">확인</button>
      </section>`;
      dialog.removeAttribute('data-loading');
      heading.textContent = '보상 상자';
      chest.disabled = false;
      renderCastle(dialog.querySelector('canvas'), rank, {});
      chest.focus({ preventScroll: true });
      return true;
    },
    fail(title, detail) {
      if (!dialog.open) return;
      dialog.removeAttribute('data-loading');
      dialog.setAttribute('data-failed', '');
      heading.textContent = title;
      renderCastle(dialog.querySelector('canvas'), rank, {});
      bottom.innerHTML = `<section class="stock-result" role="alert">
        <div class="result-fail"><p>${title}</p><span id="stock-result-description">${detail}</span></div>
        <button class="ff-btn ff-btn--pri confirm-button" type="button" data-confirm aria-describedby="stock-result-description">확인</button>
      </section>`;
      bottom.querySelector('[data-confirm]').focus({ preventScroll: true });
    },
  };
}
