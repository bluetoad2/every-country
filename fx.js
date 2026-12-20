'use strict';
// Looks and sounds. Everything here is drawn or synthesised by code, so there are no extra files to download.
const FX = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

  // ---------- sound ----------
  const SOUND_KEY = 'every-country-sound';
  let soundOn = store.get(SOUND_KEY) !== 'off', audio = null;
  function note(freq, at, length, { type = 'sine', volume = 0.16, slideTo } = {}) {
    const t = audio.currentTime + at, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(t); osc.stop(t + length + 0.02);
  }
  const SOUNDS = {
    pick: () => note(420, 0, 0.11, { slideTo: 620, volume: 0.09 }),
    // The right-answer chime climbs with the streak
    right: streak => { const base = 523 * 2 ** (Math.min(Math.max(streak - 1, 0), 7) / 12); note(base, 0, 0.16, { type: 'triangle' }); note(base * 1.26, 0.09, 0.16, { type: 'triangle' }); note(base * 1.5, 0.18, 0.34, { type: 'triangle' }); },
    // A near miss sounds higher than a far one: 0 is very close, 3 is the other side of the world
    miss: heat => { const f = [440, 330, 247, 185][heat]; note(f, 0, 0.13, { type: 'triangle' }); note(f * 0.89, 0.12, 0.22, { type: 'triangle' }); },
    wrong: () => note(196, 0, 0.32, { type: 'triangle', slideTo: 110, volume: 0.2 }),
    finish: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, i === 3 ? 0.6 : 0.2, { type: 'triangle' })),
  };
  function play(name, arg) {
    if (!soundOn) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      SOUNDS[name](arg);
    } catch (e) { console.error(e); }
  }
  const toggleSound = () => { soundOn = !soundOn; store.set(SOUND_KEY, soundOn ? 'on' : 'off'); play('pick'); return soundOn; };

  // ---------- stars, glow and shading ----------
  function sky(map, isGlobe) {
    const box = map.getContainer(), stars = document.createElement('canvas'), air = document.createElement('div');
    stars.className = 'stars'; air.className = 'air';
    box.prepend(stars);
    map.getCanvasContainer().after(air);
    const draw = () => {
      const w = stars.width = innerWidth, h = stars.height = innerHeight, c = stars.getContext('2d');
      let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < w * h / 4200; i++) {
        c.globalAlpha = 0.15 + rnd() * 0.65; c.fillStyle = rnd() < 0.2 ? '#f6dfa0' : '#dff3f5';
        c.beginPath(); c.arc(rnd() * w, rnd() * h, 0.4 + rnd() ** 3 * 1.3, 0, 7); c.fill();
      }
    };
    // Keep the glow wrapped round the globe: work out how big the sphere looks on screen
    const place = () => {
      const w = box.clientWidth, h = box.clientHeight, p = map.getPadding(), eye = 1.5 * h;
      const R = 512 * 2 ** map.getZoom() / (2 * Math.PI) / Math.cos(map.getCenter().lat * Math.PI / 180);
      const seen = R * eye / Math.sqrt((eye + R) ** 2 - R * R);
      air.hidden = !isGlobe() || seen > 1600;
      if (!air.hidden) air.style.transform = `translate(${(w + p.left - p.right) / 2 - 500}px, ${(h + p.top - p.bottom) / 2 - 500}px) scale(${seen / 400})`;
    };
    draw(); place();
    addEventListener('resize', draw);
    map.on('render', place);
  }

  // ---------- slow spin while nobody is touching it ----------
  function spin(map, allowed) {
    let touched = performance.now(), last = 0;
    const wake = () => { touched = performance.now(); };
    for (const t of ['pointerdown', 'wheel', 'keydown', 'touchmove']) addEventListener(t, wake, { passive: true });
    map.on('mousemove', wake);
    const step = now => {
      requestAnimationFrame(step);
      const dt = Math.min(now - last, 50); last = now;
      if (now - touched < 4000 || calm.matches || document.hidden || map.isMoving() || !allowed()) return;
      const c = map.getCenter();
      map.jumpTo({ center: [c.lng + dt * 0.003, c.lat] });
    };
    requestAnimationFrame(step);
  }

  function ripple(map, at) {
    if (calm.matches) return;
    const n = document.createElement('div');
    n.className = 'ripple'; n.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
    const m = new maplibregl.Marker({ element: n }).setLngLat(at).addTo(map);
    setTimeout(() => m.remove(), 2200);
  }
  function confetti(colors) {
    if (calm.matches) return;
    const from = document.querySelector('#panel').getBoundingClientRect();
    for (let i = 0; i < 46; i++) {
      const n = document.createElement('i'), x = (Math.random() - 0.5) * 620, up = 120 + Math.random() * 260, turn = Math.random() * 900 - 450;
      n.className = 'bit'; n.style.cssText = `left:${from.left + from.width / 2}px;top:${from.top + 130}px;background:${colors[i % colors.length]}`;
      document.body.append(n);
      n.animate([{ transform: 'none' }, { transform: `translate(${x * 0.7}px, ${-up}px) rotate(${turn / 2}deg)`, easing: 'ease-in', offset: 0.35 }, { transform: `translate(${x}px, ${innerHeight}px) rotate(${turn}deg)` }], { duration: 1700 + Math.random() * 900, easing: 'ease-out' }).onfinish = () => n.remove();
    }
  }
  return { confetti, play, toggleSound, isSoundOn: () => soundOn, sky, spin, ripple, calm, store };
})();

