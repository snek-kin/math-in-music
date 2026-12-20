/* Сценарий презентации: что происходит на каждом слайде и как они листаются */
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const svg = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  e.append(...kids); return e;
};
const slides = $$('#slides section'), stage = $('#stage'), state = { slide: 0, step: 0 };
const steps = i => +(slides[i].dataset.steps || 1);
const TAU = Math.PI * 2, polar = (r, a) => [Math.sin(a) * r, -Math.cos(a) * r].map(v => v.toFixed(2)).join(' ');
function flash(el, ms) { el.classList.add('hit'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('hit'), ms); }

/* Кнопка, которая запускает звук и превращается в «Остановить» */
let active = null;
function toggle(btn, start, dry) {
  const same = active === btn; Sound.stop(); if (same) return;
  Sound.open(() => { active = null; btn.classList.remove('playing'); if (btn.dataset.label) btn.textContent = btn.dataset.label; }, dry);
  active = btn; btn.classList.add('playing');
  if (btn.classList.contains('play')) { btn.dataset.label = btn.dataset.label || btn.textContent; btn.textContent = 'Остановить'; }
  start();
}

/* ================= 3. Песок на пластине ================= */
const PLATES = [[1, 3, 1], [2, 5, -1], [3, 4, 1], [1, 6, 1], [4, 7, 1], [3, 8, -1], [2, 7, 1], [5, 6, -1]];
const ROLL = [[36, 43, 48], [41, 48, 53], [38, 45, 50], [43, 50, 55], [48, 55, 60], [45, 52, 57], [40, 47, 52], [47, 54, 59]]; // у каждого узора свой звук
let plate = 0;
function shakePlate(i, tap) {
  plate = i; Plate.tune(PLATES[i]);
  if (!tap && !Sound.musicOn) return; // без звука в начале не пугаем зал
  Sound.ready.then(() => {
    Sound.open();
    // Рояль быстро повторяет ноты: громче, громче и стихает. Пластина дрожит под это
    for (let n = 0; n < 42; n++) Sound.play(ROLL[i][[0, 2, 1, 2][n % 4]], { at: n * .085, dur: .3, vel: .12 + .34 * Math.sin(Math.min(1, n / 38) * Math.PI * .72) });
    ROLL[i].forEach(m => Sound.play(m, { at: 42 * .085, dur: 1.6, vel: .4 }));
    Sound.after(5.6, Sound.stop);
  });
}
$('#plate').addEventListener('click', () => shakePlate((plate + 1) % PLATES.length, true));

