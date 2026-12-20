/* Две «живые» сцены: песок на дрожащей пластине и концертный финал */

/* ================= Пластина Хладни =================
   Каждая песчинка прыгает сама. Там, где пластина дрожит сильно, прыжки большие,
   на спокойных линиях прыжков почти нет, поэтому песок постепенно собирается на них. */
const Plate = (() => {
  const N = 24000, SIZE = 720, G = 361, CX = 540, CY = 520;
  const P = new Float32Array(N * 2).map(() => Math.random());                    // где песчинка, от 0 до 1
  const V = new Float32Array(G * G), GX = new Float32Array(G * G), GY = new Float32Array(G * G); // как дрожит пластина
  const up = document.createElement('canvas'), down = document.createElement('canvas'); // участки, которые ходят вверх и вниз
  up.width = up.height = down.width = down.height = 120;
  let mode = null, time = 9, amp = 0, dx = 0, dy = 0;

  function tune(m) { // m = [n, m, знак] или null: просто встряхнуть
    mode = m; time = 0;
    if (!m) return;
    const [a, b, s] = m, pi = Math.PI, at = k => Array.from({ length: G }, (_, i) => [Math.cos(k * pi * i / (G - 1)), -k * pi * Math.sin(k * pi * i / (G - 1))]);
    const A = at(a), B = at(b);
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const i = y * G + x;
      V[i] = A[x][0] * B[y][0] + s * B[x][0] * A[y][0];
      GX[i] = A[x][1] * B[y][0] + s * B[x][1] * A[y][0];
      GY[i] = A[x][0] * B[y][1] + s * B[x][0] * A[y][1];
    }
    [[up, 1, [154, 107, 255]], [down, -1, [56, 225, 255]]].forEach(([c, sign, rgb]) => {
      const g = c.getContext('2d'), im = g.createImageData(120, 120);
      for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) {
        const v = Math.max(0, sign * V[Math.round(y * 360 / 119) * G + Math.round(x * 360 / 119)]);
        im.data.set([...rgb, Math.min(1, v * v * .5) * 255], (y * 120 + x) * 4);
      }
      g.putImageData(im, 0, 0);
    });
  }

  // Один кадр: B это координаты точек, которые рисует видеокарта
  function live(B, dt) {
    time += dt;
    const k = Math.min(1, dt * 50), loud = Sound.level();
    // Сначала сильная дрожь, потом она стихает, но совсем не пропадает
    const want = time < 4 ? 1 : mode ? .13 + loud * .5 : 0;
    amp += (want - amp) * (1 - Math.exp(-dt * (want > amp ? 9 : 2.2)));
    const flow = mode ? .034 * amp * Math.min(1, Math.max(0, (time - .9) / 1.5)) * k : 0;
    const stir = time < 1 ? 1 : 0; // первую секунду песок прыгает по всей пластине
    const hop = (stir ? .1 : .0125) * Math.sqrt(k) * amp, shake = .011 * amp;
    dx = Math.sin(time * 78) * 3.2 * amp; dy = Math.cos(time * 91) * 3.2 * amp;
    for (let i = 0; i < N; i++) {
      let x = P[i * 2], y = P[i * 2 + 1], v = 1;
      const r = Math.random() - .5, q = Math.random() - .5;
      if (mode) {
        const j = Math.round(y * 360) * G + Math.round(x * 360), gx = GX[j], gy = GY[j]; v = V[j];
        const p = v / (gx * gx + gy * gy + 6) * flow * (i % 16 ? 1 : .25);
        x -= gx * p; y -= gy * p; v = Math.abs(v);
      }
      if (stir) v = .45 + v * .4;
      x += r * hop * v; y += q * hop * v;
      P[i * 2] = x = x < 0 ? -x : x > 1 ? 2 - x : x; P[i * 2 + 1] = y = y < 0 ? -y : y > 1 ? 2 - y : y;
      const s = shake * v + (i % 5 ? .0075 : .018);
      B[i * 3] = (x - .5 + q * s) * SIZE + dx; B[i * 3 + 1] = (y - .5 + r * s) * SIZE + dy; B[i * 3 + 2] = 0;
    }
  }
  const shape = (i, n, o) => { // с чего начинаем: ровный слой песка
    o.p[0] = (P[i * 2] - .5) * SIZE; o.p[1] = (P[i * 2 + 1] - .5) * SIZE; o.p[2] = 0;
    o.c = [1, .84 + Math.random() * .1, .45 + Math.random() * .45];
  };
  // Подсветка дрожащих мест и волны вокруг пластины
  function draw(g, el) {
    el.style.transform = `translate(${dx}px,${dy}px)`;
    if (mode && amp > .02) {
      const s = Math.sin(time * 9), x = CX - SIZE / 2 + dx, y = CY - SIZE / 2 + dy;
      g.globalAlpha = .62 * amp * (.5 + .5 * s); g.drawImage(up, x, y, SIZE, SIZE);
      g.globalAlpha = .62 * amp * (.5 - .5 * s); g.drawImage(down, x, y, SIZE, SIZE);
    }
    for (let k = 0; k < 4; k++) {
      const p = (time * .8 + k / 4) % 1, d = 390 + p * 92;
      g.globalAlpha = amp * amp * (1 - p) * .55; g.strokeStyle = '#ffcb57'; g.lineWidth = 4 - p * 3;
      g.beginPath(); g.roundRect(CX - d, CY - d, d * 2, d * 2, 14 + p * 70); g.stroke();
    }
    g.globalAlpha = 1;
  }
  return { tune, live, shape, draw, scatter() { for (let i = 0; i < P.length; i++) P[i] = Math.random(); mode = null; time = 9; amp = 0; }, get amp() { return amp; }, get mode() { return mode; },
    // Насколько песок собрался: доля песчинок на спокойных линиях (для проверки)
    get settled() { let c = 0; for (let i = 0; i < N; i++) if (Math.abs(V[Math.round(P[i * 2 + 1] * 360) * G + Math.round(P[i * 2] * 360)]) < .15) c++; return c / N; } };
})();

