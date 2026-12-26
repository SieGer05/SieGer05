// One function per card. Each returns a complete SVG document for one theme.
import { createHash } from 'node:crypto';
import {
  WIDTH, MAX_DELAY, Delays, svgDoc, panel, sectionHead, esc, r1, rng, wrap, fmt, pixelWord, iconColor,
} from './svg.mjs';

const clampDelay = (s) => Math.min(MAX_DELAY, Math.max(0, s));
const pct = (seconds, total) => `${((seconds / total) * 100).toFixed(2)}%`;
const shortDate = (iso) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');

// ─── hero: pixel portrait + pixel wordmark ──────────────────────────────────
export function hero(theme, { config, portrait }) {
  const d = new Delays();
  const rand = rng(7);
  const H = 330;
  const out = [];

  // Portrait panel.
  const P = { x: 0, y: 0, w: 330, h: H };
  const pad = 12;
  const pitch = (P.w - pad * 2) / portrait.cols;
  const cell = r1(pitch - 0.9);
  out.push(panel(theme, P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1));
  out.push(`<defs><pattern id="pg" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse" x="${P.x + pad}" y="${P.y + pad}"><rect width="${cell}" height="${cell}" rx="0.6" fill="${theme.empty}" opacity="${theme.name === 'dark' ? 0.55 : 0.8}"/></pattern></defs>`);
  out.push(`<rect x="${P.x + pad}" y="${P.y + pad}" width="${r1(pitch * portrait.cols)}" height="${r1(pitch * portrait.rows)}" fill="url(#pg)"/>`);
  const rampCss = theme.ramp.map((c, i) => `.c${i}{fill:${c}}`).join('');
  const total = portrait.rows + portrait.cols * 0.5;
  portrait.grid.forEach((line, row) => {
    [...line].forEach((v, col) => {
      if (v === '.') return;
      const delay = clampDelay(((row + col * 0.5) / total) * 1.75 + rand() * 0.4);
      out.push(`<rect x="${r1(P.x + pad + col * pitch)}" y="${r1(P.y + pad + row * pitch)}" width="${cell}" height="${cell}" rx="0.6" class="p ${d.cls(delay)} c${v}"/>`);
    });
  });

  // Wordmark panel.
  const N = { x: 346, y: 0, w: WIDTH - 346, h: 214 };
  out.push(panel(theme, N.x + 0.5, N.y + 0.5, N.w - 1, N.h - 1));
  const word = pixelWord(config.wordmark);
  const wp = Math.min(19, (N.w - 56) / word.cols);
  const wc = r1(wp - 3);
  const ox = N.x + (N.w - word.cols * wp + (wp - wc)) / 2;
  const oy = N.y + (N.h - word.rows * wp + (wp - wc)) / 2;
  const reds = theme.name === 'dark' ? [theme.red, '#e8161f', '#ff4242', theme.red] : [theme.red, '#c8141b', '#f0302f', theme.red];
  // Stray squares that flash while the name assembles.
  const spanCols = Math.floor((N.w - 24) / wp);
  const spanRows = Math.floor((N.h - 24) / wp);
  const sx = N.x + (N.w - spanCols * wp) / 2;
  const sy = N.y + (N.h - spanRows * wp) / 2;
  for (let i = 0; i < 70; i++) {
    const cx = Math.floor(rand() * spanCols);
    const cy = Math.floor(rand() * spanRows);
    out.push(`<rect x="${r1(sx + cx * wp)}" y="${r1(sy + cy * wp)}" width="${wc}" height="${wc}" rx="1" fill="${theme.noise}" class="n ${d.cls(rand() * 1.1)}"/>`);
  }
  for (const c of word.cells) {
    const delay = clampDelay(0.35 + rand() * 1.3 + c.x * 0.012);
    out.push(`<rect x="${r1(ox + c.x * wp)}" y="${r1(oy + c.y * wp)}" width="${wc}" height="${wc}" rx="1.2" fill="${reds[Math.floor(rand() * reds.length)]}" class="p ${d.cls(delay)}"/>`);
  }

  // Tagline and facts under the wordmark.
  const tx = N.x + 4;
  const lines = wrap(config.tagline, 52);
  lines.forEach((line, i) => {
    out.push(`<text x="${tx}" y="${248 + i * 20}" font-size="15" font-weight="700" fill="${theme.text}" class="f ${d.cls(1.2 + i * 0.1)}">${esc(line)}</text>`);
  });
  const facts = [config.location, ...(config.facts ?? [])].filter(Boolean);
  const fy = 248 + lines.length * 20 + 8;
  facts.forEach((fact, i) => {
    const y = fy + i * 20;
    out.push(`<g class="f ${d.cls(1.45 + i * 0.12)}"><rect x="${tx}" y="${y - 8}" width="8" height="8" rx="1" fill="${theme.red}"/><text x="${tx + 16}" y="${y}" font-size="12" fill="${theme.dim}">${esc(fact)}</text></g>`);
  });

  return svgDoc({ height: H, title: `${config.wordmark}: ${config.tagline}. ${config.location}`, theme, delays: d, body: out.join('\n'), css: rampCss });
}

