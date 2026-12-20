// Every sound on the site is made live with WebAudio: no audio files to load.
let ctx = null, out = null, noise = null, on = false;
let whine = null, amb = null;

function noiseBuffer() {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
const now = () => ctx.currentTime;
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function src(type = 'noise') { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; return s; }
function osc(type, f) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function filt(type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function gain(v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }
const ok = () => ctx && on;

export const Sound = {
  get on() { return on; },
  init(withSound) {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      noise = noiseBuffer();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      out = gain(0); out.connect(comp); comp.connect(ctx.destination);
      startAmbient(); startWhine();
    }
    this.set(withSound);
  },
  set(v) {
    on = !!v; if (!ctx) return;
    if (on && ctx.state !== 'running') ctx.resume();
    out.gain.setTargetAtTime(on ? 0.9 : 0, now(), 0.08);
  },
  // drum whine follows how fast the drum spins (0..1)
  spin(v) {
    if (!whine) return;
    const t = now();
    whine.o1.frequency.setTargetAtTime(70 + v * 820, t, 0.08);
    whine.o2.frequency.setTargetAtTime(141 + v * 1650, t, 0.08);
    whine.g.gain.setTargetAtTime(v * 0.05, t, 0.1);
  },
  tick() {
    if (!ok()) return; const t = now();
    const o = osc('sine', 2900), g = gain(); env(g, t, 0.002, 0.08, 0.05); chain(o, g, out); o.start(t); o.stop(t + 0.08);
    const n = src(), b = filt('bandpass', 7000, 3), g2 = gain(); env(g2, t, 0.001, 0.05, 0.025); chain(n, b, g2, out); n.start(t); n.stop(t + 0.05);
  },
  beep(f = 880, d = 0.12) {
    if (!ok()) return; const t = now();
    const o = osc('square', f), lp = filt('lowpass', 3000), g = gain(); env(g, t, 0.005, 0.12, d); chain(o, lp, g, out); o.start(t); o.stop(t + d + 0.05);
  },
  whoosh(dur = 0.7, level = 0.22) {
    if (!ok()) return; const t = now();
    const n = src(), b = filt('bandpass', 300, 1.4), g = gain();
    n.playbackRate.value = 0.8 + Math.random() * 0.4;
    b.frequency.setValueAtTime(250, t); b.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.55); b.frequency.exponentialRampToValueAtTime(500, t + dur);
    env(g, t, dur * 0.5, level, dur * 0.5); chain(n, b, g, out); n.start(t); n.stop(t + dur + 0.05);
  },
  hit(level = 0.9) {
    if (!ok()) return; const t = now();
    const o = osc('sine', 140), g = gain(); o.frequency.exponentialRampToValueAtTime(38, t + 0.45); env(g, t, 0.004, level, 0.55); chain(o, g, out); o.start(t); o.stop(t + 0.7);
    const n = src(), lp = filt('lowpass', 1800), g2 = gain(); env(g2, t, 0.002, level * 0.5, 0.18); chain(n, lp, g2, out); n.start(t); n.stop(t + 0.25);
    this.clang(level * 0.35);
  },
  clang(level = 0.3) {
    if (!ok()) return; const t = now();
    for (const [f, d] of [[523, 1.1], [1187, 0.8], [1873, 0.6], [2711, 0.45], [3517, 0.3]]) {
      const o = osc('sine', f * (0.98 + Math.random() * 0.04)), g = gain(); env(g, t, 0.002, level / 3, d); chain(o, g, out); o.start(t); o.stop(t + d + 0.05);
    }
  },
  hiss(dur = 0.6) {
    if (!ok()) return; const t = now();
    const n = src(), hp = filt('highpass', 2500), g = gain(); env(g, t, 0.03, 0.12, dur); chain(n, hp, g, out); n.start(t); n.stop(t + dur + 0.1);
  },
  open() { this.hiss(0.5); setTimeout(() => this.clang(0.25), 380); },
  crowd(dur = 3) {
    if (!ok()) return; const t = now();
    for (const f of [700, 1300, 2200]) {
      const n = src(), b = filt('bandpass', f, 0.8), g = gain(); n.playbackRate.value = 0.7 + Math.random() * 0.6;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      chain(n, b, g, out); n.start(t); n.stop(t + dur + 0.1);
    }
  },
  rev(dur = 1.6) {
    if (!ok()) return; const t = now();
    const o = osc('sawtooth', 60), o2 = osc('sine', 120), lp = filt('lowpass', 900, 2), g = gain();
    o.frequency.exponentialRampToValueAtTime(520, t + dur * 0.7); o.frequency.exponentialRampToValueAtTime(380, t + dur);
    o2.frequency.exponentialRampToValueAtTime(1040, t + dur * 0.7);
    lp.frequency.exponentialRampToValueAtTime(4000, t + dur * 0.7);
    env(g, t, 0.15, 0.13, dur); o.connect(lp); o2.connect(lp); chain(lp, g, out); o.start(t); o2.start(t); o.stop(t + dur + 0.2); o2.stop(t + dur + 0.2);
  },
  keys(n = 9) { if (!ok()) return; let d = 0; for (let i = 0; i < n; i++) { d += 70 + Math.random() * 110; setTimeout(() => this.tick(), d); } },
  grind(dur = 1.4) {
    if (!ok()) return; const t = now();
    const o = osc('sawtooth', 1800), n = src(), b = filt('bandpass', 3200, 4), g = gain();
    o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2100, t + dur);
    env(g, t, 0.08, 0.05, dur); o.connect(b); n.connect(b); chain(b, g, out); o.start(t); n.start(t); o.stop(t + dur + 0.1); n.stop(t + dur + 0.1);
  },
  zap() {
    if (!ok()) return; const t = now();
    const o = osc('square', 55), g = gain(); env(g, t, 0.005, 0.08, 0.35); chain(o, filt('lowpass', 1200), g, out); o.start(t); o.stop(t + 0.45);
    for (let i = 0; i < 6; i++) setTimeout(() => { if (!ok()) return; const s = now(); const n = src(), h = filt('highpass', 3000), gg = gain(); env(gg, s, 0.001, 0.12, 0.03); chain(n, h, gg, out); n.start(s); n.stop(s + 0.05); }, i * 45 + Math.random() * 40);
  },
  engine(dur = 2) {
    if (!ok()) return; const t = now();
    const o = osc('sawtooth', 38), lfo = osc('sine', 22), lg = gain(0.5), g = gain(), am = gain(0.5);
    lfo.connect(lg); lg.connect(am.gain); o.frequency.linearRampToValueAtTime(55, t + dur);
    env(g, t, 0.2, 0.2, dur); chain(o, am, filt('lowpass', 400), g, out); o.start(t); lfo.start(t); o.stop(t + dur + 0.3); lfo.stop(t + dur + 0.3);
  },
  shutter() { if (!ok()) return; this.tick(); setTimeout(() => this.tick(), 90); this.hiss(0.08); },
  play(name) {
    const m = { keys: () => this.keys(), grind: () => this.grind(), zap: () => this.zap(), rev: () => this.rev(), crowd: () => { this.crowd(3); this.hit(0.6); }, hit: () => this.hit(), engine: () => this.engine(), open: () => this.open(), shutter: () => this.shutter() };
    (m[name] || m.hit)();
  },
};

function startAmbient() {
  const g = gain(0.045), lp = filt('lowpass', 150, 0.7);
  const a = osc('sawtooth', 55), b = osc('sawtooth', 55.35);
  a.connect(lp); b.connect(lp); chain(lp, g, out); a.start(); b.start();
  const n = src(), bp = filt('bandpass', 420, 0.6), g2 = gain(0.018), lfo = osc('sine', 0.07), lg = gain(0.01);
  lfo.connect(lg); lg.connect(g2.gain); chain(n, bp, g2, out); n.start(); lfo.start();
  amb = { g };
}
function startWhine() {
  const o1 = osc('sawtooth', 70), o2 = osc('sine', 141), bp = filt('bandpass', 1200, 0.9), g = gain(0);
  o1.connect(bp); o2.connect(bp); chain(bp, g, out); o1.start(); o2.start();
  whine = { o1, o2, g };
}
