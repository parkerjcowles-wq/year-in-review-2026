// Canvas renderer for the water world. Every layer uses Parker's art when it exists
// (see assets.js) and a coded stand-in when it does not.
import { PLACE } from './assets.js';

export const W = 390, H = 844, HZ = 363, SUNX = 262;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const seg = (p, a, b) => clamp((p - a) / (b - a));
export const eo = x => 1 - Math.pow(1 - x, 3);
export const eio = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const bump = (x, a, b, c, d) => seg(x, a, b) * (1 - seg(x, c, d));

const PAL = {
  dawn: { sky: ['#1b2340', '#4b4a6e', '#b98aa0', '#f0c7c0', '#fde3cf'], stops: [0, .42, .72, .9, 1], body: '#fff1e2', bodyY: HZ + 4, bodyR: 26, haze: 'rgba(255,220,210,', water: ['#8a7a8f', '#2a2f45', '#0d1324'], glint: '#ffe6d8', stars: .25 },
  golden: { sky: ['#2f5a86', '#7fa3bf', '#e8c48a', '#f6cf8f', '#ffd9a0'], stops: [0, .45, .78, .92, 1], body: '#fff4dc', bodyY: HZ - 70, bodyR: 24, haze: 'rgba(255,225,160,', water: ['#b88a58', '#36485a', '#0f1a26'], glint: '#fff0c8', stars: 0 },
  dusk: { sky: ['#070d19', '#17203a', '#4a2c3c', '#b8573a', '#f0a04a'], stops: [0, .38, .66, .86, 1], body: '#ffdca0', bodyY: HZ + 10, bodyR: 30, haze: 'rgba(255,210,140,', water: ['#5a3438', '#111a29', '#060b14'], glint: '#ffd59a', stars: .55 },
  night: { sky: ['#02050b', '#060c1a', '#0b1630', '#14223e', '#1f3050'], stops: [0, .4, .7, .9, 1], body: '#e9eef6', bodyY: HZ - 46, bodyR: 20, haze: 'rgba(190,210,240,', water: ['#1d2a3f', '#0a1220', '#04070d'], glint: '#dfe8f5', stars: .9 },
};

let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const STARS = [...Array(90)].map(() => [rnd() * W, rnd() * HZ * 0.62, rnd() * 1.1 + 0.2, rnd()]);
const GLINTS = [...Array(280)].map(() => [rnd(), rnd(), rnd(), rnd()]);
const DROPS = [...Array(26)].map(() => [(rnd() - 0.5) * 3.2, -(rnd() * 3.4 + 1.6), rnd() * 1.8 + 0.6]);
const MOTES = [...Array(60)].map(() => [rnd() * W, rnd() * H, rnd() * 1.4 + 0.3, rnd()]);

// Coded stand-ins (Path2D accepts SVG path data).
const P = d => new Path2D(d);
const HULL = P('M-6,18 L178,18 L172,30 Q166,46 146,48 L22,48 Q6,46 0,34 Z');
const CONSOLE = P('M58,18 L58,-2 L84,-2 L90,18 Z M60,-2 L64,-14 L82,-14 L84,-2 Z');
const MOTOR = P('M174,8 L188,8 L190,24 L184,52 L178,52 L176,24 Z');
const LEGS = P('M126,18 L129,-18 L133,-18 L136,18 Z');
const TORSO = P('M124,-16 Q122,-44 128,-52 L138,-52 Q144,-44 142,-16 Z');
const CAP = P('M125,-62 Q133,-70 141,-62 L149,-61 L141,-59 Z');
const FISH = P('M0,18 C10,6 30,0 55,2 C72,3 84,8 92,14 L106,3 L101,18 L106,33 L92,22 C84,28 72,33 55,34 C30,36 10,30 0,18 Z M36,4 L44,-7 L52,3 Z M58,3 L64,-4 L72,5 Z M50,33 L56,40 L62,32 Z');
const BOTTLE = P('M-9,-30 L9,-30 L9,-18 Q22,-10 22,6 L22,48 Q22,56 14,56 L-14,56 Q-22,56 -22,48 L-22,6 Q-22,-10 -9,-18 Z');
const ENTRY0 = { x: 300, y: 566 };

