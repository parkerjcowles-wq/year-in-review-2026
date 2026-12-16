import { createStory } from './engine.js';
import { Scene, breachPos, seg, eo, eio, clamp } from './scene.js';
import { loadArt } from './assets.js';
import { STORY, SUMMARY } from './story.js?v=12-16b';
import { createFilm, coverPoint } from './film.js?v=12-16b';
import { PACE, holdFor, cue } from './director.js';

const qs = new URLSearchParams(location.search);
const STATIC = qs.has('card');   // ?card=N&phase=scene|catching|card&p=0..1&t=sec&shot=N&k=0..1 -> frozen frame
if (qs.has('frame')) document.body.classList.add('frame');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');

// Pacing (ms). The film plays itself (director.js); taps skip ahead or back, a long press pauses.
const CATCH_MS = { hero: 7600, normal: 5600 };
const XFADE_MS = 1500;      // crossfade between shots
const KB_MS = 9000;         // one full Ken Burns move
const CHAPTER_MS = 1800;    // sky crossfade between chapters
const CUT_MS = 1300;        // the cut dissolves through a soft light into the reel
const HOLD_MS = 350;        // a press this long pauses instead of tapping

// Laptop or any landscape window: the stage is 844 tall and as wide as the window, so the film fills the
// whole browser. Phone portrait: the stage takes the full screen width and stretches or shrinks in
// height to the visible area. In between (a squarish window) the 390x844 stage scales to fit.
let SH = 844, W = 390;
const isWide = () => document.body.classList.contains('wide');
function fit() {
  const ar = innerWidth / innerHeight;
  const phone = !qs.has('frame') && ar < 0.75, wide = !qs.has('frame') && ar >= 1;
  let s;
  if (wide) { s = innerHeight / 844; SH = 844; W = Math.round(innerWidth / s); }
  else {
    W = 390;
    s = phone ? innerWidth / 390 : Math.min(innerWidth / 390, innerHeight / 844);
    SH = phone ? Math.round(Math.min(1000, Math.max(620, innerHeight / s))) : 844;
  }
  document.body.classList.toggle('phone', phone);
  document.body.classList.toggle('wide', wide);
  $('stage').style.width = `${W}px`;
  $('stage').style.setProperty('--colw', `${Math.round(SH * 9 / 16)}px`);
  $('stage').style.height = `${SH}px`;
  $('stage').classList.toggle('short', SH < 740);
  // zoom, not transform: scale. A transform scales a picture already drawn at 1x, so anything moving
  // (Ken Burns, fades) went soft; zoom lays the stage out at the screen's real resolution
  $('stage').style.transform = 'none';
  $('stage').style.zoom = qs.has('frame') ? 1 : s;
  document.querySelectorAll('.photo .m').forEach(img => img.naturalWidth && placePhoto(img));
}
addEventListener('resize', () => fit());

