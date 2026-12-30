import { bit, dice, nights, size, type Wall } from './wall.ts';

export interface Puzzle { id: string; title: string; before: string; after: string; rooms: string[]; wall: Wall; nights: number[] }
const set = (...xs: number[]) => xs.reduce((a, x) => a | bit(x), 0);
const wall = (n: number, strings: [number, number][], heavy = 0, attic: number | null = null): Wall => { const from = new Array<number>(n).fill(0); for (const [a, b] of strings) from[b]! |= bit(a); return { n, from, heavy, attic }; };

export const PUZZLES: Puzzle[] = [
  { id: 'two', title: 'Two bells', rooms: ['Library', 'Kitchen'], wall: wall(2, [[1, 0]]), nights: [set(0, 1), set(0, 1)],
    before: 'Every night somebody pulls one bell. Twice now, both have rung. One is tied to the other behind the wall. Which way does the string run?',
    after: 'They always rang together, and that could never tell you which one was pulling. You had to touch one.' },
  { id: 'three', title: 'Rang together', rooms: ['Nursery', 'Study', 'Pantry'], wall: wall(3, [[1, 0], [1, 2]]), nights: [set(0, 1, 2), set(0, 1, 2), set(0)],
    before: 'The nursery and the pantry keep ringing on the same nights. Does one pull the other?',
    after: 'The nursery and the pantry had nothing to do with each other. The study was behind both.' },
  { id: 'chain', title: 'The long way round', rooms: ['Cellar', 'Hall', 'Parlour'], wall: wall(3, [[0, 1], [1, 2]]), nights: [set(0, 1, 2), set(1, 2), set(2)],
    before: 'Pull the cellar and the parlour rings. Is there a string between them, or does it go through the hall? Holding a bell still can tell you.',
    after: 'With the hall held still, the cellar could not reach the parlour. It only ever worked through something else.' },
  { id: 'both', title: 'The long way and the short', rooms: ['Landing', 'Bath', 'Scullery'], wall: wall(3, [[2, 0], [0, 1], [2, 1]]), nights: [set(0, 1, 2), set(0, 1), set(1)],
    before: 'This one will look just like the last wall until you hold something.',
    after: 'Two ways to the same bell. On an ordinary night nobody could have known there was a second.' },
  { id: 'backup', title: 'The spare', rooms: ['Garden', 'Study', 'Library', 'Kitchen'], wall: wall(4, [[0, 1], [0, 2], [1, 3], [2, 3]]), nights: [set(0, 1, 2, 3), set(1, 3), set(2, 3)],
    before: 'Pull the garden and the kitchen rings. Hold the study: it still rings. Hold the library: it still rings. So neither one matters?',
    after: 'Take either away and nothing changes, so each looks as if it did nothing. Take both away and the kitchen is silent. A thing with a spare looks useless until the spare is gone.' },
  { id: 'heavy', title: 'The heavy bell', rooms: ['Stable', 'Dairy', 'Chapel', 'Gate'], wall: wall(4, [[3, 0], [3, 1], [0, 2], [1, 2]], set(2)), nights: [set(0, 1, 2, 3), set(0), set(1)],
    before: 'Some bells are too heavy for one string. Pull several at once and see. When two strings reach a bell, tap the knot to say whether either will ring it, or only both.',
    after: 'Alone, the stable and the dairy did nothing to the chapel. Neither was the cause. Both were.' },
  { id: 'attic', title: 'Somebody upstairs', rooms: ['Nursery', 'Library', 'Pantry', 'Hall'], wall: wall(4, [[2, 3]], 0, set(0, 1)), nights: [set(0, 1), set(0, 1), set(2, 3), set(0)],
    before: 'This house has a bell in the attic that you cannot see or touch. Strings can run from it too. Some nights it is the one that gets pulled.',
    after: 'You could pull every bell you had and never find the reason. The only sign of it was two bells that kept ringing together for no reason you could touch.' },
  { id: 'loop', title: 'Round and round', rooms: ['Bath', 'Study', 'Cellar', 'Parlour', 'Hall'], wall: wall(5, [[0, 1], [1, 0], [1, 2], [3, 2], [2, 4], [3, 4]], set(4)), nights: [set(0, 1, 2), set(2, 3, 4), set(4)],
    before: 'Strings may run both ways between two bells. There is a heavy one here as well.',
    after: 'Asking which of those two came first has no answer. Each was the reason for the other.' },
  { id: 'house', title: 'The whole house', rooms: ['Gate', 'Stable', 'Kitchen', 'Library', 'Nursery', 'Chapel'], wall: wall(6, [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5]], set(5)), nights: [set(0, 1, 2, 3, 4, 5), set(1, 3), set(2, 3, 4, 5), set(3)],
    before: 'Six bells, a spare and a heavy one. Nothing new, all at once.',
    after: 'That is every trick this house knows.' },
];

