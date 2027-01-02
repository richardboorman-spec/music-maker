// What a song is, how it's kept, and how it travels between devices.
import { MOODS, ROLES, LANES, STYLES, STYLE_OF, SHAPES, SAYS, VOICES, TUNE_ROWS, BASS_ROWS } from './theory.js';
import { EXTRAS } from './extras.js';

/*
  song = {
    id, name, named, bpm, swing (0-60), mood (or null until a feeling is picked), key,
    prog:   { a: '0513', b: null },            four bars, one chord each ('.' = nothing chosen yet). c and d as below
    blocks: [{ id, role, inst, vol, mute, ...options, a: pattern, b: pattern|null, c: pattern, d: pattern }],
    parts:  [{ kind, set: { blockId: true/false }, off: [blockId], fill }],
            the sections. set = who has been put in or taken out by hand. off = who rests, worked
            out by arrange() from that and from what usually sounds good
  }
  Every pattern has a verse version (a) and, once something is changed, a chorus version (b). In the same way there's an
  intro version (c) and an ending version (d), which aren't there at all until something is changed in them.
    beat  { boom, crack, tick, tss, pop } each a 16 character string, 'x' = hit
    chords four letters, how each bar is played (l p b s r c, '.' = this instrument rests). shape = how the notes of
          a chord are spread out: 'wide' for anything new, 'close' for songs made before there was a choice
    bass  16 characters: '.' nothing, a row 0-4 where a note starts, '-' while it's still being held
    tune  four strings of 16, the same way, with the row in base 36. A held note can carry on into the next bar
    voice the same as a tune, for a singer or a recorded word. For your own voice:
          { clip, was, key, slide, peaks, words }: which recording, the speed and key it was sung at,
          a nudge in milliseconds, its picture, and four lines of words. The sound itself is in clips.js.
          fx is there too once a voice (robot, giant...) has been chosen for it. Without one, the block's own fx counts.
          A section can also have singing of its own: takes: { section: recording }, counted from 0. The first verse and
          the first chorus are always a and b, and any section without its own sings those. There's never a c or a d
    extra { section: { beat: sound } }, for example { 0: { 12: 'cheer' } }. Counted from 0, sixteen beats to a
          section. Extras belong to one section each: there is no verse or chorus version, and nothing is copied
*/
export const EMPTY = '.'.repeat(16);
export const MAX_BLOCKS = 10;
export const MAX_PARTS = 16;
export const PARTS = {
  intro:  { name: 'Intro',  uses: 'c' },
  verse:  { name: 'Verse',  uses: 'a' },
  chorus: { name: 'Chorus', uses: 'b' },
  break:  { name: 'Break',  uses: 'a' },
  ending: { name: 'Ending', uses: 'd' },
};
// The different music a song can have, and whose it is. The verse's comes first: the others start out as a copy of it.
export const MUSIC = { a: 'verse', b: 'chorus', c: 'intro', d: 'ending' };
const ALL_MUSIC = Object.keys(MUSIC);
export const sides = part => part === 'c' || part === 'd'; // the way in and the way out, where most players rest

// Every new song has this shape, so there's a whole song to see from the very first tap.
export const PLAN = ['intro', 'verse', 'chorus', 'verse', 'chorus', 'ending'];
export const planParts = () => PLAN.map(kind => ({ kind, set: {}, off: [], fill: kind === 'chorus' }));
export const usesOf = p => PARTS[p.kind].uses;

export const uid = () => Math.random().toString(36).slice(2, 8);
export const clone = o => JSON.parse(JSON.stringify(o));

export function newSong() {
  return {
    v: 4, id: uid() + uid(), name: '', named: false, bpm: 100, swing: 0, mood: null, key: 0,
    prog: { a: '....', b: null }, blocks: [], parts: planParts(),
    made: Date.now(), updated: Date.now(),
  };
}