// ---- reels (DOM)
function textHTML(sh, s) {
  const chip = s && !sh.finale ? `<span class="ch" style="background:${s.tone[0]};color:${s.tone[1]}">${s.name}</span>` : '';
  let h = `<div class="kick">${chip}${sh.kicker || ''}${sh.label ? `<span class="lab">${sh.label}</span>` : ''}</div>`;
  if (sh.num) h += `<div class="lower num"><div class="q">${sh.num.q}</div><div class="big" data-count="${sh.num.value}">0</div>
      <div class="unit">${sh.num.unit}</div><p>${sh.num.caption}</p><div class="src">${sh.num.source}</div></div>`;
  else if (sh.bars) {
    const max = Math.max(...sh.bars.months.map(m => m[1]));
    h += `<div class="lower num bars"><div class="big" data-count="${sh.bars.value}">0</div><div class="unit">${sh.bars.unit}</div>
      <div class="chart">${sh.bars.months.map(([m, n], k) => `<div class="col" style="--h:${n / max};--d:${0.9 + k * 0.12}s"><b>${n}</b><i></i><span>${m}</span></div>`).join('')}</div>
      <div class="src">${sh.bars.source}</div></div>`;
  } else if (sh.lifts) h += `<div class="lower lifts"><ul>${sh.lifts.rows.map(([n, a, b]) => `<li><span class="nm">${n}</span> <span class="ab">${a} <em>→</em> <strong>${b}</strong></span></li>`).join('')}</ul>
      <div class="src">${sh.lifts.source}</div></div>`;
  else if (sh.finale) h += `<div class="upper fin"><h2>${sh.finale.title}<br><em>${sh.finale.titleEm}</em></h2>
      <ul>${sh.finale.items.map(([a, b]) => `<li><span>${b}</span><span>${a}</span></li>`).join('')}</ul></div>`;
  else if (sh.stat) h += `<div class="lower"><div class="stat">${sh.stat.value}</div><p>${sh.stat.label}</p></div>`;
  else if (sh.title || sh.caption || sh.source) h += `<div class="lower">${sh.title ? `<h2${sh.em ? ' class="em"' : ''}>${sh.title}</h2>` : ''}
      ${sh.caption ? `<p>${sh.caption}</p>` : ''}${sh.source ? `<div class="src">${sh.source}</div>` : ''}</div>`;
  return h;
}
function shotHTML(sh, s) {
  const media = sh.video ? `<canvas class="amb" width="48" height="27"></canvas><video class="m" src="${sh.video}" muted ${sh.sound ? '' : 'loop'} playsinline preload="${sh.sound ? 'none' : 'auto'}"${sh.poster ? ` poster="${sh.poster}"` : ''} style="object-position:${sh.pos}"></video>`
    : sh.img ? `<img class="bg" src="${sh.img}" alt="" loading="lazy"><img class="m" src="${sh.img}" alt="" loading="lazy">` : '';
  const cls = sh.scene ? 'shot scene-shot' : sh.plate ? 'shot plate' : sh.img ? 'shot photo' : 'shot';
  const deep = sh.num || sh.stat || sh.title || sh.bars || sh.lifts;
  return `<div class="${cls}">${media}<div class="shade${deep ? ' deep' : ''}"></div><div class="txt">${textHTML(sh, s)}</div></div>`;
}
$('cards').innerHTML = STORY.map(s => `<div class="reel">${s.shots.map(sh => shotHTML(sh, s)).join('')}</div>`).join('');
const reels = [...$('cards').children].map(el => ({ el, shots: [...el.children] }));
// photos. On a wide screen every photo is shown whole at full height, centred over a blurred copy of
// itself (only a photo wider than the window is cropped, at its sides). On a phone a wide photo fills
// the frame at full height and the camera pans across it.
function placePhoto(img) {
  const H = SH, ar = img.naturalWidth / img.naturalHeight;
  if (isWide()) {
    delete img.dataset.ov; img.classList.remove('wide'); img.classList.add('full');
    const w = Math.round(H * ar);
    Object.assign(img.style, { height: `${H}px`, width: `${w}px`, top: '0px', left: `${Math.round((W - w) / 2)}px`, right: 'auto' });
    return;
  }
  if (ar > W / H) {
    const w = Math.round(H * ar);
    Object.assign(img.style, { height: `${H}px`, width: `${w}px`, top: '0px', left: '0px', right: 'auto' });
    img.dataset.ov = w - W;
    img.classList.add('full', 'wide');
    return;
  }
  delete img.dataset.ov; img.classList.remove('wide'); img.style.width = ''; img.style.left = ''; img.style.right = '';
  const h = Math.min(H, W * img.naturalHeight / img.naturalWidth);
  img.style.height = `${h}px`;
  const hasText = !!img.closest('.shot').querySelector('.lower, .upper');
  img.style.top = `${Math.round((H - h) * (hasText ? 0.3 : 0.44))}px`;
  img.classList.toggle('full', h >= H - 1);
}
fit();
document.querySelectorAll('.photo .m').forEach(img => img.complete && img.naturalWidth ? placePhoto(img) : img.addEventListener('load', () => placePhoto(img), { once: true }));
// a reel's photos load one chapter ahead, like the films
const warmReel = i => reels[i]?.el.querySelectorAll('img[loading="lazy"]').forEach(im => { im.loading = 'eager'; });
warmReel(0); warmReel(1);
// each chapter's accent: its colour field if that reads on dark, otherwise its type colour
const lum = h => { const n = parseInt(h.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; };
const accent = s => (lum(s.tone[0]) > 0.35 ? s.tone[0] : s.tone[1]);
$('tally').innerHTML = STORY.map(s => `<i><b style="background:${accent(s)}"></b></i>`).join('');
$('open').insertAdjacentHTML('beforeend', `<div class="o-bars">${STORY.map((s, k) => `<i style="background:${accent(s)};--k:${k}"></i>`).join('')}</div>`);
const tallies = [...$('tally').children].map(i => i.firstElementChild);
const plainShot = el => [...el.querySelectorAll('.kick, .q, [data-count], .unit, p, h2, .stat, li, .src')]
  .map(n => (n.dataset.count ? fmt(+n.dataset.count) : n.textContent).replace(/\s+/g, ' ').trim()).filter(Boolean).join('. ');

// ---- state
let art = { sky: {} }, scene;
let catchStart = null, chapterFrom = STORY[0].chapter, chapterSwap = -1;
let shot = 0, shotAt = 0, backed = false;
let curIdx = 0, prevIdx = -1, prevShot = 0;
let started = STATIC, titleAt = -1e9, sceneAt = 0, endAt = 0;
const film = createFilm($('film'), STORY);
// wide screens: the vertical films and clips sit in a centre column; a tiny canvas, blurred by CSS, fills
// the sides with the moving colours of whatever is playing
document.querySelectorAll('#film .film').forEach(w => w.insertAdjacentHTML('afterbegin', '<canvas class="amb" width="48" height="27"></canvas>'));
// a file the host fails to serve (a passing 503) is asked for again, up to 3 times, so one bad
// response never leaves a blank shot for the whole viewing
const retry = el => {
  let n = 0;
  const again = () => {
    if (n >= 3 || !el.getAttribute('src')) return;
    n++;
    const u = el.getAttribute('src').replace(/[?&]r=\d+$/, '');
    setTimeout(() => { el.src = `${u}${u.includes('?') ? '&' : '?'}r=${n}`; }, 700 * n);
  };
  el.addEventListener('error', again);
  if (el.tagName === 'IMG' && el.complete && el.getAttribute('src') && !el.naturalWidth) again();
};
document.querySelectorAll('img, video').forEach(retry);
const ambs = [...document.querySelectorAll('canvas.amb')].map(c => ({ c, x: c.getContext('2d'), layer: c.closest('.film, .shot'), vids: [...c.parentElement.querySelectorAll('video')] }));
function drawAmb() {
  if (!isWide()) return;
  ambs.forEach(a => {
    if (!(+a.layer.style.opacity > 0) || a.layer.closest('.reel')?.style.visibility === 'hidden') return;
    // a film chapter shows its full shot until it ends, then its loop
    const v = a.vids.find(v => v.classList.contains('shotfilm') && !v.classList.contains('done')) || a.vids.find(v => !v.classList.contains('shotfilm'));
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    const ch = v.videoWidth * 27 / 48;   // a band across the middle of the clip, in the canvas's shape
    try { a.x.drawImage(v, 0, (v.videoHeight - ch) / 2, v.videoWidth, ch, 0, 0, 48, 27); } catch (e) {}
  });
}
const shotSeen = {};                 // `${i}:${j}` -> when the shot first appeared (Ken Burns continuity)

const story = createStory({
  count: STORY.length,
  skipCatch: i => !!STORY[i].skipCatch,
  onChange: ({ index, phase }) => {
    const s = STORY[index], now = performance.now();
    const newChapter = index !== curIdx;
    if (newChapter) { prevIdx = curIdx; prevShot = shot; curIdx = index; }
    if (phase === 'catching') catchStart = now;
    if (phase === 'scene') sceneAt = now;
    if (phase === 'scene' || (phase === 'card' && s.skipCatch)) {
      if (chapterFrom !== s.chapter) chapterSwap = now;
      if (newChapter && !backed) titleAt = now;   // going forward into a chapter: its title card first
    }
    if (phase === 'card') setShot(backed ? s.shots.length - 1 : 0, index);
    // a chapter that opens straight on its reel starts counting once its title card has gone
    if (phase === 'card' && s.skipCatch && titleAt === now) { shotAt += PACE.TITLE; shotSeen[`${index}:${shot}`] = shotAt; }
    backed = false;
    endAt = 0;
    warmReel(index); warmReel(index + 1);
    announce(index, phase);
  },
});
function setShot(j, i = story.index) {
  shot = j; shotAt = performance.now();
  shotSeen[`${i}:${j}`] = shotAt;
  announce(i, 'card');
}
function announce(i, phase) {
  const s = STORY[i];
  $('live').textContent = phase === 'card' ? plainShot(reels[i].shots[shot]) : `${s.label}. ${s.line}`;
}

// ---- sound: the full shots carry their own water and voice; a chapter track runs under everything.
// on a laptop the opening says click, not tap
if (matchMedia('(hover: hover) and (pointer: fine)').matches && $('o-go')) $('o-go').textContent = 'Click to play · sound on';
// Browsers only allow sound after a tap: the opening "Tap to play" turns it on; the button turns it off.
let soundOn = false, pendingCut = 0, reelVoice = false;
// ---- music: one track per chapter (audio/ch1-6.mp3), crossfading on each chapter's title card, like Wrapped
// changing songs. Web Audio gain nodes carry the volume, because iPhones ignore an <audio> element's volume.
const music = { ctx: null, tracks: [], last: -1 };
const REC = new URLSearchParams(location.search).has('rec');   // the headless recorder: log switches, play nothing
window.__music = [];
function initMusic() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  // iPhones mute Web Audio when the ringer switch is on silent; 'playback' plays like a video does
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  music.ctx = new AC();
  music.tracks = STORY.map((_, k) => {
    const el = new Audio(`audio/ch${k + 1}.mp3`);
    el.loop = true; el.preload = k < 2 ? 'auto' : 'metadata';
    const g = music.ctx.createGain(); g.gain.value = 0;
    music.ctx.createMediaElementSource(el).connect(g).connect(music.ctx.destination);
    return { el, g, v: 0 };
  });
  // unlock every track inside the tap that turned sound on, so each chapter can start on its own later
  // (iPhones refuse a play() that doesn't come from a tap, the first track included)
  music.tracks.forEach(t => { t.el.play().then(() => { if (t.v === 0) t.el.pause(); }).catch(() => {}); });
}
// Same for the clips with sound (and Low Power Mode, which blocks even silent autoplay): a play() made
// inside the first tap marks each element as started by the viewer, so it may play later by itself.
// Only touch devices need it; desktop browsers remember the first click for the whole page.
function unlockVideos() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  document.querySelectorAll('video.shotfilm, #film .film:first-child video, .shot video[preload="none"]').forEach(v => {
    if (!v.paused) return;
    const p = v.play(); if (p) p.catch(() => {});
    v.pause();
  });
}
// any tap also restarts whatever should be moving on screen but was refused
function kick() {
  if (!started || STATIC || pausedAt) return;
  const i = story.index;
  if (film.has(i) && story.phase === 'scene' && performance.now() - titleAt >= PACE.TITLE) film.idle(i);
  const v = story.phase === 'card' && reels[i].shots[shot]?.querySelector('video');
  if (v && v.paused && !v.ended) v.play().catch(() => {});
  const t = music.tracks[i];
  if (soundOn && t && t.el.paused && t.v > 0) t.el.play().catch(() => {});
}
// a hidden tab stops the frame loop, so the music stops with it
document.addEventListener('visibilitychange', () => {
  if (!music.ctx) return;
  if (document.hidden) music.ctx.suspend(); else if (soundOn) music.ctx.resume();
});
function setSound(on) {
  soundOn = on;
  film.sound(on);
  $('snd').setAttribute('aria-pressed', String(on));
  if (REC) return;
  if (on) { if (!music.ctx) initMusic(); music.ctx?.resume(); }
  else music.tracks.forEach(t => { t.v = 0; t.g.gain.value = 0; t.el.pause(); });
}
$('snd').addEventListener('pointerup', e => { e.stopPropagation(); setSound(!soundOn); });
$('snd').addEventListener('pointerdown', e => e.stopPropagation());
// the chapter track dips under any shot with its own sound, swells into the finale and fades on the end card
function mixScore(i, now) {
  if (REC && soundOn && music.last !== i) { music.last = i; window.__music.push({ t: performance.timeOrigin + performance.now(), k: i }); }
  if (!soundOn || !music.ctx) return;
  const fin = i === STORY.length - 1 && story.phase === 'card' && STORY[i].shots[shot].finale;
  const level = film.playing(i) || reelVoice ? 0.22 : fin ? 0.95 : 0.72;
  music.tracks.forEach((t, k) => {
    const want = k === i ? (endAt ? (now - endAt < 2500 ? 0.8 : 0) : level) : 0;
    if (k === i + 1 && t.el.preload !== 'auto') t.el.preload = 'auto';   // fetch the next chapter's track one chapter ahead
    if (want > 0 && t.el.paused) { t.el.play().catch(() => {}); window.__music.push({ t: performance.timeOrigin + performance.now(), k }); }
    t.v += (want - t.v) * (endAt ? 0.015 : k === i ? 0.06 : 0.045);
    if (want === 0 && t.v < 0.004 && !t.el.paused) { t.el.pause(); t.v = 0; }
    t.g.gain.value = t.v;
  });
}