/* ================= Финал: прожекторы и салют ================= */
const Finale = (() => {
  const rockets = [], sparks = []; let t = 0, next = 0, on = false;
  // Луч с мягкими краями рисуем один раз, потом только поворачиваем картинку
  const BEAMS = [[154, 107, 255], [56, 225, 255], [255, 92, 174]].map(rgb => {
    const c = document.createElement('canvas'), w = c.width = 95, h = c.height = 325, g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y / h, u = (x - 47) / (2 + p * 22);
      im.data.set([...rgb, 255 * (.75 * Math.exp(-u * u) * (1 - p) ** 1.3)], (y * w + x) * 4);
    }
    g.putImageData(im, 0, 0); return c;
  });
  const COLORS = ['#ffcb57', '#ff5cae', '#38e1ff', '#9a6bff', '#f8f5ff'];
  function burst(x, y, size = 1) {
    const c = COLORS[Math.floor(Math.random() * 5)], c2 = COLORS[Math.floor(Math.random() * 5)], ring = Math.random() < .35;
    for (let i = 0; i < 130 * size; i++) {
      const a = Math.random() * Math.PI * 2, v = (ring ? 17 + Math.random() * 2 : Math.sqrt(Math.random()) * 23) * size;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, fade: .008 + Math.random() * .011, c: i % 4 ? c : c2, w: 3 + Math.random() * 4 });
    }
    if (sparks.length > 2400) sparks.splice(0, sparks.length - 2400);
  }
  function rocket(x = 160 + Math.random() * 1600, y = Math.random() < .6 ? 70 + Math.random() * 160 : 740 + Math.random() * 130) { rockets.push({ x: x + (Math.random() - .5) * 200, y: 990, tx: x, ty: y, p: 0 }); }
  function start() { on = true; t = 0; next = 2.1; rockets.length = sparks.length = 0; }
  function draw(g, dt) {
    if (!on) return;
    const was = t, k = Math.min(2, dt * 60); t += dt;
    g.globalCompositeOperation = 'lighter';
    // Лучи прожекторов загораются по очереди
    for (let i = 0; i < 7; i++) {
      const power = Math.min(1, Math.max(0, t - i * .14) * 2.5); if (!power) continue;
      const x = 60 + i * 300;
      g.save(); g.globalAlpha = power * (.55 + .3 * Sound.level()); g.translate(x, -40); g.rotate(Math.sin(t * .5 + i * 1.3) * .45 + (x - 960) / 3600);
      g.drawImage(BEAMS[i % 3], -190, 0, 380, 1300); g.restore();
    }
    // Надпись зажглась: сразу залп по краям
    if (was < 1.7 && t >= 1.7) { burst(170, 260, 1.2); burst(1750, 260, 1.2); burst(960, 130, 1.2); burst(420, 830, .9); burst(1500, 830, .9); }
    if (t > next) { rocket(); if (Math.random() < .4) rocket(); next = t + .45 + Math.random() * .7; }
    g.lineCap = 'round';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i], e = q => 1 - (1 - q) ** 2, a = e(r.p), b = e(Math.min(1, r.p += dt * 1.25));
      g.strokeStyle = 'rgba(255,225,170,.9)'; g.lineWidth = 4; g.beginPath();
      g.moveTo(r.x + (r.tx - r.x) * Math.max(0, a - .05), r.y + (r.ty - r.y) * Math.max(0, a - .05)); g.lineTo(r.x + (r.tx - r.x) * b, r.y + (r.ty - r.y) * b); g.stroke();
      if (r.p >= 1) { rockets.splice(i, 1); burst(r.tx, r.ty, .8 + Math.random() * .45); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i], x = s.x, y = s.y, drag = .955 ** k;
      s.vx *= drag; s.vy = s.vy * drag + .085 * k; s.x += s.vx * k; s.y += s.vy * k; s.life -= s.fade * k;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, s.life * 1.6) * (s.life < .35 ? .4 + Math.random() * .6 : 1); g.strokeStyle = s.c; g.lineWidth = s.w * s.life + .6;
      g.beginPath(); g.moveTo(x - s.vx * 1.2, y - s.vy * 1.2); g.lineTo(s.x, s.y); g.stroke();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  return { start, stop() { on = false; }, burst, draw };
})();