export const isTake = b => b.role === 'voice' && b.inst === 'me';
export const isTune = b => b.role === 'tune' || (b.role === 'voice' && b.inst !== 'me');
// Rain, cheers and singing clips only ever play where they've been put.
export const isPlaced = b => b.role === 'air' || b.role === 'extra';
export const extrasIn = (b, i) => b.a[i] || {};
export const SLICES = 128; // how finely a recording's picture is drawn
const noTake = (words, fx) => ({ clip: null, was: 100, key: null, slide: 0, peaks: '', words: words || ['', '', '', ''], ...(fx ? { fx } : {}) });

export function blankPattern(role, inst) {
  if (role === 'voice' && inst === 'me') return noTake();
  if (role === 'beat') return Object.fromEntries(LANES.map(l => [l.id, EMPTY]));
  if (role === 'chords') return '....';
  if (role === 'bass') return EMPTY;
  if (role === 'tune' || role === 'voice') return [EMPTY, EMPTY, EMPTY, EMPTY];
  if (role === 'extra') return {};
  return null;
}
const VOL = { beat: 80, chords: 62, bass: 74, tune: 72, voice: 80, air: 45, extra: 78 };
export function newBlock(role, inst) {
  inst = inst || ROLES[role].insts[0];
  const b = { id: uid(), role, inst, vol: VOL[role], mute: false, a: blankPattern(role, inst), b: null };
  if (isTune(b)) { b.scale = 5; b.touch = 'smooth'; }
  if (role === 'voice') { b.fx = 'plain'; if (inst === 'me') b.takes = {}; else { b.say = 'la'; b.clip = null; } }
  if (role === 'bass') b.touch = 'smooth';
  if (role === 'chords') b.shape = 'wide';
  return b;
}

export const pat = (block, part) => block[part] || block.a;
export const versions = x => ALL_MUSIC.map(k => x[k]).filter(Boolean); // everything there is of a player's music, or of the song's chords
// Has this player got music of its own here, or is it still the verse's?
export const hasOwn = (song, b, part) => part === 'a' || !!b[part] || (b.role === 'chords' && !!song.prog[part]);
// Go back to sharing the verse's.
export function giveUp(song, b, part) { const keep = part === 'b' ? null : undefined; if (b.role === 'chords') song.prog[part] = keep; b[part] = keep; }

