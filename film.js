// Plays each chapter's generated clip (story `clip`: {loop, at, film?}). `film` is the full shot with
// sound, played once; it then fades into `loop`, built from the shot's own last seconds.
// `loop` is a pre-built seamless file (slowed, frame-interpolated, played forward then back), so the
// browser's own `loop` repeats it with no crossfade and no ghosting. On the tap the picture holds and
// code cuts to the reel. Code never moves the picture itself, beyond a small punch-in on the cut.
export function createFilm(root, story) {
  let sound = false;
  const films = story.map((s, idx) => {
    if (!s.clip) return null;
    const wrap = document.createElement('div');
    wrap.className = 'film';
    const v = document.createElement('video');
    // only the opening chapters load up front; later ones are warmed one chapter ahead (warm)
    v.muted = true; v.playsInline = true; v.loop = true; v.preload = !s.clip.film && idx === 0 ? 'auto' : 'none';
    v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    v.src = s.clip.loop;
    wrap.appendChild(v);
    // optional full shot with sound: plays once over the loop, then fades away into it
    let fv = null;
    if (s.clip.film) {
      fv = document.createElement('video');
      fv.className = 'shotfilm';
      fv.muted = !sound; fv.playsInline = true; fv.preload = idx === 0 ? 'auto' : 'none';
      fv.setAttribute('playsinline', '');
      fv.src = s.clip.film;
      // the tail is the shot's last seconds played forward then back, so its midpoint is the shot's
      // final frame: start there and the fade is between two identical pictures, no double image
      // Line the tail up during the shot's last second (seeked and drawn, still paused), then fade.
      let cued = false;
      fv.addEventListener('timeupdate', () => {
        if (!cued && fv.duration && fv.currentTime > fv.duration - 1.2 && v.duration) {
          cued = true; v.pause(); v.currentTime = v.duration / 2;
        }
      });
      fv.addEventListener('ended', () => {
        const go = () => { v.play().catch(() => {}); fv.classList.add('done'); f.doneAt = performance.now(); };
        if (v.readyState >= 2) { v.seeking ? v.addEventListener('seeked', go, { once: true }) : go(); return; }
        // the loop isn't loaded yet (slow network): the shot holds its last frame until it is, so the
        // fade never reveals an empty frame
        if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); }
        // (skipped if the chapter was left meanwhile: show() rewound the shot, so it is no longer ended)
        v.addEventListener('loadeddata', () => {
          if (!fv.ended) return;
          v.addEventListener('seeked', () => { if (fv.ended) go(); }, { once: true }); v.currentTime = v.duration / 2;
        }, { once: true });
      });
      fv.addEventListener('play', () => { if (fv.currentTime < 1) cued = false; });
      wrap.appendChild(fv);
    }
    root.appendChild(wrap);
    const f = { clip: s.clip, wrap, v, fv, on: false, doneAt: null };
    return f;
  });

  return {
    has: i => !!films[i],
    warm(i) {
      // the open shows only the first full shot: this chapter's loop and the next chapter's shot load
      // while it plays, the rest wait until they're one chapter away
      const load = el => { if (el && el.preload !== 'auto') { el.preload = 'auto'; el.load(); } };
      const f = films[i], n = films[i + 1];
      // the shot on screen comes first; once it can play through (3: a network stream may never report
      // 4, fully buffered), its loop and the next chapter's shot load
      if (f && f.fv) { load(f.fv); if (f.fv.readyState < 3) return; }
      if (f) load(f.v);
      if (n) load(n.fv || n.v);
    },
    // chapter opacity; a chapter that is fully hidden is stopped and rewound so it restarts clean
    show(i, o) {
      films.forEach((f, j) => {
        if (!f) return;
        const a = j === i ? o : 0;
        f.wrap.style.opacity = a;
        if (!a && j !== i && f.on) {
          f.v.pause(); f.v.currentTime = 0; f.on = false; f.wrap.style.transform = '';
          if (f.fv) { f.fv.pause(); f.fv.currentTime = 0; f.fv.classList.remove('done'); } f.doneAt = null;
        }
      });
    },
    idle(i) {
      const f = films[i];
      f.on = true; f.wrap.style.transform = '';
      const live = f.fv && !f.fv.classList.contains('done') ? f.fv : f.v;
      if (live.paused) live.play().catch(() => {});
    },
    // when the full shot ended (ms clock), or null; shift() moves it after a pause
    doneAt: i => films[i]?.doneAt ?? null,
    shift(d) { films.forEach(f => { if (f && f.doneAt != null) f.doneAt += d; }); },
    hold(i) { const f = films[i]; f.v.pause(); if (f.fv) f.fv.pause(); },
    // the punch-in on the cut, 0..1
    push(i, k) { films[i].wrap.style.transform = k ? `scale(${1 + 0.06 * k})` : ''; },
    // sound for the full shots; only ever switched on from a tap, so browsers allow it
    sound(on) { sound = on; films.forEach(f => { if (f && f.fv) f.fv.muted = !on; }); },
    // a tap during a full shot: let its hook-set play out before the cut. Jumps to just before the
    // strike if it hasn't come yet; returns how long to wait (ms), 0 if there's nothing to wait for
    strikeLead(i) {
      const f = films[i];
      if (!f || !f.fv || f.clip.strike == null || f.fv.classList.contains('done') || f.fv.paused) return 0;
      const end = f.clip.strike + 1.8;
      if (f.fv.currentTime >= end) return 0;
      if (f.fv.currentTime < f.clip.strike - 0.5) f.fv.currentTime = f.clip.strike - 0.5;
      return (end - f.fv.currentTime) * 1000;
    },
    // the full shot is still playing (its own sound carries the scene)
    playing(i) { const f = films[i]; return !!(f && f.fv && !f.fv.paused && !f.fv.classList.contains('done')); },
    // static frames: show one exact loop time
    freeze(i, t) {
      const f = films[i];
      f.on = true;
      if (f.fv) f.fv.classList.add('done');
      // a paused video that has never played may not paint: play a moment, then park on the frame
      const set = () => {
        f.v.play().catch(() => {}).finally(() => { f.v.pause(); f.v.currentTime = t % (f.v.duration || 1); });
      };
      f.v.readyState >= 2 ? set() : f.v.addEventListener('loadeddata', set, { once: true });
    },
  };
}

// where a point given as a fraction of the clip lands on the stage (object-fit: cover)
export function coverPoint(at, W = 390, H = 844, vw = 720, vh = 1280) {
  const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s;
  return { x: (W - dw) / 2 + at[0] * dw, y: (H - dh) / 2 + at[1] * dh };
}
