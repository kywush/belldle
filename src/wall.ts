/** A wall of bells and the strings behind it. Bells are numbered from 0; sets of bells are bit masks. */
export interface Wall {
  n: number;
  /** For each bell, the bells whose strings reach it. */
  from: number[];
  /** Bells too heavy for one string: they ring only when every bell tied to them rings. */
  heavy: number;
  /** Bells tied to the one in the attic, which nobody can see or touch. Null when there is no attic. */
  attic: number | null;
}
/** Something done to the wall. While you are at it the house is quiet, so nothing else pulls anything. */
export interface Touch { pull: number; hold: number }

export const bit = (i: number): number => 1 << i;
export const has = (set: number, i: number): boolean => (set & bit(i)) !== 0;
export const members = (set: number): number[] => { const out: number[] = []; for (let i = 0; set >> i; i++) if (has(set, i)) out.push(i); return out; };
export const size = (set: number): number => members(set).length;

export const isHeavy = (w: Wall, i: number): boolean => has(w.heavy, i) && size(w.from[i]!) > 1;
const enough = (w: Wall, i: number, ringing: number): boolean => { const f = w.from[i]!; return f !== 0 && (isHeavy(w, i) ? (f & ringing) === f : (f & ringing) !== 0); };

/** Which bells ring. A held bell cannot ring, so it pulls nothing either. */
export function ring(w: Wall, { pull, hold }: Touch): number {
  let on = pull & ~hold;
  for (;;) {
    let next = on;
    for (let i = 0; i < w.n; i++) if (!has(on, i) && !has(hold, i) && enough(w, i, on)) next |= bit(i);
    if (next === on) return on;
    on = next;
  }
}
/** What rings when somebody pulls the bell in the attic. */
export const fromAttic = (w: Wall): number => (w.attic === null ? 0 : ring(w, { pull: w.attic, hold: 0 }));

/** Each night one bell was pulled, and nobody wrote down which. Everything that could have been heard. */
export function nights(w: Wall): number[] {
  const out = Array.from({ length: w.n }, (_, i) => ring(w, { pull: bit(i), hold: 0 }));
  if (w.attic) out.push(fromAttic(w));
  return out;
}
export const couldBe = (w: Wall, heard: number): boolean => nights(w).includes(heard);

/** Every way to touch a wall, the plainest first. */
export function touches(n: number): Touch[] {
  const out: Touch[] = [], all = bit(n);
  for (let pull = 1; pull < all; pull++) for (let hold = 0; hold < all; hold++) if (!(pull & hold)) out.push({ pull, hold });
  return out.sort((a, b) => size(a.pull) + size(a.hold) - size(b.pull) - size(b.hold) || a.pull - b.pull || a.hold - b.hold);
}
export type Difference = { touch: Touch } | { attic: number };
/** The simplest thing that would tell two walls apart, or null when nothing would. */
export function differ(real: Wall, drawn: Wall): Difference | null {
  for (const touch of touches(real.n)) if (ring(real, touch) !== ring(drawn, touch)) return { touch };
  // The attic can only ever be heard, so what counts is what rings, not which strings are drawn.
  return fromAttic(real) !== fromAttic(drawn) ? { attic: fromAttic(real) } : null;
}
export const blank = (n: number, attic: boolean): Wall => ({ n, from: new Array<number>(n).fill(0), heavy: 0, attic: attic ? 0 : null });

/** A line in the book: a night, something you did (or a wrong drawing was answered with), or what the attic was heard to ring. */
export type Note = { kind: 'night'; rang: number } | { kind: 'touch'; touch: Touch; rang: number; drawing?: true } | { kind: 'attic'; rang: number };
/** Does a drawing account for something that was seen? */
export const explains = (w: Wall, note: Note): boolean => (note.kind === 'night' ? couldBe(w, note.rang) : note.kind === 'attic' ? fromAttic(w) === note.rang : ring(w, note.touch) === note.rang);
/** Where in the book this was already done, or -1. Doing it again would tell nobody anything. */
export const already = (book: Note[], { pull, hold }: Touch): number => book.findIndex((x) => x.kind === 'touch' && x.touch.pull === pull && x.touch.hold === hold);

/** Small seeded generator, so the same day gives everybody the same wall. */
export function dice(seed: string): () => number {
  let h = 2166136261; for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
