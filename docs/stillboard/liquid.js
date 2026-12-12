// Catch the light only on the pane under the pointer. No idle animation or motion sensors.
(() => {
  const board = document.getElementById('shell');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lit, queued, frame;
  function clear() {
    if (!lit) return;
    lit.style.removeProperty('--glint-x');
    lit.style.removeProperty('--glint-y');
    lit = null;
  }
  function draw() {
    frame = null;
    const event = queued;
    queued = null;
    const pane = event?.target.closest('.tile, .clock');
    if (lit !== pane) clear();
    if (!pane || !pane.isConnected) return;
    const rect = pane.getBoundingClientRect();
    lit = pane;
    lit.style.setProperty('--glint-x', Math.round(event.clientX - rect.left) + 'px');
    lit.style.setProperty('--glint-y', Math.round(event.clientY - rect.top) + 'px');
  }
  function reset() {
    if (frame) cancelAnimationFrame(frame);
    frame = queued = null;
    clear();
  }
  function light(event) {
    if (event.pointerType === 'touch' && event.type === 'pointermove') return;
    if (
      document.body.dataset.material !== 'liquid' ||
      reduce.matches ||
      document.body.classList.contains('night')
    ) {
      if (lit || frame) reset();
      return;
    }
    queued = event;
    if (!frame) frame = requestAnimationFrame(draw);
  }
  board.addEventListener('pointermove', light, { passive: true });
  board.addEventListener('pointerdown', light, { passive: true });
  board.addEventListener('pointerleave', reset);
  board.addEventListener('pointercancel', reset);
  board.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') reset();
  });
  window.addEventListener('blur', reset);
})();
