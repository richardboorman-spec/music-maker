// The microphone. Only ever open while the screen says so, and what it hears stays on the device.
const loaded = new WeakMap();
const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* only Safari has this */ } };

/* phones = headphones on. Without them the music comes back in through the microphone, so ask the
   device to take it out again. Everything else that "improves" speech is off: it ruins singing. */
export async function listen(ctx, { phones = false, onlevel = () => {} } = {}) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('no microphone'), { name: 'NotFoundError' });
  session('play-and-record'); let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !phones, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); }
  catch (e) { session('playback'); throw e; }
  const track = stream.getAudioTracks()[0], heard = [], waiting = []; let node, open = true;
  const close = () => { if (!open) return; open = false; stream.getTracks().forEach(t => t.stop()); try { src.disconnect(); node.disconnect(); hush.disconnect(); } catch { /* already gone */ } session('playback'); waiting.splice(0).forEach(w => w.done()); };
  const take = (at, x) => {
    if (!open) return; heard.push({ at, x }); let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); onlevel(top, at);
    const end = at + x.length / ctx.sampleRate; for (let i = waiting.length - 1; i >= 0; i--) if (end >= waiting[i].t) waiting.splice(i, 1)[0].done();
  };
  const src = ctx.createMediaStreamSource(stream), hush = ctx.createGain(); hush.gain.value = 0; hush.connect(ctx.destination);
  try {
    try {
      if (!loaded.has(ctx)) loaded.set(ctx, ctx.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url)));
      await loaded.get(ctx); node = new AudioWorkletNode(ctx, 'ear', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' });
      node.port.onmessage = e => take(e.data.at, e.data.x);
    } catch { // older browsers: less exact, but it works
      loaded.delete(ctx); node = ctx.createScriptProcessor(2048, 1, 1); node.onaudioprocess = e => take(e.playbackTime - 4096 / ctx.sampleRate, Float32Array.from(e.inputBuffer.getChannelData(0)));
    }
    src.connect(node); node.connect(hush); if (ctx.state !== 'running') await ctx.resume();
  } catch (e) { close(); throw e; }
  track.addEventListener('ended', close);
  return {
    close, get open() { return open; },
    // The device's own guess at how long sound takes to go out and come back.
    lag: Math.min(0.55, (ctx.outputLatency || ctx.baseLatency || 0.05) + ((track.getSettings && track.getSettings().latency) || 0.02)),
    until: t => new Promise(done => { const last = heard[heard.length - 1]; if (!open || (last && last.at + last.x.length / ctx.sampleRate >= t)) done(); else { waiting.push({ t, done }); setTimeout(done, Math.max(0, t - ctx.currentTime) * 1000 + 1500); } }),
    grab(from, to) {
      const sr = ctx.sampleRate, out = new Float32Array(Math.max(0, Math.round((to - from) * sr)));
      for (const { at, x } of heard) { const o = Math.round((at - from) * sr); if (o >= out.length || o + x.length <= 0) continue; const a = Math.max(0, -o), b = Math.min(x.length, out.length - o); out.set(x.subarray(a, b), o + a); }
      return out;
    },
  };
}
