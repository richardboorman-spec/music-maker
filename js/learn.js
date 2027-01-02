// The music guide: for grown-ups who want to know why it works. The pictures are the app's own, and every
// example is a real little song, played by the same band as everything else, so it all works without internet.
import { LANES, ROLES, ORDER, INST, MOODS, MOOD_ORDER, STYLES, chordName, tuneNote, tuneName, bassNote, tempoWord } from './theory.js';
import { PARTS, EMPTY, tidy, whole, hits, lasts, plays, usesOf } from './song.js';
import { SHAPE, LANE_ICON, ICON, ringShape, tileArt, picture, styleIcon } from './art.js';
import { el, icon, pop } from './ui.js';

const LOOP = 64, f = v => +v.toFixed(2);
const svg = (box, inner, cls = '') => `<svg viewBox="0 0 ${box}" class="${cls}" aria-hidden="true">${inner}</svg>`;
export const BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.500 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500ZM12 6.500V20"/></svg>';

// ================================================================ the examples
// Written the way saved songs are, so they go through the same door. players = [role, sound, notes, anything else].
// shape: 'wide' asks for chords laid out as a new song has them. Without it they'd be taken for an old song's.
const show = (players, { mood = 'sunny', key = 0, bpm = 104, swing = 0, prog = '....', loud = null, parts = ['verse'] } = {}) => tidy({
  v: 4, mood, key, bpm, swing, prog: { a: prog, b: loud },
  blocks: players.map(([role, inst, a, more], i) => ({ id: `g${i}`, role, inst, a, shape: 'wide', ...more })),
  parts: parts.map(kind => ({ kind, set: {}, fill: kind === 'chorus' })),
});
const drums = (boom, crack, tick, tss) => ({ boom, crack, tick, tss });
const FOUR = 'x...x...x...x...', EIGHTS = 'x.x.x.x.x.x.x.x.', BACK = '....x.......x...';

// The sunny chords, found by their place in the scale rather than by name.
const SUN = MOODS.sunny, spot = deg => SUN.chords.findIndex(c => c.deg === deg), path = (...degs) => degs.map(spot).join(''), named = deg => SUN.chords[spot(deg)].n;
const HOME = named(0), LIFT = named(3), PULL = named(4), SOFT = named(5);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], numeral = c => (/^m(in|7)/.test(c.q) ? ROMAN[c.deg].toLowerCase() : ROMAN[c.deg]);

const JACQUES = ['0---1---2---0---', '0---1---2---0---', '2---3---4-------', '2---3---4-------'];
const MARY = ['2-1-0-1-2-2-2---', '1-1-1---2-4-4---', '2-1-0-1-2-2-2-2-', '1-1-2-1-0-------'], ABOVE = ['4-3-2-3-4-4-4---', '3-3-3---4-7-7---', '4-3-2-3-4-4-4-4-', '3-3-4-3-2-------'];
const HOOK = ['0-2-3-5---3-....', '0-2-3-5---3-....', '0-2-3-5---3-....', '4-3-2---0-------'];
const LINE = ['2-2-3---2---....', '4-4-5---4---....', '3-3-2---1---....'];
// Three notes, first one by one and then together.
const triad = (rows, mood) => show(rows.map((r, i) => ['tune', 'piano', [0, 1].flatMap(() => [`${'....'.repeat(i)}${r}---${'----'.repeat(i > 1 ? 1 : 0)}`.padEnd(16, '.'), `${r}${'-'.repeat(15)}`]), { scale: 7, vol: 66 }]), { mood, bpm: 112 });

// ================================================================ the pictures
// Each one is { node, hit(block, info), frame(now), still() }. Only the node is needed.
const drawn = (html, cls = '') => el('span', { cls, html });
const at = (step, r) => [f(100 + r * Math.sin(step / 8 * Math.PI)), f(100 - r * Math.cos(step / 8 * Math.PI))];

function wheel(p) {
  const RING = { boom: [66, 'beat', 7], crack: [47, 'bass', 6], tick: [29, 'fg', 3.4], tss: [29, 'tune', 5.5] }, on = l => hits(p[l] || EMPTY);
  const rim = [...Array(16).keys()].map(i => { const [x, y] = at(i, 87); return `<circle cx="${x}" cy="${y}" r="${i % 4 ? 3 : 11}" fill="var(--dot)"/>${i % 4 ? '' : `<text x="${x}" y="${f(y + 5)}" text-anchor="middle" font-size="14" font-weight="800" fill="var(--fg)">${i / 4 + 1}</text>`}`; }).join('');
  const lanes = Object.entries(RING).map(([l, [r, c, dot]]) => `<g data-h="${l}">${on(l).length > 1 && r > 30 ? ringShape(on(l), r, 100, `fill="var(--${c})" fill-opacity=".2" stroke="var(--${c})" stroke-width="4"`) : ''}${on(l).map(i => { const [x, y] = at(i, r); return `<circle cx="${x}" cy="${y}" r="${dot}" fill="var(--${c})"/>`; }).join('')}</g>`).join('');
  const node = drawn(svg('200 200', `${rim}${lanes}<line class="hand" x1="100" y1="100" x2="100" y2="24" stroke="var(--fg)" stroke-width="2.4" stroke-linecap="round"/>`), 'g-wheel'), hand = node.querySelector('.hand');
  return { node, hit: (b, info) => pop(node.querySelector(`[data-h="${info}"]`), info === 'tick' ? 1.05 : 1.12, 220), frame: now => hand.setAttribute('transform', `rotate(${f((now.i + now.frac) * 22.5)} 100 100)`) };
}

