// The director: decides when the film moves on by itself. Pure, so it is unit-tested in node.
export const PACE = {
  SHOT: 4200,        // a plain photo holds this long
  TEXT: 8000,        // a shot carrying words or a number holds longer
  TITLE: 2400,       // chapter title card, black, before the chapter's film
  AFTER_FILM: 2400,  // the chapter line holds over the tail after the full shot ends
  SCENE_MAX: 16000,  // safety: a film that never reports its end still moves on
};

export const holdFor = sh => sh.hold ?? (sh.num || sh.title || sh.stat || sh.finale || sh.bars || sh.lifts ? PACE.TEXT : PACE.SHOT);

// What happens next, or null to keep holding.
//   scene: 'advance' once the full shot has ended and the line has held (or the safety runs out)
//   card:  'shot' to the next shot, 'advance' to the next chapter, 'end' after the last shot of the film
export function cue({ phase, shot = 0, shots = [], since = 0, sceneAgo = 0, filmDoneAgo = null, last = false }) {
  if (phase === 'scene') {
    if (filmDoneAgo != null && filmDoneAgo >= PACE.AFTER_FILM) return 'advance';
    return sceneAgo >= PACE.SCENE_MAX ? 'advance' : null;
  }
  if (phase !== 'card' || !shots.length || since < holdFor(shots[shot])) return null;
  if (shot < shots.length - 1) return 'shot';
  return last ? 'end' : 'advance';
}

// running time of the whole film, for the length check (ms)
export function runtime(story, filmMs = 10000) {
  return story.reduce((t, s) => t + PACE.TITLE + (s.clip && !s.skipCatch ? filmMs + PACE.AFTER_FILM : 0)
    + s.shots.reduce((a, sh) => a + holdFor(sh), 0), 0);
}
