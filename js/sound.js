// Plays the music of a channel, exactly the part and with the loop it will have on the Wii
import { cutMusic } from './channel.js';

export class Player {
  constructor(changed) {
    this.changed = changed; // called when it starts or stops
    this.level = 0.36;
    this.now = null;
  }
  wake() {
    this.ctx ??= new AudioContext();
    this.ctx.resume();
    if (!this.gain) {
      this.gain = this.ctx.createGain();
      this.gain.connect(this.ctx.destination);
      this.gain.gain.value = this.level;
    }
  }
  volume(v) {
    this.level = v ** 2;
    if (this.gain) this.gain.gain.value = this.level;
  }
  // S: Channel.music; at: where to begin, in samples of the whole piece
  play(of, S, at = S.from) {
    this.stop(true);
    this.wake();
    const C = cutMusic(S),
      { rate } = S.tune,
      n = C[0].length,
      b = new AudioBuffer({ numberOfChannels: C.length, length: n, sampleRate: Math.max(3000, Math.min(768000, rate)) }),
      node = this.ctx.createBufferSource(),
      fade = this.ctx.createGain();
    C.forEach((d, i) => b.copyToChannel(d, i));
    node.buffer = b;
    if (S.loop) {
      node.loop = true;
      node.loopStart = (S.start - S.from) / rate;
      node.loopEnd = n / rate;
    }
    node.connect(fade).connect(this.gain);
    const from = Math.max(0, Math.min(n - 1, at - S.from));
    node.start(0, from / rate);
    this.now = { of, S, node, fade, from, t0: this.ctx.currentTime };
    node.onended = () => {
      if (this.now?.node !== node) return;
      this.now = null;
      this.changed();
    };
    this.changed();
  }
  // Where the music is, in samples of the whole piece
  get spot() {
    if (!this.now) return null;
    const { S, from, t0 } = this.now,
      n = S.end - S.from,
      a = S.start - S.from,
      at = from + (this.ctx.currentTime - t0) * S.tune.rate;
    return S.from + (S.loop && at >= n ? a + ((at - a) % (n - a)) : Math.min(n, at));
  }
  stop(quiet) {
    if (!this.now) return;
    const { node, fade } = this.now;
    this.now = null;
    fade.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    node.stop(this.ctx.currentTime + 0.15);
    if (!quiet) this.changed();
  }
}
