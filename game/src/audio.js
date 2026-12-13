// audio.js — pasar malam sound, all synthesised: gamelan-ish pentatonic
// plucks for targets, a wooden knock for bumpers, crowd noise for jackpots,
// and a slow night-market loop under it all. No audio files, no network.
export function createAudio() {
  let ac = null, master = null, muted = false, musicTimer = null, step = 0;
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880]; // C pentatonic-ish

  function ensure() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    } catch { return false; }
    return true;
  }
  function tone(freq, dur = 0.18, type = 'sine', gain = 0.22, slide = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
    // A quiet octave above gives the pluck its gamelan shimmer.
    const o2 = ac.createOscillator(), g2 = ac.createGain();
    o2.type = 'sine'; o2.frequency.value = freq * 2.01;
    g2.gain.setValueAtTime(gain * 0.35, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.6);
    o2.connect(g2).connect(master); o2.start(t); o2.stop(t + dur);
  }
  function noise(dur = 0.4, gain = 0.16, freq = 900) {
    if (!ac || muted) return;
    const t = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
    const g = ac.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(master); src.start(t);
  }
  const arp = (notes, gap = 90, gain = 0.22) =>
    notes.forEach((n, i) => setTimeout(() => tone(SCALE[n % SCALE.length], 0.35, 'triangle', gain), i * gap));

  return {
    unlock() { if (ensure()) this.music(); },
    toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    flipper() { tone(180, 0.07, 'square', 0.10, -90); },
    launch(power) { tone(220 + power * 500, 0.35, 'sawtooth', 0.10, 500); noise(0.25, 0.06, 1600); },
    bumper(i) { tone(SCALE[4 + i] * 1.5, 0.22, 'triangle', 0.26); noise(0.06, 0.10, 2400); },
    target() { tone(SCALE[3 + Math.floor(Math.random() * 4)], 0.3, 'triangle', 0.24); },
    stall() { arp([2, 4, 6], 70, 0.2); },
    lane() { tone(988, 0.16, 'sine', 0.16); },
    ramp() { arp([0, 2, 4, 6, 8], 55, 0.18); },
    drop() { tone(392, 0.25, 'square', 0.12, -160); },
    sling() { tone(150, 0.1, 'square', 0.18, -60); },
    drain() { tone(330, 0.7, 'triangle', 0.2, -240); },
    skill() { arp([4, 6, 8, 9], 80, 0.24); },
    mission() { arp([0, 2, 4, 7, 9], 95, 0.24); noise(0.6, 0.08, 1100); },
    multiball() { arp([0, 4, 7, 4, 9, 7, 9], 85, 0.26); noise(1.1, 0.14, 1000); },
    jackpot() { arp([9, 7, 9, 7, 9, 6, 9], 75, 0.28); noise(1.6, 0.2, 1200); },
    extra() { arp([6, 8, 9], 110, 0.24); },
    music() {
      if (!ac || musicTimer) return;
      // A slow colotomic loop: low gong, then wandering metallophone notes.
      musicTimer = setInterval(() => {
        if (muted || document.hidden) return;
        step += 1;
        if (step % 8 === 0) tone(98, 1.6, 'sine', 0.16);
        if (step % 2 === 0) tone(SCALE[[0, 2, 4, 2, 5, 4, 2, 1][(step / 2) % 8]], 0.5, 'triangle', 0.055);
      }, 340);
    },
  };
}
