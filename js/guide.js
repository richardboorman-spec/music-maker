// The quiet teacher. It never blocks anything: it notices what you've made,
// suggests the next small thing, and gives a name to what you just did.
import { INST, LANES, MOODS, ORDER, isHomeRow } from './theory.js';
import { homeOf, sungTo, versions, hasOwn, restsIn, sides, plays, ownTake, takeAt, allTakes, fxOf, saysOf, usesOf, hits, isNote, lasts, whole, pat, chordsOf, chordIn, progOf, EMPTY, hasChorus, blockEmpty, isTake, isTune, wordsIn } from './song.js';

const n = (p, l) => hits(p[l]).length;
const has = (s, ...i) => i.every(k => isNote(s[k]));

/*
  Each nudge: { say, lane?, ghost?, act?, done? }
  ghost = steps that glow as a suggestion. done = this block is in good shape, so point onward.
*/
export function beatNudge(p) {
  const total = LANES.reduce((a, l) => a + n(p, l.id), 0);
  if (!n(p, 'boom')) return { say: 'Every song has a heartbeat. Tap a glowing dot.', lane: 'boom', ghost: [0, 8] };
  if (!has(p.boom, 0)) return { say: 'Put a Boom right at the top. That’s where the circle begins.', lane: 'boom', ghost: [0] };
  if (!n(p, 'crack')) return { say: 'Now answer the Boom with a Crack.', lane: 'crack', ghost: [4, 12] };
  if (!n(p, 'tick') && !n(p, 'tss')) return { say: 'Ticks keep it moving. Run your finger round the ring.', lane: 'tick', ghost: [0, 2, 4, 6, 8, 10, 12, 14] };
  if (total > 40 || n(p, 'boom') > 9 || n(p, 'crack') > 8) return { say: 'That’s busy! Rub a few out. The gaps are what make people dance.', done: true };
  if (hits(p.boom).every(i => i % 4 === 0) && hits(p.crack).every(i => i % 4 === 0)) return { say: 'Solid. Want a surprise? Add a Boom where nobody expects one.', lane: 'boom', ghost: [6, 10, 14].filter(i => !has(p.boom, i)), done: true };
  if (!n(p, 'pop')) return { say: 'That’s a groove. A Pop or two could be your secret ingredient.', lane: 'pop', ghost: [3, 11], done: true };
  return { say: 'That’s a groove, and nobody else has made it.', done: true };
}

// Everything else starts out as the verse again. Say so, until something in it changes.
export const copying = (song, b, part) => !hasOwn(song, b, part) && !restsIn(song, b, 'a');
const COPIED = { b: 'This is the chorus, copied from your verse. Now make it bigger!', c: 'This is the intro, copied from your verse. Try it with less going on.', d: 'This is the ending, copied from your verse. Try longer notes, and bigger gaps.' };
export const hint = (song, b, part, tip) => {
  if (!copying(song, b, part)) return tip; const i = homeOf(song, part);
  return { say: sides(part) && i >= 0 && !plays(song, i, b) ? `The ${INST[b.inst].name.toLowerCase()} is resting in ${saysOf(song, i, part)}. Change anything here to bring it in.` : COPIED[part] };
};

