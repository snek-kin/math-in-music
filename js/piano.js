/* Клавиатура, на которой можно играть пальцами (сразу несколькими), мышкой и с компьютера */
const NOTE = ['до', 'до♯', 'ре', 'ре♯', 'ми', 'фа', 'фа♯', 'соль', 'соль♯', 'ля', 'ля♯', 'си'];
const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);

class Piano {
  constructor(el, { onDown = () => {}, onUp = () => {} } = {}) {
    Object.assign(this, { el, onDown, onUp, keys: new Map(), held: new Map() });
    el.addEventListener('pointerdown', e => { e.preventDefault(); this.move(e.pointerId, e); });
    // Палец можно вести по клавишам, как на настоящем пианино
    el.addEventListener('pointermove', e => { if (this.held.has(e.pointerId)) this.move(e.pointerId, e); });
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => this.lift(e.pointerId)));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  /* from, to: крайние ноты (номера MIDI, 60 = до первой октавы); names: 'all' или 'do' */
  layout({ from, to, width, height, names = 'all' }) {
    this.panic(); this.keys.clear(); this.el.textContent = '';
    Object.assign(this, { width, height });
    let x = 0;
    for (let m = from; m <= to; m++) {
      const b = isBlack(m), k = document.createElement('div'), w = b ? width * 0.58 : width, left = b ? x - w / 2 : x;
      k.className = 'key ' + (b ? 'b' : 'w');
      k.style.cssText = `left:${left}px;width:${w}px;height:${b ? height * 0.63 : height}px`;
      if (!b) {
        x += width;
        if (names === 'all' || m % 12 === 0) { const s = document.createElement('span'); s.textContent = NOTE[m % 12]; k.append(s); }
      }
      this.el.append(k); this.keys.set(m, { el: k, left, w, b });
    }
    this.total = x; this.el.style.width = x + 'px'; this.el.style.height = height + 'px';
  }
  // Какая клавиша под пальцем и как далеко от верха (у края клавиши звук громче)
  at(e) {
    const r = this.el.getBoundingClientRect(), s = r.width / this.total, x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s;
    if (y < -30 || y > this.height + 60) return null;
    let hit = null;
    this.keys.forEach((k, m) => {
      if (x < k.left || x >= k.left + k.w) return;
      if (k.b ? y < this.height * 0.63 : hit === null || !this.keys.get(hit).b) hit = m;
    });
    if (hit === null) return null;
    const len = this.height * (isBlack(hit) ? 0.63 : 1);
    return { m: hit, vel: 0.62 + 0.33 * Math.min(1, Math.max(0, y / len)) };
  }
  move(id, e) {
    const h = this.at(e), old = this.held.get(id);
    if (h && old && old.m === h.m) return;
    this.lift(id); this.press(id, h ? h.m : null, h ? h.vel : 0);
  }
  press(id, m, vel = 0.8) {
    if (m === null || !this.keys.has(m)) { this.held.set(id, { m: null, off() {} }); return; }
    Sound.init();
    this.held.set(id, { m, off: Sound.strike(m, { vel }) });
    this.mark(m, true); this.onDown(m, this.keys.get(m));
  }
  lift(id) {
    const h = this.held.get(id); if (!h) return;
    this.held.delete(id); h.off();
    if (h.m !== null && ![...this.held.values()].some(o => o.m === h.m)) { this.mark(h.m, false); this.onUp(h.m); }
  }
  mark(m, on) { const k = this.keys.get(m); if (k) k.el.classList.toggle('down', on); }
  hint(m) { this.keys.forEach((k, n) => k.el.classList.toggle('hint', n === m)); }
  panic() { [...this.held.keys()].forEach(id => this.lift(id)); }
}

