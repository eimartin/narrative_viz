// Step 4: Sankey of release order → price → average playtime (games with playtime data).
// Click any node to highlight every path through it; drag nodes (or ArrowUp/Down) to compare.
import { bindTip, showTip, showTipBeside, hideTip } from './tooltip.js';
import { fmt, pct } from './theme.js';

// Steam palette (approximate; Valve publishes no official hex values).
// No group colors here: light blue means only "what you selected".
const BAND = '#a7bacc', BAND_FADED = '#ccd8e3', LABEL = '#000', HIGHLIGHT = '#66c0f4', SELECTED_EDGE = '#000';
// Node shades: dark to lighter steel blue, top to bottom within each column, so a node dragged over its
// neighbour stays visible. All three columns are ordered categories, so the ramp follows that order.
const NODE_SHADES = ['#1b2838', '#2a475e', '#3e5b74', '#55718a', '#6c88a0'];

export function drawSankey(data) {
  const W = 690, H = 500;
  const total = data.totalGames;
  const ALL = `all ${fmt(total)} games`;   // the base for every percentage of the whole chart

  // ---- build the graph: every path becomes two link segments sharing one path object ----
  const nodes = data.nodes.map(n => ({ ...n }));
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const links = [];
  data.paths.forEach(path =>                                   // hop 1: release order → price
    links.push({ source: index.get(path.order), target: index.get(path.price), value: path.value, path }));
  data.prices.forEach(price => data.playtimes.forEach(play => data.groups.forEach(group => {   // hop 2: price → playtime
    const path = data.paths.find(q => q.order === group && q.price === price && q.play === play);
    if (path) links.push({ source: index.get(price), target: index.get(play), value: path.value, path });
  })));

  const sankey = d3.sankey().nodeWidth(14).nodePadding(14).nodeSort(null).linkSort(null)
    .extent([[120, 30], [W - 110, H - 8]]);
  const graph = sankey({ nodes, links });
  const startY = new Map(graph.nodes.map(n => [n.id, [n.y0, n.y1]]));   // for "Reset layout"

  const through = (path, id) => path.order === id || path.price === id || path.play === id;
  const nodeTotal = id => d3.sum(data.paths.filter(q => through(q, id)), q => q.value);
  const both = (a, b) => d3.sum(data.paths.filter(q => through(q, a) && through(q, b)), q => q.value);
  const columnOf = new Map(data.nodes.map(n => [n.id, n.column]));
  let selected = null;

  // While a group is selected, the tooltip of every group in the OTHER columns says how many of the selected
  // games pass through it (groups in the selected column share no games with it, so they add nothing).
  const showsCount = d => selected !== null && d.id !== selected && columnOf.get(d.id) !== columnOf.get(selected);
  const ORDER_NOUN = { '1st game': '1st games', '2nd game': '2nd games', '3rd–4th': '3rd–4th games', '5th or later': '5th-or-later games' };
  const describe = id => {                // [verb phrase, noun phrase] for the selected group, used in tooltips
    const col = columnOf.get(id);
    if (col === 0) return [`are ${ORDER_NOUN[id]}`, ORDER_NOUN[id]];
    if (col === 1) return id === 'Free' ? ['are free', 'free games'] : [`cost ${id}`, `${id} games`];
    const lower = id.replace('Under', 'under');
    return [`average ${lower} of play`, `games averaging ${lower}`];
  };

  const svg = d3.select('#c3').append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', 'Sankey diagram of 6,170 games by release order, price and average playtime. 57% are first games.');
  const tip = d3.select('#tip3');

  // column headings
  [['RELEASE ORDER', 120, 'start'], ['PRICE', W / 2, 'middle'], ['AVERAGE PLAYTIME', W - 110, 'end']].forEach(([t, x, anchor]) =>
    svg.append('text').attr('x', x).attr('y', 14).attr('text-anchor', anchor)
      .attr('font-size', 13).attr('font-weight', 700).attr('fill', LABEL).text(t));   // axis-title size: see theme.js

  // DOM order sets Tab order: the 14 nodes first, then the bands, then the labels on top.
  const nodeG = svg.append('g').selectAll('g').data(graph.nodes).join('g').attr('class', 'node')
    .attr('tabindex', 0).attr('role', 'button')
    .attr('aria-label', d => `Highlight ${d.id}, ${fmt(nodeTotal(d.id))} games`);
  const shade = new Map(data.nodes.map(n => [n.id, NODE_SHADES[data.nodes.filter(m => m.column === n.column).indexOf(n)]]));
  const rects = nodeG.append('rect').attr('width', d => d.x1 - d.x0).attr('fill', d => shade.get(d.id))
    .attr('stroke', '#fff').attr('stroke-width', 1);
  // dark outline for the selected node, in its own layer above all nodes so an overlapping node can't hide it
  // (raising the node itself would change the Tab order)
  const outline = svg.append('rect').attr('fill', 'none').attr('stroke', SELECTED_EDGE).attr('stroke-width', 2)
    .attr('pointer-events', 'none').attr('display', 'none');
  function placeOutline() {
    const n = graph.nodes.find(q => q.id === selected);
    if (!n) { outline.attr('display', 'none'); return; }
    outline.attr('display', null).attr('x', n.x0).attr('y', n.y0).attr('width', n.x1 - n.x0).attr('height', Math.max(1, n.y1 - n.y0));
  }

  // Bands: ONE band per pair of connected nodes (e.g. "1st game → Free"), merged from the per-path
  // segments above. The segments are never drawn; they only give each band's position and let a
  // selection be drawn as the matching piece inside each band.
  const bandData = d3.groups(graph.links, l => `${l.source.id}|${l.target.id}`).map(([key, subs]) => ({
    key, subs, source: subs[0].source, target: subs[0].target, value: d3.sum(subs, l => l.value),
  }));
  const selectedIn = band => (selected === null ? 0 : d3.sum(band.subs.filter(l => through(l.path, selected)), l => l.value));

  const bandG = svg.append('g').attr('fill', 'none');
  const bands = bandG.selectAll('path').data(bandData).join('path').attr('stroke', BAND)
    .attr('aria-label', d => `${d.source.id} to ${d.target.id}: ${fmt(d.value)} games`);
  // Band tooltip, one plain sentence: "600 1st games are free (10% of all 6,170 games)".
  // With a group highlighted, a second sentence about the highlighted games:
  //   band touches it  -> "That's 17% of all 1st games."
  //   band doesn't     -> "Of these, 300 (50%) are 1st games."  (or "None of these are 1st games.")
  const bandTip = band => {
    let html = `<b>${band.source.id} → ${band.target.id}</b>${fmt(band.value)} ${describe(band.source.id)[1]} `
      + `${describe(band.target.id)[0]} (${pct(band.value, total)} of ${ALL})`;
    if (selected === band.source.id || selected === band.target.id) {
      html += `<br>That's ${pct(band.value, nodeTotal(selected))} of all ${describe(selected)[1]}.`;
    } else if (selected !== null) {
      const k = selectedIn(band);
      html += k > 0 ? `<br>Of these, <strong>${fmt(k)} (${pct(k, band.value)})</strong> ${describe(selected)[0]}.`
        : `<br>None of these ${describe(selected)[0]}.`;
    }
    return html;
  };
  bindTip(bands, tip, bandTip);
  // highlight layer: the selected games inside each band, drawn on top. It takes the mouse, so where a
  // selected piece crosses unselected bands, hovering shows the selected piece's tooltip; elsewhere the
  // band underneath shows its own. (Mouse only: keyboard users get the same text by focusing the band.)
  const highlightG = svg.append('g').attr('class', 'highlights').attr('fill', 'none');
  const wrap = tip.node().parentNode;
  const pieceTip = d => bandTip(d.band);   // a highlighted piece says the same as the band it sits in

  // merge contiguous segments into one band shape: span from the top of the first to the bottom of the last
  function merge(subs) {
    const top0 = d3.min(subs, l => l.y0 - l.width / 2), bot0 = d3.max(subs, l => l.y0 + l.width / 2);
    const top1 = d3.min(subs, l => l.y1 - l.width / 2), bot1 = d3.max(subs, l => l.y1 + l.width / 2);
    return { source: subs[0].source, target: subs[0].target, y0: (top0 + bot0) / 2, y1: (top1 + bot1) / 2, width: bot0 - top0 };
  }
  const bandPath = d3.sankeyLinkHorizontal();

  // labels: release order to the left of column 0, price and playtime to the right; clickable like the node
  const labels = svg.append('g').selectAll('text').data(graph.nodes).join('text').attr('class', 'node-label')
    .attr('font-size', 12).attr('fill', LABEL)
    .attr('text-anchor', d => (d.column === 0 ? 'end' : 'start')).text(d => d.id)
    .on('click', (event, d) => toggle(d.id));

  // ---- drawing ----
  function layout() {                     // positions, after a drag or reset
    sankey.update(graph);
    rects.attr('x', d => d.x0).attr('y', d => d.y0).attr('height', d => Math.max(1, d.y1 - d.y0));
    placeOutline();
    labels.attr('x', d => (d.column === 0 ? d.x0 - 10 : d.x1 + 8)).attr('y', d => (d.y0 + d.y1) / 2 + 4);
    bandData.forEach(b => Object.assign(b, merge(b.subs)));
    bands.attr('d', bandPath).attr('stroke-width', d => Math.max(1, d.width));
    drawHighlight();
  }

  function drawHighlight() {
    // for each band, the segments through the selected node form one contiguous piece
    const pieces = selected === null ? [] : bandData
      .map(b => ({ band: b, subs: b.subs.filter(l => through(l.path, selected)) }))
      .filter(p => p.subs.length)
      .map(p => ({ key: p.band.key, band: p.band, value: d3.sum(p.subs, l => l.value), ...merge(p.subs) }));
    highlightG.selectAll('path').data(pieces, d => d.key).join('path')
      .attr('stroke', HIGHLIGHT).attr('stroke-opacity', 0.95)
      .attr('d', bandPath).attr('stroke-width', d => Math.max(1, d.width))
      .on('mousemove', (event, d) => { const [x, y] = d3.pointer(event, wrap); showTip(tip, x, y, pieceTip(d)); })
      .on('mouseleave', () => hideTip(tip));
  }

  function paint() {                      // colors and state, after a selection change
    bands.attr('stroke', selected === null ? BAND : BAND_FADED)
      .attr('stroke-opacity', selected === null ? 0.55 : 0.45);
    drawHighlight();
    rects.attr('fill', d => (d.id === selected ? HIGHLIGHT : shade.get(d.id)));
    placeOutline();
    nodeG.attr('aria-pressed', d => String(d.id === selected));
    labels.attr('font-weight', d => (d.id === selected ? 700 : 400));
    nodeG.attr('aria-label', d => `Highlight ${d.id}, ${fmt(nodeTotal(d.id))} games`
      + (showsCount(d) ? `. ${fmt(both(selected, d.id))} of them ${describe(selected)[0]}` : ''));

    const st = d3.select('#state3').html('');
    if (selected) {
      const n = nodeTotal(selected);
      st.append('span').text(`Highlighting: ${fmt(n)} ${describe(selected)[1]} (${pct(n, total)} of ${ALL}).`);
    }   // the Reset button below clears the highlight (and the layout)   // nothing selected: leave it empty (the hint under the questions already says how)
  }

  function toggle(id) { selected = selected === id ? null : id; paint(); }

  function move(d, dy) {                  // shift a node vertically, clamped inside the chart
    const h = d.y1 - d.y0, y0 = Math.max(24, Math.min(H - 4 - h, d.y0 + dy));
    d.y0 = y0; d.y1 = y0 + h;
  }

  // ---- interactions ----
  const nodeTip = (el, d) => {
    const n = nodeTotal(d.id);
    // "3,547 1st games (57% of all 6,170 games)", then one line that depends on the highlight
    let html = `<b>${d.id}</b>${fmt(n)} ${describe(d.id)[1]} (${pct(n, total)} of ${ALL})`;
    if (selected === null) html += '<br><i>Click to follow these games across the chart.</i>';
    else if (d.id === selected) html += '<br><i>Highlighted. Click again to clear.</i>';
    else if (showsCount(d)) {             // always from the highlighted group: "Of the 3,547 1st games, 816 (23%) average under 1 hr of play"
      const s = nodeTotal(selected), k = both(selected, d.id);
      // (<strong>, not <b>: .tip b is styled as the tooltip's heading line)
      html += `<br>Of the ${fmt(s)} ${describe(selected)[1]}, <strong>${fmt(k)} (${pct(k, s)})</strong> ${describe(d.id)[0]}.`;
    } else html += '<br><i>Click to highlight this group instead.</i>';
    showTipBeside(tip, el.querySelector('rect'), html);
  };

  nodeG
    .on('click', (event, d) => toggle(d.id))
    .on('keydown', function (event, d) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(d.id); }
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {   // keyboard alternative to dragging
        event.preventDefault();
        move(d, event.key === 'ArrowUp' ? -10 : 10); layout(); nodeTip(this, d);
      }
      if (event.key === 'Escape') hideTip(tip);
    })
    .on('mouseenter focus', function (event, d) { nodeTip(this, d); })
    .on('mouseleave blur', () => hideTip(tip))
    .call(d3.drag().clickDistance(4)
      .on('start', function () { d3.select(this).classed('dragging', true); hideTip(tip); })
      .on('drag', (event, d) => { move(d, event.dy); layout(); })
      .on('end', function () { d3.select(this).classed('dragging', false); }));

  // Reset: put every node back where it started AND clear the highlight
  d3.select('#resetLayout3').on('click', () => {
    graph.nodes.forEach(n => { [n.y0, n.y1] = startY.get(n.id); });
    selected = null;
    hideTip(tip);
    layout();
    paint();
  });

  layout();
  paint();
}
