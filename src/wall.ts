/** A wall of bells and the strings behind it. Bells are numbered from 0; sets of bells are bit masks. */
export interface Wall {
  n: number;
  /** For each bell, the bells whose strings reach it. */
  from: number[];
  /** Bells too heavy for one string: they ring only when every bell tied to them rings. */
  heavy: number;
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

/** Each night one bell was pulled, and nobody wrote down which. Everything that could have been heard. */
export const nights = (w: Wall): number[] => w.from.map((_, i) => ring(w, { pull: bit(i), hold: 0 }));
export const couldBe = (w: Wall, heard: number): boolean => nights(w).includes(heard);

/** Every way to touch a wall, the plainest first. */
export function touches(n: number): Touch[] {
  const out: Touch[] = [], all = bit(n);
  for (let pull = 1; pull < all; pull++) for (let hold = 0; hold < all; hold++) if (!(pull & hold)) out.push({ pull, hold });
  return out.sort((a, b) => size(a.pull) + size(a.hold) - size(b.pull) - size(b.hold) || a.pull - b.pull || a.hold - b.hold);
}
/** The simplest touch that would tell two walls apart, or null when nothing would. */
export const differ = (real: Wall, drawn: Wall): Touch | null => touches(real.n).find((t) => ring(real, t) !== ring(drawn, t)) ?? null;
export const blank = (n: number): Wall => ({ n, from: new Array<number>(n).fill(0), heavy: 0 });

/** A line in the book: a night, or something you did (or a wrong drawing was answered with). */
export type Note = { kind: 'night'; rang: number } | { kind: 'touch'; touch: Touch; rang: number; drawing?: true };
/** Does a drawing account for something that was seen? */
export const explains = (w: Wall, note: Note): boolean => (note.kind === 'night' ? couldBe(w, note.rang) : ring(w, note.touch) === note.rang);
/** Where in the book this was already done, or -1. Doing it again would tell nobody anything. */
export const already = (book: Note[], { pull, hold }: Touch): number => book.findIndex((x) => x.kind === 'touch' && x.touch.pull === pull && x.touch.hold === hold);

/** Small seeded generator, so the same day gives everybody the same wall. */
export function dice(seed: string): () => number {
  let h = 2166136261; for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
