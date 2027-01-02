/* Inside the Android app. The app is these same files in a small wrapper (see the android folder), and the wrapper
   does the few jobs a browser would normally do: sharing, saving a sound file, keeping the screen on, and colouring
   the strip behind the clock. In an ordinary browser there's no wrapper, and nothing here changes anything. */
const app = window.MusicMakerApp;
export const inApp = !!app;
// Where the website and the app's download live. If either moves, this is the only place to change in the code.
export const HOME = 'https://20013002.github.io/music-maker/';
export const DOWNLOAD = 'https://github.com/20013002/music-maker/releases/latest/download/MusicMaker.apk';

if (app) {
  const give = (name, value) => Object.defineProperty(navigator, name, { value, configurable: true });
  const base64 = blob => new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => fail(r.error); r.readAsDataURL(blob); });
  const PIECE = 3 * 65536; // whole groups of three bytes, so the pieces join up
  give('standalone', true); // already on the home screen
  give('canShare', () => true);
  give('share', async ({ title = '', text = '', url = '', files = [] }) => {
    if (!files.length) return app.sendText(title, [text, url].filter(Boolean).join(' '));
    const [file] = files; app.fileStart(file.name, file.type);
    for (let i = 0; i < file.size; i += PIECE) app.filePiece(await base64(file.slice(i, i + PIECE)));
    app.fileDone();
  });
  give('wakeLock', { async request() { app.keepAwake(true); return { addEventListener() {}, async release() { app.keepAwake(false); } }; } });
  const meta = document.querySelector('meta[name=theme-color]'), paint = () => app.colour(meta.content);
  new MutationObserver(paint).observe(meta, { attributes: true, attributeFilter: ['content'] }); paint();
}
