// Pure Web Audio API procedural sound effects synthesizer for PVC blowgun FPS

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private soundProfile: 'real' | 'digital' = 'real';
  private sampleBuffers = new Map<string, AudioBuffer>();
  private sampleLoadsStarted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSoundProfile(profile: 'real' | 'digital') {
    this.soundProfile = profile;
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.preloadSamples();
  }

  private preloadSamples() {
    if (this.sampleLoadsStarted || !this.ctx) return;
    this.sampleLoadsStarted = true;
    const ctx = this.ctx;
    const files: Record<string, string> = {
      blow: '/ZarabatanaZ/sounds/blow.mp3',
      dry_blow: '/ZarabatanaZ/sounds/dry_blow.mp3',
      lick_fast: '/ZarabatanaZ/sounds/lick_fast.mp3',
    };
    Object.entries(files).forEach(([key, url]) => {
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
        .then((buf) => ctx.decodeAudioData(buf))
        .then((decoded) => {
          this.sampleBuffers.set(key, decoded);
        })
        .catch(() => {
          // Procedural fallback remains active if sample cannot be loaded
        });
    });
  }

  private playSample(key: string, volume = 0.85, playbackRate = 1.0, delaySeconds = 0): boolean {
    const ctx = this.ensureReady();
    if (!ctx) return true; // Muted
    const buffer = this.sampleBuffers.get(key);
    if (!buffer) return false;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime + Math.max(0, delaySeconds));
    return true;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ensureReady(): AudioContext | null {
    if (this.muted) return null;
    this.unlock();
    return this.ctx;
  }

  /** Dry pneumatic blowgun puff ("PHWOOOT!") tuned to PVC pipe length */
  public playBlow(isSniper: boolean, isDouble: boolean) {
    if (
      this.soundProfile === 'real' &&
      this.playSample('blow', isSniper ? 0.95 : 0.84, isSniper ? 0.92 : isDouble ? 1.04 : 1.0)
    ) {
      return;
    }
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (this.soundProfile === 'digital') {
      // Pleasant clean digital air-dart launch (crisp airy whoosh + soft tonal pop, zero mouth sound)
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isSniper ? 1850 : 2300, now);
      bp.frequency.exponentialRampToValueAtTime(isSniper ? 740 : 1050, now + 0.11);
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(isSniper ? 0.28 : 0.22, now + 0.012);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.14);

      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isSniper ? 520 : isDouble ? 680 : 620, now);
      osc.frequency.exponentialRampToValueAtTime(isSniper ? 180 : 260, now + 0.085);
      og.gain.setValueAtTime(0.18, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(og);
      og.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    // 1. Primary air burst through resonant PVC tube bandpass
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    const baseFreq = isSniper ? 980 : isDouble ? 1320 : 1450;
    bandpass.frequency.setValueAtTime(baseFreq * 1.35, now);
    bandpass.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.14);
    bandpass.Q.value = isSniper ? 3.2 : 2.4;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 420;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isSniper ? 0.72 : 0.52, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(isSniper ? 0.24 : 0.18, now + 0.075);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isSniper ? 0.25 : 0.15));

    noise.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.28);

    // 2. Crisp PVC muzzle "pop" transient (deeper resonant punch on 70cm Sniper)
    const popOsc = ctx.createOscillator();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(isSniper ? 260 : 390, now);
    popOsc.frequency.exponentialRampToValueAtTime(isSniper ? 78 : 115, now + (isSniper ? 0.09 : 0.055));

    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(isSniper ? 0.44 : 0.32, now + 0.006);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + (isSniper ? 0.1 : 0.065));

    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.11);

    // 3. Extra sub-air thump on Sniper (70cm pressurized tube resonance)
    if (isSniper) {
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(145, now);
      subOsc.frequency.exponentialRampToValueAtTime(48, now + 0.14);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.28, now + 0.008);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now);
      subOsc.stop(now + 0.16);
    }
  }

  /** Hollow empty tube puff when blowing without a dart */
  public playDryBlow() {
    if (this.soundProfile === 'real' && this.playSample('dry_blow', 0.82, 1.0)) {
      return;
    }
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (this.soundProfile === 'digital') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.06);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(860, now);
    filter.Q.value = 4.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);
  }

  /** Paper cone sliding into PVC breech + light seating click */
  public playReloadInsert() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Paper rustle slide
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.linearRampToValueAtTime(3400, now + 0.18);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.23);

    // PVC tap seat at end of slide
    const tap = ctx.createOscillator();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(520, now + 0.18);
    tap.frequency.exponentialRampToValueAtTime(240, now + 0.23);

    const tapGain = ctx.createGain();
    tapGain.gain.setValueAtTime(0.001, now + 0.18);
    tapGain.gain.linearRampToValueAtTime(0.18, now + 0.185);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    tap.connect(tapGain);
    tapGain.connect(ctx.destination);
    tap.start(now + 0.18);
    tap.stop(now + 0.25);
  }

  /** Target impact: cardboard/wood thwack + crisp chime */
  public playTargetHit(isBullseye: boolean) {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Paper/wood thwack
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isBullseye ? 230 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.09);

    const thwackGain = ctx.createGain();
    thwackGain.gain.setValueAtTime(0.38, now);
    thwackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(thwackGain);
    thwackGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    // 2. Paper puncture snap
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1800;
    hp.Q.value = 1.2;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.07);

    // 3. Score confirmation chime
    const notes = isBullseye ? [659.25, 880, 1174.66] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const bell = ctx.createOscillator();
      bell.type = 'sine';
      const t = now + idx * 0.045;
      bell.frequency.setValueAtTime(freq, t);

      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(isBullseye ? 0.16 : 0.11, t + 0.01);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      bell.connect(bGain);
      bGain.connect(ctx.destination);
      bell.start(t);
      bell.stop(t + 0.26);
    });
  }

  /** Bright collateral / double-hit celebratory chime when 1 dart scores 2 hits */
  public playDoubleHit() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime + 0.035;

    // Rising triumphant arpeggio (G5 -> C6 -> E6 -> G6) with crisp harmonic shimmer
    const notes = [783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.048;

      const osc = ctx.createOscillator();
      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(idx === notes.length - 1 ? 0.19 : 0.14, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (idx === notes.length - 1 ? 0.42 : 0.22));

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });

    // Subtle octave sparkle on the peak note
    const shimmer = ctx.createOscillator();
    shimmer.type = 'sine';
    const peakT = now + 3 * 0.048;
    shimmer.frequency.setValueAtTime(3135.96, peakT);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.001, peakT);
    sGain.gain.linearRampToValueAtTime(0.06, peakT + 0.015);
    sGain.gain.exponentialRampToValueAtTime(0.001, peakT + 0.36);
    shimmer.connect(sGain);
    sGain.connect(ctx.destination);
    shimmer.start(peakT);
    shimmer.stop(peakT + 0.38);
  }

  /** Soft paper cone tap on stone wall/floor */
  public playWallThud() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.055);
  }

  /** Weapon, Porta-Dardos, or dart recovery sound */
  public playPickup(kind: 'weapon' | 'quiver' | 'dart') {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    const freqs =
      kind === 'weapon'
        ? [392, 523.25, 659.25, 783.99]
        : kind === 'quiver'
          ? [440, 587.33, 880]
          : [587.33, 740];

    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = kind === 'dart' ? 'sine' : 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(kind === 'dart' ? 0.09 : 0.14, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  /** Subtle stone footstep */
  public playFootstep() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 480 + Math.random() * 140;
    bp.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.075);
  }

  /** Subtle PVC lift rustle when aiming */
  public playAimShift() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.linearRampToValueAtTime(1750, now + 0.09);
    bp.Q.value = 2.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.11);
  }

  /** Crisp paper sheet pickup / placement rustle */
  public playPaperRustle() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(3800, now + 0.14);
    bp.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.19);
  }

  /** Clean horizontal paper slice/tear sound */
  public playPaperCut() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3100, now);
    hp.frequency.linearRampToValueAtTime(5200, now + 0.13);
    hp.Q.value = 2.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);
  }

  /** Hands rolling and folding a strip into a paper cone dart */
  public playPaperFold() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.17;
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750 + i * 480, t);
      bp.frequency.linearRampToValueAtTime(2900 + i * 350, t + 0.12);
      bp.Q.value = 1.9;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.15);
    }
  }

  /** Soft upward whoosh + chime when crafted dart flies to ammo HUD */
  public playCraftComplete() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [587.33, 880];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /** Subtle athletic jump push-off sound */
  public playJump() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(680, now + 0.08);
    bp.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.11);
  }

  /** Tactile wet saliva-seal / lick-across-paper sound when sealing the rolled dart seam */
  public playDartLickSeal(fast = false) {
    if (this.soundProfile === 'digital') {
      // Pleasant soft digital paper-seal chime (zero wet/saliva texture!)
      const ctx = this.ensureReady();
      if (!ctx) return;
      const start = ctx.currentTime;
      const notes = [660, 880];
      notes.forEach((freq, i) => {
        const t0 = start + i * 0.055;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.06, t0 + 0.06);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.11, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.085);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.095);
      });
      return;
    }
    // Use the crisp short audio (lick_fast.mp3) in both modes without artificial delay so it syncs with the swipe
    if (this.playSample('lick_fast', 0.86, fast ? 1.0 : 0.96, 0)) {
      return;
    }
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Soft wet sweeping brush along the paper edge (saliva moistening texture)
    const wetNoise = ctx.createBufferSource();
    wetNoise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(780, now);
    bp.frequency.exponentialRampToValueAtTime(2450, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(1150, now + 0.28);
    bp.Q.value = 3.2;

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.001, now);
    wetGain.gain.linearRampToValueAtTime(0.14, now + 0.045);
    wetGain.gain.linearRampToValueAtTime(0.11, now + 0.19);
    wetGain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

    wetNoise.connect(bp);
    bp.connect(wetGain);
    wetGain.connect(ctx.destination);
    wetNoise.start(now);
    wetNoise.stop(now + 0.32);

    // 2. Subtle wet saliva pop / lip-seal formants for unmistakable realism
    const formants: [number, number, number, number][] = [
      [0.02, 460, 1080, 0.055],
      [0.14, 920, 480, 0.048],
      [0.22, 620, 1180, 0.036],
    ];
    formants.forEach(([delay, fStart, fEnd, peak]) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const t = now + delay;
      osc.frequency.setValueAtTime(fStart, t);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t + 0.065);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.072);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  /** Wooden latch click + rising discovery chime when opening a supply chest */
  public playChestOpen() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Mechanical brass latch clack
    const latch = ctx.createBufferSource();
    latch.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.Q.value = 2.5;
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.2, now);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    latch.connect(bp);
    bp.connect(lg);
    lg.connect(ctx.destination);
    latch.start(now);
    latch.stop(now + 0.08);

    // 2. Warm rising wooden creak + loot arpeggio
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + 0.06 + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  /** Crisp rubbery latex pop when dart pierces a roaming goofy balloon */
  public playBalloonPop() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    bp.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.11);

    // Quick elastic snap tone
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.065);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.28, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Gritty fabric-and-shoe slide whoosh across stone/concrete floor */
  public playSlide() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Gritty scraping noise sweeping from brisk friction down to a soft settle
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.68);
    bp.Q.value = 1.4;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(680, now + 0.68);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.055);
    gain.gain.setValueAtTime(0.22, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    noise.connect(bp);
    bp.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.75);

    // 2. Subtle low body drop thump as player drops into slide
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(125, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.14);

    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.18, now + 0.015);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    thump.connect(tg);
    tg.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.17);
  }

  /** Crisp tactical countdown tick (and bright rising chime on GO!) */
  public playCountdownTick(isGo: boolean) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 520, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.12);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isGo ? 0.22 : 0.14, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.24 : 0.11));

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isGo ? 0.26 : 0.13));
  }

  /** Crisp whoosh when spinning the Cardboard Karambit around the finger */
  public playKarambitSpin() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.19;
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900 + i * 240, t);
      bp.frequency.exponentialRampToValueAtTime(2400 + i * 320, t + 0.08);
      bp.frequency.exponentialRampToValueAtTime(750, t + 0.16);
      bp.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.18);
    }
  }

  /** Playful cardboard slash swipe */
  public playKarambitSlash() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    bp.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);
  }

  /** Light hollow PVC double-tap when inspecting a weapon's side ammo holder */
  public playHolderTap() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.11].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 410 : 470, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.045);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  /** Subtle UI tick for gamepad/keyboard menu navigation */
  public playMenuNav(isConfirm = false) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = isConfirm ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isConfirm ? 660 : 420, now);
    if (isConfirm) {
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isConfirm ? 0.1 : 0.06, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isConfirm ? 0.09 : 0.045));

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isConfirm ? 0.1 : 0.055));
  }

  /** Crisp electric pop + mechanical shatter when shooting down a flying drone */
  public playDroneDestroy() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Electric downward zap
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.24);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);

    // Metallic burst crackle
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.25);
  }

  /** Subtle breath hold inhale / exhale cue for Sniper scope stabilization ([SHIFT]) */
  public playBreathHold(inhale: boolean) {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(inhale ? 620 : 880, now);
    bp.frequency.exponentialRampToValueAtTime(inhale ? 1120 : 420, now + 0.22);
    bp.Q.value = 2.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(inhale ? 0.08 : 0.11, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.26);
  }

  /** Crisp hollow metallic tin-can "PING / TINK!" when a dart strikes a Conservas can */
  public playCanHit(distanceMeters = 30) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;
    const distAtten = Math.max(0.42, 1 - distanceMeters / 220);

    // Metallic inharmonic tin overtones
    const partials = [
      { freq: 1180 * pitchVar, gain: 0.22 * distAtten, decay: 0.22 },
      { freq: 2140 * pitchVar, gain: 0.18 * distAtten, decay: 0.17 },
      { freq: 3420 * pitchVar, gain: 0.11 * distAtten, decay: 0.11 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.freq, now);
      osc.frequency.exponentialRampToValueAtTime(p.freq * 0.94, now + p.decay);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    }

    // Crisp transient metallic click
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2900 * pitchVar, now);
      hp.Q.value = 3.0;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.16 * distAtten, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.05);
    }
  }

  /** Mechanical cardboard-thwack + steel-stem hinge "CLACK!" when a gallery rail target falls backward */
  public playGalleryTargetKnockdown(distanceMeters = 15) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const distAtten = Math.max(0.42, 1 - distanceMeters / 55);
    const pitchVar = 0.94 + Math.random() * 0.12;

    // 1. Cardboard/wood impact thwack
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(240 * pitchVar, now);
    thud.frequency.exponentialRampToValueAtTime(78, now + 0.09);
    thudGain.gain.setValueAtTime(0.28 * distAtten, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.12);

    // 2. Delayed metallic hinge-stop "CLACK-CLACK" as the stem hits the backstop (~110ms later)
    const clackTime = now + 0.11;
    const clackFreqs = [920 * pitchVar, 1680 * pitchVar];
    for (const f of clackFreqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, clackTime);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, clackTime + 0.085);
      g.gain.setValueAtTime(0.001, clackTime);
      g.gain.linearRampToValueAtTime(0.11 * distAtten, clackTime + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, clackTime + 0.09);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(clackTime);
      osc.stop(clackTime + 0.1);
    }

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 * pitchVar, clackTime);
      bp.Q.value = 2.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18 * distAtten, clackTime);
      ng.gain.exponentialRampToValueAtTime(0.001, clackTime + 0.07);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(clackTime);
      noise.stop(clackTime + 0.08);
    }
  }

  /** Subtle mechanical hinge spring click when a knocked-down gallery target stands back up */
  public playGalleryTargetReset(distanceMeters = 15) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const distAtten = Math.max(0.25, 1 - distanceMeters / 55);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.075);
    g.gain.setValueAtTime(0.09 * distAtten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Crisp celebratory chime when all 15 targets are cleared in Gallery Standard Mode */
  public playGalleryRunComplete() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const dur = idx === notes.length - 1 ? 0.55 : 0.24;

      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      harmonic.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      harmonic.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === notes.length - 1 ? 0.22 : 0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.06, start);
      hGain.gain.exponentialRampToValueAtTime(0.0005, start + dur * 0.7);

      osc.connect(gain);
      harmonic.connect(hGain);
      hGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + dur + 0.02);
      harmonic.stop(start + dur + 0.02);
    });
  }

  /** Subtle hollow tin bounce/clatter when a knocked can hits concrete */
  public playCanClatter(volume = 0.5) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const v = Math.max(0.08, Math.min(1, volume));
    const freq = (860 + Math.random() * 440);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.09);
    g.gain.setValueAtTime(0.08 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Mechanical puff + cardboard pop when a robot fires a dart */
  public playRobotFire(distanceMeters = 10) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const atten = Math.max(0.18, 1 - distanceMeters / 36);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.11);
    g.gain.setValueAtTime(0.14 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /** Dull hollow cardboard thud when a dart hits a robot's armored body (non-target) */
  public playCardboardThud() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.09);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Satisfying cardboard collapse + servo power-down when a robot is defeated */
  public playRobotDestroy(isBoss = false) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isBoss ? 220 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (isBoss ? 0.65 : 0.42));
    g.gain.setValueAtTime(isBoss ? 0.24 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isBoss ? 0.68 : 0.45));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isBoss ? 0.7 : 0.46));

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.25, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.34);
    }
  }

  /** Sharp thump + sting when an enemy dart hits the player (-10 HP) */
  public playPlayerDamage() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /** Bright uplifting chime when collecting a red Health Boost (+20 HP) */
  public playHealthHeal() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  /** Dramatic low warning horn when the 10th Boss Robot enters the arena */
  public playBossAlert() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.32;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, t0);
      osc.frequency.linearRampToValueAtTime(115, t0 + 0.26);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.22, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    }
  }

  /** Fast tactile snap-click + subtle spark crackle when attaching a Quiver (+3) or Drum (+6) */
  public playAttachmentSnap() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Mechanical snap click
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1650, now + 0.032);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.085);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // High crisp spark sizzle burst
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3400, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.12);
    }
  }

  /** Realistic threaded PVC twist/screw sound when screwing a Mouthpiece (Bocal) onto the pipe */
  public playMouthpieceScrew() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Two rhythmic threaded twists + final snug lock-in click
    const twists = [
      { t: 0.02, dur: 0.16, f0: 680, f1: 1120 },
      { t: 0.21, dur: 0.16, f0: 760, f1: 1280 },
    ];
    for (const tw of twists) {
      const t0 = now + tw.t;
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(tw.f0, t0);
        bp.frequency.linearRampToValueAtTime(tw.f1, t0 + tw.dur);
        bp.Q.value = 5.5;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.001, t0);
        ng.gain.linearRampToValueAtTime(0.16, t0 + 0.03);
        ng.gain.exponentialRampToValueAtTime(0.001, t0 + tw.dur);
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        noise.start(t0);
        noise.stop(t0 + tw.dur + 0.02);
      }
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tw.f0 * 0.45, t0);
      osc.frequency.linearRampToValueAtTime(tw.f1 * 0.45, t0 + tw.dur);
      g.gain.setValueAtTime(0.055, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + tw.dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + tw.dur + 0.02);
    }

    // Snug seat-in click at t = 0.40s
    const lockT = now + 0.39;
    const lockOsc = ctx.createOscillator();
    const lockG = ctx.createGain();
    lockOsc.type = 'triangle';
    lockOsc.frequency.setValueAtTime(920, lockT);
    lockOsc.frequency.exponentialRampToValueAtTime(340, lockT + 0.055);
    lockG.gain.setValueAtTime(0.18, lockT);
    lockG.gain.exponentialRampToValueAtTime(0.001, lockT + 0.06);
    lockOsc.connect(lockG);
    lockG.connect(ctx.destination);
    lockOsc.start(lockT);
    lockOsc.stop(lockT + 0.07);
  }

  /** Crisp procedural amber glass bottle shatter sound for future bottle targets */
  public playGlassBreak() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Sharp high-passed glass crack burst
    const burst = ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2600, now);
    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.32, now);
    burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    burst.connect(hp);
    hp.connect(burstGain);
    burstGain.connect(ctx.destination);
    burst.start(now);
    burst.stop(now + 0.18);

    // 2. Cascading high metallic-glass shard tinkles
    const freqs = [3420, 4880, 5610, 6240, 4120, 5290];
    freqs.forEach((f, idx) => {
      const t0 = now + idx * 0.022 + Math.random() * 0.015;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f + Math.random() * 450, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t0 + 0.09);
      g.gain.setValueAtTime(0.09, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.11);
    });
  }

  /** Tactical sonar double-ping when popping a VANT radar balloon */
  public playVantRadarPulse() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pings = [
      { delay: 0, freq: 980, endFreq: 1320, dur: 0.16, gain: 0.16 },
      { delay: 0.14, freq: 1320, endFreq: 1760, dur: 0.22, gain: 0.14 },
    ];
    for (const p of pings) {
      const t0 = now + p.delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, t0);
      osc.frequency.exponentialRampToValueAtTime(p.endFreq, t0 + p.dur);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(p.gain, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + p.dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + p.dur + 0.02);
    }
  }

  /** Procedural aluminum can crack + fizzy gulp sequence (~2.5s) for Brown Capy Energy Drink */
  public playDrinkEnergy() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Metallic tab snap + brief carbonation hiss (0.0s .. 0.35s)
    const snapOsc = ctx.createOscillator();
    const snapG = ctx.createGain();
    snapOsc.type = 'triangle';
    snapOsc.frequency.setValueAtTime(2200, now);
    snapOsc.frequency.exponentialRampToValueAtTime(640, now + 0.045);
    snapG.gain.setValueAtTime(0.18, now);
    snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    snapOsc.connect(snapG);
    snapG.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.06);

    const fizz = ctx.createBufferSource();
    fizz.buffer = this.noiseBuffer;
    const fizzHp = ctx.createBiquadFilter();
    fizzHp.type = 'highpass';
    fizzHp.frequency.setValueAtTime(3400, now + 0.03);
    const fizzG = ctx.createGain();
    fizzG.gain.setValueAtTime(0.001, now + 0.03);
    fizzG.gain.linearRampToValueAtTime(0.11, now + 0.08);
    fizzG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    fizz.connect(fizzHp);
    fizzHp.connect(fizzG);
    fizzG.connect(ctx.destination);
    fizz.start(now + 0.03);
    fizz.stop(now + 0.38);

    // 2. 4 rhythmic liquid gulps from 0.55s to 2.25s
    const gulpTimes = [0.55, 1.02, 1.48, 1.94];
    gulpTimes.forEach((delay, idx) => {
      const t0 = now + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const baseF = 165 + idx * 14;
      osc.frequency.setValueAtTime(baseF, t0);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.95, t0 + 0.09);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.78, t0 + 0.24);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  /** Procedural foil crinkle + 2 crisp chocolate/peanut bites (~1.5s) for POBRICKERS */
  public playEatChocolate() {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Brief foil crinkle (0.0s .. 0.22s)
    const foil = ctx.createBufferSource();
    foil.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, now);
    bp.Q.value = 1.6;
    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, now);
    fg.gain.linearRampToValueAtTime(0.09, now + 0.04);
    fg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    foil.connect(bp);
    bp.connect(fg);
    fg.connect(ctx.destination);
    foil.start(now);
    foil.stop(now + 0.24);

    // 2. Two crisp crunchy chocolate-peanut bites (0.45s and 0.98s)
    for (const delay of [0.45, 0.98]) {
      const t0 = now + delay;
      const crunch = ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1250, t0);
      filt.frequency.exponentialRampToValueAtTime(620, t0 + 0.16);
      filt.Q.value = 1.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.24, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
      crunch.connect(filt);
      filt.connect(g);
      g.connect(ctx.destination);
      crunch.start(t0);
      crunch.stop(t0 + 0.21);
    }
  }

  /** Helper: connects a node to destination with optional stereo panning */
  private connectWithPan(ctx: AudioContext, node: AudioNode, pan: number) {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.88, Math.min(0.88, pan));
      node.connect(panner);
      panner.connect(ctx.destination);
    } else {
      node.connect(ctx.destination);
    }
  }

  /**
   * Spatial Tank Robot movement sound: cardboard caterpillar tread rustle + low mechanical gear whirr.
   * Volume scales smoothly with distance so the player can clearly gauge proximity.
   */
  public playRobotTankTread(distanceMeters: number, pan = 0, isBoss = false) {
    const maxDist = isBoss ? 34 : 26;
    if (distanceMeters > maxDist) return;
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const norm = Math.max(0, 1 - distanceMeters / maxDist);
    const atten = norm * norm * (isBoss ? 1.25 : 1.0);
    if (atten < 0.015) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = Math.min(1.0, atten);
    this.connectWithPan(ctx, master, pan);

    // 1. Cardboard tread scuff / friction rumble (bandpass noise burst)
    const tread = ctx.createBufferSource();
    tread.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isBoss ? 290 : 390, now);
    bp.Q.value = 1.4;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.22, now + 0.035);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    tread.connect(bp);
    bp.connect(tg);
    tg.connect(master);
    tread.start(now, Math.random() * 0.6, 0.21);

    // 2. Mechanical motor gear hum + subtle tread clack
    const motor = ctx.createOscillator();
    motor.type = 'sawtooth';
    const baseFreq = isBoss ? 72 : 108;
    motor.frequency.setValueAtTime(baseFreq, now);
    motor.frequency.linearRampToValueAtTime(baseFreq * 1.12, now + 0.09);
    motor.frequency.linearRampToValueAtTime(baseFreq * 0.96, now + 0.19);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isBoss ? 380 : 540, now);

    const mg = ctx.createGain();
    mg.gain.setValueAtTime(0.001, now);
    mg.gain.linearRampToValueAtTime(0.11, now + 0.03);
    mg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    motor.connect(lp);
    lp.connect(mg);
    mg.connect(master);
    motor.start(now);
    motor.stop(now + 0.21);
  }

  /**
   * Spatial Spider Robot walking sound: crisp leg taps on concrete + subtle servo mechanical click.
   */
  public playRobotSpiderStep(distanceMeters: number, pan = 0) {
    const maxDist = 24;
    if (distanceMeters > maxDist) return;
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const norm = Math.max(0, 1 - distanceMeters / maxDist);
    const atten = norm * norm;
    if (atten < 0.015) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = Math.min(1.0, atten);
    this.connectWithPan(ctx, master, pan);

    // 1. Sharp leg tip tap on concrete floor
    const tap = ctx.createBufferSource();
    tap.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1650 + Math.random() * 450, now);
    hp.Q.value = 2.4;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.24, now + 0.006);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    tap.connect(hp);
    hp.connect(tg);
    tg.connect(master);
    tap.start(now, Math.random() * 0.8, 0.065);

    // 2. Subtle high mechanical servo chirp/click
    const servo = ctx.createOscillator();
    servo.type = 'triangle';
    const sf = 780 + Math.random() * 240;
    servo.frequency.setValueAtTime(sf, now);
    servo.frequency.exponentialRampToValueAtTime(sf * 0.58, now + 0.045);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.095, now + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    servo.connect(sg);
    sg.connect(master);
    servo.start(now);
    servo.stop(now + 0.055);
  }

  /**
   * High-pitched angry robotic screech/chirp played when a robot loses a life
   * (or when the Boss reaches 5/10 HP). Spatialized by distance & stereo pan.
   */
  public playRobotAngryScreech(distanceMeters: number, pan = 0, isBoss = false) {
    const maxDist = isBoss ? 58 : 38;
    if (distanceMeters > maxDist) return;
    const ctx = this.ensureReady();
    if (!ctx) return;

    const norm = Math.max(0.08, 1 - distanceMeters / maxDist);
    const atten = (0.18 + 0.82 * norm * norm) * (isBoss ? 1.15 : 1.0);
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.value = Math.min(1.0, atten);
    this.connectWithPan(ctx, master, pan);

    const dur = isBoss ? 0.62 : 0.36;

    // Carrier high-pitched robotic sawtooth screech
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    if (isBoss) {
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(2450, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.32);
      osc.frequency.exponentialRampToValueAtTime(2700, now + 0.48);
      osc.frequency.exponentialRampToValueAtTime(680, now + dur);
    } else {
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(2850, now + 0.1);
      osc.frequency.exponentialRampToValueAtTime(1220, now + 0.22);
      osc.frequency.exponentialRampToValueAtTime(2600, now + dur);
    }

    // Fast harsh vibrato / FM modulation for unmistakable angry mechanical texture
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.setValueAtTime(isBoss ? 34 : 46, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(isBoss ? 220 : 190, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isBoss ? 1950 : 2300, now);
    bp.Q.value = 2.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isBoss ? 0.32 : 0.24, now + 0.025);
    gain.gain.setValueAtTime(isBoss ? 0.28 : 0.2, now + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(master);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);

    // Extra metallic harmonic screech layer for Boss rage at 5/10 HP
    if (isBoss) {
      const sub = ctx.createOscillator();
      sub.type = 'square';
      sub.frequency.setValueAtTime(420, now);
      sub.frequency.exponentialRampToValueAtTime(980, now + 0.2);
      sub.frequency.exponentialRampToValueAtTime(260, now + dur);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.16, now + 0.04);
      sg.gain.exponentialRampToValueAtTime(0.001, now + dur);
      sub.connect(sg);
      sg.connect(master);
      sub.start(now);
      sub.stop(now + dur + 0.02);
    }
  }
}

