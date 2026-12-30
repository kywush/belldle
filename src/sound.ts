let ctx: AudioContext | null = null;
export let quiet = false;
export const setQuiet = (q: boolean): void => { quiet = q; };
const NOTE = [523.25, 659.25, 783.99, 587.33, 880, 698.46];
/** Small brass bells, all struck in the same instant. */
export function chime(which: number[]): void {
  if (quiet || !which.length) return;
  try {
    // Safari may take a page's sound away and never give it back to the same context.
    if (ctx && ctx.state !== 'running') { void ctx.close().catch(() => {}); ctx = null; }
    // On a phone, the silent switch would mute it otherwise.
    if (!ctx) { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) try { s.type = 'playback'; } catch { /* as it was, then */ } }
    ctx ??= new AudioContext(); void ctx.resume();
    const t = ctx.currentTime + 0.02, out = ctx.createGain(); out.gain.value = 0.16 / Math.sqrt(which.length); out.connect(ctx.destination);
    for (const i of which) for (const [ratio, loud, long] of [[1, 1, 1.9], [2.01, 0.5, 1.2], [2.76, 0.42, 0.8], [5.4, 0.2, 0.35]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = NOTE[i % NOTE.length]! * ratio;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + long);
      o.connect(g).connect(out); o.start(t); o.stop(t + long + 0.05);
    }
  } catch { /* a silent wall still works */ }
}
