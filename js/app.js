import { LANES, ROLES, ORDER, INST, SAYS, VOICES, MOODS, MOOD_ORDER, STYLES, SHAPES, TUNE_ROWS, BASS_ROWS, BASS_NAMES, chordName, keyName, tuneNote, tuneName, bassNote, isHomeRow, rowFitsChord, convertRow, tempoWord } from './theory.js';
import { EMPTY, PARTS, MAX_BLOCKS, usesOf, arrange, plays, putIn, letGo, chosen, remove, stretch, restsIn, isPlaced, extrasIn, newSong, newBlock, blankPattern, pat, progOf, chordsOf, chordIn, putChord, setAt, hits, isNote, lasts, noteAt, lay, rub, whole, inBars, setBar, ringOn, blockEmpty, songEmpty, editable, clone, tidy, uid, isTake, isTune, wordsIn, cleanWords, SLICES, shelf, found, prefs, clipsIn, toLink, fromLink, inventName } from './song.js';
import { MUSIC, sides, hasOwn, giveUp, joinIn, homeOf, sungTo, ownTake, takeAt, putTake, allTakes, fxOf, nameOf, saysOf } from './song.js';
import { SETS, EXTRAS, LINES, CROWDS, beatsLong } from './extras.js';
import { beatIdea, chordIdea, rhythmIdea, bassIdea, tuneIdea, wordsIdea, extraIdea } from './ideas.js';
import { beatNudge, chordNudge, bassNudge, tuneNudge, takeNudge, mapNudge, hint, DISCOVERIES, newlyTrue } from './guide.js';
import { Engine, LOOP, songSeconds } from './engine.js';
import { HEAD, TAIL, VOICE_RATE, resample, hearClicks, trim, outline } from './voice.js';
import { clips } from './clips.js';
import { listen } from './mic.js';
import { SHAPE, LANE_ICON, ICON, ringShape, tileArt, miniWheel, cover, picture, styleIcon, voiceIcon } from './art.js';
import { TOPICS, BOOK, learnShelf, learnTopic } from './learn.js';
import { el, icon, pop, calm, sheet, closeSheet, sheetOpen, confirmSheet, toast, slider, choice, paintable, hold, buzz, HOLD, menu, menuOpen, closeMenu } from './ui.js';

const root = document.getElementById('app');
let song = null, preview = null, part = 'a', spot = 0, view = { name: 'home' }, undo = [], live = {}, fine = false, guest = false;
const engine = new Engine(() => preview || song);

// ================================================================ keeping things in step
const blockOf = id => song.blocks.find(b => b.id === id);
// Which section are you making? spot = its place in the song, part = whether that's verse or chorus music.
const aim = i => { spot = i; part = usesOf(song.parts[i]); engine.where = i; };
const aimAt = p => { part = p; spot = homeOf(song, p); engine.where = spot; };
function save() { if (!guest && song && !songEmpty(song)) { if (!shelf.put(song) && !save.told) { save.told = true; toast('This device won’t let songs be saved. They’ll last until you close the app.', 6000); } } }
let saveSoon = 0;
function touch({ redraw = true, remember } = {}) {
  if (remember) { undo.push(remember); if (undo.length > 60) undo.shift(); if (view.name === 'editor' && sides(part)) newHere(JSON.parse(remember)); }
  arrange(song); clearTimeout(saveSoon); saveSoon = setTimeout(save, 250);
  engine.prepare(); if (redraw && live.refresh) live.refresh(); undoLooks(); discover();
}
// Making something for the intro or ending brings whoever plays it in there.
function newHere(was) { const b = blockOf(view.block), made = s => { const x = s.blocks.find(x => x.id === view.block); return x && JSON.stringify([x[part], x.role === 'chords' && s.prog[part]]); }; if (b && made(song) !== made(was)) joinIn(song, spot, b); }
// Every change goes through here, so every change can be undone.
function change(fn, opts = {}) { const before = JSON.stringify(song); fn(song); if (JSON.stringify(song) !== before) touch({ ...opts, remember: before }); }
function goBack() {
  if (taping) return; const s = undo.pop(); if (!s) return;
  song = tidy(JSON.parse(s)); if (!song.parts[spot]) aimAt(part); clearTimeout(saveSoon); saveSoon = setTimeout(save, 250); engine.prepare();
  if (view.block && !blockOf(view.block)) return go('studio');
  render();
}
// Discoveries borrow the nudge's space for a few seconds, one at a time, and only when
// they're about what's on screen. They never cover a button, or an instruction someone still needs.
const ABOUT = { beat: ['downbeat', 'backbeat', 'four', 'synco'], chords: ['major', 'minor', 'prog', 'cadence', 'arp', 'power'], bass: ['pocket', 'octave', 'staccato', 'sustain'], tune: ['motif', 'leap', 'staccato', 'sustain', 'harmony'], voice: ['lyrics', 'rhyme', 'scat', 'overdub', 'harmony', 'motif', 'leap', 'sustain'] };
let finding = null, looking = 0, settled = false; const deeds = new Set();
function discover(...ids) { ids.forEach(i => deeds.add(i)); clearTimeout(looking); looking = setTimeout(lookForFinds, 1100); }
function lookForFinds() {
  if (guest || !song || finding || taping) { if (taping) looking = setTimeout(lookForFinds, 1200); return; }
  if (sheetOpen() || !settled || !root.querySelector('.nudge') || view.name === 'feel') { looking = setTimeout(lookForFinds, 1200); return; }
  const have = found.all(), role = view.name === 'editor' && blockOf(view.block) && blockOf(view.block).role;
  const id = [...deeds, ...newlyTrue(song, have)].find(i => !have.includes(i) && (deeds.has(i) || !role || (ABOUT[role] || []).includes(i)));
  if (!id || !found.add(id)) return;
  finding = DISCOVERIES.find(d => d.id === id); finding.until = setTimeout(endFind, 7000); if (live.refresh) live.refresh();
}
function endFind() { if (!finding) return; clearTimeout(finding.until); finding = null; if (live.refresh) live.refresh(); clearTimeout(looking); looking = setTimeout(lookForFinds, 4000); }

// ================================================================ getting about
function go(name, opts = {}) { if (taping) taping.cancel(); if (lift) lift(); lift = null; closeSheet(); closeMenu(); engine.hushExtra(); swapping = false; if (song && name !== 'editor') song.blocks = song.blocks.filter(b => b.role !== 'extra' || !blockEmpty(b)); if (finding) { clearTimeout(finding.until); finding = null; } settled = false; if (preview && preview.taste) halt(); preview = null; view = { name, ...opts }; engine.ears = { on: name === 'editor' ? opts.block : null, off: new Set() }; engine.only = null; tuneBar = null; if (name === 'editor') engine.settle(part); if (name !== 'home') arm(); render(); window.scrollTo(0, 0); }
let armed = false, swapping = false; // swapping = the song map is for putting in and taking out
function arm() { if (armed) return; try { history.pushState({ mm: 1 }, ''); armed = true; } catch { /* not allowed in some embeds */ } }
window.addEventListener('popstate', () => { armed = false; if (view.name === 'home' && !sheetOpen()) return; if (menuOpen()) closeMenu(); else if (sheetOpen()) closeSheet(); else up(); if (view.name !== 'home') arm(); });
function up() {
  if (view.name === 'editor' || view.name === 'feel') return go('studio');
  if (view.name === 'learn' && view.topic) return desk.open(null);
  if (view.name === 'listen' && view.from === 'studio') { engine.stop(); return go('studio'); }
  engine.stop(); save(); song = null; guest = false; undo = []; go('home');
}
function render() {
  live = {};
  const s = SCREENS[view.name](); const mood = (preview || song || {}).mood;
  document.documentElement.dataset.mood = ['home', 'found', 'learn'].includes(view.name) ? 'blank' : mood || 'blank';
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim();
  root.replaceChildren(s); if (live.refresh) live.refresh(); playLooks(); undoLooks();
}
const undoLooks = () => root.querySelectorAll('.undo').forEach(b => { b.disabled = !undo.length; });
function flood() { document.documentElement.dataset.mood = (preview || song).mood || 'blank'; document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim(); }

// ================================================================ playing
let awake = null;
async function stayAwake(on) { try { if (on && !awake) { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } else if (!on && awake) { awake.release(); awake = null; } } catch { /* nice to have */ } }
function play(mode, from = 0) { engine.play(mode, part, from); stayAwake(true); playLooks(); }
function halt() { engine.stop(); stayAwake(false); playLooks(); if (live.still) live.still(); }
engine.onend = () => { stayAwake(false); playLooks(); if (live.still) live.still(); if (live.ended) live.ended(); };
const modeHere = () => (view.name === 'listen' || view.name === 'studio' ? 'song' : 'loop');
function toggle() { if (taping) return taping.stop(); if (engine.playing) halt(); else play(modeHere()); }
function playLooks() { root.classList.toggle('playing', engine.playing); root.querySelectorAll('.play').forEach(b => { b.innerHTML = engine.playing ? ICON.stop : ICON.play; b.setAttribute('aria-label', engine.playing ? 'Stop' : 'Play'); }); }
const playButton = (cls = '') => el('button', { cls: `play ${cls}`, 'aria-label': 'Play', onclick: toggle, html: ICON.play });
// Adding something while it's quiet? Start the music so you can hear it in place.
const startIfQuiet = () => { if (!engine.playing && !taping) play('loop'); };
// The same, but going straight to the bar you've just touched.
const hearBar = bar => { startIfQuiet(); engine.hop(bar); };
(function frame() {
  const now = engine.look((id, info, ev) => { if (live.hit) live.hit(id, info, ev); });
  if (now && live.frame) live.frame(now);
  requestAnimationFrame(frame);
})();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (taping && !taping.asking) taping.cancel(); if (engine.playing) halt(); clearTimeout(saveSoon); save(); } });
window.addEventListener('pagehide', save);
// Phones disagree about which part of a touch is allowed to start sound, so try them all.
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, () => { if (engine.ctx && engine.ctx.state !== 'running') engine.wake(); }, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheetOpen()) return closeSheet();
  if (e.key === ' ' && !/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && song) { e.preventDefault(); toggle(); }
  if (e.key === 'z' && (e.ctrlKey || e.metaKey) && song && !taping) { e.preventDefault(); goBack(); }
});

// Tiles that dance
function jig(t, info) {
  if (!t || calm()) return; const n = t.querySelector(`[data-h="${info}"]`); if (n) pop(n, info === 'boom' ? 1.16 : info === 'tick' ? 1.07 : 1.24, 240);
  if (info === 'boom') pop(t.querySelector('svg'), 1.035, 200);
}
const dance = scope => (id, info) => jig(scope.querySelector(`[data-block="${id}"]`), info);
const spinHands = (scope, now) => scope.querySelectorAll('.hand').forEach(h => h.setAttribute('transform', `rotate(${(now.i + now.frac) * 22.5} 50 50)`));

// ================================================================ bits shared by screens
const roundBtn = (name, label, onclick, cls = '') => el('button', { cls: `round ${cls}`, 'aria-label': label, title: label, onclick }, icon(name));
const dockBtn = (name, label, onclick, props = {}) => el('button', { cls: 'dockbtn', onclick, ...props }, icon(name), el('span', {}, label));
const undoBtn = () => { const b = roundBtn('undo', 'Undo', goBack); b.classList.add('undo'); return b; };
// The whole song in one thin line, with the section you're making filled in. Tap to go between verse, chorus, intro and ending.
// Extras belong to one section each, and your own voice can be different in every one, so there every section can be opened.
function songStrip(b) {
  const each = b.role === 'extra' || isTake(b), got = (x, s) => (isTake(x) ? !!(ownTake(song, x, s.i, s.use) || {}).clip : x.role === 'extra' && !!x.a[s.i]), segs = song.parts.map((p, i) => ({ kind: p.kind, use: usesOf(p), i })); if (b.role !== 'extra' && !segs.some(s => s.use === 'b')) segs.push({ kind: 'chorus', use: 'b', i: -1 });
  const lead = k => each || k !== 'break', turnTo = s => {
    if (taping) return; if (!lead(s.kind)) return toast(`The ${PARTS[s.kind].name.toLowerCase()} is made from your verse. On the song page you can choose who plays in it.`, 4500);
    if (sides(part)) engine.ears.off = new Set(); // they were only hushed because they rest there
    if (s.i >= 0) aim(s.i); else aimAt(s.use); engine.settle(part); tuneBar = null; render(); // the music doesn't stop, it just moves on
  };
  const nodes = segs.map(s => el('button', { cls: `seg ${lead(s.kind) ? '' : 'minor'} ${got(b, s) ? 'has' : ''}`, 'aria-pressed': String(each ? s.i === spot : lead(s.kind) && s.use === part), 'aria-label': `${PARTS[s.kind].name}${s.i >= 0 ? `, section ${s.i + 1}` : ''}`, onclick: () => turnTo(s) }, el('span', {}, PARTS[s.kind].name), el('i')));
  const at = Math.max(0, segs.findIndex(s => s.i === spot && s.use === part)), bar = nodes[at].lastChild;
  return { node: el('div', { cls: 'where', role: 'group', 'aria-label': 'Where you are in the song' }, nodes), frame: now => { bar.style.transform = `scaleX(${((now.bar * 16 + now.i + now.frac) / LOOP).toFixed(3)})`; }, still: () => { bar.style.transform = 'scaleX(0)'; }, mark: x => { if (each) segs.forEach((s, i) => nodes[i].classList.toggle('has', got(x, s))); } };
}
// Four turns of the beat make one section. The wheel that's spinning is the bar you're hearing.
function turns() {
  const discs = [0, 1, 2, 3].map(() => el('span', { cls: 'disc', 'aria-hidden': 'true' })), names = discs.map(() => el('small')), row = el('div', { cls: 'turns' }, discs.map((d, i) => el('button', { cls: 'turn', 'aria-label': `Hear bar ${i + 1}`, onclick: () => hearBar(i) }, d, names[i])));
  let bar = -1, was = '', hand = null; const show = b => { bar = b; discs.forEach((d, i) => { d.classList.toggle('now', i === b); if (d.parentNode) d.parentNode.classList.toggle('here', i === b); }); hand = b < 0 ? null : discs[b].querySelector('.hand'); };
  return {
    discs, row, placed: false, still: () => show(-1), again: () => show(bar),
    draw() { const art = miniWheel(song, part); if (art !== was) { was = art; discs.forEach(d => { d.innerHTML = art; }); show(bar); } const ch = song.mood && progOf(song, part).replace(/\./g, '') ? chordsOf(song, part) : null; names.forEach((n, i) => { n.textContent = ch ? chordName(song.mood, song.key, ch[i]) : i + 1; }); },
    frame(now) { if (now.bar !== bar) show(now.bar); if (hand) hand.setAttribute('transform', `rotate(${(now.i + now.frac) * 22.5} 50 50)`); },
    hit(id, info, ev) { if (info === 'boom' && discs[ev.bar]) pop(discs[ev.bar], 1.1, 200); },
  };
}
// What you can hear while you work. It never changes the song, and it's all back when you leave the page.
function band(b) {
  const others = () => song.blocks.filter(x => x.id !== b.id && !x.mute && !blockEmpty(x)), off = engine.ears.off, row = el('div', { cls: 'band', role: 'group', 'aria-label': 'What you can hear' });
  const solo = dockBtn('ear', 'Just this', () => { const all = others(), quiet = all.every(x => off.has(x.id)); all.forEach(x => (quiet ? off.delete(x.id) : off.add(x.id))); draw(); startIfQuiet(); });
  const draw = () => {
    const all = others(); row.hidden = !all.length; solo.setAttribute('aria-pressed', String(all.length > 0 && all.every(x => off.has(x.id))));
    row.replaceChildren(el('small', {}, 'Hear'), ...all.map(x => el('button', { cls: `chip ${x.role}`, 'aria-pressed': String(!off.has(x.id)), 'aria-label': `Hear ${INST[x.inst].name}`, title: INST[x.inst].name, onclick: () => { if (off.has(x.id)) off.delete(x.id); else off.add(x.id); draw(); startIfQuiet(); }, html: picture(x.inst) })));
  };
  return { row, solo, draw, any: others().length > 0 };
}
function nudgeBox() { return el('div', { cls: 'nudge', 'aria-live': 'polite' }); }
function setNudge(box, n, extra) {
  settled = !!n.done;
  if (finding) {
    if (box.dataset.find === finding.id) return; box.dataset.find = finding.id;
    box.replaceChildren(el('button', { cls: 'found', onclick: endFind }, icon('star', 'spin-in'), el('span', {}, el('b', {}, finding.word), el('span', {}, finding.about)))); return;
  }
  delete box.dataset.find; box.replaceChildren(el('p', {}, n.say), ...(extra ? [extra] : []));
}