/* ================= 4. Пицца ================= */
const CUTS = [
  { parts: [1], name: 'Целая нота', say: 'Тянется весь такт.' },
  { parts: [2, 2], name: 'Половинные', say: 'Две на один такт.' },
  { parts: [4, 4, 4, 4], name: 'Четвертные', say: 'Ровный шаг: раз, два, три, четыре.' },
  { parts: [8, 8, 8, 8, 8, 8, 8, 8], name: 'Восьмые', say: 'Мелкие и быстрые.' },
  { parts: [4, 4, 8, 8, 4], name: 'Вот это ритм!', say: 'Режь как хочешь, лишь бы вышла целая пицца. Убери кусок, и будет пауза.' }
];
function glyph(n) { // как нота выглядит на бумаге
  const g = $('#glyph'); g.textContent = '';
  g.append(svg('ellipse', { cx: 46, cy: 154, rx: 34, ry: 23, transform: 'rotate(-20 46 154)', class: n >= 4 ? 'f' : '' }));
  if (n >= 2) g.append(svg('path', { d: 'M78 144V20' }));
  if (n >= 8) g.append(svg('path', { d: 'M78 22c8 34 44 34 34 82' }));
}
(() => { // сама пицца: рисуем один раз, потом вырезаем из неё куски
  const art = svg('g', { id: 'art' }); let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  art.append(svg('circle', { r: 360, fill: '#c9762b' }), svg('circle', { r: 350, fill: '#e39a45' }), svg('circle', { r: 316, fill: '#b8321c' }), svg('circle', { r: 306, fill: '#ffc24a' }));
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 285; art.append(svg('circle', { cx: Math.cos(a) * d, cy: Math.sin(a) * d, r: 10 + r() * 24, fill: i % 2 ? '#ffd97d' : '#f7a832', opacity: .75 })); }
  for (let i = 0; i < 24; i++) { // колбаса и базилик
    const a = (i + .5) / 8 * TAU + (i >= 16 ? .2 : i >= 8 ? TAU / 16 : 0), d = i < 8 ? 235 : i < 16 ? 150 : 268, x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (i < 16) art.append(svg('circle', { cx: x, cy: y, r: i < 8 ? 36 : 25, fill: '#a82218' }), svg('circle', { cx: x - 3, cy: y - 4, r: i < 8 ? 29 : 19, fill: '#d2402c' }));
    else art.append(svg('ellipse', { cx: x, cy: y, rx: 20, ry: 9, fill: '#3f9a3c', transform: `rotate(${a * 100} ${x} ${y})` }));
  }
  $('#pizza').append(svg('defs', {}, art), svg('g', { id: 'slices' }));
})();
function cutPizza(k) {
  const c = CUTS[k], box = $('#slices'); box.textContent = ''; let a = 0;
  $('#cut-name').textContent = c.name; $('#cut-say').textContent = c.say; glyph(c.parts[0] === 4 && k === 4 ? 8 : c.parts[0]);
  c.parts.forEach((n, i) => {
    const da = TAU / n, mid = a + da / 2, g = svg('g', { class: 's' }), id = 'clip' + i;
    const d = n === 1 ? 'M-400-400H400V400H-400Z' : `M0 0L${polar(420, a)}A420 420 0 ${da > Math.PI ? 1 : 0} 1 ${polar(420, a + da)}Z`;
    g.append(svg('clipPath', { id }, svg('path', { d })), svg('g', { 'clip-path': `url(#${id})` }, svg('use', { href: '#art' })));
    if (n > 1) { const [x, y] = polar(205, mid).split(' '), t = svg('text', { x, y }); t.textContent = '1/' + n; g.append(t); }
    g.addEventListener('click', () => g.classList.toggle('eaten'));
    box.append(g); a += da;
    if (n > 1) requestAnimationFrame(() => requestAnimationFrame(() => { const [x, y] = polar(n === 2 ? 34 : 52, mid).split(' '); g.style.transform = `translate(${x}px,${y}px)`; }));
  });
}

