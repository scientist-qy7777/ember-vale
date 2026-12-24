// Ember Vale sound: procedural WebAudio only — a soft pentatonic music
// loop, birdsong by day, crickets by night, and little event chimes.
// No audio files, nothing fetched; starts on the first user gesture.

export class ValeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.scheduleMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.12, delay = 0, slide = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // A slow pentatonic wander: plucked notes over a warm pad chord.
  scheduleMusic() {
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const melody = [0, 2, 4, 3, 2, 1, 2, 4, 5, 4, 2, 1, 0, 1, 2, -1];
    const tick = () => {
      if (!this.ctx) return;
      const idx = melody[this.step % melody.length];
      if (idx >= 0) {
        this.tone(scale[idx], 1.6, { type: 'triangle', gain: 0.07 });
        this.tone(scale[idx] * 2, 0.9, { type: 'sine', gain: 0.02 });
      }
      if (this.step % 8 === 0) {
        const root = [130.81, 174.61, 196.0, 146.83][(this.step / 8) % 4 | 0];
        this.tone(root, 4.4, { type: 'sine', gain: 0.05 });
        this.tone(root * 1.5, 4.4, { type: 'sine', gain: 0.03 });
      }
      this.step += 1;
      this.musicTimer = setTimeout(tick, 620);
    };
    tick();
  }

  // Ambience follows the day phase; called a few times a second.
  ambience(phase) {
    if (!this.ctx || this.muted || Math.random() > 0.16) return;
    if (phase === 'day' || phase === 'dawn') {
      const f = 2400 + Math.random() * 1400;
      this.tone(f, 0.16, { gain: 0.025, slide: f * 1.25 });
      this.tone(f * 1.1, 0.13, { gain: 0.02, delay: 0.19, slide: f * 0.9 });
    } else {
      for (let i = 0; i < 3; i++) {
        this.tone(4200, 0.05, { gain: 0.012, delay: i * 0.09 });
      }
    }
  }

  event(kind) {
    if (!this.ctx || this.muted) return;
    if (kind === 'shard') {
      this.tone(1318.5, 0.5, { type: 'triangle', gain: 0.1 });
      this.tone(1975.5, 0.7, { type: 'sine', gain: 0.07, delay: 0.08 });
    } else if (kind === 'beacon') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        this.tone(f, 1.4, { type: 'triangle', gain: 0.1, delay: i * 0.14 }));
      this.tone(130.81, 2.2, { type: 'sine', gain: 0.09 });
    } else if (kind === 'quest') {
      [659.25, 783.99, 1046.5].forEach((f, i) =>
        this.tone(f, 0.9, { type: 'triangle', gain: 0.09, delay: i * 0.11 }));
    } else if (kind === 'talk') {
      this.tone(880, 0.18, { type: 'sine', gain: 0.05, slide: 990 });
    } else if (kind === 'ride') {
      this.tone(392, 0.3, { type: 'triangle', gain: 0.08, slide: 523.25 });
    } else if (kind === 'leave') {
      this.tone(523.25, 0.3, { type: 'triangle', gain: 0.08, slide: 392 });
    } else if (kind === 'festival') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) =>
        this.tone(f, 2.0, { type: 'triangle', gain: 0.1, delay: i * 0.16 }));
    }
  }

  stepSound(running) {
    this.tone(running ? 150 : 120, 0.07, { type: 'sine', gain: 0.015 });
  }
}