const SCREENS = {};
// ================================================================ home: the record shelf
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

SCREENS.home = () => {
  const songs = shelf.all();
  const start = () => { engine.wake(); song = newSong(); aimAt('a'); undo = []; guest = false; go('studio'); };
  const mark = el('button', { cls: 'newsong', onclick: start },
    el('span', { cls: 'newart', html: `<svg viewBox="0 0 400 400" aria-hidden="true"><rect width="400" height="400" fill="var(--beat)"/><g class="hero-spin">${ringShape([0, 3, 6, 10, 12], 142, 200, 'fill="var(--paper)" stroke="var(--paper)" stroke-width="24"')}${ringShape([4, 12, 15], 96, 200, 'fill="var(--ink)" stroke="var(--ink)" stroke-width="20"')}</g><g fill="var(--ink)">${[...Array(16).keys()].map(i => `<circle cx="${(200 + 178 * Math.sin(i / 8 * Math.PI)).toFixed(1)}" cy="${(200 - 178 * Math.cos(i / 8 * Math.PI)).toFixed(1)}" r="${i % 4 ? 4 : 8}"/>`).join('')}</g></svg>` }),
    el('span', { cls: 'newlabel' }, icon('plus'), songs.length ? 'New song' : 'Make your first song'));
  const cards = songs.map(s => el('div', { cls: 'card', data: { mood: s.mood || 'blank' } },
    el('button', { cls: 'card-open', 'aria-label': `Open ${s.name || 'untitled song'}`, onclick: () => { engine.wake(); song = s; aimAt('a'); undo = []; guest = false; engine.prepare(); go('listen', { from: 'home' }); } }, el('span', { html: cover(s) })),
    el('div', { cls: 'card-foot' }, el('span', { cls: 'card-name' }, s.name || 'Untitled'), roundBtn('more', `More about ${s.name || 'this song'}`, () => songMenu(s), 'small'))));
  return el('main', { cls: 'screen home' }, homeTop('home'), el('div', { cls: 'shelf' }, mark, cards));
};
// The top of the first page, which has two sides: your songs, and the music guide.
function homeTop(side) {
  const n = found.all().filter(id => DISCOVERIES.some(d => d.id === id)).length;
  return [el('header', { cls: 'home-top' }, el('h1', {}, 'Music', el('br'), 'Maker'), el('div', { cls: 'row' },
    n > 0 && el('button', { cls: 'pill quiet', onclick: () => go('found') }, icon('star'), `${n} of ${DISCOVERIES.length} discovered`),
    !installed() && el('button', { cls: 'pill quiet', onclick: installHelp }, icon('phone'), 'Put on home screen'))),
    el('div', { cls: 'sides' }, choice([['home', 'My songs', icon('blocks')], ['learn', 'Music guide', icon(BOOK)]], side, id => go(id), 'What to look at'))];
}
// The guide's examples are little songs of their own, played in the space previews use. Nothing here touches a saved song.
const desk = {
  moodArt: id => moodArt(id), hush: () => halt(),
  hear(example, looks, tint) {
    halt(); preview = example; live = { ...looks, still() { looks.still(); if (tint) paint('blank'); } }; play('song'); if (tint) paint(example.mood);
  },
  // Coming back out of a chapter leaves you looking at it on the shelf.
  open(topic) { const was = view.topic; halt(); go('learn', { topic }); const t = !topic && was && root.querySelector(`[data-topic="${was}"]`); if (t) { t.scrollIntoView({ block: 'center' }); t.focus({ preventScroll: true }); } },
};
const paint = mood => { document.documentElement.dataset.mood = mood; document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim(); };
SCREENS.learn = () => (TOPICS.some(t => t.id === view.topic)
  ? el('main', { cls: 'screen learn topic' }, el('header', { cls: 'top' }, roundBtn('back', 'Back to the guide', up), el('span', { cls: 'title' }, 'Music guide')), learnTopic(view.topic, desk))
  : el('main', { cls: 'screen home' }, homeTop('learn'), learnShelf(desk)));
function songMenu(s) {
  const item = (i, label, go, cls = '') => el('button', { cls: `item ${cls}`, onclick: go }, icon(i), label);
  sheet(s.name || 'Untitled', el('div', { cls: 'items' },
    item('song', 'Change it', () => { song = s; aimAt('a'); undo = []; go('studio'); }),
    item('pencil', 'Rename', () => { song = s; nameSheet(() => { song = null; go('home'); }); }),
    item('copy', 'Make a copy to remix', () => { const c = clone(s); c.id = uid() + uid(); c.name = `${s.name || 'Untitled'} remix`.slice(0, 40); c.named = true; shelf.put(c); go('home'); }),
    item('share', 'Share', () => shareSheet(s)),
    item('bin', 'Throw away', () => confirmSheet(`Throw away “${s.name || 'Untitled'}”?`, 'It can’t be brought back.', 'Throw away', () => { shelf.drop(s.id); go('home'); }), 'danger')));
}
function installHelp() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), fire = /Silk|KF[A-Z]{2,}/.test(ua);
  if (installEvent) { installEvent.prompt(); installEvent = null; return; }
  const steps = ios ? ['Open this page in Safari.', 'Tap the Share button (a square with an arrow).', 'Choose “Add to Home Screen”.']
    : fire ? ['Open the browser menu.', 'Choose “Add to Home Screen” if you see it. If not, bookmark this page.', 'It works the same either way.']
      : ['Open the browser menu (three dots).', 'Choose “Install app” or “Add to Home screen”.'];
  sheet('Put it on your home screen', [el('ol', { cls: 'steps' }, steps.map(s => el('li', {}, s))), el('p', {}, 'After that it opens like any other app, even without internet. Songs are kept on this device, so do this before you make lots of them.')]);
}

SCREENS.found = () => {
  const have = found.all(), left = DISCOVERIES.filter(d => !have.includes(d.id)).length;
  return el('main', { cls: 'screen found-page' }, el('header', { cls: 'top' }, roundBtn('back', 'Back', () => go('home')), el('h1', {}, 'Discoveries')),
    el('p', { cls: 'lede' }, 'You find these by making music, not by reading about it.'),
    have.length > 0 && el('div', { cls: 'finds' }, DISCOVERIES.map((d, i) => have.includes(d.id) && el('div', { cls: `find ${ORDER[i % ORDER.length]}` }, el('span', { cls: 'find-shape', html: SHAPE[ORDER[i % ORDER.length]] }), el('b', {}, d.word), el('p', {}, d.about)))),
    left > 0 && el('h2', {}, `${left} still hiding`), el('div', { cls: 'hiding', 'aria-hidden': 'true' }, DISCOVERIES.map((d, i) => !have.includes(d.id) && el('span', { html: SHAPE[ORDER[i % ORDER.length]] }))));
};

// ================================================================ the studio: the whole song at once
SCREENS.studio = () => {
  const nudge = nudgeBox(), body = el('div', { cls: 'studio-body' }), save = el('button', { cls: 'pill strong', onclick: () => nameSheet() }, 'Save');
  const feel = dockBtn('heart', 'Feeling', () => go('feel')), more = dockBtn('plus', 'Add', addSheet), hear = dockBtn('star', 'Listen', () => { halt(); go('listen', { from: 'studio' }); }), play = playButton();
  const mode = el('div', { cls: 'mapmode' }, choice([['make', 'Make it', icon('pencil')], ['swap', 'In and out', icon('swap')]], 'make', v => { swapping = v === 'swap'; live.refresh(); }, 'What tapping a square does'));
  const page = el('main', { cls: 'screen studio' },
    el('header', { cls: 'top' }, roundBtn('back', 'My songs', up),
      el('button', { cls: 'title', onclick: () => nameSheet() }, el('span', {}, song.name || 'New song'), icon('pencil')), undoBtn(), save),
    nudge, mode, body, el('footer', { cls: 'dock' }, feel, dockBtn('speed', 'Speed', speedSheet), play, more, hear));
  live.refresh = () => {
    const none = songEmpty(song); [save, hear, play].forEach(b => { b.disabled = none; }); feel.disabled = !song.blocks.length; more.disabled = !song.blocks.length || song.blocks.length >= MAX_BLOCKS;
    mode.hidden = none; engine.ears.off = new Set(song.parts[spot] ? song.parts[spot].off : []); drawMap(body, nudge);
  };
  return page;
};
// Start a row. The very first beat needs no choosing: straight to the wheel.
// i = the section whose square was tapped. Tap a chorus square and it's made for the chorus, and the same goes for the intro and ending.
function follow(role, i = -1) {
  if (role === 'extra') return openExtras(Math.max(0, i));
  if (i >= 0 && usesOf(song.parts[i]) !== 'a' && role !== 'chords' && song.blocks.length) aim(i); else aimAt('a');
  if (role === 'chords' && !song.mood) return go('feel');
  if (role !== 'beat' || song.blocks.length) return soundSheet(role, null, i);
  const b = newBlock('beat'); change(s => { s.blocks.push(b); }, { redraw: false }); go('editor', { block: b.id });
}

/* The song map: instruments down the side, sections across. Every square is a picture of what plays there.
   Tap one to go in and make it. Tap an empty one to fill it. Tap a section's name to choose who's in it.
   Or turn on "In and out", and every tap is a light switch. Rain and extras are always like that. */