// ─── about: git log --graph ─────────────────────────────────────────────────
export function about(theme, { config }) {
  const d = new Delays();
  const entries = config.about ?? [];
  const rowH = 36;
  const top = 74;
  const H = top + entries.length * rowH + 4;
  const out = [panel(theme, 0.5, 0.5, WIDTH - 1, H - 1)];
  out.push(sectionHead(theme, d, 20, 36, 'about', 'git log --graph'));
  const gx = 38;
  if (entries.length > 1) {
    const y1 = top - 4;
    const y2 = top + (entries.length - 1) * rowH - 4;
    out.push(`<rect x="${gx - 1.5}" y="${y1}" width="3" height="${y2 - y1}" fill="${theme.red}" class="v"/>`);
  }
  entries.forEach((e, i) => {
    const y = top + i * rowH;
    const delay = 0.25 + i * 0.3;
    const hash = createHash('sha1').update(`${e.message}${e.when}`).digest('hex').slice(0, 7);
    const node = e.head
      ? `<rect x="${gx - 7}" y="${y - 11}" width="14" height="14" rx="2" fill="${theme.panel}" stroke="${theme.red}" stroke-width="3"/>`
      : `<rect x="${gx - 6}" y="${y - 10}" width="12" height="12" rx="2" fill="${theme.red}"/>`;
    out.push(`<g class="p ${d.cls(delay)}">${node}</g>`);
    const head = e.head ? `<tspan fill="${theme.redText}" font-weight="700">(HEAD → main)</tspan> ` : '';
    out.push(`<text x="64" y="${y}" font-size="13" fill="${theme.text}" class="f ${d.cls(delay + 0.08)}" xml:space="preserve"><tspan fill="${theme.dim}">${hash}</tspan> ${head}<tspan font-weight="600">${esc(e.message)}</tspan></text>`);
    if (e.when) out.push(`<text x="${WIDTH - 20}" y="${y}" font-size="11" fill="${theme.dim}" text-anchor="end" class="f ${d.cls(delay + 0.15)}">${esc(e.when)}</text>`);
  });
  // The graph line draws down alongside the commits, once.
  const css = `.v{animation:grow ${(0.25 + entries.length * 0.3).toFixed(2)}s ease-out both;transform-box:fill-box;transform-origin:top}@keyframes grow{0%{transform:scaleY(0)}100%{transform:scaleY(1)}}@media (prefers-reduced-motion:reduce){.v{animation:none}}`;
  return svgDoc({ height: H, title: `About: ${entries.map((e) => e.message).join('; ')}`, theme, delays: d, body: out.join('\n'), css });
}

