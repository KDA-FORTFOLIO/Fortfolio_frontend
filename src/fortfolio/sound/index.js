// 효과음: 파일 없이 브라우저 오디오(Web Audio)로 그 자리에서 만들어요. 저작권·용량 걱정이 없어요.
// - 공격 연출: 연출마다 깔리는 배경음(bed) + 맞는 순간의 충격음(impact)
// - 주문: 매수는 "짤랑" 동전이 떨어지는 소리, 매도는 동전이 쏟아져 들어오는 소리
// 휴대폰 브라우저는 사용자가 화면을 누른 뒤에만 소리를 낼 수 있어서, 첫 터치 때 오디오를 깨워 둬요.
// 소리 끄기는 localStorage 'ff.sound' = '0'. 연출 화면의 스피커 버튼이 이 값을 바꿔요.

const KEY = 'ff.sound';
const VOLUME = 0.5;      // 전체 크기. 폭발이 겹쳐도 찢어지지 않게 여유를 둬요
let ctx, master, noiseBuf;
const listeners = new Set();

export const soundOn = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export function setSoundOn(on) {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장 못 해도 이번 화면에서는 적용돼요 */ }
  if (master) master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.03);
  listeners.forEach(f => f(on));
}
export const onSoundChange = f => { listeners.add(f); return () => listeners.delete(f); };

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = soundOn() ? VOLUME : 0;
    // 여러 소리가 겹쳐도 찢어지지 않게 살짝 눌러 줘요
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// 첫 터치·키 입력 때 오디오를 깨워요(그 뒤에는 비동기로 시작한 연출도 소리가 나요)
const unlock = () => { audio(); removeEventListener('pointerdown', unlock, true); removeEventListener('keydown', unlock, true); };
if (typeof window !== 'undefined') { addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true); }

const ready = () => soundOn() && audio() && ctx.state !== 'closed';
const rnd = (a, b) => a + Math.random() * (b - a);

// ── 재료: 걸러 낸 잡음과 음
function env(g, t, { gain = 1, attack = 0.005, hold = 0, release = 0.3 }) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  return t + attack + hold + release;
}
function noise({ at = 0, type = 'lowpass', freq = 1000, to, q = 0.7, gain = 0.5, attack = 0.005, hold = 0, release = 0.4, out = master } = {}) {
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  src.playbackRate.value = rnd(0.9, 1.1);
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  const end = t + attack + hold + release;
  if (to) f.frequency.exponentialRampToValueAtTime(to, end);
  const g = ctx.createGain();
  env(g, t, { gain, attack, hold, release });
  src.connect(f).connect(g).connect(out);
  src.start(t, rnd(0, 1.5)); src.stop(end + 0.05);
}
function tone({ at = 0, type = 'sine', freq = 440, to, gain = 0.3, attack = 0.003, hold = 0, release = 0.3, out = master } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(freq, t);
  const end = t + attack + hold + release;
  if (to) o.frequency.exponentialRampToValueAtTime(to, end);
  const g = ctx.createGain();
  env(g, t, { gain, attack, hold, release });
  o.connect(g).connect(out);
  o.start(t); o.stop(end + 0.05);
}
// 금속 소리: 정수배가 아닌 배음을 겹치면 동전·쇠사슬처럼 들려요
function metal({ at = 0, base = 2000, ratios = [1, 2.76, 5.4, 8.93], gain = 0.12, release = 0.35, out = master } = {}) {
  ratios.forEach((r, i) => tone({ at, freq: base * r, gain: gain / (i * 0.6 + 1), release: release / (i * 0.4 + 1), out }));
}
// 지하 감옥 울림: 잡음을 점점 어둡게 줄여 만든 잔향. 원음(dry)과 울림(wet)을 함께 보내요
let cave;
function dungeon() {
  if (cave) return cave;
  const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len, a = 0.25 + 0.7 * k;            // 뒤로 갈수록 높은 소리가 먼저 사라져 어두워져요
      lp += (Math.random() * 2 - 1 - lp) * (1 - a);
      d[i] = lp * Math.pow(1 - k, 2.2) * 1.6;
    }
  }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.55;
  cave = ctx.createGain();
  cave.connect(master);
  cave.connect(conv).connect(wet).connect(master);
  return cave;
}