// ---------------------------------------------------------------- your own voice, section by section
// i = which section, part = its music. The first verse is where 'a' is made, the first chorus is where 'b' is, and so on.
export const homeOf = (song, part) => { const at = f => song.parts.findIndex(f), i = at(p => p.kind === MUSIC[part]); return i < 0 && part === 'a' ? at(p => p.kind !== 'chorus') : i; };
// Singing already belongs to single sections, so the intro and ending have no version of their own for it: what they'd borrow is the verse's.
export const sungTo = part => (part === 'b' ? 'b' : 'a');
const isHome = (song, i, part) => !song.parts[i] || i === homeOf(song, sungTo(part));
export const allTakes = b => [b.a, b.b, ...Object.values(b.takes || {})].filter(Boolean);
// What was made just for this section, if anything was.
export const ownTake = (song, b, i, part) => (isHome(song, i, part) ? b[sungTo(part)] : b.takes[i]) || null;
// What's sung here: its own, or else the verse's or chorus's again. Nothing at all if nobody was asked to sing here.
const SILENT = Object.freeze(noTake());
export const takeAt = (song, b, i, part) => ownTake(song, b, i, part) || (isHome(song, i, part) || plays(song, i, b) ? pat(b, part) : SILENT);
export function putTake(song, b, i, part, t) { if (isHome(song, i, part)) b[sungTo(part)] = t; else b.takes[i] = t; }
export const fxOf = (b, t) => t.fx || b.fx;
// "Verse 2", or just "Intro" if there's only one.
export const nameOf = (song, i, part) => { const p = song.parts[i]; if (!p) return PARTS[MUSIC[part]].name; const same = song.parts.filter(q => q.kind === p.kind); return PARTS[p.kind].name + (same.length > 1 ? ` ${same.indexOf(p) + 1}` : ''); };
export const saysOf = (song, i, part) => { const n = nameOf(song, i, part).toLowerCase(); return /\d$/.test(n) ? n : `the ${n}`; };
export const progOf = (song, part) => song.prog[part] || song.prog.a;
// What the bass and tunes should follow. '0..5' -> [0,0,0,5]: where nothing's chosen, the last one still counts.
export function chordsOf(song, part) {
  let last = 0; return [...progOf(song, part)].map(c => (c === '.' ? last : (last = +c)));
}
export const setAt = (s, i, c) => s.slice(0, i) + c + s.slice(i + 1);
// What a chord player does in one bar: which chord, and how. Null when it rests.
export function chordIn(song, b, part, bar) {
  const c = progOf(song, part)[bar], how = pat(b, part)[bar]; return c === '.' || how === '.' ? null : { chord: +c, how: STYLE_OF[how] };
}
// The chords themselves belong to the song, so the bass, the tunes and a second chord player all move together.
export function putChord(song, b, part, bar, chord, how) {
  const only = song.blocks.filter(x => x.role === 'chords').length < 2, none = chord === null;
  if (!none || only) song.prog[part] = setAt(progOf(song, part), bar, none ? '.' : String(chord));
  b[part] = setAt(pat(b, part), bar, none ? '.' : STYLES[how].key);
}
// ---------------------------------------------------------------- notes, and how long they last
export const isNote = c => c !== '.' && c !== '-';
export const hits = s => [...s].reduce((a, c, i) => (isNote(c) && a.push(i), a), []);
// These all take a whole pattern as one string that goes round and round: 16 for the bass, 64 for a tune.
export const whole = p => (Array.isArray(p) ? p.join('') : p);
export const inBars = s => s.match(/.{16}/g);
export const lasts = (s, i) => { let n = 1; while (n < s.length && s[(i + n) % s.length] === '-') n++; return n; };
export const nextNote = (s, i, most) => { let k = 1; while (k < most && !isNote(s[(i + k) % s.length])) k++; return k; };
// Which note is sounding at this step? Where it starts, or -1.
export const noteAt = (s, i) => { for (let k = 0, j = i; k < s.length; k++, j = (j || s.length) - 1) { if (isNote(s[j])) return j; if (s[j] === '.') return -1; } return -1; };
export const rub = (s, i) => { for (let k = lasts(s, i); k--;) s = setAt(s, (i + k) % s.length, '.'); return s; };
// Put a note in. Anything it lands on gives way, and a longer note already sounding stops there.
export function lay(s, i, row, len = 1) {
  const n = s.length; let k = 0; for (; k < len; k++) s = setAt(s, (i + k) % n, k ? '-' : row.toString(36));
  for (; k < n && s[(i + k) % n] === '-'; k++) s = setAt(s, (i + k) % n, '.'); return s;
}
// A '-' with no note in front of it means nothing.
const mend = s => { for (let i = 0; i < s.length; i++) if (s[i] === '-' && noteAt(s, i) < 0) s = setAt(s, i, '.'); return s; };
// Let every note last until the next one, up to half a bar (and no further than the edge, if there is one).
export const ringOn = (s, edge = Infinity) => hits(s).reduce((q, i) => lay(q, i, parseInt(s[i], 36), Math.min(nextNote(s, i, 8), edge - i)), s);
// One bar by itself, without whatever was held over from the bar before.
export const loose = s => s.replace(/^-+/, m => '.'.repeat(m.length));
// Swap one bar of a tune for another. Notes held over from the bar before stay behind.
export function setBar(p, bar, s) {
  const q = [...p], next = (bar + 1) % 4; q[bar] = loose(s); q[next] = loose(q[next]);
  return inBars(mend(whole(q)));
}
const silentIn = p => !p || (typeof p === 'string' ? [p] : Object.values(p)).every(s => /^\.*$/.test(s));
export const blockEmpty = b => {
  if (b.role === 'air') return false;
  if (b.role === 'extra') return !Object.keys(b.a).length;
  if (isTake(b)) return !allTakes(b).some(p => p.clip);
  return versions(b).every(silentIn);
};
// Is there nothing for it to play in the verse (a), the chorus (b), the intro (c) or the ending (d)? For your own voice, i = which section.
export const restsIn = (song, b, part, i) => {
  if (isPlaced(b)) return false; if (isTake(b)) return !(ownTake(song, b, i, part) || pat(b, part)).clip;
  return b.role === 'chords' ? [0, 1, 2, 3].every(i => !chordIn(song, b, part, i)) : [].concat(b.role === 'beat' ? Object.values(pat(b, part)) : pat(b, part)).every(s => !hits(s).length);
};
export const wordsIn = p => p.words.filter(w => w).length;
export const songEmpty = s => s.blocks.every(b => blockEmpty(b) && !(isTake(b) && allTakes(b).some(wordsIn)));
export const hasChorus = s => !!s.prog.b || s.blocks.some(b => b.b || (isTake(b) && Object.keys(b.takes).some(i => s.parts[i].kind === 'chorus')));