/* ================= 5. Бит ================= */
const TRACKS = [
  { id: 'hat', name: 'Тарелка', c: '#ffcb57', r: [350, 430] },
  { id: 'clap', name: 'Хлопок', c: '#ff5cae', r: [262, 342] },
  { id: 'kick', name: 'Бочка', c: '#38e1ff', r: [174, 254] },
  { id: 'piano', name: 'Рояль', c: '#9a6bff', r: [98, 166] }
];
const TUNE = [69, 72, 74, 76, 79, 76, 74, 72, 69, 67, 69, 72, 74, 76, 72, 69]; // какая нота у рояля на каждом куске
const PRESETS = {
  'Рок': { bpm: 108, hat: [0, 2, 4, 6, 8, 10, 12, 14], clap: [4, 12], kick: [0, 7, 8, 10], piano: [0, 3, 6, 8, 14] },
  'Хип-хоп': { bpm: 88, hat: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15], clap: [4, 12], kick: [0, 3, 10], piano: [0, 3, 6, 11] },
  'Танцы': { bpm: 124, hat: [2, 6, 10, 14], clap: [4, 12], kick: [0, 4, 8, 12], piano: [0, 3, 6, 8, 11, 14] },
  'Хаос': null, 'Очистить': { bpm: 100, hat: [], clap: [], kick: [], piano: [] }
};
const grid = {}; let bpm = 108;
const stepLen = () => 60 / bpm / 4;
(() => {
  const w = $('#wheel');
  TRACKS.forEach(t => {
    grid[t.id] = [];
    for (let i = 0; i < 16; i++) {
      const [r0, r1] = t.r, gap = .028, a = i / 16 * TAU + gap / 2 * 260 / r1, b = (i + 1) / 16 * TAU - gap / 2 * 260 / r1;
      const p = svg('path', { d: `M${polar(r0, a)}L${polar(r1, a)}A${r1} ${r1} 0 0 1 ${polar(r1, b)}L${polar(r0, b)}A${r0} ${r0} 0 0 0 ${polar(r0, a)}Z`, class: i % 4 ? '' : 'q' });
      p.style.setProperty('--c', t.c);
      p.addEventListener('pointerdown', () => { if (p.classList.toggle('on') && active !== go5) Sound.ready.then(() => Sound.tap(t.id, TUNE[i])); presetMark(null); });
      grid[t.id].push(p); w.append(p);
    }
    const b = document.createElement('button'); b.innerHTML = `<i></i>${t.name}`; b.style.setProperty('--c', t.c);
    b.addEventListener('click', () => { Sound.tap(t.id, 69); Field.kick(.6); }); $('#legend').append(b);
  });
  w.append(svg('line', { id: 'hand', x1: 0, y1: -92, x2: 0, y2: -440 }));
  const go = svg('g', { class: 'go', 'data-main': '', tabindex: 0, role: 'button', 'aria-label': 'Включить бит' }, svg('circle', { r: 84 }), svg('path', { id: 'go-icon' }));
  w.append(go); go.addEventListener('click', playBeat);
  Object.keys(PRESETS).forEach(n => { const b = document.createElement('button'); b.textContent = n; b.dataset.preset = n; b.addEventListener('click', () => preset(n, true)); $('#presets').append(b); });
})();
const go5 = $('#wheel .go');
const goIcon = on => $('#go-icon').setAttribute('d', on ? 'M-26-26H26V26H-26Z' : 'M-22-36L40 0L-22 36Z');
const presetMark = n => $$('#presets button').forEach(b => b.classList.toggle('act', b.dataset.preset === n && n !== 'Очистить'));
function preset(name, restart) {
  const p = PRESETS[name] || { bpm: 108, ...Object.fromEntries(TRACKS.map(t => [t.id, [...Array(16).keys()].filter(() => Math.random() < .42)])) };
  TRACKS.forEach(t => grid[t.id].forEach((c, i) => c.classList.toggle('on', p[t.id].includes(i))));
  presetMark(name); const changed = bpm !== p.bpm; bpm = p.bpm;
  if (restart && active === go5 && changed) { Sound.stop(); playBeat(); } else if (restart && active !== go5 && name !== 'Очистить') playBeat();
}
async function playBeat() {
  await Sound.ready;
  toggle(go5, () => {
    goIcon(true); beatStep = -1;
    Sound.loop(stepLen(), (i, t, out) => {
      const s = i % 16;
      TRACKS.forEach(k => {
        if (!grid[k.id][s].classList.contains('on')) return;
        // «Хаос» звучит криво нарочно: рояль берёт случайные ноты
        const wild = $('#presets .act') && $('#presets .act').dataset.preset === 'Хаос';
        Sound.drums[k.id](t, out, wild ? 58 + Math.floor(Math.random() * 24) : TUNE[s]);
      });
    });
  });
}
let beatStep = -1;

