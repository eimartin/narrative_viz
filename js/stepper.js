// Back / Next buttons, progress bar and left/right arrow keys.
import { hideAllTips } from './tooltip.js';

export function initStepper() {
  const steps = [...document.querySelectorAll('.step')];
  const segments = [...document.querySelectorAll('.progress span')];
  let current = 0;

  function show(n, moveFocus = false) {
    const next = Math.max(0, Math.min(steps.length - 1, n));
    if (next === current) return;
    current = next;
    steps.forEach((s, k) => s.classList.toggle('active', k === current));
    segments.forEach((b, k) => b.classList.toggle('on', k <= current));
    hideAllTips();
    // the button just pressed is now hidden, so give focus to the new step
    if (moveFocus) steps[current].querySelector('.count').focus();
  }

  document.querySelectorAll('.next').forEach(b => b.addEventListener('click', () => show(current + 1, true)));
  document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => show(current - 1, true)));
  document.querySelectorAll('.start-over').forEach(b => b.addEventListener('click', () => show(0, true)));

  document.addEventListener('keydown', e => {
    // arrow keys inside a chart or the key move nodes / focus, not steps
    if (e.target.closest && (e.target.closest('svg') || e.target.closest('.key'))) return;
    // step 1's slider uses arrow keys to scrub
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'ArrowLeft') show(current - 1);
  });
}
