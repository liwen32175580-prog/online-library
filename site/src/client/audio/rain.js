export const RAIN_TRACKS = [
  { name: 'rain', gain: .55, min: 19, max: 31 },
  { name: 'rain-drops', gain: .74, min: 19, max: 32 },
  { name: 'rain-heavy', gain: 1, min: 13, max: 20 },
];

const FADE_SECONDS = 3;
const LOOKAHEAD_SECONDS = 150;

export function playRain(context, output, tracks) {
  const playing = new Map();
  let nextStart = context.currentTime + .05;
  let previous;
  let remaining = tracks.slice(0, 1);

  function schedule() {
    nextStart = Math.max(nextStart, context.currentTime + .05);
    while (nextStart < context.currentTime + LOOKAHEAD_SECONDS) {
      if (!remaining.length) {
        const alternatives = tracks.filter((track) => track !== previous);
        if (Math.random() < .5) alternatives.reverse();
        remaining = [...alternatives, previous];
      }
      const track = remaining.shift();
      const duration = Math.min(track.buffer.duration, track.min + Math.random() * (track.max - track.min));
      const fade = Math.min(FADE_SECONDS, duration / 4);
      const offset = Math.random() * (track.buffer.duration - duration);
      const end = nextStart + duration;
      const clip = context.createBufferSource();
      const blend = context.createGain();
      clip.buffer = track.buffer;
      clip.connect(blend).connect(output);
      blend.gain.setValueAtTime(0, nextStart);
      blend.gain.linearRampToValueAtTime(track.gain, nextStart + fade);
      blend.gain.setValueAtTime(track.gain, end - fade);
      blend.gain.linearRampToValueAtTime(0, end);
      playing.set(clip, blend);
      clip.onended = () => {
        clip.disconnect();
        blend.disconnect();
        playing.delete(clip);
      };
      clip.start(nextStart, offset, duration);
      nextStart = end - fade;
      previous = track;
    }
  }

  schedule();
  const timer = setInterval(schedule, 30_000);
  return () => {
    clearInterval(timer);
    for (const [clip, blend] of playing) {
      clip.onended = null;
      clip.stop();
      clip.disconnect();
      blend.disconnect();
    }
    playing.clear();
  };
}
