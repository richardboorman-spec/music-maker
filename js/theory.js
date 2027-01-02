// The musical rules. Everything here exists so that whatever gets tapped sounds like it belongs.

export const LANES = [
  { id: 'boom',  name: 'Boom',  real: 'kick drum' },
  { id: 'crack', name: 'Crack', real: 'snare drum' },
  { id: 'tick',  name: 'Tick',  real: 'hi-hat' },
  { id: 'tss',   name: 'Tss',   real: 'open hi-hat' },
  { id: 'pop',   name: 'Pop',   real: 'percussion' },
];

export const ROLES = {
  beat:   { name: 'Beat',   line: 'What makes you move',   insts: ['band', 'rock', 'boombox', 'dusty', 'kitchen', 'mouth'] },
  chords: { name: 'Chords', line: 'What makes you feel',   insts: ['piano', 'softkeys', 'guitar', 'crunch', 'garage', 'metal', 'organ', 'strings', 'choir'] },
  bass:   { name: 'Bass',   line: 'What holds it together', insts: ['deep', 'growl', 'fuzz', 'upright', 'rubber'] },
  tune:   { name: 'Tune',   line: 'What gets stuck in your head', insts: ['musicbox', 'marimba', 'flute', 'synth', 'lead', 'riff', 'organ', 'piano', 'guitar', 'choir'] },
  voice:  { name: 'Voice',  line: 'The part only you can add', insts: ['me', 'word', 'high', 'low', 'crowd', 'bot'] },
  air:    { name: 'Air',    line: 'Where the song lives',  insts: ['rain', 'waves', 'crackle', 'night', 'birds'] },
  extra:  { name: 'Extras', line: 'Drum fills, cheers, cows: just where you want them', insts: ['extras'] },
};
export const ORDER = ['beat', 'chords', 'bass', 'tune', 'voice', 'air', 'extra'];

export const INST = {
  band:     { name: 'Band kit' },
  rock:     { name: 'Rock kit' },
  boombox:  { name: 'Boombox' },
  dusty:    { name: 'Dusty kit' },
  kitchen:  { name: 'Kitchen' },
  mouth:    { name: 'Beatbox' },
  piano:    { name: 'Piano',      sustain: false },
  softkeys: { name: 'Soft keys',  sustain: false },
  guitar:   { name: 'Guitar',     sustain: false },
  // power = it plays a rock guitarist's chord: only the root and the fifth, all in one sound. dry = how much of the room you hear around it
  crunch:   { name: 'Electric guitar', sustain: true, power: true, dry: 0.7 },
  garage:   { name: 'Garage guitar', sustain: true, power: true, dry: 0.8 },
  metal:    { name: 'Metal guitar', sustain: true, power: true, dry: 0.45 },
  organ:    { name: 'Rock organ', sustain: true },
  strings:  { name: 'Strings',    sustain: true },
  choir:    { name: 'Choir',      sustain: true },
  deep:     { name: 'Deep bass',  sustain: true },
  growl:    { name: 'Rock bass',  sustain: true },
  fuzz:     { name: 'Fuzz bass',  sustain: true },
  upright:  { name: 'Double bass', sustain: false },
  rubber:   { name: 'Rubber bass', sustain: true },
  musicbox: { name: 'Music box',  sustain: false, up: 12 },
  marimba:  { name: 'Marimba',    sustain: false },
  flute:    { name: 'Flute',      sustain: true, up: 12 },
  synth:    { name: 'Synth',      sustain: true },
  lead:     { name: 'Lead guitar', sustain: true },
  riff:     { name: 'Riff guitar', sustain: true, up: -12, dry: 0.5 },
  me:       { name: 'My voice',    line: 'Sing or rap along with your song' },
  word:     { name: 'Sing a word', line: 'Record one word, then play it as a tune', sustain: true },
  high:     { name: 'High singer', sustain: true },
  low:      { name: 'Low singer',  sustain: true, up: -12 },
  crowd:    { name: 'Crowd',       sustain: true },
  bot:      { name: 'Robot',       sustain: true, up: -12 },
  rain:     { name: 'Rain' },
  waves:    { name: 'Waves' },
  crackle:  { name: 'Old record' },
  night:    { name: 'Night' },
  birds:    { name: 'Birds' },
  extras:   { name: 'Extras' },
};
// The two other things a power chord player does: one note at a time (One), and with a hand resting on the strings (Mute).
for (const id of Object.keys(INST)) if (INST[id].power) INST[`${id}One`] = INST[`${id}Mute`] = { ...INST[id], power: false };

