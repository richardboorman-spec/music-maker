// Uses the app on a pretend Android device, the way a person would, and says what's wrong.
//   node drive.mjs full    new Android: everything, at phone and tablet sizes
//   node drive.mjs updates fetching newer files, and getting over broken ones
//   node drive.mjs older   Android 11, which Fire OS 8 is made from
//   node drive.mjs oldest  Android 9, which Fire OS 7 is made from
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const mode = process.argv[2], OUT = process.env.OUT || 'out', APP = 'family.musicmaker.app', PORT = 9333;
mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28, timeout: 90000 }), sh = (...a) => { try { return adb('shell', ...a).toString(); } catch (e) { return String(e.stdout || ''); } };
const inside = cmd => sh(`run-as ${APP} sh -c '${cmd}'`);
const step = s => console.log(`\n# ${s}`);
const wrong = []; // things worth finishing the rest of the run for
function check(ok, what) { if (!ok) wrong.push(what); console.log(`  ${ok ? 'ok ' : 'NOT RIGHT:'} ${what}`); }
async function until(what, f, ms = 20000) { const end = Date.now() + ms; for (;;) { let v; try { v = await f(); } catch { /* not yet */ } if (v) { console.log(`  ok  ${what}`); return v; } if (Date.now() > end) throw new Error(`Never happened: ${what}`); await wait(400); } }
const photo = name => writeFileSync(`${OUT}/${mode}-${name}.png`, adb('exec-out', 'screencap', '-p'));