/* ================= 7. Мелодия «К Элизе»: [время, нота] ================= */
const RIGHT = [[0, 76], [1, 75], [2, 76], [3, 75], [4, 76], [5, 71], [6, 74], [7, 72], [8, 69], [11, 60], [12, 64], [13, 69], [14, 71], [17, 64], [18, 68], [19, 71], [20, 72], [23, 64], [24, 76], [25, 75], [26, 76], [27, 75], [28, 76], [29, 71], [30, 74], [31, 72], [32, 69], [35, 60], [36, 64], [37, 69], [38, 71], [41, 64], [42, 72], [43, 71], [44, 69]];
const LEFT = [[8, 45], [9, 52], [10, 57], [14, 40], [15, 52], [16, 56], [20, 45], [21, 52], [22, 57], [32, 45], [33, 52], [34, 57], [38, 40], [39, 52], [40, 56], [44, 45], [45, 52], [46, 57]];
const U = .2; let tones = RIGHT.map(n => n[1]);
(() => {
  const c = $('#contour'), g = svg('linearGradient', { id: 'cg' }, svg('stop', { offset: 0, 'stop-color': '#9a6bff' }), svg('stop', { offset: 1, 'stop-color': '#38e1ff' }));
  c.append(svg('defs', {}, g), svg('path'), ...RIGHT.map(n => svg('circle', { cx: 20 + n[0] / 44 * 1640, r: 15 })));
})();
const noteY = m => 330 - (m - 57) * 13.5;
let contour = RIGHT.map(n => noteY(n[1]));
function drawContour() { $$('#contour circle').forEach((c, i) => { c.style.cy = noteY(tones[i]) + 'px'; }); }
function playMelody(kind, btn) {
  Sound.ready.then(() => toggle(btn, () => {
    const base = RIGHT.map(n => n[1]);
    if (kind === 'x') { tones = [...base]; for (let i = tones.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tones[i], tones[j]] = [tones[j], tones[i]]; } }
    else { tones = base.map(m => m + +kind); LEFT.forEach(([t, m]) => Sound.play(m + +kind, { at: t * U, dur: .75, vel: .42 })); }
    drawContour();
    RIGHT.forEach(([t], i) => {
      const next = (RIGHT[i + 1] || [49])[0] - t;
      Sound.play(tones[i], { at: t * U, dur: Math.max(.35, next * U + .12), vel: .72 });
      Sound.after(t * U, () => { flash($$('#contour circle')[i], 220); Field.kick(.35); });
    });
    Sound.after(49 * U + .6, Sound.stop);
  }));
}
$$('[data-mel]').forEach(b => b.addEventListener('click', () => playMelody(b.dataset.mel, b)));

/* ================= 8. Подписи на спирали ================= */
const labels = Array.from({ length: 37 }, (_, i) => { const s = document.createElement('span'); s.textContent = NOTE[i % 12]; if (i % 12 === 0) s.className = 'do'; $('#labels').append(s); return s; });
function placeLabels() {
  const k = state.step;
  labels.forEach((s, i) => {
    const q = Shapes.helixPos(i, k > 0), out = k ? 1.27 : 1.22, [x, y, z] = Field.project([q[0] * out, q[1], q[2] * out]);
    const show = k === 0 ? i < 12 : k === 1 ? !NOTE[i % 12].includes('♯') : i % 12 === 0;
    const big = k === 2 && i % 12 === 0 ? 1.7 : 1;
    s.style.opacity = !show ? 0 : k !== 1 ? 1 : Math.min(1, Math.max(.14, (z - .8) * 3));
    s.style.transform = `translate(${x}px,${y}px) scale(${(z * big).toFixed(3)}) translate(-50%,-50%)`;
  });
}

/* ================= 9. День рождения: [нота, длина в ударах] ================= */
const BDAY = [[67, .75], [67, .25], [69, 1], [67, 1], [72, 1], [71, 2], [67, .75], [67, .25], [69, 1], [67, 1], [74, 1], [72, 2], [67, .75], [67, .25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 1], [77, .75], [77, .25], [76, 1], [72, 1], [74, 1], [72, 3]];
const CHORD = [[48, 60, 64], [43, 59, 62], [43, 59, 65], [48, 60, 64], [48, 60, 64], [41, 60, 69], [43, 60, 64], [48, 60, 64]];
const sadder = m => [4, 9].includes(m % 12) ? m - 1 : m; // ми и ля опускаем на одну клавишу
let mood = 'happy';
const moodPiano = new Piano($('#mood-keys'));
moodPiano.layout({ from: 60, to: 72, width: 100, height: 210 });
const dots = [64, 69].map(() => { const d = document.createElement('i'); d.className = 'dot'; $('#mood-keys').append(d); return d; });
function setMood(m) {
  mood = m; const sad = m === 'sad';
  $('#mood-keys').classList.toggle('sad', sad);
  [64, 69].forEach((n, i) => { const k = moodPiano.keys.get(sad ? n - 1 : n); dots[i].style.left = k.left + k.w / 2 + 'px'; dots[i].style.top = (k.b ? 70 : 100) + 'px'; });
  glow(sad ? '#123a9c,#1a1a5a' : '#b87a12,#8f2f5a');
  Field.set({ shape: sad ? FACES.sad : FACES.happy, center: [1440, 500], ry: t => Math.sin(t * .7) * .35, jit: 3, alpha: .6, size: 7.5 });
}
const FACES = { happy: Shapes.face(true), sad: Shapes.face(false) };
$$('[data-mood]').forEach(b => b.addEventListener('click', () => {
  if (mood !== b.dataset.mood) setMood(b.dataset.mood);
  Sound.ready.then(() => toggle(b, () => {
    const f = mood === 'sad' ? sadder : m => m, B = .42; let t = 0;
    BDAY.forEach(([m, d]) => {
      const n = f(m), low = 60 + n % 12;
      Sound.play(n, { at: t * B, dur: d * B + .15, vel: .8 });
      Sound.after(t * B, () => { moodPiano.mark(low, true); Field.kick(.5); }); Sound.after((t + d) * B - .07, () => moodPiano.mark(low, false));
      t += d;
    });
    CHORD.forEach((c, bar) => { const s = 1 + bar * 3; c.forEach((m, i) => { if (i) [1, 2].forEach(q => Sound.play(f(m), { at: (s + q) * B, dur: .5, vel: .36 })); else Sound.play(f(m), { at: s * B, dur: 1.1, vel: .5 }); }); });
    Sound.after(t * B + .8, Sound.stop);
  }));
}));