// A stretch of piano with some of its keys coloured in. A key turns red while it's sounding.
function keys(lit, { from = 60, white = 8, name = {} } = {}) {
  const W = [], B = []; for (let m = from; W.length < white; m++) if ([0, 2, 4, 5, 7, 9, 11].includes(m % 12)) W.push([m, W.length * 20]); else B.push([m, W.length * 20 - 6.5]);
  const say = (m, x, y) => (name[m] ? `<text x="${x}" y="${y}" text-anchor="middle" font-size="${name[m].length > 1 ? 8.500 : 11}" font-weight="800">${name[m]}</text>` : '');
  const key = ([m, x], w, h, c) => `<g data-k="${m}" class="key ${c} ${lit.includes(m) ? 'lit' : ''}"><path d="M${x + .6} 0h${w - 1.2}v${h - 3}a3 3 0 0 1-3 3h${-(w - 7.2)}a3 3 0 0 1-3-3Z"/>${say(m, x + w / 2, h - 8)}</g>`;
  const node = drawn(svg(`${white * 20} 84`, W.map(k => key(k, 20, 84, 'w')).join('') + B.map(k => key(k, 13, 52, 'b')).join('')), 'g-keys'), all = [...node.querySelectorAll('.key')];
  let now = []; const light = (ms, add) => { now = add ? [...now, ...ms] : ms; all.forEach(k => k.classList.toggle('on', now.includes(+k.dataset.k))); };
  let when = -1;
  return { node, still: () => light([]), hit(b, info, ev, song) {
    const m = b.role === 'bass' ? bassNote(song.mood, song.key, 0, +b.a[info]) : b.role === 'tune' ? tuneNote(song.mood, song.key, b.scale, parseInt(whole(b.a)[info], 36)) : null;
    if (m !== null) { light([m], ev.n === when); when = ev.n; }
  } };
}
const scaleKeys = (mood, key, scale, rows) => { const ms = rows.map(r => tuneNote(mood, key, scale, r)); return keys(ms, { name: Object.fromEntries(rows.map((r, i) => [ms[i], tuneName(mood, key, scale, r)])) }); };

// The dots and dashes of a tune: left to right is time, up is higher. The dashed line is the home note.
function score(tunes, { scale = 5, tint = () => 'tune', short } = {}) {
  const all = tunes.map(whole), rows = all.flatMap(s => hits(s).map(i => parseInt(s[i], 36))), lo = Math.min(...rows, 0), hi = Math.max(...rows), H = (hi - lo + 1) * 10 + 10, y = r => H - 10 - (r - lo) * 10;
  const back = [1, 2, 3].map(b => `<path d="M${b * 64} 0V${H}" stroke="var(--dot)" stroke-width="1"/>`).join('') + [0, scale].filter(r => r <= hi).map(r => `<path d="M0 ${y(r)}H256" stroke="var(--fg)" stroke-width="1.2" stroke-dasharray="1 5" stroke-linecap="round" opacity=".55"/>`).join('');
  const notes = all.map((s, t) => hits(s).map(i => `<rect data-h="${t}:${i}" x="${i * 4 + .8}" y="${y(parseInt(s[i], 36)) - 4}" width="${f(Math.max(6, lasts(s, i) * 4 * (short ? .5 : 1) - 1.6))}" height="8" rx="4" fill="var(--${tint(i >> 4, t)})"/>`).join('')).join('');
  const node = drawn(svg(`256 ${H}`, `${back}${notes}<path class="head" d="M0 0V${H}" stroke="var(--fg)" stroke-width="2"/>`), 'g-score'), head = node.querySelector('.head');
  return { node, hit: (b, info, ev, song) => { if (b.role === 'tune' || b.role === 'voice') pop(node.querySelector(`[data-h="${song.blocks.filter(x => x.role === b.role).indexOf(b)}:${info}"]`), 1.35, 260); }, frame: now => head.setAttribute('transform', `translate(${f((now.n + now.frac) * 4)} 0)`) };
}

// Chords as arches: the taller, the further from Home. Coloured the way the chord page colours them.
function arches(mood, key, list, roman) {
  const m = MOODS[mood], node = el('span', { cls: 'g-arches' }, list.map((k, i) => el('span', { cls: `g-arch c${k}`, style: `--h:${k}`, data: { h: i } }, roman && el('i', {}, numeral(m.chords[k])), el('b', {}, m.chords[k].n), el('small', {}, chordName(mood, key, k)))));
  return { node, hit: (b, info) => { if (b.role === 'chords') pop(node.children[info], 1.07, 260); } };
}
// Rows of sixteen, one above the other, to see what lands together.
function lineup(rows) {
  const node = drawn(svg(`256 ${rows.length * 26 - 4}`, rows.map(([c, s], r) => [...Array(16).keys()].map(i => `<circle data-h="${r}:${i}" cx="${i * 16 + 8}" cy="${r * 26 + 11}" r="${/[^.-]/.test(s[i]) ? 7.500 : 2}" fill="var(--${/[^.-]/.test(s[i]) ? c : 'dot'})"/>`).join('')).join('')), 'g-score');
  return { node, hit: (b, info, ev) => rows.forEach(([, s], r) => { if (/[^.-]/.test(s[ev.i])) pop(node.querySelector(`[data-h="${r}:${ev.i}"]`), 1.4, 220); }) };
}
// Beats cut in half, evenly or not.
function halves(cut) {
  const node = drawn(svg('256 40', [0, 1, 2, 3].map(b => [[0, cut], [cut, 1 - cut]].map(([x, w], k) => `<rect data-h="${b * 4 + k * 2}" x="${f((b + x) * 64 + 1.5)}" y="0" width="${f(w * 64 - 3)}" height="40" rx="6" fill="var(--${k ? 'air' : 'beat'})"/>`).join('')).join('')), 'g-score');
  return { node, hit: (b, info, ev) => pop(node.querySelector(`[data-h="${ev.i}"]`), 1.1, 200) };
}
// As many dots as there are beats in four seconds.
const pulse = bpm => { const node = drawn(svg('256 34', [...Array(Math.ceil(bpm / 15)).keys()].map(k => `<circle data-h="${k % 4}" cx="${f(12 + k * 900 / bpm * 4)}" cy="17" r="10" fill="var(--beat)"/>`).join('')), 'g-score'); let k = 0; const all = [...node.querySelectorAll('circle')]; return { node, hit: (b, info) => { if (info === 'boom') { pop(all[k % all.length], 1.35, 220); k++; } }, still: () => { k = 0; } }; };
const players = (...who) => { const node = el('span', { cls: 'g-players' }, who.map(([role, inst]) => el('span', { cls: role, data: { h: role }, html: picture(inst) }))); return { node, hit: b => pop(node.querySelector(`[data-h="${b.role}"]`), 1.08, 220) }; };

