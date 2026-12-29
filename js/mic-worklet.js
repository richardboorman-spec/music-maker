// Runs beside the sound: hands over what the microphone hears, stamped with exactly when.
class Ear extends AudioWorkletProcessor {
  constructor() { super(); this.x = new Float32Array(2048); this.n = 0; this.at = 0; }
  process([input]) {
    if (!this.n) this.at = currentTime;
    const c = input[0]; if (c) this.x.set(c, this.n); else this.x.fill(0, this.n, this.n + 128);
    this.n += 128;
    if (this.n >= 2048) { this.port.postMessage({ at: this.at, x: this.x }, [this.x.buffer]); this.x = new Float32Array(2048); this.n = 0; }
    return true;
  }
}
registerProcessor('ear', Ear);
