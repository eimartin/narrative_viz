// Step 1: animated line of games released per month, 2006–2018, with Steam policy events.
// Play / pause / restart, three speeds and a scrub slider. Animated with requestAnimationFrame.
import { ACCENT, INK, MUTED, GRID, fmt } from './theme.js';
import { showTip, hideTip } from './tooltip.js';

const LINE = '#2a475e';
const MONTHS_PER_SEC = 12;   // 1× = one year per second (about 13 s for the whole chart)

export function drawReleases(rel) {
  const W = 920, H = 420, m = { top: 20, right: 24, bottom: 64, left: 76 };
  const parse = d3.timeParse('%Y-%m'), fmtMonth = d3.timeFormat('%b %Y');
  const data = rel.months.map(d => ({ ...d, date: parse(d.month) }));
  const events = rel.events.map(e => ({ ...e, date: parse(e.date) }));
  const N = data.length;

  const svg = d3.select('#c0').append('svg').attr('viewBox', `0 0 ${W} ${H}`)
    .attr('role', 'img')
    .attr('aria-label', 'Line chart of monthly Steam releases from 2006 to 2018, rising sharply after 2014 and again after June 2017.');
  const x = d3.scaleTime().domain(d3.extent(data, d => d.date)).range([m.left, W - m.right]);
  const y = d3.scaleLinear().domain([0, 850]).range([H - m.bottom, m.top]);

  // y-axis with gridlines (zero baseline), x-axis with yearly ticks
  svg.append('g').attr('transform', `translate(${m.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.left - m.right)).tickFormat(fmt))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('line').attr('stroke', GRID))
    .call(g => g.selectAll('text').attr('fill', MUTED).attr('font-size', 15));   // axis sizes: see theme.js
  svg.append('g').attr('transform', `translate(0,${H - m.bottom})`)
    .call(d3.axisBottom(x).ticks(d3.timeYear.every(1)).tickFormat(d3.timeFormat('%Y')).tickSizeOuter(0))
    .call(g => g.select('.domain').attr('stroke', INK))
    .call(g => g.selectAll('text').attr('fill', MUTED).attr('font-size', 15));
  svg.append('text').attr('transform', 'rotate(-90)').attr('x', -(m.top + (H - m.top - m.bottom) / 2)).attr('y', 18)
    .attr('text-anchor', 'middle').attr('font-size', 16).attr('fill', MUTED).text('Games released per month');
  svg.append('text').attr('x', (m.left + W - m.right) / 2).attr('y', H - 10)
    .attr('text-anchor', 'middle').attr('font-size', 16).attr('fill', MUTED).text('Year');

  // event markers: hidden until the playhead reaches them
  const ev = svg.append('g').selectAll('g').data(events).join('g').attr('opacity', 0);
  ev.append('line').attr('x1', d => x(d.date)).attr('x2', d => x(d.date)).attr('y1', m.top).attr('y2', H - m.bottom)
    .attr('stroke', ACCENT).attr('stroke-width', 2).attr('stroke-dasharray', '2 4');
  const evText = ev.append('text').attr('y', (d, i) => (i === 0 ? y(330) : y(800)))
    .attr('text-anchor', 'end').attr('fill', INK).attr('font-size', 14);
  const lx = d => x(d.date) - 8;
  evText.append('tspan').attr('x', lx).attr('font-weight', 700).text(d => fmtMonth(d.date));
  evText.append('tspan').attr('x', lx).attr('dy', 18).text(d => d.label);
  evText.append('tspan').attr('x', lx).attr('dy', 18).attr('fill', MUTED).text(d => d.detail);

  const lineAvg = d3.line().x(d => x(d.date)).y(d => y(d.avg)).curve(d3.curveMonotoneX);
  const avgPath = svg.append('path').attr('fill', 'none').attr('stroke', LINE).attr('stroke-width', 2.6);
  const head = svg.append('circle').attr('r', 5).attr('fill', ACCENT).attr('stroke', '#fff').attr('stroke-width', 2);

  // hover marker for the tooltip: a light vertical rule and a dot on the line
  const hover = svg.append('g').attr('pointer-events', 'none').style('display', 'none');
  hover.append('line').attr('y1', m.top).attr('y2', H - m.bottom).attr('stroke', '#a7bacc');
  const hoverDot = hover.append('circle').attr('r', 4).attr('fill', '#fff').attr('stroke', LINE).attr('stroke-width', 2);

  // ---- playback state
  let pos = 0, speed = 2, playing = false, last = null, raf = null;
  const scrub = d3.select('#relScrub').attr('max', N - 1);
  const playBtn = d3.select('#relPlay');

  function render() {
    const i = Math.min(N - 1, Math.floor(pos));
    avgPath.attr('d', lineAvg(data.slice(0, i + 1)));
    const d = data[i];
    head.attr('cx', x(d.date)).attr('cy', y(d.avg));
    ev.attr('opacity', e => (d.date >= e.date ? 1 : 0));
    // the readout names the months the average covers (the point's month plus its neighbours)
    const a = data[Math.max(0, i - 1)].date, z = data[Math.min(N - 1, i + 1)].date;
    const span = a.getFullYear() === z.getFullYear()
      ? `${d3.timeFormat('%b')(a)}–${fmtMonth(z)}` : `${fmtMonth(a)}–${fmtMonth(z)}`;
    const txt = `${span}: ${fmt(Math.round(d.avg))} games a month`;
    scrub.property('value', i).attr('aria-valuetext', txt);
    d3.select('#relNow').text(txt);
  }
  function tick(t) {
    if (!playing) return;
    if (last !== null) pos += ((t - last) / 1000) * MONTHS_PER_SEC * speed;
    last = t;
    if (pos >= N - 1) { pos = N - 1; render(); setPlaying(false); return; }
    render();
    raf = requestAnimationFrame(tick);
  }
  function setPlaying(p) {
    if (raf) { cancelAnimationFrame(raf); raf = null; }   // never run two animation loops at once
    playing = p; last = null;
    playBtn.text(p ? '❚❚ Pause' : (pos >= N - 1 ? '▶ Replay' : '▶ Play'))
      .attr('aria-label', p ? 'Pause animation' : 'Play animation');
    if (p) { if (pos >= N - 1) pos = 0; raf = requestAnimationFrame(tick); }
  }

  // ---- tooltip: hover anywhere over the plot to see the nearest month the line has reached
  const tip = d3.select('#tip0'), wrap = tip.node().parentNode;
  const bisect = d3.bisector(d => d.date).center;
  svg.append('rect').attr('x', m.left).attr('y', m.top).attr('width', W - m.left - m.right).attr('height', H - m.top - m.bottom)
    .attr('fill', 'transparent')
    .on('mousemove', event => {
      const [mx] = d3.pointer(event, svg.node());              // in viewBox units
      const i = Math.min(bisect(data, x.invert(mx)), Math.floor(pos));   // only months already drawn
      const d = data[i];
      hover.style('display', null).select('line').attr('x1', x(d.date)).attr('x2', x(d.date));
      hoverDot.attr('cx', x(d.date)).attr('cy', y(d.avg));
      const [px, py] = d3.pointer(event, wrap);                 // in page pixels, for the tooltip box
      showTip(tip, px, py, `<b>${fmtMonth(d.date)}</b>${fmt(d.games)} games released<br>` +
        `3-month average: ${fmt(Math.round(d.avg))} a month`);
    })
    .on('mouseleave', () => { hover.style('display', 'none'); hideTip(tip); });

  playBtn.on('click', () => setPlaying(!playing));
  d3.select('#relRestart').on('click', () => { pos = 0; render(); setPlaying(true); });
  d3.selectAll('.rel-speed button').on('click', function () {
    speed = +this.dataset.speed;
    d3.selectAll('.rel-speed button').attr('aria-pressed', function () { return +this.dataset.speed === speed; });
  });
  scrub.on('input', function () {
    setPlaying(false); pos = +this.value; render();
    playBtn.text(pos >= N - 1 ? '▶ Replay' : '▶ Play');
  });

  // Autoplay from Jan 2006 when the page loads and whenever the reader comes back to this step;
  // pause when they move to another step.
  // Reduced motion: show the finished chart and never autoplay (Play / Replay still work).
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step = document.getElementById('c0').closest('.step');
  let wasActive = step.classList.contains('active');
  function autoplay() {
    if (reduce) { pos = N - 1; render(); setPlaying(false); return; }
    pos = 0; render(); setPlaying(true);
  }
  new MutationObserver(() => {
    const active = step.classList.contains('active');
    if (active && !wasActive) autoplay();
    if (!active && playing) setPlaying(false);
    wasActive = active;
  }).observe(step, { attributes: true, attributeFilter: ['class'] });

  if (wasActive) autoplay(); else { pos = reduce ? N - 1 : 0; render(); setPlaying(false); }
}