// Writes to any other part make their own copy of the verse first, so the verse is never touched.
export function editable(block, part) {
  if (!block[part]) block[part] = clone(block.a);
  return block[part];
}

/* Who plays in each section. Songs grow: a small intro, everyone in the verse and chorus, and a
   gentle ending. Worked out again whenever the band changes, but anything put in or
   taken out by hand stays that way. Anyone with music made for the intro or ending plays it there. */
const STARTS = ['chords'], ENDS = ['chords', 'tune'], LAST_RESORT = ['chords', 'tune', 'voice', 'bass', 'beat'];
export function arrange(song) {
  const ready = song.blocks.filter(b => !b.mute && !blockEmpty(b) && !isPlaced(b) && !(isTake(b) ? !b.a.clip && !(b.b && b.b.clip) : silentIn(b.a) && silentIn(b.b))); // what's made for one section can't fill in for the others
  song.parts.forEach((p, i) => {
    let on = () => true;
    if (p.kind === 'intro') on = b => STARTS.includes(b.role); if (p.kind === 'ending') on = b => ENDS.includes(b.role);
    if (p.kind === 'break') on = b => !['beat', 'bass'].includes(b.role);
    // There has to be some music, whatever there is so far.
    if (ready.length && !ready.some(on)) { const r = LAST_RESORT.find(x => ready.some(b => b.role === x)), was = on; on = b => was(b) || b.role === r; }
    const plays = b => (b.id in p.set ? p.set[b.id] : b.role === 'extra' ? !!b.a[i] : b.role !== 'air' && (on(b) || (isTake(b) ? !!b.takes[i] && !!b.takes[i].clip : sides(usesOf(p)) && !silentIn(b[usesOf(p)]))));
    p.off = song.blocks.filter(b => !plays(b)).map(b => b.id);
  });
}
// Put one instrument into a section, or take it out. Everyone else there stays exactly as they are.
export function putIn(song, i, b, on) {
  const p = song.parts[i]; for (const x of song.blocks) if (!(x.id in p.set) && !isPlaced(x) && !blockEmpty(x)) p.set[x.id] = !p.off.includes(x.id);
  if (b.role === 'extra' && on) delete p.set[b.id]; else p.set[b.id] = on;
}
// Somebody has just been given something new to play in the intro or ending. If they'd been taken out of it, they're back.
export function joinIn(song, i, b) { const p = song.parts[i], use = p && usesOf(p); if (p && sides(use) && !isPlaced(b) && !isTake(b) && p.set[b.id] === false && !silentIn(b[use])) delete p.set[b.id]; }
export const plays = (song, i, b) => !song.parts[i].off.includes(b.id);
// Let the app choose the players again. Rain and extras stay where they were put.
export function letGo(song, i) { const p = song.parts[i]; for (const id of Object.keys(p.set)) if (!song.blocks.some(b => b.id === id && isPlaced(b))) delete p.set[id]; }
export const chosen = (song, i) => song.blocks.some(b => !isPlaced(b) && b.id in song.parts[i].set);
export function remove(song, id) { song.blocks = song.blocks.filter(b => b.id !== id); song.parts.forEach(p => { delete p.set[id]; }); }
// Songs from the first version could be a single section. Give one a whole song's shape.
export function stretch(song) {
  const was = song.parts, home = new Map(); song.parts = planParts();
  was.forEach((p, i) => { const k = song.parts.findIndex((q, j) => q.kind === p.kind && ![...home.values()].includes(j)); if (k >= 0) home.set(i, k); });
  for (const b of song.blocks) {
    if (b.role === 'air') song.parts.forEach(q => { q.set[b.id] = (was.find(p => p.kind === q.kind) || was[0]).set[b.id] === true; });
    const move = q => Object.fromEntries(Object.entries(q).filter(([i]) => home.has(+i)).map(([i, v]) => [home.get(+i), v]));
    if (b.role === 'extra') b.a = move(b.a); if (isTake(b)) b.takes = move(b.takes);
  }
}