function drawMap(body, nudge) {
  const tip = swapping ? { say: 'Tap a square to put it in, or to take it out.', done: true } : mapNudge(song), old = body.querySelector('.map'), keep = [body.scrollTop, old ? old.scrollLeft : 0], lead = k => k !== 'break', sung = k => k === 'verse' || k === 'chorus';
  const first = k => song.parts.findIndex(p => p.kind === k), v = Math.max(0, first('verse')), c = first('chorus');
  setNudge(nudge, tip, tip.name ? el('button', { cls: 'pill strong', onclick: () => nameSheet() }, 'Name it') : tip.grow ? el('button', { cls: 'pill strong', onclick: () => change(stretch) }, 'Stretch it') : null);
  const rows = ORDER.flatMap(r => { const have = song.blocks.filter(b => b.role === r); return have.length ? have.map(b => [r, b]) : song.blocks.length < MAX_BLOCKS ? [[r, null]] : []; });
  const each = (b, k) => lead(k) || isTake(b), open = (b, i) => { aim(i); go('editor', { block: b.id }); }, flip = (b, i, on) => { change(s => putIn(s, i, b, on)); pop(body.querySelector(`[data-row="${b.id}"][data-part="${i}"]`), 1.12, 220); }, held = (node, b, i) => hold(node, () => { aim(i); tweakSheet(b); }), t = Math.round(songSeconds(song));
  const kids = [el('small', { cls: 'length' }, songEmpty(song) ? '' : t < 60 ? `${t} sec` : `${Math.floor(t / 60)} min ${t % 60 ? `${t % 60} sec` : ''}`),
    ...song.parts.map((p, i) => el('button', { cls: `sec ${p.kind}`, data: { part: i }, 'aria-label': `${PARTS[p.kind].name}, section ${i + 1}. Who plays?`, disabled: !song.blocks.length, onclick: () => sectionSheet(i) }, el('b', {}, PARTS[p.kind].name)))];
  for (const [r, b] of rows) {
    if (!b) { // nothing here yet
      const next = tip.role === r;
      kids.push(el('button', { cls: `who ${r} blank`, 'aria-label': `Add ${ROLES[r].name.toLowerCase()}`, onclick: () => follow(r) }, el('span', { html: SHAPE[r] }), el('small', {}, ROLES[r].name)),
        ...song.parts.map((p, i) => el('button', { cls: `cell ${r} blank ${next && i === (r === 'air' || r === 'extra' ? 0 : v) ? 'start wanted' : ''}`, data: { part: i }, tabIndex: -1, 'aria-label': `Add ${ROLES[r].name.toLowerCase()}`, onclick: () => follow(r, i) }, next && i === (tip.role === 'air' || r === 'extra' ? 0 : v) && icon('plus')))); continue;
    }
    const name = INST[b.inst].name, empty = blockEmpty(b);
    kids.push(held(el('button', { cls: `who ${r} ${b.mute ? 'muted' : ''}`, 'aria-label': `${name}. Change it`, onclick: () => { if (r === 'extra') aim(Math.max(0, song.parts.findIndex((p, i) => b.a[i]))); else aimAt('a'); go('editor', { block: b.id }); } }, el('span', { html: picture(b.inst) }), el('small', {}, name)), b, v),
      ...song.parts.map((p, i) => {
        const rests = !plays(song, i, b), where = PARTS[p.kind].name, use = usesOf(p), at = { part: i, row: b.id };
        if (r === 'extra' && !b.a[i]) return el('button', { cls: 'cell extra rests', data: at, 'aria-label': `No extras in the ${where.toLowerCase()} yet. Add some`, onclick: () => open(b, i) }, icon('plus'));
        if (empty) return el('button', { cls: `cell ${r} blank ${i === v ? 'start wanted' : ''}`, data: { part: i }, tabIndex: -1, 'aria-label': `Fill in ${name}`, onclick: () => open(b, each(b, p.kind) ? i : v) }, i === v && icon('plus'));
        if (restsIn(song, b, use, i)) return el('button', { cls: `cell ${r} blank unmade`, data: at, 'aria-label': `${name} has nothing to play in the ${where.toLowerCase()} yet. Make something`, onclick: () => open(b, each(b, p.kind) ? i : v) }, icon('pencil'));
        if (rests && isTake(b) && !swapping && !sung(p.kind) && !b.takes[i]) return held(el('button', { cls: `cell ${r} rests`, data: at, 'aria-label': `Nobody’s singing in the ${where.toLowerCase()}. Sing something for it`, onclick: () => open(b, i) }, icon('plus')), b, i);
        if (rests) return held(el('button', { cls: `cell ${r} rests`, data: at, 'aria-label': `${name} is out of the ${where.toLowerCase()}. Put it in`, onclick: () => flip(b, i, true) }, icon('plus')), b, i);
        return held(el('button', { cls: `cell ${r} ${b.mute ? 'muted' : ''} ${tip.chorus && i === c ? 'wanted' : ''}`, data: { ...at, block: b.id }, 'aria-label': swapping || r === 'air' ? `${name} is in the ${where.toLowerCase()}. Take it out` : r === 'extra' || each(b, p.kind) ? `${name} in the ${where.toLowerCase()}. Change it` : `${name} plays in the ${where.toLowerCase()}`, html: tileArt(song, b, use, i) + (swapping ? `<span class="tick">${ICON.check}</span>` : ''), onclick: () => (swapping || r === 'air' ? flip(b, i, false) : r === 'extra' || each(b, p.kind) ? open(b, i) : sectionSheet(i)) }), b, i);
      }));
  }
  const map = el('div', { cls: `map ${swapping ? 'swap' : ''}`, style: `--n:${song.parts.length};--rows:${rows.length}` }, kids), sweep = el('i', { cls: 'sweep' }); map.append(sweep);
  body.replaceChildren(map); body.scrollTop = keep[0]; map.scrollLeft = keep[1];
  let cur = -1, box = [0, 0], hands = [];
  live.frame = now => {
    const whole = now.idx >= 0, i = whole ? now.idx : Math.max(0, spot), at = whole ? Math.min(1, (now.n - i * LOOP + now.frac) / LOOP) : ((now.n % LOOP) + now.frac) / LOOP;
    if (cur !== i) {
      cur = i; map.querySelectorAll('[data-part]').forEach(x => x.classList.toggle('now', +x.dataset.part === i)); hands = map.querySelectorAll('.cell.now .hand');
      const h = map.querySelector(`.sec[data-part="${i}"]`); if (!h) return; box = [h.offsetLeft, h.offsetWidth]; if (map.scrollWidth > map.clientWidth + 2) map.scrollTo({ left: Math.max(0, box[0] - map.clientWidth / 2), behavior: calm() ? 'auto' : 'smooth' });
    }
    sweep.style.transform = `translateX(${(box[0] + box[1] * at).toFixed(1)}px)`; hands.forEach(h => h.setAttribute('transform', `rotate(${(now.i + now.frac) * 22.5} 50 50)`));
  };
  live.hit = (id, info) => jig(map.querySelector(`.now[data-block="${id}"]`), info);
  live.still = () => { cur = -1; map.querySelectorAll('.now').forEach(n => n.classList.remove('now')); };
}
const ABOUT_PART = { intro: 'It copies your verse until you tap a square below its name and change it. Fewer players here leaves room to grow.', verse: 'The verse tells the story.', chorus: 'The big bit. Everyone usually joins in.', break: 'A breather, made from your verse.', ending: 'It copies your verse until you tap a square below its name and change it. Then it lands gently on Home.' };
function sectionSheet(i) {
  const p = () => song.parts[i], grid = el('div', { cls: 'sounds' }), acts = el('div', { cls: 'items' }), kind = p().kind, has = r => song.blocks.some(b => b.role === r);
  const draw = () => {
    grid.replaceChildren(...song.blocks.filter(b => !blockEmpty(b)).map(b => { const on = plays(song, i, b); return el('button', { cls: `sound player ${b.role}`, 'aria-pressed': String(on), onclick: () => { if (b.role === 'extra' && !b.a[i]) return openExtras(i); change(s => putIn(s, i, b, !on)); draw(); } }, el('span', { html: picture(b.inst) }), el('b', {}, INST[b.inst].name)); }));
    acts.replaceChildren(el('button', { cls: 'item', onclick: () => { closeSheet(); play('song', i); } }, icon('play'), 'Hear it from here'),
      ...(has('beat') && i ? [el('button', { cls: 'item', onclick: () => { change(() => { p().fill = !p().fill; }); draw(); } }, icon('roll'), p().fill ? 'Take away the drum roll' : 'Drum roll into it')] : []),
      ...(has('extra') || song.blocks.length < MAX_BLOCKS ? [el('button', { cls: 'item', onclick: () => openExtras(i) }, icon('star'), has('extra') && song.blocks.some(b => b.role === 'extra' && b.a[i]) ? 'Change its extras' : 'Put an extra in: a cheer, a crash, a cow')] : []),
      ...(chosen(song, i) ? [el('button', { cls: 'item', onclick: () => { change(s => letGo(s, i)); draw(); } }, icon('idea'), 'Choose the players for me')] : []));
  };
  draw(); sheet(PARTS[kind].name, [el('p', {}, ABOUT_PART[kind]), el('div', { cls: 'field' }, el('b', {}, 'Who’s playing?'), grid), acts]);
}
function addSheet() {
  sheet('What shall we add?', el('div', { cls: 'families' }, ORDER.map(r => el('button', { cls: `family ${r}`, onclick: () => follow(r) }, el('span', { html: SHAPE[r] }), el('span', {}, el('b', {}, ROLES[r].name), el('small', {}, ROLES[r].line))))));
}

// Pick an instrument, either for a new block or to swap the voice of one you have.
// into = the section whose square was tapped, if one was.
function soundSheet(role, block, into = -1) {
  let chosen = block ? block.inst : null; const placing = role === 'air' && !block, spots = new Set(into >= 0 ? [into] : []);
  const grids = (role !== 'voice' ? [['', ROLES[role].insts]] : block ? [['', ROLES.voice.insts.filter(i => i !== 'me')]] : [['Your own voice', ['me', 'word']], ['Or borrow a singer', ['high', 'low', 'crowd', 'bot']]]).map(([t, ids]) => [t, ids, el('div', { cls: `sounds ${ids[0] === 'me' ? 'pair' : ids[0] === 'high' && !block ? 'quad' : ''}` })]);
  const audition = inst => {
    engine.wake(); const b = block || { ...newBlock(role, inst), id: `try${inst}` }; const s = preview || song;
    if (role === 'air') engine.tapAir(b);
    else if (role === 'beat') [['boom', 0], ['tick', 180], ['crack', 360], ['tick', 540]].forEach(([l, t]) => setTimeout(() => engine.tapDrum(b, l), t));
    else if (role === 'chords') engine.tapChord(b, 0, 1.3);
    else if (role === 'bass') [0, 2, 4].forEach((r, k) => setTimeout(() => engine.tapNote(b, bassNote(s.mood, s.key, 0, r), 0.3), k * 230));
    else if (isTune(b)) [0, 2, 3, 5].forEach((r, k) => setTimeout(() => engine.tapNote(b, tuneNote(s.mood, s.key, 5, r), 0.28), k * 170));
  };
  const quiet = id => id === 'me' || (id === 'word' && !(block && block.clip));
  const draw = () => grids.forEach(([, ids, grid]) => grid.replaceChildren(...ids.map(id => el('button', { cls: `sound ${role}`, 'aria-pressed': String(id === chosen), onclick: () => {
    chosen = id;
    if (block) { const was = block.inst; change(() => { block.inst = id; }); if (was !== id) discover('timbre'); }
    if (!(block && engine.playing) && !quiet(id)) audition(id); else if (role === 'chords') engine.hear(block);
    draw(); ready();
  } }, el('span', { html: picture(id) }), el('b', {}, INST[id].name), role === 'voice' && !block && INST[id].line && el('small', {}, INST[id].line)))));
  const ready = () => { if (block) return; addBtn.disabled = !chosen || (placing && !spots.size); addBtn.textContent = placing && chosen && !spots.size ? 'Now choose where' : `Add ${ROLES[role].name.toLowerCase()}`; };
  const addBtn = el('button', { cls: 'pill strong big', disabled: !chosen, onclick: () => {
    if (block) return closeSheet();
    if (role !== 'beat' && role !== 'air' && chosen !== 'me' && !song.mood) { song.mood = 'sunny'; song.key = MOODS.sunny.key; }
    const b = newBlock(role, chosen); change(s => { s.blocks.push(b); if (placing) spots.forEach(i => putIn(s, i, b, true)); else { arrange(s); if (into >= 0 && chosen !== 'me' && !plays(s, into, b)) putIn(s, into, b, true); } }, { redraw: false });
    if (chosen === 'me' && into >= 0) aim(into); // you sing for the very square you tapped
    if (role === 'air') { engine.hushExtra(); go('studio'); } else go('editor', { block: b.id }); // everything but air starts silent, and waits for you
  } }, block ? 'Done' : `Add ${ROLES[role].name.toLowerCase()}`);
  draw(); ready(); sheet(block ? 'Change the sound' : role === 'voice' ? 'Who’s singing?' : `Pick a ${ROLES[role].name.toLowerCase()} sound`.replace('a air', 'an air'), [grids.map(([t, , g]) => (t ? el('div', { cls: 'field' }, el('b', {}, t), g) : g)), placing && el('div', { cls: 'field' }, el('b', {}, 'Where should it play?'), whereChips(i => spots.has(i), (which, on) => { which.forEach(i => (on ? spots.add(i) : spots.delete(i))); ready(); })), role === 'voice' && !block && el('div', { cls: 'field' }, el('b', {}, 'Or drop in a real one'), el('button', { cls: 'pill quiet', onclick: () => { closeSheet(); openExtras(into >= 0 ? into : Math.max(0, song.parts.findIndex(p => p.kind === 'verse')), 'sing'); } }, icon('star'), 'Lines sung by real singers')), el('div', { cls: 'row end' }, addBtn)], { onclose: () => { if (role === 'air') engine.hushExtra(); if (!block && engine.rig) ROLES[role].insts.forEach(i => setTimeout(() => engine.rig.drop(`try${i}`), 2500)); } });
}

// A little map of the song to switch on and off. is(i) = is it on? set([i], on) = make it so.
function whereChips(is, set) {
  const row = el('div', { cls: 'spots', role: 'group', 'aria-label': 'Where it plays' });
  const draw = () => {
    const all = song.parts.every((p, i) => is(i));
    row.replaceChildren(...song.parts.map((p, i) => el('button', { cls: `spot ${p.kind}`, 'aria-pressed': String(is(i)), onclick: () => { set([i], !is(i)); draw(); } }, el('span', {}, PARTS[p.kind].name))), el('button', { cls: 'linkish', onclick: () => { set(song.parts.map((p, i) => i).filter(i => is(i) === all), !all); draw(); } }, all ? 'None of it' : 'All of it'));
  };
  draw(); return row;
}
const whereFor = b => whereChips(i => plays(song, i, b), (which, on) => change(s => which.forEach(i => putIn(s, i, b, on))));

function speedSheet() {
  const slow = bpm => `${tempoWord(bpm).kid} · ${bpm}`;
  let before = JSON.stringify(song);
  const commit = done => { if (!done) return; const now = JSON.stringify(song); if (now !== before) { undo.push(before); before = now; touch({ redraw: false }); } };
  sheet('Speed', [
    slider('Speed', song.bpm, 60, 170, (v, done) => { song.bpm = v; commit(done); if (done) discover('tempo'); }, slow, ['Slow', 'Fast']),
    slider('Swing', song.swing, 0, 60, (v, done) => { song.swing = v; commit(done); }, v => (v < 6 ? 'Straight' : v < 32 ? 'A little lilt' : 'Skipping'), ['Marching', 'Skipping']),
  ]);
}

// ================================================================ choosing a feeling: colour arrives
SCREENS.feel = () => {
  const had = song.blocks.find(b => b.role === 'chords'), fresh = !song.mood; let pick = song.mood || null;
  const grid = el('div', { cls: 'moods' }), useBtn = el('button', { cls: 'pill strong big', disabled: !pick }, 'Pick one to hear it');
  const keyBox = el('div', { cls: 'keybox' }), say = el('p');
  // Until the song has a couple of chords of its own to hear the feeling in, borrow some. next = then you'll go and make yours.
  const own = song.blocks.filter(b => b.role === 'chords' && !b.mute).flatMap(b => [0, 1, 2, 3].map(i => chordIn(song, b, part, i))).filter(Boolean), taste = new Set(own.map(c => c.chord)).size < 2, next = fresh || !!had && blockEmpty(had);
  const show = (id, key = id === song.mood ? song.key : MOODS[id].key) => {
    const p = clone(song); p.mood = id; p.key = key; p.taste = taste;
    if (taste) { p.blocks = [...p.blocks.filter(b => b.role !== 'chords'), { ...newBlock('chords', 'strings'), id: 'demo', a: 'llll' }]; p.prog = { a: MOODS[id].demo.join(''), b: null }; }
    preview = p; pick = id; flood(); play('loop'); // from the top every time, so each one starts at Home and nothing is left over from the last
    draw();
  };
  const draw = () => {
    grid.replaceChildren(...MOOD_ORDER.map(id => el('button', { cls: 'mood', data: { mood: id }, 'aria-pressed': String(id === pick), onclick: () => show(id) },
      el('span', { cls: 'mood-art', html: moodArt(id) }), el('b', {}, MOODS[id].name), el('small', {}, MOODS[id].word))));
    say.textContent = preview && taste ? `That’s only a taste. ${next ? 'You’ll make your own next.' : 'Your own notes will follow the feeling.'}` : next ? 'How should your song feel? Tap one for a taste.' : 'Change the feeling. Your notes will follow.';
    useBtn.disabled = !pick; useBtn.textContent = pick ? (fresh ? `Make it ${MOODS[pick].name.toLowerCase()}` : 'Use this') : 'Pick one to hear it';
    const p = preview || song;
    keyBox.replaceChildren(...(!fresh && pick ? [el('span', {}, 'Home note'), roundBtn('left', 'Lower', () => shift(-1)), el('b', {}, keyName(pick, p.key)), roundBtn('right', 'Higher', () => shift(1))] : []));
  };
  const shift = d => show(pick, ((preview ? preview.key : song.key) + d + 12) % 12);
  useBtn.addEventListener('click', () => {
    const key = preview ? preview.key : song.key; let b = had;
    change(s => {
      s.mood = pick; s.key = key;
      if (!had && fresh) { b = newBlock('chords', 'piano'); s.blocks.push(b); }
    }, { redraw: false });
    if (!b || !next) return go('studio');
    halt(); go('editor', { block: b.id }); // the taste is over: the piano starts from nothing
  });
  live.refresh = draw;
  return el('main', { cls: 'screen feel' }, el('header', { cls: 'top' }, roundBtn('back', 'Back', () => go('studio')), el('span', { cls: 'grow' }), playButton('mini')),
    el('div', { cls: 'nudge' }, say), grid, el('div', { cls: 'row end foot' }, keyBox, useBtn));
};
// Drawn in a square that sits bottom right; the ground runs on past its edges to fill any shape of tile.
const hills = (y, h, c) => `<path d="M-500 200V${y}${`q25 ${-h} 50 0t50 0`.repeat(11)}V200Z" fill="var(--${c})"/>`;
const MOOD_ART = {
  sunny: '<circle cx="64" cy="72" r="24" fill="var(--beat)"/><path d="M-500 80H200V200H-500Z" fill="var(--bass)"/>',
  dreamy: '<circle cx="54" cy="66" r="18" fill="var(--paper)"/><circle cx="78" cy="56" r="12" fill="var(--beat)"/><ellipse cx="50" cy="112" rx="150" ry="32" fill="var(--bass)"/>',
  brave: '<circle cx="84" cy="44" r="8" fill="var(--beat)"/><path d="M-500 200V96L-40 96 0 82 20 90 52 48 70 76 82 64 112 94 200 100V200Z" fill="var(--bass)"/><path d="M52 48 61.500 63 52 68 41.500 62Z" fill="var(--paper)"/>',
  groovy: `<circle cx="80" cy="46" r="11" fill="var(--tune)"/>${hills(76, 22, 'beat')}${hills(90, 22, 'bass')}`,
  moonlit: `<path d="M76 38a22 22 0 1 0 15 32A18 18 0 0 1 76 38Z" fill="var(--tune)"/>${hills(88, 14, 'bass')}<circle cx="34" cy="60" r="1.800" fill="var(--paper)"/><circle cx="46" cy="74" r="1.400" fill="var(--paper)"/><circle cx="20" cy="74" r="1.400" fill="var(--paper)"/>`,
  spooky: '<path d="M48 104V60a21 21 0 0 1 42 0V104l-7-7-7 7-7-7-7 7-7-7Z" fill="var(--paper)"/><circle cx="62" cy="61" r="4.300" fill="var(--ink)"/><circle cx="77" cy="61" r="4.300" fill="var(--ink)"/><circle cx="26" cy="86" r="8" fill="var(--chords)"/>',
};
const moodArt = id => `<svg viewBox="0 0 100 100" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${MOOD_ART[id]}</svg>`;