// The song map in miniature.
function map(song) {
  const n = song.parts.length, sweep = el('i', { cls: 'g-sweep' });
  const node = el('span', { cls: 'g-map', style: `--n:${n}` }, el('span'), song.parts.map(p => el('b', { cls: p.kind }, PARTS[p.kind].name)),
    song.blocks.map(b => [el('span', { cls: `who ${b.role}`, html: picture(b.inst) }), song.parts.map((p, i) => (plays(song, i, b) ? el('span', { cls: `cell ${b.role}`, data: { at: `${b.id}:${i}` }, html: tileArt(song, b, usesOf(p)) }) : el('span', { cls: 'cell rests' })))]), sweep);
  const cells = [...node.querySelectorAll('[data-at]')];
  return { node, hit: (b, info, ev) => { if (info === 'boom' || b.role !== 'beat') pop(cells.find(c => c.dataset.at === `${b.id}:${ev.idx}`), 1.04, 200); }, still: () => { sweep.style.opacity = 0; cells.forEach(c => c.classList.remove('now')); },
    frame(now) { const x = Math.min(n, (now.n + now.frac) / LOOP); sweep.style.opacity = 1; sweep.style.setProperty('--x', f(x)); cells.forEach(c => c.classList.toggle('now', +c.dataset.at.split(':')[1] === now.idx)); } };
}
// The words of a round, a box for each beat.
function verse(lines) {
  const node = el('span', { cls: 'g-verse' }, lines.flat().map(w => el('span', { cls: w ? '' : 'rest' }, w))), all = [...node.children]; let was = -1;
  const lit = k => { if (k === was) return; was = k; all.forEach((x, i) => x.classList.toggle('on', i === k)); };
  return { node, frame: now => lit(Math.floor(now.n / 4)), still: () => lit(-1) };
}

// ================================================================ a page
// One example: a picture to tap. It moves while it plays, and stops by itself.
function ex(desk, name, line, song, pic, { cls = '', tint } = {}) {
  const dot = el('span', { cls: 'ex-dot', html: ICON.play });
  const look = on => { card.setAttribute('aria-pressed', String(on)); dot.innerHTML = on ? ICON.stop : ICON.play; if (!on && pic.still) pic.still(); };
  const card = el('button', { cls: `ex ${cls}`, 'aria-label': `Hear ${name}${line ? `: ${line}` : ''}`, 'aria-pressed': 'false', onclick: () => {
    if (card.getAttribute('aria-pressed') === 'true') return desk.hush();
    desk.hear(song, { frame: now => { if (pic.frame && now.n < song.parts.length * LOOP) pic.frame(now); }, hit: (id, info, ev) => { const b = song.blocks.find(x => x.id === id); if (b && pic.hit) pic.hit(b, info, ev, song); }, still: () => look(false) }, tint);
    look(true);
  } }, el('span', { cls: 'ex-pic' }, pic.node), el('span', { cls: 'ex-foot' }, dot, el('span', {}, el('b', {}, name), line && el('small', {}, line))));
  return card;
}
const exs = (n, ...cards) => el('div', { cls: `exs n${n}` }, cards);
const part = (title, words, pics, wide) => el('section', { cls: `lesson ${wide ? 'wide' : ''} ${pics ? '' : 'plain'}` }, el('div', { cls: 'words' }, el('h2', {}, title), [].concat(words).map(w => (w.nodeType ? w : el('p', {}, w)))), pics);
const p = (...bits) => el('p', {}, bits);
const ico = name => icon(name, 'in');
const list = rows => el('div', { cls: 'glossary' }, rows.filter(Boolean).map(([pic, cls, word, means]) => el('div', { cls: `gloss ${cls}` }, el('span', { cls: 'gloss-pic', html: pic }), el('b', {}, word), el('span', {}, means))));

// What to say about each feeling. One that isn't here still gets its picture and its real name.
const FEELS = {
  sunny: 'Major. Bright and settled, like Twinkle, Twinkle.',
  dreamy: 'Major, with an extra note on each chord to soften it. Satie’s Gymnopédies float on chords like these.',
  brave: 'Mixolydian: major with its seventh note lowered. Norwegian Wood is one.',
  groovy: 'Dorian: minor with its sixth note raised. Scarborough Fair, and a great deal of funk.',
  moonlit: 'Natural minor, the everyday minor scale. All Along the Watchtower uses it.',
  spooky: 'Harmonic minor: the seventh note is raised, which leaves a strange wide gap. Think of the organ in a haunted house.',
};
const SECTIONS = {
  intro: 'Sets the scene, often with only a player or two.',
  verse: 'Tells the story. The words change each time while the music stays much the same.',
  chorus: 'The main idea, and the part people remember. It comes back the same each time.',
  break: 'A change of scene, so that the next chorus feels fresh.',
  ending: 'Winds down and lands on Home.',
};

