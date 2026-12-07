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

// Axis text should look the same size on every chart: 12px for tick labels and 13px for axis titles on
// screen. Every chart column is about 690px wide at desktop width and every chart has a 690-wide viewBox, so one viewBox unit
// is one pixel and those sizes are used as-is. On narrower windows everything scales down together.
export const fmt = d3.format(',');
export const pct = (a, b) => `${Math.round((a / b) * 100)}%`;
