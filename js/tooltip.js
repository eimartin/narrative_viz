// Shared tooltip helper: the same text on mouse hover and on keyboard focus.
// d3 is loaded globally from the CDN (see index.html).

const OFFSET = 14;

// Show `tip` (a d3 selection of a .tip element) at (x, y), in pixels relative to its .wrap parent,
// clamped so it stays inside the chart.
export function showTip(tip, x, y, html) {
  tip.html(html).attr('hidden', null);
  const wrap = tip.node().parentNode.getBoundingClientRect();
  const tw = tip.node().offsetWidth, th = tip.node().offsetHeight;
  const left = Math.max(0, Math.min(x + OFFSET, wrap.width - tw - 4));
  const top = Math.max(0, Math.min(y - 10, wrap.height - th));
  tip.style('left', `${left}px`).style('top', `${top}px`);
}

// Show the tooltip next to an element (used for keyboard focus and Sankey nodes).
export function showTipBeside(tip, el, html) {
  const r = el.getBoundingClientRect(), p = tip.node().parentNode.getBoundingClientRect();
  showTip(tip, r.right - p.left, r.top - p.top + r.height / 2, html);
}

export function hideTip(tip) { tip.attr('hidden', true); }

export function hideAllTips() {
  document.querySelectorAll('.tip').forEach(t => { t.hidden = true; });
}

// Make every element in `selection` focusable and give it a tooltip.
// tipElement: a CSS selector, DOM node or d3 selection of the .tip element.
// htmlFn(d): returns the tooltip HTML for a datum.
export function bindTip(selection, tipElement, htmlFn) {
  const tip = typeof tipElement === 'string' || tipElement instanceof Element ? d3.select(tipElement) : tipElement;
  const wrap = tip.node().parentNode;
  selection.attr('tabindex', 0).classed('focusable', true)
    .on('mousemove.tip', (event, d) => {
      const [x, y] = d3.pointer(event, wrap);
      showTip(tip, x, y, htmlFn(d));
    })
    .on('mouseleave.tip blur.tip', () => hideTip(tip))
    .on('focus.tip', function (event, d) { showTipBeside(tip, this, htmlFn(d)); })
    .on('keydown.tip', event => { if (event.key === 'Escape') hideTip(tip); });
}
