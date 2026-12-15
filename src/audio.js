/**
 * Procedural Web Audio clay & arcane magic synthesizer.
 * Zero external audio assets; unlocks automatically on first user interaction.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, endFreq, dur, type = 'triangle', gainVal = 0.14, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur = 0.12, gainVal = 0.1, lpFreq = 900, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const size = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(lpFreq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  jump() {
    this.tone(180, 340, 0.13, 'sine', 0.1);
  }

  rasura(stacks = 1) {
    this.tone(420 + stacks * 85, 160, 0.16, 'sawtooth', 0.09);
    this.noise(0.11, 0.09, 1800);
  }

  dash(throughEnemy = false) {
    this.noise(0.14, 0.1, 2200);
    this.tone(280, 560, 0.12, 'triangle', 0.08);
    if (throughEnemy) {
      this.tone(620, 980, 0.16, 'sine', 0.11, 0.05);
    }
  }

  spore(charge) {
    // A plucked note climbs with each stored impulse.
    const note = [330, 392, 440, 523, 587, 660][charge];
    this.tone(note * 0.6, note, 0.15, 'sine', 0.12);
    this.tone(note * 2, note * 1.5, 0.18, 'sine', 0.05, 0.04);
  }

  garden(release) {
    if (release) {
      this.noise(0.44, 0.16, 850);
      this.tone(250, 46, 0.48, 'triangle', 0.24);
    }
    for (const [i, pitch] of [330, 440, 523, 660].entries()) {
      this.tone(pitch, pitch * (release ? 0.5 : 1.5), 0.27, 'sine', 0.085, i * 0.08);
    }
  }

  exile(impact = false) {
    this.tone(310, 95, 0.22, 'triangle', 0.14);
    this.noise(0.16, 0.1, 1100);
    if (impact) {
      this.tone(125, 42, 0.28, 'sawtooth', 0.18, 0.08);
      this.noise(0.22, 0.16, 650, 0.08);
    }
  }

  colapso(detonatedStacks = 0) {
    this.tone(220, 48, 0.45, 'sawtooth', 0.16);
    this.tone(540, 140, 0.38, 'triangle', 0.13, 0.05);
    this.noise(0.32, 0.16, 1200, 0.04);
    if (detonatedStacks > 0) {
      this.tone(680, 1220, 0.25, 'sine', 0.13, 0.12);
    }
  }

  playerHit() {
    this.tone(150, 55, 0.22, 'sawtooth', 0.15);
    this.noise(0.15, 0.12, 700);
  }

  fragment() {
    this.tone(440, 660, 0.18, 'sine', 0.12, 0);
    this.tone(660, 880, 0.22, 'sine', 0.12, 0.11);
    this.tone(880, 1320, 0.34, 'triangle', 0.11, 0.22);
  }

  clayPickup() {
    this.tone(360, 520, 0.1, 'sine', 0.08);
  }

  upgrade() {
    this.tone(280, 420, 0.16, 'triangle', 0.12, 0);
    this.tone(420, 640, 0.22, 'triangle', 0.12, 0.1);
  }

  shellBreak() {
    this.tone(180, 55, 0.42, 'sawtooth', 0.2);
    this.noise(0.35, 0.2, 1600);
    this.tone(720, 320, 0.3, 'triangle', 0.14, 0.07);
  }

  bossSlam() {
    this.tone(110, 34, 0.45, 'sawtooth', 0.22);
    this.noise(0.32, 0.22, 500);
  }

  talk() {
    this.tone(310, 370, 0.09, 'sine', 0.08);
  }

  darkBladesCast() {
    this.tone(140, 58, 0.42, 'sawtooth', 0.16);
    this.tone(520, 880, 0.28, 'triangle', 0.11, 0.04);
    this.noise(0.28, 0.14, 1900, 0.02);
  }

  darkBladesWave(idx = 0) {
    const pitch = 560 + (idx % 4) * 95;
    this.tone(pitch, pitch * 0.42, 0.13, 'sawtooth', 0.085);
    this.noise(0.09, 0.09, 2600);
  }

  darkBladesFinisher() {
    this.tone(180, 38, 0.55, 'sawtooth', 0.22);
    this.tone(740, 190, 0.40, 'triangle', 0.15, 0.03);
    this.noise(0.38, 0.19, 1400, 0.02);
  }
}

export const sfx = new SoundEngine();
