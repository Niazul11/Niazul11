// Draws the moving pictures of the profile from public GitHub data.
// Usage: node draw.mjs <output folder>
import fs from 'node:fs';
import path from 'node:path';

const USER = 'Niazul11';
const OUT = process.argv[2] ?? 'out';
const here = path.dirname(process.argv[1]);
const letters = JSON.parse(fs.readFileSync(path.join(here, 'letters.json')));

const CREAM = '#fff6ec', SOFT = '#eadbe0', HOT = '#ff8a33', LINE = '#4a2c55';
const HEAT = ['#33203f', '#8a4462', '#c9524c', '#ff8a33', '#ffd08a'];

// ---------- data ----------
const headers = { 'User-Agent': 'profile-pictures', ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) };
const get = async (url) => {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return r;
};
const api = async (p) => (await get('https://api.github.com/' + p)).json();

async function load() {
  const html = await (await fetch(`https://github.com/users/${USER}/contributions`)).text();
  const counts = {};
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)/g)) counts[m[1]] = parseInt(m[2]) || 0;
  const days = [...html.matchAll(/<td[^>]*data-date="([^"]+)"[^>]*id="([^"]+)"[^>]*data-level="(\d)"/g)]
    .map((m) => ({ date: m[1], level: +m[3], count: counts[m[2]] ?? 0 }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (days.length < 300) throw new Error('The contribution page changed, no picture drawn');
  const repos = (await api(`users/${USER}/repos?per_page=100&sort=pushed`)).filter((r) => !r.fork);
  const languages = {};
  for (const l of await Promise.all(repos.map((r) => api(`repos/${USER}/${r.name}/languages`))))
    for (const [k, v] of Object.entries(l)) languages[k] = (languages[k] ?? 0) + v;
  const merged = (await api(`search/issues?q=author:${USER}+type:pr+is:merged&per_page=1`)).total_count;
  return { days, languages, merged, repos: repos.map((r) => ({ name: r.name, language: r.language, pushed: r.pushed_at })) };
}

// ---------- drawing helpers ----------
const measure = (s, size, w = 500) => [...s].reduce((n, c) => n + (letters[w][c]?.[0] ?? 300), 0) * size / 1000;
function text(s, x, y, size, fill, w = 500, anchor = 'start', extra = '') {
  let cx = x - (anchor === 'end' ? measure(s, size, w) : anchor === 'middle' ? measure(s, size, w) / 2 : 0);
  let d = '';
  for (const c of s) {
    const [adv, p] = letters[w][c] ?? [300, ''];
    d += p.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => `${(cx + a * size / 1000).toFixed(1)} ${(y + b * size / 1000).toFixed(1)}`);
    cx += adv * size / 1000;
  }
  return `<path fill="${fill}" d="${d}" ${extra}/>`;
}
const page = (W, H, css, body, space = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + space}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#170d2b"/><stop offset="1" stop-color="#34183c"/></linearGradient></defs><style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><rect width="${W}" height="${H}" rx="18" fill="url(#bg)"/>${body}</svg>`;
const nice = (d) => new Date(d + 'T00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// ---------- the city: one plot per day, the last eight weeks ----------
function city({ days, merged, repos }, small) {
  const W = small ? 480 : 960, H = small ? 620 : 460;
  const first = days.length - 1 - new Date(days.at(-1).date).getUTCDay() - 7 * 7;
  const plots = days.slice(first);
  const hw = small ? 27 : 32, hh = hw / 2, ox = small ? 222 : 300, oy = small ? 172 : 168;
  const top = Math.max(...plots.map((p) => p.count), 1);
  const max = small ? 112 : 128;
  let s = '', label = '';
  const corner = (c, r) => [ox + (c - r) * hw, oy + (c + r) * hh];
  const pt = (a) => a.map((n) => n.toFixed(1)).join(' ');
  // ground and streets
  s += `<path fill="#241334" d="M${pt(corner(-.5, -.5))}L${pt(corner(8.5, -.5))}L${pt(corner(8.5, 7.5))}L${pt(corner(-.5, 7.5))}z"/>`;
  s += `<path fill="#1a0d28" d="M${pt(corner(-.5, 7.5))}L${pt(corner(8.5, 7.5))}v12L${corner(-.5, 7.5)[0]} ${corner(-.5, 7.5)[1] + 12}z M${pt(corner(8.5, -.5))}L${pt(corner(8.5, 7.5))}v12L${corner(8.5, -.5)[0]} ${corner(8.5, -.5)[1] + 12}z"/>`;
  const order = plots.map((p, i) => ({ ...p, c: Math.floor(i / 7), r: i % 7 })).sort((a, b) => a.c + a.r - b.c - b.r);
  for (const p of order) {
    const g = .12, [tx, ty] = corner(p.c + g, p.r + g), k = 1 - 2 * g, w = hw * k, q = hh * k;
    const seed = (p.c * 7 + p.r * 13) % 10;
    s += `<path fill="${p.count ? '#1a0d28' : '#2c4a3c'}" d="M${tx} ${ty}l${w} ${q}l${-w} ${q}l${-w} ${-q}z"/>`;
    const delay = `animation-delay:${((p.c + p.r) * .09).toFixed(2)}s`;
    if (!p.count) {
      if (seed < 6) { // a quiet day is a small park
        const x = tx + (seed - 3) * 2.4, y = ty + q + 1;
        s += `<g class="tree" style="transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px;animation-delay:-${seed * .7}s"><path fill="#6b4434" d="M${(x - 1.2).toFixed(1)} ${y.toFixed(1)}v-7h2.4v7z"/><circle cx="${x.toFixed(1)}" cy="${(y - 12).toFixed(1)}" r="7" fill="#3f8f6b"/><circle cx="${(x - 2).toFixed(1)}" cy="${(y - 14).toFixed(1)}" r="3.6" fill="#5bb589"/></g>`;
      }
      continue;
    }
    const h = 16 + (max - 16) * Math.sqrt(p.count / top), col = HEAT[p.level];
    const wall = (dark, x, skew) => {
      let o = `<g transform="matrix(1 ${skew} 0 1 ${x.toFixed(1)} ${(skew > 0 ? ty + q : ty + 2 * q).toFixed(1)})"><g class="up" style="${delay}"><rect y="${-h}" width="${w}" height="${h}" fill="${col}"/><rect y="${-h}" width="${w}" height="${h}" fill="#170d2b" opacity="${dark}"/>`;
      for (let a = -h + 7, i = 0; a < -8; a += 11, i++) for (let b = 0; b < 2; b++) if ((seed + i * 3 + b * 5 + (skew > 0 ? 1 : 4)) % 7 < 4)
        o += `<rect class="win" style="animation-delay:-${(seed + i * 1.7 + b) % 8}s" x="${(w * (.18 + b * .38)).toFixed(1)}" y="${a.toFixed(1)}" width="${(w * .24).toFixed(1)}" height="5" fill="#fff1c9" opacity=".85"/>`;
      return o + '</g></g>';
    };
    s += wall(.52, tx - w, .5) + wall(.24, tx, -.5);
    s += `<g class="roof" style="--h:${h.toFixed(1)}px;${delay}"><path fill="${col}" d="M${tx} ${(ty - h).toFixed(1)}l${w} ${q}l${-w} ${q}l${-w} ${-q}z"/></g>`;
    if (p.count === top) label = `<g class="tag"><path stroke="${CREAM}" stroke-width="1.5" d="M${tx} ${(ty + q - h).toFixed(1)}V${(ty - h - 20).toFixed(1)}"/><rect x="${(tx - 62).toFixed(1)}" y="${(ty - h - 46).toFixed(1)}" width="124" height="28" rx="14" fill="${CREAM}"/>${text(`${p.count} on ${nice(p.date)}`, tx, ty - h - 27, 15, '#2a1533', 700, 'middle')}</g>`;
  }
  s += label;
  const total = days.reduce((n, d) => n + d.count, 0);
  let best = 0, run = 0, now = 0;
  for (const d of days) { run = d.count ? run + 1 : 0; best = Math.max(best, run); }
  now = run || (() => { let n = 0; for (const d of days.slice(0, -1)) n = d.count ? n + 1 : 0; return n; })();
  const facts = [[total, 'contributions this year'], [best, 'days, longest streak'], [merged, 'merged pull requests'], [repos.length, 'public repositories']];
  s += text('My last 8 weeks on GitHub', small ? 26 : 36, small ? 48 : 54, small ? 25 : 29, CREAM, 700);
  s += text('Each building is one day of contributions.', small ? 26 : 36, small ? 76 : 84, small ? 19 : 20, SOFT);
  facts.forEach(([n, t], i) => {
    const x = small ? 26 + (i % 2) * 226 : 664, y = small ? 480 + Math.floor(i / 2) * 78 : 112 + i * 92;
    s += `<g class="fact" style="animation-delay:${.3 + i * .18}s">${text(String(n), x, y, small ? 40 : 48, i ? CREAM : HOT, 700)}${small ? text(t, x, y + 25, 18.5, SOFT) : text(t, x, y + 27, 20, SOFT)}</g>`;
  });
  const css = `.up{transform-box:fill-box;transform-origin:50% 100%;animation:up 16s cubic-bezier(.2,.9,.3,1) infinite both}.roof{animation:roof 16s cubic-bezier(.2,.9,.3,1) infinite both}@keyframes up{0%{transform:scaleY(0)}9%,93%{transform:none}100%{transform:scaleY(0)}}@keyframes roof{0%{transform:translateY(var(--h))}9%,93%{transform:none}100%{transform:translateY(var(--h))}}.win{animation:win 8s step-end infinite}@keyframes win{55%{opacity:.12}75%{opacity:.85}}.tree{animation:tree 4s ease-in-out infinite alternate}@keyframes tree{from{transform:rotate(-3deg)}to{transform:rotate(4deg)}}.tag{animation:tag 16s infinite both}@keyframes tag{0%,11%{opacity:0;transform:translateY(8px)}14%,91%{opacity:1;transform:none}93%,100%{opacity:0}}.fact{animation:fact .9s ease-out both}@keyframes fact{from{opacity:0;transform:translateX(16px)}}`;
  return page(W, H, css, s);
}

// ---------- the year: a metro train collects every day I worked ----------
function metro({ days }, small) {
  const all = days.map((d, i) => ({ ...d, i }));
  const weeks = small ? 24 : 30, from = Math.max(0, Math.ceil(days.length / 7) - weeks) * 7;
  const shown = all.slice(from).map((d, i) => ({ ...d, c: Math.floor(i / 7), r: i % 7 }));
  const W = small ? 480 : 960, step = small ? 18 : 29.8, H = small ? 262 : 338, x0 = small ? 26 : 36, y0 = small ? 106 : 104, cell = step - (small ? 3.6 : 5);
  // Walk square by square to each worked day.
  const way = [[-6, 3], [-1, 3]];
  const go = (c, r) => { let [a, b] = way.at(-1); while (a !== c) { a += Math.sign(c - a); way.push([a, b]); } while (b !== r) { b += Math.sign(r - b); way.push([a, b]); } };
  const stops = {};
  for (const d of shown.filter((d) => d.count)) go(d.c, d.r);
  go(weeks + 6, way.at(-1)[1]);
  way.forEach(([c, r], i) => { stops[`${c},${r}`] ??= i; });
  const at = [0]; for (let i = 1; i < way.length; i++) at.push(at[i - 1] + .13 * Math.abs(way[i][0] - way[i - 1][0] || 1));
  const T = at.at(-1) + 3;
  const pos = ([c, r]) => [x0 + c * step + cell / 2, y0 + r * step + cell / 2];
  let s = text(small ? 'Contribution calendar' : 'Contribution calendar', small ? 26 : 36, 50, small ? 25 : 29, CREAM, 700) + text(`Last ${weeks} weeks`, small ? 26 : 36, small ? 78 : 81, small ? 19 : 20, SOFT), css = '';
  for (const d of shown) {
    const [x, y] = pos([d.c, d.r]), key = `${d.c},${d.r}`;
    s += `<rect x="${(x - cell / 2).toFixed(1)}" y="${(y - cell / 2).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="${(cell * .22).toFixed(1)}" fill="${HEAT[0]}"/>`;
    if (!d.count) continue;
    const t = at[stops[key]] / T * 100;
    s += `<rect class="d${d.i}" x="${(x - cell / 2).toFixed(1)}" y="${(y - cell / 2).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="${(cell * .22).toFixed(1)}" fill="${HEAT[d.level]}"/>`;
    css += `.d${d.i}{transform-box:fill-box;transform-origin:center;animation:d${d.i} ${T.toFixed(1)}s linear infinite}@keyframes d${d.i}{0%,${t.toFixed(2)}%{opacity:1;transform:none}${(t + .5).toFixed(2)}%{opacity:1;transform:scale(1.5)}${(t + 1.2).toFixed(2)}%,97%{opacity:0;transform:scale(.2)}100%{opacity:1;transform:none}}`;
  }
  let k = ''; way.forEach((p, i) => { const [x, y] = pos(p); const a = way[i - 1], b = way[i + 1]; if (a && b && (b[0] - p[0] === p[0] - a[0]) && (b[1] - p[1] === p[1] - a[1]) && Math.abs((at[i + 1] - at[i]) - (at[i] - at[i - 1])) < .001) return; k += `${(at[i] / T * 100).toFixed(2)}%{transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)}`; });
  const [ex, ey] = pos(way.at(-1)); k += `100%{transform:translate(${ex.toFixed(1)}px,${ey.toFixed(1)}px)}`;
  const cars = 5;
  css += `.car{animation:go ${T.toFixed(1)}s linear infinite backwards}@keyframes go{${k}}`;
  let train = ''; const z = cell + 2.6;
  for (let i = cars - 1; i >= 0; i--) train += `<g class="car" style="animation-delay:${(i * .13).toFixed(2)}s"><rect x="${-z / 2}" y="${-z / 2}" width="${z}" height="${z}" rx="${(cell * (i ? .25 : .4)).toFixed(1)}" fill="${i ? '#d9dde6' : CREAM}"/><rect x="${-z / 2 + 3}" y="${-z / 2 + 3}" width="${z - 6}" height="${z / 2 - 2.5}" rx="1.5" fill="${i ? '#ffe2a0' : '#2a1533'}"/><rect x="${-z / 2}" y="${(z * .24).toFixed(1)}" width="${z}" height="${(z * .15).toFixed(1)}" fill="#1c8a57"/></g>`;
  s += `<clipPath id="in"><rect width="${W}" height="${H}" rx="18"/></clipPath><g clip-path="url(#in)">${train}</g>`;
  return page(W, H, css + '@media (prefers-reduced-motion:reduce){.car{opacity:0}}', s);
}

// ---------- languages ----------
const DOT = { TypeScript: '#4b9bff', Python: '#ffd45e', HTML: '#ff7a4d', 'C++': '#ff6f9f', JavaScript: '#f7e36b', CSS: '#b48cff', Shell: '#8fe07a', C: '#a9b4c2', CMake: '#e06b6b' };
function languages({ languages }) {
  const W = 820, H = 440, sum = Object.values(languages).reduce((a, b) => a + b, 0);
  const list = Object.entries(languages).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const R = 104, C = 2 * Math.PI * R, cx = 170, cy = 252; let turn = 0;
  let s = text('Most used languages', 40, 66, 36, CREAM, 700), css = '';
  s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${LINE}" stroke-width="38"/>`;
  list.forEach(([n, v], i) => {
    const f = v / sum, c = DOT[n] ?? SOFT, y = 156 + i * 58, pc = f * 100;
    s += `<circle class="arc" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${c}" stroke-width="38" stroke-dasharray="${Math.max(C * f - 3, 2).toFixed(1)} ${C.toFixed(1)}" transform="rotate(${(turn * 360 - 90).toFixed(1)} ${cx} ${cy})" style="--c:${C.toFixed(1)};animation-delay:${i * .25}s"/>`;
    turn += f;
    s += `<circle cx="352" cy="${y - 9}" r="9" fill="${c}"/>${text(n, 374, y, 28, CREAM)}${text(pc < 1 ? 'under 1%' : Math.round(pc) + '%', 780, y, 28, SOFT, 500, 'end')}`;
  });
  s += text(String(Object.keys(languages).length), cx, cy + 10, 58, CREAM, 700, 'middle') + text('languages', cx, cy + 38, 22, SOFT, 500, 'middle');
  css = `.arc{animation:arc 12s cubic-bezier(.3,.8,.3,1) infinite both}@keyframes arc{0%{stroke-dashoffset:0;opacity:0;stroke-width:0}10%,94%{opacity:1;stroke-width:38}100%{opacity:0;stroke-width:0}}`;
  return page(W, H, css, s, 14);
}

// ---------- latest work ----------
function lately({ repos }) {
  const W = 820, H = 440, names = { threadflow: 'ThreadFlow', techpulse: 'TechPulse', 'drop-tower-telemetry-lab': 'Drop Tower', 'file-system-simulator': 'Linux File Manager', 'Hut-Bazar-OpenGL': 'Hut Bazar', niazul_naim_portfolio: 'My portfolio', 'dengue-ml-website': 'Dengue website', 'dengue-symptom-ml': 'Dengue study' };
  const list = repos.filter((r) => r.name !== USER).sort((a, b) => b.pushed.localeCompare(a.pushed)).slice(0, 5);
  let s = text('Recently updated', 40, 66, 36, CREAM, 700);
  s += `<path stroke="${LINE}" stroke-width="4" d="M58 146V${146 + (list.length - 1) * 58}"/><circle class="run" cx="58" cy="146" r="6" fill="${CREAM}"/>`;
  list.forEach((r, i) => {
    const y = 146 + i * 58;
    s += `<circle cx="58" cy="${y}" r="10" fill="${i ? '#8a4462' : HOT}"/>${i ? '' : `<circle class="ping" cx="58" cy="${y}" r="10" fill="none" stroke="${HOT}" stroke-width="3"/>`}${text((names[r.name] ?? r.name.replaceAll('_', ' ')), 90, y + 10, 28, CREAM)}${text(nice(r.pushed.slice(0, 10)), 780, y + 10, 26, SOFT, 500, 'end')}`;
  });
  const css = `.ping{transform-box:fill-box;transform-origin:center;animation:ping 2s ease-out infinite}@keyframes ping{to{transform:scale(2.6);opacity:0}}.run{animation:run 5s ease-in-out infinite}@keyframes run{0%{transform:none;opacity:0}10%{opacity:1}85%{opacity:1}100%{transform:translateY(${(list.length - 1) * 58}px);opacity:0}}`;
  return page(W, H, css, s, 14);
}

const data = process.env.SAVED && fs.existsSync(process.env.SAVED) ? JSON.parse(fs.readFileSync(process.env.SAVED)) : await load();
if (process.env.SAVED) fs.writeFileSync(process.env.SAVED, JSON.stringify(data));
fs.mkdirSync(OUT, { recursive: true });
const pictures = { city: city(data, false), 'city-small': city(data, true), metro: metro(data, false), 'metro-small': metro(data, true), languages: languages(data), lately: lately(data) };
for (const [name, svg] of Object.entries(pictures)) fs.writeFileSync(path.join(OUT, name + '.svg'), svg);
console.log(Object.entries(pictures).map(([n, s]) => `${n} ${Math.round(s.length / 1024)}KB`).join(', '), '| merged', data.merged, '| languages', Object.keys(data.languages).join(' '));