// ================================================================ the editors
SCREENS.editor = () => {
  const b = blockOf(view.block); if (!b) { view = { name: 'studio' }; return SCREENS.studio(); }
  if (b.role === 'extra' || ((isTake(b) || sides(part)) && song.parts[spot])) engine.ears.off = new Set(song.parts[spot].off.filter(id => id !== b.id)); // hear who's really there
  const nudge = nudgeBox(), stage = el('div', { cls: 'stage' }), tools = el('div', { cls: 'tools' }), strip = songStrip(b), wheel = turns(), hear = band(b), switches = el('div', { cls: 'switches' }, hear.row);
  const mine = isTake(b), face = () => (mine ? wordsSheet() : soundSheet(b.role, blockOf(view.block)));
  const page = el('main', { cls: `screen editor ed-${b.role} ${mine ? 'ed-take' : isTune(b) ? 'ed-notes' : ''}` },
    el('header', { cls: 'top' }, roundBtn('back', 'Back to the song', () => go('studio')),
      el(b.role === 'extra' ? 'div' : 'button', { cls: 'title inst', onclick: b.role === 'extra' ? null : face }, el('span', { cls: `voice-pic ${b.role}`, html: picture(b.inst) }), el('span', {}, INST[b.inst].name)),
      undoBtn(), el('button', { cls: 'pill strong', onclick: () => go('studio') }, 'Done')),
    nudge, b.role !== 'air' && strip.node, switches, stage, tools,
    el('footer', { cls: 'dock' }, b.role === 'extra' ? dockBtn('copy', 'Copy', copyExtras) : mine ? dockBtn('words', 'Words', face) : dockBtn('sound', 'Sound', face),
      b.role !== 'air' ? dockBtn('idea', 'Idea', () => idea(blockOf(view.block))) : el('span'),
      playButton(), hear.any ? hear.solo : dockBtn('speed', 'Speed', speedSheet), dockBtn('tweak', 'More', () => tweakSheet(blockOf(view.block)))));
  const make = { beat: beatEditor, chords: chordEditor, bass: bassEditor, tune: tuneEditor, voice: mine ? takeEditor : tuneEditor, air: airEditor, extra: extraEditor }[b.role];
  const redraw = make(stage, tools, nudge, switches, wheel); if (!wheel.placed) stage.prepend(wheel.row);
  const pic = page.querySelector('.voice-pic'), nm = page.querySelector('.inst > span:last-child'), own = { ...live };
  live.refresh = () => { const x = blockOf(view.block); if (!x) return; pic.innerHTML = picture(x.inst); nm.textContent = INST[x.inst].name; wheel.draw(); redraw(x); wheel.again(); hear.draw(); strip.mark(x); };
  live.frame = now => { if (!now.count) { strip.frame(now); wheel.frame(now); } if (own.frame) own.frame(now); };
  live.hit = (id, info, ev) => { wheel.hit(id, info, ev); if (own.hit) own.hit(id, info, ev); };
  live.still = () => { strip.still(); wheel.still(); if (own.still) own.still(); };
  return page;
};
function idea(b) {
  if (taping) return;
  if (isTake(b)) return change(() => writeWords(b, wordsIdea(song, takeAt(song, b, spot, part).words)));
  const ring = p => (b.touch === 'smooth' ? ringOn(p, 16) : p); // smooth notes run into each other, bouncy ones don't
  change(s => {
    if (b.role === 'beat') b[part] = beatIdea();
    if (b.role === 'chords') { if (s.blocks.filter(x => x.role === 'chords').length < 2 || progOf(s, part).includes('.')) s.prog[part] = chordIdea(s); b[part] = rhythmIdea(INST[b.inst].power); }
    if (b.role === 'extra') { const x = extraIdea(extrasIn(b, spot), SETS[drawer].of); if (x) { b.a[spot] = { ...extrasIn(b, spot), [x[0]]: x[1] }; delete s.parts[spot].set[b.id]; hearBar(x[0] >> 2); } }
    if (b.role === 'bass') { b[part] = ring(bassIdea(s, part)); }
    if (isTune(b)) { // one bar at a time, so nothing you've already made is lost
      const now = pat(b, part), start = hits(now[0]).map(i => [i, parseInt(now[0][i], 36)]), p = tuneIdea(s, b, part, tuneBar && tuneBar < ALL ? start : null);
      b[part] = tuneBar === ALL ? p.map(ring) : setBar(now, tuneBar, ring(p[tuneBar]));
    }
  });
  startIfQuiet();
}
function tweakSheet(b) {
  let before = JSON.stringify(song);
  const later = done => { if (!done) return; undo.push(before); before = JSON.stringify(song); touch({ redraw: false }); };
  const items = [slider('Loudness', b.vol, 0, 100, (v, done) => { b.vol = v; if (engine.rig && engine.rig.chains.has(b.id)) engine.rig.chain(b, song); later(done); }, v => (v < 1 ? 'Silent' : v < 40 ? 'Quiet' : v < 75 ? 'Middle' : 'Loud'), ['Quiet', 'Loud'])];
  const sung = isTake(b) && takeAt(song, b, spot, part), mine = sung && ownTake(song, b, spot, part);
  if (sung && sung.clip) items.push(slider('Timing', sung.slide, -300, 300, (v, done) => { sung.slide = Math.abs(v) < 12 ? 0 : v; if (done) prefs.set('slide', sung.slide); later(done); }, v => (Math.abs(v) < 12 ? 'As you sang it' : `${Math.abs(v)} ms ${v < 0 ? 'earlier' : 'later'}`), ['Earlier', 'Later']));
  if (!isPlaced(b) && !blockEmpty(b)) items.push(el('div', { cls: 'field' }, el('b', {}, 'Where it plays'), whereFor(b)));
  if ('shape' in b) items.push(el('div', { cls: 'field' }, el('b', {}, 'The notes in each chord'), choice(Object.entries(SHAPES).map(([id, x]) => [id, x.name]), b.shape, v => { change(() => { b.shape = v; }); if (engine.playing) engine.hear(b); else engine.tapChord(b, 0, 1.2); }, 'The notes in each chord'), el('small', {}, 'Spread out makes it easier to hear one chord from another.')));
  if ('touch' in b) items.push(el('div', { cls: 'field' }, el('b', {}, 'Touch'), choice([['smooth', 'Smooth'], ['bouncy', 'Bouncy']], b.touch, v => change(() => { b.touch = v; }), 'Touch')));
  if ('scale' in b) items.push(el('div', { cls: 'field' }, el('b', {}, 'Notes to choose from'), choice([['5', '5, always friendly'], ['7', '7, more colours']], String(b.scale), v => change(() => {
    const to = +v; for (const k of Object.keys(MUSIC)) if (b[k]) b[k] = b[k].map(s => [...s].map(c => (!isNote(c) ? c : convertRow(song.mood, b.scale, to, parseInt(c, 36)).toString(36))).join('')); b.scale = to;
  }), 'Notes')));
  if (b.role === 'bass' || isTune(b)) items.push(el('div', { cls: 'field' }, el('b', {}, 'Steps in a bar'), choice([['8', '8'], ['16', '16, for fast fingers']], fine ? '16' : '8', v => { fine = v === '16'; render(); }, 'Steps')));
  items.push(el('div', { cls: 'items' }, el('button', { cls: 'item', onclick: speedSheet }, icon('speed'), 'Speed and swing'),
    mine && mine === b.takes[spot] && ['verse', 'chorus'].includes(song.parts[spot].kind) && el('button', { cls: 'item', onclick: () => { change(() => { delete b.takes[spot]; }); closeSheet(); } }, icon('copy'), `Go back to ${saysOf(song, homeOf(song, part), part)}’s singing`),
    !isPlaced(b) && part !== 'a' && (sung ? mine && mine === b.b : hasOwn(song, b, part)) && el('button', { cls: 'item', onclick: () => { change(s => { const stays = s.parts[spot] && plays(s, spot, b); giveUp(s, b, part); arrange(s); if (stays && !plays(s, spot, b)) putIn(s, spot, b, true); }); closeSheet(); } }, icon('copy'), 'Go back to the verse version'),
    ...(isPlaced(b) || sung ? [] : elsewhere(b).filter(q => q !== 'a').map(q => el('button', { cls: 'item', onclick: () => { change(s => { if (b.role === 'chords') s.prog[part] = progOf(s, q); b[part] = clone(pat(b, q)); }); closeSheet(); startIfQuiet(); } }, icon('copy'), `Copy the ${MUSIC[q]} into the ${MUSIC[part]}`))),
    song.blocks.length > 1 && el('button', { cls: 'item', onclick: () => { change(() => { b.mute = !b.mute; }); closeSheet(); } }, icon(b.mute ? 'sound' : 'mute'), b.mute ? 'Bring it back' : 'Leave it out for now'),
    isTune(b) && tuneBar !== null && tuneBar < ALL && el('button', { cls: 'item', onclick: () => { change(() => { b[part] = setBar(pat(b, part), tuneBar, EMPTY); }); closeSheet(); } }, icon('close'), `Rub out bar ${tuneBar + 1}`),
    b.role === 'extra' && b.a[spot] && el('button', { cls: 'item', onclick: () => { change(() => { delete b.a[spot]; }); closeSheet(); } }, icon('close'), `Take them all out of the ${PARTS[song.parts[spot].kind].name.toLowerCase()}`),
    mine && (mine.clip || wordsIn(mine) > 0) && el('button', { cls: 'item', onclick: () => { change(s => { if (mine === b.takes[spot]) { delete b.takes[spot]; s.parts[spot].set[b.id] = false; } else b[sungTo(part)] = blankPattern('voice', 'me'); }); closeSheet(); } }, icon('close'), `Rub out the singing in ${saysOf(song, spot, part)}`),
    !isPlaced(b) && !sung && el('button', { cls: 'item', onclick: () => { change(s => { if (b.role === 'chords' && s.blocks.filter(x => x.role === 'chords').length < 2) s.prog[part] = '....'; b[part] = blankPattern(b.role, b.inst); }); closeSheet(); } }, icon('close'), 'Rub it all out'),
    el('button', { cls: 'item danger', onclick: () => { change(s => remove(s, b.id), { redraw: false }); if (engine.rig) engine.rig.drop(b.id); if (!song.blocks.length) halt(); go('studio'); } }, icon('bin'), 'Delete it from the song')));
  if (b.role === 'extra') items.push(el('p', { cls: 'credit' }, 'The real singing is from VocalSet by Julia Wilkins, Prem Seetharaman, Alison Wahl and Bryan Pardo, cut up and retuned here. ', el('a', { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noopener' }, 'Free to use'), ' as long as they’re named.'));
  sheet(INST[b.inst].name, items);
}

// ---------------------------------------------------------------- beat: the wheel
let lane = 'boom', recording = false;
const LANE_COL = { boom: 'beat', crack: 'bass', tick: 'fg', tss: 'tune', pop: 'air' };
function beatEditor(stage, tools, nudge) {
  if (blockEmpty(blockOf(view.block))) lane = 'boom'; recording = false;
  const wheel = el('div', { cls: 'wheel', role: 'group', 'aria-label': 'Beat wheel, sixteen steps', tabIndex: 0 }), pads = el('div', { cls: 'pads' });
  const recBtn = el('button', { cls: 'pill quiet rec', 'aria-label': 'Record', 'aria-pressed': 'false', onclick: () => { recording = !recording; recBtn.setAttribute('aria-pressed', String(recording)); if (recording) startIfQuiet(); } }, icon('rec'), el('span', {}, 'Record'));
  recBtn.classList.add('corner'); recBtn.title = 'Tap the drums in time and they’ll be written down'; stage.append(el('div', { cls: 'face' }, wheel, recBtn)); tools.append(pads);
  const RAD = 166, INNER = [122, 98, 74, 50], xy = (s, r) => [200 + r * Math.sin(s / 8 * Math.PI), 200 - r * Math.cos(s / 8 * Math.PI)].map(v => v.toFixed(1));
  const rings = () => { const rest = LANES.map(l => l.id).filter(l => l !== lane); return Object.fromEntries([[lane, RAD], ...rest.map((l, i) => [l, INNER[i]])]); };
  let hand = null, count = null, nodes = [], ringG = {};
  const draw = b => {
    const p = pat(b, part), r = rings(), tip = hint(song, b, part, beatNudge(p)), ghost = tip.lane === lane ? tip.ghost || [] : [];
    let s = '';
    for (const l of LANES.map(x => x.id).filter(x => x !== lane)) {
      const h = hits(p[l]), col = `var(--${LANE_COL[l]})`;
      s += `<g data-ring="${l}"><circle cx="200" cy="200" r="${r[l]}" fill="none" stroke="var(--fg)" stroke-width="1" opacity=".16"/>`
        + (h.length > 1 && h.length < 9 ? ringShape(h, r[l], 200, `fill="${col}" fill-opacity=".14" stroke="${col}" stroke-width="3" stroke-opacity=".55"`) : '')
        + h.map(i => { const [x, y] = xy(i, r[l]); return `<circle cx="${x}" cy="${y}" r="6.500" fill="${col}"/>`; }).join('') + '</g>';
    }
    const h = hits(p[lane]), col = `var(--${LANE_COL[lane]})`;
    s += `<g data-ring="${lane}">${h.length > 1 ? ringShape(h, RAD, 200, `fill="${col}" fill-opacity=".16" stroke="${col}" stroke-width="5"`) : ''}</g>`;
    s += '<line class="hand" x1="200" y1="158" x2="200" y2="16" stroke="var(--fg)" stroke-width="3" stroke-linecap="round" opacity="0"/>';
    for (let i = 0; i < 16; i++) {
      const [x, y] = xy(i, RAD), on = p[lane][i] === 'x', beat = i % 4 === 0;
      s += `<g data-n="${i}">${ghost.includes(i) && !on ? `<circle class="ghost" cx="${x}" cy="${y}" r="21" fill="${col}"/>` : ''}<circle cx="${x}" cy="${y}" r="${on ? 21 : beat ? 14 : 8}" fill="${on ? col : 'var(--dot)'}"/>`
        + (beat ? `<text x="${x}" y="${(+y + 6).toFixed(1)}" text-anchor="middle" fill="${on ? 'var(--on-' + LANE_COL[lane] + ')' : 'var(--fg)'}">${i / 4 + 1}</text>` : '') + '</g>';
    }
    wheel.innerHTML = `<svg viewBox="10 10 380 380" aria-hidden="true">${s}<text class="count" x="200" y="219" text-anchor="middle" fill="var(--fg)"></text></svg>`;
    hand = wheel.querySelector('.hand'); count = wheel.querySelector('.count'); nodes = [...wheel.querySelectorAll('[data-n]')]; ringG = Object.fromEntries([...wheel.querySelectorAll('[data-ring]')].map(g => [g.dataset.ring, g]));
    LANES.forEach((l, i) => { pads.children[i].classList.toggle('wanted', tip.lane === l.id && lane !== l.id); pads.children[i].setAttribute('aria-pressed', String(l.id === lane)); });
    setNudge(nudge, tip);
  };
  pads.append(...LANES.map(l => el('button', { cls: `pad ${LANE_COL[l.id]}`, data: { pad: l.id }, onpointerdown: e => { e.preventDefault(); hitPad(l.id); }, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hitPad(l.id); } } }, el('span', { html: LANE_ICON[l.id] }), el('b', {}, l.name), el('small', {}, l.real))));
  const hitPad = id => {
    const b = blockOf(view.block); engine.tapDrum(b, id); const same = lane === id; lane = id;
    const q = recording && engine.nearest();
    if (q) { engine.hush(b.id, id, q.tick); change(() => { const p = editable(b, part); p[id] = setAt(p[id], q.n % 16, 'x'); }); }
    if (!same) draw(b); pop(pads.querySelector(`[data-pad="${id}"]`), 0.9, 160);
  };
  let stroke = null;
  paintable(wheel, (x, y, r) => {
    const k = 380 / Math.min(r.width, r.height), dx = (x - 0.5) * r.width * k, dy = (y - 0.5) * r.height * k, d = Math.hypot(dx, dy); if (d < 34 || d > 215) return null;
    const step = Math.round(((Math.atan2(dx, -dy) / Math.PI * 8) + 16)) % 16;
    if (d > 143 || stroke) return { step, key: step };
    const q = rings(), near = Object.keys(q).filter(l => l !== lane).sort((a, b) => Math.abs(q[a] - d) - Math.abs(q[b] - d))[0];
    return { swap: near, key: `s${near}` };
  }, s => {
    if (s.swap) { hitPad(s.swap); return null; }
    stroke = JSON.stringify(song); engine.wake(); return pat(blockOf(view.block), part)[lane][s.step] === 'x' ? 'rub' : 'draw';
  }, (s, mode) => {
    const b = blockOf(view.block), p = editable(b, part), was = p[lane][s.step];
    p[lane] = setAt(p[lane], s.step, mode === 'draw' ? 'x' : '.');
    if (was !== p[lane][s.step]) { if (mode === 'draw' && !engine.playing) engine.tapDrum(b, lane); draw(b); if (mode === 'draw') pop(nodes[s.step].lastElementChild.tagName === 'text' ? nodes[s.step].children[0] : nodes[s.step].lastElementChild, 1.3); }
  }, mode => { const b4 = stroke; stroke = null; if (b4 !== JSON.stringify(song)) { touch({ remember: b4 }); if (mode === 'draw') startIfQuiet(); } });
  let key = 0;
  wheel.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') key = (key + (e.key === 'ArrowRight' ? 1 : 15)) % 16;
    else if (e.key === 'Enter' || e.key === ' ') change(() => { const p = editable(blockOf(view.block), part); p[lane] = setAt(p[lane], key, p[lane][key] === 'x' ? '.' : 'x'); });
    else return;
    e.preventDefault(); e.stopPropagation(); pop(nodes[key].lastElementChild, 1.5, 400);
  });
  live.hit = (id, info) => { if (id !== view.block || calm()) return; pop(ringG[info], info === 'tick' || info === 'tss' ? 1.02 : 1.05, 200); };
  live.frame = now => { if (!hand) return; hand.setAttribute('transform', `rotate(${(now.i + now.frac) * 22.5} 200 200)`); hand.setAttribute('opacity', '.55'); const c = String(Math.floor(now.i / 4) + 1); if (count.textContent !== c) count.textContent = c; };
  live.still = () => { hand.setAttribute('opacity', '0'); count.textContent = ''; };
  return draw;
}

