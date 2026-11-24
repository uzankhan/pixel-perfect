export class GameAudio {
  context: AudioContext | null = null;
  master: GainNode | null = null;
  wind: GainNode | null = null;
  music: GainNode | null = null;
  analyser: AnalyserNode | null = null;
  enabled = true;
  volume = .4;
  async start() {
    if (!this.context) {
      const context = new AudioContext(); this.context = context;
      const master = context.createGain(); this.master = master;
      const limiter = context.createDynamicsCompressor(); limiter.threshold.value = -8;
      limiter.ratio.value = 12; master.connect(limiter);
      this.analyser = context.createAnalyser(); limiter.connect(this.analyser); this.analyser.connect(context.destination);
      master.gain.value = this.enabled ? this.volume : 0;
      const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const values = buffer.getChannelData(0);
      for (let i = 0; i < values.length; i++) values[i] = Math.random() * 2 - 1;
      const source = context.createBufferSource(); source.buffer = buffer; source.loop = true;
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 650;
      const wind = context.createGain(); wind.gain.value = 0; this.wind = wind;
      source.connect(filter); filter.connect(wind); wind.connect(master); source.start();
      const music = context.createGain(); music.gain.value = .022; music.connect(master); this.music = music;
      // A quiet synthesized heroic drone; never presented as a recorded orchestra.
      [110, 164.81, 220, 261.63, 329.63].forEach((frequency, index) => {
        const oscillator = context.createOscillator(); oscillator.type = 'triangle'; oscillator.frequency.value = frequency;
        oscillator.detune.value = index % 2 ? -3 : 3; oscillator.connect(music); oscillator.start();
      });
    }
    if (this.context.state !== 'running') await this.context.resume();
  }
  setEnabled(enabled: boolean) { this.enabled = enabled; this.master?.gain.setTargetAtTime(enabled ? this.volume : 0, this.context?.currentTime ?? 0, .08); }
  setVolume(volume: number) { this.volume = volume; this.setEnabled(this.enabled); }
  update(speed: number, running: boolean) {
    if (!this.context) return;
    this.wind?.gain.setTargetAtTime(running ? Math.min(.55, speed / 550) : .015, this.context.currentTime, .2);
    this.music?.gain.setTargetAtTime(running ? .022 : 0, this.context.currentTime, .2);
  }
  effect(name: string) {
    if (!this.context || !this.master || !this.enabled) return;
    const c = this.context, oscillator = c.createOscillator(), gain = c.createGain();
    oscillator.type = name === 'thwip' ? 'sawtooth' : 'sine';
    oscillator.frequency.setValueAtTime(name === 'thwip' ? 1400 : name === 'ring' ? 660 : 140, c.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(name === 'ring' ? 990 : 65, c.currentTime + .16);
    gain.gain.setValueAtTime(.07, c.currentTime); gain.gain.exponentialRampToValueAtTime(.001, c.currentTime + .23);
    oscillator.connect(gain); gain.connect(this.master); oscillator.start(); oscillator.stop(c.currentTime + .24);
  }
  meters() {
    if (!this.analyser) return { peak: 0, rms: 0 };
    const data = new Float32Array(this.analyser.fftSize); this.analyser.getFloatTimeDomainData(data);
    return { peak: Math.max(...data.map(Math.abs)), rms: Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / data.length) };
  }
  dispose() { void this.context?.close(); this.context = null; }
}