// ---------------------------------------------------------------- tidy anything loaded or received
const clampN = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
const row16 = (s, max) => (typeof s === 'string' && s.length === 16
  ? [...s].map(c => { const n = parseInt(c, 36); return c === '-' || (n >= 0 && n < max) ? c : '.'; }).join('') : EMPTY);
const pick = (v, set, d) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(set, v) ? v : d);

const CLIP = /^[a-z0-9]{4,24}$/, clipId = v => (typeof v === 'string' && CLIP.test(v) ? v : null);
export const cleanWords = w => String(w).replace(/\s+/g, ' ').trim().slice(0, 60);
function cleanTake(p) {
  const t = noTake([0, 1, 2, 3].map(i => (p && Array.isArray(p.words) && typeof p.words[i] === 'string' ? cleanWords(p.words[i]) : '')), p && pick(p.fx, VOICES, null)), clip = p && clipId(p.clip);
  return clip ? { ...t, clip, was: clampN(p.was, 60, 170, 100), key: clampN(p.key, 0, 11, null), slide: clampN(p.slide, -300, 300, 0), peaks: typeof p.peaks === 'string' && p.peaks.length === SLICES && /^[a-z0-9]+$/.test(p.peaks) ? p.peaks : '0'.repeat(SLICES) } : t;
}
function cleanPattern(role, p, inst) {
  if (role === 'voice' && inst === 'me') return cleanTake(p);
  if (role === 'beat') return Object.fromEntries(LANES.map(l => {
    const s = p && p[l.id];
    return [l.id, typeof s === 'string' && s.length === 16 ? s.replace(/[^x]/g, '.') : EMPTY];
  }));
  if (role === 'chords') return typeof p === 'string' && /^[lpbsrc.]{4}$/.test(p) ? p : '....';
  if (role === 'extra') return cleanExtras(p);
  if (role === 'bass') return mend(row16(p, BASS_ROWS));
  if (role === 'tune' || role === 'voice') return inBars(mend([0, 1, 2, 3].map(i => row16(Array.isArray(p) ? p[i] : null, TUNE_ROWS)).join('')));
  return null;
}
function cleanExtras(p) {
  const out = {}; if (!p || typeof p !== 'object') return out;
  for (let i = 0; i < MAX_PARTS; i++) { const q = p[i], got = {}; if (q && typeof q === 'object') for (let k = 0; k < 16; k++) if (pick(q[k], EXTRAS, null)) got[k] = q[k]; if (Object.keys(got).length) out[i] = got; }
  return out;
}
const cleanProg = (p, first) => (typeof p === 'string' && /^[0-5.]{4}$/.test(p) ? p : first);
// Songs from the first version: an empty bar meant "same chord again", and one way of playing did for every bar.
const spellOut = p => { let last = '0'; return [...p].map(c => (c === '.' ? last : (last = c))).join(''); };
// Until the third version, smooth notes rang on by themselves. Write that down, so old songs sound the same.
const heldOn = p => p && (Array.isArray(p) ? inBars(ringOn(whole(p))) : ringOn(p));

