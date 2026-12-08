// 움직일 수 있는 지도는 여백 안에서 끌고 두 손가락이나 휠로 확대·축소해요.
export const MIN_ZOOM = .65;
const MAX_ZOOM = 2.5;

export function mountHomeCamera(root, frame, signal, update, onZoomEnd) {
  const pointers = new Map();
  let zoom = 1, x = 0, y = 0, moved = false, wheelEnd;
  const options = {signal};
  const clamp = (value, max) => Math.max(-max, Math.min(max, value));
  function apply() {
    x = clamp(x, Math.max(0, (frame.clientWidth * zoom - root.clientWidth) / 2));
    y = clamp(y, Math.max(0, (frame.clientHeight * zoom - root.clientHeight) / 2));
    update(zoom, x, y);
  }
  // (midX, midY)는 화면 가운데를 0으로 본 좌표예요. 그 지점을 붙잡은 채 배율을 바꿔요.
  function zoomTo(next, midX = 0, midY = 0) {
    next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    const ratio = next / zoom;
    x = midX - (midX - x) * ratio;
    y = midY - (midY - y) * ratio;
    zoom = next;
    apply();
  }
  const local = (clientX, clientY) => {
    const rect = root.getBoundingClientRect();
    const scale = rect.width / root.clientWidth;
    return {scale, x: (clientX - rect.left - rect.width / 2) / scale, y: (clientY - rect.top - rect.height / 2) / scale};
  };
  frame.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    if (!pointers.size) moved = false;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size > 1) moved = true;
    if (!event.target.closest('.vsel')) frame.setPointerCapture(event.pointerId);
  }, options);

  frame.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const next = [event.clientX, event.clientY];
    const dx = next[0] - previous[0], dy = next[1] - previous[1];
    if (!moved && Math.hypot(dx, dy) < 6) return;
    moved = true;
    if (!frame.hasPointerCapture(event.pointerId)) frame.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, next);

    const {scale} = local(0, 0);
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
      const distance = point => Math.hypot(point[0] - other[0], point[1] - other[1]);
      const mid = local((previous[0] + other[0]) / 2, (previous[1] + other[1]) / 2);
      x += dx / (2 * scale);
      y += dy / (2 * scale);
      zoomTo(zoom * distance(next) / Math.max(1, distance(previous)), mid.x + dx / (2 * scale), mid.y + dy / (2 * scale));
    } else if (pointers.size === 1) {
      x += dx / scale;
      y += dy / scale;
      apply();
    }
  }, options);

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    frame.addEventListener(type, event => {
      if (type === 'lostpointercapture' && event.target !== frame) return;
      const pinching = pointers.size === 2;
      if (!pointers.delete(event.pointerId)) return;
      if (type !== 'pointerup') moved = true;
      if (pinching) onZoomEnd();
    }, options);
  }
  frame.addEventListener('click', event => {
    if (moved && event.detail) event.stopPropagation();
  }, options);
  root.addEventListener('wheel', event => {
    if (event.target.closest('.vmembers')) return;
    event.preventDefault();
    const mid = local(event.clientX, event.clientY);
    zoomTo(zoom * Math.exp(-event.deltaY * (event.ctrlKey ? .01 : .0015)), mid.x, mid.y);
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(onZoomEnd, 160);
  }, {signal, passive: false});

  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gliding;

  return {
    get state() { return {zoom, x, y}; },
    // 가려진 곳이 보이도록 지도를 (dx, dy)만큼 부드럽게 옮겨요. 여백이 허락한 만큼만 움직이고 그 값을 돌려줘요.
    reveal(dx, dy) {
      if (!dx && !dy) return [0, 0];
      const fromX = x, fromY = y;
      clearTimeout(gliding);
      if (!still()) frame.style.transition = 'transform .28s ease-out';
      x += dx;
      y += dy;
      apply();
      gliding = setTimeout(() => { frame.style.transition = ''; }, 300);
      return [x - fromX, y - fromY];
    },
    fit() {
      zoom = 1;
      x = y = 0;
      apply();
      onZoomEnd();
    },
  };
}
