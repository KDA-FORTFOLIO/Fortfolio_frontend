// Shared by the card gallery and the playable preview.
globalThis.AttackCardDesign = (() => {
  // The six categories from the card table: colour + emblem.
  const THEMES = {
    rate:     { label: '금리·긴축', color: '#1f8a7a', icon: 'M6 18L18 6M8 9.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M16 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4' },
    credit:   { label: '금융·신용 위기', color: '#7648b0', icon: 'M3 9l9-5 9 5H3m2 11h14M7 12v5m5-5v5m5-5v5' },
    disaster: { label: '전쟁·재난·전염병', color: '#cf6418', icon: 'M12 4l9 16H3L12 4zm0 6v4m0 3h.01' },
    trade:    { label: '중국·무역', color: '#c0365c', icon: 'M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4' },
    tech:     { label: '기술주·과열', color: '#3a5fb8', icon: 'M7 7h10v10H7zM10 3v4m4-4v4m-4 10v4m4-4v4M3 10h4m-4 4h4m10-4h4m-4 4h4' },
    policy:   { label: '정치·정책', color: '#94701c', icon: 'M6 3h8l4 4v14H6V3zm8 0v5h4M9 12h6m-6 4h6' },
  };

  const emblem = t => `<span class="emblem" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${t.icon}"/></svg></span>`;
  const studs = '<i class="stud"></i><i class="stud"></i><i class="stud"></i><i class="stud"></i>';
  // long names shrink so the title stays on one line
  const title = c => `<span class="title"><b style="--size:${Math.min(9.8, 78 / c.name.length).toFixed(1)}cqw">${c.name}</b></span>`;

  const front = (c, art = `art/${c.code}.jpg`) => { const t = THEMES[c.theme]; return `<span class="card" style="--c:${t.color}">${studs}<span class="face">
    <img class="art" src="${art}" alt="" loading="lazy" decoding="async" draggable="false" onerror="this.remove()">
    <span class="sheen" aria-hidden="true"></span>
    ${title(c)}
    <span class="info">${emblem(t)}<strong>${t.label.replaceAll('·', '·<wbr>')}</strong></span>
  </span></span>`; };

  const back = c => { const t = THEMES[c.theme]; return `<span class="card" style="--c:${t.color}">${studs}<span class="face face--back">
    ${title(c)}
    <span class="sheet">
      <h3>가정하는 상황</h3>
      <p>${c.situation}</p>
      <span class="glossary">
        <dfn>${c.glossary.term}</dfn>
        <span>${c.glossary.meaning}</span>
      </span>
    </span>
  </span></span>`; };

  function mountFlipper(stage, card, art, { hint, showingBack = false, play, onFlip } = {}) {
    stage.innerHTML = `<div class="flipper" tabindex="0" role="button">
      <div class="side holder">${front(card, art)}</div>
      <div class="side side--back holder">${back(card)}</div>
    </div>`;
    const flipper = stage.firstElementChild;
    if (play) flipper.setAttribute('aria-description', '위로 밀면 사용하고, 아래로 밀면 손패로 돌아가요. 위아래 화살표 키도 사용할 수 있어요.');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let angle = 0, frame = 0, drag = null, lastSide, settledSide = showingBack;

    function paint(value) {
      angle = value;
      const radians = angle * Math.PI / 180;
      // lifts a little while edge-on, like a card picked off the table
      flipper.style.transform = `scale(${1 + Math.abs(Math.sin(radians)) * 0.05}) rotateY(${angle}deg)`;
      const showingBack = Math.cos(radians) < 0;
      if (showingBack === lastSide) return;
      lastSide = showingBack;
      flipper.children[0].setAttribute('aria-hidden', showingBack);
      flipper.children[1].setAttribute('aria-hidden', !showingBack);
      flipper.setAttribute('aria-label', showingBack ? '카드 뒷면. 누르면 앞면' : '카드 앞면. 누르면 뒷면');
      if (hint) hint.textContent = showingBack ? '다시 밀거나 누르면 앞면이에요.' : '옆으로 밀거나 눌러 뒤집어요.';
    }

    // Spring from the current angle and speed, so a finger can catch it mid-turn.
    function settle(target, velocity = 0) {
      cancelAnimationFrame(frame);
      const targetSide = Math.abs(Math.round(target / 180) % 2) === 1;
      if (targetSide !== settledSide) onFlip?.(targetSide);
      settledSide = targetSide;
      if (still.matches) return paint(target);
      let last = performance.now();
      const damping = velocity ? 22 : 27;     // a flick may overshoot a little, a tap should not
      const step = now => {
        const dt = Math.min((now - last) / 1000, 1 / 30);
        last = now;
        velocity += ((target - angle) * 190 - velocity * damping) * dt;
        paint(angle + velocity * dt);
        if (Math.abs(target - angle) < 0.2 && Math.abs(velocity) < 2) return paint(target);
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    const rest = () => Math.round(angle / 180) * 180;
    const flip = (degrees = 180) => settle(rest() + degrees);

    function release(event) {
      if (event.pointerId !== drag?.id) return;
      const { axis, start, trail, y } = drag;
      drag = null;
      if (axis === 'y' && play) {
        settle(start);
        play.release(event.type === 'pointerup' ? event.clientY - y : 0);
        return;
      }
      if (event.type !== 'pointerup' || axis === 'y') return settle(start);
      if (!axis) return flip();
      const [time, from] = trail[0];
      const idle = event.timeStamp - trail.at(-1)[0] > 80;   // held still before lifting: no flick
      const velocity = idle ? 0 : (angle - from) / Math.max(event.timeStamp - time, 16) * 1000;
      settle(Math.round((angle + velocity * 0.15) / 180) * 180, velocity);
    }

    flipper.addEventListener('pointerdown', event => {
      if (drag || event.button) return;
      cancelAnimationFrame(frame);
      flipper.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        width: stage.getBoundingClientRect().width, from: angle, start: rest(), trail: [[event.timeStamp, angle]],
      };
    });
    flipper.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 6) {
        drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        if (drag.axis === 'y') play?.start();
      }
      if (drag.axis === 'y') play?.move(dy);
      if (drag.axis !== 'x') return;
      paint(drag.from + dx / drag.width * 180);   // a full card width is one flip
      drag.trail.push([event.timeStamp, angle]);
      while (drag.trail.length > 2 && event.timeStamp - drag.trail[0][0] > 100) drag.trail.shift();
    });
    flipper.addEventListener('pointerup', release);
    flipper.addEventListener('pointercancel', release);
    flipper.addEventListener('lostpointercapture', release);
    flipper.addEventListener('keydown', event => {
      if (play && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        event.preventDefault();
        if (event.key === 'ArrowUp') play.activate();
        else play.cancel();
        return;
      }
      const turn = { Enter: 180, ' ': 180, ArrowRight: 180, ArrowLeft: -180 }[event.key];
      if (turn) {
        event.preventDefault();
        flip(turn);
        return;
      }
    });
    paint(showingBack ? 180 : 0);
    return {
      element: flipper,
      destroy() {
        cancelAnimationFrame(frame);
        drag = null;
        flipper.remove();
      },
    };
  }

  function createInspector() {
    const dialog = document.createElement('dialog');
    dialog.className = 'attack-card-dialog attack-card-skin';
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-label', '카드 크게 보기');
    dialog.innerHTML = `<div class="stage"></div>
      <p class="hint">옆으로 밀면 뒤집혀요</p>
      <button type="button" class="close">닫기</button>`;
    document.body.append(dialog);
    const stage = dialog.querySelector('.stage');
    const hint = dialog.querySelector('.hint');

    let flipper, entrance;

    function open(card, source, art) {
      flipper?.destroy();
      flipper = mountFlipper(stage, card, art, { hint, showingBack: Boolean(source.querySelector('.face--back')) });
      const from = source.getBoundingClientRect();
      dialog.showModal();
      dialog.focus();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const to = stage.getBoundingClientRect();
      entrance = stage.animate([
        { transform: `translate(${from.x + from.width / 2 - to.x - to.width / 2}px, ${from.y + from.height / 2 - to.y - to.height / 2}px) scale(${from.width / to.width})` },
        { transform: 'none' },
      ], { duration: 280, easing: 'cubic-bezier(.23, 1, .32, 1)' });
    }

    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      entrance?.cancel();
      flipper?.destroy();
    });
    return { open };
  }

  return { themes: THEMES, emblem, front, back, mountFlipper, createInspector };
})();
