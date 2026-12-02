// All sound is synthesised with WebAudio: no audio files, nothing to load.
// The context is created on the first user gesture (browsers block audio before one),
// so screenshot staging, which never gestures, stays silent.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let drone = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** Call from any user gesture: unlocks audio and starts the quiet ambient drone. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
    if (drone !== null) return;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 55;
    const osc2 = context.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 82.5;
    const gain = context.createGain();
    gain.gain.value = 0.035;
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(master);
    osc.start();
    osc2.start();
    lfo.start();
    drone = { osc, osc2, lfo, gain };
  }

  function tone(type, from, to, seconds, volume, when = 0) {
    if (context === null || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, volume, filterFrom, filterTo, when = 0) {
    if (context === null || muted) return;
    const t0 = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterTo), t0 + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + seconds + 0.02);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    shoot() {
      tone('square', 880, 320, 0.09, 0.12);
    },
    enemyDie() {
      noise(0.18, 0.25, 2400, 300);
      tone('sine', 220, 55, 0.18, 0.22);
    },
    shard() {
      tone('sine', 1180, 1760, 0.12, 0.14);
    },
    graze() {
      tone('sine', 1500, 2100, 0.06, 0.07);
    },
    hit() {
      noise(0.35, 0.35, 3000, 120);
      tone('sawtooth', 160, 40, 0.35, 0.25);
    },
    bomb() {
      noise(0.7, 0.4, 5000, 60);
      tone('sine', 120, 28, 0.7, 0.4);
    },
    waveHorn() {
      tone('triangle', 330, 330, 0.16, 0.18);
      tone('triangle', 495, 495, 0.22, 0.18, 0.16);
    },
    gameOver() {
      tone('triangle', 392, 392, 0.25, 0.2);
      tone('triangle', 311, 311, 0.25, 0.2, 0.25);
      tone('triangle', 233, 220, 0.5, 0.2, 0.5);
    },
  };
}
