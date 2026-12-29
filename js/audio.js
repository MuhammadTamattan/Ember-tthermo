export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone({ type = "sine", freq = 440, endFreq = null, duration = 0.14, gain = 0.08 }) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playSpore(optimal) {
    this._tone({
      type: "triangle",
      freq: optimal ? 520 : 410,
      endFreq: optimal ? 840 : 620,
      duration: 0.12,
      gain: 0.07,
    });
  }

  playDash() {
    this._tone({
      type: "sawtooth",
      freq: 260,
      endFreq: 95,
      duration: 0.18,
      gain: 0.055,
    });
  }

  playHit() {
    this._tone({
      type: "square",
      freq: 190,
      endFreq: 68,
      duration: 0.24,
      gain: 0.07,
    });
  }

  playStart() {
    this._tone({ type: "sine", freq: 330, endFreq: 520, duration: 0.18, gain: 0.07 });
  }

  playGameOver() {
    this._tone({ type: "triangle", freq: 260, endFreq: 75, duration: 0.45, gain: 0.09 });
  }
}