// ─── stack: ls ~/stack ──────────────────────────────────────────────────────
export function stack(theme, { config, icons }) {
  const d = new Delays();
  const items = config.stack ?? [];
  const perRow = 8;
  const gap = 10;
  const tw = (WIDTH - 40 - gap * (perRow - 1)) / perRow;
  const th = 90;
  const top = 58;
  const rows = Math.ceil(items.length / perRow);
  const H = top + rows * (th + gap) + 10;
  const out = [panel(theme, 0.5, 0.5, WIDTH - 1, H - 1)];
  const cmd = `ls ~/stack | wc -l`;
  out.push(sectionHead(theme, d, 20, 36, 'stack', cmd));
  out.push(`<text x="${r1(46 + 5 * 9.4 + cmd.length * 7.25 + 10)}" y="36" font-size="12" font-weight="700" fill="${theme.text}" class="f ${d.cls(0.1)}">${items.length}</text>`);
  items.forEach((item, i) => {
    const icon = icons[item.icon];
    const x = 20 + (i % perRow) * (tw + gap);
    const y = top + Math.floor(i / perRow) * (th + gap);
    const cx = x + tw / 2;
    const delay = 0.2 + i * 0.11;
    const glyph = icon
      ? `<g transform="translate(${r1(cx - 15)} ${y + 16}) scale(1.25)"><path d="${icon.path}" fill="${iconColor(icon.hex, theme)}"/></g>`
      : `<rect x="${r1(cx - 12)}" y="${y + 18}" width="24" height="24" rx="4" fill="${theme.red}"/>`;
    out.push(`<g class="p ${d.cls(delay)}"><rect x="${r1(x)}" y="${y}" width="${r1(tw)}" height="${th}" rx="8" fill="${theme.tile}"/>${glyph}</g>`);
    out.push(`<text x="${r1(cx)}" y="${y + 72}" font-size="11" font-weight="600" fill="${theme.text}" text-anchor="middle" class="f ${d.cls(delay + 0.1)}">${esc(item.label)}</text>`);
  });
  return svgDoc({ height: H, title: `Stack: ${items.map((s) => s.label).join(', ')}`, theme, delays: d, body: out.join('\n') });
}

// ─── stats: bars + language waffle ──────────────────────────────────────────
const BAR_LABELS = { commits: 'commits', prs: 'PRs', issues: 'issues', repos: 'repos', stars: 'stars', followers: 'followers' };