// The catch timeline. p in 0..1; hero catches fight longer and dive underwater.
export function catchState(p, hero) {
  if (p == null) return { tension: 0, reel: 0, breach: 0, reveal: 0, dive: 0, fight: 0 };
  const k = hero ? { tug: .1, reel: .58, br: .72 } : { tug: .12, reel: .5, br: .66 };
  const tension = seg(p, 0, k.tug);
  const reel = seg(p, k.tug, k.reel);
  const breach = seg(p, k.reel, k.br);
  const reveal = seg(p, k.br, 1);
  const dive = hero ? bump(p, .14, .22, .44, .54) : 0;
  const fight = Math.sin(p * (hero ? 120 : 80)) * (1 - reel) * tension;
  return { tension, reel, breach, reveal, dive, fight };
}

export function breachPos(b, e = ENTRY0) {
  return { x: e.x - 44 - b * 72, y: e.y - 30 - Math.sin(Math.min(1, b * 1.25) * Math.PI * 0.5) * 150 };
}
// cover-fit an image into the stage; returns a mapper from image fractions to stage px
function coverMap(img) {
  const sc = Math.max(W / img.width, H / img.height), ox = (W - img.width * sc) / 2, oy = (H - img.height * sc) / 2;
  return ([fx, fy]) => ({ x: ox + fx * img.width * sc, y: oy + fy * img.height * sc });
}