// ---------- distances on a round Earth ----------
const GEO = (() => {
  const rad = Math.PI / 180;
  const km = ([a, b], [c, d]) => {
    const h = Math.sin((d - b) * rad / 2) ** 2 + Math.cos(b * rad) * Math.cos(d * rad) * Math.sin((c - a) * rad / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
  };
  const bearing = ([a, b], [c, d]) => (Math.atan2(Math.sin((c - a) * rad) * Math.cos(d * rad), Math.cos(b * rad) * Math.sin(d * rad) - Math.sin(b * rad) * Math.cos(d * rad) * Math.cos((c - a) * rad)) / rad + 360) % 360;
  const compass = deg => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
  // Nearest point on the border of these shapes. Long straight borders are sampled along the way
  function nearest(from, features, also) {
    let best = also ? { km: km(from, also), at: also } : { km: Infinity };
    const test = at => { const d = km(from, at); if (d < best.km) best = { km: d, at }; };
    for (const { geometry: g } of features) for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) for (const ring of poly)
      for (let i = 1; i < ring.length; i++) {
        const [x, y] = ring[i - 1], [X, Y] = ring[i], n = Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y)) / 0.4) || 1;
        for (let k = 0; k < n; k++) test([x + (X - x) * k / n, y + (Y - y) * k / n]);
      }
    return best;
  }
  // Shortest path between two points, as a smooth line
  function arc(a, b, upTo = 1, n = 64) {
    const v = ([x, y]) => [Math.cos(y * rad) * Math.cos(x * rad), Math.cos(y * rad) * Math.sin(x * rad), Math.sin(y * rad)];
    const p = v(a), q = v(b), w = km(a, b) / 6371, out = [];
    if (w < 1e-6) return [a, b];
    for (let i = 0; i <= n; i++) {
      const t = i / n * upTo, s = Math.sin((1 - t) * w) / Math.sin(w), r = Math.sin(t * w) / Math.sin(w), [x, y, z] = p.map((c, j) => c * s + q[j] * r);
      let lng = Math.atan2(y, x) / rad;
      const before = out.length ? out[out.length - 1][0] : a[0];
      while (lng - before > 180) lng -= 360;
      while (lng - before < -180) lng += 360;
      out.push([lng, Math.atan2(z, Math.hypot(x, y)) / rad]);
    }
    return out;
  }
  return { km, bearing, compass, nearest, arc };
})();