/* ================= 10. Пианино на слайде ================= */
const small = new Piano($('#keys'), { onDown: () => Field.kick(.5) });
small.layout({ from: 60, to: 84, width: 1680 / 15, height: 470 });
$('#secret').addEventListener('click', () => Grand.open(1700, 930));

/* ================= 12. Финал ================= */
// Где на экране стоят буквы: частицы должны лечь ровно на края надписи
function thanksRows() {
  return $$('#thanks b, #thanks span').map(e => {
    const px = parseFloat(getComputedStyle(e).fontSize), range = document.createRange(), mark = document.createElement('i');
    mark.style.cssText = 'display:inline-block;width:0;height:0'; e.append(mark); // нулевая метка стоит на линии строки
    range.selectNodeContents(e);
    const r = stage.getBoundingClientRect(), x = (range.getBoundingClientRect().left - r.left) / (r.width / 1920), y = (mark.getBoundingClientRect().bottom - r.top) / (r.width / 1920); mark.remove();
    return [e.textContent, px, y, x];
  });
}
function finale() {
  Finale.start();
  if (Sound.musicOn) Sound.ready.then(() => [45, 52, 57, 61, 64, 69, 73, 76, 81].forEach((m, i) => Sound.strike(m, { when: Sound.now + 1.15 + i * .065, vel: .42, dur: 4 })));
}
$('#s-end').addEventListener('pointerdown', e => { // касание запускает салют и ноту
  if (state.step < 2) return;
  const r = stage.getBoundingClientRect(), k = r.width / 1920;
  Finale.burst((e.clientX - r.left) / k, (e.clientY - r.top) / k, 1.1);
  Sound.init(); Sound.ready.then(() => Sound.strike([69, 73, 76, 78, 81, 85, 88][Math.floor(Math.random() * 7)], { vel: .5, dur: 1 }));
});

/* ================= 11. Созвездие ================= */
const SKY = [1350, 480];
// Каждую звезду соединяем с двумя ближайшими
Shapes.PEAKS.forEach((p, i, all) => all.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1]), j]).sort((x, y) => x[0] - y[0]).slice(1, 3).forEach(([, j]) =>
  $('#links').append(svg('path', { pathLength: 1, d: `M${p[0] + SKY[0]} ${p[1] + SKY[1]}L${all[j][0] + SKY[0]} ${all[j][1] + SKY[1]}`, style: `transition-delay:${(i * .07).toFixed(2)}s` }))));

