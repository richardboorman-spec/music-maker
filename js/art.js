// All the pictures. Every tile is drawn from the music inside it, so no two songs look the same.
import { LANES } from './theory.js';
import { pat, chordIn, hits, isTake, lasts, whole } from './song.js';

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
    const ink = ['bass', 'tune', 'air', 'beat', 'ink', 'bass'];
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
  voice(song, b, part) {
    if (isTake(b)) { // the shape of what you sang
      const p = pat(b, part), v = [...Array(32).keys()].map(k => Math.max(...[0, 1, 2, 3].map(j => parseInt(p.peaks[k * 4 + j], 36) || 0)) / 35);
      return `<circle cx="50" cy="50" r="44" fill="var(--ink)" opacity=".12"/>` + v.map((q, k) => { const h = p.clip ? 3 + q * 66 : 3; return `<g data-h="${k}"><rect x="${f(4 + k * 2.92)}" y="${f(50 - h / 2)}" width="1.9" height="${f(h)}" rx=".95" fill="var(--${k % 8 ? 'paper' : 'ink'})"/></g>`; }).join('');
    }
    const p = whole(pat(b, part));
    return hits(p).map(n => { const x = 8 + n * 1.3, y = 84 - parseInt(p[n], 36) * 6.8, c = `var(--${n % 8 ? 'paper' : 'ink'})`, w = Math.min(lasts(p, n), 64 - n) * 1.3; return (w > 4 ? `<path d="M${f(x + 4)} ${f(y)}h${f(w - 4)}" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>` : '') + `<path data-h="${n}" d="${mouth(x, y, 5.2)}" fill="${c}"/>`; }).join('');
  },
  air(song, b) { return AIR[b.inst](); },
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
export const tileArt = (song, b, part = 'a') => svg(TILE[b.role](song, b, part), '0 0 100 100', 'art');