export function tidy(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = newSong(), seen = new Set(), own = raw.v === 4, dots = !own && raw.v !== 3, old = dots && raw.v !== 2;
  if (typeof raw.id === 'string' && /^[a-z0-9]{4,24}$/.test(raw.id)) s.id = raw.id;
  s.name = typeof raw.name === 'string' ? raw.name.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  s.named = !!raw.named && !!s.name;
  s.bpm = clampN(raw.bpm, 60, 170, 100); s.swing = clampN(raw.swing, 0, 60, 0);
  s.mood = pick(raw.mood, MOODS, null); s.key = clampN(raw.key, 0, 11, 0);
  s.prog = { a: cleanProg(raw.prog && raw.prog.a, '....'), b: raw.prog && raw.prog.b ? cleanProg(raw.prog.b, null) : null };
  if (own && raw.prog) for (const k of ['c', 'd']) { const p = cleanProg(raw.prog[k], null); if (p) s.prog[k] = p; }
  if (old) s.prog = Array.isArray(raw.blocks) && raw.blocks.some(b => b && b.role === 'chords') ? { a: spellOut(s.prog.a), b: s.prog.b && spellOut(s.prog.b) } : { a: '....', b: null };
  s.blocks = (Array.isArray(raw.blocks) ? raw.blocks : []).slice(0, MAX_BLOCKS).map(b => {
    if (!b || typeof b !== 'object') return null;
    const role = pick(b.role, ROLES, null); if (!role) return null;
    const n = newBlock(role, ROLES[role].insts.includes(b.inst) ? b.inst : undefined);
    if (typeof b.id === 'string' && /^[a-z0-9]{1,12}$/.test(b.id) && !seen.has(b.id)) n.id = b.id;
    seen.add(n.id);
    n.vol = clampN(b.vol, 0, 100, n.vol); n.mute = !!b.mute;
    if ('scale' in n) n.scale = b.scale === 7 ? 7 : 5;
    if ('touch' in n) n.touch = b.touch === 'bouncy' ? 'bouncy' : 'smooth';
    if ('fx' in n) n.fx = pick(b.fx, VOICES, 'plain');
    if ('say' in n) { n.say = pick(b.say, SAYS, 'la'); n.clip = clipId(b.clip); }
    if (isTake(n) && b.takes && typeof b.takes === 'object') for (let i = 0; i < MAX_PARTS; i++) if (b.takes[i] && typeof b.takes[i] === 'object') n.takes[i] = cleanTake(b.takes[i]);
    n.a = cleanPattern(role, b.a, n.inst); n.b = b.b ? cleanPattern(role, b.b, n.inst) : null;
    if (own && !isTake(n) && !isPlaced(n)) for (const k of ['c', 'd']) if (b[k]) n[k] = cleanPattern(role, b[k], n.inst);
    if (dots && n.touch === 'smooth') { n.a = heldOn(n.a); n.b = heldOn(n.b); }
    if (old && role === 'chords') { n.a = STYLES[pick(b.style, STYLES, 'long')].key.repeat(4); n.b = null; }
    if ('shape' in n) n.shape = pick(b.shape, SHAPES, blockEmpty(n) ? 'wide' : 'close'); // old songs keep the sound they were made with
    return n;
  }).filter(Boolean);
  { let one = false; s.blocks = s.blocks.filter(b => b.role !== 'extra' || (!one && (one = true))); } // they all share a row
  if (!s.mood && s.blocks.some(b => b.role !== 'beat' && !isPlaced(b) && !isTake(b))) { s.mood = 'sunny'; }
  const parts = (Array.isArray(raw.parts) ? raw.parts : []).slice(0, MAX_PARTS)
    .filter(p => p && pick(p.kind, PARTS, null))
    .map(p => {
      const set = {}, off = Array.isArray(p.off) ? p.off : [], was = p.set && typeof p.set === 'object' ? p.set : {};
      // Before the fourth version a whole section was either chosen by hand (own) or not, rain went everywhere it liked, and a second singer or player sat out the verse.
      for (const b of s.blocks) { if (own) { if (typeof was[b.id] === 'boolean') set[b.id] = was[b.id]; } else if (old || p.own || b.role === 'air') set[b.id] = !off.includes(b.id); else if (p.kind === 'verse' && off.includes(b.id) && !blockEmpty(b)) set[b.id] = false; }
      return { kind: p.kind, set, off: [], fill: !!p.fill };
    });
  if (parts.length) s.parts = parts;
  for (const b of s.blocks) if (b.role === 'extra') for (const i of Object.keys(b.a)) if (+i >= s.parts.length) delete b.a[i];
  for (const b of s.blocks) if (isTake(b)) for (const i of Object.keys(b.takes)) if (isHome(s, +i, s.parts[i] && usesOf(s.parts[i]))) delete b.takes[i];
  arrange(s);
  s.made = clampN(raw.made, 0, 4e12, Date.now()); s.updated = clampN(raw.updated, 0, 4e12, Date.now());
  return s;
}

