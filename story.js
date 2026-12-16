// The story, in order. Copy is Parker's to approve; every number is from a real log.
// A chapter opens on a title card, then its boat film (clip), then its reel of shots.
// A shot is one photo or video with a slow, continuous camera move; kicker = the photo's own date.
//   clip: film = the full 10 s shot with sound; strike = the hook-set second; loop = its seamless tail;
//         at = where the cut's light catches, as a fraction of the frame.
//   kb: [startScale, startX%, startY%, endScale, endX%, endY%]  -- Ken Burns, origin-relative drift
const KB = [[1.14, 2, 2, 1.04, -2, -1], [1.14, -2, 0, 1.04, 2, 0], [1.16, 0, 2, 1.05, 0, -1], [1.12, 1, -1, 1.03, -1, 1]];
let k = 0;
const ph = (img, kicker, extra = {}) => ({ img: `img/${img}.jpg`, pos: '50% 45%', kb: KB[k++ % KB.length], kicker, ...extra });

export const STORY = [
  {
    chapter: 'dawn', kind: 'bottle', act: 'I', name: 'Winter', tone: ['#16304f', '#9cc3e6'], months: 'Jan – Feb',
    clip: { film: 'video/dawn-film.mp4', strike: 3.0, loop: 'video/dawn-tail.mp4', at: [0.74, 0.27] },
    line: 'It started somewhere warm.',
    shots: [
      ph('p-img_9034', 'Jan 3', { label: 'Winter break on the dock' }),
      ph('p-img_3494-2', 'Jan 4', { label: 'Sunset under the palms' }),
      { img: 'img/w-fair.jpg', pos: '50% 35%', kb: [1.16, 2, 3, 1.04, -2, -1], kicker: 'Feb 5 · Blacksburg',
        title: 'First career fair of the year.', caption: 'One suit, a stack of résumés, and a thumbs-up for the camera.' },
    ],
  },
  {
    chapter: 'dawn', kind: 'striper', act: 'II', name: 'Spring', tone: ['#b8586c', '#ffe1d6'], months: 'Mar – May',
    clip: { film: 'video/spring-film.mp4', strike: 1.9, loop: 'video/spring-tail.mp4', at: [0.6, 0.36] },
    line: 'First light on the water.',
    shots: [
      ph('p-img_4753', 'Apr 24', { label: 'Quality time with the dog' }),
      ph('p-img_5412', 'Apr 27', { label: 'Dressed up for a night out' }),
      ph('p-img_5523', 'May 6', { label: 'Class photo, front and center' }),
      ph('p-img_4843', 'May 17', { label: 'Graduation day' }),
      ph('p-img_4877', 'May 17', { label: 'Celebrating after the ceremony' }),
      ph('p-img_5069', 'May 23', { label: 'Night stripers by headlamp' }),
      ph('p-img_5648', 'May 29', { label: 'Wading out at sunset' }),
    ],
  },
  {
    chapter: 'golden', kind: 'striper', hero: true, act: 'III', name: 'Summer', tone: ['#f0b13c', '#1a1206'], months: 'Jun – Aug',
    clip: { film: 'video/golden-film.mp4', strike: 3.4, loop: 'video/golden-tail.mp4', at: [0.76, 0.24] },
    line: 'Something heavy on the line.',
    shots: [
      ph('p-img_6088', 'Jun 3', { label: 'The Lindt intern class' }),
      { plate: true, kicker: 'Jun – Aug · Stratham, NH', title: 'Supply Chain Planning intern.', caption: 'Lindt & Sprüngli. A summer inside a chocolate supply chain.' },
      ph('p-img_5820', 'Jul 7', { label: 'Group shot at Lindt' }),
      { video: 'img/golf.mp4', poster: 'img/golf-poster.jpg', pos: '50% 50%', sound: true, hold: 10800, kicker: 'Jul 10', label: 'A round in the mountains' },
      ph('p-img_0646', 'Jul 11', { label: 'Fairways and mountain views' }),
      ph('p-img_5901', 'Jul 18', { label: 'Ballgame from the bleachers' }),
      ph('p-img_6320', 'Jul 25', { label: 'Fish on the boat, all three of us' }),
      ph('p-img_0724', 'Jul 31', { label: 'Working from the lake' }),
      ph('p-fullsizerender', 'Aug 1', { label: 'Golf with friends' }),
      ph('p-img_0746', 'Aug 2', { label: 'Turning 20' }),
      { img: 'img/f-sunset.jpg', pos: '50% 60%', kb: [1.14, 0, 2, 1.04, 0, -1], kicker: 'Aug 4', label: 'Dusk on the beach' },
      { img: 'img/f-striper.jpg', pos: '50% 50%', kb: [1.12, 0, 0, 1.03, 0, 0], kicker: 'Aug 4 · The real one', label: 'The striper of the summer' },
      ph('p-img_6034', 'Aug 6', { label: 'Last light of summer' }),
      ph('p-img_6075', 'Aug 17', { label: 'Presenting the summer at Lindt' }),
    ],
  },
  {
    chapter: 'golden', kind: 'striper', act: 'IV', name: 'The gym', tone: ['#c2502a', '#fff1e2'], months: 'May – Dec', skipCatch: true,
    line: 'Every week, between everything.',
    shots: [
      { video: 'img/gym.mp4', poster: 'img/gym-poster.jpg', pos: '50% 50%', kb: [1.08, 0, 2, 1.0, 0, -1], kicker: 'May 5 – Dec 7',
        num: { q: 'Weight moved in 2026', value: 1516665, unit: 'Pounds', caption: '149 sessions. Never more than five days between any two of them.', source: 'Source · Hevy log, 1,675 sets' } },
      { video: 'img/gym.mp4', poster: 'img/gym-poster.jpg', pos: '50% 50%', kb: [1.14, 0, 0, 1.06, 0, 0], kicker: 'Sessions by month',
        bars: { value: 149, unit: 'Sessions', months: [['May', 19], ['Jun', 21], ['Jul', 19], ['Aug', 21], ['Sep', 21], ['Oct', 22], ['Nov', 21], ['Dec', 5]],
          source: 'Source · Hevy log · Dec through the 7th' } },
      { video: 'img/gym.mp4', poster: 'img/gym-poster.jpg', pos: '50% 50%', kb: [1.1, 2, 0, 1.02, -2, 0], kicker: 'First month vs. last month',
        lifts: { rows: [['Incline dumbbell press', '75 lb × 8', '80 lb × 7'], ['Triceps pushdown', '130 lb × 10', '145 lb × 10']],
          source: 'Source · Hevy log · best set, May vs. Nov–Dec' } },
    ],
  },
  {
    chapter: 'dusk', kind: 'striper', act: 'V', name: 'Fall', tone: ['#5a1f17', '#f6a35a'], months: 'Sep – Nov',
    clip: { film: 'video/dusk-film.mp4', strike: 2.6, loop: 'video/dusk-tail.mp4', at: [0.78, 0.36] },
    line: 'What kept coming up.',
    shots: [
      ph('p-img_6146', 'Sep 5', { label: 'Back at Lane Stadium' }),
      ph('p-img_6204', 'Sep 11', { label: 'Suited up' }),
      ph('p-img_6885', 'Oct 3', { label: 'A weekend in the woods' }),
      { img: 'img/k-plate1.jpg', pos: '50% 55%', kb: [1.18, 0, 0, 1.06, 0, 0], kicker: 'Aug 11', label: 'Steak, with sweet potato on the side' },
      { img: 'img/k-plate3.jpg', pos: '50% 50%', kb: [1.16, 1, 0, 1.05, -1, 0], kicker: 'Oct 19',
        stat: { value: '4 of 13', label: 'plates I photographed had sweet potato on them' } },
      ph('p-img_6547', 'Oct 23', { label: 'Oktoberfest, fully committed' }),
      ph('p-img_6610', 'Oct 28', { label: 'Sunset over campus' }),
      { img: 'img/k-bake1.jpg', pos: '50% 50%', kb: [1.14, 0, 2, 1.04, 0, -1], kicker: 'Nov 3 · SweetRoot, first bake',
        title: 'By November it was candy, and I was selling it.', em: true, source: 'Source · 13 plates photographed, Jun 20 – Nov 21' },
    ],
  },
  {
    chapter: 'night', kind: 'islands', act: 'VI', name: '2027', tone: ['#0b1630', '#e9eef6'], months: 'On the horizon',
    clip: { film: 'video/night-film.mp4', loop: 'video/night-tail.mp4', at: [0.68, 0.42] },
    line: 'On the horizon.',
    shots: [
      ph('p-img_6751', 'Nov 21', { label: 'Still water at dusk' }),
      ph('p-img_7800', 'Nov 23 · The last light', { label: 'A sunset run on the beach' }),
      { scene: true, kicker: '2027 · On the horizon', finale: { title: 'The year was the cast.', titleEm: 'Next year is the catch.',
        items: [['Spring', 'Studying abroad'], ['Summer', 'KPMG · Tysons, VA'], ['Fall', 'SweetRoot relaunch']] } },
    ],
  },
];
STORY.forEach(s => { s.label = `Chapter ${s.act} · ${s.name}`; });

// The closing card: the year on one screen, every figure taken from the shots above.
const gym = STORY.find(s => s.act === 'IV').shots;
export const SUMMARY = {
  img: 'img/f-striper.jpg', imgKicker: 'Aug 4 · The real one',
  rows: [
    ['Weight moved', gym[0].num.value.toLocaleString('en-US'), 'lb'],
    ['Gym sessions', String(gym[1].bars.value), ''],
    ['Summer', 'Lindt & Sprüngli', 'Supply chain intern'],
    ['Plates with sweet potato', '4 of 13', ''],
    ['November', 'SweetRoot', 'First bake'],
    ['Next', 'KPMG', 'Tysons, VA'],
  ],
};