export class Scene {
  constructor(canvas, art) {
    this.c = canvas; this.art = art;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * (parseFloat(canvas.closest('#stage')?.style.zoom) || 1));   // the stage's zoom too
    canvas.width = W * dpr; canvas.height = H * dpr;
    this.x = canvas.getContext('2d'); this.x.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.debug = new URLSearchParams(location.search).has('debug');
  }

  geo(ch) {
    const img = this.art.sky[ch], pl = PLACE.plate;
    if (img && pl.hasBoat) {
      const m = coverMap(img);
      return { plate: true, hz: m([0, pl.horizon]).y, sunx: m([pl.sunX, 0]).x, entry: m(pl.entry), tip: m(pl.tip) };
    }
    return { plate: false, hz: HZ, sunx: SUNX, entry: ENTRY0, tip: null };
  }

  // where the catch is drawn (world coords): painted striper sits left of the entry, coded art to the right
  catchAt(s, kind) {
    const fa = breachPos(s.breach, this.g.entry), painted = kind !== 'bottle' && this.art.striper;
    if (s.breach <= 0) return { x: this.g.entry.x, y: this.g.entry.y - 10 };
    return painted ? { x: fa.x + 30 + s.breach * 36, y: fa.y + 22 + s.breach * 30 } : { x: fa.x + 52, y: fa.y + 18 };
  }

  // world: {from, to, mix, t, catchP, hero, kind}
  draw(w) {
    const x = this.x, s = catchState(w.catchP, w.hero);
    this.g = this.geo(w.to);
    x.clearRect(0, 0, W, H);
    // camera: push in on the catch as it fights and breaks the surface; small shake on the tugs
    const cp = this.catchAt(s, w.kind);
    const zoom = 1 + 0.07 * eio(s.tension) * (1 - s.breach) + 0.2 * eio(s.breach) + 0.32 * eio(s.reveal);
    const shx = s.fight * 1.8, shy = s.fight * 1.1 * Math.sin(w.t * 37);
    this.catchPoint = { x: cp.x + shx, y: cp.y + shy };
    x.save(); x.translate(cp.x + shx, cp.y + shy); x.scale(zoom, zoom); x.translate(-cp.x, -cp.y);
    this.world(w.from, w.t, 1);
    if (w.mix < 1) this.world(w.to, w.t, w.mix); else if (w.to !== w.from) this.world(w.to, w.t, 1);
    if (w.kind === 'islands' && !this.g.plate) this.islands(w.t);
    else if (!w.plain) this.boatAndCatch(w, s);   // plain: the plate alone, no coded line or catch
    x.restore();
    if (s.dive > 0) this.underwater(w, s);
    return s;
  }

  world(ch, t, alpha) {
    const x = this.x, pal = PAL[ch], img = this.art.sky[ch];
    x.save(); x.globalAlpha = alpha;
    if (img) {
      const sc = Math.max(W / img.width, H / img.height);
      x.drawImage(img, (W - img.width * sc) / 2, (H - img.height * sc) / 2, img.width * sc, img.height * sc);
    } else {
      const g = x.createLinearGradient(0, 0, 0, HZ);
      pal.sky.forEach((c, i) => g.addColorStop(pal.stops[i], c));
      x.fillStyle = g; x.fillRect(0, 0, W, HZ);
      for (const [sx, sy, r, a] of STARS) {
        x.globalAlpha = alpha * pal.stars * (1 - sy / (HZ * 0.62)) * (0.7 + 0.3 * Math.sin(t * 1.7 + a * 9));
        x.fillStyle = '#fff'; x.fillRect(sx, sy, r, r);
      }
      x.globalAlpha = alpha;
      const hg = x.createRadialGradient(SUNX, pal.bodyY, 4, SUNX, pal.bodyY, 200);
      hg.addColorStop(0, pal.haze + '.5)'); hg.addColorStop(1, pal.haze + '0)');
      x.fillStyle = hg; x.fillRect(0, 0, W, HZ);
      x.save(); x.beginPath(); x.rect(0, 0, W, HZ); x.clip();
      x.fillStyle = pal.body; x.beginPath(); x.arc(SUNX, pal.bodyY, pal.bodyR, 0, Math.PI * 2); x.fill(); x.restore();
      const wg = x.createLinearGradient(0, HZ, 0, H);
      wg.addColorStop(0, pal.water[0]); wg.addColorStop(0.3, pal.water[1]); wg.addColorStop(1, pal.water[2]);
      x.fillStyle = wg; x.fillRect(0, HZ, W, H - HZ);
      x.fillStyle = pal.haze + '.5)'; x.fillRect(0, HZ, W, 0.7);
    }
    // Shimmer always runs on top, painted plate or not: it is what makes the water move.
    const gg = this.geo(ch), hz = gg.hz, sx = gg.sunx;
    for (const [a, b, c, d] of GLINTS) {
      const depth = Math.pow(b, 1.7), y = hz + 2 + depth * (H - hz - 10);
      const col = (a - 0.5) * 2, spread = 18 + depth * 150;
      const gx = sx + col * spread + Math.sin(t * (0.6 + c) + d * 20) * (2 + depth * 6);
      const inCol = Math.exp(-col * col * 2.6), flick = 0.5 + 0.5 * Math.sin(t * (2 + c * 3) + d * 40);
      const len = (3 + depth * 26) * (0.4 + c);
      x.globalAlpha = alpha * (inCol * flick * (1 - depth * 0.75) * (img ? 0.3 : 0.9) + (1 - inCol) * (img ? 0.03 : 0.06) * flick);
      x.fillStyle = inCol > 0.3 ? pal.glint : '#9fb3c8';
      x.fillRect(gx - len / 2, y, len, 0.8 + depth * 1.2);
    }
    x.restore();
  }

  boatAndCatch(w, s) {
    const x = this.x, t = w.t, g = this.g, ENTRY = g.entry;
    const bob = Math.sin(t * 1.3) * 2.4, rot = (Math.sin(t * 1.05) * 1.1 + s.tension * (1 - s.breach) * 1.6) * Math.PI / 180;
    const bend = s.tension * (1 - s.breach) * 0.9 + s.fight * 0.18 + (w.catchP == null ? Math.sin(t * 1.6) * 0.04 : 0);
    const pl = PLACE.boat;
    let tip;
    // ripples at the line entry
    const rings = w.catchP == null ? [(t * 0.45) % 1] : [(t * 0.45) % 1, (t * 0.45 + 0.5) % 1, ...(s.breach > 0 ? [s.breach * 0.9, clamp(s.breach * 0.9 - 0.25)] : [])];
    x.save(); x.strokeStyle = '#f3c98e';
    for (const k of rings) { x.globalAlpha = (1 - k) * (w.catchP == null ? 0.35 : 0.6); x.lineWidth = 1.1 - k * 0.7; x.beginPath(); x.ellipse(ENTRY.x, ENTRY.y, 6 + k * 48, 2 + k * 9, 0, 0, Math.PI * 2); x.stroke(); }
    x.restore();
    // glow rising from below
    if (w.catchP != null && s.breach < 1) {
      const depth = (1 - eio(s.reel)) * 230, a = clamp(s.tension * 0.25 + s.reel * 0.85) * (1 - s.breach);
      const gy = ENTRY.y + 20 + depth * 0.9, rx = 22 + s.reel * 26;
      const g = x.createRadialGradient(ENTRY.x, gy, 0, ENTRY.x, gy, rx);
      g.addColorStop(0, `rgba(255,217,160,${0.95 * a})`); g.addColorStop(0.35, `rgba(240,177,60,${0.45 * a})`); g.addColorStop(1, 'rgba(240,177,60,0)');
      x.save(); x.fillStyle = g; x.translate(0, gy); x.scale(1, (8 + s.reel * 10) / rx); x.translate(0, -gy);
      x.beginPath(); x.arc(ENTRY.x, gy, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    // boat
    x.save();
    if (g.plate) {
      // boat and rod are painted into the plate; the rod tip trembles while the fish pulls
      tip = { x: g.tip.x + s.fight * 2.5, y: g.tip.y + bend * 6 + s.fight * 2 };
    } else if (this.art.boatIdle) {
      const img = this.art.boatIdle, h = pl.w * img.height / img.width, cx0 = pl.x + pl.w / 2, cy0 = pl.y + h / 2;
      x.translate(cx0, cy0 + bob); x.rotate(rot); x.translate(-cx0, -cy0);
      x.drawImage(img, pl.x, pl.y, pl.w, h);
      if (this.art.boatFight && bend > 0.05) { x.globalAlpha = clamp((bend - 0.05) * 3); x.drawImage(this.art.boatFight, pl.x, pl.y, pl.w, h); x.globalAlpha = 1; }
      const f = clamp((bend - 0.05) * 3);
      tip = { x: pl.x + pl.w * (pl.tipIdle[0] + (pl.tipFight[0] - pl.tipIdle[0]) * f), y: pl.y + h * (pl.tipIdle[1] + (pl.tipFight[1] - pl.tipIdle[1]) * f) };
      tip = this.xf(tip, cx0, cy0 + bob, rot, cx0, cy0);
    } else {
      const BX = 30, BY = 470, ox = 92, oy = 30;
      x.translate(BX + ox, BY + bob + oy); x.rotate(rot); x.translate(-ox, -oy);
      x.fillStyle = 'rgba(5,8,13,.55)'; x.beginPath(); x.ellipse(92, 54, 104, 6, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#0a0d13'; x.fill(HULL); x.fill(CONSOLE); x.fill(MOTOR);
      x.strokeStyle = 'rgba(231,164,92,.55)'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(-6, 18); x.lineTo(178, 18); x.stroke();
      x.strokeStyle = '#0a0d13'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(56, -2); x.lineTo(56, -30); x.moveTo(88, -2); x.lineTo(88, -30); x.moveTo(50, -31); x.lineTo(94, -31); x.stroke();
      // fisherman leans back when the fish pulls
      const lean = -bend * 9;
      x.save(); x.translate(131, 18); x.rotate(lean * Math.PI / 180); x.translate(-131, -18);
      x.fill(LEGS); x.fill(TORSO); x.beginPath(); x.arc(133, -60, 7.4, 0, Math.PI * 2); x.fill(); x.fill(CAP);
      const reelArm = w.catchP != null && s.reel > 0 && s.reel < 1 ? Math.sin(w.t * 14) * 4 : 0;
      x.lineCap = 'round'; x.lineWidth = 4.4;
      x.beginPath(); x.moveTo(138, -48); x.lineTo(150, -38 + reelArm * 0.3); x.lineTo(158 + reelArm * 0.4, -40 + reelArm); x.stroke();
      x.beginPath(); x.moveTo(128, -46); x.lineTo(140, -34); x.lineTo(156, -36); x.stroke();
      const base = { x: 157, y: -38 };
      const t2 = { x: base.x + 118 - bend * 26, y: base.y - 138 + bend * 74 }, ctrl = { x: base.x + 56 + bend * 30, y: base.y - 90 + bend * 10 };
      x.lineWidth = 2.6; x.beginPath(); x.moveTo(base.x, base.y); x.quadraticCurveTo(ctrl.x, ctrl.y, t2.x, t2.y); x.stroke();
      x.restore();
      // rod tip in world coordinates (lean + boat rotation)
      const lr = lean * Math.PI / 180;
      let lt = { x: 131 + (t2.x - 131) * Math.cos(lr) - (t2.y - 18) * Math.sin(lr), y: 18 + (t2.x - 131) * Math.sin(lr) + (t2.y - 18) * Math.cos(lr) };
      tip = this.xf(lt, BX + ox, BY + bob + oy, rot, ox, oy);
    }
    x.restore();
    // line
    const fa = breachPos(s.breach, ENTRY);
    let ex = ENTRY.x + Math.sin(t * 0.9) * 3, ey = ENTRY.y;
    // where the catch is drawn: painted striper sits left of the entry, coded art to the right
    const painted = w.kind !== 'bottle' && this.art.striper;
    const { x: cx, y: cy } = s.breach > 0 ? this.catchAt(s, w.kind) : { x: fa.x + 52, y: fa.y + 18 };
    const crot = (painted ? 14 - s.breach * 44 : -35 + s.breach * 70) * Math.PI / 180, csc = 0.9 + s.breach * 0.15;
    if (s.breach > 0) {
      if (painted) { // line runs into the mouth (image fraction -0.478, -0.235 from centre)
        const im = this.art.striper, pw = PLACE.striper.w * csc, ph = pw * im.height / im.width;
        const mx = -0.478 * pw, my = -0.235 * ph;
        ex = cx + mx * Math.cos(crot) - my * Math.sin(crot); ey = cy + mx * Math.sin(crot) + my * Math.cos(crot);
      } else { ex = fa.x + 8; ey = fa.y + 16; }
    }
    const sag = (1 - s.tension) * 26;
    x.save(); x.globalAlpha = s.reveal > 0 ? clamp(1 - s.reveal * 2) : 1;
    x.strokeStyle = 'rgba(240,220,190,.75)'; x.lineWidth = 0.8;
    x.beginPath(); x.moveTo(tip.x, tip.y); x.quadraticCurveTo((tip.x + ex) / 2 + 6, (tip.y + ey) / 2 + sag, ex, ey); x.stroke(); x.restore();
    if (this.debug) { x.fillStyle = '#0f0'; x.fillRect(tip.x - 2, tip.y - 2, 4, 4); }
    // the catch breaking the surface
    if (s.breach > 0 && s.reveal < 1) {
      const sy = ENTRY.y + 3, fade = 1 - seg(s.reveal, 0.15, 0.4);
      const drawCatch = () => { x.translate(cx, cy); x.rotate(crot); x.scale(csc, csc); if (w.kind === 'bottle') this.bottle(); else this.fish(); };
      // above the waterline: the catch rises out of the water instead of appearing over it
      x.save(); x.beginPath(); x.rect(-W, -H, W * 3, sy + H); x.clip(); x.globalAlpha = fade; drawCatch(); x.restore();
      // its reflection, broken up and dim
      x.save(); x.beginPath(); x.rect(-W, sy, W * 3, H); x.clip();
      x.translate(0, sy * 2); x.scale(1, -1); x.globalAlpha = 0.22 * fade * (1 - s.breach * 0.5); x.filter = 'blur(1.5px)'; drawCatch(); x.restore();
    }
    // splash
    if (s.breach > 0 && s.reveal < 0.6) {
      const k = clamp(s.breach * 1.15), ex0 = ENTRY.x - 8;
      x.save();
      // foam where it broke through
      const fr = 18 + k * 46, fg = x.createRadialGradient(ex0, ENTRY.y + 2, 0, ex0, ENTRY.y + 2, fr);
      fg.addColorStop(0, `rgba(255,250,240,${0.75 * (1 - k)})`); fg.addColorStop(0.5, `rgba(240,230,215,${0.35 * (1 - k)})`); fg.addColorStop(1, 'rgba(240,230,215,0)');
      x.fillStyle = fg; x.translate(0, ENTRY.y + 2); x.scale(1, 0.28); x.translate(0, -(ENTRY.y + 2));
      x.beginPath(); x.arc(ex0, ENTRY.y + 2, fr, 0, Math.PI * 2); x.fill(); x.restore();
      // spray: lit drops on ballistic arcs, a few with short streaks
      x.save();
      for (const [vx, vy, rr] of DROPS) {
        const px = ex0 + vx * k * 42, py = ENTRY.y + vy * k * 46 + k * k * 70;
        if (py > ENTRY.y + 4) continue;
        x.globalAlpha = clamp(1.1 - k) * 0.9; x.fillStyle = rr > 1.6 ? '#fff8ec' : '#f8dcb0';
        x.beginPath(); x.arc(px, py, rr * 0.9, 0, Math.PI * 2); x.fill();
        if (rr > 1.9) { x.strokeStyle = 'rgba(255,245,230,.35)'; x.lineWidth = rr * 0.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px - vx * 5, py - (vy + k * 3) * 5); x.stroke(); }
      }
      x.restore();
    }
  }

  xf(p, tx, ty, r, ox, oy) { // rotate point p (local, about ox,oy) by r, then place ox,oy at tx,ty
    const dx = p.x - ox, dy = p.y - oy;
    return { x: tx + dx * Math.cos(r) - dy * Math.sin(r), y: ty + dx * Math.sin(r) + dy * Math.cos(r) };
  }

  fish() {
    const x = this.x, img = this.art.striper;
    if (img) { const w = PLACE.striper.w, h = w * img.height / img.width; x.drawImage(img, -w / 2, -h / 2, w, h); return; }
    x.translate(-52, -18);
    const g = x.createLinearGradient(0, 0, 0, 36); g.addColorStop(0, '#f6c27a'); g.addColorStop(0.22, '#2a2f36'); g.addColorStop(0.6, '#5d646c'); g.addColorStop(1, '#a9aeb3');
    x.fillStyle = g; x.fill(FISH);
    x.save(); x.clip(FISH); x.strokeStyle = 'rgba(10,13,19,.75)'; x.lineWidth = 1.3;
    for (let i = 0; i < 7; i++) { const y = 8 + i * 3.4; x.beginPath(); x.moveTo(14, y); x.bezierCurveTo(40, y - 1.5, 70, y - 1, 92, y + 1); x.stroke(); }
    x.restore();
    x.fillStyle = '#f3c98e'; x.beginPath(); x.arc(11, 14, 1.6, 0, Math.PI * 2); x.fill();
  }

  bottle() {
    const x = this.x, img = this.art.bottle;
    if (img) { const w = PLACE.bottle.w, h = w * img.height / img.width; x.drawImage(img, -w / 2, -h / 2, w, h); return; }
    x.scale(0.62, 0.62);
    x.fillStyle = 'rgba(160,190,185,.35)'; x.fill(BOTTLE);
    x.strokeStyle = 'rgba(246,194,122,.9)'; x.lineWidth = 1.6; x.stroke(BOTTLE);
    x.fillStyle = '#e9dcc0'; x.fillRect(-8, 4, 16, 40);
    x.fillStyle = '#8a5a34'; x.fillRect(-7, -38, 14, 10);
  }

  underwater(w, s) {
    const x = this.x, img = this.art.underwater, a = eio(s.dive);
    // the waterline sweeps up the frame as the camera goes under, and back down as it surfaces
    const sy = H * (1 - a);
    x.save(); x.beginPath();
    x.moveTo(0, H); for (let px = 0; px <= W; px += 10) x.lineTo(px, sy + Math.sin(px * 0.03 + w.t * 3) * 6 * (1 - a)); x.lineTo(W, H); x.closePath(); x.clip(); x.globalAlpha = 0.55 + 0.45 * a;
    if (img) {
      const sc = Math.max(W / img.width, H / img.height);
      x.drawImage(img, (W - img.width * sc) / 2, (H - img.height * sc) / 2, img.width * sc, img.height * sc);
    } else {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a3346'); g.addColorStop(0.08, '#122036'); g.addColorStop(0.5, '#08111f'); g.addColorStop(1, '#020509');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(255,214,150,.35)'; x.fillRect(0, 0, W, 3);
      for (let i = 0; i < 6; i++) {
        const sway = Math.sin(w.t * 0.5 + i) * 14, x0 = 40 + i * 62 + sway;
        const rg = x.createLinearGradient(0, 0, 0, H * 0.75); rg.addColorStop(0, 'rgba(255,205,140,.16)'); rg.addColorStop(1, 'rgba(255,205,140,0)');
        x.fillStyle = rg; x.beginPath(); x.moveTo(x0, 0); x.lineTo(x0 + 26, 0); x.lineTo(x0 + 90, H * 0.75); x.lineTo(x0 + 30, H * 0.75); x.closePath(); x.fill();
      }
      for (const [mx, my, r, k] of MOTES) { x.globalAlpha = a * (0.25 + 0.35 * k); x.fillStyle = '#cfd9e6'; x.beginPath(); x.arc(mx + Math.sin(w.t * 0.3 + k * 9) * 6, (my - w.t * 6 * k) % H, r, 0, Math.PI * 2); x.fill(); }
      x.globalAlpha = a;
    }
    // the line straight down, the catch rising toward the camera
    const rise = s.reel, sz = 0.4 + rise * 1.6, fy = H * 0.55 + (1 - rise) * 140;
    const lx = this.art.striper && !this.art.striperSwim ? W / 2 - 22 * sz : W / 2, ly = this.art.striper && !this.art.striperSwim ? fy - 50 * sz : H * 0.55;
    x.strokeStyle = 'rgba(240,225,200,.7)'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(W / 2, sy); x.lineTo(lx, ly); x.stroke();
    x.save(); x.translate(W / 2, fy); x.scale(sz, sz); x.rotate(-Math.PI / 2 + 0.25);
    x.globalAlpha = a * (0.35 + rise * 0.6);
    if (this.art.striperSwim) { const im = this.art.striperSwim, ww = 110, hh = ww * im.height / im.width; x.drawImage(im, -ww / 2, -hh / 2, ww, hh); }
    else if (this.art.striper) { // reuse the leap art, head up, darkened by depth
      const im = this.art.striper, ww = 120, hh = ww * im.height / im.width;
      x.rotate(2.0); x.filter = `brightness(${0.35 + rise * 0.5}) saturate(.7)`; x.drawImage(im, -ww / 2, -hh / 2, ww, hh); x.filter = 'none';
    }
    else { x.translate(-52, -18); x.fillStyle = '#1a2534'; x.fill(FISH); }
    x.restore(); x.restore();
    if (a < 0.99) { // bright meniscus at the waterline
      x.save(); const g = x.createLinearGradient(0, sy - 10, 0, sy + 14);
      g.addColorStop(0, 'rgba(255,236,200,0)'); g.addColorStop(0.45, 'rgba(255,236,200,.55)'); g.addColorStop(1, 'rgba(255,236,200,0)');
      x.fillStyle = g; x.fillRect(0, sy - 10, W, 24); x.restore();
    }
  }

  islands(t) {
    const x = this.x, img = this.art.islands;
    if (img) { const sc = Math.max(W / img.width, H / img.height); x.drawImage(img, (W - img.width * sc) / 2, (H - img.height * sc) / 2, img.width * sc, img.height * sc); return; }
    const isl = [[70, 46, 18, '#0d1626', 0.55], [250, 70, 26, '#0a1220', 0.8], [180, 120, 40, '#060b15', 1]];
    for (const [cx, w, h, c, a] of isl) {
      x.save(); x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.moveTo(cx - w, HZ + 1);
      x.bezierCurveTo(cx - w * 0.6, HZ - h * 0.7, cx - w * 0.2, HZ - h, cx, HZ - h); x.bezierCurveTo(cx + w * 0.3, HZ - h, cx + w * 0.7, HZ - h * 0.5, cx + w, HZ + 1); x.fill(); x.restore();
    }
    x.fillStyle = 'rgba(255,200,130,' + (0.6 + 0.4 * Math.sin(t * 2.2)) + ')'; x.beginPath(); x.arc(186, HZ - 30, 1.8, 0, Math.PI * 2); x.fill();
    const fog = x.createLinearGradient(0, HZ - 30, 0, HZ + 12); fog.addColorStop(0, 'rgba(160,180,210,0)'); fog.addColorStop(0.6, 'rgba(160,180,210,.22)'); fog.addColorStop(1, 'rgba(160,180,210,0)');
    x.fillStyle = fog; x.fillRect(0, HZ - 30, W, 42);
  }
}