// The other parts of the song where this player does something different from here. Any of it can be copied in.
const elsewhere = b => Object.keys(MUSIC).filter(q => q !== part && hasOwn(song, b, q) && (q !== 'a' || hasOwn(song, b, part)));
// A button that's always there, with everything that could be copied dropping down from it.
function copyMenu(label, items) { const b = el('button', { cls: 'pill quiet copy', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => menu(b, items()) }, icon('copy'), el('span', {}, label), icon('down')); return b; }

// ---------------------------------------------------------------- chords: four boxes to fill, one for each turn of the wheel
function chordEditor(stage, tools, nudge, switches, turn) {
  const me = () => blockOf(view.block), inBar = i => chordIn(song, me(), part, i), four = [0, 1, 2, 3]; turn.placed = true;
  let sel = Math.max(0, four.findIndex(i => !inBar(i)));
  const empty = i => { sel = i; if (inBar(i)) change(() => putChord(song, me(), part, i, null)); }, hearBox = i => { startIfQuiet(); engine.hear(me(), i); }; // the chord you've just touched, straight away
  const slots = four.map(i => hold(el('button', { cls: 'slot', data: { bar: i }, onclick: () => { sel = i; const c = inBar(i); if (engine.playing) { if (c) engine.hear(me(), i); } else if (c) engine.tapChord(me(), c.chord, 1.2); live.refresh(); } }), () => empty(i)));
  const stairs = el('div', { cls: 'stairs', role: 'group', 'aria-label': 'Chords' }), styles = el('div', { cls: 'styles' }), which = el('b'), far = el('small', {}, 'Taller is further from Home'), clear = el('button', { cls: 'linkish', onclick: () => empty(sel) }, 'Empty it'), how = el('b'), same = el('button', { cls: 'linkish', onclick: () => { const c = inBar(sel); if (!c) return; change(() => { four.forEach(i => { const x = inBar(i); if (x) putChord(song, me(), part, i, x.chord, c.how); }); }); startIfQuiet(); } }, 'Same in every box');
  const copies = () => {
    const b = me(), others = elsewhere(b), from = (q, head, all) => { const got = four.filter(i => chordIn(song, b, q, i) && (all || i !== sel)); return got.length ? [...(others.length ? [{ head }] : []), ...got.map(i => { const c = chordIn(song, b, q, i); return { body: [el('b', {}, `Box ${i + 1}`), el('span', {}, `${MOODS[song.mood].chords[c.chord].n} ${chordName(song.mood, song.key, c.chord)}`), el('i', { cls: 'how', html: styleIcon(c.how) })], go: () => { const to = sel; change(() => putChord(song, b, part, to, c.chord, c.how)); hearBox(to); } }; })] : []; };
    return [...from(part, `This ${MUSIC[part]}`), ...others.flatMap(q => from(q, `The ${MUSIC[q]}`, true))];
  };
  const copyBtn = copyMenu('Copy', copies);
  stage.append(el('div', { cls: 'slots' }, slots.map((s, i) => el('div', { cls: 'slotcol' }, turn.discs[i], s))));
  tools.append(el('div', { cls: 'pickhead' }, which, far, clear, copyBtn), stairs, el('div', { cls: 'pickhead' }, how, same), styles);
  const choose = i => {
    const bar = sel, was = inBar(bar), off = was && was.chord === i, before = four.slice(0, bar).reverse().map(inBar).find(Boolean) || four.map(inBar).find(Boolean);
    if (!was) { const next = [...four.slice(bar + 1), ...four.slice(0, bar)].find(k => !inBar(k)); if (next !== undefined) sel = next; } // on to the next empty box
    change(() => putChord(song, me(), part, bar, off ? null : i, was ? was.how : before ? before.how : 'long')); if (!off) hearBox(bar);
  };
  live.hit = (id, bar) => { if (id === view.block) pop(slots[bar].querySelector('.arch'), 1.06, 220); };
  return b => {
    const m = MOODS[song.mood], pr = progOf(song, part), all = four.map(inBar), tip = hint(song, b, part, chordNudge(song, b, part)); if (all.every(c => !c)) sel = 0; const now = all[sel];
    engine.ready(b); const last = Math.max(...four.map(i => (pr[i] === '.' ? -1 : i))); engine.only = last >= 0 && last < 3 ? [0, last] : null; // no going round boxes that are still empty
    slots.forEach((s, i) => {
      const c = all[i], shy = !c && pr[i] !== '.' ? +pr[i] : null, k = c ? c.chord : shy; s.setAttribute('aria-pressed', String(i === sel)); s.classList.toggle('empty', !c);
      s.setAttribute('aria-label', `Box ${i + 1}: ${c ? `${m.chords[k].n}, ${chordName(song.mood, song.key, k)}, ${STYLES[c.how].name}` : 'empty'}`);
      s.replaceChildren(el('span', { cls: 'arches' }, k === null ? el('em', {}, i + 1) : el('span', { cls: `arch c${k} ${c ? '' : 'shy'}`, style: `--h:${k}` }, el('b', {}, m.chords[k].n), el('small', {}, chordName(song.mood, song.key, k)))), el('span', { cls: 'played', html: c ? styleIcon(c.how) : '' }));
    });
    which.textContent = `Box ${sel + 1}: which chord?`; how.textContent = now ? `Box ${sel + 1}: how is it played?` : 'How is it played?'; far.hidden = !!now; clear.hidden = !now; copyBtn.disabled = !copies().length; same.hidden = !now || all.filter(Boolean).every(c => c.how === now.how);
    stairs.replaceChildren(...four.concat(4, 5).map(i => el('button', { cls: `stair c${i} ${tip.bar === sel && (tip.glow || []).includes(i) && !(now && now.chord === i) ? 'wanted' : ''}`, style: `--h:${i}`, 'aria-pressed': String(!!now && now.chord === i), 'aria-label': `${m.chords[i].n}, ${chordName(song.mood, song.key, i)}`, onclick: () => choose(i) }, el('b', {}, m.chords[i].n), el('small', {}, chordName(song.mood, song.key, i)))));
    styles.classList.toggle('wanted', !!tip.how);
    styles.replaceChildren(...Object.entries(STYLES).map(([id, st]) => el('button', { cls: 'style', disabled: !now, 'aria-pressed': String(!!now && now.how === id), onclick: () => { change(() => putChord(song, b, part, sel, now.chord, id)); hearBox(sel); } }, el('span', { html: styleIcon(id) }), el('b', {}, st.name), el('small', {}, st.word))));
    setNudge(nudge, tip);
  };
}

// ---------------------------------------------------------------- the grid shared by bass and tune
/* What you see is what you hear: each shape is one note, as long as it lasts.
   Tap for a short note. Slide along a row for a long one, or across the rows to draw a line of them.
   Drag a note to move it, or its end to stretch it. Hold it (or tap it) to take it out.
   read and write deal in the whole pattern as one string, and first() is the bar on show.
   open(bar) makes it a picture instead: touching a bar goes there. */
