// All the pictures. Every tile is drawn from the music inside it, so no two songs look the same.
import { LANES } from './theory.js';
import { pat, takeAt, allTakes, chordIn, hits, isTake, lasts, whole, extrasIn } from './song.js';

const TAU = Math.PI * 2;
const at = (step, r, c = 50) => [c + r * Math.sin(step / 16 * TAU), c - r * Math.cos(step / 16 * TAU)];
const f = v => +v.toFixed(2);
const svg = (inner, box = '0 0 100 100', cls = '') => `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${inner}</svg>`;

// The shape a rhythm makes when you join its hits up around the circle.
export function ringShape(steps, r, c, style) {
  if (!steps.length) return '';
  const pts = steps.map(s => at(s, r, c).map(f));
  if (pts.length === 1) return `<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="${f(c * 0.09)}" ${style}/>`;
  return `<path d="M${pts.map(p => p.join(' ')).join('L')}Z" stroke-linejoin="round" ${style}/>`;
}

// ---------------------------------------------------------------- tiles
const TILE = {
  beat(song, b, part) {
    const p = pat(b, part), dots = (lane, r, size, fill) => hits(p[lane]).map(s => { const [x, y] = at(s, r); return `<circle cx="${f(x)}" cy="${f(y)}" r="${size}" fill="${fill}"/>`; }).join('');
    const marks = [...Array(16).keys()].map(s => { const [x, y] = at(s, 43); return `<circle cx="${f(x)}" cy="${f(y)}" r=".9" fill="var(--ink)" opacity=".45"/>`; }).join('');
    return marks
      + `<g data-h="boom">${ringShape(hits(p.boom), 35, 50, 'fill="var(--paper)" stroke="var(--paper)" stroke-width="7"')}</g>`
      + `<g data-h="crack">${ringShape(hits(p.crack), 26, 50, 'fill="var(--ink)" stroke="var(--ink)" stroke-width="6"')}</g>`
      + `<g data-h="pop">${dots('pop', 13, 3.4, 'var(--beat)')}</g>`
      + `<g data-h="tick">${dots('tick', 43, 2.4, 'var(--ink)')}</g><g data-h="tss">${dots('tss', 43, 3.8, 'var(--paper)')}</g>`
      + `<g class="hand"><line x1="50" y1="50" x2="50" y2="5" stroke="var(--ink)" stroke-width="1.4"/></g>`;
  },
  chords(song, b, part) {
    const ink = ['bass', 'tune', 'air', 'beat', 'ink', 'pull'];
    return [0, 1, 2, 3].map(i => {
      const c = song.mood && chordIn(song, b, part, i); if (!c) return '';
      const h = 26 + c.chord * 13, x = 6 + i * 22.4, y = 100 - h;
      return `<g data-h="${i}"><path d="M${f(x)} 100V${f(y + 10.4)}a10.4 10.4 0 0 1 20.8 0V100Z" fill="var(--${ink[c.chord]})"/>${c.how === 'roll' || c.how === 'bounce' ? `<circle cx="${f(x + 10.4)}" cy="${f(y + 11)}" r="3.6" fill="var(--chords)"/>` : ''}</g>`;
    }).join('');
  },
  bass(song, b, part) {
    const p = pat(b, part), h = hits(p);
    return `<line x1="0" x2="100" y1="88" y2="88" stroke="var(--paper)" stroke-width="1.2" opacity=".5"/>` + h.map(s => {
      const len = lasts(p, s), r = Math.min(17, 7 + len * 1.7), row = +p[s], x = 7 + s * 5.9 + 4, y = 88 - row * 15;
      return `<path data-h="${s}" d="M${f(x - r)} ${y}a${f(r)} ${f(r)} 0 0 1 ${f(2 * r)} 0Z" fill="var(--${row ? 'chords' : 'paper'})" opacity="${row ? 1 : .94}"/>`;
    }).join('');
  },
  tune(song, b, part) {
    const p = pat(b, part), all = whole(p), pts = hits(all).map(s => [s, 7 + s * 1.36, 86 - parseInt(all[s], 36) * 7.2, Math.min(lasts(all, s), 64 - s) * 1.36 - 2]); // long notes are long
    const line = pts.length > 1 ? `<path d="M${pts.map(q => `${f(q[1])} ${f(q[2])}H${f(q[1] + Math.max(0, q[3]))}`).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>` : '';
    return line + pts.map(([s, x, y, w]) => `<path data-h="${s}" d="M${f(x)} ${f(y)}h${f(Math.max(0.1, w))}" fill="none" stroke="var(--paper)" stroke-width="8.4" stroke-linecap="round"/>`).join('');
  },
  voice(song, b, part, i) {
    if (isTake(b)) { // the shape of what you sang
      const p = i !== undefined ? takeAt(song, b, i, part) : [pat(b, part), ...allTakes(b)].find(q => q.clip) || b.a, v = [...Array(32).keys()].map(k => Math.max(...[0, 1, 2, 3].map(j => parseInt(p.peaks[k * 4 + j], 36) || 0)) / 35);
      return `<circle cx="50" cy="50" r="44" fill="var(--ink)" opacity=".12"/>` + v.map((q, k) => { const h = p.clip ? 3 + q * 66 : 3; return `<g data-h="${k}"><rect x="${f(4 + k * 2.92)}" y="${f(50 - h / 2)}" width="1.9" height="${f(h)}" rx=".95" fill="var(--${k % 8 ? 'paper' : 'ink'})"/></g>`; }).join('');
    }
    const p = whole(pat(b, part));
    return hits(p).map(n => { const x = 8 + n * 1.3, y = 84 - parseInt(p[n], 36) * 6.8, c = `var(--${n % 8 ? 'paper' : 'ink'})`, w = Math.min(lasts(p, n), 64 - n) * 1.3; return (w > 4 ? `<path d="M${f(x + 4)} ${f(y)}h${f(w - 4)}" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>` : '') + `<path data-h="${n}" d="${mouth(x, y, 5.2)}" fill="${c}"/>`; }).join('');
  },
  air(song, b) { return AIR[b.inst](); },
  extra(song, b, part, i) { // a few are drawn as themselves; lots of them as a sprinkling of shapes
    if (i === undefined) i = Object.keys(b.a)[0]; const q = extrasIn(b, i), at = Object.keys(q), n = at.length, put = (k, x, y, w) => `<svg data-h="${k}" x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 100 100">${PICS[q[k]]}</svg>`;
    if (n === 1) return put(at[0], 13, 13, 74); if (n === 2) return put(at[0], 3, 6, 50) + put(at[1], 47, 44, 50);
    if (n < 5) return at.map((k, j) => put(k, 5 + j % 2 * 47, 5 + (j >> 1) * 47, 43)).join('');
    return at.map(k => { const x = 17 + k % 4 * 22, y = 17 + (k >> 2) * 22; return k % 3 ? `<circle data-h="${k}" cx="${x}" cy="${y}" r="8" fill="var(--paper)"/>` : `<path data-h="${k}" d="M${x} ${y - 10}l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="var(--ink)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>`; }).join('');
  },
};
const mouth = (x, y, r) => `M${f(x - r * .1)} ${f(y)}L${f(x + r * .82)} ${f(y - r * .57)}A${r} ${r} 0 1 0 ${f(x + r * .82)} ${f(y + r * .57)}Z`;
const AIR = {
  rain: () => `<g class="drift">${[...Array(26).keys()].map(i => { const x = (i * 37) % 104, y = (i * 53) % 110; return `<line x1="${x}" y1="${y}" x2="${x - 5}" y2="${y + 13}" stroke="var(--${i % 3 ? 'paper' : 'ink'})" stroke-width="2.6" stroke-linecap="round"/>`; }).join('')}</g>`,
  waves: () => [24, 42, 60, 78].map((y, i) => `<path class="drift" d="M-12 ${y}${'q6 -11 12 0t12 0'.repeat(6)}" fill="none" stroke="var(--${i % 2 ? 'ink' : 'paper'})" stroke-width="5" stroke-linecap="round"/>`).join(''),
  crackle: () => `<circle cx="50" cy="50" r="40" fill="var(--ink)"/>${[33, 27, 21].map(r => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--air)" stroke-width=".9" opacity=".6"/>`).join('')}<circle cx="50" cy="50" r="13" fill="var(--paper)"/><circle cx="50" cy="50" r="2.4" fill="var(--ink)"/><path class="spin" d="M50 40a10 10 0 0 1 10 10" fill="none" stroke="var(--beat)" stroke-width="3"/>`,
  night: () => `<path d="M62 18a32 32 0 1 0 20 46A26 26 0 0 1 62 18Z" fill="var(--paper)"/>${[[78, 22, 3], [86, 44, 2], [20, 18, 2.4], [14, 80, 2], [70, 86, 2.6]].map(([x, y, r]) => `<circle class="blink" cx="${x}" cy="${y}" r="${r}" fill="var(--ink)"/>`).join('')}`,
  birds: () => [[28, 34, 13], [62, 24, 9], [70, 56, 15], [30, 70, 10]].map(([x, y, s], i) => `<path class="drift" d="M${x - s} ${y - s * .55}q${s * .75} ${-s * .1} ${s} ${s * .75}q${s * .25} ${-s * .85} ${s} ${-s * .75}" fill="none" stroke="var(--${i % 2 ? 'paper' : 'ink'})" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`).join(''),
};
// The beat as a little record, for the top of every bar. No beat yet? An empty one, waiting.
export function miniWheel(song, part) {
  const b = song.blocks.find(x => x.role === 'beat');
  return svg(b ? `<circle cx="50" cy="50" r="50" fill="var(--beat)"/>${TILE.beat(song, b, part)}` : '<circle cx="50" cy="50" r="46" fill="none" stroke="var(--dot)" stroke-width="5"/><g class="hand"><line x1="50" y1="50" x2="50" y2="8" stroke="var(--fg)" stroke-width="3"/></g>');
}
export const tileArt = (song, b, part = 'a', i) => svg(TILE[b.role](song, b, part, i), '0 0 100 100', 'art');

// Fillers for covers with a gap in the mosaic.
const FILL = [
  r => `<path d="M0 0H100A100 100 0 0 1 0 100Z" fill="var(--${r})"/>`,
  r => `<path d="M0 100A50 50 0 0 1 100 100Z" fill="var(--${r})"/><path d="M0 50A50 50 0 0 1 100 50Z" fill="var(--${r})" opacity=".55"/>`,
  r => `<circle cx="50" cy="50" r="34" fill="var(--${r})"/>`,
  r => `<path d="M100 100H0L100 0Z" fill="var(--${r})"/>`,
];
export function cover(song, part = 'a') {
  const show = song.blocks.slice(0, 9), n = show.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, big = n === 5 || n === 6;
  const slots = cols * cols - (big ? 3 : 0); let seed = 0; for (const c of song.id) seed = (seed * 33 + c.charCodeAt(0)) >>> 0;
  let out = show.map((b, i) => `<div class="tile ${b.role}${big && !i ? ' big' : ''}${b.mute ? ' muted' : ''}" data-block="${b.id}">${tileArt(song, b, part)}</div>`).join('');
  for (let i = n; i < slots; i++) out += `<div class="tile filler">${svg(FILL[(seed + i) % 4](['beat', 'bass', 'tune', 'air', 'voice'][(seed + i * 3) % 5]), '0 0 100 100', 'art')}</div>`;
  return `<div class="cover" style="--cols:${cols}">${out}</div>`;
}

// ---------------------------------------------------------------- the six shapes
export const SHAPE = {
  beat: svg('<circle cx="50" cy="50" r="44"/>'),
  chords: svg('<path d="M6 94V50a14 14 0 0 1 28 0V94ZM36 94V26a14 14 0 0 1 28 0V94ZM66 94V58a14 14 0 0 1 28 0V94Z"/>'),
  bass: svg('<path d="M4 74a46 46 0 0 1 92 0Z"/>'),
  tune: svg('<path d="M50 8 96 90H4Z"/>'),
  voice: svg('<path d="M46 50 86 25A44 44 0 1 0 86 75Z"/>'),
  air: svg('<circle cx="24" cy="24" r="17"/><circle cx="76" cy="24" r="17"/><circle cx="24" cy="76" r="17"/><circle cx="76" cy="76" r="17"/>'),
  extra: svg('<path d="M50 3 60 27 83 17 73 40 97 50 73 60 83 83 60 73 50 97 40 73 17 83 27 60 3 50 27 40 17 17 40 27Z"/>'),
};
export const LANE_ICON = {
  boom: svg('<circle cx="50" cy="50" r="36"/>'),
  crack: svg('<path d="M50 6 60 38 94 30 68 52 90 80 58 68 50 96 42 68 10 80 32 52 6 30 40 38Z"/>'),
  tick: svg('<path d="M50 16 84 80H16Z"/>'),
  tss: svg('<path d="M10 62a40 40 0 0 1 80 0" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round"/><path d="M34 68a16 16 0 0 1 32 0" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round"/>'),
  pop: svg('<circle cx="50" cy="50" r="27" fill="none" stroke="currentColor" stroke-width="15"/>'),
};

// ---------------------------------------------------------------- instruments (a = main colour, b = detail)
const P = 'fill="var(--pa)"', K = 'fill="var(--pb)"', L = (w = 4, c = 'pb') => `fill="none" stroke="var(--${c})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const PICS = {
  band: `<path d="M20 44V72c0 8 60 8 60 0V44Z" ${P}/><ellipse cx="50" cy="44" rx="30" ry="10" ${K}/><path d="M34 40 14 14M66 40 86 14" ${L(5)}/>`,
  rock: `<circle cx="50" cy="58" r="30" ${P}/><circle cx="50" cy="58" r="13" ${K}/><path d="M8 26H40M60 18H92M24 26V84M76 18V84" ${L(5)}/>`,
  boombox: `<path d="M32 30V20H68V30" ${L(5)}/><rect x="10" y="30" width="80" height="48" rx="5" ${P}/><circle cx="31" cy="56" r="14" ${K}/><circle cx="69" cy="56" r="14" ${K}/><rect x="42" y="36" width="16" height="6" ${K}/>`,
  dusty: `<rect x="10" y="24" width="80" height="54" rx="6" ${P}/><rect x="22" y="36" width="56" height="22" rx="11" ${K}/><circle cx="35" cy="47" r="6" ${P}/><circle cx="65" cy="47" r="6" ${P}/><path d="M30 78 35 68H65L70 78Z" ${K}/>`,
  kitchen: `<path d="M14 42H70V66a14 14 0 0 1-14 14H28A14 14 0 0 1 14 66Z" ${P}/><path d="M70 48H94" ${L(8)}/><path d="M12 38H72" ${L(6)}/><circle cx="42" cy="27" r="6" ${K}/>`,
  mouth: `<path d="M8 50C22 26 38 24 50 32 62 24 78 26 92 50 78 78 62 82 50 82S22 78 8 50Z" ${P}/><path d="M22 51q28-9 56 0-28 20-56 0Z" ${K}/><path d="M34 50h32" ${L(5, 'pa')}/>`,
  me: `<rect x="33" y="8" width="34" height="52" rx="17" ${P}/><path d="M20 46v4a30 30 0 0 0 60 0v-4M50 80V92M34 92H66" ${L(6)}/><path d="M42 26H58M42 37H58" ${L(4)}/>`,
  word: `<path d="M10 14H90V66H48L28 86V66H10Z" ${P}/><path d="M42 54V28L64 24V50" ${L(5)}/><circle cx="36" cy="54" r="7" ${K}/><circle cx="58" cy="50" r="7" ${K}/>`,
  high: `<circle cx="50" cy="54" r="34" ${P}/><path d="M37 44H37.1M63 44H63.1" ${L(8)}/><ellipse cx="50" cy="67" rx="8" ry="11" ${K}/><path d="M50 20 34 6V30ZM50 20 66 6V30Z" ${K}/>`,
  low: `<rect x="16" y="14" width="68" height="74" rx="24" ${P}/><path d="M36 40H36.1M64 40H64.1" ${L(8)}/><ellipse cx="50" cy="66" rx="17" ry="9" ${K}/><path d="M28 28H42M58 28H72" ${L(6)}/>`,
  crowd: `<circle cx="22" cy="38" r="14" ${P}/><circle cx="50" cy="28" r="14" ${P}/><circle cx="78" cy="38" r="14" ${P}/><circle cx="35" cy="66" r="18" ${P} stroke="var(--pc)" stroke-width="4"/><circle cx="67" cy="66" r="18" ${P} stroke="var(--pc)" stroke-width="4"/><circle cx="22" cy="42" r="4" ${K}/><circle cx="50" cy="33" r="4" ${K}/><circle cx="78" cy="42" r="4" ${K}/><ellipse cx="35" cy="72" rx="5" ry="7" ${K}/><ellipse cx="67" cy="72" rx="5" ry="7" ${K}/>`,
  bot: `<path d="M50 24V10" ${L(5)}/><circle cx="50" cy="9" r="6" ${K}/><rect x="16" y="24" width="68" height="60" rx="8" ${P}/><rect x="28" y="36" width="14" height="14" ${K}/><rect x="58" y="36" width="14" height="14" ${K}/><path d="M30 68H70M40 62V74M50 62V74M60 62V74" ${L(4)}/>`,
  piano: `<rect x="12" y="22" width="76" height="56" rx="4" ${P}/><path d="M31 48V78M50 48V78M69 48V78" ${L(2.5)}/><path d="M25 22H37V52H25ZM44 22H56V52H44ZM63 22H75V52H63Z" ${K}/>`,
  softkeys: `<path d="M22 60V84M78 60V84" ${L(5)}/><rect x="8" y="32" width="84" height="32" rx="8" ${P}/><path d="M20 48H80" ${L(9)}/><path d="M32 48H32.1M44 48H44.1M56 48H56.1M68 48H68.1" ${L(5, 'pa')}/>`,
  guitar: `<path d="M58 42 84 16" ${L(8)}/><circle cx="36" cy="64" r="23" ${P}/><circle cx="54" cy="46" r="15" ${P}/><circle cx="43" cy="57" r="8" ${K}/><path d="M78 10 90 22" ${L(5)}/>`,
  crunch: `<path d="M60 46 88 18" ${L(8)}/><path d="M82 10 94 22" ${L(6)}/><path d="M58 34C46 32 44 44 34 46 20 48 8 60 10 74s18 22 30 14c8-6 4-14 14-20 10-4 18-2 20-12L62 58 54 50Z" ${P}/><path d="M30 60 42 72M38 52 50 64" ${L(6)}/>`,
  garage: `<path d="M58 44 88 14" ${L(8)}/><path d="M80 6 96 20" ${L(6)}/><path d="M52 34 66 48 58 60 62 78 40 92 10 88 6 62 24 46 40 46Z" ${P}/><path d="M30 64H46V80H30Z" ${K}/><path d="M50 46 56 52" ${L(6)}/>`,
  metal: `<path d="M50 50 86 14" ${L(8)}/><path d="M76 6 94 24" ${L(6)}/><path d="M44 42 58 56 46 96 32 70 30 68 4 54Z" ${P}/><path d="M36 54 46 64" ${L(6)}/><path d="M78 50 66 70H78L68 92" ${L(6, 'pa')}/>`,
  organ: `<rect x="8" y="24" width="84" height="22" rx="4" ${P}/><rect x="8" y="50" width="84" height="22" rx="4" ${P}/><path d="M22 26V38M35 26V38M48 26V38M61 26V38M74 26V38M22 52V63M35 52V63M61 52V63M74 52V63" ${L(6)}/><path d="M18 72V90M82 72V90" ${L(5)}/>`,
  strings: `<path d="M50 34c-20 0-16 14-10 19-10 6-10 33 10 33s20-27 10-33c6-5 10-19-10-19Z" ${P}/><path d="M50 10V74" ${L(5)}/><path d="M18 76 84 30" ${L(3.5)}/>`,
  choir: `<circle cx="26" cy="44" r="17" ${P}/><circle cx="74" cy="44" r="17" ${P}/><circle cx="50" cy="60" r="22" ${P} stroke="var(--pc)" stroke-width="4"/><ellipse cx="50" cy="66" rx="6" ry="8" ${K}/><path d="M41 54H41.1M59 54H59.1" ${L(5)}/><circle cx="24" cy="50" r="4" ${K}/><circle cx="76" cy="50" r="4" ${K}/>`,
  deep: `<rect x="20" y="10" width="60" height="80" rx="6" ${P}/><circle cx="50" cy="60" r="21" ${K}/><circle cx="50" cy="60" r="8" ${P}/><circle cx="50" cy="26" r="7" ${K}/>`,
  growl: `<path d="M54 48 90 12" ${L(8)}/><path d="M78 10 92 24" ${L(6)}/><path d="M52 36C40 38 40 48 30 50 16 54 6 66 12 80s22 14 32 4c6-6 2-12 10-18l10-6Z" ${P}/><circle cx="33" cy="68" r="8" ${K}/>`,
  fuzz: `<path d="M50 40 90 8" ${L(8)}/><path d="M80 4 94 18" ${L(6)}/><rect x="10" y="38" width="46" height="54" rx="7" ${P}/><circle cx="23" cy="53" r="6" ${K}/><circle cx="43" cy="53" r="6" ${K}/><circle cx="33" cy="76" r="9" ${K}/><path d="M66 66 74 54 82 74 92 60" ${L(6, 'pa')}/>`,
  upright: `<path d="M50 32c-17 0-15 13-9 19-13 7-13 35 9 35s22-28 9-35c6-6 8-19-9-19Z" ${P}/><path d="M50 6V72M50 86V96M43 8H57" ${L(5)}/>`,
  rubber: `<path d="M10 62c8-46 20-46 20-12s14 34 18 0 16-34 18 0 14 40 24-10" ${L(11, 'pa')}/><circle cx="10" cy="62" r="6" ${K}/><circle cx="90" cy="40" r="6" ${K}/>`,
  musicbox: `<rect x="12" y="38" width="60" height="42" rx="4" ${P}/><path d="M72 58H86V40" ${L(5)}/><circle cx="86" cy="36" r="6" ${K}/><path d="M24 52H24.1M36 60H36.1M48 50H48.1M60 64H60.1M30 70H30.1M52 72H52.1" ${L(6)}/><path d="M12 38 30 18H86" ${L(5)}/>`,
  marimba: `<path d="M12 28H22V84H12ZM28 33H38V79H28ZM44 38H54V74H44ZM60 43H70V69H60ZM76 48H86V64H76Z" ${P}/><path d="M20 14 70 26" ${L(4)}/><circle cx="74" cy="27" r="8" ${K}/>`,
  flute: `<path d="M16 80 84 20" ${L(15, 'pa')}/><path d="M42 57H42.1M52 48H52.1M62 39.500H62.1M26 71H26.1" ${L(7)}/>`,
  synth: `<rect x="10" y="26" width="80" height="50" rx="5" ${P}/><path d="M20 62V46H32V62H44V46H56V62" ${L(5)}/><circle cx="74" cy="42" r="6" ${K}/><circle cx="74" cy="60" r="6" ${K}/>`,
  lead: `<path d="M46 60 86 20" ${L(8)}/><path d="M78 8 96 26" ${L(6)}/><path d="M34 42 62 70 50 76 54 92 30 84 8 92 16 68 8 46 24 50Z" ${P}/><path d="M28 62 40 74" ${L(6)}/><path d="M10 22H30M20 12V32" ${L(5)}/>`,
  riff: `<path d="M8 92 36 64" ${L(13, 'pa')}/><path d="M34 46 54 66 88 40C94 32 90 26 84 24 88 14 78 8 70 14Z" ${P}/><path d="M50 30 42 20M62 20 56 10M70 54 78 64M80 44 90 54" ${L(6)}/><path d="M52 46H52.1M64 36H64.1M74 27H74.1" ${L(7)}/>`,
  rain: `<path d="M28 54a16 16 0 0 1 2-32 21 21 0 0 1 40 3 15 15 0 0 1 2 29Z" ${P}/><path d="M32 66 27 82M50 66 45 82M68 66 63 82" ${L(6)}/>`,
  waves: `<path d="M8 40q10-18 21 0t21 0 21 0 21 0" ${L(8, 'pa')}/><path d="M8 64q10-18 21 0t21 0 21 0 21 0" ${L(8)}/>`,
  crackle: `<circle cx="46" cy="54" r="34" ${K}/><circle cx="46" cy="54" r="12" ${P}/><circle cx="46" cy="54" r="23" ${L(1.5, 'pa')}/><path d="M88 12V38L68 56" ${L(6, 'pa')}/>`,
  night: `<path d="M58 14a37 37 0 1 0 26 54A31 31 0 0 1 58 14Z" ${P}/><circle cx="78" cy="26" r="5" ${K}/><circle cx="66" cy="44" r="3.500" ${K}/>`,
  birds: `<path d="M18 62c0-22 16-34 34-34 6-12 24-10 26 4l14 6-14 5c-1 22-16 33-34 33C28 76 18 72 18 62Z" ${P}/><path d="M20 58 6 80 34 73" ${P}/><circle cx="68" cy="33" r="4" ${K}/><path d="M34 52q14 14 28 0" ${L(5)}/>`,
  extras: `<path d="M50 6 59 29 80 20 71 41 94 50 71 59 80 80 59 71 50 94 41 71 20 80 29 59 6 50 29 41 20 20 41 29Z" ${P}/><circle cx="50" cy="50" r="10" ${K}/>`,
  // people
  cheer: `<path d="M28 64 14 24M72 64 86 24" ${L(10, 'pa')}/><path d="M22 96c0-26 10-38 28-38s28 12 28 38Z" ${P}/><circle cx="50" cy="38" r="18" ${P}/><path d="M41 38q9 14 18 0Z" ${K}/><path d="M32 10H32.1M50 8H50.1M68 10H68.1" ${L(7)}/>`,
  clap: `<rect x="20" y="36" width="24" height="54" rx="12" transform="rotate(-14 32 63)" ${P}/><rect x="56" y="36" width="24" height="54" rx="12" transform="rotate(14 68 63)" ${P}/><path d="M50 8V26M24 12 32 26M76 12 68 26" ${L(6)}/>`,
  laugh: `<circle cx="50" cy="52" r="38" ${P}/><path d="M26 42q8-10 15 0M59 42q8-10 15 0" ${L(5)}/><path d="M28 56H72A22 22 0 0 1 28 56Z" ${K}/>`,
  evil: `<path d="M20 34 12 6 38 18ZM80 34 88 6 62 18Z" ${K}/><circle cx="50" cy="54" r="37" ${P}/><path d="M28 38 44 47M72 38 56 47" ${L(6)}/><path d="M28 62q22 24 44 0Z" ${K}/>`,
  sip: `<path d="M24 28H76L68 92H32Z" ${P}/><path d="M28 50H72" ${L(4)}/><path d="M50 78 60 12H78" ${L(6)}/>`,
  sneeze: `<circle cx="36" cy="46" r="30" ${P}/><path d="M22 34 34 42 22 50M48 34 38 42" ${L(5)}/><circle cx="54" cy="58" r="8" ${K}/><path d="M70 56H70.1M84 48H84.1M80 64H80.1M92 74H92.1M72 76H72.1M94 58H94.1" ${L(8)}/>`,
  snore: `<path d="M12 56H42L12 90H42" ${L(9, 'pa')}/><path d="M50 32H72L50 56H72" ${L(7)}/><path d="M76 10H92L76 26H92" ${L(6, 'pa')}/>`,
  burp: `<path d="M8 64C20 46 34 44 44 50 54 44 66 46 78 64 66 84 52 88 43 88S20 84 8 64Z" ${P}/><ellipse cx="43" cy="66" rx="20" ry="10" ${K}/><circle cx="66" cy="32" r="9" ${P}/><circle cx="84" cy="18" r="7" ${P}/><circle cx="84" cy="42" r="5" ${K}/>`,
  // animals
  dog: `<path d="M26 26H74V60a24 24 0 0 1-48 0Z" ${P}/><path d="M28 22C10 20 6 40 12 58c10 2 16-8 16-20ZM72 22c18-2 22 18 16 36-10 2-16-8-16-20Z" ${K}/><path d="M40 42H40.1M60 42H60.1" ${L(8)}/><ellipse cx="50" cy="59" rx="9" ry="6" ${K}/><path d="M50 62V72" ${L(4)}/>`,
  cat: `<path d="M16 12 38 28H62L84 12V56a34 32 0 0 1-68 0Z" ${P}/><path d="M36 48V54M64 48V54" ${L(7)}/><path d="M44 64H56L50 71Z" ${K}/><path d="M26 66 6 62M26 72 8 78M74 66 94 62M74 72 92 78" ${L(3.500)}/>`,
  rooster: `<path d="M34 30C28 8 42 6 46 18 48 2 62 4 60 18 70 8 78 20 66 32Z" ${K}/><path d="M28 92V52a24 24 0 0 1 48 0V92Z" ${P}/><path d="M76 46 96 54 76 62Z" ${K}/><path d="M62 46H62.1" ${L(8)}/><path d="M72 66c10 4 8 18 0 18-6-2-6-14 0-18Z" ${K}/>`,
  cow: `<path d="M22 26C6 22 6 8 14 6M78 26C94 22 94 8 86 6" ${L(6)}/><path d="M24 24H76V62a26 26 0 0 1-52 0Z" ${P}/><path d="M24 24H46c2 16-8 24-22 22Z" ${K}/><path d="M62 42H62.1" ${L(8)}/><ellipse cx="50" cy="72" rx="27" ry="16" ${P} stroke="var(--pb)" stroke-width="4"/><path d="M41 72H41.1M59 72H59.1" ${L(7)}/>`,
  pig: `<path d="M18 16 42 24 22 42ZM82 16 58 24 78 42Z" ${K}/><circle cx="50" cy="54" r="36" ${P}/><ellipse cx="50" cy="62" rx="18" ry="13" ${K}/><path d="M43 62H43.1M57 62H57.1" ${L(7, 'pa')}/><path d="M34 42H34.1M66 42H66.1" ${L(7)}/>`,
  crow: `<path d="M12 72C16 40 34 26 56 26A20 20 0 0 1 76 46C76 68 58 82 36 82L6 92Z" ${K}/><path d="M74 36 98 46 74 54Z" ${P}/><circle cx="60" cy="42" r="6" ${P}/><path d="M42 82V96M54 78V94" ${L(5, 'pa')}/>`,
  // things
  cork: `<path d="M38 44H62V56C74 62 76 70 76 80V96H24V80C24 70 26 62 38 56Z" ${P}/><rect x="40" y="6" width="22" height="18" rx="4" transform="rotate(14 51 15)" ${K}/><path d="M24 34 14 24M76 34 86 24" ${L(5)}/><path d="M24 80H76" ${L(5)}/>`,
  can: `<rect x="24" y="30" width="52" height="64" rx="8" ${P}/><ellipse cx="50" cy="31" rx="26" ry="8" ${K}/><path d="M24 54H76M24 72H76" ${L(5)}/><path d="M42 18V8M58 18V4M74 16V10" ${L(5)}/>`,
  pour: `<path d="M8 30 44 10 60 38 24 58Z" ${P}/><path d="M56 24C76 26 74 44 74 56" ${L(6)}/><path d="M52 60H94L88 94H58Z" ${P}/><path d="M57 74H89" ${L(5)}/>`,
  smash: `<path d="M50 4 60 34 92 18 72 46 98 60 68 64 76 94 50 72 26 96 32 64 2 62 28 46 10 16 40 34Z" ${P}/><path d="M50 50 58 30M50 50 72 58M50 50 34 66M50 50 30 40" ${L(4)}/>`,
  knock: `<rect x="18" y="8" width="50" height="86" rx="3" ${P}/><circle cx="57" cy="54" r="5" ${K}/><path d="M28 20H46V42H28Z" ${K}/><path d="M78 30q10 14 0 28M88 22q16 22 0 44" ${L(5)}/>`,
  creak: `<path d="M20 6H80V94H20Z" ${K}/><path d="M20 6 60 18V98L20 94Z" ${P}/><circle cx="51" cy="58" r="4.500" ${K}/>`,
  bell: `<circle cx="50" cy="84" r="9" ${K}/><path d="M50 8a8 8 0 0 1 8 8C74 22 74 40 76 56l10 18H14L24 56C26 40 26 22 42 16A8 8 0 0 1 50 8Z" ${P}/>`,
  alarm: `<path d="M14 34A17 17 0 0 1 38 14ZM86 34A17 17 0 0 0 62 14Z" ${K}/><circle cx="50" cy="56" r="33" ${P}/><path d="M50 38V57L63 64" ${L(6)}/><path d="M28 82 20 92M72 82 80 92" ${L(6)}/>`,
  horn: `<path d="M8 56 18 34H52L64 54 76 58V76H8Z" ${P}/><path d="M22 52 27 42H36V52ZM43 42H49L55 52H43Z" ${K}/><circle cx="24" cy="77" r="10" ${K}/><circle cx="60" cy="77" r="10" ${K}/><path d="M82 34 94 28M84 46H98" ${L(5)}/>`,
  siren: `<path d="M28 74V52a22 22 0 0 1 44 0V74Z" ${P}/><rect x="16" y="74" width="68" height="16" rx="4" ${K}/><path d="M50 6V18M18 18 27 27M82 18 73 27M4 48H15M85 48H96" ${L(6)}/>`,
  till: `<circle cx="50" cy="50" r="40" ${P}/><path d="M64 34a13 13 0 0 0-24 4c0 12 4 18-4 32H66M32 52H56" ${L(7)}/>`,
  flush: `<rect x="20" y="8" width="24" height="40" rx="4" ${P}/><path d="M20 48H86C86 68 76 76 62 78V94H34V78C24 74 20 62 20 48Z" ${P}/><path d="M42 48H88" ${L(6)}/><path d="M28 18H34" ${L(5)}/><path d="M66 12c10 14 10 22 0 24-10-2-10-10 0-24Z" ${K}/>`,
  splash: `<path d="M50 4C64 26 68 34 68 42a18 18 0 0 1-36 0C32 34 36 26 50 4Z" ${P}/><path d="M8 78q21-18 42 0t42 0" ${L(8, 'pa')}/><path d="M20 58 10 46M80 58 90 46" ${L(6)}/><path d="M20 94q15-10 30 0t30 0" ${L(5)}/>`,
  thunder: `<path d="M28 56a17 17 0 0 1 2-34 22 22 0 0 1 42 3 16 16 0 0 1 2 31Z" ${P}/><path d="M54 40 34 70H48L40 96 68 60H53L62 40Z" ${K}/>`,
  bang: `<path d="M50 40V8M50 60V92M40 50H8M60 50H92M43 43 20 20M57 57 80 80M57 43 80 20M43 57 20 80" ${L(7, 'pa')}/><circle cx="50" cy="50" r="8" ${K}/><path d="M34 12H34.1M66 88H66.1M12 66H12.1M88 34H88.1" ${L(8)}/>`,
  // drums
  quick: `<path d="M12 40V66c0 9 76 9 76 0V40Z" ${P}/><ellipse cx="50" cy="40" rx="38" ry="11" ${K}/><path d="M34 34 20 8M66 34 80 8" ${L(6)}/><path d="M20 84H80M68 76 80 84 68 92" ${L(6)}/>`,
  round: `<circle cx="28" cy="30" r="17" ${P}/><circle cx="68" cy="26" r="20" ${P}/><circle cx="66" cy="72" r="25" ${P}/><circle cx="28" cy="30" r="7" ${K}/><circle cx="68" cy="26" r="8" ${K}/><circle cx="66" cy="72" r="11" ${K}/><path d="M26 56C20 66 22 78 32 86M22 82 33 87 36 76" ${L(6)}/>`,
  tumble: `<circle cx="22" cy="26" r="15" ${P}/><circle cx="50" cy="48" r="18" ${P}/><circle cx="76" cy="76" r="20" ${P}/><circle cx="22" cy="26" r="6" ${K}/><circle cx="50" cy="48" r="7" ${K}/><circle cx="76" cy="76" r="8" ${K}/><path d="M46 14C64 14 78 24 82 42M72 36 83 44 90 33" ${L(6)}/>`,
  stomp: `<path d="M26 8H56V46C72 50 88 54 90 72H26Z" ${P}/><path d="M22 72H92V84H22Z" ${K}/><path d="M34 22H48M34 34H48" ${L(5)}/><path d="M10 92H98" ${L(5, 'pa')}/><path d="M12 60 6 52M12 76H4" ${L(5)}/>`,
  gallop: `<circle cx="30" cy="46" r="25" ${P}/><circle cx="70" cy="46" r="25" ${P}/><circle cx="30" cy="46" r="10" ${K}/><circle cx="70" cy="46" r="10" ${K}/><path d="M12 88 22 78 32 88 42 78 52 88 62 78 72 88 82 78 92 88" ${L(6)}/>`,
  build: `<path d="M8 90V74H24V90ZM30 90V58H46V90ZM52 90V38H68V90ZM74 90V12H90V90Z" ${P}/><path d="M10 52 50 14M34 12 52 12 50 30" ${L(6)}/>`,
  finish: `<path d="M50 2 60 32 90 14 74 42 98 54 70 62 78 92 52 72 28 96 32 66 2 62 26 46 10 16 40 32Z" ${P}/><path d="M34 58V68c0 6 32 6 32 0V58Z" ${K}/><ellipse cx="50" cy="56" rx="16" ry="6" ${K}/><path d="M42 50 32 30M58 50 68 30" ${L(5)}/>`,
  count: `<path d="M14 90 78 16M86 90 22 16" ${L(10, 'pa')}/><circle cx="79" cy="15" r="7" ${K}/><circle cx="21" cy="15" r="7" ${K}/><path d="M50 32V16M36 38 30 30M64 38 70 30" ${L(5)}/>`,
  bellbeat: `<path d="M34 24H66L84 82H16Z" ${P}/><path d="M14 82H86" ${L(8)}/><path d="M38 24V12H62V24" ${L(6)}/><path d="M34 62 40 40" ${L(5)}/>`,
  crash: `<path d="M10 44C26 26 78 12 92 22 84 38 30 56 10 44Z" ${P}/><path d="M50 34 54 94M36 94H72" ${L(6)}/><path d="M42 25Q50 14 58 21" ${L(7)}/><path d="M14 66 6 76M28 64 24 78M78 50 86 62M92 40 98 46" ${L(5)}/>`,
  china: `<path d="M6 40Q16 54 30 42L70 30Q86 30 92 12 84 8 74 18L28 32Q14 30 6 40Z" ${P}/><path d="M50 36 54 94M36 94H72" ${L(6)}/><path d="M74 54 86 48 80 64 94 60M12 68 24 62 20 78 32 74" ${L(5)}/>`,
  // singing
  row: `<path d="M8 56H92C88 74 80 82 68 82H32C20 82 12 74 8 56Z" ${P}/><path d="M22 92 62 24" ${L(6)}/><path d="M56 18 72 10 66 32Z" ${K}/><path d="M4 94q12-9 23 0t23 0 23 0 23 0" ${L(5, 'pa')}/>`,
  gently: `<path d="M6 34q15-16 29 0t29 0 29 0" ${L(9, 'pa')}/><path d="M6 56q15-16 29 0t29 0 29 0" ${L(7)}/><path d="M6 78q15-16 29 0t29 0 29 0" ${L(9, 'pa')}/>`,
  merrily: `<ellipse cx="24" cy="78" rx="14" ry="11" ${P}/><ellipse cx="70" cy="68" rx="14" ry="11" ${P}/><path d="M36 76V26L82 14V66" ${L(6)}/><path d="M36 40 82 28" ${L(6)}/>`,
  life: `<path d="M58 10A40 40 0 1 0 90 66 34 34 0 0 1 58 10Z" ${P}/><path d="M78 16 82 28 94 32 82 36 78 48 74 36 62 32 74 28Z" ${K}/>`,
  allrow: `<circle cx="24" cy="42" r="17" ${P}/><circle cx="76" cy="42" r="17" ${P}/><circle cx="50" cy="34" r="20" ${P}/><ellipse cx="24" cy="47" rx="6" ry="8" ${K}/><ellipse cx="76" cy="47" rx="6" ry="8" ${K}/><ellipse cx="50" cy="41" rx="7" ry="9" ${K}/><path d="M6 66H94C90 84 82 90 70 90H30C18 90 10 84 6 66Z" ${K}/>`,
  allmerry: `<circle cx="24" cy="62" r="19" ${P}/><circle cx="76" cy="62" r="19" ${P}/><circle cx="50" cy="52" r="22" ${P}/><ellipse cx="24" cy="68" rx="7" ry="9" ${K}/><ellipse cx="76" cy="68" rx="7" ry="9" ${K}/><ellipse cx="50" cy="60" rx="8" ry="10" ${K}/><path d="M20 30V10L36 6V24M70 26V8L86 12" ${L(5)}/>`,
  dona: `<path d="M8 42C24 40 32 44 40 54 44 30 58 14 84 8 82 26 78 38 70 48L94 44C86 56 80 66 66 74 50 84 34 82 26 72L10 76 20 62C12 58 8 50 8 42Z" ${P}/><circle cx="26" cy="54" r="3" ${K}/><path d="M46 58C56 54 64 46 70 36" ${L(4)}/>`,
  run: `<path d="M6 82H24V62H40V42H56V22H72V42H86V62H96" ${L(8, 'pa')}/><circle cx="64" cy="10" r="6" ${K}/><path d="M12 68 34 46 50 26" ${L(5)}/>`,
  lips: `<path d="M6 50C20 30 36 26 50 36 64 26 80 30 94 50 82 72 66 78 50 78S18 72 6 50Z" ${P}/><path d="M12 50q10-8 19 0t19 0 19 0 19 0" ${L(5)}/><path d="M18 18q6-8 12 0t12 0M58 18q6-8 12 0t12 0" ${L(5, 'pa')}/>`,
  oar: `<path d="M22 84 66 34" ${L(8, 'pa')}/><path d="M60 26C66 12 80 6 92 10 94 22 88 36 74 42Z" ${P}/><path d="M12 92q12-10 24 0t24 0 24 0" ${L(5)}/>`,
  merry: `<circle cx="50" cy="50" r="25" ${P}/><path d="M50 6V16M50 84V94M6 50H16M84 50H94M19 19 26 26M74 74 81 81M81 19 74 26M26 74 19 81" ${L(6)}/><path d="M38 54q12 14 24 0" ${L(5)}/><path d="M41 43H41.1M59 43H59.1" ${L(6)}/>`,
  stream: `<path d="M34 6C70 24 6 44 40 62 66 76 40 86 34 96H76C84 78 88 66 66 54 44 42 88 26 70 6Z" ${P}/><path d="M52 12C74 26 28 42 54 58 74 70 60 82 54 92" ${L(4)}/>`,
  dream: `<path d="M26 72a18 18 0 0 1 2-36 24 24 0 0 1 46 4 16 16 0 0 1 2 32Z" ${P}/><path d="M50 40 54 50 64 54 54 58 50 68 46 58 36 54 46 50Z" ${K}/><circle cx="22" cy="86" r="6" ${P}/><circle cx="10" cy="95" r="3" ${P}/>`,
  // stage
  badum: `<path d="M12 60V80c0 8 46 8 46 0V60Z" ${P}/><ellipse cx="35" cy="60" rx="23" ry="8" ${K}/><path d="M56 34 96 22M76 28V94" ${L(6)}/><path d="M28 48 12 20M42 48 48 18" ${L(5)}/>`,
  roll: `<path d="M16 54V82c0 10 68 10 68 0V54Z" ${P}/><ellipse cx="50" cy="54" rx="34" ry="11" ${K}/><path d="M42 46 20 10M58 46 80 10" ${L(5)}/><path d="M34 14q4 8 2 14M66 14q-4 8-2 14" ${L(4, 'pa')}/>`,
  airhorn: `<rect x="10" y="44" width="28" height="50" rx="6" ${K}/><path d="M18 30H40L88 8V60L40 40H18Z" ${P}/><path d="M24 40V46" ${L(8)}/>`,
  scratch: `<circle cx="46" cy="54" r="38" ${K}/><circle cx="46" cy="54" r="25" ${L(2, 'pa')}/><circle cx="46" cy="54" r="12" ${P}/><path d="M70 10 80 24 90 8 98 24" ${L(6, 'pa')}/>`,
  rewind: `<path d="M50 18V82L8 50ZM94 18V82L52 50Z" ${P}/>`,
  tada: `<path d="M8 62 60 44 88 26V84L60 66 8 68Z" ${P}/><path d="M30 62V80H48V64" ${L(6)}/><path d="M34 40V22M46 36V18M58 32V14" ${L(6)}/>`,
  womp: `<circle cx="50" cy="50" r="40" ${P}/><path d="M35 40H35.1M65 40H65.1" ${L(9)}/><path d="M32 74q18-22 36 0" ${L(6)}/><path d="M72 48c7 10 7 16 0 17-7-1-7-7 0-17Z" ${K}/>`,
  boing: `<path d="M24 92H76L24 78H76L24 64H76L24 50H76" ${L(7)}/><circle cx="50" cy="24" r="20" ${P}/>`,
  whistle: `<path d="M12 88C46 84 66 60 74 26" ${L(11, 'pa')}/><path d="M54 34 76 10 94 38" ${L(8)}/>`,
  laser: `<path d="M10 34H60V54H40L36 80H16L20 54H10Z" ${P}/><path d="M68 44H76M84 44H94M68 28 76 22M68 60 76 66" ${L(6)}/>`,
  sparkle: `<path d="M42 10 52 42 84 52 52 62 42 94 32 62 0 52 32 42Z" ${P}/><path d="M80 4 85 17 98 22 85 27 80 40 75 27 62 22 75 17ZM80 66 84 78 96 82 84 86 80 98 76 86 64 82 76 78Z" ${K}/>`,
  whoosh: `<path d="M8 34H66a12 12 0 1 0-12-14M8 52H84a12 12 0 1 1-12 14M8 70H48a11 11 0 1 1-11 13" ${L(8, 'pa')}/>`,
};
// What a voice can turn into. Drawn in one colour, like the chord styles.
const O = 'fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"', face = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="7"/><ellipse cx="${x}" cy="${y + r * .38}" rx="${r * .22}" ry="${r * .3}" fill="currentColor"/>`;
const FX = {
  plain: face(50, 50, 30), tuned: `<path d="M8 74H92M8 50H92M8 26H92" ${O} opacity=".35"/><circle cx="26" cy="74" r="11" fill="currentColor"/><circle cx="50" cy="50" r="11" fill="currentColor"/><circle cx="74" cy="26" r="11" fill="currentColor"/>`,
  trio: face(50, 34, 20) + face(24, 68, 18) + face(76, 68, 18), robot: `<rect x="16" y="28" width="68" height="56" rx="8" ${O}/><path d="M50 28V10M34 46V54M66 46V54M34 70H66" ${O}/>`,
  giant: face(50, 50, 43), mouse: `<circle cx="26" cy="28" r="17" ${O}/><circle cx="74" cy="28" r="17" ${O}/>` + face(50, 64, 21),
};
export const voiceIcon = id => svg(FX[id]);
export const picture = id => svg(PICS[id], '0 0 100 100', 'pic');

const STY = { long: [[4, 92]], pulse: [[4, 20], [28, 20], [52, 20], [76, 20]], bounce: [[16, 12], [40, 12], [64, 12], [88, 12]], skip: [[4, 14], [22, 14], [40, 20], [68, 12], [86, 10]], chug: [[4, 17], [25, 5], [33, 5], [42, 17], [63, 5], [71, 5], [80, 17]] };
export const styleIcon = id => svg(id === 'roll'
  ? [0, 1, 2, 3].map(i => `<rect x="${4 + i * 24}" y="${72 - i * 20}" width="20" height="14" rx="3"/>`).join('')
  : STY[id].map(([x, w]) => [20, 43, 66].map(y => `<rect x="${x}" y="${y}" width="${w}" height="14" rx="3"/>`).join('')).join(''));

// ---------------------------------------------------------------- buttons
const S = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.200v13.600a1 1 0 0 0 1.500.86l11-6.800a1 1 0 0 0 0-1.720l-11-6.800A1 1 0 0 0 8 5.200Z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.500" fill="currentColor"/></svg>',
  back: S('<path d="M15 5 8 12l7 7"/>'), undo: S('<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11H9"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'), check: S('<path d="m5 12.500 4.500 4.500L19 7.500"/>'), close: S('<path d="M6 6l12 12M18 6 6 18"/>'),
  idea: S('<path d="M9 18h6M10 21h4"/><path d="M12 3a6.500 6.500 0 0 0-4 11.600c.7.600 1 1.400 1 2.400h6c0-1 .3-1.800 1-2.400A6.500 6.500 0 0 0 12 3Z"/>'),
  tweak: S('<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.500"/><circle cx="8" cy="16" r="2.500"/>'),
  sound: S('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z"/><path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>'),
  mute: S('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z"/><path d="m16 9.500 5 5M21 9.500l-5 5"/>'),
  share: S('<path d="M12 15V4M8 7.500 12 3.500l4 4"/><path d="M6 12v7h12v-7"/>'), more: S('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.600"/>'),
  pencil: S('<path d="m5 19 1-4L16 5l3 3L9 18Z"/>'), bin: S('<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13"/>'),
  copy: S('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 15V5a1 1 0 0 1 1-1h10"/>'), file: S('<path d="M12 4v11M8 11.500l4 4 4-4M5 20h14"/>'),
  blocks: S('<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><circle cx="16.500" cy="16.500" r="3.500"/>'),
  song: S('<path d="M5 20v-6M10 20V8M15 20V4M20 20v-9"/>'), speed: S('<path d="M12 13 16 8"/><path d="M4.500 17a8.500 8.500 0 1 1 15 0"/>'),
  heart: S('<path d="M12 19.500S4.500 15 4.500 9.500A4 4 0 0 1 12 7.500a4 4 0 0 1 7.500 2C19.500 15 12 19.500 12 19.500Z"/>'),
  left: S('<path d="M19 12H5M10 7l-5 5 5 5"/>'), right: S('<path d="M5 12h14M14 7l5 5-5 5"/>'), rec: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500" fill="currentColor"/></svg>',
  swap: S('<rect x="2.500" y="4" width="19" height="7" rx="3.500"/><rect x="2.500" y="13.500" width="19" height="7" rx="3.500"/><path d="M18 7.500h.01M6 17h.01" stroke-width="4"/>'), down: S('<path d="m6 9.500 6 6 6-6"/>'),
  roll: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="4" cy="15" r="2"/><circle cx="10.500" cy="13.500" r="3"/><circle cx="19" cy="11.500" r="4.500"/></g></svg>', star: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 62 36 96 38 69 59 78 92 50 73 22 92 31 59 4 38 38 36Z" fill="currentColor"/></svg>',
  draw: S('<path d="M4 17c3-9 6-9 8-4s5 4 8-5"/>'), keys: S('<rect x="4" y="5" width="16" height="14" rx="1.500"/><path d="M9.300 5v14M14.700 5v14"/>'),
  mic: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'), ear: S('<path d="M7 9.500a5.500 5.500 0 0 1 11 0c0 4-3.500 4.300-3.800 7.500a3 3 0 0 1-5.700 1.200"/><path d="M10 10a2.500 2.500 0 0 1 5 0c0 1.700-1.500 2-1.700 3.500"/>'), words: S('<path d="M5 7h14M5 12h14M5 17h8"/>'),
  phones: S('<path d="M4.500 15v-3a7.500 7.500 0 0 1 15 0v3"/><rect x="3.500" y="14" width="4" height="6" rx="1.500"/><rect x="16.500" y="14" width="4" height="6" rx="1.500"/>'),
  phone: S('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M12 8v6M9.500 11.500 12 14l2.500-2.500"/>'),
};
