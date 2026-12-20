/* Поле частиц: одни и те же светящиеся точки на каждом слайде складываются
   в новую фигуру (наушники, узор, сердце, спираль, созвездие...).
   Всё движение считает видеокарта, поэтому нагрузка небольшая. */
const Field = (() => {
  const N = 24000, F = 1400, cv = document.getElementById('field');
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const A = new Float32Array(N * 3), B = new Float32Array(N * 3);   // откуда и куда летит точка
  const CA = new Float32Array(N * 3), CB = new Float32Array(N * 3); // цвет до и после
  const R = new Float32Array(N * 4).map(() => Math.random());
  const cur = { cx: 960, cy: 540, ry: 0, rx: 0, wave: 0, jit: 4, alpha: 0, size: 7 };
  let scene = { center: [960, 540] }, m = 1, beat = 0, level = 0, born = 0, count = N, last = 0, slow = 0, time = 0;
  let prog; const loc = {}, bufs = {};

  const VS = `
  attribute vec3 a,b,ca,cb; attribute vec4 r;
  uniform float m,t,wave,beat,level,jit,alpha,size,ry,rx; uniform vec2 c;
  varying vec4 col;
  void main(){
    float k=clamp(m*1.6-r.x*.6,0.,1.); k=k*k*(3.-2.*k);
    float mid=sin(3.14159*k);
    vec3 p=mix(a,b,k);
    p+=mid*vec3(sin(r.y*40.+t)*190.,cos(r.z*40.+t*1.1)*190.,sin(r.w*40.)*260.);
    p+=jit*vec3(sin(t*(1.+r.y*2.)+r.z*50.),cos(t*(1.+r.z*2.)+r.y*50.),sin(t+r.w*50.));
    p.y+=wave*(sin(p.x*.0055+t*1.1)*36.+sin(p.z*.010-t*.9)*30.+sin((p.x+p.z)*.0037+t*.5)*46.)*(1.+level*1.6);
    p*=1.+beat*(.05+.09*r.y);
    float x=p.x*cos(ry)+p.z*sin(ry), z=-p.x*sin(ry)+p.z*cos(ry);
    float y=p.y*cos(rx)-z*sin(rx); z=p.y*sin(rx)+z*cos(rx);
    float s=1400./(1400.+max(z,-1100.));
    vec2 q=vec2(x,y)*s+c;
    gl_Position=vec4(q.x/960.-1.,1.-q.y/540.,0.,1.);
    float big=step(.985,r.w);
    gl_PointSize=size*s*(.55+r.w*.75+big*1.6)*(1.+level*.5+beat*.5);
    float tw=.62+.38*sin(t*(1.+r.z*3.)+r.y*60.);
    col=vec4(mix(ca,cb,k),1.)*alpha*tw*clamp(s*s*.95,.12,1.35);
  }`;
  const FS = `precision mediump float; varying vec4 col;
  void main(){ float d=length(gl_PointCoord-.5)*2.; float g=max(0.,1.-d); gl_FragColor=col*(g*g*1.1+(1.-smoothstep(0.,.45,d))*.6); }`;

  function boot() {
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); gl.useProgram(prog);
    ['m', 't', 'wave', 'beat', 'level', 'jit', 'alpha', 'size', 'ry', 'rx', 'c'].forEach(n => loc[n] = gl.getUniformLocation(prog, n));
    [['a', A, 3], ['b', B, 3], ['ca', CA, 3], ['cb', CB, 3], ['r', R, 4]].forEach(([n, data, size]) => {
      const b = bufs[n] = gl.createBuffer(), l = gl.getAttribLocation(prog, n);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0);
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
  }
  const send = (n, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[n]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); };

  /* Новая сцена: частицы летят оттуда, где они сейчас, в новую фигуру */
  function set(s) {
    if (!gl) return;
    const keep = s.shape === scene.shape;
    scene = { ry: () => 0, rx: 0, wave: 0, jit: 4, alpha: 0.6, size: 7, ...s };
    if (keep) return;
    count = N; slow = 0;
    for (let i = 0; i < N; i++) {
      let k = Math.min(1, Math.max(0, m * 1.6 - R[i * 4] * 0.6)); k = k * k * (3 - 2 * k);
      for (let j = i * 3; j < i * 3 + 3; j++) { A[j] += (B[j] - A[j]) * k; CA[j] += (CB[j] - CA[j]) * k; }
    }
    const o = { p: [0, 0, 0], c: [1, 1, 1] };
    for (let i = 0; i < N; i++) { scene.shape(i, N, o); B.set(o.p, i * 3); CB.set(o.c, i * 3); }
    send('a', A); send('b', B); send('ca', CA); send('cb', CB);
    m = still ? 1 : 0; born = time;
  }
  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ms - last) / 1000); last = ms; time += still ? 0 : dt;
    // Слабый компьютер: рисуем меньше точек
    slow += ((dt > 0.03 ? 1 : 0) - slow) * 0.02;
    if (slow > 0.6 && count > 7000) { count = Math.floor(count * 0.7); slow = 0; }
    level += (Sound.level() - level) * 0.2; beat *= Math.exp(-dt * 7); m = Math.min(1, m + dt / 1.7);
    const e = 1 - Math.exp(-dt * 3.2), go = (k, v) => cur[k] += (v - cur[k]) * e, S = scene;
    if (S.live) { S.live(B, dt); send('b', B); } // сцена сама двигает каждую точку
    go('cx', S.center[0]); go('cy', S.center[1]); go('rx', S.rx || 0); go('wave', S.wave || 0);
    go('jit', S.jit || 0); go('alpha', S.alpha || 0); go('size', S.size || 7); go('ry', S.ry ? S.ry(time - born) : 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const u = { m, t: time, wave: cur.wave, beat, level, jit: cur.jit, alpha: cur.alpha, size: cur.size, ry: cur.ry, rx: cur.rx };
    for (const k in u) gl.uniform1f(loc[k], u[k]);
    gl.uniform2f(loc.c, cur.cx, cur.cy);
    gl.drawArrays(gl.POINTS, 0, count);
  }
  if (gl) { boot(); requestAnimationFrame(frame); }

  return {
    set,
    kick(v = 1) { beat = Math.max(beat, v); },
    get count() { return count; },
    // Где на экране окажется точка фигуры (нужно для подписей)
    project([px, py, pz]) {
      const { ry, rx, cx, cy } = cur;
      const x = px * Math.cos(ry) + pz * Math.sin(ry), z = -px * Math.sin(ry) + pz * Math.cos(ry);
      const y = py * Math.cos(rx) - z * Math.sin(rx), zz = py * Math.sin(rx) + z * Math.cos(rx), s = F / (F + zz);
      return [x * s + cx, y * s + cy, s];
    }
  };
})();

