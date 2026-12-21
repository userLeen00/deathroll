// Real recordings only: the robot from the team's phone videos, CC0 effects, and the music.
// Packed by tools/make-sounds.py into two files; sfx.json says where each sound sits inside sfx.m4a.
import AT from './sfx.json';

let ctx = null, out = null, fx = null, music = null, tone = null, on = false, sfx = null, theme = null, drum = null, playing = null, duck = 1, mood = 'calm', ready = null;
const DROP = 4.62, BAR20 = 50.526;            // where the beat lands inside theme.m4a, and 20 bars at 95 bpm
const MOOD = {calm: [0.26, 1000], fight: [0.42, 6500], count: [0.8, 18000]};
const files = ['sfx', 'theme'].map(n => fetch(`assets/audio/${n}.m4a`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).catch(() => null));
const now = () => ctx.currentTime;
const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
const last = {};

function shot(name, vol = 1, {rate = 1, pan = 0, at = 0, every = 0} = {}) {
  if (!on || !sfx || ctx.state !== 'running') return;
  if (every && performance.now() - (last[name] || -1e9) < every) return; last[name] = performance.now();
  const s = ctx.createBufferSource(), g = gain(vol), p = ctx.createStereoPanner(); s.buffer = sfx; s.playbackRate.value = rate; p.pan.value = pan;
  s.connect(g); g.connect(p); p.connect(fx); s.start(now() + at, AT[name][0], AT[name][1]);
}
// the spinning drum, turned into a loop without a seam
function drumLoop() {
  const [o, d] = AT.drum, sr = sfx.sampleRate, x = Math.floor(0.35 * sr), n = Math.floor(d * sr) - x, b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const src = sfx.getChannelData(Math.min(c, sfx.numberOfChannels - 1)), a = Math.floor(o * sr), t = b.getChannelData(c);
    for (let i = 0; i < n; i++) t[i] = i < x ? src[a + i] * (i / x) + src[a + n + i] * (1 - i / x) : src[a + i];
  }
  const s = ctx.createBufferSource(), g = gain(0); s.buffer = b; s.loop = true; s.connect(g); g.connect(fx); s.start(); return {s, g};
}
function level() { const [v, f] = MOOD[mood]; if (!ctx) return; music.gain.setTargetAtTime(v * duck, now(), duck < 1 ? 0.12 : 0.9); tone.frequency.setTargetAtTime(f, now(), 0.7); }
function startTheme(offset) {
  if (!theme) return; try { playing?.stop(); } catch {}
  playing = ctx.createBufferSource(); playing.buffer = theme; playing.loop = true; playing.loopStart = DROP; playing.loopEnd = Math.min(DROP + BAR20, theme.duration); playing.connect(tone); playing.start(now(), offset);
}

export const Sound = {
  get on() { return on; },
  // resolves when everything is decoded (or straight away when the visitor wants silence)
  init(want) {
    if (!ctx && want) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = 0.002; lim.release.value = 0.22;
      out = gain(0); fx = gain(0.95); music = gain(0); tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 850;
      tone.connect(music); music.connect(out); fx.connect(out); out.connect(lim); 
      // the limiter adds its own make-up gain, so bring it back down; the last curve rounds off any peak that still gets through
      const trim = gain(0.6), soft = ctx.createWaveShaper(); soft.curve = Float32Array.from({length: 2049}, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.32 * Math.tanh((a - 0.6) / 0.32)); });
      lim.connect(trim); trim.connect(soft); soft.connect(ctx.destination);
      ready = Promise.all(files.map(f => f.then(b => b && new Promise(r => ctx.decodeAudioData(b, r, () => r(null)))))).then(([a, b]) => { sfx = a; theme = b; if (sfx) drum = drumLoop(); });
    }
    this.set(want); return want ? ready : Promise.resolve();
  },
  set(v) {
    on = !!v; if (!ctx) return;
    if (on && ctx.state !== 'running') ctx.resume();
    out.gain.setTargetAtTime(on ? 1 : 0, now(), 0.06);
  },
  music(kind) { if (ctx && on && theme && !playing) startTheme(DROP); mood = kind; level(); },
  duck(v) { duck = v ? 0.12 : 1; level(); },
  // the whole countdown, timed to the music: 3, 2, 1 every two beats, FIGHT on the drop
  countdown(beat, fight) {
    if (!on || !ctx) return; mood = 'count'; music.gain.cancelScheduledValues(now()); music.gain.setValueAtTime(0.8, now()); tone.frequency.setValueAtTime(18000, now()); startTheme(DROP - fight);
    for (let i = 0; i < 3; i++) {
      const t = i * beat; shot('lamp', 0.9, {at: t}); shot('slam', 0.75 + i * 0.1, {at: t, rate: 0.82 + i * 0.05}); shot('boom', 0.8, {at: t});
      shot('heart', 0.8, {at: t + beat * 0.5});
    }
    shot('drum', 0.5, {at: beat, rate: 0.62}); shot('drum', 0.75, {at: beat * 2, rate: 0.9}); shot('scrape', 0.6, {at: beat * 2.2});
    shot('strike', 1, {at: fight}); shot('seismic', 1, {at: fight}); shot('leap', 0.95, {at: fight}); shot('boom', 1, {at: fight});
    shot('arena', 0.5, {at: fight + 0.15});
  },
  spin(v) { if (!drum) return; const t = now(); drum.g.gain.setTargetAtTime(v < 0.04 ? 0 : v * 0.2, t, 0.12); drum.s.playbackRate.setTargetAtTime(0.5 + v * 0.62, t, 0.1); },
  tick() { shot('click', 0.5, {every: 60}); },
  whoosh() { shot(Math.random() < 0.5 ? 'whoosh' : 'whoosh2', 0.5, {rate: 0.8 + Math.random() * 0.3, every: 700}); },
  swish() { shot('swish', 0.6, {rate: 0.85 + Math.random() * 0.3, every: 250}); },
  land(i = 0) { shot('metal', 0.42, {rate: 0.7 + Math.random() * 0.12, pan: i % 2 ? -0.4 : 0.4, every: 200}); shot('swish', 0.4, {pan: i % 2 ? 0.4 : -0.4}); },
  title() { shot('slam', 0.4, {rate: 0.7, every: 500}); },
  hit() { shot('strike', 0.95, {every: 500}); shot('seismic', 0.9, {every: 500}); },
  strike() { shot('strike', 0.9, {every: 500}); },
  leap() { shot('leap', 0.8, {every: 900}); },
  power() { shot('arc', 0.35, {rate: 0.9 + Math.random() * 0.2, every: 1200}); },
  heart() { shot('heart', 0.9, {every: 700}); },
  open() { shot('door', 0.75, {every: 500}); },
  close() { shot('slam', 0.4, {rate: 1.05, every: 500}); },
  shutter() { shot('shutter', 0.7, {every: 200}); },
  play(name) {
    const seq = {
      keys: () => { let t = 0; for (let i = 0; i < 16; i++) { t += 0.07 + Math.random() * 0.13; shot('key' + (1 + i % 5), 0.9, {at: t}); } },
      grind: () => shot('lathe', 1), zap: () => { shot('arc', 1); shot('lamp', 0.8, {at: 0.1}); }, crowd: () => { shot('arena', 1); shot('cheer', 0.8, {at: 0.4}); },
      trunk: () => shot('slam', 1), open: () => { this.open(); shot('slam', 0.8, {at: 1.9}); }, tick: () => { shot('click', 1.6); shot('click', 1.6, {at: 0.22}); }, strike: () => this.hit(),
    };
    (seq[name] || seq.strike)();
  },
};
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });
