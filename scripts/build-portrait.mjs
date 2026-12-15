// Turns source/portrait.webp into data/portrait.json: a grid of brightness levels
// that the hero card draws as squares. Run it again only when the photo changes:
//   node scripts/build-portrait.mjs [--cols 52] [--crop x:y:w:h] [--gamma 1.45] [--mask "x0,y0,x1,y1;..."]
// Needs ffmpeg on the PATH. The daily workflow never runs it.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};

const cols = Number(arg('cols', 52));
const rows = cols;
// Defaults fit source/portrait.webp (1024 x 1024): the head centered, the waving hand masked out.
const [cx, cy, cw, ch] = arg('crop', '170:30:720:720').split(':').map(Number);
const LEVELS = 9;
const GAMMA = Number(arg('gamma', 1.45));
// Rectangles of the photo to leave out, in photo pixels.
const MASKS = arg('mask', '0,0,305,1024;0,555,348,1024')
  .split(';').filter(Boolean).map((r) => r.split(',').map(Number));

const raw = execFileSync('ffmpeg', [
  '-v', 'error',
  '-i', path.join(root, 'source', 'portrait.webp'),
  '-vf', `crop=${cw}:${ch}:${cx}:${cy},scale=${cols}:${rows}:flags=area,format=rgba`,
  '-f', 'rawvideo', '-',
], { maxBuffer: 1 << 24 });

const cells = [];
for (let i = 0; i < cols * rows; i++) {
  const [r, g, b, a] = raw.subarray(i * 4, i * 4 + 4);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const sx = cx + ((i % cols) + 0.5) * (cw / cols);
  const sy = cy + (Math.floor(i / cols) + 0.5) * (ch / rows);
  const masked = MASKS.some(([x0, y0, x1, y1]) => sx >= x0 && sx < x1 && sy >= y0 && sy < y1);
  cells.push({ luma, visible: a > 110 && !masked });
}

// Stretch contrast over the visible cells only, so the face uses the whole ramp.
const lumas = cells.filter((c) => c.visible).map((c) => c.luma).sort((x, y) => x - y);
const lo = lumas[Math.floor(lumas.length * 0.03)];
const hi = lumas[Math.floor(lumas.length * 0.985)];

const grid = [];
for (let y = 0; y < rows; y++) {
  let line = '';
  for (let x = 0; x < cols; x++) {
    const c = cells[y * cols + x];
    if (!c.visible) { line += '.'; continue; }
    const t = Math.min(1, Math.max(0, (c.luma - lo) / (hi - lo)));
    line += String(Math.round(Math.pow(t, GAMMA) * (LEVELS - 1)));
  }
  grid.push(line);
}

writeFileSync(
  path.join(root, 'data', 'portrait.json'),
  JSON.stringify({ cols, rows, levels: LEVELS, grid }, null, 1) + '\n',
);
console.log(`portrait: ${cols}x${rows}, ${cells.filter((c) => c.visible).length} visible cells`);
console.log(grid.join('\n'));
