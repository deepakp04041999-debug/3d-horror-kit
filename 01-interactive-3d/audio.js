/* Procedural Web Audio horror soundscape — zero external audio files required. */
export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.active = false;
    this.buzzGain = null;
    this.droneGain = null;
    this.nextBeatAt = 0;
    this.nextDripAt = 0;
    this.nextCreakAt = 0;
    this.noiseBuffer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise for drips, steps, whispers, and static.
    const length = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Sub-bass corridor drone (detuned low oscillators through moving low-pass filter).
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0;
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 115;

    const oscA = this.ctx.createOscillator();
    oscA.type = "sawtooth";
    oscA.frequency.value = 41.2; // Low E1
    const oscB = this.ctx.createOscillator();
    oscB.type = "triangle";
    oscB.frequency.value = 43.1; // Slight beating interval

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoDepth = this.ctx.createGain();
    lfoDepth.gain.value = 42;
    lfo.connect(lfoDepth);
    lfoDepth.connect(droneFilter.frequency);

    oscA.connect(droneFilter);
    oscB.connect(droneFilter);
    droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.master);

    oscA.start();
    oscB.start();
    lfo.start();

    // Fluorescent ballast hum (120Hz + subtle upper harmonic).
    this.buzzGain = this.ctx.createGain();
    this.buzzGain.gain.value = 0.0;
    const buzzFilter = this.ctx.createBiquadFilter();
    buzzFilter.type = "bandpass";
    buzzFilter.frequency.value = 240;
    buzzFilter.Q.value = 4.2;
    const buzzOsc = this.ctx.createOscillator();
    buzzOsc.type = "sawtooth";
    buzzOsc.frequency.value = 60;
    buzzOsc.connect(buzzFilter);
    buzzFilter.connect(this.buzzGain);
    this.buzzGain.connect(this.master);
    buzzOsc.start();

    this.active = true;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(0.16, now, 1.4);
    this.nextBeatAt = now + 0.8;
    this.nextDripAt = now + 3.0;
    this.nextCreakAt = now + 7.5;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.06);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  update(tension, lightFactor) {
    if (!this.active || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;

    // Hum tracks overhead fluorescent power state.
    const buzzTarget = 0.012 + lightFactor * 0.032 + (lightFactor < 0.45 ? 0.03 : 0);
    this.buzzGain.gain.setTargetAtTime(buzzTarget, now, 0.04);

    // Drone intensifies subtly with tension.
    this.droneGain.gain.setTargetAtTime(0.14 + tension * 0.14, now, 0.3);

    // Heartbeat speeds up as tension rises.
    if (tension > 0.16 && now >= this.nextBeatAt) {
      this.playHeartbeat(0.08 + tension * 0.24);
      const interval = Math.max(0.42, 1.25 - tension * 0.82);
      this.nextBeatAt = now + interval;
    }

    // Random ambient water drips.
    if (now >= this.nextDripAt) {
      this.playDrip((Math.random() - 0.5) * 1.4);
      this.nextDripAt = now + 2.6 + Math.random() * 5.2;
    }

    // Distant metallic creaks.
    if (now >= this.nextCreakAt) {
      this.playCreak((Math.random() - 0.5) * 1.6);
      this.nextCreakAt = now + 9.0 + Math.random() * 14.0;
    }
  }

  playHeartbeat(volume = 0.18) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const beat = (offset, freq, gainScale) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.18);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(volume * gainScale, now + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.22);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.25);
    };
    beat(0, 62, 1.0);
    beat(0.18, 52, 0.72);
  }

  playFootstep(sprinting = false) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = sprinting ? 320 : 210;

    const gain = this.ctx.createGain();
    const peak = sprinting ? 0.16 : 0.085;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 1.2, 0.16);
  }

  playClick() {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1850;
    filter.Q.value = 2.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, 0, 0.04);
  }

  playDrip(panValue = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    const startFreq = 980 + Math.random() * 480;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.75, now + 0.065);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    osc.connect(gain);
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, panValue));
      gain.connect(panner);
      panner.connect(this.master);
    } else {
      gain.connect(this.master);
    }
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playCreak(panValue = 0) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(190, now + 1.6);
    filter.Q.value = 18;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    src.connect(filter);
    filter.connect(gain);
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, panValue));
      gain.connect(panner);
      panner.connect(this.master);
    } else {
      gain.connect(this.master);
    }
    src.start(now, Math.random() * 0.4, 1.8);
  }

  playTapePickup() {
    if (!this.ctx || this.muted) return;
    this.playClick();
    const now = this.ctx.currentTime;
    const freqs = [220, 311.13, 415.3]; // Eerie minor/augmented chord
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 1.4);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.06 + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now + idx * 0.06);
      osc.stop(now + 1.7);
    });
  }

  playStinger() {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Sharp dissonant brass/string scrape.
    [138.59, 146.83, 466.16].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 1.25);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = freq * 2.2;
      filter.Q.value = 1.6;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.45);
    });

    // Sub impact boom.
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    sub.connect(subGain);
    subGain.connect(this.master);
    sub.start(now);
    sub.stop(now + 1.15);
  }
}
