// Entry point: load the four JSON files (made by scripts/prep_data.py), draw each chart, set up the stepper.
import { drawReleases } from './releases.js';
import { drawHistogram } from './histogram.js';
import { drawComposition } from './composition.js';
import { drawSankey } from './sankey.js';
import { initStepper } from './stepper.js';

initStepper();

try {
  const [rel, hist, comp, sankey] = await Promise.all([
    d3.json('data/releases.json'), d3.json('data/histogram.json'), d3.json('data/composition.json'), d3.json('data/sankey.json'),
  ]);
  drawReleases(rel);
  drawHistogram(hist);
  drawComposition(comp);
  drawSankey(sankey);
} catch (err) {
  // usually means the page was opened from file:// instead of a local server
  document.getElementById('loadError').hidden = false;
  console.error(err);
}
