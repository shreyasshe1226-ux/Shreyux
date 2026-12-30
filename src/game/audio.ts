// Pure Web Audio procedural synthesizer for Dr. Doom Arena powers and hero SFX

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Retry on next touch
      });
    }
  }

  public haptic(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Unsupported
      }
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, volume: number, freq = 600): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(90, this.ctx.currentTime + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
  }

  public playStart(): void {
    this.unlock();
    this.playTone(196, 220, 0.14, 'sawtooth', 0.08, 0);
    this.playTone(293.66, 293.66, 0.16, 'triangle', 0.11, 0.08);
    this.playTone(392, 440, 0.26, 'triangle', 0.12, 0.16);
    this.haptic(16);
  }

  public playBlast(): void {
    this.playTone(680, 220, 0.11, 'sawtooth', 0.07);
    this.playTone(420, 140, 0.12, 'triangle', 0.08, 0.01);
    this.haptic(8);
  }

  public playTakeoff(): void {
    this.playTone(190, 520, 0.2, 'triangle', 0.1);
    this.playNoiseBurst(0.18, 0.08, 1200);
    this.haptic(14);
  }

  public playLand(): void {
    this.playTone(180, 62, 0.18, 'triangle', 0.12);
    this.playNoiseBurst(0.14, 0.09, 340);
    this.haptic(18);
  }

  public playEarthSlam(): void {
    this.playTone(145, 38, 0.36, 'sawtooth', 0.14);
    this.playTone(92, 34, 0.42, 'sine', 0.18);
    this.playNoiseBurst(0.32, 0.18, 420);
    this.haptic([28, 20, 38]);
  }

  public playHit(heavy = false): void {
    this.playTone(heavy ? 180 : 280, heavy ? 55 : 110, heavy ? 0.16 : 0.09, 'square', 0.06);
    this.haptic(heavy ? 16 : 6);
  }

  public playShieldClang(): void {
    this.playTone(1180, 740, 0.12, 'triangle', 0.09);
    this.playTone(1560, 1020, 0.09, 'sine', 0.05, 0.02);
  }

  public playThunder(): void {
    this.playTone(460, 82, 0.28, 'sawtooth', 0.09);
    this.playNoiseBurst(0.28, 0.16, 1600);
    this.haptic(20);
  }

  public playHeroDefeat(combo: number): void {
    const lift = Math.min(combo, 6) * 26;
    this.playTone(261.63 + lift, 392 + lift, 0.14, 'triangle', 0.11, 0);
    this.playTone(523.25 + lift, 659.25 + lift, 0.22, 'sine', 0.12, 0.08);
    this.haptic([18, 22, 22]);
  }

  public playPlayerHurt(): void {
    this.playTone(190, 68, 0.22, 'sawtooth', 0.1);
    this.playNoiseBurst(0.14, 0.1, 480);
    this.haptic([35, 25, 35]);
  }

  public playWaveClear(): void {
    this.playTone(392, 392, 0.1, 'triangle', 0.1, 0);
    this.playTone(493.88, 493.88, 0.1, 'triangle', 0.1, 0.09);
    this.playTone(587.33, 587.33, 0.12, 'triangle', 0.1, 0.18);
    this.playTone(783.99, 783.99, 0.3, 'sine', 0.12, 0.27);
  }

  public playGameOver(): void {
    this.playTone(293.66, 261.63, 0.22, 'triangle', 0.1, 0);
    this.playTone(220, 174.61, 0.26, 'triangle', 0.1, 0.18);
    this.playTone(164.81, 110, 0.44, 'sawtooth', 0.09, 0.36);
  }
}