// ── 한 번 나는 소리
const SFX = {
  alarm() { for (let i = 0; i < 2; i++) { tone({ at: i * 0.3, type: 'triangle', freq: 880, to: 620, gain: 0.07, hold: 0.12, release: 0.12 }); } },
  whoosh() { noise({ type: 'bandpass', freq: 380, to: 2600, q: 1.4, gain: 0.32, attack: 0.55, release: 0.35 }); },
  boom(big = 1) {
    tone({ freq: 140, to: 38, gain: 0.85 * big, release: 0.7 });                                   // 쿵: 낮게 떨어지는 음
    noise({ freq: 2400, to: 160, gain: 0.7 * big, release: 1.1 + 0.4 * big });                     // 폭발 잡음이 어두워지며 사라져요
    noise({ type: 'highpass', freq: 3000, gain: 0.35 * big, release: 0.07 });                      // 터지는 순간의 딱
  },
  thunder(power = 1) {
    noise({ type: 'highpass', freq: 2200, gain: 0.55 * power, release: 0.12 });                    // 콰: 가까운 번개의 날카로운 소리
    noise({ at: 0.02, freq: 1400, to: 300, gain: 0.5 * power, release: 0.35 });
    for (let i = 0; i < 4; i++) noise({ at: 0.12 + i * rnd(0.18, 0.32), freq: rnd(220, 380), to: 70, gain: rnd(0.35, 0.55) * power, attack: 0.08, release: rnd(0.8, 1.4) });   // 우르릉
  },
  distant() { noise({ freq: 260, to: 60, gain: 0.25, attack: 0.15, release: 1.4 }); },
  quakeHit() {
    tone({ freq: 70, to: 30, gain: 0.8, release: 1.0 });
    for (let i = 0; i < 6; i++) noise({ at: rnd(0, 0.5), type: 'bandpass', freq: rnd(300, 900), q: 2, gain: rnd(0.15, 0.3), release: rnd(0.08, 0.2) });   // 우두둑 부서짐
  },
  thud() { tone({ freq: 110, to: 45, gain: 0.5, release: 0.35 }); noise({ freq: 900, to: 200, gain: 0.3, release: 0.3 }); },
  splash(big = 1) {
    noise({ type: 'bandpass', freq: 900, to: 300, q: 0.8, gain: 0.6 * big, attack: 0.02, release: 0.9 });
    noise({ type: 'highpass', freq: 2500, gain: 0.25 * big, attack: 0.02, release: 0.6 });
    tone({ freq: 90, to: 40, gain: 0.45 * big, release: 0.5 });
  },
  ignite() { noise({ freq: 160, to: 1100, gain: 0.45, attack: 0.18, release: 0.45 }); },            // 화륵: 불이 붙으며 커지는 소리
  coins(n = 5) { for (let i = 0; i < n; i++) metal({ at: i * rnd(0.04, 0.09), base: rnd(1900, 2900), gain: 0.11 }); },
  // 규제 사슬: 무거운 쇠사슬이 낮게 끌리며 촤르르 감기고, 자물쇠가 '철컥' 무겁게 잠겨요(지하 감옥처럼 울려요)
  clank() {
    const out = dungeon();
    noise({ type: 'bandpass', freq: 900, to: 500, q: 3, gain: 0.18, attack: 0.18, release: 0.35, out });           // 바닥을 긁으며 끌리는 소리
    for (let i = 0; i < 12; i++) {                                                                                     // 굵은 고리들이 촘촘히 부딪혀요
      const at = i * 0.04 + rnd(0, 0.02);
      metal({ at, base: rnd(170, 380), ratios: [1, 2.31, 3.86, 5.62], gain: rnd(0.08, 0.15), release: rnd(0.18, 0.32), out });
      noise({ at, type: 'bandpass', freq: rnd(1200, 2200), q: 2, gain: 0.07, release: 0.03, out });
    }
    tone({ at: 0.6, freq: 95, to: 38, gain: 0.55, release: 0.35 });                                                    // 철
    noise({ at: 0.6, freq: 900, to: 150, gain: 0.35, release: 0.2, out });
    metal({ at: 0.6, base: 210, ratios: [1, 2.27, 3.71, 5.13], gain: 0.22, release: 0.7, out });
    metal({ at: 0.7, base: 150, ratios: [1, 2.27, 3.71, 5.13], gain: 0.2, release: 0.9, out });                       // 컥
    noise({ at: 0.7, type: 'bandpass', freq: 1400, q: 2, gain: 0.2, release: 0.04, out });
  },
  // '규제' 도장: 철문이 닫히듯 쾅 → 불안한 낮은 화음과 종 같은 쇳소리가 길게 울리고, 사슬이 낮게 철렁여요
  stamp() {
    const out = dungeon();
    tone({ freq: 72, to: 26, gain: 0.9, release: 1.1 });
    noise({ freq: 1600, to: 110, gain: 0.55, release: 0.8, out });
    noise({ type: 'highpass', freq: 2500, gain: 0.2, release: 0.05 });
    metal({ base: 98, ratios: [1, 1.41, 2.76, 4.07, 5.4], gain: 0.3, release: 2.4, out });                            // 낮은 쇠 종(증4도로 불안하게)
    [82.4, 87.3, 116.5].forEach(f => {                                                                                 // 반음 부딪히는 낮은 화음이 부풀었다 사라져요
      const t = ctx.currentTime, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 420;
      env(g, t, { gain: 0.07, attack: 0.25, hold: 0.3, release: 1.4 });
      o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 2.1);
    });
    for (let i = 0; i < 5; i++) metal({ at: 0.12 + i * 0.09 + rnd(0, 0.03), base: rnd(160, 300), ratios: [1, 2.31, 3.86], gain: 0.12 * (1 - i * 0.16), release: 0.4, out });
  },
  // 매수: 동전 두 개가 짤랑 + 맑은 띵(돈을 내고 건물을 산 느낌)
  buy() {
    metal({ base: 2350, gain: 0.24, release: 0.45 });
    metal({ at: 0.09, base: 2780, gain: 0.22, release: 0.5 });
    tone({ at: 0.16, freq: 1568, gain: 0.14, release: 0.5 }); tone({ at: 0.16, freq: 2349, gain: 0.09, release: 0.6 });
  },
  // 매도: 동전이 차르르 쏟아져 들어와요
  sell() {
    for (let i = 0; i < 9; i++) metal({ at: i * 0.045 + rnd(0, 0.02), base: rnd(2100, 3200) - i * 40, gain: 0.15, release: 0.3 });
    tone({ at: 0.42, freq: 2093, gain: 0.12, release: 0.5 });
  },
};
/** 한 번 나는 소리. 소리를 꺼 뒀거나 오디오를 못 쓰면 아무 일도 안 해요 */
export function sfx(name, ...args) {
  if (!ready() || !SFX[name]) return;
  try { SFX[name](...args); } catch { /* 소리 실패가 화면을 막지 않게 */ }
}

