export function mountHomeCamera(root, frame, signal, update, onPinchEnd) {
  const pointers = new Map();
  let zoom = 1, x = 0, y = 0, moved = false;
  const options = {signal};
  const clamp = (value, max) => Math.max(-max, Math.min(max, value));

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

    const rect = root.getBoundingClientRect();
    const scale = rect.width / root.clientWidth;
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
      const distance = point => Math.hypot(point[0] - other[0], point[1] - other[1]);
      const nextZoom = Math.max(1, Math.min(2.5, zoom * distance(next) / Math.max(1, distance(previous))));
      const ratio = nextZoom / zoom;
      const midX = ((previous[0] + other[0]) / 2 - rect.left - rect.width / 2) / scale;
      const midY = ((previous[1] + other[1]) / 2 - rect.top - rect.height / 2) / scale;
      x = midX + dx / (2 * scale) - (midX - x) * ratio;
      y = midY + dy / (2 * scale) - (midY - y) * ratio;
      zoom = nextZoom;
    } else if (pointers.size === 1) {
      x += dx / scale;
      y += dy / scale;
    } else return;

    x = clamp(x, root.clientWidth * (zoom - 1) / 2);
    y = clamp(y, root.clientHeight * (zoom - 1) / 2);
    update(zoom, x, y);
  }, options);

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    frame.addEventListener(type, event => {
      if (type === 'lostpointercapture' && event.target !== frame) return;
      const pinching = pointers.size === 2;
      if (!pointers.delete(event.pointerId)) return;
      if (type !== 'pointerup') moved = true;
      if (pinching) onPinchEnd();
    }, options);
  }
  frame.addEventListener('click', event => {
    if (moved && event.detail) event.stopPropagation();
  }, options);
}