// ---- the page, through the debugging door that only test builds have
let ws, n = 0; const waiting = new Map(), crashes = [];
async function connect() {
  if (ws) ws.close();
  const pid = await until('the app is running', () => sh('pidof', APP).trim() || reopen());
  adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
  const page = await until('the page is there', async () => (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(p => p.type === 'page'));
  ws = new WebSocket(page.webSocketDebuggerUrl.replace(/\/\/[^/]*/, `//127.0.0.1:${PORT}`));
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d); waiting.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') crashes.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  await send('Runtime.enable'); await send('Page.enable');
}
const send = (method, params = {}) => new Promise((ok, no) => { const id = ++n; waiting.set(id, d => d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result)); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => no(new Error(`${method}: no answer`)), 15000).unref(); });
async function page(f, ...args) {
  const r = await send('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value;
}
const press = (label, nth = 0, within = 'body') => until(`pressed “${label}”`, () => page((label, nth, within) => {
  const b = [...document.querySelectorAll(`${within} button`)].filter(x => x.offsetParent && !x.disabled && ((x.getAttribute('aria-label') || '') === label || x.innerText.replace(/\s+/g, ' ').trim().startsWith(label)))[nth]; if (b) b.click(); return !!b;
}, label, nth, within));
const has = text => page(t => document.body.innerText.includes(t) || !!document.querySelector(`[aria-label="${t}"]`), text);

// ---- Android's own windows
async function tap(words) {
  let said = '', seen = [];
  const press = m => sh('input', 'tap', String((+m[2] + +m[4]) >> 1), String((+m[3] + +m[5]) >> 1));
  await until(`tapped “${words}”`, () => {
    sh('rm -f /sdcard/w.xml'); said = sh('uiautomator dump /sdcard/w.xml 2>&1').trim();
    seen = [...sh('cat /sdcard/w.xml').matchAll(/<node [^>]*?text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)];
    // A slow test device sometimes puts its own "isn't responding" box in the way. Its Wait button clears it.
    const stuck = seen.some(m => /responding/.test(m[1])) && seen.find(m => m[1] === 'Wait'); if (stuck) { console.log(`      (${seen.find(m => /responding/.test(m[1]))[1]})`); press(stuck); return false; }
    const m = seen.find(m => words.test(m[1])); if (m) press(m); return !!m;
  }, 60000).catch(e => { throw new Error(`${e.message}. The device said “${said}” and showed: ${seen.map(m => m[1]).filter(Boolean).join(' | ')}`); });
}
const start = () => { const said = sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`); if (!/Status: ok/.test(said)) console.log(said); }, stop = () => sh('am', 'force-stop', APP);
// Once it's online, the test device updates its own Google services, and Android shuts any app that was using them. Open it again.
const reopen = () => { if (!sh('pidof', APP).trim()) { console.log('      (Android had shut the app, so opening it again)'); start(); } return ''; };
// Looking inside the page keeps the screen on by itself, so look away first, and give a slow device a moment to notice.
async function screenHeld(want) {
  const on = () => /SCREEN_BRIGHT_WAKE_LOCK.*WindowManager/.test(sh('dumpsys', 'power')); ws.close(); await wait(3000);
  for (let i = 0; i < 12 && on() !== want; i++) await wait(500);
  const right = on() === want; await connect(); return right;
}
const install = apk => { adb('install', '-r', '-d', apk); };
const aeroplane = on => { sh('cmd', 'connectivity', 'airplane-mode', on ? 'enable' : 'disable'); sh('svc', 'wifi', on ? 'disable' : 'enable'); sh('svc', 'data', on ? 'disable' : 'enable'); };
const online = async () => { aeroplane(false); await until('the device is online', () => / 0% packet loss|1 received/.test(sh('ping -c 1 -W 2 8.8.8.8')) || sh('dumpsys connectivity').includes('VALIDATED'), 60000); };

// Listens to what reaches the speaker. The test device's microphone opens but hears nothing, so this hums into it.
const EARS = `(() => { AudioContext.prototype.createMediaStreamSource = function () { const o = this.createOscillator(); o.frequency.value = 220; o.start(); return o; }; const real = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...r) { if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) { if (!window.__ear) { const a = window.__ear = to.context.createAnalyser(); a.fftSize = 32768; real.call(a, to); } real.call(this, window.__ear); return to; } return real.call(this, to, ...r); }; })();`;
const loud = () => page(() => { const a = window.__ear; if (!a) return 0; const x = new Float32Array(a.fftSize); a.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); });
// Android 11's test device has a 2020 web viewer. Real Fire tablets have a far newer one, so this fills in the one thing it lacks.
const FILL = `if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function (...k) { while (this.lastChild) this.lastChild.remove(); this.append(...k); };`;

async function makeASong() {
  step('Start a song, and hear it'); check(await screenHeld(false), 'the screen may sleep while nothing plays');
  await press('Make your first song'); await press('Add beat', 1); await press('Idea');
  await until('sound reaches the speaker', async () => (await loud()) > 0.01);
  check(await screenHeld(true), 'the screen stays on while it plays');
  await wait(1200); photo('beat');
  await press('Done');
}
async function sing() {
  step('Sing, with the microphone');
  await press('Add voice', 1); await press('My voice', 0, '.sheet'); await press('Add voice', 0, '.sheet'); await press('Sing');
  await tap(/^(While using the app|Allow|ALLOW)$/i);
  await until('it is recording', () => page(() => !!document.querySelector('button.sing.live')));
  await wait(1500); photo('singing');
  await until('it finishes by itself', () => page(() => !document.querySelector('.taping')), 40000);
  await wait(1000); check(await has('Sing again'), 'it kept what it heard');
  await press('Done');
}
async function saveIt() {
  step('Name it, go back with the Back button, and see it on the shelf');
  await press('Save'); await press('Save', 0, '.sheet'); await wait(600);
  sh('input', 'keyevent', 'KEYCODE_BACK'); await until('back on the shelf', () => has('New song'));
  const name = await page(() => document.querySelector('.card-name').innerText); check(name && name !== 'Untitled', `it is called ${name}`);
  check(await screenHeld(false), 'the screen may sleep again');
  return name;
}
async function soundFile(name) {
  step('Keep it as a sound file');
  await press(`More about ${name}`); await press('Share', 0, '.sheet'); await press('Make a recording', 0, '.sheet');
  await until('the recording is made', () => has('Ready. Tap again'), 90000); await press('Save the recording', 0, '.sheet');
  await wait(1500); photo('save-or-send'); await tap(/^Save on this device$/);
  if (mode === 'oldest') await tap(/^ALLOW$/i);
  const at = '/sdcard/Music/Music\\ Maker'; await until('the file is in the Music folder', () => /\.wav/.test(sh(`ls ${at}`)) && !/pending/.test(sh(`ls -a ${at}`)));
  console.log(sh(`ls -l ${at}`)); check(+sh(`stat -c %s ${at}/*.wav`).trim() > 500000, 'and it has the whole song in it');
}

async function full() {
  step('First ever start, with no internet'); aeroplane(true); await wait(2000); install(process.env.APK); start(); await connect();
  await send('Page.addScriptToEvaluateOnNewDocument', { source: EARS }); await send('Page.reload'); await until('the shelf', () => has('Make your first song')); await wait(1000); photo('first-start');
  check(!(await has('Put on home screen')) && !(await has('Get the app')), 'it knows it is already an app');
  check(await page(() => document.fonts.check('20px Gabarito')), 'its own typeface is there');
  await makeASong(); await sing(); const name = await saveIt();

  step('Shut it straight after saving, and open it again'); stop(); start(); await connect();
  await until('the song is still there', () => has(name)); photo('reopened');
  check((await page(async () => (await indexedDB.databases()).length)) > 0, 'and so are the recordings');
  await soundFile(name);

  step('Leave while it plays'); await send('Page.addScriptToEvaluateOnNewDocument', { source: EARS }); await send('Page.reload'); await press(`Open ${name}`); await press('Play');
  await until('it plays', async () => (await loud()) > 0.01, 30000); sh('input', 'keyevent', 'KEYCODE_HOME'); await wait(1500); start(); await wait(1200);
  check(!(await has('Stop')), 'the music stopped when you left');
  await wait(600); photo('listen');

  step('Send a link'); await press('Share'); await press('Send a link', 0, '.sheet'); await wait(2500); photo('send');
  check(/ChooserActivity|IntentResolver|ResolverActivity/.test(sh('dumpsys', 'activity', 'activities')), 'Android asks who to send it to'); sh('input', 'keyevent', 'KEYCODE_BACK');

  step('The size of a Fire HD 8'); stop(); sh('wm', 'size', '800x1280'); sh('wm', 'density', '213'); await wait(3000); start(); await connect(); await until('the shelf', () => has('New song')); await wait(1000); photo('tablet-shelf');
  await press('New song'); await wait(2000); photo('tablet-song'); await press('Add beat', 1); await press('Idea'); await wait(1500); photo('tablet-beat');
  sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); sh('settings', 'put', 'system', 'user_rotation', '1'); await wait(2500); photo('tablet-sideways'); check(await has('Stop'), 'turning it sideways does not interrupt');
  sh('settings', 'put', 'system', 'user_rotation', '0'); sh('wm', 'size', 'reset'); sh('wm', 'density', 'reset');
  check(!crashes.length, `nothing went wrong in the page ${crashes.join('\n')}`);

}
async function updates() {
  step('Make a song'); install(process.env.APK); start(); await connect(); await send('Page.addScriptToEvaluateOnNewDocument', { source: EARS }); await send('Page.reload'); await until('the shelf', () => has('Make your first song')); await makeASong(); const name = await saveIt();

  step('Newer files'); stop(); await online();
  start(); await wait(9000); check(!/[0-9a-f]{40}/.test(inside('ls files/web 2>/dev/null')), 'it leaves older files from GitHub alone'); stop();
  install(process.env.OLD_APK); inside('rm -f shared_prefs/files.xml'); start();
  // It asks once each time it's opened, and the device's network or GitHub may not be ready the first time.
  let sha, opened = 1; for (const end = Date.now() + 150000; !sha && Date.now() < end; await wait(1000)) { sha = (/[0-9a-f]{40}/.exec(inside('ls files/web 2>/dev/null')) || [])[0]; if (!sha && Date.now() > end - 150000 + opened * 25000) { opened++; stop(); start(); } }
  console.log(sh('logcat -d -s MusicMaker:I').trim()); if (!sha) throw new Error('Never happened: a pretend old app fetches the newer ones'); console.log(`  ok  a pretend old app fetches the newer ones (opened ${opened} times)`);
  await until('and notes them down', () => inside('cat shared_prefs/files.xml').includes(sha));
  stop(); aeroplane(true); inside(`echo "document.documentElement.dataset.fetched = 1;" >> files/web/${sha}/js/native.js`); start(); await connect();
  await until('it uses them next time, with no internet', () => page(() => document.documentElement.dataset.fetched === '1')); check(await has(name), 'the song is still there');
  step('Newer files that turn out to be broken'); stop(); inside(`echo "throw 1" > files/web/${sha}/js/app.js`); start();
  await until('it goes back to the ones it came with', () => { reopen(); return !inside('ls files/web 2>/dev/null').includes(sha); }, 60000); await connect(); await until('and the song is still there', () => has(name)); stop();
}
async function older() {
  step('Start'); install(process.env.APK); start(); await connect(); await send('Page.addScriptToEvaluateOnNewDocument', { source: FILL + EARS }); await send('Page.reload'); await until('the shelf', () => has('Make your first song'));
  crashes.length = 0; // the very first page opened before the gap was filled, so it's bound to have complained
  await makeASong(); await sing(); await soundFile(await saveIt()); check(!crashes.length, `nothing went wrong in the page ${crashes.join('\n')}`);
}
async function oldest() { // this test device's web viewer is from 2018, too old for the page itself, so this only tries the app around it
  step('A web viewer that is too old'); install(process.env.APK); start(); await wait(14000); photo('too-old'); sh('uiautomator dump /sdcard/w.xml'); check(sh('cat /sdcard/w.xml').includes('too old for Music Maker'), 'it says so'); stop();
  step('The microphone'); start(); await connect(); await send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('DOMContentLoaded', () => document.querySelector('#app').append('hello'))` }); await send('Page.reload'); await wait(1500);
  await page(() => { window.mic = 'asking'; navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { window.mic = s.getAudioTracks()[0].readyState; }, e => { window.mic = e.name; }); });
  await tap(/^ALLOW$/i); await until('it opens', () => page(() => window.mic === 'live'));
  step('Keeping a file'); await page(() => { MusicMakerApp.fileStart('Test song.wav', 'audio/wav'); for (let i = 0; i < 4; i++) MusicMakerApp.filePiece(btoa('x'.repeat(196608))); MusicMakerApp.fileDone(); });
  await wait(1200); photo('save-or-send'); await tap(/^Save on this device$/); await tap(/^ALLOW$/i); await until('the file is in the Music folder', () => +sh('stat -c %s /sdcard/Music/Music\\ Maker/Test\\ song.wav').trim() === 786432);
}
try { await { full, updates, older, oldest }[mode](); if (wrong.length) throw new Error(`Not right: ${wrong.join('; ')}`); console.log('\nAll good.'); process.exit(0); } catch (e) {
  console.error(`\n${e.stack}\n${crashes.join('\n')}`); try { photo('failed'); console.error(`A small photo, as base64: ${execFileSync('convert', [`${OUT}/${mode}-failed.png`, '-resize', '300x', '-quality', '50', 'jpg:-']).toString('base64')}`); } catch { /* no screen, or nothing to shrink it with */ } console.error(sh('logcat -d -s MusicMaker:I')); console.error(sh('logcat -d -b crash')); console.error(sh('logcat -d -b events -t 4000').split('\n').filter(l => l.includes(APP)).slice(-15).join('\n')); console.error(sh('logcat -d -t 400 *:W').split('\n').filter(l => /musicmaker|MusicMaker|chromium|AndroidRuntime/i.test(l)).slice(-60).join('\n')); process.exit(1);
}
