// Draws the animated banner of the profile page: node assets/banner.mjs
// It replays a real run of https://github.com/Niazul11/file-system-simulator, block by block:
//   crash 21 · fill dream.txt 700 · reboot · fsck
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LOOP = 15; // seconds
const FILE = [28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38];
const JOURNAL = [11, 12, 13, 14, 15, 16, 17];
const SAVED_BEFORE_CUT = [1, 2, 3]; // block bitmap, inode bitmap, inode table
const RECOVERED = [1, 2, 3, 27, 39]; // and the two the power cut left out: the directory and the indirect block

// When things happen, in seconds.
const CRASH = 0.4, FILL = 1.2, FIRST_WRITE = 2, WRITE = 0.14, CUT = 5, REBOOT = 6.8, POWER_ON = 7.4, RECOVER = 7.9, CLEARED = 9.4, FSCK = 10, END = 14.4;

const THEMES = {
  dark: { page: '#0c1a21', text: '#ecf4f2', muted: '#93aaad', free: '#1b2d36', ring: '#ffffff', edge: '#1f343e' },
  light: { page: '#f1f5f3', text: '#13201f', muted: '#4d6264', free: '#dde5e2', ring: '#13201f', edge: '#d3dcd9' },
};
const COLOR = { super: '#8c99a8', bitmap: '#b9a2e6', inode: '#7fb2ea', journal: '#efbf4a', directory: '#5cc79d', file: '#f08f72', indirect: '#e07fb0' };

const kindOf = (b) => (b === 0 ? 'super' : b <= 2 ? 'bitmap' : b <= 10 ? 'inode' : b <= 26 ? 'journal' : b === 27 ? 'directory' : b === 39 ? 'indirect' : 'file');
const at = (seconds) => `${((seconds / LOOP) * 100).toFixed(2)}%`;

const rules = [];
const names = new Map();
// Shows an element from one moment to another. Without animation the element keeps its normal, final look.
function show(from, to = END, low = 0) {
  const key = `${from}|${to}|${low}`;
  if (!names.has(key)) {
    const name = `s${names.size}`;
    names.set(key, name);
    rules.push(`@keyframes ${name}{0%,${at(from)}{opacity:${low}}${at(from + 0.08)},${at(to)}{opacity:1}${at(to + 0.3)},100%{opacity:${low}}}.${name}{animation:${name} ${LOOP}s infinite}`);
  }
  return names.get(key);
}

function grid(x, y, size, gap, columns, theme) {
  const out = [];
  for (let b = 0; b < 128; b++) {
    const place = `x="${x + (b % columns) * (size + gap)}" y="${y + Math.floor(b / columns) * (size + gap)}" width="${size}" height="${size}" rx="4"`;
    const color = COLOR[kindOf(b)];
    out.push(`<rect ${place} fill="${theme.free}"/>`);
    if (b <= 10) out.push(`<rect ${place} fill="${color}"/>`);
    else if (b <= 26) out.push(`<rect ${place} fill="${color}" opacity=".28"/>`);

    const n = JOURNAL.indexOf(b);
    if (n >= 0) out.push(`<rect ${place} fill="${color}" opacity="0" class="${show(FIRST_WRITE + (FILE.length + n) * WRITE, CLEARED)}"/>`);
    const f = FILE.indexOf(b);
    if (f >= 0) out.push(`<rect ${place} fill="${color}" class="${show(FIRST_WRITE + f * WRITE)}"/>`);
    const r = RECOVERED.indexOf(b);
    if (r >= 3) out.push(`<rect ${place} fill="${color}" class="${show(RECOVER + r * 0.25)}"/>`);

    // A ring marks the moment a block outside the journal is written.
    const ring = (from) => out.push(`<rect ${place} fill="none" stroke="${theme.ring}" stroke-width="2.5" opacity="0" class="${show(from, from + 0.7)}"/>`);
    const s = SAVED_BEFORE_CUT.indexOf(b);
    if (s >= 0) ring(FIRST_WRITE + (FILE.length + JOURNAL.length + s) * WRITE);
    if (r >= 0) ring(RECOVER + r * 0.25);
  }
  return `<g class="power">${out.join('')}</g>`;
}

