(function () {
  const TRACKS = {
    call_your_name: { name: '🔥 Call Your Name · 小米儿混音', url: 'music/call_your_name.mp3' },
    rhodes_starlight: { name: '✨ 星海电钢（温暖和弦）' },
    aurora_pad: { name: '🌌 霓虹极光（梦幻氛围）' },
    silent: { name: '🔇 仅保留交互音效（无 BGM）' }
  };

  class StardustAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.delayNode = null;
      this.analyser = null;
      this.freqData = null;
      this.mediaSource = null;

      this.enabled = true;
      this.volume = 0.82;
      this.track = 'call_your_name';
      this.started = false;
      this.bgmTimer = null;
      this.stepIdx = 0;

      // Real-time EDM beat & transient state
      this.beatEnergy = 0;
      this.beatBass = 0;
      this.bassAvg = 0;
      this.kickFlash = 0;
      this.lastKickTime = 0;
      this.synthPulse = 0;
      this.bands = [0.15, 0.2, 0.18, 0.14];

      // HTMLAudioElement for Call Your Name & custom uploaded tracks
      this.customEl = new Audio();
      this.customEl.loop = true;
      this.customEl.preload = 'auto';
      this.customEl.src = TRACKS.call_your_name.url;
      this.customUrl = '';
      this.customName = '';

      this.rhodesChords = [
        { bass: 174.61, notes: [261.63, 329.63, 392.00, 440.00, 523.25] },
        { bass: 196.00, notes: [293.66, 329.63, 392.00, 493.88, 587.33] },
        { bass: 164.81, notes: [246.94, 293.66, 369.99, 392.00, 493.88] },
        { bass: 220.00, notes: [261.63, 329.63, 392.00, 493.88, 523.25] },
        { bass: 146.83, notes: [261.63, 329.63, 349.23, 440.00, 523.25] },
        { bass: 196.00, notes: [246.94, 329.63, 349.23, 440.00, 493.88] },
        { bass: 130.81, notes: [246.94, 293.66, 329.63, 392.00, 493.88] },
        { bass: 196.00, notes: [261.63, 293.66, 392.00, 440.00, 587.33] }
      ];
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? this.volume : 0;

        // Snappy 512-point FFT for punchy EDM kick-drum & vocal detection
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 512;
        this.analyser.smoothingTimeConstant = 0.62;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.82;

        this.warmFilter = this.ctx.createBiquadFilter();
        this.warmFilter.type = 'lowpass';
        this.warmFilter.frequency.value = 2500;

        this.delayNode = this.ctx.createDelay(1.0);
        this.delayNode.delayTime.value = 0.36;
        const feedback = this.ctx.createGain();
        feedback.gain.value = 0.38;
        const delayFilter = this.ctx.createBiquadFilter();
        delayFilter.type = 'lowpass';
        delayFilter.frequency.value = 1650;

        this.bgmGain.connect(this.warmFilter);
        this.warmFilter.connect(this.masterGain);
        this.warmFilter.connect(this.delayNode);
        this.delayNode.connect(delayFilter);
        delayFilter.connect(feedback);
        feedback.connect(this.delayNode);
        delayFilter.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.88;
        this.sfxGain.connect(this.masterGain);

        if (window.location.protocol !== 'file:') {
          try {
            this.mediaSource = this.ctx.createMediaElementSource(this.customEl);
            this.mediaSource.connect(this.masterGain);
          } catch (_) {}
        }
      }

      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    unlock() {
      this.ensureContext();
      if (!this.started && this.enabled) {
        this.started = true;
        this.startBGM();
      } else if (this.enabled && (this.track === 'call_your_name' || this.track === 'custom') && this.customEl.paused) {
        this.customEl.play().catch(() => {});
      }
    }

    isInChorusDrop() {
      if (!this.enabled || this.customEl.paused) return false;
      if (this.track !== 'call_your_name') return false;
      const t = this.customEl.currentTime || 0;
      // Drop #1: 01:02.5 - 01:47.5 | Drop #2: 02:20.0 - 03:19.5
      return (t >= 62.5 && t <= 107.5) || (t >= 140.0 && t <= 199.5);
    }

    jumpToChorusDrop(secondDrop = false) {
      this.ensureContext();
      if (this.track !== 'call_your_name') {
        this.track = 'call_your_name';
        this.stopSynthLoop();
        this.customEl.src = TRACKS.call_your_name.url;
      }
      this.enabled = true;
      this.started = true;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
      }
      try {
        // 62.1s lands right on the snare fill into "I'm crying, missing my lover!!"
        this.customEl.currentTime = secondDrop ? 139.6 : 62.1;
      } catch (_) {}
      this.customEl.volume = this.mediaSource ? 1.0 : this.volume;
      this.customEl.play().catch(() => {});
    }

    cueDropForSupernova() {
      if (!this.enabled) return;
      if (this.track === 'call_your_name' && !this.isInChorusDrop()) {
        const t = this.customEl.currentTime || 0;
        const target = (t > 108 && t < 139.5) ? 139.6 : 62.1;
        try {
          this.customEl.currentTime = target;
        } catch (_) {}
        if (this.customEl.paused) {
          this.customEl.play().catch(() => {});
        }
      }
    }

    getBeatMetrics(dt = 0.016) {
      let targetBass = 0;
      let targetEnergy = 0;
      let kickTriggered = false;

      if (this.enabled && this.analyser && this.freqData) {
        this.analyser.getByteFrequencyData(this.freqData);

        // Kick & Sub-bass (bins 1..7)
        let bassSum = 0;
        for (let i = 1; i <= 7; i++) bassSum += this.freqData[i];
        targetBass = Math.min(1, (bassSum / (7 * 255)) * 1.65);

        // 4 live EQ bands for UI spectrum visualizer
        let b1 = 0, b2 = 0, b3 = 0, b4 = 0;
        for (let i = 1; i <= 6; i++) b1 += this.freqData[i];
        for (let i = 7; i <= 20; i++) b2 += this.freqData[i];
        for (let i = 21; i <= 52; i++) b3 += this.freqData[i];
        for (let i = 53; i <= 105; i++) b4 += this.freqData[i];
        this.bands[0] = Math.min(1, (b1 / (6 * 255)) * 1.45);
        this.bands[1] = Math.min(1, (b2 / (14 * 255)) * 1.55);
        this.bands[2] = Math.min(1, (b3 / (32 * 255)) * 1.75);
        this.bands[3] = Math.min(1, (b4 / (53 * 255)) * 2.1);

        targetEnergy = (this.bands[0] * 0.42 + this.bands[1] * 0.28 + this.bands[2] * 0.2 + this.bands[3] * 0.1);

        // Kick-drum transient onset detector
        const now = performance.now();
        this.bassAvg += (targetBass - this.bassAvg) * Math.min(1, dt * 3.5);
        if (targetBass > 0.36 && (targetBass - this.bassAvg) > 0.105 && (now - this.lastKickTime) > 230) {
          this.lastKickTime = now;
          this.kickFlash = 1.0;
          kickTriggered = true;
        }
      } else if (this.enabled && !this.customEl.paused) {
        // Fallback 128 BPM groove if opened via file:// where MediaElementSource isn't used
        const t = performance.now() / 1000;
        const beatPhase = (t * (128 / 60)) % 1;
        const simKick = Math.pow(1 - beatPhase, 3.2);
        targetBass = 0.25 + simKick * 0.65;
        targetEnergy = 0.3 + simKick * 0.5;
        this.bands = [targetBass, 0.35 + simKick * 0.4, 0.4 + Math.sin(t * 7) * 0.2, 0.3 + Math.cos(t * 9) * 0.2];
        if (beatPhase < 0.08 && (performance.now() - this.lastKickTime) > 320) {
          this.lastKickTime = performance.now();
          this.kickFlash = 0.9;
          kickTriggered = true;
        }
      } else {
        this.bands = [0.1, 0.12, 0.1, 0.08];
      }

      this.synthPulse *= Math.pow(0.18, dt);
      this.kickFlash *= Math.pow(0.03, dt);

      const combinedBass = Math.max(targetBass, this.synthPulse * 0.72);
      const combinedEnergy = Math.max(targetEnergy, this.synthPulse * 0.65);

      const smooth = Math.min(1, dt * 14);
      this.beatBass += (combinedBass - this.beatBass) * smooth;
      this.beatEnergy += (combinedEnergy - this.beatEnergy) * smooth;

      return {
        bass: this.beatBass,
        energy: this.beatEnergy,
        kickFlash: this.kickFlash,
        kickTriggered,
        inDrop: this.isInChorusDrop(),
        bands: this.bands,
        currentTime: this.customEl.currentTime || 0,
        duration: this.customEl.duration || 205.8
      };
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val)));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.06);
      }
      this.customEl.volume = this.mediaSource ? 1.0 : (this.enabled ? this.volume : 0);
    }

    setEnabled(flag) {
      this.enabled = !!flag;
      this.ensureContext();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.08);
      }
      this.customEl.volume = this.mediaSource ? 1.0 : (this.enabled ? this.volume : 0);
      if (!this.enabled) {
        this.stopBGM();
      } else {
        this.started = true;
        this.startBGM();
      }
    }

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    }

    setTrack(trackKey) {
      this.track = trackKey;
      if (trackKey !== 'custom' && trackKey !== 'call_your_name') {
        this.customEl.pause();
      }
      if (this.enabled && this.started) {
        this.startBGM();
      }
    }

    setCustomMusic(url, name = '自定义音乐') {
      if (!url) return false;
      this.ensureContext();
      this.customUrl = url;
      this.customName = name;
      this.track = 'custom';
      this.stopSynthLoop();
      if (/^https?:\/\//i.test(url)) {
        this.customEl.crossOrigin = 'anonymous';
      } else {
        this.customEl.removeAttribute('crossorigin');
      }
      this.customEl.src = url;
      this.customEl.volume = this.mediaSource ? 1.0 : (this.enabled ? this.volume : 0);
      this.enabled = true;
      this.started = true;
      this.customEl.play().catch(() => {});
      return true;
    }

    getCurrentTrackLabel() {
      if (this.track === 'custom' && this.customName) {
        return `🎵 ${this.customName}`;
      }
      return (TRACKS[this.track] && TRACKS[this.track].name) || TRACKS.call_your_name.name;
    }

    stopSynthLoop() {
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    stopBGM() {
      this.stopSynthLoop();
      this.customEl.pause();
    }

    startBGM() {
      this.stopSynthLoop();
      if (!this.enabled) return;

      if (this.track === 'silent') {
        this.customEl.pause();
        return;
      }

      if (this.track === 'call_your_name') {
        this.ensureContext();
        this.customEl.removeAttribute('crossorigin');
        if (!this.customEl.src || !this.customEl.src.includes('call_your_name.mp3')) {
          this.customEl.src = TRACKS.call_your_name.url;
        }
        this.customEl.volume = this.mediaSource ? 1.0 : this.volume;
        this.customEl.play().catch(() => {});
        return;
      }

      if (this.track === 'custom' && this.customUrl) {
        this.ensureContext();
        if (this.customEl.src !== this.customUrl && !this.customEl.src.endsWith(this.customUrl)) {
          this.customEl.src = this.customUrl;
        }
        this.customEl.volume = this.mediaSource ? 1.0 : this.volume;
        this.customEl.play().catch(() => {});
        return;
      }

      this.customEl.pause();
      this.ensureContext();
      if (!this.ctx) return;

      const tick = () => {
        if (!this.enabled || this.track === 'custom' || this.track === 'call_your_name' || this.track === 'silent') return;
        const chord = this.rhodesChords[this.stepIdx % this.rhodesChords.length];
        this.stepIdx++;
        this.synthPulse = 0.85;

        if (this.track === 'aurora_pad') {
          this.playWarmPad(chord.bass, 3.6, 0.095);
          chord.notes.slice(0, 4).forEach((f, idx) => {
            this.playWarmPad(f, 3.4, 0.038, idx * 0.14);
          });
          this.bgmTimer = setTimeout(tick, 3100);
        } else {
          this.playSoftKick(chord.bass * 0.5);
          this.playWarmPad(chord.bass, 2.8, 0.08);
          chord.notes.forEach((f, idx) => {
            this.playRhodesNote(f, 2.2, 0.048, idx * 0.15);
          });
          const topNote = chord.notes[chord.notes.length - 1] * 2;
          this.playRhodesNote(topNote, 1.8, 0.025, 1.3);
          this.bgmTimer = setTimeout(tick, 2750);
        }
      };

      tick();
    }

    playSoftKick(freq = 75) {
      if (!this.ctx || !this.bgmGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.max(60, freq * 1.6), now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    playRhodesNote(freq, duration = 2.0, volume = 0.045, delay = 0) {
      if (!this.ctx || !this.bgmGain) return;
      const now = this.ctx.currentTime + delay;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc2.detune.setValueAtTime(3.5, now);

      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.18, now);
      g2.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(this.bgmGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.08);
      osc2.stop(now + duration + 0.08);
    }

    playWarmPad(freq, duration = 3.2, volume = 0.05, delay = 0) {
      if (!this.ctx || !this.bgmGain) return;
      const now = this.ctx.currentTime + delay;

      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(freq, now);
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(freq, now);
      oscB.detune.setValueAtTime(-7, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.75);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      oscA.connect(gain);
      oscB.connect(gain);
      gain.connect(this.bgmGain);

      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + duration + 0.1);
      oscB.stop(now + duration + 0.1);
    }

    playSfxBell(freq, duration = 1.0, volume = 0.048, delay = 0) {
      if (!this.enabled || !this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }

    playDigitChime(digit) {
      this.unlock();
      this.synthPulse = 0.75;
      const map = { 4: 440, 3: 493.88, 2: 587.33, 1: 659.25 };
      const f = map[digit] || 523.25;
      this.playSfxBell(f, 0.75, 0.048, 0);
      this.playSfxBell(f * 1.5, 0.95, 0.032, 0.06);
    }

    playShimmerChord() {
      this.unlock();
      this.synthPulse = 0.95;
      [392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
        this.playSfxBell(f, 1.4, 0.036, i * 0.055);
      });
    }

    playCoreIgnite() {
      this.unlock();
      this.synthPulse = 1.0;
      this.playSfxBell(587.33, 0.85, 0.045, 0);
      this.playSfxBell(880.0, 1.1, 0.04, 0.07);
      this.playSfxBell(1174.66, 1.3, 0.032, 0.14);
    }

    playFireworkBurst() {
      this.unlock();
      this.synthPulse = 1.0;
      if (!this.enabled || !this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.75;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.6);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(860, now);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.7);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      noise.start(now);

      this.playShimmerChord();
    }

    playFlip() {
      this.unlock();
      this.playSfxBell(659.25, 0.4, 0.03, 0);
      this.playSfxBell(880.0, 0.55, 0.026, 0.05);
    }
  }

  window.StardustAudio = StardustAudio;
})();
