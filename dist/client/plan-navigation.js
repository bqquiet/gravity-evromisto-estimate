function installPlanNavigation(stage, { getZoom, setZoom, canNavigate }) {
  const minZoom = 1;
  const maxZoom = 3;
  const zoomStep = 0.25;
  const dragThreshold = 4;
  const directions = new Map([['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]], ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]]]);
  const interactive = 'button, a, input, select, textarea, label, summary, [role="button"], [role="link"], [contenteditable]:not([contenteditable="false"])';
  let drag = null;
  let lastDragEnd = -Infinity;

  function changeZoom(zoom, anchor) {
    const next = Math.max(minZoom, Math.min(maxZoom, zoom));
    if (next !== getZoom()) setZoom(next, anchor);
  }

  function isPlanSurface(event) {
    if (event.target.closest(interactive)) return false;
    const bounds = stage.getBoundingClientRect();
    const left = bounds.left + stage.clientLeft;
    const top = bounds.top + stage.clientTop;
    return event.clientX >= left && event.clientX < left + stage.clientWidth
      && event.clientY >= top && event.clientY < top + stage.clientHeight;
  }

  function panFromKey([x, y]) {
    const viewportSize = x ? stage.clientWidth : stage.clientHeight;
    const contentSize = x ? stage.scrollWidth : stage.scrollHeight;
    if (getZoom() <= minZoom || contentSize <= viewportSize) return false;
    const step = Math.max(32, Math.round(viewportSize * 0.12));
    stage.scrollBy({ left: x * step, top: y * step, behavior: 'instant' });
    return true;
  }

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const { id, active } = drag;
    drag = null;
    if (active) lastDragEnd = event.timeStamp;
    stage.classList.remove('is-dragging');
    if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  }

  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || !event.isPrimary || event.button !== 0) return;
    if (!canNavigate() || getZoom() <= minZoom || !isPlanSurface(event)) return;
    if (stage.scrollWidth <= stage.clientWidth && stage.scrollHeight <= stage.clientHeight) return;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: stage.scrollLeft,
      top: stage.scrollTop,
      active: false,
    };
  });

  stage.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!(event.buttons & 1) || !canNavigate() || getZoom() <= minZoom) {
      finishDrag(event);
      return;
    }
    const deltaX = event.clientX - drag.x;
    const deltaY = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.hypot(deltaX, deltaY) < dragThreshold) return;
      stage.setPointerCapture(event.pointerId);
      drag.active = true;
      stage.classList.add('is-dragging');
    }
    event.preventDefault();
    stage.scrollLeft = drag.left - deltaX;
    stage.scrollTop = drag.top - deltaY;
  });

  stage.addEventListener('pointerup', finishDrag);
  stage.addEventListener('pointercancel', finishDrag);
  stage.addEventListener('lostpointercapture', finishDrag);
  stage.addEventListener('pointerleave', (event) => {
    if (!drag?.active) finishDrag(event);
  });

  stage.addEventListener('dblclick', (event) => {
    if (!canNavigate() || event.timeStamp - lastDragEnd < 400 || !isPlanSurface(event)) return;
    event.preventDefault();
    changeZoom(getZoom() + zoomStep, { x: event.clientX, y: event.clientY });
  });

  stage.addEventListener('keydown', (event) => {
    if (event.target !== stage || event.ctrlKey || event.metaKey || event.altKey || !canNavigate()) return;
    const direction = directions.get(event.key);
    if (direction) {
      if (panFromKey(direction)) event.preventDefault();
      return;
    }
    const zoom = getZoom();
    switch (event.key) {
      case '+':
        changeZoom(zoom + zoomStep);
        break;
      case '-':
      case '−':
        changeZoom(zoom - zoomStep);
        break;
      case '0':
        changeZoom(minZoom);
        break;
      default:
        return;
    }
    event.preventDefault();
  });
}
