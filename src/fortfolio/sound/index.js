// 효과음: 파일 없이 브라우저 오디오(Web Audio)로 그 자리에서 만들어요. 저작권·용량 걱정이 없어요.
// - 공격 연출: 연출마다 깔리는 배경음(bed) + 맞는 순간의 충격음(impact)
// - 공격 카드: 손패 깔기·집기·뒤집기·날리기 + 집을 때 유형마다 다른 짧은 소리
// - 주문: 매수는 "짤랑" 동전이 떨어지는 소리, 매도는 동전이 쏟아져 들어오는 소리
// 배경 음악(music): 학습·전투는 rise-of-the-city.mp3, 건물 상점은 shop-theme.mp3, 나머지 화면은 town-theme.mp3예요.
// 휴대폰 브라우저는 사용자가 화면을 누른 뒤에만 소리를 낼 수 있어서, 첫 터치 때 오디오를 깨워 둬요.
// 저장된 소리 설정(localStorage 'ff.sound')은 계속 적용해요.
import battleUrl from './rise-of-the-city.mp3';
import shopUrl from './shop-theme.mp3';
import townUrl from './town-theme.mp3';

const KEY = 'ff.sound';
const VOLUME = 0.5;      // 전체 크기. 폭발이 겹쳐도 찢어지지 않게 여유를 둬요
let ctx, master, noiseBuf;

