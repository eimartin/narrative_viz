// Shared colors and number formats.
// Approximate Steam interface colors.
export const ACCENT = '#66c0f4';       // Steam light blue: the one pop-out color (marks)
export const ACCENT_TEXT = '#417a9b';  // darker Steam blue for accent text (contrast on white)
export const INK = '#000';             // text and rules (black)
export const MUTED = '#4e697d';        // secondary text
export const GRID = '#e3eaf0';         // gridlines

// Release-order groups, light to dark; "1st game" gets the accent.
export const GROUP_COLOR = {
  '1st game': ACCENT,
  '2nd game': '#ccd8e3',
  '3rd–4th': '#7c8ea3',
  '5th or later': '#2a475e',
};

// Axis text should look the same size on every chart: about 12px for tick labels and 13px for axis titles
// on screen. Each SVG has a different viewBox width and is drawn into a different column width, so the
// font-size each chart uses is that target divided by how much its SVG is scaled down (at desktop width).
export const fmt = d3.format(',');
export const pct = (a, b) => `${Math.round((a / b) * 100)}%`;