export function stats(theme, { config, data }) {
  const d = new Delays();
  const rand = rng(11);
  const H = 300;
  const out = [panel(theme, 0.5, 0.5, WIDTH - 1, H - 1)];

  // Bars.
  out.push(sectionHead(theme, d, 20, 36, 'stats'));
  const keys = config.stats?.bars ?? ['commits', 'prs', 'issues', 'stars', 'repos'];
  const values = keys.map((k) => data.counts[k] ?? 0);
  const max = Math.max(1, ...values);
  const barW = 58;
  const barGap = 24;
  const base = 248;
  const slabH = 8;
  const slabPitch = 11;
  const maxSlabs = 15;
  keys.forEach((key, b) => {
    const v = values[b];
    const n = v > 0 ? Math.max(1, Math.round(maxSlabs * Math.sqrt(v / max))) : 0;
    const x = 28 + b * (barW + barGap);
    for (let k = 0; k < n; k++) {
      const y = base - (k + 1) * slabPitch + (slabPitch - slabH);
      const fromTop = n - 1 - k;
      const color = theme.slab[Math.min(theme.slab.length - 1, fromTop)];
      out.push(`<rect x="${x}" y="${y}" width="${barW}" height="${slabH}" rx="1.5" fill="${color}" class="p ${d.cls(0.2 + b * 0.16 + k * 0.06)}"/>`);
    }
    const topY = base - n * slabPitch + (slabPitch - slabH);
    out.push(`<text x="${x + barW / 2}" y="${topY - 10}" font-size="16" font-weight="700" fill="${theme.text}" text-anchor="middle" class="f ${d.cls(0.3 + b * 0.16 + n * 0.06)}">${fmt(v)}</text>`);
    out.push(`<text x="${x + barW / 2}" y="${base + 22}" font-size="12" fill="${theme.dim}" text-anchor="middle" class="f ${d.cls(0.15 + b * 0.16)}">${BAR_LABELS[key] ?? key}</text>`);
  });

  // Language waffle, 10 x 10.
  const lx = 470;
  out.push(sectionHead(theme, d, lx, 36, 'languages'));
  const langs = data.languages;
  const raw = langs.map((l) => l.share * 100);
  const cells = raw.map(Math.floor);
  let left = 100 - cells.reduce((s, n) => s + n, 0);
  raw.map((v, i) => ({ i, rem: v - Math.floor(v) })).sort((a, b) => b.rem - a.rem).forEach(({ i }) => { if (left-- > 0) cells[i]++; });
  const owner = [];
  cells.forEach((n, i) => { for (let k = 0; k < n; k++) owner.push(i); });
  const wp = 18.4;
  const wc = 15;
  const wy = 62;
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const li = owner[i] ?? langs.length - 1;
    out.push(`<rect x="${r1(lx + col * wp)}" y="${r1(wy + row * wp)}" width="${wc}" height="${wc}" rx="1.5" fill="${theme.langs[li % theme.langs.length]}" class="p ${d.cls(0.2 + i * 0.014 + rand() * 0.15)}"/>`);
  }
  const legX = lx + 10 * wp + 22;
  langs.forEach((l, i) => {
    const y = 76 + i * 26;
    out.push(`<g class="f ${d.cls(0.6 + i * 0.12)}"><rect x="${legX}" y="${y - 9}" width="10" height="10" rx="1.5" fill="${theme.langs[i % theme.langs.length]}"/><text x="${legX + 18}" y="${y}" font-size="12" font-weight="600" fill="${theme.text}">${esc(l.name)}</text><text x="${WIDTH - 20}" y="${y}" font-size="11" fill="${theme.dim}" text-anchor="end">${(l.share * 100).toFixed(1)}%</text></g>`);
  });
  if (config.stats?.excludeLanguages?.length) {
    out.push(`<text x="${lx}" y="${base + 22}" font-size="10" fill="${theme.faint}" class="f ${d.cls(1.2)}">by bytes in public repos, excluding ${esc(config.stats.excludeLanguages.join(', '))}</text>`);
  }

  const summary = keys.map((k, i) => `${fmt(values[i])} ${BAR_LABELS[k] ?? k}`).join(', ');
  const langSummary = langs.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ');
  return svgDoc({ height: H, title: `Stats: ${summary}. Languages: ${langSummary}`, theme, delays: d, body: out.join('\n') });
}

