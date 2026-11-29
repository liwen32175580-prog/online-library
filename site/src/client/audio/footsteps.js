const SURFACES = {
  stone: { type: 'bandpass', frequency: 1500, q: .9, decay: .07, level: .5, thump: 150, thumpLevel: .3 },
  wood: { type: 'bandpass', frequency: 620, q: .8, decay: .11, level: .45, thump: 105, thumpLevel: .45 },
  grass: { type: 'lowpass', frequency: 850, q: .7, decay: .09, level: .3, thump: 80, thumpLevel: .16 },
};

/** Synthesized footfalls so walking stays audible without shipping recordings. */
export function createFootsteps() {
  let context, gain, noise;
  let volume = .25, enabled = true, muted = false;

  function unlock() {
    context ||= new AudioContext();
    if (!gain) { gain = context.createGain(); gain.gain.value = volume; gain.connect(context.destination); }
    if (context.state === 'suspended') context.resume();
  }

  function noiseBuffer() {
    if (noise) return noise;
    noise = context.createBuffer(1, Math.floor(context.sampleRate * .2), context.sampleRate);
    const data = noise.getChannelData(0);
    for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
    return noise;
  }

  return {
    unlock,
    step(surface) {
      if (!enabled || muted || !context || context.state !== 'running') return;
      const spec = SURFACES[surface] || SURFACES.grass;
      const now = context.currentTime;
      const jitter = .9 + Math.random() * .2;
      const source = context.createBufferSource();
      source.buffer = noiseBuffer();
      const filter = context.createBiquadFilter();
      filter.type = spec.type;
      filter.frequency.value = spec.frequency * jitter;
      filter.Q.value = spec.q;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(spec.level, now + .008);
      envelope.gain.exponentialRampToValueAtTime(.001, now + spec.decay);
      source.connect(filter); filter.connect(envelope); envelope.connect(gain);
      source.start(now); source.stop(now + spec.decay + .02);
      const thump = context.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(spec.thump * jitter, now);
      thump.frequency.exponentialRampToValueAtTime(spec.thump * .55, now + .09);
      const thumpEnvelope = context.createGain();
      thumpEnvelope.gain.setValueAtTime(spec.thumpLevel, now);
      thumpEnvelope.gain.exponentialRampToValueAtTime(.001, now + .1);
      thump.connect(thumpEnvelope); thumpEnvelope.connect(gain);
      thump.start(now); thump.stop(now + .12);
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, value));
      if (gain) gain.gain.setTargetAtTime(volume, context.currentTime, .05);
    },
    setEnabled(value) { enabled = value; },
    setMuted(value) { muted = value; },
    destroy() { context?.close(); },
  };
}