/* ---------- полное пианино на весь экран ---------- */
const Grand = (() => {
  const byId = id => document.getElementById(id), all = q => document.querySelectorAll('#grand ' + q);
  const box = byId('grand'), g = byId('beams').getContext('2d');
  const SCREEN_CM = 166; // ширина экрана 75 дюймов
  const KEY_CM = 2.35;   // ширина белой клавиши настоящего пианино
  const fit = () => Math.min(innerWidth / 1920, innerHeight / 1080);
  const motes = Array.from({ length: 90 }, () => [Math.random() * 1920, Math.random() * 1080, .3 + Math.random() * 1.1, Math.random() * 7]); // парящие огоньки
  let real = true, opened = false, beams = [], sparks = [], song = null, pos = 0, top = 700, left = 0;

  const SONGS = {
    'Jingle Bells': [64, 64, 64, 64, 64, 64, 64, 67, 60, 62, 64, 65, 65, 65, 65, 65, 64, 64, 64, 64, 62, 62, 64, 62, 67, 64, 64, 64, 64, 64, 64, 64, 67, 60, 62, 64, 65, 65, 65, 65, 65, 64, 64, 64, 64, 67, 67, 65, 62, 60],
    'Ода к радости': [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60],
    'К Элизе': [76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69, 71, 64, 68, 71, 72, 64, 76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69, 71, 64, 72, 71, 69]
  };
  const hue = m => 262 + (m - 21) / 87 * 165; // низкие ноты фиолетовые, высокие золотые

  const piano = new Piano(byId('grand-keys'), {
    onDown(m, k) {
      const x = left + k.left + k.w / 2;
      beams.push({ m, x, w: Math.max(12, k.w * 0.8), y0: 0, y1: null });
      for (let i = 0; i < 14; i++) sparks.push({ x, y: top, vx: (Math.random() - .5) * 7, vy: -3 - Math.random() * 9, life: 1, h: hue(m) });
      byId('grand-hint').classList.add('off');
      if (song && m === song[pos]) { pos++; if (pos >= song.length) finish(); else cue(); }
    },
    onUp(m) { beams.forEach(b => { if (b.m === m && b.y1 === null) b.y1 = 0; }); }
  });
  // Подсказка: подсветить следующую клавишу. Если нота та же, мигнуть ещё раз
  function cue() { piano.hint(-1); if (song) { const m = song[pos]; requestAnimationFrame(() => requestAnimationFrame(() => song && piano.hint(m))); } }
  function finish() {
    song = null; piano.hint(-1); tabs();
    for (let i = 0; i < 260; i++) sparks.push({ x: 960 + (Math.random() - .5) * 1500, y: top - 40, vx: (Math.random() - .5) * 10, vy: -6 - Math.random() * 18, life: 1.6, h: 190 + Math.random() * 200 });
  }
  const tabs = () => all('[data-song]').forEach(b => b.classList.toggle('act', song === SONGS[b.dataset.song]));

  function layout() {
    // Сколько точек сцены помещается в одном сантиметре экрана
    const perCm = screen.width / SCREEN_CM / fit(), w = Math.min(35.5, KEY_CM * perCm);
    if (real) piano.layout({ from: 21, to: 108, width: w, height: w / KEY_CM * 15, names: 'do' });
    else piano.layout({ from: 48, to: 84, width: 1780 / 22, height: 340, names: 'all' });
    left = (1920 - piano.total) / 2; top = (real ? 900 : 1010) - piano.height;
    piano.el.parentElement.style.cssText = `left:${left - 28}px;top:${top - 28}px`;
    piano.el.parentElement.classList.toggle('small', real);
    all('[data-size]').forEach(b => b.classList.toggle('act', (b.dataset.size === 'real') === real));
    cue();
  }
  function draw() {
    g.clearRect(0, 0, 1920, 1080);
    if (!opened) return;
    requestAnimationFrame(draw);
    g.globalCompositeOperation = 'lighter';
    motes.forEach(p => {
      p[1] -= p[2]; if (p[1] < -10) p[1] = 1090;
      g.fillStyle = `hsla(${250 + p[0] / 12},90%,72%,${.25 + .25 * Math.sin(p[1] / 40 + p[3])})`; g.beginPath(); g.arc(p[0] + Math.sin(p[1] / 90 + p[3]) * 24, p[1], 1 + p[2] * 2.4, 0, 7); g.fill();
    });
    beams = beams.filter(b => b.y1 === null || top - b.y1 > -80);
    beams.forEach(b => {
      b.y0 += 7; if (b.y1 !== null) b.y1 += 7;
      const y = top - b.y0, h = b.y0 - (b.y1 || 0), c = hue(b.m), gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, `hsla(${c},100%,74%,.25)`); gr.addColorStop(1, `hsla(${c},100%,66%,.95)`);
      g.fillStyle = `hsla(${c},100%,60%,.15)`; g.beginPath(); g.roundRect(b.x - b.w * 1.1, y - 8, b.w * 2.2, h + 16, b.w); g.fill();
      g.fillStyle = gr; g.beginPath(); g.roundRect(b.x - b.w / 2, y, b.w, h, b.w / 2.4); g.fill();
    });
    sparks = sparks.filter(s => (s.life -= 0.022) > 0);
    sparks.forEach(s => {
      s.x += s.vx; s.y += s.vy; s.vy += 0.22;
      g.fillStyle = `hsla(${s.h},100%,75%,${Math.min(1, s.life)})`; g.beginPath(); g.arc(s.x, s.y, 2 + s.life * 4, 0, 7); g.fill();
    });
    g.globalCompositeOperation = 'source-over';
  }
  function open(x = 960, y = 800) {
    if (opened) return;
    box.style.setProperty('--x', x + 'px'); box.style.setProperty('--y', y + 'px');
    opened = true; box.inert = false; box.classList.add('on'); byId('grand-hint').classList.remove('off');
    layout(); requestAnimationFrame(draw);
  }
  function close() {
    if (!opened) return;
    opened = false; piano.panic(); beams = []; sparks = []; song = null; piano.hint(-1); tabs();
    box.classList.remove('on'); box.inert = true;
  }
  all('[data-size]').forEach(b => b.addEventListener('click', () => { real = b.dataset.size === 'real'; beams = []; layout(); }));
  all('[data-song]').forEach(b => b.addEventListener('click', () => { const s = SONGS[b.dataset.song]; song = song === s ? null : s; pos = 0; cue(); tabs(); }));
  byId('grand-close').addEventListener('click', close);
  addEventListener('resize', () => opened && layout());

  /* Игра с обычной клавиатуры: нижний ряд Z..M и верхний Q..P */
  const CODE = {};
  ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM'].forEach((c, i) => CODE[c] = 48 + i);
  ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'].forEach((c, i) => CODE[c] = 60 + i);
  function type(e, down) {
    const m = CODE[e.code]; if (m === undefined) return false;
    if (!down) piano.lift(e.code); else if (!e.repeat && !piano.held.has(e.code)) piano.press(e.code, m);
    return true;
  }
  return {
    open, close, type, piano,
    get opened() { return opened; },
    // Ширина белой клавиши в сантиметрах на экране 75 дюймов (для проверки)
    get keyCm() { return piano.width * fit() / screen.width * SCREEN_CM; }
  };
})();