// Fillers for covers with a gap in the mosaic.
const FILL = [
  r => `<path d="M0 0H100A100 100 0 0 1 0 100Z" fill="var(--${r})"/>`,
  r => `<path d="M0 100A50 50 0 0 1 100 100Z" fill="var(--${r})"/><path d="M0 50A50 50 0 0 1 100 50Z" fill="var(--${r})" opacity=".55"/>`,
  r => `<circle cx="50" cy="50" r="34" fill="var(--${r})"/>`,
  r => `<path d="M100 100H0L100 0Z" fill="var(--${r})"/>`,
];
export function cover(song, part = 'a') {
  const n = song.blocks.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, big = n === 5 || n === 6;
  const slots = cols * cols - (big ? 3 : 0); let seed = 0; for (const c of song.id) seed = (seed * 33 + c.charCodeAt(0)) >>> 0;
  let out = song.blocks.map((b, i) => `<div class="tile ${b.role}${big && !i ? ' big' : ''}${b.mute ? ' muted' : ''}" data-block="${b.id}">${tileArt(song, b, part)}</div>`).join('');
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
  strings: `<path d="M50 34c-20 0-16 14-10 19-10 6-10 33 10 33s20-27 10-33c6-5 10-19-10-19Z" ${P}/><path d="M50 10V74" ${L(5)}/><path d="M18 76 84 30" ${L(3.5)}/>`,
  choir: `<circle cx="26" cy="44" r="17" ${P}/><circle cx="74" cy="44" r="17" ${P}/><circle cx="50" cy="60" r="22" ${P} stroke="var(--pc)" stroke-width="4"/><ellipse cx="50" cy="66" rx="6" ry="8" ${K}/><path d="M41 54H41.1M59 54H59.1" ${L(5)}/><circle cx="24" cy="50" r="4" ${K}/><circle cx="76" cy="50" r="4" ${K}/>`,
  deep: `<rect x="20" y="10" width="60" height="80" rx="6" ${P}/><circle cx="50" cy="60" r="21" ${K}/><circle cx="50" cy="60" r="8" ${P}/><circle cx="50" cy="26" r="7" ${K}/>`,
  upright: `<path d="M50 32c-17 0-15 13-9 19-13 7-13 35 9 35s22-28 9-35c6-6 8-19-9-19Z" ${P}/><path d="M50 6V72M50 86V96M43 8H57" ${L(5)}/>`,
  rubber: `<path d="M10 62c8-46 20-46 20-12s14 34 18 0 16-34 18 0 14 40 24-10" ${L(11, 'pa')}/><circle cx="10" cy="62" r="6" ${K}/><circle cx="90" cy="40" r="6" ${K}/>`,
  musicbox: `<rect x="12" y="38" width="60" height="42" rx="4" ${P}/><path d="M72 58H86V40" ${L(5)}/><circle cx="86" cy="36" r="6" ${K}/><path d="M24 52H24.1M36 60H36.1M48 50H48.1M60 64H60.1M30 70H30.1M52 72H52.1" ${L(6)}/><path d="M12 38 30 18H86" ${L(5)}/>`,
  marimba: `<path d="M12 28H22V84H12ZM28 33H38V79H28ZM44 38H54V74H44ZM60 43H70V69H60ZM76 48H86V64H76Z" ${P}/><path d="M20 14 70 26" ${L(4)}/><circle cx="74" cy="27" r="8" ${K}/>`,
  flute: `<path d="M16 80 84 20" ${L(15, 'pa')}/><path d="M42 57H42.1M52 48H52.1M62 39.500H62.1M26 71H26.1" ${L(7)}/>`,
  synth: `<rect x="10" y="26" width="80" height="50" rx="5" ${P}/><path d="M20 62V46H32V62H44V46H56V62" ${L(5)}/><circle cx="74" cy="42" r="6" ${K}/><circle cx="74" cy="60" r="6" ${K}/>`,
  rain: `<path d="M28 54a16 16 0 0 1 2-32 21 21 0 0 1 40 3 15 15 0 0 1 2 29Z" ${P}/><path d="M32 66 27 82M50 66 45 82M68 66 63 82" ${L(6)}/>`,
  waves: `<path d="M8 40q10-18 21 0t21 0 21 0 21 0" ${L(8, 'pa')}/><path d="M8 64q10-18 21 0t21 0 21 0 21 0" ${L(8)}/>`,
  crackle: `<circle cx="46" cy="54" r="34" ${K}/><circle cx="46" cy="54" r="12" ${P}/><circle cx="46" cy="54" r="23" ${L(1.5, 'pa')}/><path d="M88 12V38L68 56" ${L(6, 'pa')}/>`,
  night: `<path d="M58 14a37 37 0 1 0 26 54A31 31 0 0 1 58 14Z" ${P}/><circle cx="78" cy="26" r="5" ${K}/><circle cx="66" cy="44" r="3.500" ${K}/>`,
  birds: `<path d="M18 62c0-22 16-34 34-34 6-12 24-10 26 4l14 6-14 5c-1 22-16 33-34 33C28 76 18 72 18 62Z" ${P}/><path d="M20 58 6 80 34 73" ${P}/><circle cx="68" cy="33" r="4" ${K}/><path d="M34 52q14 14 28 0" ${L(5)}/>`,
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

const STY = { long: [[4, 92]], pulse: [[4, 20], [28, 20], [52, 20], [76, 20]], bounce: [[16, 12], [40, 12], [64, 12], [88, 12]], skip: [[4, 14], [22, 14], [40, 20], [68, 12], [86, 10]] };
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
  roll: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="4" cy="15" r="2"/><circle cx="10.500" cy="13.500" r="3"/><circle cx="19" cy="11.500" r="4.500"/></g></svg>', star: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 62 36 96 38 69 59 78 92 50 73 22 92 31 59 4 38 38 36Z" fill="currentColor"/></svg>',
  draw: S('<path d="M4 17c3-9 6-9 8-4s5 4 8-5"/>'), keys: S('<rect x="4" y="5" width="16" height="14" rx="1.500"/><path d="M9.300 5v14M14.700 5v14"/>'),
  mic: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'), ear: S('<path d="M7 9.500a5.500 5.500 0 0 1 11 0c0 4-3.500 4.300-3.800 7.500a3 3 0 0 1-5.700 1.200"/><path d="M10 10a2.500 2.500 0 0 1 5 0c0 1.700-1.500 2-1.700 3.500"/>'), words: S('<path d="M5 7h14M5 12h14M5 17h8"/>'),
  phones: S('<path d="M4.500 15v-3a7.500 7.500 0 0 1 15 0v3"/><rect x="3.500" y="14" width="4" height="6" rx="1.500"/><rect x="16.500" y="14" width="4" height="6" rx="1.500"/>'),
  phone: S('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M12 8v6M9.500 11.500 12 14l2.500-2.500"/>'),
};
