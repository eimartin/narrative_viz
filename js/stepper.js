// One shared Back / Next bar (pinned to the top of the window), progress bar and left/right arrow keys.
import { hideAllTips } from './tooltip.js';

export function initStepper() {
  const steps = [...document.querySelectorAll('.step')];
  const segments = [...document.querySelectorAll('.progress span')];
  const backBtn = document.querySelector('.stepbar .back');
  const nextBtn = document.querySelector('.stepbar .next');
  const startOverBtn = document.querySelector('.stepbar .start-over');
  let current = 0;

  function show(n, moveFocus = false) {
    const next = Math.max(0, Math.min(steps.length - 1, n));
    if (next === current) return;
    current = next;
    steps.forEach((s, k) => s.classList.toggle('active', k === current));
    segments.forEach((b, k) => b.classList.toggle('on', k <= current));
    // Back is hidden (but keeps its space) on step 1; Next becomes Start over on the last step
    backBtn.disabled = current === 0;
    nextBtn.hidden = current === steps.length - 1;
    startOverBtn.hidden = current !== steps.length - 1;
    hideAllTips();
    // move focus to the new step's "1 of 4" line, which also scrolls the new step's text into view
    if (moveFocus) steps[current].querySelector('.count').focus();
  }

  nextBtn.addEventListener('click', () => show(current + 1, true));
  backBtn.addEventListener('click', () => show(current - 1, true));
  startOverBtn.addEventListener('click', () => show(0, true));

  document.addEventListener('keydown', e => {
    // arrow keys inside a chart or the key move nodes / focus, not steps
    if (e.target.closest && (e.target.closest('svg') || e.target.closest('.key'))) return;
    // step 1's slider uses arrow keys to scrub
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'ArrowLeft') show(current - 1);
  });
}