/* ================= Что показать на каждом слайде ================= */
const glow = s => { const [a, b] = s.split(','); stage.style.setProperty('--g1', a); stage.style.setProperty('--g2', b); };
const DUST = { pizza: Shapes.dust(Shapes.G, Shapes.P), mel: Shapes.dust(Shapes.V, Shapes.C), piano: Shapes.dust(Shapes.C, Shapes.V) };
const ROUND = { flat: Shapes.helix(false), tall: Shapes.helix(true) };
const sway = a => t => Math.sin(t * .5) * a;
const show = {
  's-title': () => Field.set({ shape: Shapes.ocean, center: [960, 655], rx: .04, wave: 1, jit: 5, alpha: .62, size: 8 }),
  's-chills': k => { Field.set({ shape: Shapes.headphones, center: [1490, 560], ry: sway(.55), rx: .08, jit: 3, alpha: .55, size: 7.5 }); if (k === 2) Field.kick(1.6); },
  's-sand': (k, entered) => {
    if (entered || k === 0) Plate.scatter();
    Field.set({ shape: Plate.shape, live: Plate.live, center: [540, 520], jit: 0, alpha: .62, size: 7.5 });
    const want = [null, 0, 1, 4][k]; if (want !== null) shakePlate(want);
  },
  's-pizza': k => { Field.set({ shape: DUST.pizza, center: [1425, 525], jit: 24, alpha: .5, size: 8, ry: sway(.2) }); cutPizza(k); },
  's-beat': () => Field.set({ shape: Shapes.ring, center: [560, 504], jit: 6, alpha: .5, size: 7 }),
  's-heart': () => Field.set({ shape: Shapes.heart, center: [1440, 470], ry: sway(.5), jit: 3, alpha: .42, size: 7 }),
  's-melody': () => { Field.set({ shape: DUST.mel, center: [960, 500], jit: 30, alpha: .6, size: 8, ry: sway(.25) }); drawContour(); },
  's-spiral': k => Field.set({ shape: k ? ROUND.tall : ROUND.flat, center: [1420, 500], rx: k ? .34 : Math.PI / 2, ry: k ? t => t * .3 : () => 0, jit: 2, alpha: .6, size: 7 }),
  's-bday': () => setMood(mood),
  's-piano': () => Field.set({ shape: DUST.piano, center: [960, 500], jit: 40, alpha: .7, size: 9, ry: sway(.2) }),
  's-shazam': k => { Field.set({ shape: k ? Shapes.stars : Shapes.spectro, center: SKY, jit: k ? 2 : 4, alpha: .6, size: 7 }); $('#links').classList.toggle('on', k === 2); },
  's-end': k => { if (k === 2) finale(); else Finale.stop(); Field.set(k < 2 ? { shape: Shapes.ocean, center: [960, 700], rx: .04, wave: 1, jit: 5, alpha: .6, size: 8 } : { shape: Shapes.word('thanks', thanksRows()), center: [960, 540], jit: 1, alpha: .75, size: 6 }); }
};

/* ================= Навигация: сначала шаги внутри слайда, потом слайд ================= */
let shown = -1;
function go(slide, step = 0) {
  if (slide < 0 || slide >= slides.length) return;
  const changed = slide !== state.slide;
  if (changed) { Sound.stop(); small.panic(); if (slides[slide].id === 's-bday') mood = 'happy'; }
  state.slide = slide; state.step = Math.max(0, Math.min(step, steps(slide) - 1));
  render();
}
function render() {
  const cur = slides[state.slide], k = state.step, last = state.slide === slides.length - 1 && k === steps(state.slide) - 1;
  slides.forEach(s => { s.classList.toggle('on', s === cur); s.inert = s !== cur; });
  cur.dataset.step = k; closeFormula();
  $$('[data-at]', cur).forEach(e => e.classList.toggle('in', k >= +e.dataset.at));
  $$('[data-tab]', cur).forEach(e => e.classList.toggle('act', k === +e.dataset.tab));
  glow(cur.dataset.glow); show[cur.id](k, shown !== state.slide); shown = state.slide;
  $('#photo').classList.toggle('on', cur.id === 's-title' || cur.id === 's-end');
  Sound.hold(cur.id === 's-piano');
  $('#bar').style.transform = `scaleX(${(state.slide + 1) / slides.length})`;
  $('#count').textContent = `${state.slide + 1} / ${slides.length}`;
  $('#prev').style.visibility = !state.slide && !k ? 'hidden' : ''; $('#next').style.visibility = last ? 'hidden' : '';
  $('#fxbtn').style.visibility = cur.dataset.fx ? '' : 'hidden';
  history.replaceState(null, '', '#' + (state.slide + 1));
}
const next = () => state.step < steps(state.slide) - 1 ? go(state.slide, state.step + 1) : go(state.slide + 1, 0);
const prev = () => state.step > 0 ? go(state.slide, state.step - 1) : go(state.slide - 1, 99);
$$('[data-tab]').forEach(b => b.addEventListener('click', () => go(state.slide, +b.dataset.tab)));
$('#next').addEventListener('click', next); $('#prev').addEventListener('click', prev);

