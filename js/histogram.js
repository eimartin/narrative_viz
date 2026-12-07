// Step 2: histogram of developers by number of games on Steam (doubling bins).
import { bindTip } from './tooltip.js';
import { ACCENT, ACCENT_TEXT, INK, MUTED, GRID, fmt, pct } from './theme.js';

const OTHER_BAR = '#a7bacc';
const plural = label => `${label} game${label === '1' ? '' : 's'}`;
const owners = n => (n >= 1e6 ? `${n / 1e6}M+ owners` : `${n / 1e3}k+ owners`);

export function drawHistogram(hist) {
  const W = 760, H = 410, m = { top: 24, right: 10, bottom: 52, left: 62 };
  const svg = d3.select('#c1').append('svg').attr('viewBox', `0 0 ${W} ${H}`)
    .attr('role', 'img').attr('aria-label', '76% of developers have one game on Steam');

  const x = d3.scaleBand().domain(hist.bins.map(b => b.label)).range([m.left, W - m.right]).paddingInner(0.03);
  const y = d3.scaleLinear().domain([0, d3.max(hist.bins, b => b.developers)]).nice().range([H - m.bottom, m.top]);

  // y-axis with light gridlines, no domain line
  svg.append('g').attr('transform', `translate(${m.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(fmt).tickSize(-(W - m.left - m.right)))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('.tick line').attr('stroke', GRID))
    .call(g => g.selectAll('.tick text').attr('fill', MUTED).attr('font-size', 13.4));   // axis sizes: see theme.js
  svg.append('text').attr('transform', `translate(14,${(m.top + H - m.bottom) / 2}) rotate(-90)`)
    .attr('text-anchor', 'middle').attr('font-size', 14.4).attr('fill', MUTED).text('Number of developers');

  // bars (touching, so it reads as a histogram)
  const bars = svg.append('g').selectAll('rect').data(hist.bins).join('rect')
    .attr('x', b => x(b.label)).attr('width', x.bandwidth())
    .attr('y', b => y(b.developers)).attr('height', b => y(0) - y(b.developers))
    .attr('fill', b => (b.label === '1' ? ACCENT : OTHER_BAR))
    .attr('stroke-width', 2).style('cursor', 'pointer')
    .attr('aria-label', b => `${plural(b.label)}: ${fmt(b.developers)} developers. Press Enter for examples.`);

  // zero baseline
  svg.append('line').attr('x1', m.left).attr('x2', W - m.right).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', INK);

  // count above each bar
  svg.append('g').selectAll('text').data(hist.bins).join('text')
    .attr('x', b => x(b.label) + x.bandwidth() / 2).attr('y', b => y(b.developers) - 7)
    .attr('text-anchor', 'middle').attr('font-size', 13).attr('pointer-events', 'none')
    .attr('font-weight', b => (b.label === '1' ? 700 : 400))
    .attr('fill', b => (b.label === '1' ? ACCENT_TEXT : INK))
    .text(b => fmt(b.developers));

  // bin labels + x-axis title
  svg.append('g').selectAll('text').data(hist.bins).join('text')
    .attr('x', b => x(b.label) + x.bandwidth() / 2).attr('y', H - m.bottom + 20)
    .attr('text-anchor', 'middle').attr('font-size', 13.4).text(b => b.label);
  svg.append('text').attr('x', (m.left + W - m.right) / 2).attr('y', H - 8).attr('text-anchor', 'middle')
    .attr('font-size', 14.4).attr('fill', MUTED).text("Developers grouped by how many games they've released");

  // annotation next to bin "1"
  const first = hist.bins[0];
  svg.append('text').attr('x', x(first.label) + x.bandwidth() + 10).attr('y', y(first.developers) + 22)
    .attr('font-size', 14).attr('font-weight', 700).attr('fill', ACCENT_TEXT)
    .text(`${pct(first.developers, hist.totalDevelopers)} of developers`);

  // tooltip on hover and focus (elaborate)
  bindTip(bars, '#tip1', b => `<b>${plural(b.label)} on Steam</b>` +
    `${fmt(b.developers)} developers (${pct(b.developers, hist.totalDevelopers)} of all developers)<br>` +
    `Games they made: ${fmt(b.games)} (${pct(b.games, hist.totalGames)} of all games)`);

  // click a bar (or Enter / Space) for that group's most-owned games (select + elaborate)
  let picked = null;
  const panel = d3.select('#ex1');
  function pick(b) {
    picked = b && picked !== b.label ? b.label : null;
    bars.attr('stroke', d => (d.label === picked ? INK : null));
    if (!picked) { panel.attr('hidden', true).html(''); return; }
    const bin = hist.bins.find(d => d.label === picked);
    panel.attr('hidden', null).html('');
    const head = panel.append('div');
    head.append('b').text(`Most-owned games from developers with ${plural(picked)} on Steam`);
    head.append('button').attr('type', 'button').text('Close').on('click', () => pick(null));
    const li = panel.append('ol').selectAll('li').data(bin.examples).join('li');
    li.append('span').text(e => e.name);
    li.append('span').attr('class', 'meta').text(e => ` — ${e.dev}, ${owners(e.owners)}`);
  }
  bars.on('click', (event, b) => pick(b))
    .on('keydown.pick', (event, b) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(b); }
    });
}
