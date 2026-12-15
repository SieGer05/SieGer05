// Shared drawing helpers: themes, the build-hold-clear-rebuild animation,
// section headers, a pixel font and a little text layout.

export const WIDTH = 840;
export const CYCLE = 12; // seconds for one build, hold, clear, rebuild loop
export const MAX_DELAY = 2.2; // the last square must clear before the loop restarts
export const FONT = "ui-monospace,'SFMono-Regular','SF Mono','JetBrains Mono',Menlo,Consolas,'Liberation Mono',monospace";

export const THEMES = {
  dark: {
    name: 'dark',
    panel: '#0b0b0e',
    panelStroke: '#1c1c22',
    tile: '#101015',
    text: '#f1f1f3',
    dim: '#8b8b96',
    faint: '#4b4b55',
    empty: '#1a1013',
    red: '#ff2b2b',
    redText: '#ff4545',
    // Portrait ramp, dark to light.
    ramp: ['#2c0508', '#4e090d', '#760e14', '#9e131a', '#c81a22', '#ec2a30', '#ff554e', '#ff8a80', '#ffc0b6'],
    // Contribution levels 1 to 4.
    heat: ['#4a0b10', '#8f1219', '#d11d25', '#ff3a3a'],
    glow: '#ff8f84',
    slab: ['#ff6a6a', '#ff3333', '#e8222a', '#c91920', '#a8141a'],
    langs: ['#ff2b2b', '#f4efe9', '#ff8a80', '#b3121a', '#5e5e68', '#3a2a2d'],
    noise: '#7a1016',
  },
  light: {
    name: 'light',
    panel: '#fbf7f1',
    panelStroke: '#eadfd1',
    tile: '#f4ede3',
    text: '#1b1a1f',
    dim: '#7d7369',
    faint: '#b9ada1',
    empty: '#f0e3d8',
    red: '#e01b1b',
    redText: '#d51a1a',
    ramp: ['#5a0a0f', '#7d0e14', '#a3131a', '#c71a21', '#e5262c', '#f4514b', '#f8827a', '#fbb0a7', '#fdd8d1'],
    heat: ['#f6b8b0', '#f06e66', '#e0262c', '#a90f16'],
    glow: '#ff6b62',
    slab: ['#f8827a', '#ef3d3d', '#e0262c', '#c41a20', '#a3131a'],
    langs: ['#e01b1b', '#2a2730', '#f8827a', '#8f0f15', '#a79c92', '#d9ccbf'],
    noise: '#f3b3ab',
  },
};

export const esc = (s) => String(s)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export const r1 = (n) => Math.round(n * 10) / 10;

// A seeded random source, so every run draws the same picture.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Collects animation delays and turns each into a short CSS class.
export class Delays {
  constructor() { this.used = new Map(); }
  cls(seconds) {
    const step = Math.round(Math.min(MAX_DELAY, Math.max(0, seconds)) * 20); // 50 ms steps
    if (!this.used.has(step)) this.used.set(step, `d${step}`);
    return this.used.get(step);
  }
  css() {
    return [...this.used].map(([step, name]) => `.${name}{animation-delay:${(step / 20).toFixed(2)}s}`).join('');
  }
}

export function baseCss(theme, delays, extra = '') {
  const c = CYCLE;
  return `<style>
text{font-family:${FONT}}
.p{animation:pop ${c}s cubic-bezier(.2,.8,.3,1) infinite both;transform-box:fill-box;transform-origin:center}
.f{animation:fade ${c}s ease-out infinite both}
.n{animation:noise ${c}s linear infinite both}
.g{animation:glow 1.6s ease-in-out infinite alternate}
@keyframes pop{0%{opacity:0;transform:scale(.1)}2.5%{opacity:1;transform:scale(1.3)}4.5%{opacity:1;transform:scale(1)}78%{opacity:1;transform:scale(1)}81%{opacity:0;transform:scale(.1)}100%{opacity:0;transform:scale(.1)}}
@keyframes fade{0%{opacity:0;transform:translateX(-6px)}4%{opacity:1;transform:translateX(0)}78%{opacity:1;transform:translateX(0)}81%{opacity:0}100%{opacity:0}}
@keyframes noise{0%{opacity:0}1%{opacity:.9}8%{opacity:.6}13%{opacity:0}100%{opacity:0}}
@keyframes glow{from{opacity:.55}to{opacity:1}}
${delays.css()}${extra}
@media (prefers-reduced-motion:reduce){.p,.f,.g{animation:none}.n{display:none}}
</style>`;
}

export function svgDoc({ width = WIDTH, height, title, theme, delays, body, css = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t">
<title id="t">${esc(title)}</title>
${baseCss(theme, delays, css)}
${body}
</svg>
`;
}

export function panel(theme, x, y, w, h, rx = 10) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${theme.panel}" stroke="${theme.panelStroke}"/>`;
}

// "■ label  command" like the section heads in a terminal README.
export function sectionHead(theme, delays, x, y, label, command = '', delay = 0) {
  const labelWidth = label.length * 9.4;
  return `<g class="f ${delays.cls(delay)}">
<rect x="${x}" y="${y - 10}" width="10" height="10" rx="1.5" fill="${theme.red}"/>
<text x="${x + 18}" y="${y}" font-size="15.5" font-weight="700" fill="${theme.text}">${esc(label)}</text>
${command ? `<text x="${r1(x + 26 + labelWidth)}" y="${y}" font-size="12" fill="${theme.dim}" xml:space="preserve">${esc(command)}</text>` : ''}
</g>`;
}

// Monospace word wrap by character count.
export function wrap(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line) line = word;
    else if ((line + ' ' + word).length <= maxChars) line += ' ' + word;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

export const fmt = (n) => Number(n).toLocaleString('en-US');

// A 5x7 pixel font. "#" is a lit square.
const GLYPHS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#..##', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  J: ['..###', '....#', '....#', '....#', '#...#', '#...#', '#####'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'],
  5: ['#####', '#....', '#....', '####.', '....#', '....#', '####.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
};

// Returns the lit cells of a word as {x, y} in grid units, plus the grid size.
export function pixelWord(word) {
  const cells = [];
  let cx = 0;
  for (const ch of String(word).toUpperCase()) {
    const glyph = GLYPHS[ch] ?? GLYPHS[' '];
    glyph.forEach((row, y) => [...row].forEach((v, x) => { if (v === '#') cells.push({ x: cx + x, y }); }));
    cx += glyph[0].length + 1;
  }
  return { cells, cols: Math.max(0, cx - 1), rows: 7 };
}

// Colors a brand icon so it stays visible on the theme's tiles.
export function iconColor(hex, theme) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (theme.name === 'dark' && lum < 0.22) return '#e9e9ee';
  // Mid-dark brand colours fade on black: lift them a third of the way to white.
  if (theme.name === 'dark' && lum < 0.5) return '#' + [r, g, b].map((v) => Math.round(v + (255 - v) * 0.35).toString(16).padStart(2, '0')).join('');
  if (theme.name === 'light' && lum > 0.9) return '#3a3640';
  return hex;
}
