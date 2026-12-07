// Step 3: 100% stacked bars, release-order mix of all games vs. the three groups of top games.
// Clicking a group in the key moves it to the left baseline (reconfigure).
import { bindTip } from './tooltip.js';
import { INK, MUTED, GROUP_COLOR, fmt, pct } from './theme.js';

// group names as they read in a tooltip heading ("Most-owned games: first games")
const PLURAL = {
  '1st game': 'first games',
  '2nd game': 'second games',
  '3rd–4th': '3rd–4th games',
  '5th or later': '5th-or-later games',
};

export function drawComposition(comp) {
  const W = 760, rowH = 82, m = { top: 4, right: 12, bottom: 44, left: 10 };
  const rows = comp.rows, H = m.top + rows.length * rowH + 16 + m.bottom;
  const DEFAULT = comp.groups[0];
  let order = comp.groups.slice();   // current stack order; order[0] sits on the left baseline

  const svg = d3.select('#c2').append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', 'First games are 61% of all games and about half of the most-owned, most-played and highest-rated games');
  const x = d3.scaleLinear().domain([0, 1]).range([m.left, W - m.right]);
  const yOf = i => m.top + i * rowH + (i > 0 ? 16 : 0);   // top of each row; bars sit 22px below

  // row labels above each bar: bold name + total, then a gray explanation
  rows.forEach((r, i) => {
    const t = svg.append('text').attr('x', m.left).attr('y', yOf(i) + 14).attr('font-size', 14);
    t.append('tspan').attr('font-weight', 700).text(`${r.label} (${fmt(r.total)})`);
    t.append('tspan').attr('fill', MUTED).attr('font-size', 12)
      .text(`   ${r.measure.toLowerCase()}: ${r.rule}`);
  });
  // thin rule between "All games" and the popularity rows
  svg.append('line').attr('x1', m.left).attr('x2', W - m.right)
    .attr('y1', yOf(1) - 9).attr('y2', yOf(1) - 9).attr('stroke', '#ccd8e3');

  // 0–100% axis, no domain line
  svg.append('g').attr('transform', `translate(0,${H - m.bottom + 4})`)
    .call(d3.axisBottom(x).ticks(4, '%').tickSize(0))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('text').attr('fill', MUTED).attr('font-size', 13.4));   // axis sizes: see theme.js
  svg.append('text').attr('x', (m.left + W - m.right) / 2).attr('y', H - 6).attr('text-anchor', 'middle')
    .attr('font-size', 14.4).attr('fill', MUTED).text('Share of the games in each group');

  const segLayer = svg.append('g'), labelLayer = svg.append('g');

  // key: buttons that line a group up on the left
  const key = d3.select('#key2').selectAll('button').data(comp.groups).join('button')
    .attr('type', 'button').on('click', (event, g) => setFirst(g));
  key.append('i').style('background', g => GROUP_COLOR[g]);
  key.append('span').text(g => g);

  function setFirst(g) {
    order = [g, ...comp.groups.filter(k => k !== g)];
    draw();
  }

  function draw() {
    const segs = [];
    rows.forEach((r, i) => {
      let run = 0;
      order.forEach(g => {
        const n = r.counts[comp.groups.indexOf(g)];
        segs.push({ row: r, i, group: g, n, x0: run / r.total, x1: (run + n) / r.total });
        run += n;
      });
    });

    const rects = segLayer.selectAll('rect').data(segs, d => d.row.key + d.group).join('rect')
      .attr('y', d => yOf(d.i) + 22).attr('height', 38)
      .attr('x', d => x(d.x0)).attr('width', d => x(d.x1) - x(d.x0))
      .attr('fill', d => GROUP_COLOR[d.group]).attr('stroke', '#fff')
      .attr('aria-label', d => `${d.row.label}: ${PLURAL[d.group]}, ${fmt(d.n)} of ${fmt(d.row.total)} games`);
    rects.order();   // keep DOM (and Tab) order left to right after a reorder
    bindTip(rects, '#tip2', d =>
      `<b>${d.row.label}: ${PLURAL[d.group]}</b>${fmt(d.n)} of ${fmt(d.row.total)} games (${pct(d.n, d.row.total)})`);

    // percentage inside any segment wider than 7%
    labelLayer.selectAll('text').data(segs.filter(d => d.x1 - d.x0 > 0.07), d => d.row.key + d.group).join('text')
      .attr('x', d => (x(d.x0) + x(d.x1)) / 2).attr('y', d => yOf(d.i) + 46).attr('text-anchor', 'middle')
      .attr('font-size', 13).attr('font-weight', 700).attr('pointer-events', 'none')
      .attr('fill', d => (d.group === '5th or later' ? '#fff' : INK))
      .text(d => pct(d.n, d.row.total));

    // key state + visible state line with Reset
    key.attr('aria-pressed', g => String(g === order[0]));
    const st = d3.select('#state2').html('');
    st.append('span').text(`Lined up on the left: ${order[0]}. `);
    if (order[0] !== DEFAULT) st.append('button').attr('type', 'button').text('Reset').on('click', () => setFirst(DEFAULT));
  }
  draw();
}