/* ---------- формула по кнопке ---------- */
const box = $('#formula');
function closeFormula() { box.classList.remove('on'); $('#fxbtn').classList.remove('act'); }
$('#fxbtn').addEventListener('click', e => {
  e.stopPropagation(); if (box.classList.contains('on')) return closeFormula();
  const [f, say] = slides[state.slide].dataset.fx.split('|'); $('p', box).textContent = f; $('span', box).textContent = say;
  box.classList.add('on'); $('#fxbtn').classList.add('act');
});
stage.addEventListener('click', closeFormula);

/* ---------- музыка и полный экран ---------- */
function music(on) { Sound.setMusic(on); $('#music').textContent = 'Музыка: ' + (on ? 'вкл.' : 'выкл.'); $('#music').setAttribute('aria-pressed', on); }
$('#music').addEventListener('click', () => music(!Sound.musicOn));
$('#vol').addEventListener('input', e => Sound.setVolume(e.target.value / 100));
$('#begin').addEventListener('click', e => { music(true); Field.kick(2); e.currentTarget.classList.add('gone'); });
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
$('#full').addEventListener('click', full);
document.addEventListener('fullscreenchange', () => $('#full').textContent = document.fullscreenElement ? 'Свернуть' : 'На весь экран');

/* ---------- клавиатура ---------- */
document.addEventListener('pointerup', () => setTimeout(() => document.activeElement && document.activeElement.blur(), 0));
document.addEventListener('keyup', e => Grand.type(e, false));
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (Grand.opened) { if (e.code === 'Escape') Grand.close(); else if (Grand.type(e, true)) e.preventDefault(); return; }
  const el = document.activeElement, key = e.code;
  if (el && el.type === 'range' && key.startsWith('Arrow')) return;
  if (el && el.tagName === 'BUTTON' && (key === 'Enter' || key === 'Space')) return;
  const main = () => { const b = state.slide ? $('[data-main]', slides[state.slide]) : $('#begin'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
  const act = { ArrowRight: next, PageDown: next, Space: next, ArrowLeft: prev, PageUp: prev, Home: () => go(0), End: () => go(slides.length - 1), KeyF: full, KeyM: () => music(!Sound.musicOn), Enter: main, Escape: closeFormula }[key];
  if (act) { e.preventDefault(); if (!e.repeat || key.startsWith('Arrow')) act(); }
});

/* ---------- кадр: то, что должно идти точно за звуком ---------- */
const fx = $('#fx').getContext('2d'), hand = $('#hand');
let dirty = false, thump = -1, lastT = 0;
/* ================= 6. Stayin' Alive =================
   Официальный отрывок Apple (30 секунд) загружается из интернета заранее, при открытии страницы.
   Если интернета нет, вместо песни играет простой ритм в том же темпе. */
const SONG = { url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/36/ed/d6/36edd6a5-2093-3aea-43f3-318f2b75373b/mzaf_14646237435212422067.plus.aac.p.m4a', bpm: 103.55, first: .562, end: 22 };
const HEART = 60 / SONG.bpm; // секунд между ударами
let song = null, loading = null;
const loadSong = () => loading = loading || fetch(SONG.url).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); })
  .then(b => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b)).then(b => song = b).catch(() => { loading = null; });