const quad = pics => `<span class="quad">${pics.join('')}</span>`;
const grand = inner => svg('100 100', inner, 'art');
export const TOPICS = [
  { id: 'app', role: 'beat', name: 'How the app works', line: 'What it does for you, and what it leaves up to you',
    art: () => quad(['beat', 'chords', 'bass', 'tune'].map(r => `<span class="${r}">${SHAPE[r]}</span>`)),
    lede: 'Music Maker is a small band that plays whatever you put in front of it. This page is about what the app does for you, and what it leaves up to you.',
    body: () => [
      part('You start with nothing, on purpose', ['A new song is an empty map, with its sections along the top and its players down the side. Nothing plays until you add it, so everything you hear is yours.', p('The line at the top of each page suggests one next step. When you’re stuck, the Idea button ', ico('idea'), ' fills in something for you to change. You can ignore both.')]),
      part('Meet the players', 'Each one has a colour, a shape and a job. They’re the same jobs people have in a real band.', el('div', { cls: 'families' }, ORDER.map(r => el('div', { cls: `family ${r}` }, el('span', { html: SHAPE[r] }), el('span', {}, el('b', {}, ROLES[r].name), el('small', {}, ROLES[r].line)))))),
      part('Why it’s hard to sound wrong', ['The app quietly follows the rules that most songs follow. What you tap lands on the beat. Tunes begin with five notes that get along. The bass moves whenever the chords move.', 'None of that writes the song. It clears some wrong turnings out of the way, so you can listen for what you like. The rest of this guide explains the rules.']),
      part('Learning by accident', p('When someone makes something that musicians have a word for, the app tells them the word. Those are the discoveries ', ico('star'), '. Nobody is ever tested on them.')),
      part('Where songs are kept', 'Songs and recordings stay on this device. There are no accounts, adverts or tracking, and nothing is sent anywhere unless you share it yourself. Once the app has been opened online it works without internet, and so does this guide.'),
    ] },
  { id: 'beat', role: 'beat', name: 'Beats and bars', line: 'Counting to four, and what the drums do',
    art: () => { const s = show([['beat', 'band', drums('x.....x...x.....', '....x.......x..x', EIGHTS)]]); return tileArt(s, s.blocks[0]); },
    lede: 'Tap your foot to almost any song and you’ve found the beat. Count those taps in fours and you’ve found the bars.',
    body: d => { const say = (name, line, q) => ex(d, name, line, show([['beat', 'band', q]]), wheel(q), { cls: 'slim' }); return [
      part('Once round the wheel is one bar', ['The beat wheel is a clock face for rhythm. The four numbers are the beats, and each time the hand gets back to the top a new bar begins.', 'There are three smaller dots between one beat and the next, which makes sixteen places to put a sound. Musicians call those small steps semiquavers, or sixteenth notes.'],
        exs(1, ex(d, 'Count along', '1, 2, 3, 4, and round again', show([['beat', 'band', drums('x...............', EMPTY, FOUR)]]), wheel(drums('x...............', EMPTY, FOUR))))),
      part('Three drums, three jobs', ['Boom is the kick drum. It gives the bar its weight, and it usually lands on 1. Crack is the snare drum, and it answers the Boom. Tick is the hi-hat, a pair of small cymbals that keeps time in between.', 'Here they join in one at a time.'],
        exs(3, say('Boom', '', drums('x.......x.......', EMPTY, EMPTY)), say('Boom and Crack', '', drums('x.......x.......', BACK, EMPTY)), say('All three', '', drums('x.......x.......', BACK, EIGHTS))), true),
      part('Three grooves worth knowing', ['Most drum parts are small changes to a handful of patterns. Once you know these three, you’ll hear them everywhere.', 'Syncopation means putting a sound where the ear doesn’t expect one. It only works because there’s a steady beat to lean against.'],
        exs(3, say('Backbeat', 'Crack on 2 and 4. Rock, pop and soul.', drums('x.....x.x.......', BACK, EIGHTS)), say('Four on the floor', 'Boom on every beat. Disco and house.', drums(FOUR, BACK, EMPTY, '..x...x...x...x.')), say('Syncopation', 'Booms between the beats. Funk and hip-hop.', drums('x..x..x...x..x..', BACK, EIGHTS))), true),
    ]; },
    dare: () => 'Make a backbeat, then move one Boom off the numbers. That small change is often the difference between a march and a groove.' },
  { id: 'speed', role: 'extra', name: 'Speed and swing', line: 'Tempo, and why some beats skip',
    art: () => grand(`<path d="M8 76a42 42 0 0 1 84 0Z" fill="var(--paper)"/>${[0, 1, 2, 3, 4, 5, 6].map(i => { const a = Math.PI * (1 - i / 6); return `<circle cx="${f(50 + 33 * Math.cos(a))}" cy="${f(76 - 33 * Math.sin(a) - (i % 6 ? 0 : 4))}" r="2.600" fill="var(--ink)"/>`; }).join('')}<path d="M50 74 70 46" stroke="var(--beat)" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="74" r="8" fill="var(--ink)"/>`),
    lede: 'Two songs can use the same notes and feel nothing alike. Speed and swing are often the reason.',
    body: d => [
      part('Speed is counted in beats per minute', ['The number by the Speed slider is beats per minute. Sixty is one beat every second. A resting heart does about 70, and a lot of dance music sits near 120.', 'Sheet music often uses Italian words for the same thing. Each picture here shows the beats that fit into four seconds.'],
        exs(1, [66, 88, 110, 134, 156].map(bpm => { const w = tempoWord(bpm); return ex(d, w.kid, `${w.real[0].toUpperCase()}${w.real.slice(1)}, ${bpm} beats per minute`, show([['beat', 'band', drums(FOUR, EMPTY, EIGHTS)]], { bpm }), pulse(bpm)); }))),
      part('Swing makes it skip', ['A beat is normally cut into two equal halves. With swing the first half is longer and the second is shorter, so the rhythm goes long, short, long, short. Walking turns into skipping.', 'Jazz, blues and shuffles are built on it. Even a little can make a stiff beat sound as if a person is playing it.'],
        exs(1, ...[['Straight', 'Even halves, like marching', 0, 1 / 2], ['Swung', 'The first half lasts twice as long', 60, 2 / 3]].map(([n, l, swing, cut]) => ex(d, n, l, show([['beat', 'band', drums('x.......x.......', BACK, EIGHTS)]], { swing, bpm: 108 }), halves(cut))))),
    ],
    dare: () => ['Start your song playing, press Speed ', ico('speed'), ' and move the Swing slider slowly. Stop when your shoulders start to move.'] },
  { id: 'notes', role: 'tune', name: 'Notes and scales', line: 'Why a few notes work better than all of them',
    art: () => grand(`<path d="M8 14H92V86H8Z" fill="var(--paper)"/><path d="M8 14H29V86H8ZM50 14H71V86H50Z" fill="var(--chords)"/><path d="M29 14V86M50 14V86M71 14V86" stroke="var(--ink)" stroke-width="1.600"/><path d="M22 14H36V58H22ZM43 14H57V58H43ZM85 14H92V58H85Z" fill="var(--ink)"/>`),
    lede: 'A piano has 88 keys but only twelve different notes. Most songs get by on seven of them, or fewer.',
    body: d => { const run = (name, line, scale, rows, a) => ex(d, name, line, show([['tune', 'piano', a, { scale }]], { bpm: 116 }), scaleKeys('sunny', 0, scale, rows)); return [
      part('Twelve notes, then round again', ['Count every key from one C up to the next, black keys included, and you get twelve steps. Then the names begin again.', 'Two notes with the same name are an octave apart. The higher one vibrates twice as fast, which is why it sounds like the same note, only smaller.'],
        exs(1, run('An octave', 'From C to the next C', 7, [0, 7], ['0-------7-------', '0---7---0---7---', '0-------7-------', '0---7---0-------']))),
      part('A scale is a shortlist', ['A scale picks some of the twelve and leaves the rest out. This is the major scale, the one people sing as do, re, mi.', 'A scale is named after its home note. The app marks home notes with a ring, and a tune that ends on one sounds finished.'],
        exs(1, run('The major scale', 'Seven notes, then home again', 7, [0, 1, 2, 3, 4, 5, 6, 7], ['0---1---2---3---', '4---5---6---7---', '7---6---5---4---', '3---2---1---0---']))),
      part('Five friendly notes', ['Two notes of the major scale sit right up against a neighbour. Leave them out and you have the pentatonic scale, where almost nothing clashes.', p('Tunes in the app start with these five. Folk music all over the world uses them, and so does Amazing Grace. When you want more colour, open More ', ico('tweak'), ' and switch to seven.')],
        exs(1, run('The pentatonic scale', 'The same scale with two notes left out', 5, [0, 1, 2, 3, 4, 5], ['0---1---2---3---', '4---5-------....', '5---4---3---2---', '1---0-------....']))),
    ]; },
    dare: () => 'Make a tune with five notes, then switch to seven and move one note to a new row. Listen for the moment it gets more interesting.' },
  { id: 'feeling', role: 'air', name: 'Major, minor and mood', line: 'Where a song gets its feeling',
    art: d => quad(['sunny', 'dreamy', 'moonlit', 'spooky'].map(m => `<span data-mood="${m}">${d.moodArt(m)}</span>`)),
    lede: 'In the app you choose a feeling. What you’re really choosing is a scale, and a set of chords made from it.',
    body: d => { const tune = (mood, key) => show([['tune', 'piano', JACQUES, { scale: 7 }], ['chords', 'strings', 'llll', { vol: 34 }]], { mood, key, prog: '0000', bpm: 112 }), sing = (name, line, mood, key) => ex(d, name, line, tune(mood, key), scaleKeys(mood, key, 7, [0, 1, 2, 3, 4])); return [
      part('One note makes the difference', ['Here’s Frère Jacques, twice. The third note of the scale moves down by one key on the piano and everything else stays put. The first is major and the second is minor.', 'Mahler did this in his First Symphony, and turned a nursery rhyme into a funeral march.'],
        exs(1, sing('In major', 'The scale of C major', 'sunny', 0), sing('In minor', 'The scale of C minor', 'moonlit', 0))),
      part('The feelings, and their real names', 'It’s the same players and the same rhythm each time. Only the scale and the chords change, and the page takes on the colours your song would have.',
        exs(3, MOOD_ORDER.map(id => ex(d, MOODS[id].name, FEELS[id] || MOODS[id].word, show([['chords', 'strings', 'llll'], ['chords', 'piano', 'rrrr'], ['bass', 'upright', '0-------0-----2-']], { mood: id, key: MOODS[id].key, prog: MOODS[id].demo.join(''), bpm: 92 }),
          { node: el('span', { cls: 'g-mood', data: { mood: id }, html: d.moodArt(id) }) }, { cls: 'bleed', tint: true }))), true),
      part('What a key is', ['The home note can be any of the twelve, and that choice is the key. Change it and everything moves up or down together. The tune stays the same, but it may suit a voice better.', p('You can move the home note on the Feeling page ', ico('heart'), '.')],
        exs(1, sing('In the key of C', 'Home is C', 'sunny', 0), sing('In the key of F', 'The same tune, five keys higher', 'sunny', 5))),
    ]; },
    dare: () => 'Finish a verse, then change its feeling. Your notes follow the new scale, so you can hear one song in several moods.' },
  { id: 'chords', role: 'chords', name: 'Chords', line: 'Three notes that make one sound',
    art: () => grand(['78', '50', '22'].map((y, i) => `<rect x="${12 + i * 7}" y="${y - 11}" width="62" height="22" rx="11" fill="var(--${['bass', 'beat', 'tune'][i]})"/>`).join('')),
    lede: 'Play a few notes together and the ear hears one thing, with a mood of its own. That’s a chord.',
    body: d => { const three = (name, line, rows, mood) => ex(d, name, line, triad(rows, mood), scaleKeys(mood, 0, 7, rows)); return [
      part('Take one, skip one', 'Start on any note of the scale. Skip one and take the next, then do it again. Three notes are enough, and musicians call the result a triad. You’ll hear them one by one, then together.',
        exs(1, three('Starting from F', 'F, A and C make the chord of F', [3, 5, 7], 'sunny'))),
      part('Major and minor', ['The outside notes stay where they are. Only the middle one moves, by a single key. The higher version is major and tends to sound bright. The lower one is minor and sounds more thoughtful.', 'A small m after the letter, as in Cm, means the chord is minor. A letter by itself is major.'],
        exs(1, three('C', 'C major', [0, 2, 4], 'sunny'), three('Cm', 'C minor', [0, 2, 4], 'moonlit'))),
      part('Together, or one at a time', ['The same chord can be held down, pulsed or picked apart. Played one note at a time it becomes an arpeggio, from the Italian for playing a harp.', 'Leave out the middle note altogether and it’s neither major nor minor. That’s a power chord, and most loud guitar music runs on them.'],
        exs(1, ...['long', 'roll'].filter(k => STYLES[k]).map(k => ex(d, STYLES[k].name, k === 'roll' ? 'An arpeggio' : 'All at once', show([['chords', 'piano', STYLES[k].key.repeat(4)]], { prog: path(0, 0, 3, 3) }), { node: drawn(styleIcon(k), 'g-style') }, { cls: 'side' })), ex(d, 'Power chords', 'Two notes and an electric guitar', show([['chords', 'crunch', 'pppp'], ['beat', 'rock', drums('x.......x.......', BACK, EIGHTS)]], { prog: path(0, 0, 3, 4), bpm: 116 }), players(['chords', 'crunch']), { cls: 'side' }))),
    ]; },
    dare: () => 'Pick one chord you like and try playing it in each of the different ways before you move on to the next.' },
  { id: 'journeys', role: 'bass', name: 'Chord journeys', line: 'Leaving home, and coming back',
    art: () => grand(`<path d="M6 100V70a13 13 0 0 1 26 0V100Z" fill="var(--paper)"/><path d="M37 100V34a13 13 0 0 1 26 0V100Z" fill="var(--chords)"/><path d="M68 100V70a13 13 0 0 1 26 0V100Z" fill="var(--paper)"/><path d="M19 46Q50-14 81 44" fill="none" stroke="var(--paper)" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 9"/>`),
    lede: 'A row of chords is called a progression. It works like a short story: start at home, go somewhere, then decide whether to come back.',
    body: d => { const go = (name, line, degs, bpm = 104) => ex(d, name, line, show([['chords', 'piano', 'pppp'], ['bass', 'upright', '0-------0---....'], ['beat', 'band', drums('x.......x.......', BACK, EIGHTS), { vol: 55 }]], { prog: path(...degs), bpm }), arches('sunny', 0, degs.map(spot), true)); return [
      part('Every chord has a job', [`The app names its chords after what they do. ${HOME} is where the song rests. ${PULL} leans towards ${HOME}. ${LIFT} opens things up without asking for an answer.`, 'Musicians number chords by their place in the scale, using Roman numerals. Capitals are major and small letters are minor. That way one description works in every key.'],
        el('div', { cls: 'ex still' }, el('span', { cls: 'ex-pic' }, arches('sunny', 0, SUN.chords.map((c, i) => i), true).node), el('span', { cls: 'ex-foot' }, el('span', {}, el('b', {}, 'The Sunny chords'), el('small', {}, 'Shown in the key of C. Taller is further from Home.'))))),
      part('Three famous journeys', 'Thousands of songs share a few progressions. Nobody owns them, so borrow freely.',
        exs(3, go('I, V, vi, IV', 'Let It Be, and No Woman, No Cry', [0, 4, 5, 3], 84), go('I, vi, IV, V', 'A great many songs from the 1950s', [0, 5, 3, 4], 116), go('I, IV, V, V', 'Twist and Shout', [0, 3, 4, 4], 124)), true),
      part('Tension and release', `Stop on ${PULL} and the music feels unfinished. Land on ${HOME} and it settles. Most endings are some version of that move, which musicians call a cadence.`,
        exs(2, go('Left hanging', `It stops on ${PULL}`, [0, 3, 0, 4]), go('Brought home', `It lands on ${HOME}`, [0, 3, 4, 0])), true),
    ]; },
    dare: () => `Put ${PULL} in your last box and the loop will want to go round again. Put ${HOME} there and it will sound finished. Try both.` },
  { id: 'bass', role: 'tune', name: 'Bass', line: 'The low notes everything stands on',
    art: () => picture('upright'),
    lede: 'People rarely notice the bass until it stops, and then the whole song seems to float away.',
    body: d => { const kick = 'x.....x.x.......', low = '0---..0-0---....', prog = path(0, 5, 3, 4), top = [['chords', 'softkeys', 'llll'], ['beat', 'band', drums(kick, BACK, EIGHTS)]]; return [
      part('It tells you where you are', ['The lowest note colours everything you hear above it. Most bass lines start each bar on the root, which is the note the chord is named after.', 'Small speakers are poor at low notes, so headphones make this page much clearer.'],
        exs(2, ex(d, 'Without bass', '', show(top, { prog }), players(['chords', 'softkeys'], ['beat', 'band'])), ex(d, 'With bass', '', show([...top, ['bass', 'upright', low]], { prog }), players(['chords', 'softkeys'], ['beat', 'band'], ['bass', 'upright'])))),
      part('Root, fifth and octave', 'These three fit every chord in the app, major or minor, so they’re the safest places to go. The rows on the bass page keep their names while the notes behind them follow your chords.',
        exs(1, ex(d, 'Three safe notes', 'Root, fifth, octave', show([['bass', 'upright', '0---2---4---2---']], { prog: '0000' }), keys([36, 43, 48], { from: 36, name: { 36: 'C', 43: 'G', 48: 'C' } })))),
      part('In the pocket', 'When the bass and the kick drum land together, each makes the other sound bigger. A band that does it well is said to be in the pocket.',
        exs(1, ex(d, 'Boom and bass together', 'Red is the Boom, blue is the bass', show([['beat', 'band', drums(kick, BACK, EIGHTS)], ['bass', 'growl', low]], { prog }), lineup([['beat', kick], ['bass', low]])))),
    ]; },
    dare: () => 'Put a bass note under every Boom. Then take one away and see whether you miss it.' },
  { id: 'tune', role: 'air', name: 'Tunes', line: 'What makes one stick in your head',
    art: () => { const s = show([['tune', 'musicbox', HOOK]]); return tileArt(s, s.blocks[0]); },
    lede: 'A good tune is mostly repetition, with a surprise or two. Here are four things songwriters do on purpose.',
    body: d => { const sing = (name, line, a, prog, opt = {}) => ex(d, name, line, show([['tune', opt.inst || 'musicbox', a, { scale: opt.scale || 5 }], ['chords', 'softkeys', 'llll', { vol: 50 }]], { prog, bpm: 108 }), score([a], opt)); return [
      part('Say it again', 'A motif is a short idea that keeps coming back. Repeat it and people start to sing along. Change the ending and they stay interested.',
        exs(1, sing('Three times, then an answer', 'The green bars are all the same', HOOK, path(0, 5, 3, 0), { tint: bar => (bar < 3 ? 'tune' : 'beat') }))),
      part('Step, step, leap', 'Small steps are easy to sing. A leap stands out, so save it for the moment that matters. The third line of Happy Birthday leaps a whole octave, and it’s the bit everyone braces for.',
        exs(1, sing('A leap in bar 3', 'Steps first, then one big jump', ['0-1-2-3-4---....', '4-3-2-1-2---....', '0-1-2-0-7-------', '6-5-4---0-------'], path(0, 0, 5, 0), { scale: 7 }))),
      part('Leave some room', 'Silence is part of the tune. Singers need to breathe, and listeners need a moment to take in what they’ve heard.',
        exs(1, sing('No room to breathe', '', ['2-3-4-3-2-3-4-5-', '4-3-2-3-4-3-2-1-', '2-3-4-3-2-3-4-5-', '4-3-2-1-2-1-0-1-'], path(0, 5, 3, 0)), sing('The same idea, with gaps', '', ['2-3-4---....4-5-', '4-------........', '2-3-4---....4-5-', '4---2---0-------'], path(0, 5, 3, 0)))),
      part('Question and answer', 'End a line away from the home note and it sounds like a question. End on the home note and it sounds like the answer. The dotted lines show Home.',
        exs(1, sing('The question', 'It stops one step above Home', [...LINE, '1-----------....'], path(0, 3, 0, 4)), sing('The answer', 'It ends on Home', [...LINE, '0-----------....'], path(0, 3, 4, 0)))),
    ]; },
    dare: () => 'Make one bar you like, copy it into the next two, then change bar 4.' },
  { id: 'voices', role: 'voice', name: 'Voices and words', line: 'Harmony, rhythm and rhyme',
    art: () => picture('crowd'),
    lede: 'A voice is the first thing most people listen to, and the only instrument that comes with words.',
    body: d => { const lamb = (name, line, all) => ex(d, name, line, show(all.map(a => ['voice', 'high', a, { scale: 7, say: 'la', vol: 78 }]), { bpm: 112 }), score(all, { scale: 7, tint: (bar, t) => (t ? 'beat' : 'voice') })); return [
      part('Two tunes that get along', 'Harmony is a second tune that moves alongside the first. The simplest kind follows the same shape, a few notes higher. This is Mary Had a Little Lamb.',
        exs(1, lamb('One voice', 'Just the tune', [MARY]), lamb('Two voices', 'The harmony is in red', [MARY, ABOVE]))),
      part('Words have a rhythm already', ['Say a line aloud and some words come out stronger than others. Put those on the beat and the line sits easily. There are four beats in each row here.', 'If a second voice starts the same song a row later, the two fit together. That’s called a round, and it’s the easiest harmony there is.'],
        el('div', { cls: 'exs n1' }, ex(d, 'Row, Row, Row Your Boat', 'Four rows of four beats', show([['extra', 'extras', { 0: { 0: 'row', 4: 'gently', 8: 'merrily', 12: 'life' } }]], { bpm: 84 }), verse([['Row,', 'row,', 'row your', 'boat'], ['gently', 'down the', 'stream,', ''], ['merrily,', 'merrily,', 'merrily,', 'merrily,'], ['life is', 'but a', 'dream.', '']])),
          el('p', { cls: 'credit' }, 'Sung by singers from VocalSet by Julia Wilkins, Prem Seetharaman, Alison Wahl and Bryan Pardo (CC BY 4.0), cut up and retuned here.'))),
      part('Rhyme is a promise', 'The first word sets up a sound, and the ear waits for it to come back. Rhyming every other line is plenty. A near miss, such as “home” and “alone”, often sounds more natural than a perfect match.'),
    ]; },
    dare: () => 'Write the last line of a verse first. It’s easier to work towards an ending than to stumble on one.' },
  { id: 'sound', role: 'extra', name: 'Instruments and sound', line: 'Why a flute isn’t a guitar',
    art: () => quad([['tune', 'flute'], ['bass', 'guitar'], ['beat', 'marimba'], ['voice', 'lead']].map(([r, i]) => `<span class="${r}">${picture(i)}</span>`)),
    lede: 'Play one note on two instruments and nobody mixes them up. The difference is called timbre. You say it “tam-ber”.',
    body: d => { const same = (name, line, inst, more, pic, opt) => ex(d, name, line, show([['tune', inst, HOOK, more]], { bpm: 112 }), pic, opt); return [
      part('One tune, many players', 'Listen for how each sound starts, how long it lasts and how bright it is. A music box begins with a tap and fades away. A flute eases in and holds on.',
        exs('3 tight', ROLES.tune.insts.map(i => same(INST[i].name, '', i, {}, players(['tune', i]), { cls: 'small' }))), true),
      part('Smooth and bouncy', p('Notes that run into each other are legato. Short notes with air between them are staccato. In the app this is called Touch, and it’s under More ', ico('tweak'), '.'),
        exs(1, same('Smooth', 'Legato', 'synth', { touch: 'smooth' }, score([HOOK])), same('Bouncy', 'Staccato', 'synth', { touch: 'bouncy' }, score([HOOK], { short: true })))),
      part('Room for everyone', 'High, middle and low sounds can all be heard at once because they aren’t fighting for the same space. When a song feels crowded, the cure is usually to take something out.',
        list([['tune', 'High', 'The tune sits on top, where the ear goes first.'], ['chords', 'Middle', 'Chords fill the space in between.'], ['bass', 'Low', 'The bass has the bottom to itself.']].map(([r, h, t]) => [SHAPE[r], r, h, t]))),
    ]; },
    dare: () => ['Change your tune’s instrument with the Sound button ', ico('sound'), ' and leave the notes alone. Does it still feel like the same song?'] },
  { id: 'shape', role: 'beat', name: 'The shape of a song', line: 'Verses, choruses and holding back',
    art: () => grand([[8, 34, 'paper'], [26, 54, 'paper'], [44, 84, 'chords'], [62, 54, 'paper'], [80, 26, 'paper']].map(([x, h, c]) => `<rect x="${x}" y="${92 - h}" width="13" height="${h}" fill="var(--${c})"/>`).join('')),
    lede: 'Most songs are a few short pieces, put in a good order.',
    body: d => { const s = show([['beat', 'band', drums('x.......x.......', BACK, EIGHTS), { b: drums('x.....x.x..x..x.', BACK, EIGHTS, '..............x.') }], ['chords', 'piano', 'llll', { b: 'pppp' }], ['bass', 'growl', '0-------0---....', { b: '0-0---0-0-0-2-4-' }], ['tune', 'synth', ['2-2-3---2---....', '1-1-2---1---....', '2-2-3---2---....', '1---0-------....'], { b: ['5---4-3-5---....', '5---4-3-4---....', '5---4-3-5---7---', '6---5-----------'], vol: 62 }]], { mood: 'sunny', bpm: 126, prog: path(0, 4, 5, 3), loud: path(3, 4, 5, 0), parts: ['intro', 'verse', 'chorus', 'ending'] }); return [
      part('The sections', ['A new song already has these laid out for you. The chorus, the intro and the ending each begin as a copy of the verse, and stay that way until you change something in them.', 'Tap a square on the song map to change what’s played there. Tap a section’s name to change who’s in it.'], el('div', { cls: 'sections' }, Object.keys(PARTS).filter(k => SECTIONS[k]).map(k => el('div', { cls: k }, el('b', {}, PARTS[k].name), el('span', {}, SECTIONS[k]))))),
      part('Quiet makes loud louder', ['A chorus sounds big because the verse was smaller. Hold a player back, keep the tune low or leave gaps in the beat, and there’s somewhere to go. Musicians call these rises and falls dynamics.', p('Press In and out ', ico('swap'), ' on the song map to choose who plays where.')],
        exs(1, ex(d, 'A whole song in half a minute', 'Watch who joins in, and when', s, map(s))), true),
    ]; },
    dare: () => 'Take the bass out of your verse and bring it back in the chorus. Nothing got louder, but it will feel as if it did.' },
  { id: 'words', role: 'voice', name: 'App words, music words', line: 'A phrase book',
    art: () => picture('word'),
    lede: 'The app uses everyday names. If you want to look something up, or talk to a music teacher, these are the words to use.',
    body: () => { const chord = (deg, means) => [grand(`<path d="M22 100V${f(74 - spot(deg) * 10)}a28 28 0 0 1 56 0V100Z"/>`), `c${spot(deg)} filled`, named(deg), means], style = (k, means) => STYLES[k] && [styleIcon(k), 'ink', STYLES[k].name, means]; return [
      part('Drums', [], list(LANES.map(l => [LANE_ICON[l.id], 'ink', l.name, l.real[0].toUpperCase() + l.real.slice(1)])), true),
      part('Chords', [], list([chord(0, 'The tonic, or I'), chord(3, 'The subdominant, or IV'), chord(4, 'The dominant, or V'), chord(5, 'The relative minor, or vi'), style('long', 'Held chords'), style('bounce', 'Offbeat chords'), style('skip', 'Syncopated chords'), style('roll', 'An arpeggio')]), true),
      part('Notes', [], list([[SHAPE.tune, 'tune', ROLES.tune.name, 'Melody'], [ICON.tweak, 'ink', '5, always friendly', 'The pentatonic scale'], [ICON.tweak, 'ink', '7, more colours', 'The full seven-note scale'], [ICON.tweak, 'ink', 'Smooth', 'Legato'], [ICON.tweak, 'ink', 'Bouncy', 'Staccato']]), true),
      part('The whole song', [], list([[ICON.heart, 'ink', 'Feeling', 'Key and scale. Some scales are also called modes.'], [ICON.speed, 'ink', 'Speed', 'Tempo'], [ICON.swap, 'ink', 'In and out', 'Arrangement'], [SHAPE.air, 'air', ROLES.air.name, 'Ambience'], [SHAPE.extra, 'extra', ROLES.extra.name, 'Samples']]), true),
    ]; } },
];