// bar = the box to fill next, glow = the chords that would sound good there.
export function chordNudge(song, block, part) {
  const m = MOODS[song.mood], pr = progOf(song, part), now = [0, 1, 2, 3].map(i => chordIn(song, block, part, i)), gap = now.indexOf(null), name = INST[block.inst].name.toLowerCase();
  const other = song.blocks.find(b => b.role === 'chords' && b.id !== block.id);
  if (gap >= 0 && pr[gap] !== '.' && other) return { say: now.every(c => !c) ? `The ${name} can join the ${INST[other.inst].name.toLowerCase()}. Tap a glowing chord to bring it in.` : 'Keep going, or leave a gap and let it breathe.', bar: gap, glow: [+pr[gap]] };
  if (now.every(c => !c)) return { say: `The ${name} is silent. Pick its first chord.`, bar: 0, glow: [0] };
  if (gap >= 0) return { say: gap === 1 ? 'Lovely. Where does it go next? The bouncing ones sound good.' : gap === 3 ? 'Last box. Which one makes you want to go round again?' : 'Keep travelling. Trust your ears.', bar: gap, glow: gap ? m.next[+pr[gap - 1]] || [0] : [0] };
  const ch = now.map(c => c.chord);
  if (new Set(ch).size === 1) return { say: 'You never left Home! Tap box 2 and send it somewhere.', glow: m.next[ch[0]], bar: 1 };
  if (new Set(now.map(c => c.how)).size === 1) return { say: 'That’s a journey. Now tap one box and change how it plays.', how: true, done: true };
  if (ch[3] === 0 && ch[0] === 0) return { say: 'You land back Home early. Ending somewhere further away makes it want to go round.', done: true };
  return { say: ch[3] === m.pull ? 'Hear it lean back towards Home at the end? Lovely.' : 'Away from Home and back again. Nobody else has this one.', done: true };
}

export function bassNudge(song, block, part) {
  const p = pat(block, part), h = hits(p), beat = song.blocks.find(b => b.role === 'beat');
  const kick = beat ? [...new Set(hits(pat(beat, part).boom).map(i => i - (i % 2)))] : [];
  if (!h.length) return { say: 'Bass joins the beat to the chords. Start low, at the very beginning.', ghost: [[0, 0]] };
  if (!has(p, 0)) return { say: 'Give the first beat some weight. Low and left.', ghost: [[0, 0]] };
  const miss = kick.filter(i => !isNote(p[i]));
  if (h.length < 3 && miss.length) return { say: 'Bass and Boom are best friends. Put them together.', ghost: miss.map(i => [i, 0]) };
  if (h.length < 3) return { say: 'Add one or two more. Tap for short, slide along for long.', ghost: [[6, 0], [10, 2]] };
  if (h.every(i => p[i] === '0')) return { say: 'Make one of them jump to the top row.', ghost: h.slice(-1).map(i => [i, 4]), done: true };
  if (h.length > 7) return { say: 'Bass is strongest when it takes a breath. Try rubbing one out.', done: true };
  return { say: 'Feel how it holds everything up? You can’t un-hear it now.', done: true };
}

// Tunes are made a bar at a time. at = the bar going round, or 4 for all of them together.
// act = a button to another bar (or 4). copy = a good moment to copy one.
export function tuneNudge(song, block, part, at) {
  const p = pat(block, part), c = p.map(s => hits(s).length), all = c.reduce((a, b) => a + b, 0), gap = c.indexOf(0), go = i => ({ label: i > 3 ? 'Play all 4' : `Bar ${i + 1}`, go: i });
  if (all && block.inst === 'word' && !block.clip) return { say: 'There’s a tune! Now record a word to sing it with.', word: true };
  if (at < 4) {
    const other = c.findIndex((x, i) => x && i !== at), next = at < 3 && !c[at + 1] ? at + 1 : gap >= 0 && gap !== at ? gap : 4;
    if (!c[at] && other >= 0) return { say: at === 3 ? 'Bar 4. Copy a bar and change the ending?' : `Bar ${at + 1}. Carry on, or start from a copy.`, copy: true };
    if (!c[at]) return { say: block.role === 'voice' ? 'Tap for a short note, slide along for a long one, and hear them sung.' : 'Just one bar to start. Tap for a short note, slide along for a long one.' };
    if (c[at] < 3 && next < 4) return { say: 'Nice. Tap for a short note, slide along for a long one.', act: go(next) };
    if (other >= 0 && p[other] === p[at]) return { say: `The same as bar ${other + 1}. Change a note or two, or keep it.`, act: go(next) };
    return { say: next < 4 ? 'Change it until you like it. Then on to the next bar.' : 'Four bars! Now hear them one after another.', act: go(next) };
  }
  if (!all) return { say: 'Nothing here yet. Start with bar 1.', act: go(0) };
  if (gap >= 0 && c.filter(x => x).length < 3) return { say: `Bar ${gap + 1} is empty. Fill it in?`, act: go(gap) };
  if (all > 26) return { say: 'Let it breathe. A tune needs somewhere to rest.', done: true };
  if (p[0] !== EMPTY && p[0] === p[1] && p[1] === p[2] && p[2] === p[3]) return { say: 'It’s stuck in our heads! Now change the ending.', act: go(3), done: true };
  const lastBar = [3, 2, 1, 0].find(i => c[i]), lastNote = hits(p[lastBar]).pop();
  if (!isHomeRow(song.mood, block.scale, parseInt(p[lastBar][lastNote], 36))) return { say: 'Finish on a row marked with a ring to make it sound finished. Or don’t, to keep us waiting.', done: true };
  return { say: 'That’s a tune. Try humming it.', done: true };
}