const text = (x, y, size, color, value, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${extra}>${value}</text>`;

function terminal(x, y, size, step) {
  const lines = [
    [CRASH, '#ecf4f2', '$ crash 21'],
    [FILL, '#ecf4f2', '$ fill dream.txt 700'],
    [CUT, '#ff9a86', 'Power cut after 21 writes.'],
    [REBOOT, '#ecf4f2', '$ reboot'],
    [POWER_ON, '#efbf4a', 'The journal had a complete change,'],
    [POWER_ON, '#efbf4a', 'so it was finished.'],
    [FSCK, '#ecf4f2', '$ fsck'],
    [FSCK + 0.6, '#6fdcb0', 'The disk is consistent.'],
  ];
  return lines.map(([when, color, value], i) => text(x, y + i * step, size, color, value, `class="mono ${show(when)}"`)).join('');
}

function legend(x, y, size, step, theme) {
  return ['file', 'journal', 'bitmap', 'inode', 'directory', 'indirect']
    .map((kind, i) => `<rect x="${x + i * step}" y="${y - size + 2}" width="${size}" height="${size}" rx="3" fill="${COLOR[kind]}"/>${text(x + i * step + size + 6, y, size, theme.muted, kind)}`)
    .join('');
}

function svg(width, height, theme, body) {
  // The grid goes dark between the power cut and the restart.
  const power = `@keyframes power{0%,${at(CUT)}{opacity:1}${at(CUT + 0.06)}{opacity:.1}${at(CUT + 0.14)}{opacity:.6}${at(CUT + 0.22)},${at(POWER_ON)}{opacity:.1}${at(POWER_ON + 0.3)},100%{opacity:1}}.power{animation:power ${LOOP}s infinite}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Md. Niazul Islam Naim. A map of a small disk: a file is written, the power goes out, and the journal finishes the work after the restart.">
<style>text{font-family:"Segoe UI",-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif}.mono{font-family:Consolas,"SF Mono",Menlo,"DejaVu Sans Mono",monospace;white-space:pre}${power}${rules.join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="16" fill="${theme.page}" stroke="${theme.edge}"/>
${body}
</svg>
`;
}

function save(name, content) {
  writeFileSync(fileURLToPath(new URL(name, import.meta.url)), content);
}

for (const [mode, theme] of Object.entries(THEMES)) {
  const wide = [
    text(44, 72, 42, theme.text, 'Md. Niazul Islam Naim', 'font-weight="700" letter-spacing="-.8"'),
    text(44, 108, 20, theme.muted, 'CSE graduate from Dhaka. Web apps, machine learning, systems.'),
    `<rect x="44" y="140" width="430" height="252" rx="10" fill="#0a1216" stroke="#22363f"/>`,
    terminal(64, 176, 17, 27),
    grid(514, 140, 28, 4, 16, theme),
    legend(514, 414, 14, 86, theme),
  ];
  save(`banner-${mode}.svg`, svg(1068, 440, theme, wide.join('\n')));

  const phone = [
    text(28, 62, 38, theme.text, 'Md. Niazul Islam Naim', 'font-weight="700" letter-spacing="-.8"'),
    text(28, 98, 22, theme.muted, 'CSE graduate from Dhaka'),
    grid(28, 126, 24, 4.5, 16, theme),
    `<rect x="28" y="372" width="452" height="272" rx="10" fill="#0a1216" stroke="#22363f"/>`,
    terminal(46, 408, 21, 30),
  ];
  save(`banner-${mode}-phone.svg`, svg(508, 668, theme, phone.join('\n')));
}