// ─── streak: contribution heatmap ───────────────────────────────────────────
export function streak(theme, { data }) {
  const d = new Delays();
  const rand = rng(5);
  const H = 236;
  const out = [panel(theme, 0.5, 0.5, WIDTH - 1, H - 1)];
  out.push(sectionHead(theme, d, 20, 36, 'streak'));

  const weeks = data.calendar.weeks;
  const x0 = 54;
  const x1 = 676;
  const pitch = Math.min(13, (x1 - x0) / weeks.length);
  const cell = r1(pitch - 2.2);
  const y0 = 76;

  // Levels like GitHub's: quartiles of the non-zero days.
  const counts = weeks.flat().map((c) => c.count).filter((n) => n > 0).sort((a, b) => a - b);
  const q = (p) => counts[Math.min(counts.length - 1, Math.floor(counts.length * p))] ?? 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (n) => (n <= 0 ? 0 : n <= cuts[0] ? 1 : n <= cuts[1] ? 2 : n <= cuts[2] ? 3 : 4);

  // The longest run inside the window gets the glow.
  const flat = weeks.flat();
  let best = { start: -1, len: 0 };
  let run = { start: -1, len: 0 };
  flat.forEach((c, i) => {
    if (c.count > 0) { run = run.len ? { start: run.start, len: run.len + 1 } : { start: i, len: 1 }; if (run.len > best.len) best = { ...run }; }
    else run = { start: -1, len: 0 };
  });
  const glowDates = new Set(best.len > 1 ? flat.slice(best.start, best.start + best.len).map((c) => c.date) : []);

  // Day and month labels.
  ['Mon', 'Wed', 'Fri'].forEach((label, i) => {
    out.push(`<text x="20" y="${r1(y0 + (1 + i * 2) * pitch + cell - 1)}" font-size="10" fill="${theme.dim}" class="f ${d.cls(0.1)}">${label}</text>`);
  });
  let lastMonth = null;
  let lastLabelCol = -10;
  weeks.forEach((week, col) => {
    const first = week[0];
    const month = first.date.slice(0, 7);
    if (month !== lastMonth) {
      if (col - lastLabelCol >= 3 && col < weeks.length - 1) {
        const name = new Date(`${first.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
        out.push(`<text x="${r1(x0 + col * pitch)}" y="${y0 - 10}" font-size="10" fill="${theme.dim}" class="f ${d.cls(col * 0.03)}">${name}</text>`);
        lastLabelCol = col;
      }
      lastMonth = month;
    }
  });

  const glow = [];
  weeks.forEach((week, col) => {
    week.forEach((c) => {
      const row = c.weekday ?? new Date(`${c.date}T00:00:00Z`).getUTCDay();
      const x = r1(x0 + col * pitch);
      const y = r1(y0 + row * pitch);
      const delay = clampDelay(col * 0.034 + row * 0.012 + rand() * 0.1);
      const lv = level(c.count);
      if (glowDates.has(c.date)) {
        glow.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.5" fill="${theme.glow}" class="p ${d.cls(delay)}"/>`);
      } else {
        out.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.5" fill="${lv ? theme.heat[lv - 1] : theme.empty}" class="p ${d.cls(delay)}"/>`);
      }
    });
  });
  if (glow.length) out.push(`<g class="g">${glow.join('')}</g>`);

  // Legend under the map.
  const ly = y0 + 7 * pitch + 22;
  out.push(`<g class="f ${d.cls(1.6)}"><text x="${x0}" y="${r1(ly + 9)}" font-size="10" fill="${theme.dim}">less</text>${[theme.empty, ...theme.heat].map((c, i) => `<rect x="${x0 + 34 + i * 14}" y="${r1(ly)}" width="11" height="11" rx="1.5" fill="${c}"/>`).join('')}<text x="${x0 + 34 + 5 * 14 + 4}" y="${r1(ly + 9)}" font-size="10" fill="${theme.dim}">more</text>${glow.length ? `<rect x="${x0 + 160}" y="${r1(ly)}" width="11" height="11" rx="1.5" fill="${theme.glow}"/><text x="${x0 + 177}" y="${r1(ly + 9)}" font-size="10" fill="${theme.dim}">longest run this year</text>` : ''}</g>`);

  // Numbers on the right.
  const rx = 700;
  const { current, longest } = data.streaks;
  const range = (s) => (s.length ? `${shortDate(s.start)} – ${shortDate(s.end)}` : 'start one today');
  const blocks = [
    { big: fmt(data.calendar.total), color: theme.redText, size: 22, a: 'contributions', b: 'in the last year' },
    { big: `${current.length} ${current.length === 1 ? 'day' : 'days'}`, color: theme.text, size: 17, a: 'current streak', b: range(current) },
    { big: `${longest.length} ${longest.length === 1 ? 'day' : 'days'}`, color: theme.text, size: 17, a: 'longest streak', b: range(longest) },
  ];
  blocks.forEach((blk, i) => {
    const y = 62 + i * 58;
    out.push(`<g class="f ${d.cls(1.2 + i * 0.2)}"><text x="${rx}" y="${y}" font-size="${blk.size}" font-weight="700" fill="${blk.color}">${esc(blk.big)}</text><text x="${rx}" y="${y + 17}" font-size="10" fill="${theme.dim}">${esc(blk.a)}</text><text x="${rx}" y="${y + 30}" font-size="10" fill="${theme.faint}">${esc(blk.b)}</text></g>`);
  });

  return svgDoc({
    height: H,
    title: `${fmt(data.calendar.total)} contributions in the last year. Current streak ${current.length} days, longest ${longest.length} days.`,
    theme, delays: d, body: out.join('\n'),
  });
}