// at = which section is being sung. Every one can have its own singing, and until it does it may be borrowing.
export function takeNudge(song, block, part, at) {
  const p = takeAt(song, block, at, part), words = wordsIn(p), sec = song.parts[at], place = saysOf(song, at, part), home = homeOf(song, sungTo(part)), first = !sec || at === home, big = part === 'b' && !block.b;
  if (!p.clip && !words && !first && !blockEmpty(block)) return { say: `Nobody’s singing in ${place} yet. Press Sing, or copy some in.`, sing: true };
  if (!p.clip) return { say: first && part === 'b' && block.a.clip ? 'Now the chorus. Sing it bigger than the verse.' : words ? 'Good words. Press Sing when you’re ready.' : 'Press Sing. You’ll hear four clicks, then it’s your turn.', sing: true };
  if (!ownTake(song, block, at, part)) return { say: big ? 'This is your verse again. Try singing something bigger for the chorus.' : `This is ${saysOf(song, home, part)} again. Press Sing to give ${place} its own.` };
  const spare = song.parts.some((q, i) => !ownTake(song, block, i, usesOf(q)));
  if (!words) return { say: spare ? 'That’s you! Write the words, or sing another section.' : 'That’s you! Want to write the words down?', words: true, done: true };
  if (!first && sec.kind === song.parts[home].kind && p.words.join() === pat(block, part).words.join()) return { say: `That’s ${place}! Did you sing different words? Tap a line to change them.`, done: true };
  if (fxOf(block, p) === 'plain') return { say: 'That’s you! Try on a different voice underneath.', done: true };
  if (spare) return { say: 'Lovely. Every section can have its own singing. Tap another one along the top.', done: true };
  return { say: 'Nobody else in the world could have made this one.', done: true };
}

// What the song map suggests next. role = a row to start, block = one to finish, chorus/grow/name = other things to do.
export function mapNudge(song) {
  const roles = song.blocks.map(b => b.role), missing = ORDER.find(r => !roles.includes(r)), empty = song.blocks.find(b => blockEmpty(b) && b.role !== 'extra');
  if (!song.blocks.length) return { say: 'This is your whole song. Start with a beat for the verse.', role: 'beat' };
  if (empty) return { say: `The ${INST[empty.inst].name.toLowerCase()} is still quiet. Tap it to carry on.`.replace('my voice', 'singing'), block: empty.id };
  if (missing === 'beat') return { say: 'It needs a heartbeat. Add a beat.', role: 'beat' };
  if (missing === 'chords') return { say: 'Look, your beat runs through the whole song! Now give it a feeling.', role: 'chords' };
  if (missing === 'bass') return { say: 'Lovely. It needs something deep underneath.', role: 'bass' };
  if (missing === 'tune') return { say: 'Now the bit people will hum.', role: 'tune' };
  if (song.parts.length < 3) return { say: 'That’s one good bit. Stretch it into a whole song?', grow: true };
  if (!hasChorus(song)) return { say: 'Great verse! The chorus only copies it. Tap a chorus square and make it bigger.', chorus: true };
  if (missing === 'voice') return { say: 'Does it want a voice? Yours is the one nobody else has.', role: 'voice' };
  if (missing === 'air') return { say: 'Where does your song live? Tap the square where the rain should start.', role: 'air' };
  if (!song.named) return { say: 'That’s a whole song. It deserves a name.', name: true, done: true };
  if (missing === 'extra') return { say: 'Want a surprise? Put a cheer, a cow or a crash just where you want it.', role: 'extra', done: true };
  if (song.parts.some(p => sides(usesOf(p))) && !song.blocks.some(b => b.c || b.d)) return { say: 'Want a different way in, or out? Tap an intro or ending square and change it.', done: true };
  return { say: 'Your song. Tap a square to change it, or use “In and out” to choose who plays where.', done: true };
}