// What singers can sing. They work through the list, starting again every bar.
export const SAYS = {
  la:  { name: 'La la',    say: ['la'] },
  doo: { name: 'Doo be',   say: ['doo', 'be'] },
  ooh: { name: 'Ooh',      say: ['ooh'] },
  aah: { name: 'Aah',      say: ['aah'] },
  na:  { name: 'Na hey', say: ['na', 'na', 'hey'] },
  oh:  { name: 'Whoa oh',  say: ['woh', 'oh'] },
};
// What can be done to a recording. The first four also work on a single word.
export const VOICES = {
  plain: { name: 'Plain',  word: 'just you' },
  robot: { name: 'Robot',  word: 'one note' },
  giant: { name: 'Giant',  word: 'low' },
  mouse: { name: 'Mouse',  word: 'high' },
  tuned: { name: 'Tuned',  word: 'on the note' },
  trio:  { name: 'Trio',   word: 'harmony' },
};

// Chord shapes, in semitones from the chord's own root.
const Q = {
  maj:  { notes: [0, 4, 7],      suffix: '',     bass: [0, 4, 7, 9, 12] },
  min:  { notes: [0, 3, 7],      suffix: 'm',    bass: [0, 3, 7, 10, 12] },
  maj7: { notes: [0, 4, 7, 11],  suffix: 'maj7', bass: [0, 4, 7, 9, 12] },
  m7:   { notes: [0, 3, 7, 10],  suffix: 'm7',   bass: [0, 3, 7, 10, 12] },
  dom9: { notes: [0, 4, 10, 14], suffix: '9',    bass: [0, 4, 7, 10, 12] },
};

/*
  A feeling is a key, a scale, and six chords stacked from "Home" upward by how
  far away they feel. `next` lists which chords sound good after each one, and
  `demo` is the progression used to audition the feeling.
  `off`  semitones above the key note     `deg` letter-steps above it (for spelling)
*/
export const MOODS = {
  sunny: {
    name: 'Sunny', word: 'major', key: 0, minor: false,
    five: [0, 2, 4, 7, 9], seven: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      { n: 'Home',   off: 0, deg: 0, q: 'maj' },
      { n: 'Soft',   off: 9, deg: 5, q: 'min' },
      { n: 'Wonder', off: 4, deg: 2, q: 'min' },
      { n: 'Lift',   off: 5, deg: 3, q: 'maj' },
      { n: 'Drift',  off: 2, deg: 1, q: 'min' },
      { n: 'Pull',   off: 7, deg: 4, q: 'maj' },
    ],
    next: [[5, 1, 3], [3, 4, 2], [1, 3], [5, 0, 1], [5, 3], [1, 0, 3]],
    demo: [0, 5, 1, 3], pull: 5,
  },
  dreamy: {
    name: 'Dreamy', word: 'major', key: 5, minor: false,
    five: [0, 2, 4, 7, 9], seven: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      { n: 'Home',   off: 0, deg: 0, q: 'maj7' },
      { n: 'Soft',   off: 9, deg: 5, q: 'm7' },
      { n: 'Wonder', off: 4, deg: 2, q: 'm7' },
      { n: 'Lift',   off: 5, deg: 3, q: 'maj7' },
      { n: 'Drift',  off: 2, deg: 1, q: 'm7' },
      { n: 'Pull',   off: 7, deg: 4, q: 'dom9' },
    ],
    next: [[3, 2, 1], [4, 3], [3, 1], [0, 2, 5], [5, 3], [0, 1]],
    demo: [0, 2, 3, 5], pull: 5,
  },
  moonlit: {
    name: 'Moonlit', word: 'minor', key: 9, minor: true,
    five: [0, 3, 5, 7, 10], seven: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      { n: 'Home', off: 0,  deg: 0, q: 'min' },
      { n: 'Glow', off: 3,  deg: 2, q: 'maj' },
      { n: 'Lift', off: 8,  deg: 5, q: 'maj' },
      { n: 'Sink', off: 5,  deg: 3, q: 'min' },
      { n: 'Rise', off: 10, deg: 6, q: 'maj' },
      { n: 'Pull', off: 7,  deg: 4, q: 'min' },
    ],
    next: [[2, 4, 1], [4, 2], [1, 4, 5], [5, 4, 2], [0, 2, 5], [0, 2]],
    demo: [0, 2, 1, 4], pull: 4,
  },
  groovy: {
    name: 'Groovy', word: 'dorian', key: 2, minor: true,
    five: [0, 3, 5, 7, 10], seven: [0, 2, 3, 5, 7, 9, 10],
    chords: [
      { n: 'Home',  off: 0,  deg: 0, q: 'm7' },
      { n: 'Lift',  off: 5,  deg: 3, q: 'dom9' },
      { n: 'Glow',  off: 3,  deg: 2, q: 'maj7' },
      { n: 'Drift', off: 2,  deg: 1, q: 'm7' },
      { n: 'Rise',  off: 10, deg: 6, q: 'maj7' },
      { n: 'Pull',  off: 7,  deg: 4, q: 'm7' },
    ],
    next: [[1, 2, 3], [0, 2, 5], [1, 3], [0, 5], [5, 1], [0, 1]],
    demo: [0, 1, 2, 5], pull: 5,
  },
  spooky: {
    name: 'Spooky', word: 'harmonic minor', key: 4, minor: true,
    five: [0, 3, 7, 8, 11], seven: [0, 2, 3, 5, 7, 8, 11],
    chords: [
      { n: 'Home',   off: 0, deg: 0, q: 'min' },
      { n: 'Lift',   off: 8, deg: 5, q: 'maj' },
      { n: 'Sink',   off: 5, deg: 3, q: 'min' },
      { n: 'Creep',  off: 8, deg: 5, q: 'min' },
      { n: 'Shiver', off: 1, deg: 1, q: 'maj' },
      { n: 'Pull',   off: 7, deg: 4, q: 'maj' },
    ],
    next: [[3, 1, 4], [5, 2], [5, 0], [0, 5], [5, 0], [0, 1]],
    demo: [0, 3, 2, 5], pull: 5,
  },
  brave: {
    name: 'Brave', word: 'mixolydian', key: 2, minor: false,
    five: [0, 2, 4, 7, 9], seven: [0, 2, 4, 5, 7, 9, 10],
    chords: [
      { n: 'Home',  off: 0,  deg: 0, q: 'maj' },
      { n: 'Soft',  off: 9,  deg: 5, q: 'min' },
      { n: 'Lift',  off: 5,  deg: 3, q: 'maj' },
      { n: 'Drift', off: 2,  deg: 1, q: 'min' },
      { n: 'Shade', off: 7,  deg: 4, q: 'min' },
      { n: 'Rise',  off: 10, deg: 6, q: 'maj' },
    ],
    next: [[5, 2, 1], [5, 2], [0, 5], [5, 2], [2, 5], [2, 0]],
    demo: [0, 5, 2, 0], pull: 5,
  },
};
export const MOOD_ORDER = ['sunny', 'dreamy', 'brave', 'groovy', 'moonlit', 'spooky'];