/* ---------- фигуры: каждая функция говорит, где стоять точке номер i ---------- */
const Shapes = (() => {
  const rnd = Math.random, TAU = Math.PI * 2, gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.7;
  const V = [.60, .42, 1], C = [.22, .88, 1], P = [1, .36, .68], G = [1, .80, .36], W = [.9, .9, 1];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), dim = (c, k) => c.map(v => v * k);
  const put = (o, x, y, z, c) => { o.p[0] = x; o.p[1] = y; o.p[2] = z; o.c = c; };

  const ocean = (i, n, o) => {
    const x = (rnd() - .5) * 3600, z = rnd() ** 1.3 * 2300 - 420;
    put(o, x, 250, z, rnd() < .06 ? P : mix(V, C, Math.min(1, Math.max(0, x / 2600 + .5 + gauss() * .2))));
  };
  const dust = (c1, c2) => (i, n, o) => {
    const a = rnd() * TAU, r = 300 + rnd() ** .6 * 1000;
    put(o, Math.cos(a) * r, Math.sin(a) * r * .62, (rnd() - .5) * 900, dim(mix(c1, c2, rnd()), i % 5 ? .16 : .8));
  };

  const headphones = (i, n, o) => {
    const u = rnd();
    if (u < .34) { // дужка
      const a = Math.PI * (1 + rnd()), t = rnd() * TAU, r = 20 * Math.sqrt(rnd()) + 6;
      put(o, Math.cos(a) * (285 + Math.cos(t) * r), Math.sin(a) * (300 + Math.cos(t) * r) + 30, Math.sin(t) * r * 2.2, mix(V, C, rnd()));
    } else if (u < .80) { // чашки
      const s = rnd() < .5 ? -1 : 1, a = rnd() * TAU, b = Math.acos(2 * rnd() - 1), r = .86 + rnd() * .14;
      put(o, s * 275 + Math.sin(b) * Math.cos(a) * 72 * r, 95 + Math.sin(b) * Math.sin(a) * 150 * r, Math.cos(b) * 135 * r, mix(P, V, rnd()));
    } else { // волны звука
      const s = rnd() < .5 ? -1 : 1, k = 1 + Math.floor(rnd() * 2), a = (rnd() - .5) * 1.7, r = 70 * k + 60;
      put(o, s * (300 + Math.cos(a) * r), 95 + Math.sin(a) * r * 1.25, gauss() * 8, dim(mix(C, W, rnd() * .5), 1.15 - k * .25));
    }
  };

  const heart = (i, n, o) => {
    const a = rnd() * TAU, b = Math.acos(2 * rnd() - 1), d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    let lo = 0, hi = 1.7;
    for (let k = 0; k < 14; k++) {
      const r = (lo + hi) / 2, x = d[0] * r, y = d[1] * r, z = d[2] * r, q = x * x + y * y + 2.25 * z * z - 1;
      if (q * q * q - x * x * y * y * y - .1125 * z * z * y * y * y < 0) lo = r; else hi = r;
    }
    const r = lo * (i % 5 ? 1 : Math.cbrt(rnd())) * 300;
    put(o, d[0] * r, -d[1] * r - 20, d[2] * r, dim(mix([1, .16, .36], P, rnd()), i % 37 ? 1 : 1.8));
  };

  const ring = (i, n, o) => {
    const a = rnd() * TAU, r = i % 3 ? 462 + gauss() * 14 : 480 + rnd() ** 2 * 420;
    put(o, Math.cos(a) * r, Math.sin(a) * r, gauss() * 50, dim(mix(mix(V, C, (Math.cos(a) + 1) / 2), P, rnd() * .4), i % 3 ? .9 : .4));
  };

  // Нотный круг и винтовая лестница: p это номер шага, 12 шагов = один оборот
  const helixPos = (p, tall) => { const a = p / 12 * TAU; return [Math.sin(a) * 285, tall ? 330 - p / 36 * 660 : 0, Math.cos(a) * 285]; };
  const helix = tall => (i, n, o) => {
    const p = rnd() * 36, q = helixPos(p, tall), s = i % 4 ? 5 : 16, h = p % 12 / 12;
    put(o, q[0] + gauss() * s, q[1] + gauss() * s * .7, q[2] + gauss() * s, h < .5 ? mix(V, C, h * 2) : mix(C, P, h * 2 - 1));
  };

  const face = happy => (i, n, o) => {
    const c = happy ? mix(G, [1, .55, .2], rnd()) : mix([.30, .55, 1], C, rnd()), u = rnd(), a = rnd() * TAU;
    let x, y;
    if (u < .46) { const r = 300 + gauss() * 12; x = Math.cos(a) * r; y = Math.sin(a) * r; }
    else if (u < .64) { const s = rnd() < .5 ? -1 : 1, r = 36 * Math.sqrt(rnd()); x = s * 108 + Math.cos(a) * r; y = -85 + Math.sin(a) * r * 1.35; }
    else if (u < .86) { const t = Math.PI * (.16 + rnd() * .68), r = 178 + gauss() * 13; x = Math.cos(t) * r; y = happy ? Math.sin(t) * r * .95 - 10 : 255 - Math.sin(t) * r * .95; }
    else if (happy) { const k = Math.floor(rnd() * 14) / 14 * TAU, r = 350 + rnd() * 80; x = Math.cos(k) * r + gauss() * 5; y = Math.sin(k) * r + gauss() * 5; }
    else { // дождь и слеза
      x = Math.floor(rnd() * 26 - 13) * 44 + gauss() * 2; y = (rnd() - .5) * 900;
      if (Math.hypot(x, y) < 330) { const r = 26 * Math.sqrt(rnd()); x = -108 + Math.cos(a) * r * .7; y = 30 + Math.sin(a) * r * 1.3; }
    }
    put(o, x, y, gauss() * 16, c);
  };

  // «Картинка звука» и созвездие из самых ярких точек
  const PEAKS = [];
  { let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 24; k++) PEAKS.push([-450 + k * 38 + r() * 16, 215 - [0, 190, 90, 300, 150, 360, 60, 250][k * 5 % 8] - r() * 60]); }
  const spectro = (i, n, o) => {
    let x, y, b;
    if (i % 5 < 3) { const p = PEAKS[i % 24], h = 1 + (i >> 5) % 3; x = p[0] + rnd() ** 2 * 110; y = p[1] + (h - 1) * 78 * (i % 2 ? 1 : -1) + gauss() * 10; b = 1.1 / h; }
    else { x = Math.round((rnd() - .5) * 110) * 9; y = (rnd() - .5) * 560; b = .4; }
    put(o, x, Math.max(-280, Math.min(280, y)), 0, dim(mix(V, P, Math.min(1, b)), b));
  };
  const stars = (i, n, o) => {
    if (i % 3) { const p = PEAKS[(i / 3 | 0) % 24], r = Math.abs(gauss()) * 15, a = rnd() * TAU; put(o, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 0, mix(W, C, rnd())); }
    else put(o, (rnd() - .5) * 2300, (rnd() - .5) * 1200, rnd() * 500, dim(V, .3));
  };

  /* Надпись из частиц: точки садятся на края букв.
     rows: [текст, размер, линия строки, левый край] */
  const words = {};
  const word = (key, rows) => words[key] = words[key] || (() => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), pts = [];
    c.width = 1920; c.height = 1080;
    g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    rows.forEach(([text, px, y, x]) => { g.font = `700 ${px}px Unbounded`; g.letterSpacing = -px * .03 + 'px'; g.fillText(text, x, y); });
    const d = g.getImageData(0, 0, 1920, 1080).data, on = (x, y) => d[(y * 1920 + x) * 4 + 3] > 128;
    for (let y = 2; y < 1078; y++) for (let x = 2; x < 1918; x++) if (on(x, y) && !(on(x - 2, y) && on(x + 2, y) && on(x, y - 2) && on(x, y + 2))) pts.push([x - 960, y - 540]);
    return (i, n, o) => {
      if (i % 12 === 0 || !pts.length) return put(o, (rnd() - .5) * 2000, (rnd() - .5) * 1000, (rnd() - .5) * 500, dim(V, .5));
      const p = pts[Math.floor(rnd() * pts.length)], a = rnd() * TAU, r = i % 3 ? rnd() * 2 : rnd() ** 2 * 16;
      put(o, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 0, mix(mix(V, C, p[0] / 1500 + .5), W, rnd() * .6));
    };
  })();

  return { ocean, dust, headphones, heart, ring, helix, helixPos, face, spectro, stars, PEAKS, word, V, C, P, G };
})();