// ---------------------------------------------------------------- discoveries
export const DISCOVERIES = [
  ['downbeat',  'Downbeat',   'The first beat of the bar. It’s the one your foot wants to stamp on.'],
  ['backbeat',  'Backbeat',   'A crack on beats 2 and 4. It’s what makes a crowd clap along.'],
  ['four',      'Four on the floor', 'A boom on every beat. Almost all dance music runs on this.'],
  ['synco',     'Syncopation', 'A hit where nobody expects it. It gives you that little lurch.'],
  ['swing',     'Swing',      'Uneven steps, long then short, like skipping instead of walking.'],
  ['tempo',     'Tempo',      'How fast the beat goes. A resting grown-up’s heart does about 70 beats a minute.'],
  ['major',     'Major',      'The scale behind most happy songs.'],
  ['minor',     'Minor',      'One note lower in the middle, and suddenly it’s night-time.'],
  ['prog',      'Chord progression', 'A path of chords. Thousands of songs share the same few paths.'],
  ['cadence',   'Tension and release', 'A chord that leans, and the Home that catches it.'],
  ['arp',       'Arpeggio',   'A chord played one note at a time. It’s Italian for “like a harp”.'],
  ['power',     'Power chord', 'Only two different notes, played loud. It’s neither happy nor sad, just mighty.'],
  ['pocket',    'In the pocket', 'Bass and drum landing together. Bands spend years on this.'],
  ['octave',    'Octave',     'The same note, higher up. Sing “Some-where” over the rainbow: that’s one.'],
  ['motif',     'Motif',      'A little idea that comes back. It’s how a tune gets stuck in your head.'],
  ['leap',      'Step and leap', 'Small moves, then one big jump. Great tunes use both.'],
  ['sustain',   'Sustain',    'Holding a note on. Long notes give a tune room to breathe.'],
  ['staccato',  'Staccato',   'Short, bouncy notes with air between them.'],
  ['timbre',    'Timbre',     'Same notes, different voice. You say it “tam-ber”.'],
  ['harmony',   'Harmony',    'Two tunes at the same time, getting along.'],
  ['lyrics',    'Lyrics',     'The words of a song. If you write them, you’re a lyricist.'],
  ['rhyme',     'Rhyme',      'Words that end alike. Your ear hears the first and waits for the second.'],
  ['scat',      'Scat singing', 'Singing sounds instead of words. Jazz singers make them up as they go.'],
  ['overdub',   'Overdub',    'Recording a new layer over what’s already there. That’s how one person becomes a band.'],
  ['form',      'Verse and chorus', 'The verse tells the story. The chorus is the bit everyone sings.'],
  ['dynamics',  'Dynamics',   'Start small so there’s somewhere to grow.'],
].map(([id, word, about]) => ({ id, word, about }));

