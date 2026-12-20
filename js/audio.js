/* Весь звук презентации.
   Рояль настоящий (записи Yamaha C5 лежат в assets/audio/piano-samples.js),
   барабаны и фоновую музыку создаёт браузер. */
const Sound = (() => {
  let ctx, master, analyser, musicGain, liveGain, demoGain, room, buf, noise;
  let musicOn = false, volume = 0.45, hold = false, musicTimer = null, nextChord = 0, chordNo = 0;
  let demo = null; // то, что играет сейчас: {bus, timers, t0, onEnd}

  /* ---------- рояль: загружаем записи сразу, ещё до первого касания ---------- */
  const SEMI = { C: 0, Ds: 3, Fs: 6, A: 9 }, bank = [];
  const ready = (async () => {
    const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 44100);
    await Promise.all(Object.entries(PIANO_SAMPLES).map(async ([name, b64]) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const [, n, o] = name.match(/^([A-Z]s?)(\d)$/);
      bank.push({ midi: 12 * (+o + 1) + SEMI[n], buffer: await off.decodeAudioData(bytes.buffer) });
    }));
    bank.sort((a, b) => a.midi - b.midi);
  })();

  function init() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      master = ctx.createDynamicsCompressor();
      master.threshold.value = -14; master.ratio.value = 5; master.attack.value = 0.004; master.release.value = 0.2;
      analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
      buf = new Float32Array(2048);
      musicGain = ctx.createGain(); musicGain.gain.value = 0;
      demoGain = ctx.createGain(); demoGain.gain.value = 0.9;
      liveGain = ctx.createGain(); liveGain.gain.value = 0.9;
      // Эхо зала: к сухому звуку добавляем немного отражений
      room = ctx.createConvolver(); room.buffer = hall(2.4);
      const wet = ctx.createGain(); wet.gain.value = 0.2;
      room.connect(wet); wet.connect(master);
      [musicGain, demoGain, liveGain].forEach(g => { g.connect(master); g.connect(room); });
      master.connect(analyser); analyser.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function hall(sec) {
    const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * k);
        d[i] = lp * (1 - k) ** 3.2;
      }
    }
    return b;
  }

  /* Одна нота рояля. Возвращает функцию «отпустить клавишу» */
  function strike(midi, { when = ctx.currentTime, vel = 0.8, dur = 0, out = liveGain } = {}) {
    if (!bank.length) return () => {};
    const s = bank.reduce((a, b) => Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a);
    const src = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    src.buffer = s.buffer; src.playbackRate.value = 2 ** ((midi - s.midi) / 12);
    lp.type = 'lowpass'; lp.frequency.value = 1400 + vel * vel * 14000; // тихая нота мягче
    g.gain.value = vel * 2.2; // записи тихие, поднимаем
    src.connect(lp); lp.connect(g); g.connect(out); src.start(when);
    let done = false;
    const release = (t = ctx.currentTime) => {
      if (done) return; done = true;
      g.gain.setTargetAtTime(0, t, 0.09); src.stop(t + 0.7);
    };
    if (dur) release(when + dur);
    return release;
  }

  /* ---------- барабаны ---------- */
  function env(t, peak, dec, out) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
    g.connect(out); return g;
  }
  function hiss(t, dec, type, f, q, peak, out) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
    s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q;
    s.connect(b); b.connect(env(t, peak * PUNCH, dec, out));
    s.start(t, Math.random() * 0.5); s.stop(t + dec + 0.02);
  }
  const PUNCH = 0.46; // громкость барабанов относительно рояля
  const drums = {
    kick(t, out) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(47, t + 0.11);
      o.connect(env(t, PUNCH * 1.25, 0.42, out)); o.start(t); o.stop(t + 0.45);
      hiss(t, 0.015, 'highpass', 2500, 0.5, 0.35, out);
    },
    clap(t, out) {
      [0, 0.011, 0.023].forEach(d => hiss(t + d, 0.03, 'bandpass', 1500, 1.1, 0.75, out));
      hiss(t + 0.03, 0.2, 'bandpass', 1300, 0.8, 0.6, out);
    },
    hat(t, out) { hiss(t, 0.055, 'highpass', 8200, 0.7, 0.32, out); },
    piano(t, out, midi) {
      strike(midi, { when: t, vel: 0.62, dur: 0.5, out });
      strike(midi - 12, { when: t, vel: 0.4, dur: 0.5, out });
    }
  };

  /* ---------- фоновая музыка: мягкие аккорды и редкий рояль ---------- */
  const CHORDS = [[45, 57, 61, 64, 71], [42, 57, 61, 66, 69], [38, 57, 62, 66, 73], [40, 56, 59, 64, 71]], BAR = 8;
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function chord(t, notes) {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(380, t);
    lp.frequency.linearRampToValueAtTime(900, t + BAR / 2);
    lp.frequency.linearRampToValueAtTime(380, t + BAR + 2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 2.5);
    g.gain.setValueAtTime(0.05, t + BAR - 0.5);
    g.gain.linearRampToValueAtTime(0, t + BAR + 2);
    lp.connect(g); g.connect(musicGain);
    notes.slice(0, 4).forEach((m, i) => [-6, 6].forEach(d => {
      const o = ctx.createOscillator();
      o.type = i ? 'sawtooth' : 'triangle'; o.frequency.value = hz(m); o.detune.value = d;
      o.connect(lp); o.start(t); o.stop(t + BAR + 2.1);
    }));
    [0, 1, 2, 3.5, 5, 6].forEach((dt, i) =>
      strike(notes[1 + (i * 2 + chordNo) % 4] + 12, { when: t + dt, vel: 0.2, dur: 3, out: musicGain }));
  }
  function tick() {
    if (nextChord < ctx.currentTime) nextChord = ctx.currentTime + 0.1;
    while (nextChord < ctx.currentTime + 2) { chord(nextChord, CHORDS[chordNo % 4]); chordNo++; nextChord += BAR; }
  }
  function applyMusic(sec = 1.2) {
    if (!ctx) return;
    const g = musicGain.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(musicOn && !demo && !hold ? volume : 0, now, sec / 3);
  }
  function setMusic(on) {
    init(); musicOn = on;
    if (on && !musicTimer) ready.then(() => { if (!musicTimer) { tick(); musicTimer = setInterval(tick, 500); } });
    applyMusic();
  }

  /* ---------- один общий «проигрыватель» для примеров ---------- */
  function open(onEnd, dry) { // dry: готовая запись, эхо зала ей не нужно
    init(); stop();
    const bus = ctx.createGain(); bus.connect(dry ? master : demoGain);
    demo = { bus, onEnd, t0: ctx.currentTime + 0.12, timers: [] };
    applyMusic(0.3);
    return demo;
  }
  function after(sec, fn) { if (demo) demo.timers.push(setTimeout(fn, sec * 1000 + 120)); }
  function stop() {
    if (!demo) return;
    const d = demo; demo = null;
    d.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
    d.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    setTimeout(() => d.bus.disconnect(), 500);
    applyMusic();
    if (d.onEnd) d.onEnd();
  }
  // Повторяющийся рисунок: step(i, время, куда) вызывается чуть заранее, поэтому ритм ровный
  function loop(len, step) {
    const d = demo; let i = 0;
    const run = () => {
      while (d.t0 + i * len < ctx.currentTime + 0.15) { step(i, d.t0 + i * len, d.bus); i++; }
    };
    run(); d.timers.push(setInterval(run, 40));
  }

  return {
    ready, init, strike, drums, setMusic, open, stop, after, loop,
    setVolume(v) { volume = v; applyMusic(0.2); },
    // Фоновая музыка молчит, пока на слайде играют сами
    hold(v) { hold = v; applyMusic(0.6); },
    play(midi, o) { strike(midi, { ...o, when: demo.t0 + (o.at || 0), out: demo.bus }); },
    // Готовая запись: плавно начинаем и плавно заканчиваем
    record(buffer, gain, length) {
      const s = ctx.createBufferSource(), g = demo.bus.gain, t = demo.t0, end = t + length;
      s.buffer = buffer; s.connect(demo.bus); s.start(t);
      g.setValueAtTime(0, t); g.linearRampToValueAtTime(gain, t + 0.25); g.setValueAtTime(gain, end - 1.6); g.linearRampToValueAtTime(0, end);
      after(length, stop);
    },
    // Короткая проба звука вне проигрывателя
    tap(name, midi) { init(); drums[name](ctx.currentTime, liveGain, midi); },
    get musicOn() { return musicOn; },
    get playing() { return !!demo; },
    get now() { return ctx ? ctx.currentTime : 0; },
    get time() { return demo ? ctx.currentTime - demo.t0 : -1; },
    get state() { return { ctx: ctx && ctx.state, music: ctx ? musicGain.gain.value : 0, samples: bank.length }; },
    level() {
      if (!ctx) return 0;
      analyser.getFloatTimeDomainData(buf);
      let e = 0; for (let i = 0; i < 1024; i += 4) e += buf[i] * buf[i];
      return Math.min(1, Math.sqrt(e / 256) * 4);
    },
    peak() { if (!ctx) return 0; analyser.getFloatTimeDomainData(buf); return buf.reduce((m, x) => Math.max(m, Math.abs(x)), 0); }
  };
})();