// ---------------------------------------------------------------- the shelf (kept on this device only)
const KEY = 'musicmaker.songs', FOUND = 'musicmaker.found';
let memory = {}; // if storage is blocked, at least last until the app closes
const read = k => { try { return JSON.parse(localStorage.getItem(k)) ?? memory[k]; } catch { return memory[k]; } };
const write = (k, v) => { memory[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const shelf = {
  all() { return (read(KEY) || []).map(tidy).filter(Boolean).sort((a, b) => b.updated - a.updated); },
  get(id) { return this.all().find(s => s.id === id) || null; },
  put(song) {
    const rest = this.all().filter(s => s.id !== song.id);
    song.updated = Date.now();
    return write(KEY, [clone(song), ...rest]);
  },
  drop(id) { write(KEY, this.all().filter(s => s.id !== id)); },
};
export const found = {
  all() { const f = read(FOUND); return Array.isArray(f) ? f : []; },
  add(id) { const f = this.all(); if (f.includes(id)) return false; write(FOUND, [...f, id]); return true; },
};

export const prefs = { get(k, d) { return (read('musicmaker.prefs') || {})[k] ?? d; }, set(k, v) { write('musicmaker.prefs', { ...read('musicmaker.prefs'), [k]: v }); } };
// Which recordings do songs still need?
export const clipsIn = songs => new Set(songs.flatMap(s => s.blocks.flatMap(b => (isTake(b) ? allTakes(b).map(p => p.clip) : [b.clip]))).filter(Boolean));

// ---------------------------------------------------------------- a song inside a link
// Your voice stays behind: a link holds the words and the notes, for someone else to sing.
function silent(song) {
  const s = clone(song);
  for (const b of s.blocks) { if ('clip' in b) b.clip = null; if (isTake(b)) { b.a = noTake(b.a.words, b.a.fx); if (b.b) b.b = noTake(b.b.words, b.b.fx); b.takes = Object.fromEntries(Object.entries(b.takes).filter(([, p]) => wordsIn(p)).map(([i, p]) => [i, noTake(p.words, p.fx)])); } }
  return s;
}
export function toLink(song) {
  const { id, made, updated, ...rest } = silent(song);
  const bytes = new TextEncoder().encode(JSON.stringify(rest));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromLink(code) {
  try {
    if (code.length > 60000) return null;
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    delete raw.id; const s = tidy(raw);
    return s && s.blocks.length ? silent(s) : null;
  } catch { return null; }
}

// ---------------------------------------------------------------- names, for when you can't think of one
const N1 = ['Midnight', 'Purple', 'Rocket', 'Marmalade', 'Secret', 'Upside-down', 'Electric', 'Sleepy', 'Golden', 'Wobbly', 'Thunder', 'Paper', 'Lemon', 'Moonlight', 'Velvet', 'Tiny', 'Runaway', 'Starfish', 'Snowy', 'Neon'];
const N2 = ['Parade', 'Staircase', 'Kangaroo', 'Bicycle', 'Weather', 'Giants', 'Garden', 'Disco', 'Umbrella', 'Postcard', 'Astronaut', 'Pancakes', 'Fireworks', 'Lighthouse', 'Tigers', 'Daydream', 'Elevator', 'Treehouse', 'Robots', 'Ocean'];
export const inventName = () => `${N1[Math.floor(Math.random() * N1.length)]} ${N2[Math.floor(Math.random() * N2.length)]}`;
