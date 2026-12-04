const CHORDS = [[48, 55, 64], [43, 55, 62], [45, 52, 60], [41, 53, 60]];
const MELODIES = [
  [72, 0, 76, 0, 0, 79, 74, 0],
  [71, 0, 0, 74, 79, 0, 74, 0],
  [69, 0, 72, 0, 0, 76, 0, 72],
  [69, 0, 0, 72, 0, 76, 67, 0],
];
const FANFARES = [
  [72, 76, 79, 76, 79, 84], [74, 78, 81, 78, 81, 86],
  [60, 67, 72, 76, 79, 84], [72, 77, 79, 77, 81, 84],
  [76, 79, 83, 79, 83, 88], [74, 77, 81, 77, 81, 86],
  [72, 79, 76, 79, 84, 79], [72, 76, 79, 84, 86, 88],
  [72, 79, 77, 76, 74, 79], [76, 72, 79, 81, 79, 84],
  [60, 72, 67, 79, 76, 84], [79, 78, 74, 76, 72, 79],
  [81, 76, 83, 79, 86, 88], [72, 74, 79, 83, 86, 96],
];
const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Original, sparse ambient score. One audio graph; nothing is downloaded or rendered per frame. */
export function createSoundscape(initiallyEnabled: boolean, onError: () => void) {
  let enabled = initiallyEnabled;
  let unlocked = false;
  let disposed = false;
  let context: AudioContext | undefined;
  let master: GainNode;
  let music: GainNode;
  let timer = 0;
  let pauseTimer = 0;
  let nextTime = 0;
  let step = 0;
  let reportedError = false;

  function fail() {
    if (!reportedError && !disposed) { reportedError = true; onError(); }
  }
  function voice(hz: number, when: number, duration: number, level: number, pad = false, output = music) {
    const oscillator = context!.createOscillator();
    const envelope = context!.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = hz;
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(level, when + (pad ? 3.5 : 0.025));
    if (pad) envelope.gain.setValueAtTime(level, when + duration - 5);
    envelope.gain.exponentialRampToValueAtTime(0.00001, when + duration);
    oscillator.connect(envelope);
    envelope.connect(output);
    oscillator.start(when);
    oscillator.stop(when + duration + 0.05);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }
  function tick() {
    if (!context || context.state !== 'running') return;
    // Browser throttling must not turn old, missed notes into a sudden burst.
    if (nextTime < context.currentTime) nextTime = context.currentTime + 0.05;
    while (nextTime < context.currentTime + 0.5) {
      const bar = Math.floor(step / 8) % CHORDS.length;
      const beat = step % 8;
      if (beat === 0) {
        for (const note of CHORDS[bar]) voice(frequency(note), nextTime, 17, 0.018, true);
      }
      const note = MELODIES[bar][beat];
      if (note) {
        const hz = frequency(note);
        voice(hz, nextTime, 4.5, 0.065);
        voice(hz * 2, nextTime, 2.4, 0.016);
        voice(hz * 3, nextTime, 1.2, 0.004);
      }
      step++;
      nextTime += 1.8;
    }
  }
  function stopClock() {
    clearInterval(timer);
    timer = 0;
  }
  function startClock() {
    if (timer || !context || context.state !== 'running' || !enabled || document.hidden) return;
    tick();
    timer = window.setInterval(tick, 250);
  }
  function initialize() {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    music = context.createGain();
    music.gain.value = 0.8;
    music.connect(master);

    const reverb = context.createConvolver();
    const impulse = context.createBuffer(2, context.sampleRate * 2, context.sampleRate);
    for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
    }
    reverb.buffer = impulse;
    const wet = context.createGain();
    wet.gain.value = 0.22;
    music.connect(reverb);
    reverb.connect(wet);
    wet.connect(master);

    const wind = context.createBufferSource();
    const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    wind.buffer = noise;
    wind.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 450;
    const breeze = context.createGain();
    breeze.gain.value = 0.014;
    wind.connect(filter);
    filter.connect(breeze);
    breeze.connect(music);
    wind.start();
    nextTime = context.currentTime + 0.1;
    context.onstatechange = () => context?.state === 'running' ? startClock() : stopClock();
  }
  function pause() {
    stopClock();
    clearTimeout(pauseTimer);
    if (!context || context.state !== 'running') return;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(0, context.currentTime, 0.01);
    if (document.hidden) void context.suspend().catch(fail);
    else pauseTimer = window.setTimeout(() => { void context?.suspend().catch(fail); }, 50);
  }
  function sync() {
    if (disposed) return;
    if (!enabled || !unlocked || document.hidden) { pause(); return; }
    try {
      if (!context) initialize();
      clearTimeout(pauseTimer);
      master.gain.cancelScheduledValues(context!.currentTime);
      master.gain.setTargetAtTime(0.5, context!.currentTime, 0.03);
      if (context!.state !== 'running') void context!.resume().catch(fail);
      startClock();
    } catch { fail(); }
  }
  function gesture() { unlocked = true; sync(); }
  window.addEventListener('pointerdown', gesture, true);
  window.addEventListener('keydown', gesture, true);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', sync);

  return {
    setEnabled(value: boolean) { enabled = value; sync(); },
    playEffect(success: boolean) {
      if (!enabled || document.hidden || disposed) return;
      sync();
      if (!context || context.state !== 'running') return;
      const notes = success ? [72, 76, 79] : [67];
      notes.forEach((note, index) => voice(frequency(note), context!.currentTime + index * 0.09, 0.32, 0.12, false, master));
    },
    playCelebration(level: boolean, region: number) {
      if (!enabled || document.hidden || disposed) return;
      sync();
      if (!context || context.state !== 'running') return;
      const notes = FANFARES[region];
      const count = level ? notes.length : 3;
      const now = context.currentTime;
      for (let i = 0; i < count; i++) {
        voice(frequency(notes[i]), now + i * (level ? 0.16 : 0.1), level ? 0.65 : 0.4, 0.10, false, master);
      }
      if (level) {
        for (const note of [48, 55, 60]) voice(frequency(note), now + 0.8, 1.1, 0.035, false, master);
      }
    },
    dispose() {
      disposed = true;
      stopClock();
      clearTimeout(pauseTimer);
      window.removeEventListener('pointerdown', gesture, true);
      window.removeEventListener('keydown', gesture, true);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', sync);
      if (context) {
        context.onstatechange = null;
        void context.close().catch(fail);
      }
    },
  };
}
