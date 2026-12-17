// Sons placeholder : de simples bips WebAudio, à remplacer par de vrais sons plus tard.
// Sur iPhone, l'audio ne peut démarrer qu'après un premier tap : unlock() est appelé à chaque tap.
let ctx = null;
let on = true;

const SOUNDS = {
  burn: [300, 0.06, 'triangle'],
  hit: [180, 0.08, 'square'],
  hurt: [90, 0.15, 'sawtooth'],
  ret: [880, 0.08, 'sine'],
  block: [440, 0.05, 'sine'],
  lost: [140, 0.1, 'triangle'],
  win: [660, 0.3, 'sine'],
  lose: [110, 0.4, 'sawtooth'],
  click: [520, 0.03, 'sine'],
};

export function setOn(v) {
  on = v;
}

export function unlock() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function play(name, delay = 0) {
  if (!on || !ctx || !SOUNDS[name]) return;
  const [freq, dur, type] = SOUNDS[name];
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}