function noteGrid({ rows, bars, first = () => 0, read, write, midi, label, tint, homeRow, ghosts, open }) {
  const cols = fine ? 16 : 8, per = 16 / cols, total = bars * 16;
  const field = el('div', { cls: `field-grid ${bars > 1 ? 'many' : ''}`, style: `--rows:${rows};--cols:${cols * bars};--bars:${bars}` }), back = el('div', { cls: 'lanes' }), notes = el('div', { cls: 'notes' }), head = el('div', { cls: 'playhead' });
  field.append(back, notes, head); let hand = null; // what the finger is up to, while there is one
  const top = () => first() * 16, place = (s, len, r) => `left:${s / total * 100}%;width:${len / total * 100}%;top:${(rows - 1 - r) / rows * 100}%`;
  const draw = () => {
    const p = read(), o = top(), bg = [], over = p[o] === '-' ? parseInt(p[noteAt(p, o)], 36) : -1;
    for (let r = rows - 1; r >= 0; r--) for (let k = 0; k < bars; k++) bg.push(el('i', { cls: `${tint(r, first() + k) ? 'fits' : ''} ${homeRow(r) ? 'homerow' : ''}` }));
    back.replaceChildren(...bg);
    notes.replaceChildren(...(over < 0 ? [] : [el('i', { cls: `note tail ${homeRow(over) ? 'home' : ''}`, style: place(0, lasts(p, o), over) })]),
      ...hits(p.slice(o, o + total)).map(n => { const r = parseInt(p[o + n], 36), len = lasts(p, o + n), w = Math.min(len, total - n), mine = hand && hand.now === n;
        return el('span', { cls: `note ${homeRow(r) ? 'home' : ''} ${w > per ? 'long' : ''} ${len > w ? 'on' : ''} ${mine ? (hand.doing === 'wait' ? 'held' : 'lifted') : ''}`, data: { step: n, len: w }, style: place(n, w, r) }, el('em', { style: `width:${Math.min(100, per / w * 100)}%` }, label(r))); }),
      ...(ghosts ? ghosts().map(([s, r]) => el('span', { cls: 'note ghost', style: place(s, per, r) })) : []));
  };
  const put = q => { if (q !== read()) { write(q); draw(); } }, sound = r => { if (!engine.playing) engine.tapNote(blockOf(view.block), midi(r), 0.3); };
  // Which note is this finger on? end = by the end of it, past = just off the end.
  const under = s => {
    const p = read(), o = top(), seen = n => { const at = n < 0 || n >= total ? -1 : noteAt(p, o + n) - o; return at < 0 || at > n ? null : { n: at, r: parseInt(p[o + at], 36), len: lasts(p, o + at) }; };
    const wide = s.wide / total, near = k => { const d = Math.min(total, k.n + k.len) * wide - s.px[0]; return { ...k, end: d < Math.max(14, Math.min(28, per * wide * 0.4)), past: d < 0 }; };
    for (const n of [s.exact, ...Array(per).fill(s.step).map((v, k) => v + k)]) { const k = seen(n); if (k && (k.r === s.r || (k.n >= s.step && Math.abs((rows - 0.5 - k.r) * s.high - s.px[1]) < 22))) return near(k); } // rows can be thinner than a finger
    const k = s.px[0] - s.step * wide < 9 ? seen(s.step - 1) : null; return k && k.r === s.r ? near(k) : null;
  };
  // Drawing: remember which row the finger crossed each column on. Side by side on one row is one long note.
  const sweep = s => {
    const { trace, last } = hand; let r = s.r;
    if (last && r !== last.r && Math.abs((rows - 0.5 - last.r) * s.high - s.px[1]) < s.high * 0.85) r = last.r; // a wobble isn't a new note
    if (last && last.step === s.step && last.r === r) return;
    const n = last ? Math.abs(s.step - last.step) / per : 0, d = last ? Math.sign(s.step - last.step) * per : 0; let c = s.step, q = last ? last.r : r;
    if (!n) trace.set(c, r);
    for (let k = 1; k <= n; k++) { // fill in anything a fast finger skipped over
      const from = last.step + d * (k - 1), row = Math.round(last.r + (r - last.r) * k / n); c = from + d;
      if (row === q && trace.get(c) === row) trace.delete(from); else trace.set(c, row); q = row; // going back along a note shortens it again
    }
    if (!last || last.r !== r) sound(r); hand.last = { step: s.step, r };
    const runs = []; for (const [step, row] of [...trace].sort((a, b) => a[0] - b[0])) { const x = runs[runs.length - 1]; if (x && x.r === row && x.n + x.len === step) x.len += per; else runs.push({ n: step, r: row, len: per }); }
    put(runs.reduce((p, x) => lay(p, top() + x.n, x.r, x.len), hand.was));
  };
  const carry = (n, r, len) => { if (r !== hand.r0) sound(r); hand.r0 = r; hand.now = n; put(lay(hand.rest, top() + n, r, len)); };
  const drop = () => { hand.doing = 'gone'; hand.now = -1; buzz(); put(hand.rest); };
  if (open) field.addEventListener('click', e => { const r = field.getBoundingClientRect(); open(Math.min(bars - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * bars)))); });
  else paintable(field, (x, y, box) => {
    x = Math.min(0.9999, Math.max(0, x)); y = Math.min(0.9999, Math.max(0, y)); const px = [x * box.width, y * box.height];
    return { step: Math.floor(x * cols * bars) * per, exact: Math.floor(x * total), line: Math.round(x * cols * bars) * per, r: rows - 1 - Math.floor(y * rows), px, high: box.height / rows, wide: box.width, key: px.join() };
  }, s => {
    engine.wake(); hand = { song: JSON.stringify(song), was: read(), start: s, trace: new Map(), last: null, doing: 'draw', now: -1 };
    const k = ghosts && ghosts().some(([g, r]) => r === s.r && g - g % per === s.step) ? null : under(s); if (!k) return 'on';
    Object.assign(hand, k, { doing: 'wait', now: k.past ? -1 : k.n, r0: k.r, rest: rub(hand.was, top() + k.n) }); if (k.past) return 'on';
    hand.timer = setTimeout(drop, HOLD); sound(k.r); draw(); return 'on';
  }, s => {
    if (hand.doing === 'wait') {
      const [dx, dy] = [0, 1].map(i => Math.abs(s.px[i] - hand.start.px[i])); if (Math.hypot(dx, dy) < 10) return;
      clearTimeout(hand.timer); hand.doing = hand.end && dx >= dy ? 'stretch' : hand.past ? 'draw' : 'move'; if (hand.doing === 'draw') sweep(hand.start); else hand.now = hand.n; draw();
    }
    if (hand.doing === 'draw') return sweep(s);
    const { n, r, len, start } = hand, on = n + len > total; // on = it's held into the next bar
    if (hand.doing === 'stretch') { const end = Math.max(n - n % per + per, s.line); carry(n, r, on && end >= total ? len : end - n); }
    if (hand.doing === 'move') { const by = s.step - start.step, fit = Math.min(len, total - n); if (by) carry(Math.max(0, Math.min(total - fit, n + by)), s.r, fit); else carry(n, s.r, len); }
  }, (_, lost) => {
    const { doing, start, was, song: b4 } = hand; clearTimeout(hand.timer);
    if (lost && doing !== 'gone' && doing !== 'draw') put(was);
    else if (doing === 'wait') { if (hand.past) sweep(start); else if (start.r === hand.r) put(hand.rest); else carry(hand.n, start.r, hand.len); }
    const heard = doing === 'wait' ? hand.past : doing !== 'gone'; hand = null; draw(); if (b4 !== JSON.stringify(song)) { touch({ remember: b4 }); if (heard) startIfQuiet(); }
  });
  const frame = (step, on) => { head.style.opacity = on ? 1 : 0; if (on) head.style.transform = `translateX(${Math.floor(step / per) * 100}%)`; };
  const lit = step => { const n = notes.querySelector(`[data-step="${step}"]`); if (n) pop(n, n.dataset.len > per ? 1.05 : 1.18, 200); };
  return { field, draw, frame, lit };
}
const HOW = 'Drag a note to move it, or its end to stretch it. Hold it to delete it.';

function bassEditor(stage, tools, nudge) {
  let ghost = [];
  const g = noteGrid({
    rows: BASS_ROWS, bars: 1, read: () => pat(blockOf(view.block), part), write: v => { blockOf(view.block)[part] = v; },
    midi: r => bassNote(song.mood, song.key, 0, r), label: r => BASS_NAMES[r], tint: r => r === 0 || r === 2 || r === 4, homeRow: r => r === 0 || r === 4, ghosts: () => ghost,
  });
  // The kick drum, shown underneath, so bass can line up with it.
  const kick = el('div', { cls: 'kickline', 'aria-hidden': 'true' }); stage.append(el('div', { cls: 'gridwrap' }, g.field, kick));
  live.frame = now => g.frame(now.i, true); live.hit = (id, s) => { if (id === view.block) g.lit(s); }; live.still = () => g.frame(0, false);
  const how = el('p', { cls: 'fine' }); tools.append(how);
  return b => {
    const tip = hint(song, b, part, bassNudge(song, b, part)); ghost = tip.ghost || []; g.draw(); setNudge(nudge, tip); how.textContent = blockEmpty(b) ? 'One bar, played four times. It moves with the chords by itself.' : HOW;
    const beat = song.blocks.find(x => x.role === 'beat'), h = beat ? hits(pat(beat, part).boom) : [];
    kick.replaceChildren(...h.map(i => el('i', { style: `left:${(i + 1) / 16 * 100}%` })), el('small', {}, h.length ? 'your Boom' : ''));
  };
}

// ---------------------------------------------------------------- tune: draw it, or play it, one bar at a time
const ALL = 4; let lift = null, tuneBar = null, hands = 'draw'; // the bar you're making, which goes round by itself, or ALL to hear them together
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (lift) lift(e.pointerId); });
function tuneEditor(stage, tools, nudge, switches, turn) {
  const me = () => blockOf(view.block), chords = () => chordsOf(song, part); turn.placed = true; recording = false;
  if (tuneBar === null) tuneBar = pat(me(), part).reduce((n, s, i) => (hits(s).length ? i + 1 : n), 0); // carry on after the last bar with anything in it
  const same = {
    rows: TUNE_ROWS, read: () => whole(pat(me(), part)), write: v => { me()[part] = inBars(v); },
    midi: r => tuneNote(song.mood, song.key, me().scale, r), label: r => tuneName(song.mood, song.key, me().scale, r),
    tint: (r, bar) => rowFitsChord(song.mood, song.key, me().scale, r, chords()[bar]), homeRow: r => isHomeRow(song.mood, me().scale, r),
  };
  const one = noteGrid({ ...same, bars: 1, first: () => tuneBar % ALL }), four = noteGrid({ ...same, bars: 4, open: i => pick(i) }), grid = () => (tuneBar === ALL ? four : one), from = () => tuneBar % ALL * 16;
  const pick = i => { tuneBar = i; layout(); if (i === ALL) engine.hop(0); live.refresh(); };
  const tabs = el('div', { cls: 'bartabs' }), bell = el('div', { cls: 'keys' }), holder = el('div', { cls: 'gridwrap' }), how = el('p', { cls: 'fine how' });
  const recBtn = el('button', { cls: 'pill quiet rec', 'aria-label': 'Record', 'aria-pressed': 'false', onclick: () => { recording = !recording; recBtn.setAttribute('aria-pressed', String(recording)); if (recording) startIfQuiet(); } }, icon('rec'), el('span', {}, 'Record'));
  // Always here: any bar can be copied into this one, from this part of the song or another.
  const little = (p, i) => el('span', { cls: 'mini' }, hits(p[i]).map(s => el('i', { style: `left:${s / 16 * 100}%;width:${Math.min(lasts(whole(p), i * 16 + s), 16 - s) / 16 * 100}%;bottom:${parseInt(p[i][s], 36) / TUNE_ROWS * 100}%` })));
  const copies = () => {
    const b = me(), others = elsewhere(b), from = (q, head, all) => { const got = [0, 1, 2, 3].filter(i => hits(q[i]).length && (all || i !== tuneBar)); return got.length ? [...(others.length ? [{ head }] : []), ...got.map(i => ({ body: [el('b', {}, `Bar ${i + 1}`), little(q, i)], go: () => { change(() => { b[part] = setBar(pat(b, part), tuneBar, q[i]); }); hearBar(tuneBar); } }))] : []; };
    return tuneBar === ALL ? [] : [...from(pat(b, part), `This ${MUSIC[part]}`), ...others.flatMap(q => from(pat(b, q), `The ${MUSIC[q]}`, true))];
  };
  const copyBtn = copyMenu('Copy a bar', copies);
  const mode = choice([['draw', 'Draw', icon('draw')], ['play', 'Play', icon('keys')]], hands, v => { hands = v; recording = false; recBtn.setAttribute('aria-pressed', 'false'); layout(); live.refresh(); }, 'Draw or play');
  const voices = me().role === 'voice' ? singerTools() : null; stage.append(tabs, holder); switches.append(mode); tools.append(el('div', { cls: 'under' }, copyBtn, how, recBtn), ...(voices ? [voices.box] : []));
  const layout = () => { engine.only = tuneBar === ALL ? null : [tuneBar, tuneBar]; holder.replaceChildren(hands === 'draw' ? grid().field : bell); recBtn.hidden = hands === 'draw'; };
  // Each finger holds one key, and the note lasts as long as it does. Recording writes that length down too.
  const down = new Map(), letGo = (id, keep) => {
    const k = down.get(id); if (!k) return; down.delete(id); k.off(); k.node.classList.remove('down'); if (!keep || !k.q) return;
    const b = me(), { n } = k.q, room = tuneBar === ALL ? Math.min(16, 64 - n) : 16 - n % 16, len = Math.round((engine.ctx.currentTime - k.at) * song.bpm / 15);
    change(() => { b[part] = inBars(lay(whole(pat(b, part)), n, k.r, Math.max(1, Math.min(room, len)))); });
  };
  const strike = (r, node, id) => {
    if (down.has(id) && down.get(id).r === r) return; letGo(id, true);
    const b = me(), q = recording && engine.nearest(); if (q) engine.hush(b.id, null, q.tick);
    const off = engine.holdNote(b, tuneNote(song.mood, song.key, b.scale, r)); node.classList.add('down'); down.set(id, { r, node, q, off, at: engine.ctx.currentTime });
  };
  if (lift) lift(); lift = id => (id === undefined ? [...down.keys()].forEach(k => letGo(k)) : letGo(id, true));
  const drawKeys = () => { const n = innerWidth < 600 ? 8 : TUNE_ROWS, sig = [n, song.mood, song.key, me().scale].join(); if (bell.dataset.sig === sig) return; bell.dataset.sig = sig; bell.replaceChildren(...[...Array(n).keys()].map(r => el('button', { cls: `key ${isHomeRow(song.mood, me().scale, r) ? 'home' : ''}`, style: `--len:${100 - r * (n > 8 ? 4.2 : 5.5)}%`, data: { row: r }, onpointerdown: e => { e.preventDefault(); if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); strike(r, e.currentTarget, e.pointerId); }, onpointerenter: e => { if (e.buttons && e.pointerType !== 'mouse' || e.buttons === 1) strike(r, e.currentTarget, e.pointerId); } }, el('span', {}, tuneName(song.mood, song.key, me().scale, r))))); };
  let nowBar = -1;
  const cur = () => tabs.querySelectorAll('button').forEach((t, i) => t.classList.toggle('now', i === nowBar));
  live.frame = now => { grid().frame(now.bar * 16 + now.i - from(), tuneBar === ALL || now.bar === tuneBar); if (nowBar !== now.bar) { nowBar = now.bar; cur(); } };
  live.hit = (id, s) => { if (id !== view.block) return; if (hands === 'draw') grid().lit(s - from()); else { const p = pat(me(), part), c = p[Math.floor(s / 16)][s % 16]; pop(bell.querySelector(`[data-row="${parseInt(c, 36)}"]`), 0.96, 180); } };
  live.still = () => { grid().frame(0, false); nowBar = -1; cur(); };
  layout();
  return b => {
    const p = pat(b, part), tip = hint(song, b, part, tuneNudge(song, b, part, tuneBar)), act = tip.act; grid().draw(); if (hands === 'play') drawKeys();
    tabs.replaceChildren(...[0, 1, 2, 3].map(i => el('button', { 'aria-pressed': String(i === tuneBar), 'aria-label': `Bar ${i + 1}`, onclick: () => pick(i) }, turn.discs[i],
      little(p, i), el('small', {}, el('b', {}, i + 1), ` ${chordName(song.mood, song.key, chords()[i])}`))),
      el('button', { cls: 'whole', 'aria-pressed': String(tuneBar === ALL), 'aria-label': 'All four bars', onclick: () => pick(ALL) }, el('b', {}, 'All'), el('small', {}, '4'))); cur();
    how.textContent = hands === 'play' ? '' : tuneBar === ALL ? 'Tap a bar to change it.' : hits(p[tuneBar]).length ? HOW : '';
    if (voices) voices.draw(b, tip); copyBtn.disabled = !copies().length; copyBtn.classList.toggle('wanted', !!tip.copy);
    setNudge(nudge, tip, act ? el('button', { cls: 'pill strong', onclick: () => { pick(act.go); if (act.go === ALL) startIfQuiet(); } }, act.label) : null);
  };
}

// What a singer sings, or the word you've recorded for the tune.
function singerTools() {
  const says = el('div', { cls: 'says' }), box = el('div', { cls: 'singer' }); let state = 'idle';
  const draw = (b, tip) => {
    if (b.inst !== 'word') { says.replaceChildren(...Object.entries(SAYS).map(([id, s]) => el('button', { cls: 'say', 'aria-pressed': String(b.say === id), onclick: () => { change(() => { b.say = id; }); if (!engine.playing) { engine.said = 0; [0, 1, 2].forEach(k => setTimeout(() => engine.tapNote(b, tuneNote(song.mood, song.key, b.scale, 4), 0.28), k * 260)); } } }, s.name))); return box.replaceChildren(says); }
    const rec = el('button', { cls: `pill strong sing ${tip.word && state === 'idle' ? 'wanted' : ''} ${state === 'on' ? 'live' : ''}`, onclick: () => (taping ? taping.stop() : recordWord(b, s => { state = s; if (live.refresh) live.refresh(); }, box)) }, icon(state === 'on' ? 'stop' : 'mic'), el('span', {}, { idle: b.clip ? 'New word' : 'Record a word', asking: 'Getting ready…', on: 'Sing it now!', thinking: 'One moment…' }[state]));
    says.replaceChildren(...['plain', 'robot', 'giant', 'mouse'].map(id => el('button', { cls: 'say', 'aria-pressed': String(b.fx === id), disabled: !b.clip, onclick: () => { change(() => { b.fx = id; }); startIfQuiet(); } }, VOICES[id].name)));
    box.replaceChildren(rec, says);
  };
  return { box, draw };
}

// ---------------------------------------------------------------- your own voice
let taping = null; // while the microphone is open: { stop, cancel, asking }
function micTrouble(e) {
  const no = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'), none = e && e.name === 'NotFoundError';
  sheet(none ? 'No microphone here' : 'I can’t hear you yet', [
    el('p', {}, none ? 'This device or browser doesn’t have a microphone Music Maker can use.' : no ? 'Music Maker needs your OK to use the microphone. If you’ve just said yes, try again. If not, allow the microphone for this page in your browser’s settings. On a child’s tablet, a grown-up may need to do it.' : 'Something else may be using the microphone. Close other apps and try again.'),
    el('p', {}, 'You can always borrow a singer instead. They don’t need a microphone.'),
    el('div', { cls: 'row end' }, el('button', { cls: 'pill', onclick: closeSheet }, 'OK'), song.blocks.length < MAX_BLOCKS && el('button', { cls: 'pill strong', onclick: () => soundSheet('voice') }, 'Borrow a singer'))]);
}
const toPcm = x => Int16Array.from(x, v => Math.max(-1, Math.min(1, v)) * 32767);
async function keepClip(x) {
  const id = uid() + uid(); if (!await clips.put(id, toPcm(x)) && !keepClip.told) { keepClip.told = true; toast('This device won’t let recordings be saved. They’ll last until you close the app.', 6000); }
  return id;
}

// Count in, go round once with the band, and keep what was sung.
async function recordTake(b, ui) {
  const phones = prefs.get('ears', 'speaker') === 'phones', here = part, at = spot, job = taping = { asking: true }; let ear = null, zero = 0, sps = 0, over = false;
  const end = () => { over = true; if (taping === job) taping = null; if (ear) ear.close(); };
  job.cancel = () => { if (over) return; end(); if (engine.playing) halt(); ui('idle'); };
  job.stop = () => { if (!over && !job.asking) finish(engine.ctx.currentTime); };
  if (engine.playing) halt(); ui('asking'); const ctx = engine.wake(), was = song.bpm, key = song.mood ? song.key : null;
  try { ear = await listen(ctx, { phones, onlevel: (v, at) => { if (zero && !over) ui('level', v, (at - ear.lag - zero) / sps); } }); } catch (e) { if (over) return; job.cancel(); return micTrouble(e); }
  if (over) return ear.close();
  job.asking = false; ui('on');
  engine.play('loop', part, 0, { without: b.id, soft: phones ? 0.9 : 0.42, onzero: (z, s) => { zero = z; sps = s; }, ondone: () => { playLooks(); finish(); } }); stayAwake(true); playLooks();
  let finishing = false;
  async function finish(cut) {
    if (over || finishing) return; finishing = true; if (engine.playing) halt();
    if (!zero || (cut && cut - zero < 0.6)) { job.cancel(); return; }
    ui('thinking'); const sr = ctx.sampleRate, beat = sps * 4, last = Math.min(zero + LOOP * sps + TAIL, cut || Infinity);
    await ear.until(last + 0.65); if (over) return;
    // If the microphone could hear the count-in, we know exactly how late this device is.
    const heard = hearClicks(ear.grab(zero - beat * 4, zero + 0.65), sr, beat); if (heard !== null) prefs.set('extra', Math.max(-0.2, Math.min(0.3, heard - ear.lag)));
    const lag = heard !== null ? heard : Math.max(0, ear.lag + prefs.get('extra', 0)), raw = ear.grab(zero + lag - HEAD, zero + lag + LOOP * sps + TAIL); end();
    if (cut) { const z = Math.floor((cut - zero + HEAD) * sr), f = Math.floor(sr * 0.05); for (let i = Math.max(0, z - f); i < raw.length; i++) raw[i] *= Math.max(0, (z - i) / f); }
    const x = resample(raw, sr), look = outline(x, VOICE_RATE, HEAD, LOOP * sps, SLICES);
    if (look.top < 0.003) { ui('idle'); return toast('I couldn’t hear anything. Is something covering the microphone?', 5000); }
    let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= 0.9 / pk;
    const clip = await keepClip(x), me = song && blockOf(b.id); if (!me) return;
    change(s => { putTake(s, me, at, here, { ...newTake(me, at, here), clip, was, key, slide: heard !== null ? 0 : prefs.get('slide', 0), peaks: look.text }); const p = s.parts[at]; if (p && p.set[me.id] === false) delete p.set[me.id]; }); if (here === 'b' || song.blocks.filter(isTake).length > 1) discover();
    await engine.prepare(); ui('idle'); if (view.name === 'editor' && view.block === b.id && !engine.playing && !taping) play('loop');
  }
}

async function recordWord(b, ui, box) {
  const job = taping = { asking: true }; let ear = null, over = false, from = 0, top = 0, since = 0;
  const end = () => { over = true; if (taping === job) taping = null; if (ear) ear.close(); };
  job.cancel = () => { if (!over) { end(); ui('idle'); } }; job.stop = () => { if (!job.asking) finish(); };
  if (engine.playing) halt(); ui('asking'); const ctx = engine.wake();
  const level = (v, at) => {
    if (over || !from || at < from) return; box.style.setProperty('--loud', Math.min(1, v * 2.5).toFixed(2)); top = Math.max(top, v);
    if (top > 0.03 && v < top * 0.2) { since = since || at; if (at - since > 0.4) finish(); } else since = 0; // they've finished the word
    if (at - from > 3.5) finish();
  };
  try { ear = await listen(ctx, { phones: true, onlevel: level }); } catch (e) { if (over) return; job.cancel(); return micTrouble(e); }
  if (over) return ear.close();
  job.asking = false; from = ctx.currentTime + 0.12; ui('on');
  async function finish() {
    if (over) return; const raw = ear.grab(from, ctx.currentTime); end(); ui('thinking'); const x = trim(resample(raw, ctx.sampleRate), VOICE_RATE);
    if (!x) { ui('idle'); return toast('I couldn’t hear a word. Try again, a bit louder.', 4000); }
    const clip = await keepClip(x), me = song && blockOf(b.id); if (!me) return;
    change(() => { me.clip = clip; }); await engine.prepare(); ui('idle'); if (view.block !== b.id) return;
    if (blockEmpty(me)) [0, 2, 3, 5].forEach((r, k) => setTimeout(() => engine.tapNote(me, tuneNote(song.mood, song.key, me.scale, r), 0.45), k * 420)); else if (!engine.playing) play('loop');
  }
}

// What a new recording starts from. Singing it again keeps the words, and so does a second chorus or verse. Anywhere else starts without any.
function newTake(b, i, use) {
  const now = takeAt(song, b, i, use), p = song.parts[i], again = ownTake(song, b, i, use) || (p && (p.kind === 'verse' || (p.kind === 'chorus' && b.b)));
  return again ? clone(now) : { ...blankPattern('voice', 'me'), ...(now.fx ? { fx: now.fx } : {}) };
}
// New words for a section that was borrowing its singing mean that singing no longer fits it, so it waits to be sung.
function writeWords(b, words) {
  const own = ownTake(song, b, spot, part), now = takeAt(song, b, spot, part); if (now.words.join('\n') === words.join('\n')) return;
  if (own && own === b.takes[spot] && !own.clip && !words.some(Boolean)) delete b.takes[spot]; else if (own) own.words = words;
  else putTake(song, b, spot, part, { ...blankPattern('voice', 'me'), ...(now.fx ? { fx: now.fx } : {}), words });
}
function wordsSheet(line = 0) {
  const b = blockOf(view.block); if (!b || taping) return; const p = takeAt(song, b, spot, part), now = p.words, name = saysOf(song, spot, part), lent = p.clip && !ownTake(song, b, spot, part);
  const boxes = [0, 1, 2, 3].map(i => el('input', { cls: 'name line-in', type: 'text', value: now[i], maxLength: 60, placeholder: ['First line', 'Second line', 'Third line', 'Last line'][i], 'aria-label': `Line ${i + 1}`, autocomplete: 'off', enterkeyhint: i < 3 ? 'next' : 'done' }));
  const keep = () => { change(() => writeWords(b, boxes.map(x => cleanWords(x.value)))); closeSheet(); };
  boxes.forEach((x, i) => x.addEventListener('keydown', e => { if (e.key === 'Enter' && i < 3) { e.preventDefault(); boxes[i + 1].focus(); } }));
  sheet(`Words for ${name}`, [el('p', {}, lent ? `New words here are only for ${name}. They wait for you to sing them.` : 'One line for each bar. Lines that rhyme are easier to remember.'), el('form', { onsubmit: e => { e.preventDefault(); keep(); } }, boxes, el('div', { cls: 'row between' },
    el('button', { type: 'button', cls: 'pill', onclick: () => { wordsIdea(song, boxes.map(x => x.value)).forEach((w, i) => { boxes[i].value = w; }); } }, icon('idea'), 'Give me an idea'), el('button', { type: 'submit', cls: 'pill strong' }, 'Done')))]);
  if (matchMedia('(pointer: fine)').matches) boxes[line].focus();
}

function takeEditor(stage, tools, nudge, switches, turn) {
  turn.placed = true;
  const me = () => blockOf(view.block), here = () => takeAt(song, me(), spot, part), mine = () => ownTake(song, me(), spot, part), PER = SLICES / 4; let state = 'idle', heard = null, bar = -1;
  const lines = el('div', { cls: 'lines' }), big = el('div', { cls: 'countin', role: 'status' }), fx = el('div', { cls: 'styles six' });
  const rows = [0, 1, 2, 3].map(i => el('button', { cls: 'line', onclick: () => { if (!taping) wordsSheet(i); } }, el('span', { cls: 'wave', 'aria-hidden': 'true' }, [...Array(PER)].map(() => el('i'))), el('span', { cls: 'lyric' }), el('span', { cls: 'head' })));
  const sing = el('button', { cls: 'pill strong big sing', onclick: () => (taping ? taping.stop() : recordTake(me(), ui)) });
  const ears = choice([['speaker', 'Speaker', icon('sound')], ['phones', 'Headphones', icon('phones')]], prefs.get('ears', 'speaker'), v => prefs.set('ears', v), 'What you’re listening on');
  lines.append(...rows.map((r, i) => el('div', { cls: 'lineup' }, turn.discs[i], r))); stage.append(lines, big); tools.append(fx, el('div', { cls: 'row singrow' }, sing, ears));
  // Any section's singing can be copied into this one, words and all. Verse 1 and chorus 1 are what the others sing anyway, so going back to those is just giving up your own.
  const small = p => el('span', { cls: 'mini' }, [...Array(32).keys()].map(k => { const h = 3 + parseInt(p.peaks[k * 4 + 1], 36) / 35 * 21; return el('i', { style: `left:${k * 3.1}%;min-width:3px;height:${h.toFixed(1)}px;bottom:${((26 - h) / 2).toFixed(1)}px` }); }));
  const borrow = from => change(s => {
    const b = me(), p = s.parts[spot]; if (b.takes[spot]) delete b.takes[spot]; else if (b.b && mine() === b.b) b.b = null;
    if (p && p.set[b.id] === false) delete p.set[b.id];
    if (pat(b, part) !== from) return putTake(s, b, spot, part, clone(from)); arrange(s); if (p && !plays(s, spot, b)) p.set[b.id] = true;
  });
  const copies = () => { const all = song.parts.map((p, i) => [i, ownTake(song, me(), i, usesOf(p))]).filter(([i, t]) => i !== spot && t && t.clip); return all.length ? [{ head: 'Copy the singing from' }, ...all.map(([i, t]) => ({ body: [el('b', {}, nameOf(song, i)), small(t)], go: () => { borrow(t); startIfQuiet(); } }))] : []; };
  const copyBtn = copyMenu('Copy', copies); switches.append(copyBtn);
  const wave = (i, k, v) => { rows[i].firstChild.children[k].style.transform = `scaleY(${v.toFixed(2)})`; };
  const looks = () => {
    sing.replaceChildren(icon(state === 'on' ? 'stop' : 'mic'), el('span', {}, { idle: (mine() || {}).clip ? 'Sing again' : 'Sing', asking: 'Getting ready…', on: 'Stop', thinking: 'One moment…' }[state]));
    sing.classList.toggle('live', state === 'on'); if (state !== 'idle') sing.classList.remove('wanted'); sing.disabled = state === 'thinking' || state === 'asking'; stage.closest('.editor').classList.toggle('taping', state !== 'idle'); if (state !== 'on') big.textContent = '';
  };
  const ui = (s, v, step) => {
    if (s === 'level') { const k = Math.floor(step * SLICES / LOOP); if (k >= 0 && k < SLICES) for (let q = k; q < Math.min(SLICES, k + 3); q++) wave(Math.floor(q / PER), q % PER, Math.min(1, 0.05 + v * 1.6)); return; }
    if (!stage.isConnected) return; state = s; if (s === 'on') { heard = true; rows.forEach((r, i) => { for (let k = 0; k < PER; k++) wave(i, k, 0.04); }); setNudge(nudge, { say: prefs.get('ears', 'speaker') === 'phones' ? 'Here we go. Sing over all four lines.' : 'Here we go. Sing nice and close, over all four lines.' }); }
    looks(); if (s === 'idle') { heard = null; live.refresh(); }
  };
  const mark = i => { if (bar === i) return; bar = i; rows.forEach((r, k) => r.classList.toggle('now', k === i)); };
  live.frame = now => {
    if (now.count) { mark(-1); if (big.textContent !== String(now.count)) { big.textContent = now.count; pop(big, 1.3, 300); } return; }
    if (big.textContent) big.textContent = ''; mark(now.bar); rows[now.bar].lastChild.style.transform = `translateX(${((now.i + now.frac) / 16 * 100).toFixed(1)}%)`;
  };
  live.hit = (id, k) => { if (id !== view.block || taping) return; for (const d of [0, 1, 2, 3]) pop(rows[Math.floor(k / 8)].firstChild.children[(k % 8) * 4 + d], 1.5, 200); };
  live.still = () => { mark(-1); big.textContent = ''; };
  return b => {
    const p = here(), tip = takeNudge(song, b, part, spot), ch = song.mood && chordsOf(song, part); copyBtn.disabled = !copies().length;
    rows.forEach((r, i) => {
      if (!heard) for (let k = 0; k < PER; k++) wave(i, k, p.clip ? 0.04 + parseInt(p.peaks[i * PER + k], 36) / 35 * 0.96 : 0.04);
      r.children[1].textContent = p.words[i] || (ch ? chordName(song.mood, song.key, ch[i]) : `Bar ${i + 1}`); r.classList.toggle('blank', !p.words[i]); r.setAttribute('aria-label', `Bar ${i + 1}: ${p.words[i] || 'no words yet'}. Change the words`);
    });
    fx.replaceChildren(...['plain', 'tuned', 'trio', 'robot', 'giant', 'mouse'].map(id => el('button', { cls: 'style', disabled: !p.clip, 'aria-pressed': String(fxOf(b, p) === id), onclick: () => { if (taping) return; if (fxOf(b, p) !== id) { change(() => putTake(song, b, spot, part, { ...clone(p), fx: id })); discover('timbre'); } startIfQuiet(); } }, el('span', { html: voiceIcon(id) }), el('b', {}, VOICES[id].name), el('small', {}, VOICES[id].word))));
    sing.classList.toggle('wanted', !!tip.sing && state === 'idle'); looks();
    if (state === 'idle') setNudge(nudge, tip, tip.words ? el('button', { cls: 'pill strong', onclick: () => wordsSheet() }, 'Write them') : null);
  };
}