const ROOMS = ['Library', 'Kitchen', 'Nursery', 'Study', 'Pantry', 'Cellar', 'Hall', 'Parlour', 'Bath', 'Scullery', 'Garden', 'Stable', 'Dairy', 'Chapel', 'Gate', 'Laundry', 'Larder', 'Orchard'];
export interface Kind { bells: 4 | 5; heavy: boolean; attic: boolean }
/** A wall nobody has made by hand. Every string in it can be found out, whatever it is. */
export function madeUp(seed: string, kind: Kind): Puzzle {
  for (let k = 0; ; k++) {
    const r = dice(`${seed}/${k}`), n = kind.bells, from = new Array<number>(n).fill(0), order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
    for (let b = 1; b < n; b++) for (let a = 0; a < b; a++) if (r() < 0.42) from[order[b]!]! |= bit(order[a]!);
    if (r() < 0.2) { const a = order[1]!, b = order[0]!; if (from[a]! & bit(b)) from[b]! |= bit(a); }
    const could = from.flatMap((f, i) => (size(f) > 1 ? [i] : [])); if (kind.heavy && !could.length) continue;
    const heavy = kind.heavy ? bit(could[Math.floor(r() * could.length)]!) : 0;
    const attic = kind.attic ? bit(order[n - 1]!) | bit(order[n - 2]!) : null, w: Wall = { n, from, heavy, attic };
    const strings = from.reduce((a, f) => a + size(f), 0);
    if (strings < n - 1 || strings > n + 2 || from.filter((f) => f === 0).length > 2) continue;
    // An attic nobody could have noticed would be unfair: it must be heard as something no single bell can do.
    const heard = nights(w); if (w.attic !== null && heard.slice(0, n).includes(heard[n]!)) continue;
    const pick = [...new Set(heard)].filter((x) => size(x) > 1).sort(() => r() - 0.5).slice(0, 3); if (w.attic !== null && !pick.includes(heard[n]!)) pick[0] = heard[n]!;
    if (pick.length < 2) continue;
    const rooms: string[] = []; while (rooms.length < n) { const x = ROOMS[Math.floor(r() * ROOMS.length)]!; if (!rooms.includes(x)) rooms.push(x); }
    return { id: seed, title: seed, rooms, wall: w, nights: pick, before: '', after: '' };
  }
}

// ───────────── one a day
/** Belldle 1 was on Wednesday 30 December 2026. Counted in the player's own days, so a new wall comes at their midnight. */
export const dayOf = (d: Date): number => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 30)) / 864e5) + 1);
/** Harder through the week, from Monday to Sunday. */
const WEEK: Kind[] = [
  { bells: 4, heavy: false, attic: false }, { bells: 4, heavy: false, attic: false }, { bells: 4, heavy: true, attic: false }, { bells: 4, heavy: true, attic: false },
  { bells: 4, heavy: false, attic: true }, { bells: 5, heavy: false, attic: false }, { bells: 5, heavy: true, attic: false },
];
export const kindOf = (day: number): Kind => WEEK[(day + 1) % 7]!;
/** Careful play always gets there in this many, careless play often does not (tried on hundreds of walls). */
export const turnsOf = (k: Kind): number => (k.bells === 4 ? 8 : 10);
export interface Daily extends Puzzle { day: number; turns: number }
export function daily(day: number): Daily {
  const k = kindOf(day), turns = turnsOf(k);
  return { ...madeUp(`day ${day}`, k), id: 'today', title: `Belldle ${day}`, day, turns, before: `${k.bells === 4 ? 'Four' : 'Five'} bells, ${k.heavy ? 'exactly one of them heavy' : k.attic ? 'none of them heavy, and one more in the attic you cannot touch' : 'none of them heavy'}. You have ${turns === 8 ? 'eight' : 'ten'} turns.` };
}