function start() {
  if (started) return;
  started = true;
  setSound(true);
  if (!REC) unlockVideos();
  document.body.classList.add('playing');
  // the first title card waits for the opening title to lift
  titleAt = sceneAt = performance.now() + 900;
}
$('end').innerHTML = `<div class="e-head">2026 · The year on one screen</div><div class="e-title">A year on<br>the water</div>
  <div class="e-pic"><img src="${SUMMARY.img}" alt="" loading="lazy"><span>${SUMMARY.imgKicker}</span></div>
  <ul>${SUMMARY.rows.map(([k, v, u]) => `<li><small>${k}</small><b>${v}</b>${u ? `<i>${u}</i>` : ''}</li>`).join('')}</ul>
  <div class="e-foot"><span class="moonline">Parker Cowles</span><button id="replay" type="button">Replay</button></div>`;
$('end').querySelectorAll('img').forEach(retry);
$('replay').addEventListener('pointerup', e => { e.stopPropagation(); location.reload(); });
$('replay').addEventListener('pointerdown', e => e.stopPropagation());


function input(dir) {
  if (STATIC) return;
  if (!started) return start();
  if (pendingCut) return;
  // a tap during a title card skips it
  if (performance.now() - titleAt < PACE.TITLE) { titleAt -= PACE.TITLE; if (story.phase === 'card') shotAt -= PACE.TITLE; if (dir > 0) return; }
  // no quick cut over a full shot: its hook-set plays, then the story moves on
  if (dir > 0 && story.phase === 'scene') {
    const wait = film.strikeLead(story.index);
    if (wait) { pendingCut = setTimeout(() => { pendingCut = 0; story.advance(); }, wait); return; }
  }
  const n = STORY[story.index].shots.length;
  if (story.phase === 'card') {
    if (dir > 0 && shot < n - 1) return setShot(shot + 1);
    if (dir < 0 && shot > 0) return setShot(shot - 1);
    if (dir > 0 && story.index === STORY.length - 1) { endAt = endAt || performance.now(); return; }
  }
  if (dir < 0) backed = true;
  dir > 0 ? story.advance() : story.back();
}