function airEditor(stage, tools, nudge, switches, turn) {
  const t = el('div', { cls: 'bigtile' }), spots = el('div', { cls: 'field' }); turn.placed = true; stage.append(t); tools.append(spots);
  return b => {
    t.innerHTML = `<div class="tile air" data-block="${b.id}">${tileArt(song, b, part)}</div>`; spots.replaceChildren(el('b', {}, `Where should the ${INST[b.inst].name.toLowerCase()} play?`), whereFor(b));
    setNudge(nudge, { say: 'Close your eyes. Where are you?' });
  };
}

// ---------------------------------------------------------------- extras: a board of sixteen beats, and a drawer full of noises
let inHand = 'cheer', drawer = 'people';
function openExtras(i, from) {
  let b = song.blocks.find(x => x.role === 'extra'); if (!b) { b = newBlock('extra'); song.blocks.push(b); arrange(song); } // tidied away again if nothing's put in it
  if (from) { drawer = from; inHand = SETS[from].of[0]; } aim(i); go('editor', { block: b.id });
}
const putExtra = (b, i, k, id) => change(s => { const q = { ...extrasIn(b, i) }; if (id) q[k] = id; else delete q[k]; if (Object.keys(q).length) b.a[i] = q; else delete b.a[i]; if (id) delete s.parts[i].set[b.id]; });
function extraEditor(stage, tools, nudge, switches, turn) {
  const me = () => blockOf(view.block), here = () => extrasIn(me(), spot), name = () => PARTS[song.parts[spot].kind].name.toLowerCase(); turn.placed = true;
  const poke = k => {
    if (here()[k]) return putExtra(me(), spot, k, null); putExtra(me(), spot, k, inHand);
    if (engine.playing) return; if (song.blocks.some(b => b.role !== 'extra' && !b.mute && !engine.ears.off.has(b.id) && !blockEmpty(b))) hearBar(k >> 2); else engine.tapExtra(me(), inHand);
  };
  const squares = [...Array(16).keys()].map(k => hold(el('button', { cls: 'square', data: { beat: k }, onclick: () => poke(k) }), () => { if (here()[k]) putExtra(me(), spot, k, null); }));
  const board = el('div', { cls: 'board' }, [0, 1, 2, 3].map(r => [turn.discs[r], ...squares.slice(r * 4, r * 4 + 4)])), tabs = el('div', { cls: 'drawers', role: 'group', 'aria-label': 'Kinds of sound' }), sounds = el('div', { cls: 'drawer' });
  stage.append(board); tools.append(tabs, sounds); let shown = '', on = -1;
  const fill = () => {
    tabs.replaceChildren(...Object.entries(SETS).map(([id, s]) => el('button', { 'aria-pressed': String(id === drawer), onclick: () => { drawer = id; fill(); live.refresh(); } }, s.name)));
    sounds.replaceChildren(...SETS[drawer].of.map(id => el('button', { cls: 'noise', data: { id }, 'aria-pressed': String(id === inHand), onclick: () => { inHand = id; engine.tapExtra(me(), id); sounds.querySelectorAll('.noise').forEach(n => n.setAttribute('aria-pressed', String(n.dataset.id === id))); live.refresh(); } }, el('span', { html: picture(id) }), el('b', {}, EXTRAS[id].name))));
    if (shown !== drawer) sounds.scrollTop = sounds.scrollLeft = 0; shown = drawer;
  };
  fill();
  live.frame = now => { const k = now.bar * 4 + Math.floor(now.i / 4); if (k === on) return; if (squares[on]) squares[on].classList.remove('now'); on = k; if (squares[k]) squares[k].classList.add('now'); };
  live.hit = (id, k) => { if (id === view.block) pop(squares[k], 1.12, 240); };
  live.still = () => { if (squares[on]) squares[on].classList.remove('now'); on = -1; };
  return () => {
    const q = here(), ringing = {}; for (const k of Object.keys(q)) for (let j = 1; j < beatsLong(q[k], song.bpm) && +k + j < 16; j++) ringing[+k + j] = true;
    squares.forEach((s, k) => {
      const id = q[k]; s.className = `square ${id ? 'full' : ringing[k] ? 'rings' : ''} ${on === k ? 'now' : ''}`; s.setAttribute('aria-label', `Bar ${(k >> 2) + 1}, beat ${k % 4 + 1}: ${id ? `${EXTRAS[id].name}. Take it out` : `put in ${EXTRAS[inHand].name}`}`);
      if (s.dataset.id !== (id || '')) { s.dataset.id = id || ''; s.replaceChildren(...(id ? [el('span', { html: picture(id) }), el('small', {}, EXTRAS[id].name)] : [el('em', {}, k % 4 + 1)])); }
    });
    const n = Object.keys(q).length;
    setNudge(nudge, { say: !n && drawer === 'sing' ? 'Real singers! They fit themselves to your song. Pick a line, then tap a square.' : !n ? `Pick a sound, then tap a square. It will only play here, in the ${name()}.` : n > 6 ? 'That’s a lot going on! One or two in the right place is funnier.' : `Only in the ${name()}. Tap a square again to take it out.`, done: n > 0 });
  };
}
// Extras never spread by themselves, so here's how to have the same ones somewhere else.
function copyExtras() {
  const b = blockOf(view.block), from = spot, mine = JSON.stringify(extrasIn(b, from)), name = i => PARTS[song.parts[i].kind].name;
  if (!b.a[from]) return toast('Put something in here first, then you can copy it.');
  sheet(`Copy these from the ${name(from).toLowerCase()}`, [el('p', {}, 'Where else should they go?'), whereChips(i => i === from || JSON.stringify(extrasIn(b, i)) === mine, (which, on) => change(s => { for (const i of which) if (i !== from) { if (on) { b.a[i] = clone(extrasIn(b, from)); delete s.parts[i].set[b.id]; } else delete b.a[i]; } }))]);
}

// ================================================================ naming, listening, sharing
function nameSheet(after) {
  if (songEmpty(song)) return toast('Make a sound first, then give it a name.');
  const inp = el('input', { cls: 'name', type: 'text', value: song.name, maxLength: 40, placeholder: 'What’s it called?', 'aria-label': 'Song name', autocomplete: 'off', enterkeyhint: 'done' });
  const keep = () => {
    const n = inp.value.replace(/\s+/g, ' ').trim() || inventName();
    song.name = n; song.named = true; clearTimeout(saveSoon); save();
    if (after) { closeSheet(); return after(); }
    closeSheet(); render(); toast(el('div', { cls: 'saved' }, el('span', { data: { mood: song.mood || 'blank' }, html: cover(song) }), el('div', {}, el('small', {}, 'Saved in My songs'), el('b', {}, n))), 2600);
  };
  sheet('Name your song', [el('div', { cls: 'namebox', data: { mood: song.mood || 'blank' }, html: cover(song) }), el('form', { onsubmit: e => { e.preventDefault(); keep(); } }, inp,
    el('div', { cls: 'row between' }, el('button', { type: 'button', cls: 'pill', onclick: () => { inp.value = inventName(); } }, icon('idea'), 'Surprise me'), el('button', { type: 'submit', cls: 'pill strong' }, 'Save')))]);
}

SCREENS.listen = () => {
  const big = el('div', { cls: 'poster', html: cover(song) }), bar = el('div', { cls: 'progress' }, song.parts.map(p => el('span', { cls: usesOf(p) === 'b' ? 'loud' : '', title: PARTS[p.kind].name }, el('i')))), say = el('p', { cls: 'where' }, ' ');
  const sung = song.blocks.filter(isTake), anyWords = sung.some(b => allTakes(b).some(wordsIn)), lyric = anyWords && el('p', { cls: 'karaoke', 'aria-live': 'off' }); let wasBar = -1;
  const fills = [...bar.children].map(c => c.firstChild); let idx = -1, p = 'a';
  live.hit = dance(big);
  live.frame = now => {
    spinHands(big, now);
    if (now.idx !== idx) {
      idx = now.idx; const here = song.parts[idx]; if (!here) return; say.textContent = PARTS[here.kind].name;
      if (PARTS[here.kind].uses !== p) { p = PARTS[here.kind].uses; song.blocks.forEach(b => { const t = big.querySelector(`[data-block="${b.id}"]`); if (t) t.innerHTML = tileArt(song, b, p); }); }
      sung.forEach(b => { big.querySelector(`[data-block="${b.id}"]`).innerHTML = tileArt(song, b, p, idx); });
      song.blocks.forEach(b => big.querySelector(`[data-block="${b.id}"]`).classList.toggle('resting', here.off.includes(b.id) || b.mute));
      fills.forEach((f, i) => { f.style.transform = `scaleX(${i < idx ? 1 : 0})`; });
    }
    if (lyric && wasBar !== idx * 4 + now.bar) { wasBar = idx * 4 + now.bar; const here = song.parts[idx], who = here && now.n < song.parts.length * LOOP && sung.find(b => !b.mute && !here.off.includes(b.id) && takeAt(song, b, idx, usesOf(here)).words[now.bar]); lyric.textContent = who ? takeAt(song, who, idx, usesOf(here)).words[now.bar] : ''; if (who) pop(lyric, 1.04, 300); }
    if (fills[idx]) fills[idx].style.transform = `scaleX(${Math.min(1, (now.n - idx * LOOP + now.frac) / LOOP)})`;
  };
  live.still = () => { idx = wasBar = -1; if (p !== 'a') { p = 'a'; song.blocks.forEach(b => { big.querySelector(`[data-block="${b.id}"]`).innerHTML = tileArt(song, b, p); }); } if (lyric) lyric.textContent = ''; say.textContent = ' '; fills.forEach(f => { f.style.transform = 'scaleX(0)'; }); big.querySelectorAll('.resting').forEach(t => t.classList.remove('resting')); };
  const edit = () => { if (engine.playing) halt(); if (guest) { guest = false; song.id = uid() + uid(); song.made = Date.now(); save(); toast('It’s yours now. Change anything you like.'); } go('studio'); };
  return el('main', { cls: `screen listen ${lyric ? 'worded' : ''}` },
    el('header', { cls: 'top' }, roundBtn('back', view.from === 'studio' ? 'Back to the song' : 'My songs', up), el('span', { cls: 'grow' }), !guest && roundBtn('share', 'Share', () => shareSheet(song))),
    big, el('div', { cls: 'listen-side' }, guest && el('p', { cls: 'lede' }, 'Someone made this for you'), el('h1', {}, song.name || 'Untitled'), lyric, bar, say,
      el('div', { cls: 'listen-dock' }, el('button', { cls: 'pill', onclick: edit }, icon(guest ? 'copy' : 'blocks'), guest ? 'Keep and remix' : 'Change it'), playButton('huge'))));
};

function shareSheet(s) {
  const link = `${location.origin}${location.pathname}#s=${toLink(s)}`, name = s.name || 'My song', webby = /^https?:/.test(location.protocol);
  const status = el('p', { cls: 'status', role: 'status' }), voiced = clipsIn([s]).size > 0;
  if (window.MM_PREVIEW) return sheet(`Share “${name}”`, el('p', {}, 'Sharing, and saving a song as a sound file, switch on once Music Maker is at its own web address.'));
  const sendLink = async () => {
    if (navigator.share) { try { await navigator.share({ title: name, text: `Listen to “${name}”`, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(link); status.textContent = 'Link copied. Paste it into a message.'; } catch { status.replaceChildren('Copy this link: ', el('input', { cls: 'name', readOnly: true, value: link, onfocus: e => e.target.select() })); }
  };
  let file = null;
  const fileBtn = el('button', { cls: 'item', onclick: async () => {
    if (!file) {
      fileBtn.disabled = true; status.textContent = 'Recording your song…';
      try { const blob = await engine.bounce(s); file = new File([blob], `${name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'My song'}.wav`, { type: 'audio/wav' }); }
      catch { status.textContent = 'That didn’t work this time. Close other apps and try again.'; fileBtn.disabled = false; return; }
      fileBtn.disabled = false; fileBtn.lastChild.textContent = 'Save the recording'; status.textContent = 'Ready. Tap again to save or send it.'; return;
    }
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.maxTouchPoints) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = el('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); status.textContent = 'Saved to your downloads.';
  } }, icon('file'), el('span', {}, 'Make a recording'));
  sheet(`Share “${name}”`, [el('div', { cls: 'items' }, voiced && fileBtn, webby && el('button', { cls: 'item', onclick: sendLink }, icon('share'), voiced ? 'Send a link without your voice' : 'Send a link to listen and remix'), !voiced && fileBtn, status), voiced && el('p', { cls: 'fine' }, 'Your voice only ever leaves this device inside a recording you send. A link carries the music and the words, ready for someone else to sing.')]);
}

// ================================================================ off we go
let wide = innerWidth;
window.addEventListener('resize', () => { if (Math.abs(innerWidth - wide) > 40) { wide = innerWidth; if (view.name === 'editor' && !sheetOpen()) render(); } });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (e.target.closest('.stage,.dock,.map,.pads')) e.preventDefault(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

{ const all = shelf.all(); if (all.length) clips.sweep(clipsIn(all)).catch(() => {}); } // an empty shelf might just mean storage was blocked: leave recordings be
const gift = /^#s=(.+)$/.exec(location.hash), given = gift && fromLink(gift[1]);
if (gift) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* leave it */ }
if (given) { song = given; aimAt('a'); guest = true; go('listen', { from: 'home' }); }
else { render(); if (gift) toast('That song link is broken. Ask them to send it again.', 5000); }