// ─── projects ───────────────────────────────────────────────────────────────
export function projectsHead(theme) {
  const d = new Delays();
  const H = 52;
  const out = [panel(theme, 0.5, 0.5, WIDTH - 1, H - 1)];
  out.push(sectionHead(theme, d, 20, 32, 'projects', 'gh repo list --pinned'));
  return svgDoc({ height: H, title: 'Projects', theme, delays: d, body: out.join('\n') });
}

export function project(theme, { repo, index }) {
  const d = new Delays();
  const W = 414;
  const H = 172;
  const out = [panel(theme, 0.5, 0.5, W - 1, H - 1)];
  const base = index * 0.15;
  // Book glyph, name and visibility.
  out.push(`<g class="f ${d.cls(base)}"><rect x="18" y="20" width="12" height="15" rx="1.5" fill="none" stroke="${theme.dim}" stroke-width="1.6"/><line x1="21.5" y1="20" x2="21.5" y2="35" stroke="${theme.dim}" stroke-width="1.6"/></g>`);
  const name = repo.name.length > 30 ? `${repo.name.slice(0, 29)}…` : repo.name;
  out.push(`<text x="40" y="33" font-size="14.5" font-weight="700" fill="${theme.redText}" class="f ${d.cls(base + 0.05)}">${esc(name)}</text>`);
  const pillX = 40 + name.length * 8.75 + 10;
  if (pillX < W - 110) {
    out.push(`<g class="f ${d.cls(base + 0.1)}"><rect x="${r1(pillX)}" y="20" width="50" height="18" rx="9" fill="none" stroke="${theme.faint}"/><text x="${r1(pillX + 25)}" y="33" font-size="10" fill="${theme.dim}" text-anchor="middle">${repo.isPrivate ? 'Private' : 'Public'}</text></g>`);
  }
  // Loader squares in the corner.
  [0, 1, 2].forEach((k) => out.push(`<rect x="${W - 54 + k * 11}" y="21" width="8" height="8" rx="1" fill="${theme.red}" class="p ${d.cls(base + 0.3 + k * 0.12)}"/>`));
  // Description.
  wrap(repo.description, 50).slice(0, 3).forEach((line, i) => {
    out.push(`<text x="18" y="${66 + i * 19}" font-size="12" fill="${theme.text}" opacity="0.86" class="f ${d.cls(base + 0.2 + i * 0.08)}">${esc(line)}</text>`);
  });
  // Language and tags.
  const lang = repo.primaryLanguage?.name;
  const parts = [lang, ...(repo.tags ?? [])].filter(Boolean);
  let x = 18;
  const pieces = [];
  if (lang) { pieces.push(`<rect x="${x}" y="${H - 31}" width="9" height="9" rx="1.5" fill="${theme.red}"/>`); x += 15; }
  parts.forEach((p, i) => {
    pieces.push(`<text x="${x}" y="${H - 23}" font-size="11" font-weight="${i === 0 && lang ? 700 : 400}" fill="${i === 0 && lang ? theme.text : theme.dim}">${esc(p)}</text>`);
    x += p.length * 6.7 + 14;
  });
  if (repo.stargazerCount > 0) pieces.push(`<text x="${W - 18}" y="${H - 23}" font-size="11" fill="${theme.dim}" text-anchor="end">★ ${repo.stargazerCount}</text>`);
  out.push(`<g class="f ${d.cls(base + 0.45)}">${pieces.join('')}</g>`);
  return svgDoc({ width: W, height: H, title: `${repo.name}: ${repo.description}`, theme, delays: d, body: out.join('\n') });
}

// ─── socials ────────────────────────────────────────────────────────────────
const SOCIAL_GLYPHS = {
  linkedin: () => `<rect x="1" y="1" width="22" height="22" rx="3.5" fill="#0A66C2"/><circle cx="6.6" cy="6.8" r="1.9" fill="#fff"/><rect x="4.9" y="9.6" width="3.4" height="9.4" fill="#fff"/><path d="M10.6 9.6h3.2v1.4c.5-.9 1.7-1.7 3.3-1.7 3.2 0 3.8 2 3.8 4.7V19h-3.3v-4.4c0-1.1 0-2.5-1.6-2.5s-1.9 1.2-1.9 2.4V19h-3.5z" fill="#fff"/>`,
  email: (theme) => `<rect x="2" y="5" width="20" height="14" rx="2" fill="none" stroke="${theme.red}" stroke-width="2"/><path d="M3 6.5l9 7 9-7" fill="none" stroke="${theme.red}" stroke-width="2" stroke-linejoin="round"/>`,
};