// a long press pauses everything; letting go picks up exactly where it was
let pressT = 0, pausedAt = 0, pausedVids = [];
function pause() {
  pausedAt = performance.now();
  pausedVids = [...document.querySelectorAll('video')].filter(v => !v.paused);
  pausedVids.forEach(v => v.pause());
  document.body.classList.add('paused');
}
function resume() {
  const d = performance.now() - pausedAt;
  pausedAt = 0;
  shotAt += d; titleAt += d; sceneAt += d;
  if (catchStart != null) catchStart += d;
  if (chapterSwap >= 0) chapterSwap += d;
  if (endAt) endAt += d;
  Object.keys(shotSeen).forEach(k => { shotSeen[k] += d; });
  film.shift(d);
  pausedVids.forEach(v => v.play().catch(() => {}));
  document.body.classList.remove('paused');
}
$('stage').addEventListener('pointerdown', () => {
  if (!started || STATIC) return;
  clearTimeout(pressT);
  pressT = setTimeout(pause, HOLD_MS);
});
$('stage').addEventListener('pointerup', e => {
  clearTimeout(pressT);
  if (pausedAt) return resume();
  const r = $('stage').getBoundingClientRect();
  const left = (e.clientX - r.left) / r.width < 1 / 3;
  kick();
  input(started && left ? -1 : 1);
});
addEventListener('keydown', e => {
  if (['ArrowRight', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); kick(); input(1); }
  if (e.key === 'ArrowLeft') { kick(); input(-1); }
});