export const soundOn = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };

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
let unlocked = false;
const unlock = () => { unlocked = true; audio(); syncMusic(); removeEventListener('pointerdown', unlock, true); removeEventListener('keydown', unlock, true); };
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
  ratios.forEach((r, i) => { if (base * r < ctx.sampleRate / 2) tone({ at, freq: base * r, gain: gain / (i * 0.6 + 1), release: release / (i * 0.4 + 1), out }); });   // 들리지 않는 너무 높은 배음은 빼요
}
// 동전끼리 부딪히는 '찰' 한 번. 실제 동전을 녹음해 재 보니 13.5kHz 무리가 가장 크고(13~14k),
// 7.7k · 12.4k · 8.6k · 16k가 뒤따랐어요. 거기에 4~5kHz '랑' 울림을 더하고 울림을 길게 남겨 찰랑거리게 했어요.
// 13.5k 근처 두 배음이 살짝 어긋나 있어서 울리는 동안 반짝반짝 떨려요. pitch로 전체 높이를 조금 바꿔요
// 동전 소리는 고역만 남겨요(아주 빠른 시작이 만드는 낮은 '톡'을 걸러 내요)
// 지폐가 바람에 파라락: 종이가 펄럭이는 아주 짧은 사각 소리를 빠르게 이어요
function rustle(at = 0, n = 10, gain = 0.1, out = master) {
  for (let i = 0; i < n; i++) noise({ at: at + i * rnd(0.022, 0.036), type: 'bandpass', freq: rnd(2600, 4800), q: 2, gain: rnd(0.5, 1) * gain * (1 - i / (n * 1.4)), release: rnd(0.012, 0.028), out });
}
let coinBus;
function coins() {
  if (coinBus?.context === ctx) return coinBus;
  coinBus = ctx.createBiquadFilter(); coinBus.type = 'highpass'; coinBus.frequency.value = 2500; coinBus.Q.value = 0.7;
  coinBus.connect(master);
  return coinBus;
}
function clink({ at = 0, gain = 0.26, ring = 1, pitch = 1 } = {}) {
  const f = rnd(6800, 8200) * pitch, top = Math.min(ctx.sampleRate / 2 - 500, 20000), out = coins();
  noise({ at, type: 'highpass', freq: 9000, q: 0.7, gain: gain * 0.35, attack: 0.0005, release: 0.004, out });
  // [배음 비, 크기, 울림 길이(초)]
  [[1, 0.45, 0.14], [1.75, 1, 0.11], [1.75 * rnd(1.015, 1.035), 0.6, 0.09], [1.6, 0.3, 0.08], [1.12, 0.3, 0.12], [2.1, 0.18, 0.05]]
    .forEach(([r, g, rel]) => { if (f * r < top) tone({ at, freq: f * r, gain: gain * g, attack: 0.0005, release: rel * ring, out }); });
  tone({ at, freq: rnd(4000, 5400) * pitch, gain: gain * 0.22, attack: 0.0005, release: 0.16 * ring, out });   // '랑' 울림
}
// 손에 쥔 동전을 한 번 흔드는 '찰랑': dur 동안 하나하나 들릴 만큼의 간격으로 부딪히고, 끝에 몇 번 작게 더 부딪혀요
function jingle({ at = 0, dur = 0.18, gain = 0.26, tail = 4, pitch = 1 } = {}) {
  for (let t = 0; t < dur; t += rnd(0.008, 0.028)) {
    const env = t < 0.03 ? 1 : 1 - (t / dur) * 0.55;
    clink({ at: at + t, gain: gain * env * rnd(0.45, 1), pitch });
  }
  let t = at + dur + rnd(0.03, 0.05);
  for (let i = 0; i < tail; i++, t += rnd(0.04, 0.09)) clink({ at: t, gain: gain * rnd(0.2, 0.45) * (1 - i / (tail + 2)), ring: 0.85, pitch });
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
  // 조준 초점: 렌즈 모터가 지이잉 돌며 틱틱틱 점점 빠르게 초점을 맞추다가, '철컥' 하고 표적이 고정돼요
  focus(sec = 0.8) {
    const t = ctx.currentTime, o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(150, t + sec);   // 모터 소리가 조금씩 높아져요
    bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 3;
    env(g, t, { gain: 0.06, attack: 0.05, hold: sec - 0.1, release: 0.06 });
    o.connect(bp).connect(g).connect(master); o.start(t); o.stop(t + sec + 0.1);
    for (let at = 0, gap = 0.13; at < sec - 0.02; at += gap, gap = Math.max(0.028, gap * 0.8)) {                    // 틱 틱 틱틱틱
      noise({ at, type: 'highpass', freq: 2600, gain: 0.13, release: 0.012 });
      tone({ at, freq: 3100, gain: 0.025, release: 0.03 });
    }
    noise({ at: sec, type: 'bandpass', freq: 1800, q: 2, gain: 0.38, release: 0.025 });                              // 철
    noise({ at: sec + 0.045, type: 'bandpass', freq: 1100, q: 2, gain: 0.32, release: 0.03 });                       // 컥
    tone({ at: sec, freq: 72, to: 44, gain: 0.5, release: 0.4 });                                                     // 묵직하게 고정
    metal({ at: sec + 0.045, base: 1350, ratios: [1, 2.31, 3.86], gain: 0.07, release: 0.18 });
  },
  whoosh() { noise({ type: 'bandpass', freq: 380, to: 2600, q: 1.4, gain: 0.32, attack: 0.55, release: 0.35 }); },
  boom(big = 1) {
    tone({ freq: 140, to: 38, gain: 0.85 * big, release: 0.7 });                                   // 쿵: 낮게 떨어지는 음
    noise({ freq: 2400, to: 160, gain: 0.7 * big, release: 1.1 + 0.4 * big });                     // 폭발 잡음이 어두워지며 사라져요
    noise({ type: 'highpass', freq: 3000, gain: 0.35 * big, release: 0.07 });                      // 터지는 순간의 딱
  },
  // 낙뢰: 공기가 찢어지는 지지직 → 콰아앙 → 가슴을 치는 저음 → 하늘 끝까지 우르르릉 굴러가요
  thunder(power = 1) {
    const out = dungeon();
    for (let i = 0; i < 9; i++) noise({ at: i * rnd(0.006, 0.013), type: 'bandpass', freq: rnd(1500, 4500), q: 0.8, gain: rnd(0.25, 0.45) * power, release: rnd(0.015, 0.04) });
    noise({ at: 0.06, freq: 6000, to: 380, gain: 0.75 * power, release: 0.5, out });
    tone({ at: 0.06, freq: 62, to: 24, gain: 0.85 * power, release: 1.3 });
    noise({ at: 0.08, freq: 320, to: 60, gain: 0.6 * power, attack: 0.03, release: 1.6, out });
    for (let i = 0; i < 5; i++) noise({ at: 0.35 + i * rnd(0.25, 0.45), freq: rnd(160, 300), to: 45, gain: rnd(0.3, 0.5) * power * (1 - i * 0.12), attack: 0.1, release: rnd(1.0, 1.8), out });
  },
  // 먹구름 속에서 낮게 굴러오는 천둥: 점점 커져요
  rumbleFar() {
    const out = dungeon();
    noise({ freq: 150, to: 70, gain: 0.5, attack: 0.9, hold: 0.2, release: 1.4, out });
    for (let i = 0; i < 4; i++) noise({ at: 0.2 + i * 0.28, freq: rnd(120, 220), to: 50, gain: 0.18 + i * 0.07, attack: 0.12, release: 0.9, out });
    tone({ freq: 41, to: 33, gain: 0.3, attack: 0.8, release: 1.2 });
  },
  // 내리치기 직전: 공기가 지지직 타며 높아져요
  charge() {
    noise({ type: 'bandpass', freq: 1200, to: 5200, q: 4, gain: 0.16, attack: 0.28, release: 0.05 });
    for (let i = 0; i < 10; i++) noise({ at: i * 0.028 + rnd(0, 0.01), type: 'highpass', freq: 3000, gain: rnd(0.05, 0.14) * (i / 10 + 0.3), release: 0.01 });
  },
  distant() { noise({ freq: 260, to: 55, gain: 0.32, attack: 0.15, release: 1.6, out: dungeon() }); },
  quakeHit() {
    tone({ freq: 70, to: 30, gain: 0.8, release: 1.0 });
    for (let i = 0; i < 6; i++) noise({ at: rnd(0, 0.5), type: 'bandpass', freq: rnd(300, 900), q: 2, gain: rnd(0.15, 0.3), release: rnd(0.08, 0.2) });   // 우두둑 부서짐
  },
  // 본진: 땅이 낮게 으르렁거리고, 유리·물건이 덜덜 떨리고, 무언가 쿵·덜컹 넘어져요
  quakeRoar(sec = 2.6) {
    noise({ freq: 170, to: 70, gain: 0.75, attack: 0.25, hold: sec - 0.9, release: 0.7 });
    tone({ freq: 31, gain: 0.5, attack: 0.2, hold: sec - 0.8, release: 0.6 });
    for (let i = 0; i < 28; i++) noise({ at: rnd(0.15, sec - 0.3), type: 'bandpass', freq: rnd(900, 3200), q: 4, gain: rnd(0.05, 0.14), release: rnd(0.02, 0.06) });
    for (let i = 0; i < 8; i++) noise({ at: rnd(0.2, sec - 0.4), type: 'bandpass', freq: rnd(180, 420), q: 2, gain: rnd(0.18, 0.32), release: rnd(0.08, 0.2) });
  },
  // 태풍 돌풍이 건물을 때려요: 휘잉-쾅 + 부서진 것들이 덜그럭
  gust() {
    noise({ type: 'bandpass', freq: 350, to: 1500, q: 1.2, gain: 0.55, attack: 0.12, release: 0.5 });
    tone({ at: 0.1, freq: 95, to: 34, gain: 0.7, release: 0.55 });
    noise({ at: 0.1, freq: 1200, to: 150, gain: 0.45, release: 0.5 });
    for (let i = 0; i < 6; i++) noise({ at: 0.15 + rnd(0, 0.35), type: 'bandpass', freq: rnd(500, 1600), q: 3, gain: rnd(0.12, 0.25), release: rnd(0.04, 0.1) });
  },
  // 홍수 물이 처음 덮칠 때: 쏴아아 밀려와 부서져요
  surge() {
    noise({ freq: 380, to: 1900, gain: 0.85, attack: 0.3, release: 1.3 });
    noise({ at: 0.25, type: 'highpass', freq: 2200, gain: 0.35, attack: 0.05, release: 1.0 });
    tone({ at: 0.25, freq: 70, to: 32, gain: 0.6, release: 0.8 });
  },
  // 돈이 빠져나가요: 건물 틈으로 바람이 쉬이이익 새어 나가며 지폐가 파라라락 날려요
  drain() {
    noise({ type: 'bandpass', freq: 2600, to: 500, q: 1.3, gain: 0.75, attack: 0.05, release: 0.8 });                 // 쉬이이익 빠져나가는 공기
    noise({ type: 'bandpass', freq: 1600, to: 850, q: 9, gain: 0.55, attack: 0.08, hold: 0.12, release: 0.5 });       // 휘이- 틈새 바람
    rustle(0.06, 16, 0.2);
  },
  // 전투기가 머리 위를 지나가요: 멀리서 다가오며 커지고 높아지는 '우우웅' → 지나가며 낮아지는 '쉬이이잉'(도플러)
  jet(sec = 2.6) {
    const mid = sec * 0.45, rest = sec - mid;
    noise({ type: 'bandpass', freq: 450, to: 1400, q: 1.1, gain: 0.72, attack: mid, release: 0.08 });
    noise({ at: mid, type: 'bandpass', freq: 1400, to: 350, q: 1.1, gain: 0.72, attack: 0.06, release: rest });
    noise({ freq: 220, gain: 0.6, attack: mid, hold: 0.1, release: rest });                                   // 낮은 엔진 울림
    tone({ freq: 1700, to: 2200, gain: 0.04, attack: mid, release: 0.06 });                                   // 제트 엔진의 가는 '이잉'
    tone({ at: mid, freq: 2200, to: 1300, gain: 0.04, attack: 0.05, release: rest });
  },
  // 가스 탄두가 화수분에 떨어져 터져요: 둔탁한 '퍽' + 가스가 쉬이이익 확 뿜어져 나와요
  gasBurst() {
    tone({ freq: 110, to: 38, gain: 0.6, release: 0.55 });
    noise({ freq: 1400, to: 180, gain: 0.45, release: 0.45 });
    noise({ at: 0.03, type: 'bandpass', freq: 1800, to: 3800, q: 0.7, gain: 0.24, attack: 0.04, hold: 0.35, release: 0.9 });
    noise({ at: 0.05, freq: 380, gain: 0.15, attack: 0.05, hold: 0.3, release: 0.7 });
  },
  thud() { tone({ freq: 110, to: 45, gain: 0.5, release: 0.35 }); noise({ freq: 900, to: 200, gain: 0.3, release: 0.3 }); },
  splash(big = 1) {
    noise({ type: 'bandpass', freq: 900, to: 300, q: 0.8, gain: 0.85 * big, attack: 0.02, release: 1.1 });
    noise({ type: 'highpass', freq: 2500, gain: 0.38 * big, attack: 0.02, release: 0.8 });
    tone({ freq: 90, to: 40, gain: 0.55 * big, release: 0.6 });
  },
  ignite() { noise({ freq: 160, to: 1100, gain: 0.45, attack: 0.18, release: 0.45 }); },            // 화륵: 불이 붙으며 커지는 소리
  coins(n = 5) { for (let i = 0; i < n; i++) metal({ at: i * rnd(0.04, 0.09), base: rnd(1900, 2900), gain: 0.11 }); },
  // 규제 사슬: 쇠사슬이 쇠에 감기며 촤르르르륵 갈려요. 작은 고리들이 빠르게 부딪히고, 쇠끼리 긁히는 소리가 깔려요(지하 감옥처럼 울려요)
  grind(sec = 0.9) {
    const out = dungeon(), n = Math.floor(sec / 0.016);
    noise({ type: 'bandpass', freq: 2300, to: 1300, q: 1.4, gain: 0.15, attack: 0.04, hold: sec - 0.2, release: 0.15, out });
    noise({ type: 'bandpass', freq: 700, q: 2, gain: 0.1, attack: 0.04, hold: sec - 0.2, release: 0.1, out });
    for (let i = 0; i < n; i++) {
      const at = i * 0.016 + rnd(0, 0.008);
      metal({ at, base: rnd(1100, 2600), ratios: [1, 2.43, 4.17], gain: rnd(0.035, 0.07), release: rnd(0.04, 0.09), out });
      if (i % 3 === 0) noise({ at, type: 'bandpass', freq: rnd(450, 900), q: 3, gain: 0.09, release: 0.03, out });
    }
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
  // 매수: 동전을 한 번 '찰랑' 건네요(돈이 나가요)
  buy() {
    jingle({ dur: 0.18, gain: 0.28, tail: 5 });
  },
  // 매도: 동전이 '찰랑-찰랑-차르랑' 세 번 쏟아져 들어와요(돈이 들어와요). 갈수록 커지고 조금 더 밝아요
  sell() {
    jingle({ dur: 0.12, gain: 0.2, tail: 1, pitch: 1.02 });
    jingle({ at: 0.2, dur: 0.14, gain: 0.24, tail: 2, pitch: 1.03 });
    jingle({ at: 0.42, dur: 0.22, gain: 0.3, tail: 6, pitch: 1.04 });
  },

  // 보상 상자 흔들기(열기 전 세 번): '덜컹'. power(1~2)가 클수록 세고 낮게 울려요
  chestShake(power = 1) {
    [0, 0.09].forEach((at, i) => {
      tone({ at, type: 'triangle', freq: (230 - power * 25) + i * 24, to: 110, gain: 0.16 + power * 0.05, release: 0.07 });
      noise({ at, type: 'bandpass', freq: 800, q: 2, gain: 0.12 + power * 0.04, release: 0.04 });
    });
  },
  // 보상 상자 열기(reward-chest 연출에 맞춘 시간): 걸쇠 '철컥' → 뚜껑이 '휘익-펑' → '따라라랑' 반짝
  chestOpen() {
    noise({ at: 0.31, type: 'bandpass', freq: 2200, q: 2.5, gain: 0.32, release: 0.025 });
    metal({ at: 0.34, base: 1350, ratios: [1, 2.31, 3.86], gain: 0.1, release: 0.16 });
    noise({ at: 0.37, type: 'bandpass', freq: 450, to: 3600, q: 1.2, gain: 0.26, attack: 0.18, release: 0.22 });
    tone({ at: 0.55, freq: 130, to: 52, gain: 0.38, release: 0.32 });
    [784, 988, 1175, 1568].forEach((freq, i) => {
      tone({ at: 0.57 + i * 0.085, freq, gain: 0.14, release: i === 3 ? 0.75 : 0.22 });
      tone({ at: 0.57 + i * 0.085, type: 'triangle', freq: freq * 2, gain: 0.035, release: 0.18 });
    });
    for (let i = 0; i < 8; i++) tone({ at: 0.82 + i * 0.065 + rnd(0, 0.02), freq: rnd(2600, 5200), gain: 0.025, release: 0.12 });
  },

  // ── 버튼 소리: 짧고 부드럽게. 자주 들어도 거슬리지 않게 음높이를 조금씩 흔들어요
  // 기본 버튼(메뉴·알림·설정 등): 물방울 같은 '뽁'
  tap() {
    const k = rnd(0.96, 1.04);
    tone({ freq: 900 * k, to: 620 * k, gain: 0.14, attack: 0.002, release: 0.05 });
    noise({ type: 'bandpass', freq: 3500, q: 2, gain: 0.05, attack: 0.001, release: 0.012 });
  },
  // 고르기(업종·건물·단계·탭): 나무를 두드리는 '톡'
  select() {
    const k = rnd(0.96, 1.04);
    tone({ type: 'triangle', freq: 1500 * k, to: 1150 * k, gain: 0.12, attack: 0.002, release: 0.04 });
    noise({ type: 'bandpass', freq: 4200, q: 3, gain: 0.04, attack: 0.001, release: 0.01 });
  },
  // 확인·시작·이동(주황/분홍 큰 버튼): 올라가는 '띠링'
  confirm() {
    tone({ freq: 784, gain: 0.13, attack: 0.003, release: 0.09 });
    tone({ at: 0.055, freq: 1175, gain: 0.12, attack: 0.003, release: 0.2 });
    tone({ at: 0.055, type: 'triangle', freq: 1568, gain: 0.04, release: 0.16 });
  },
  // 매도 버튼: 같은 '띠링'을 5도 낮게(매수 버튼과 귀로 구분돼요)
  confirmLow() {
    tone({ freq: 523, gain: 0.14, attack: 0.003, release: 0.09 });
    tone({ at: 0.055, freq: 784, gain: 0.13, attack: 0.003, release: 0.2 });
    tone({ at: 0.055, type: 'triangle', freq: 1047, gain: 0.04, release: 0.16 });
  },
  // 뒤로·취소·닫기: 내려가는 '뿅'
  back() {
    tone({ freq: 700, to: 420, gain: 0.13, attack: 0.002, release: 0.09 });
    noise({ type: 'bandpass', freq: 3000, q: 2, gain: 0.035, attack: 0.001, release: 0.01 });
  },
  // 카드 고르기: 종이를 넘기는 '슥'
  card() {
    noise({ type: 'bandpass', freq: 1800, to: 4200, q: 1.2, gain: 0.14, attack: 0.004, release: 0.07 });
    tone({ freq: 1300, gain: 0.05, attack: 0.001, release: 0.02 });
  },

  // ── 공격 카드: 손패·집기·뒤집기·날리기는 모든 카드가 같고, 집을 때 유형 소리(cardMotif)가 함께 나요
  // 손패가 깔릴 때: 카드가 한 장씩 미끄러져 '촤, 촤, 촥'
  cardDeal(n = 3) {
    for (let i = 0; i < n; i++) {
      const at = i * 0.085 + rnd(0, 0.015), k = rnd(0.92, 1.08);
      noise({ at, type: 'bandpass', freq: 1100 * k, to: 3600 * k, q: 1, gain: 0.16, attack: 0.012, release: 0.08 });
      noise({ at: at + 0.07, type: 'bandpass', freq: 2200 * k, q: 1.5, gain: 0.112, attack: 0.002, release: 0.025 });   // 내려앉는 '촥'
    }
  },
  // 카드를 집어 크게 볼 때: 종이가 스치는 '슥'
  cardLift() {
    noise({ type: 'bandpass', freq: 800, to: 2800, q: 0.9, gain: 0.24, attack: 0.025, release: 0.09 });
  },
  // 앞뒤 뒤집기: 공기를 가르는 '휙' 끝에 살짝 '틱'
  cardFlip() {
    noise({ type: 'bandpass', freq: 2200, to: 760, q: 1.3, gain: 0.23, attack: 0.006, release: 0.10 });
    tone({ at: 0.045, freq: 600, to: 420, gain: 0.055, release: 0.06 });
  },

  // 손패로 돌려놓기: 가벼운 '톡'
  cardReturn() {
    tone({ type: 'triangle', freq: 540, to: 380, gain: 0.14, attack: 0.002, release: 0.05 });
    noise({ type: 'bandpass', freq: 1500, q: 2, gain: 0.07, attack: 0.001, release: 0.02 });
  },
  // 위로 밀어 날리기: 올라가며 '휘이익'. 분수에 내리꽂히는 소리는 cardImpact가 맡아요
  cardLaunch() {
    noise({ type: 'bandpass', freq: 480, to: 4500, q: 1.2, gain: 0.28, attack: 0.055, release: 0.28 });
  },
  // 카드가 분수대에 내리꽂혀요: 묵직한 '콰앙' + 쩍 갈라지는 소리 + 분수 물이 '촤아' 튀고 + 맑은 여운. at은 착지까지 남은 초
  cardImpact(at = 0) {
    tone({ at, freq: 150, to: 36, gain: 1.0, attack: 0.003, release: 0.6 });                                 // 바닥이 울리는 저음
    noise({ at, freq: 3200, to: 180, gain: 0.85, attack: 0.002, release: 0.45 });                             // 콰앙
    noise({ at, type: 'highpass', freq: 3800, gain: 0.3, attack: 0.001, release: 0.05 });                     // 쩍
    noise({ at: at + 0.03, type: 'bandpass', freq: 1100, to: 320, q: 0.8, gain: 0.6, attack: 0.02, release: 0.75 });   // 물이 촤아
    noise({ at: at + 0.04, type: 'highpass', freq: 2600, gain: 0.24, attack: 0.02, release: 0.55 });
    tone({ at: at + 0.02, freq: 1047, gain: 0.05, attack: 0.004, release: 0.7 });                             // 맑은 여운
    tone({ at: at + 0.02, type: 'triangle', freq: 1568, gain: 0.035, attack: 0.004, release: 0.6 });
  },

  // 유형 소리: 카드를 집으면 그 카드의 공격 연출을 줄인 예고편 소리가 나요(아래 MOTIF)
  cardMotif(kind) { (MOTIF[kind] || MOTIF.missile)(); },
};

// 유형 소리 = 그 카드의 공격 연출을 0.7초로 줄인 '예고편'. 연출에서 실제로 나는 소리(위 SFX·BEDS)와 같은 재료로 만들어서
// 카드를 집는 순간 "아, 이건 미사일이 날아오겠구나"를 귀로 알 수 있어요. 이름은 attack-fx의 연출 이름이에요
const MOTIF = {
  // 미사일: 휘이익 날아와서 쾅
  missile() {
    noise({ type: 'bandpass', freq: 500, to: 2800, q: 1.4, gain: 0.165, attack: 0.3, release: 0.04 });
    tone({ freq: 900, to: 1500, gain: 0.019, attack: 0.3, release: 0.03 });
    tone({ at: 0.34, freq: 140, to: 38, gain: 0.338, release: 0.4 });
    noise({ at: 0.34, freq: 2400, to: 160, gain: 0.255, release: 0.5 });
    noise({ at: 0.34, type: 'highpass', freq: 3000, gain: 0.15, release: 0.05 });
  },
  // 지진: 땅이 우르르 흔들리고 유리가 덜덜, 쿵 하고 우두둑
  quake() {
    noise({ freq: 170, to: 80, gain: 0.4, attack: 0.08, hold: 0.25, release: 0.3 });
    tone({ freq: 31, gain: 0.3, attack: 0.08, hold: 0.25, release: 0.25 });
    for (let i = 0; i < 10; i++) noise({ at: rnd(0.05, 0.45), type: 'bandpass', freq: rnd(900, 3200), q: 4, gain: rnd(0.06, 0.14), release: rnd(0.02, 0.05) });
    tone({ at: 0.18, freq: 70, to: 30, gain: 0.5, release: 0.5 });
    for (let i = 0; i < 4; i++) noise({ at: 0.2 + rnd(0, 0.3), type: 'bandpass', freq: rnd(300, 900), q: 2, gain: rnd(0.12, 0.22), release: rnd(0.06, 0.14) });
  },
  // 홍수: 물이 쏴아아 밀려와 덮치고 보글보글
  flood() {
    noise({ freq: 380, to: 1900, gain: 0.45, attack: 0.2, release: 0.45 });
    noise({ at: 0.18, type: 'highpass', freq: 2200, gain: 0.16, attack: 0.04, release: 0.4 });
    tone({ at: 0.2, freq: 80, to: 36, gain: 0.3, release: 0.4 });
    for (let i = 0; i < 4; i++) { const f = rnd(240, 420); tone({ at: 0.35 + i * 0.07 + rnd(0, 0.02), freq: f, to: f * 2.3, gain: 0.08, release: 0.06 }); }
  },
  // 불: 화륵 붙어서 타닥타닥 타요
  fire() {
    noise({ freq: 160, to: 1200, gain: 0.56, attack: 0.15, release: 0.4 });
    noise({ at: 0.1, freq: 260, gain: 0.252, attack: 0.05, hold: 0.2, release: 0.25 });
    for (let i = 0; i < 12; i++) noise({ at: 0.12 + rnd(0, 0.5), type: 'highpass', freq: rnd(1800, 5000), gain: rnd(0.168, 0.49), release: rnd(0.01, 0.035) });
  },
  // 번개: 공기가 지지직 타다가 콰앙 내리쳐요
  lightning() {
    noise({ type: 'bandpass', freq: 1200, to: 5200, q: 4, gain: 0.105, attack: 0.22, release: 0.04 });
    for (let i = 0; i < 8; i++) noise({ at: i * 0.027 + rnd(0, 0.01), type: 'highpass', freq: 3000, gain: rnd(0.038, 0.098) * (i / 8 + 0.3), release: 0.01 });
    const hit = 0.26;
    for (let i = 0; i < 7; i++) noise({ at: hit + i * rnd(0.006, 0.012), type: 'bandpass', freq: rnd(1500, 4500), q: 0.8, gain: rnd(0.15, 0.262), release: rnd(0.015, 0.035) });
    noise({ at: hit + 0.05, freq: 6000, to: 380, gain: 0.3, release: 0.35 });
    tone({ at: hit + 0.05, freq: 62, to: 24, gain: 0.338, release: 0.6 });
    noise({ at: hit + 0.1, freq: 300, to: 60, gain: 0.188, attack: 0.03, release: 0.5 });
  },
  // 태풍: 바람이 휘이이잉 울다가 휘잉-쾅 때리고 덜그럭
  typhoon() {
    noise({ type: 'bandpass', freq: 450, to: 1300, q: 5, gain: 0.432, attack: 0.25, release: 0.15 });
    noise({ type: 'bandpass', freq: 650, to: 1700, q: 6, gain: 0.216, attack: 0.2, release: 0.2 });
    noise({ at: 0.3, type: 'bandpass', freq: 350, to: 1500, q: 1.2, gain: 0.432, attack: 0.08, release: 0.35 });
    tone({ at: 0.38, freq: 95, to: 34, gain: 0.472, release: 0.4 });
    for (let i = 0; i < 4; i++) noise({ at: 0.42 + rnd(0, 0.25), type: 'bandpass', freq: rnd(500, 1600), q: 3, gain: rnd(0.135, 0.243), release: rnd(0.04, 0.08) });
  },
  // 가스: 초록 가스가 쉬이이익 퍼져 나가요
  gas() {
    noise({ type: 'bandpass', freq: 2600, to: 4200, q: 0.7, gain: 0.192, attack: 0.12, hold: 0.25, release: 0.35 });
    noise({ freq: 300, gain: 0.128, attack: 0.1, hold: 0.2, release: 0.35 });
    tone({ freq: 120, to: 60, gain: 0.144, attack: 0.01, release: 0.2 });                                   // 펑 하고 터지며 시작
    for (let i = 0; i < 3; i++) { const f = rnd(300, 500); tone({ at: 0.15 + i * 0.12, freq: f, to: f * 2, gain: 0.048, release: 0.06 }); }
  },
  // 돈다발: 건물 틈으로 바람이 휘이익 새어 나가며 지폐가 파라락 날려요
  cash() {
    noise({ type: 'bandpass', freq: 900, to: 2000, q: 8, gain: 0.66, attack: 0.18, hold: 0.08, release: 0.3 });       // 휘이- 틈새로 새는 바람
    noise({ at: 0.12, type: 'bandpass', freq: 2300, to: 600, q: 1.2, gain: 0.5, attack: 0.06, release: 0.45 });    // 쉬이익 빠져나가요
    rustle(0.2, 10, 0.22);
  },
  // 쇠사슬: 사슬이 촤르르륵 감기고 '규제' 도장이 쾅
  chain() {
    noise({ type: 'bandpass', freq: 2300, to: 1300, q: 1.4, gain: 0.112, attack: 0.03, hold: 0.25, release: 0.08 });
    for (let i = 0; i < 20; i++) {
      const at = i * 0.016 + rnd(0, 0.008);
      metal({ at, base: rnd(1100, 2600), ratios: [1, 2.43, 4.17], gain: rnd(0.032, 0.06), release: rnd(0.04, 0.08) });
    }
    const hit = 0.38;
    tone({ at: hit, freq: 72, to: 28, gain: 0.44, release: 0.5 });
    noise({ at: hit, freq: 1600, to: 110, gain: 0.256, release: 0.4 });
    noise({ at: hit, type: 'highpass', freq: 2500, gain: 0.112, release: 0.04 });
    metal({ at: hit, base: 98, ratios: [1, 1.41, 2.76, 4.07], gain: 0.128, release: 0.6 });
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
  typhoon: out => [loopNoise(out, 'bandpass', 520, 4, 0.75, { lfo: 0.25, depth: 0.35, sweep: 380 }), loopNoise(out, 'lowpass', 260, 0.8, 0.5, { lfo: 0.6, depth: 0.22 }), loopNoise(out, 'highpass', 3200, 0.7, 0.2)],  // 휘이잉 우는 바람 + 낮은 폭풍 + 비
  flood: out => [loopNoise(out, 'lowpass', 750, 0.8, 0.8, { lfo: 0.5, depth: 0.22 }), loopNoise(out, 'bandpass', 1600, 0.9, 0.42, { lfo: 3.1, depth: 0.14 }), loopNoise(out, 'highpass', 3000, 0.7, 0.18), gurgle(out)],  // 거센 물살 + 콸콸 + 비 + 보글보글
  fire: out => [loopNoise(out, 'lowpass', 260, 0.8, 0.5, { lfo: 1.3, depth: 0.18 }), crackle(out)],                                      // 불길 + 타닥
  lightning: out => [loopNoise(out, 'highpass', 2800, 0.7, 0.12), loopNoise(out, 'lowpass', 140, 0.8, 0.18, { lfo: 0.2, depth: 0.1 })],  // 빗소리 + 먼 바람
  cash: out => [loopNoise(out, 'bandpass', 1100, 7, 0.7, { lfo: 0.35, depth: 0.16, sweep: 450 }), loopNoise(out, 'bandpass', 650, 1.2, 0.5, { lfo: 0.5, depth: 0.14 }), flutter(out)],  // 틈새로 휘이이 새는 바람 + 쉬이 빠져나가는 공기 + 지폐가 팔랑팔랑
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
function gurgle(out) {                                   // 보글보글: 물속 공기 방울이 짧게 올라가는 소리
  let alive = true;
  const tick = () => {
    if (!alive) return;
    tone({ at: rnd(0, 0.05), freq: rnd(220, 420), to: rnd(600, 950), gain: rnd(0.04, 0.09), release: rnd(0.04, 0.08), out });
    setTimeout(tick, rnd(60, 180));
  };
  tick();
  return () => { alive = false; };
}
function flutter(out) {                                  // 바람에 날리는 지폐가 띄엄띄엄 파라락
  let alive = true;
  const tick = () => {
    if (!alive) return;
    rustle(0, Math.floor(rnd(4, 8)), rnd(0.09, 0.15), out);
    setTimeout(tick, rnd(220, 480));
  };
  tick();
  return () => { alive = false; };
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
  ducks++; levelMusic(0.3);
  return {
    stop(ms = 600) {
      if (ended) return;
      ended = true;
      ducks--; levelMusic(ms / 1000 + 0.4);
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
      out.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      setTimeout(() => { stops.forEach(s => { try { s(); } catch { /* 이미 멈춤 */ } }); out.disconnect(); }, ms + 80);
    },
  };
}

// ── 배경 음악: 학습·전투 'battle', 건물 상점 'shop', 나머지 화면 'town'
// 곡을 한 번 풀어 두고 버퍼로 반복해서, 한 바퀴 돌 때 끊기는 틈이 없어요. 곡이 바뀌면 서로 겹치며 넘어가요.
// 공격 연출(bed)이 나오는 동안은 효과음이 잘 들리게 소리를 줄여요. 화면을 내리면(앱 전환) 멈춰요.
// 효과음보다 한 발 뒤에 깔리는 크기. 곡마다 원래 크기가 달라서 체감 크기를 맞췄어요(전투 기준, 마을 +4.8dB · 상점 +5.5dB만큼 줄임)
const MUSIC = { battle: 0.3, town: 0.17, shop: 0.16 };
const DUCKED = 0.35;                         // 연출 중에는 이만큼으로 줄여요
const file = url => () => fetch(url).then(r => r.arrayBuffer()).then(b => new Promise((ok, fail) => ctx.decodeAudioData(b, ok, fail)));
const LOADERS = {
  battle: file(battleUrl),
  shop: file(shopUrl),
  town: file(townUrl),
};
let want = null, ducks = 0, playing = null;
const buffers = {}, loading = {}, bounds = {};
const wantedTrack = () => (want && soundOn() && !document.hidden ? want : null);
function ramp(param, to, sec) {
  const t = ctx.currentTime;
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
  param.linearRampToValueAtTime(to, t + sec);
}
function levelMusic(sec) {
  if (playing && playing.name === wantedTrack()) ramp(playing.out.gain, MUSIC[playing.name] * (ducks > 0 ? DUCKED : 1), sec);
}
// 반복 구간에서 곡 앞의 무음(-50dB 아래)과 끝의 거의 안 들리는 꼬리(-35dB 아래)를 빼요.
// 페이드아웃으로 끝나는 곡도 한 바퀴 돌 때 비는 틈이 짧아져요. 50ms씩 끊어서 크기를 재요
function audible(b) {
  const ch = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c));
  const win = Math.floor(b.sampleRate * 0.05), count = Math.floor(b.length / win);
  const db = w => {
    let q = 0;
    for (const d of ch) for (let i = w * win; i < (w + 1) * win; i++) q += d[i] * d[i];
    return 10 * Math.log10(q / (win * ch.length) + 1e-12);
  };
  let a = 0, z = count - 1;
  while (a < z && db(a) < -50) a++;
  while (z > a && db(z) < -35) z--;
  return (z + 1 - a) * win > b.sampleRate * 5 ? [a * win / b.sampleRate, (z + 1) * win / b.sampleRate] : [0, b.duration];
}
function loadTrack(name) {
  loading[name] ??= LOADERS[name]()
    .then(b => { buffers[name] = b; bounds[name] = audible(b); })
    .catch(() => { delete loading[name]; });   // 다음 화면에서 다시 시도해요
  return loading[name];
}
function syncMusic() {
  const name = wantedTrack();
  if (playing && playing.name !== name) {
    const { src, out } = playing;
    playing = null;
    ramp(out.gain, 0, 0.8);
    setTimeout(() => { try { src.stop(); } catch { /* 이미 멈춤 */ } src.disconnect(); out.disconnect(); }, 900);
  }
  // 첫 터치 전에는 오디오를 못 켜요(첫 터치 때 다시 불려요)
  if (!name || playing || !unlocked || !audio()) return;
  loadTrack(name).then(() => {
    if (playing || wantedTrack() !== name || !buffers[name]) return;
    const out = ctx.createGain(), src = ctx.createBufferSource();
    out.gain.value = 0; out.connect(master);
    const [from, to] = bounds[name];
    src.buffer = buffers[name]; src.loop = true; src.loopStart = from; src.loopEnd = to;
    src.connect(out); src.start(0, from);
    playing = { name, src, out };
    levelMusic(1.5);
  });
}
/** 배경 음악 고르기: 'battle' · 'shop' · 'town' · null(끄기). 화면이 바뀔 때마다 불러도 돼요(같은 곡이면 그대로 둬요) */
export function music(track) {
  track = LOADERS[track] ? track : null;
  if (want === track) return;
  want = track;
  syncMusic();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', syncMusic);
