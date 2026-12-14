// Art slots in art/. A slot set to null is never requested (no 404s) and uses the coded stand-in;
// to add art later, put the file in art/ and set its name here.
export const ART_DIR = 'art/';
export const ART = {
  sky: { dawn: 'B1-dawn.jpg', golden: 'B2-golden.jpg', dusk: 'B3-dusk.jpg', night: 'B4-night.jpg' },
  boatIdle: null,     // C1-boat-idle.png
  boatFight: null,    // C2-boat-fight.png
  striper: 'D1-striper-leap.png',
  striperSwim: null,  // D2-striper-swim.png
  bottle: 'E1-bottle.png',
  underwater: 'F-underwater.jpg',
  islands: null,      // H1-islands.png
};

// Where art sits on the 390x844 stage, and anchor points as fractions of the image.
// Tune the rod-tip anchors once the real boat art lands (tools: ?debug=1 shows them).
export const PLACE = {
  // Full-scene plates (boat painted in). Fractions of the image; measured on B3-dusk.jpg.
  plate: { hasBoat: true, tip: [0.782, 0.328], entry: [0.831, 0.642], horizon: 0.507, sunX: 0.696 },
  boat: { x: 14, y: 392, w: 250, tipIdle: [0.93, 0.04], tipFight: [0.97, 0.42] },
  striper: { w: 92 },
  bottle: { w: 46 },
};

export async function loadArt() {
  const load = name => !name ? Promise.resolve(null) : new Promise(res => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = ART_DIR + name;
  });
  const out = { sky: {} };
  await Promise.all([
    ...Object.entries(ART.sky).map(async ([k, f]) => { out.sky[k] = await load(f); }),
    ...Object.entries(ART).filter(([k]) => k !== 'sky').map(async ([k, f]) => { out[k] = await load(f); }),
  ]);
  return out;
}