export function social(theme, { item, icons, index }) {
  const d = new Delays();
  const W = 200;
  const H = 56;
  const out = [panel(theme, 0.5, 0.5, W - 1, H - 1, 9)];
  const custom = SOCIAL_GLYPHS[item.kind];
  const icon = icons[item.kind];
  const color = item.kind === 'github' || item.kind === 'x' ? theme.text : icon ? iconColor(icon.hex, theme) : theme.red;
  const label = esc(item.label);
  const textW = item.label.length * 8.6;
  const gx = (W - (24 + 12 + textW)) / 2;
  const glyph = custom ? custom(theme) : icon ? `<path d="${icon.path}" fill="${color}"/>` : '';
  out.push(`<g class="p ${d.cls(index * 0.15)}"><g transform="translate(${r1(gx)} 16)">${glyph}</g></g>`);
  out.push(`<text x="${r1(gx + 36)}" y="33" font-size="14" font-weight="700" fill="${theme.text}" class="f ${d.cls(index * 0.15 + 0.1)}">${label}</text>`);
  return svgDoc({ width: W, height: H, title: item.label, theme, delays: d, body: out.join('\n') });
}

// ─── footer: git push origin main ───────────────────────────────────────────
export function footer(theme, { data }) {
  const d = new Delays();
  const H = 108;
  const out = [panel(theme, 0.5, 0.5, WIDTH - 1, H - 1)];
  out.push(`<text x="20" y="34" font-size="14" font-weight="700" fill="${theme.text}" class="f ${d.cls(0)}" xml:space="preserve"><tspan fill="${theme.redText}">$</tspan> git push origin main</text>`);
  const total = Math.max(1, data.calendar.total);
  const squares = 60;
  const fill = 2.0;
  const frames = 6;
  // The counter steps through its frames while the bar fills, then stays on "done."
  const total_s = 0.2 + fill + 0.05;
  const css = [];
  for (let k = 0; k < frames; k++) {
    const p = Math.round(((k + 1) / frames) * 100);
    const n = Math.round((total * p) / 100);
    const start = 0.2 + (k * fill) / frames;
    const last = k === frames - 1;
    const end = 0.2 + ((k + 1) * fill) / frames;
    const text = last ? `Writing objects: 100% (${fmt(total)}/${fmt(total)}), done.` : `Writing objects: ${String(p).padStart(3, ' ')}% (${fmt(n)}/${fmt(total)})`;
    const hide = last ? '' : `${pct(end, total_s)}{opacity:1}${pct(end + 0.01, total_s)}{opacity:0}`;
    css.push(`.w${k}{animation:w${k} ${total_s.toFixed(2)}s linear both}@keyframes w${k}{0%{opacity:0}${pct(start, total_s)}{opacity:0}${pct(start + 0.01, total_s)}{opacity:1}${hide}100%{opacity:${last ? 1 : 0}}}`);
    out.push(`<text x="20" y="58" font-size="12" fill="${theme.dim}" class="w${k}" xml:space="preserve">${esc(text)}</text>`);
  }
  const bw = (WIDTH - 40) / squares;
  for (let i = 0; i < squares; i++) {
    out.push(`<rect x="${r1(20 + i * bw)}" y="74" width="${r1(bw - 3)}" height="14" rx="1.5" fill="${i % 7 === 3 ? theme.slab[0] : theme.red}" class="p ${d.cls(0.2 + (i / squares) * fill)}"/>`);
  }
  css.push(`@media (prefers-reduced-motion:reduce){[class^=w]{animation:none;opacity:0}.w${frames - 1}{opacity:1}}`);
  return svgDoc({ height: H, title: `git push origin main: ${fmt(total)} contributions pushed`, theme, delays: d, body: out.join('\n'), css: css.join('') });
}