const TESTS = {
  downbeat: s => beats(s).some(p => has(p.boom, 0)),
  backbeat: s => beats(s).some(p => has(p.crack, 4, 12) && !has(p.crack, 0) && !has(p.crack, 8)),
  four: s => beats(s).some(p => has(p.boom, 0, 4, 8, 12)),
  synco: s => beats(s).some(p => n(p, 'boom') > 1 && has(p.boom, 0) && hits(p.boom).some(i => i % 4 !== 0 && p.boom[(i + 1) % 16] === '.' )),
  swing: s => s.swing >= 15,
  prog: s => progs(s).some(p => !p.includes('.') && new Set(p).size >= 3),
  cadence: s => !!s.mood && progs(s).some(p => p[0] === '0' && +p[3] === MOODS[s.mood].pull),
  major: s => !!s.mood && !MOODS[s.mood].minor,
  minor: s => !!s.mood && MOODS[s.mood].minor,
  arp: s => s.blocks.some(b => b.role === 'chords' && versions(b).some(p => p.includes('r'))),
  pocket: s => s.blocks.some(b => b.role === 'bass' && beats(s, 'a').some(p => { const k = hits(p.boom); return k.length > 1 && k.every(i => isNote(b.a[i - (i % 2)])); })),
  octave: s => s.blocks.some(b => b.role === 'bass' && versions(b).some(p => p.includes('0') && p.includes('4'))),
  motif: s => tunes(s).some(p => p.some((x, i) => hits(x).length > 2 && p.indexOf(x) !== i)),
  leap: s => tunes(s).some(p => { const r = p.flatMap(x => hits(x).map(i => parseInt(x[i], 36))), d = r.slice(1).map((v, i) => Math.abs(v - r[i])); return r.length > 5 && d.filter(x => x === 1).length > 1 && d.some(x => x > 3); }),
  sustain: s => [...tunes(s), ...both(s, 'bass')].map(whole).some(p => hits(p).some(i => lasts(p, i) >= 8)),
  staccato: s => s.blocks.some(b => b.touch === 'bouncy' && !blockEmpty(b)),
  harmony: s => s.blocks.filter(b => isTune(b) && !blockEmpty(b)).length > 1 || s.blocks.some(b => isTake(b) && allTakes(b).some(p => p.clip && fxOf(b, p) === 'trio')),
  lyrics: s => lyrics(s).some(w => w.filter(Boolean).length > 1),
  rhyme: s => lyrics(s).some(w => w.some((x, i) => w.slice(i + 1).some(y => rhymes(x, y)))),
  scat: s => s.blocks.some(b => b.say === 'doo' && b.inst !== 'word' && !blockEmpty(b)),
  overdub: s => s.blocks.filter(b => isTake(b) && !blockEmpty(b)).length > 1,
  form: s => s.parts.some(p => p.kind === 'verse') && s.parts.some(p => p.kind === 'chorus') && hasChorus(s),
  dynamics: s => { const c = s.parts.filter(p => p.kind === 'chorus').map(p => p.off.length), i = s.parts[0]; return s.blocks.length > 2 && c.length > 0 && i.kind === 'intro' && hasChorus(s) && i.off.length > Math.min(...c); },
  power: s => s.blocks.some(b => b.inst === 'crunch' && !blockEmpty(b)),
};
const both = (s, role) => s.blocks.filter(b => b.role === role).flatMap(versions);
const beats = (s) => both(s, 'beat');
const tunes = s => s.blocks.filter(isTune).flatMap(versions);
const lyrics = s => s.blocks.filter(isTake).flatMap(b => allTakes(b).map(p => p.words));
// A rough ear for rhyme: the last words end the same way, from their last vowel on.
function rhymes(a, b) {
  const end = l => (l.toLowerCase().replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).pop() || ''), x = end(a), y = end(b);
  const tail = w => (/[aeiouy]+[^aeiouy]*e?$/.exec(w) || [''])[0]; return !!x && !!y && x !== y && tail(x).length > 1 && tail(x) === tail(y);
}
const progs = s => (s.blocks.some(b => b.role === 'chords' && !blockEmpty(b)) ? versions(s.prog) : []);

// tempo and timbre are about doing, so the app reports those itself.
export function newlyTrue(song, already) {
  return DISCOVERIES.filter(d => TESTS[d.id] && !already.includes(d.id) && TESTS[d.id](song)).map(d => d.id);
}