// ── 연출 동안 깔리는 배경음. stop(ms)로 서서히 줄여요
const BEDS = {
  gas: out => [loopNoise(out, 'bandpass', 3200, 0.6, 0.3, { lfo: 0.4, depth: 0.12 }), loopNoise(out, 'lowpass', 300, 0.7, 0.2)],     // 쉬이익 퍼지는 가스
  quake: out => [loopNoise(out, 'lowpass', 110, 0.9, 0.55, { lfo: 7, depth: 0.25 }), loopTone(out, 34, 0.35, { lfo: 5, depth: 0.2 })], // 땅울림
  typhoon: out => [loopNoise(out, 'bandpass', 600, 1.2, 0.35, { lfo: 0.35, depth: 0.2, sweep: 400 }), loopNoise(out, 'highpass', 3500, 0.7, 0.1)],  // 바람 + 비
  flood: out => [loopNoise(out, 'lowpass', 900, 0.8, 0.4, { lfo: 0.6, depth: 0.12 }), loopNoise(out, 'highpass', 3000, 0.7, 0.12)],     // 물살 + 비
  fire: out => [loopNoise(out, 'lowpass', 260, 0.8, 0.5, { lfo: 1.3, depth: 0.18 }), crackle(out)],                                      // 불길 + 타닥
  lightning: out => [loopNoise(out, 'highpass', 2800, 0.7, 0.12), loopNoise(out, 'lowpass', 140, 0.8, 0.18, { lfo: 0.2, depth: 0.1 })],  // 빗소리 + 먼 바람
  cash: out => [loopNoise(out, 'bandpass', 1700, 1.5, 0.34, { lfo: 16, depth: 0.2 }), loopNoise(out, 'bandpass', 500, 1, 0.2, { lfo: 0.5, depth: 0.12 })],  // 지폐 펄럭 + 바람
  chain: out => [drone(out), loopNoise(out, 'lowpass', 90, 0.9, 0.35, { lfo: 0.15, depth: 0.12 })],  // 낮게 맥놀이 치는 불길한 울림 + 땅 밑 웅웅거림
  missile: null,
};
function loopNoise(out, type, freq, q, gain, { lfo = 0, depth = 0, sweep = 0 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(out);
  const nodes = [src];
  if (lfo) {                                             // 세기·높이가 출렁이게(바람이 불었다 잦아드는 느낌)
    const o = ctx.createOscillator(); o.frequency.value = lfo;
    const d = ctx.createGain(); d.gain.value = depth;
    o.connect(d).connect(g.gain);
    if (sweep) { const s = ctx.createGain(); s.gain.value = sweep; o.connect(s).connect(f.frequency); }
    o.start(); nodes.push(o);
  }
  src.start(0, rnd(0, 1.5));
  return () => nodes.forEach(n => n.stop());
}
function loopTone(out, freq, gain, { lfo = 0, depth = 0 } = {}) {
  const o = ctx.createOscillator(); o.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  o.connect(g).connect(out);
  const nodes = [o];
  if (lfo) { const l = ctx.createOscillator(); l.frequency.value = lfo; const d = ctx.createGain(); d.gain.value = depth; l.connect(d).connect(g.gain); l.start(); nodes.push(l); }
  o.start();
  return () => nodes.forEach(n => n.stop());
}
function drone(out) {                                    // 두 저음을 살짝 어긋나게 겹쳐 웅-웅 맥놀이가 나요
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 2;
  const g = ctx.createGain(); g.gain.value = 0.12;
  lp.connect(g).connect(out);
  const nodes = [[55, 'sawtooth'], [57.3, 'sawtooth'], [77.8, 'triangle']].map(([f, type]) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(lp); o.start(); return o;
  });
  const l = ctx.createOscillator(); l.frequency.value = 0.12;
  const d = ctx.createGain(); d.gain.value = 140; l.connect(d).connect(lp.frequency); l.start(); nodes.push(l);
  return () => nodes.forEach(n => n.stop());
}
function crackle(out) {                                  // 타닥타닥: 짧은 잡음 딱딱이를 불규칙하게
  let alive = true;
  const tick = () => {
    if (!alive) return;
    for (let i = 0; i < 3; i++) noise({ at: rnd(0, 0.08), type: 'highpass', freq: rnd(1800, 5000), gain: rnd(0.15, 0.5), release: rnd(0.01, 0.04), out });
    setTimeout(tick, rnd(50, 140));
  };
  tick();
  return () => { alive = false; };
}
/** 연출 배경음 시작. 돌려준 stop(ms)로 끝내요 */
export function bed(kind) {
  if (!ready() || !BEDS[kind]) return { stop() {} };
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, ctx.currentTime);
  out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.35);
  out.connect(master);
  let stops = [];
  try { stops = BEDS[kind](out); } catch { /* 소리 실패가 화면을 막지 않게 */ }
  let ended = false;
  return {
    stop(ms = 600) {
      if (ended) return;
      ended = true;
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
      out.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      setTimeout(() => { stops.forEach(s => { try { s(); } catch { /* 이미 멈춤 */ } }); out.disconnect(); }, ms + 80);
    },
  };
}