loadSong();
const songBtn = $('#song');
songBtn.addEventListener('click', async () => {
  Sound.init(); if (!song) await Promise.race([loadSong(), new Promise(r => setTimeout(r, 4000))]);
  $('#song-by').textContent = song ? 'Отрывок: Apple Music' : 'Нет интернета: играет только ритм';
  toggle(songBtn, () => {
    if (song) return Sound.record(song, .62, SONG.end);
    Sound.loop(HEART / 2, (i, t, out) => { if (i % 2) Sound.drums.hat(t, out); else Sound.drums[i % 4 ? 'clap' : 'kick'](t, out); });
  }, !!song);
});
function pulse(p) { // форма линии на кардиограмме, p от 0 до 1
  const b = (c, w, h) => h * Math.exp(-(((p - c) / w) ** 2));
  return b(.12, .035, 22) - b(.22, .012, 26) + b(.25, .014, 170) - b(.285, .014, 60) + b(.48, .05, 34);
}
(function frame(ms) {
  requestAnimationFrame(frame);
  const id = slides[state.slide].id, t = ms / 1000, s = Sound.time;
  if (id === 's-spiral') placeLabels();
  if (id === 's-melody') {
    const want = tones.map(noteY); contour = contour.map((y, i) => y + (want[i] - y) * .16);
    $('#contour path').setAttribute('d', contour.map((y, i) => (i ? 'L' : 'M') + (20 + RIGHT[i][0] / 44 * 1640) + ' ' + y.toFixed(1)).join(''));
  }
  if (active === go5) {
    const pos = Math.max(0, s) / stepLen(), i = Math.floor(pos);
    hand.style.opacity = .9; hand.setAttribute('transform', `rotate(${pos % 16 / 16 * 360})`);
    if (i !== beatStep) {
      beatStep = i;
      TRACKS.forEach(k => { const c = grid[k.id][i % 16]; if (c.classList.contains('on')) { flash(c, 110); if (k.id === 'kick') Field.kick(1.3); else if (k.id === 'clap') Field.kick(.7); } });
    }
  } else if (beatStep !== -2) { beatStep = -2; hand.style.opacity = 0; goIcon(false); }
  if (dirty) { fx.clearRect(0, 0, 1920, 1080); dirty = false; }
  const dt = Math.min(.05, t - lastT); lastT = t;
  if (id === 's-sand') { dirty = true; Plate.draw(fx, $('#plate')); }
  if (id === 's-end' && state.step === 2) { dirty = true; Finale.draw(fx, dt); }
  const singing = active === songBtn; $('#s-heart').classList.toggle('singing', singing);
  if (id === 's-heart') {
    dirty = true;
    // Во время песни сердце бьётся точно по её ударам
    const beat = singing ? s - (song ? SONG.first : 0) + HEART * .25 : t;
    const at = x => { const p = (beat - (1860 - x) / 330) / HEART; return 858 - pulse(p - Math.floor(p)) * .75; };
    fx.lineJoin = 'round';
    [[16, .16], [6, 1]].forEach(([w, a]) => {
      const g = fx.createLinearGradient(1010, 0, 1860, 0); g.addColorStop(0, 'rgba(255,60,110,0)'); g.addColorStop(.35, `rgba(255,60,110,${a})`); g.addColorStop(1, `rgba(255,190,210,${a})`);
      fx.strokeStyle = g; fx.lineWidth = w; fx.beginPath(); for (let x = 1010; x <= 1860; x += 3) fx.lineTo(x, at(x)); fx.stroke();
    });
    fx.fillStyle = '#fff'; fx.beginPath(); fx.arc(1860, at(1860), 11, 0, TAU); fx.fill();
    const n = Math.floor(beat / HEART - .25); if (n !== thump) { thump = n; Field.kick(singing ? 1.6 : 1.15); }
  }
})(0);

/* ---------- масштаб сцены под экран ---------- */
function fit() { stage.style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)}) translate(-50%,-50%)`; }
addEventListener('resize', fit); fit();
preset('Рок'); goIcon(false);
go(Math.max(0, Math.min(slides.length - 1, (parseInt(location.hash.slice(1)) || 1) - 1)));
document.fonts.load('700 40px Unbounded', 'Спасибо').catch(() => {});
