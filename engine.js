// Story state machine. Pure: no DOM, clock injected, so it is unit-tested in node.
// Each card has three phases: 'scene' (boat idle, waiting for a tap) -> 'catching'
// (the reel-in plays) -> 'card' (the catch is landed and the content shows).
export function createStory({ count, now = () => Date.now(), debounceMs = 250, skipCatch = () => false, onChange = () => {} }) {
  let index = 0;
  let phase = skipCatch(0) ? 'card' : 'scene';
  let last = -Infinity;

  const set = (i, p) => { index = i; phase = p; onChange({ index, phase }); };
  const debounced = () => {
    const t = now();
    if (t - last < debounceMs) return true;
    last = t;
    return false;
  };

  return {
    get index() { return index; },
    get phase() { return phase; },
    advance() {
      if (phase === 'catching') return;
      if (phase === 'card' && index >= count - 1) return;
      if (debounced()) return;
      if (phase === 'scene') return set(index, 'catching');
      set(index + 1, skipCatch(index + 1) ? 'card' : 'scene');
    },
    catchDone() { if (phase === 'catching') set(index, 'card'); },
    back() {
      if (phase === 'catching' || index === 0 || debounced()) return;
      set(index - 1, 'card');
    },
    go(i, p = 'card') { set(Math.max(0, Math.min(count - 1, i)), p); },
  };
}