// ---- frame
function frame(now, frozen) {
  const i = story.index, s = STORY[i], phase = story.phase;
  const t = frozen ? frozen.t : now / 1000;
  if (!frozen) mixScore(i, now);
  const title = frozen ? +(qs.get('title') ?? PACE.TITLE) : now - titleAt;   // ms since this chapter's title card went up
  const titling = started && title < PACE.TITLE;

  // chapter title card: black, numeral and season, then it lifts off the chapter's film
  const tc = $('tcard');
  if ((!frozen || qs.has('title')) && titling) {
    if (tc.dataset.act !== s.act) {
      tc.dataset.act = s.act;
      $('tc-act').textContent = `Chapter ${s.act}`; $('tc-name').textContent = s.name; $('tc-months').textContent = s.months;
      const nm = $('tc-name'); nm.style.fontSize = ''; const w = nm.scrollWidth, room = W - 48;
      if (w > room) nm.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(nm).fontSize) * room / w)}px`;
      tc.style.setProperty('--tc-bg', s.tone[0]); tc.style.setProperty('--tc-fg', s.tone[1]);
    }
    const on = eo(clamp(title / 520)), off = eio(seg(title, PACE.TITLE - 620, PACE.TITLE));
    tc.style.opacity = 1;
    tc.style.clipPath = reduce ? '' : `inset(${(1 - on) * 100}% 0 ${off * 100}% 0)`;
    if (reduce) tc.style.opacity = 1 - off;
    tc.style.setProperty('--tc-y', `${(1 - eo(clamp((title - 80) / 700))) * 60 - off * 40}px`);
    tc.style.setProperty('--tc-ring', String(0.7 + 0.3 * eo(clamp(title / 1600))));
  } else { tc.style.opacity = 0; tc.dataset.act = ''; }

  // chapter crossfade
  let mix = 1, from = s.chapter;
  if (chapterSwap >= 0 && !frozen) {
    mix = eio(clamp((now - chapterSwap) / CHAPTER_MS));
    from = chapterFrom;
    if (mix >= 1) { chapterFrom = s.chapter; chapterSwap = -1; from = s.chapter; }
  } else if (frozen) chapterFrom = s.chapter;

  // catch progress
  let p = null, st;
  const clip = s.clip;
  film.warm(i);
  if (clip) {
    // film chapter: the full shot plays once the title card lifts, then its tail; the cut is a dissolve
    st = { tension: 0, reveal: 0 };
    film.show(i, phase === 'scene' ? eio(seg(mix, 0.3, 1)) : 1);
    const onScene = phase === 'card' && s.shots[shot]?.scene;
    if (frozen) {
      film.freeze(i, frozen.t);
      if (phase === 'catching') { st.reveal = clamp(frozen.p); st.tension = clamp(st.reveal * 4); film.push(i, eo(seg(st.reveal, 0, 0.45))); }
    } else if (phase === 'scene') started && !titling ? film.idle(i) : film.hold(i);
    else if (phase === 'catching') {
      film.hold(i);
      st.reveal = clamp((now - catchStart) / (reduce ? 1 : CUT_MS));
      st.tension = clamp(st.reveal * 4);
      film.push(i, reduce ? 0 : eo(seg(st.reveal, 0, 0.45)));
      if (st.reveal >= 1) story.catchDone();
    } else if (s.skipCatch || onScene) film.idle(i);   // the water keeps moving behind a see-through shot
    else film.hold(i);
    scene.draw({ from, to: s.chapter, mix, t, catchP: null, hero: s.hero, kind: s.kind, plain: true });
    // wide screen: the film is a centre column and the photo after it is wider, so a straight dissolve
    // double-exposes the column's hard edges over the photo. The film goes out under the light first.
    // (the still plate drawn under the film goes with it)
    const out = phase === 'catching' && isWide() ? 1 - eio(seg(st.reveal, 0.15, 0.55)) : 1;
    if (out < 1) film.show(i, out);
    $('sea').style.opacity = out;
  } else {
    film.show(-1, 0);
    $('sea').style.opacity = 1;
    if (phase === 'catching') {
      p = frozen ? frozen.p : clamp((now - catchStart) / (reduce ? 1 : s.hero ? CATCH_MS.hero : CATCH_MS.normal));
      if (!frozen && p >= 1) story.catchDone();
    }
    if (phase === 'card' && !s.skipCatch) p = 1;
    st = scene.draw({ from, to: s.chapter, mix, t, catchP: p, hero: s.hero, kind: s.kind, plain: !!s.skipCatch });
  }

  // the chapter line arrives once the title card has lifted, and fades as the cut begins
  const lineIn = frozen ? 1 : eio(seg(title, PACE.TITLE - 200, PACE.TITLE + 900));
  $('overlay').style.opacity = phase === 'scene' ? lineIn * (chapterSwap >= 0 && !frozen ? seg(mix, 0.5, 1) : 1) : phase === 'catching' ? 1 - clamp(st.tension * (clip ? 5 : 2.5)) : 0;
  $('label').textContent = s.label; $('line').textContent = s.line;

  // the cut: a film dissolve through a soft warm light near the rod tip
  // (on a wide screen the film is a centre column)
  const colW = isWide() ? SH * 9 / 16 : W;
  const fa = clip ? (q => ({ x: q.x + (W - colW) / 2, y: q.y }))(coverPoint(clip.at, colW, SH)) : scene.catchPoint || breachPos(1, scene.g.entry);
  const fl = $('flash');
  if (phase === 'catching' && st.reveal > 0 && clip) {
    const g = eo(seg(st.reveal, 0, 0.3)), f = seg(st.reveal, 0.4, 1);
    fl.style.background = `radial-gradient(circle at ${fa.x}px ${fa.y}px, rgba(255,246,228,.9) 0, rgba(255,226,186,.5) ${50 + g * 160}px, rgba(255,214,160,0) ${140 + g * 520}px)`;
    fl.style.opacity = (1 - eio(f)) * g * 0.55;
  } else if (phase === 'catching' && st.reveal > 0) {
    const g = eo(seg(st.reveal, 0, 0.38)), f = seg(st.reveal, 0.5, 1);
    fl.style.background = `radial-gradient(circle at ${fa.x}px ${fa.y}px, rgba(255,248,232,1) 0, rgba(255,226,180,.92) ${20 + g * 150}px, rgba(244,176,96,.5) ${60 + g * 380}px, rgba(240,160,74,0) ${120 + g * 760}px)`;
    fl.style.opacity = (1 - eio(f)) * eo(clamp(st.reveal * 5));
  } else fl.style.opacity = 0;

  // the director: the film moves on by itself
  if (!frozen && started && !titling && !pendingCut) {
    const next = cue({ phase, shot, shots: s.shots, since: now - shotAt, sceneAgo: now - sceneAt,
      filmDoneAgo: film.doneAt(i) == null ? null : now - film.doneAt(i), last: i === STORY.length - 1 });
    if (next === 'shot') setShot(shot + 1);
    else if (next === 'advance') story.advance();
    else if (next === 'end' && !endAt) endAt = now;
  }

  reelVoice = false;
  const entering = s.skipCatch && phase === 'card' && !frozen;   // a reel-first chapter fades up from black
  reels.forEach((r, ri) => {
    let o = 0;
    const leaving = ri === prevIdx && ri !== i && (phase === 'scene' || entering) && chapterSwap >= 0 && !frozen;
    if (leaving) o = 1 - eio(seg(mix, 0, 0.45));   // the last photo clears first
    if (ri === i && phase === 'card') o = 1;
    if (ri === i && phase === 'catching') o = clip ? (isWide() ? eio(seg(st.reveal, 0.42, 0.9)) : eio(seg(st.reveal, 0.12, 0.75))) : eio(seg(st.reveal, 0.42, 0.9));
    r.el.style.opacity = o;
    r.el.style.visibility = o ? 'visible' : 'hidden';
    if (!o) { r.shots.forEach(el => { const v = el.querySelector('video'); if (v && !v.paused) { v.pause(); if (STORY[ri].shots[r.shots.indexOf(el)].sound) v.currentTime = 0; } }); return; }

    const n = r.shots.length, cur = leaving ? prevShot : phase === 'card' ? shot : 0;
    const since = leaving ? 99999 : frozen ? (frozen.ms ?? 99999) : phase === 'card' ? now - shotAt : 0;

    r.shots.forEach((el, j) => {
      let a = 0;
      // wide screen, a clip (centre column) next to a photo (wider): a straight dissolve double-exposes the
      // column's hard edges, so the outgoing shot dips out before the incoming one comes up
      const dip = isWide() && cur > 0 && !!STORY[ri].shots[cur].video !== !!STORY[ri].shots[cur - 1].video;
      const xf = clamp(since / XFADE_MS);
      if (j === cur) a = frozen ? 1 : j === 0 ? (entering && ri === i ? eio(xf) : 1) : dip ? eio(seg(xf, 0.35, 1)) : eio(xf);
      // the outgoing shot stays underneath the incoming one; under a see-through scene shot it fades away
      else if (j === cur - 1 && !frozen) a = dip ? 1 - eio(seg(xf, 0, 0.65)) : STORY[ri].shots[cur].scene ? 1 - eio(xf) : 1;
      el.style.opacity = a;
      el.style.zIndex = j === cur ? 2 : 1;
      el.classList.toggle('live', j === cur && phase === 'card' && since > (j === 0 ? 200 : 600));

      // Ken Burns: runs from the moment the shot first appears, so a crossfade never restarts it
      const m = el.querySelector('.m'), kb = STORY[ri].shots[j].kb;
      if (m && kb && a > 0) {
        const start0 = shotSeen[`${ri}:${j}`] ?? catchStart ?? now;
        const k = frozen ? frozen.k : clamp((now - start0) / KB_MS);
        const e = reduce ? 1 : eio(k) * 0.8 + k * 0.2;
        const sc = kb[0] + (kb[3] - kb[0]) * e, tx = kb[1] + (kb[4] - kb[1]) * e, ty = kb[2] + (kb[5] - kb[2]) * e;
        const bg = el.querySelector('.bg');
        if (m.dataset.ov) {
          // wide photo: pan across it, the far edges kept a little out of frame
          const ov = +m.dataset.ov, [pa, pb] = STORY[ri].shots[j].pan || (ov > 700 ? [0.12, 0.88] : [0.22, 0.78]);
          const kp = frozen ? frozen.k : clamp((now - start0) / (PACE.SHOT + 900)), ep = reduce ? 0.5 : eio(kp) * 0.55 + kp * 0.45;
          m.style.transform = `translateX(${-ov * (pa + (pb - pa) * ep)}px) scale(${1 + (sc - 1) * 0.3})`;
        } else if (bg) {
          // on a wide screen the blurred field holds still: a moving blur is redrawn every frame
          bg.style.transform = isWide() ? 'scale(1.25)' : `translate(${tx}%, ${ty}%) scale(${1.25 + (sc - 1)})`;
          m.style.transform = `translate(${tx * 0.25}%, ${ty * 0.25}%) scale(${1 + (sc - 1) * 0.3})`;
        } else m.style.transform = `translate(${tx}%, ${ty}%) scale(${sc})`;
      }
      const v = el.querySelector('video'), sh = STORY[ri].shots[j];
      if (v && j === cur && !frozen && ri === i) {
        if (sh.sound) {
          // a real clip with its own sound: plays once from the top, over a lowered score
          if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); }
          if (v.dataset.rew) { delete v.dataset.rew; v.currentTime = 0; }
          v.muted = !soundOn; v.volume = 0.8;
          if (v.paused && !v.ended && since >= 0 && !pausedAt) v.play().catch(() => {});
          reelVoice = !v.paused;
        } else if (v.paused && !pausedAt) v.play().catch(() => {});
      } else if (v && sh.sound && j !== cur && !v.paused) { v.pause(); v.dataset.rew = 1; }   // rewound next time: a seek mid-fade stalls the frame
      // the next shot gets ready while this one plays: its photo decoded, its sound clip loading
      if (j === cur + 1 && ri === i && phase === 'card' && !frozen && !el.dataset.ready) {
        el.dataset.ready = 1;
        const im = el.querySelector('img.m'); if (im) { im.loading = 'eager'; im.decode?.().catch(() => {}); }
        if (v && sh.sound && v.preload !== 'auto') { v.preload = 'auto'; v.load(); }
      }
      // the next silent clip starts a shot early, hidden underneath, so the cut never waits on a cold video
      if (v && !sh.sound && j === cur + 1 && !frozen && ri === i && phase === 'card' && v.paused && !pausedAt) v.play().catch(() => {});
    });

    const big = r.shots[cur].querySelector('[data-count]');
    if (big) big.textContent = fmt(eo(reduce ? 1 : clamp((since - 700) / 2400)) * +big.dataset.count);
  });

  // the end: the moon holds, the score fades, then Replay
  const ec = $('end');
  const ea = qs.has('end') ? 1 : frozen || !endAt ? 0 : seg(now - endAt, 900, 2200);
  ec.style.opacity = eio(ea);
  ec.classList.toggle('in', ea > 0.3);
  ec.style.pointerEvents = ea > 0.5 ? 'auto' : 'none';

  drawAmb();

  // tally fills with the reel
  tallies.forEach((el, j) => {
    let f = 0;
    if (j < i) f = 1;
    if (j === i && phase === 'card') {
      const n = STORY[i].shots.length, since = frozen ? 0 : now - shotAt;
      f = (shot + (shot === n - 1 ? 1 : clamp(since / holdFor(STORY[i].shots[shot])))) / n;
    }
    el.style.transform = `scaleX(${f})`;
  });
}

(async () => {
  art = await loadArt();
  scene = new Scene($('sea'), art);
  if (STATIC) {
    const n = +qs.get('card'), ph = qs.get('phase') || 'scene';
    story.go(n, ph === 'catching' ? 'scene' : ph);
    if (ph === 'catching') story.advance();
    if (ph === 'card') setShot(+(qs.get('shot') || 0), n);
    const frozen = { t: +(qs.get('t') || 2), p: +(qs.get('p') || 0), k: qs.has('k') ? +qs.get('k') : 0.6, ms: qs.has('ms') ? +qs.get('ms') : undefined };
    document.body.classList.add('still', 'playing');
    frame(performance.now(), frozen);
    return;
  }
  const loop = now => { if (!pausedAt) frame(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
})();
