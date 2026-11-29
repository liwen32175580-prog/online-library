import { playRain, RAIN_TRACKS } from './rain.js';

/** Decode local recordings on demand and keep one ambience playing at a time. */
export function createAmbience() {
  let context;
  let stopPlayback;
  let gain;
  let volume = .25;
  let request = 0;
  const tracks = new Map();

  function stop() {
    request++;
    stopPlayback?.();
    stopPlayback = undefined;
  }

  async function load(sound) {
    if (tracks.has(sound)) return tracks.get(sound);
    const response = await fetch(`/audio/${sound}.mp3`);
    if (!response.ok) throw new Error('Unable to load the recording');
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    tracks.set(sound, buffer);
    return buffer;
  }

  function playLoop(buffer) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    source.start();
    return () => { source.stop(); source.disconnect(); };
  }

  return {
    async select(sound) {
      stop();
      const playing = request;
      context ||= new AudioContext();
      await context.resume();
      if (playing !== request) return;
      const rain = sound === 'rain';
      const tracks = rain ? await Promise.all(RAIN_TRACKS.map(async (track) => ({ ...track, buffer: await load(track.name) }))) : await load(sound);
      if (playing !== request) return;
      if (!gain) { gain = context.createGain(); gain.connect(context.destination); }
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.setTargetAtTime(volume, context.currentTime, .08);
      stopPlayback = rain ? playRain(context, gain, tracks) : playLoop(tracks);
    },
    stop,
    setVolume(value) {
      volume = Math.max(0, Math.min(1, value));
      if (stopPlayback) gain.gain.setTargetAtTime(volume, context.currentTime, .08);
    },
    destroy() { stop(); context?.close(); },
  };
}
