// Entry point: load the three JSON files (made by scripts/prep_data.py), draw each chart, set up the stepper.
import { drawHistogram } from './histogram.js';
import { drawComposition } from './composition.js';
import { drawSankey } from './sankey.js';
import { initStepper } from './stepper.js';

initStepper();

try {
  const [hist, comp, sankey] = await Promise.all([
    d3.json('data/histogram.json'), d3.json('data/composition.json'), d3.json('data/sankey.json'),
  ]);
  drawHistogram(hist);
  drawComposition(comp);
  drawSankey(sankey);
} catch (err) {
  // usually means the page was opened from file:// instead of a local server
  document.getElementById('loadError').hidden = false;
  console.error(err);
}