const cover = (t, d) => el('span', { cls: `tile ${t.role} chapter-art`, html: t.art(d) });
// The chapters, laid out like the saved songs beside them.
export const learnShelf = desk => el('div', { cls: 'learn' },
  el('p', { cls: 'lede' }, 'A short guide to the music behind the app, for grown-ups who’d like to know a bit more. Start anywhere. Tap a picture with a play button to hear what it’s about.'),
  el('div', { cls: 'shelf chapters' }, TOPICS.map(t => el('button', { cls: 'chapter', data: { topic: t.id }, onclick: () => desk.open(t.id) }, cover(t, desk), el('b', {}, t.name), el('small', {}, t.line)))));

export function learnTopic(id, desk) {
  const i = Math.max(0, TOPICS.findIndex(t => t.id === id)), t = TOPICS[i], next = TOPICS[i + 1], dare = t.dare && t.dare();
  return [el('div', { cls: 'topic-head' }, cover(t, desk), el('div', {}, el('h1', {}, t.name), el('p', { cls: 'lede' }, t.lede))),
    t.body(desk),
    dare && el('aside', { cls: 'dare' }, icon('idea'), el('div', {}, el('b', {}, 'Try it in a song'), el('p', {}, dare))),
    el('button', { cls: 'onward', onclick: () => desk.open(next ? next.id : null) }, next ? cover(next, desk) : icon(BOOK), el('span', {}, el('small', {}, next ? 'Next' : 'That’s everything'), el('b', {}, next ? next.name : 'Back to the guide')), icon('right'))];
}