export const STYLES = {
  long:   { key: 'l', name: 'Long',   word: 'held' },
  pulse:  { key: 'p', name: 'Pulse',  word: 'on the beat' },
  bounce: { key: 'b', name: 'Bounce', word: 'off the beat' },
  skip:   { key: 's', name: 'Skip',   word: 'syncopated' },
  roll:   { key: 'r', name: 'Roll',   word: 'one at a time' },
  chug:   { key: 'c', name: 'Chug',   word: 'driving' },
};
export const STYLE_OF = Object.fromEntries(Object.entries(STYLES).map(([id, s]) => [s.key, id]));

export const TUNE_ROWS = 11;
export const BASS_ROWS = 5;
export const BASS_NAMES = ['root', '3rd', '5th', '6th', 'octave'];

// How a chord's notes are spread out. Songs from before there was a choice keep the first.
export const SHAPES = { close: { name: 'Close together' }, wide: { name: 'Spread out' } };

const mod = (a, n) => ((a % n) + n) % n;

// ---------- naming notes properly (Eb in F minor-ish keys, D# in E harmonic minor) ----------
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const TONIC_MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const TONIC_MIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const pretty = s => s.replace(/bb/, '𝄫').replace(/##/, '𝄪').replace(/#/, '♯').replace(/b/, '♭');

function spell(mood, key, off, deg) {
  const tonic = (mood.minor ? TONIC_MIN : TONIC_MAJ)[key];
  const li = mod(LETTERS.indexOf(tonic[0]) + deg, 7);
  const pc = mod(key + off, 12);
  let acc = mod(pc - LETTER_PC[li] + 6, 12) - 6;
  return pretty(LETTERS[li] + (acc > 0 ? '#'.repeat(acc) : 'b'.repeat(-acc)));
}

export function keyName(moodId, key) {
  const m = MOODS[moodId];
  return pretty((m.minor ? TONIC_MIN : TONIC_MAJ)[key]);
}

export function chordName(moodId, key, i) {
  const m = MOODS[moodId], c = m.chords[i];
  return spell(m, key, c.off, c.deg) + Q[c.q].suffix;
}

export function chordPcs(moodId, key, i) {
  const m = MOODS[moodId], c = m.chords[i];
  return Q[c.q].notes.map(n => mod(key + c.off + n, 12));
}

// Close voicing around one register, so chords glide into each other instead of jumping about.
export function chordVoicing(moodId, key, i) {
  const centre = 61;
  return chordPcs(moodId, key, i)
    .map(pc => centre - 6 + mod(pc - (centre - 6), 12))
    .sort((a, b) => a - b);
}

/* The same chord opened out, as two hands would play it: its root at the bottom, then the fifth, the root again and
   the third on top. Close together, chords share most of their notes and are hard to tell apart. Like this, each one
   starts somewhere different and ends somewhere different, so the change is easy to hear on a small speaker. */
const WIDE = { maj: [0, 7, 12, 16], min: [0, 7, 12, 15], maj7: [0, 7, 11, 16], m7: [0, 7, 10, 15], dom9: [0, 4, 10, 14] };
// Two chords in one feeling can grow from the same note (Lift and Creep in Spooky). The further one goes up an octave.
const lifted = (moodId, i) => { const all = MOODS[moodId].chords; return all.findIndex(c => c.off === all[i].off) < i ? 12 : 0; };
export function chordWide(moodId, key, i) {
  const c = MOODS[moodId].chords[i], home = 45 + mod(key - 45, 12), root = home + (c.off > 7 ? c.off - 12 : c.off) + lifted(moodId, i);
  return WIDE[c.q].map(n => root + n);
}
export const chordThird = (moodId, i) => Q[MOODS[moodId].chords[i].q].notes[1];

// The same chord on an electric guitar: one low note, which the sound itself builds up into a power chord.
export const powerRoot = (moodId, key, i, wide) => 40 + mod(key + MOODS[moodId].chords[i].off - 40, 12) + (wide ? lifted(moodId, i) : 0);

export function bassNote(moodId, key, chord, row) {
  const c = MOODS[moodId].chords[chord];
  const root = 33 + mod(key + c.off - 33, 12);
  return root + Q[c.q].bass[row];
}

const tuneBase = key => 55 + mod(key - 55, 12); // G3 to F#4
const scaleOf = (moodId, scale) => (scale === 7 ? MOODS[moodId].seven : MOODS[moodId].five);

export function tuneSemis(moodId, scale, row) {
  const s = scaleOf(moodId, scale);
  return s[row % s.length] + 12 * Math.floor(row / s.length);
}
export function tuneNote(moodId, key, scale, row) {
  return tuneBase(key) + tuneSemis(moodId, scale, row);
}
export function tuneName(moodId, key, scale, row) {
  const m = MOODS[moodId], s = scaleOf(moodId, scale);
  const semis = s[row % s.length];
  // Which letter-step of the seven note scale is this?
  let deg = m.seven.indexOf(semis);
  return spell(m, key, semis, deg);
}
export const isHomeRow = (moodId, scale, row) => row % scaleOf(moodId, scale).length === 0;

export function rowFitsChord(moodId, key, scale, row, chord) {
  return chordPcs(moodId, key, chord).includes(mod(tuneNote(moodId, key, scale, row), 12));
}

// Moving a tune between the 5 note and 7 note scale keeps it sounding as close as it can.
export function convertRow(moodId, from, to, row) {
  if (from === to) return row;
  const target = tuneSemis(moodId, from, row);
  let best = 0, gap = 99;
  for (let r = 0; r < TUNE_ROWS; r++) {
    const d = Math.abs(tuneSemis(moodId, to, r) - target);
    if (d < gap) { gap = d; best = r; }
  }
  if (gap > 0) { // out of reach: bring it down an octave
    for (let r = 0; r < TUNE_ROWS; r++) {
      if (tuneSemis(moodId, to, r) === target - 12) return r;
    }
  }
  return best;
}

export function tempoWord(bpm) {
  if (bpm < 76) return { kid: 'Sleepy', real: 'adagio' };
  if (bpm < 100) return { kid: 'Strolling', real: 'andante' };
  if (bpm < 122) return { kid: 'Marching', real: 'moderato' };
  if (bpm < 146) return { kid: 'Running', real: 'allegro' };
  return { kid: 'Racing', real: 'presto' };
}
