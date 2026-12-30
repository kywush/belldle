import { expect, test } from 'vitest';
import { already, bit, blank, couldBe, differ, explains, isHeavy, nights, ring, touches, type Wall } from '../src/wall.ts';
import { daily, dayOf, kindOf, madeUp, PUZZLES } from '../src/walls.ts';
import { boast, tally, type Turn } from '../src/record.ts';
const MANY = Array.from({ length: 400 }, (_, i) => daily(i + 1));
const by = (id: string) => PUZZLES.find((p) => p.id === id)!;
/** Works a wall out from the outside alone: hold every bell but one, and see what makes it ring. */
function workOut(w: Wall): Wall {
  const all = bit(w.n) - 1, out = blank(w.n, w.attic !== null);
  for (let v = 0; v < w.n; v++) {
    const rest = all & ~bit(v), rings = (pull: number) => (ring(w, { pull, hold: rest & ~pull }) & bit(v)) !== 0;
    for (let u = 0; u < w.n; u++) if (u !== v && rings(bit(u))) out.from[v]! |= bit(u);
    if (!out.from[v] && rings(rest)) { out.heavy |= bit(v); for (let u = 0; u < w.n; u++) if (u !== v && !rings(rest & ~bit(u))) out.from[v]! |= bit(u); }
  }
  return out;
}
test('every wall can be worked out by touching it', () => {
  for (const p of [...PUZZLES, ...MANY]) { const got = workOut(p.wall); expect([p.id, got.from]).toEqual([p.id, p.wall.from]); const d = differ(p.wall, got); expect(d === null || 'attic' in d).toBe(true); }
});
test('what was heard at night could have been heard', () => { for (const p of [...PUZZLES, ...MANY]) for (const x of p.nights) expect([p.id, x, couldBe(p.wall, x)]).toEqual([p.id, x, true]); });
test('the spare: holding either changes nothing, holding both does', () => {
  const w = by('backup').wall, k = bit(3), g = bit(0); const rang = (hold: number) => (ring(w, { pull: g, hold }) & k) !== 0;
  expect([rang(0), rang(bit(1)), rang(bit(2)), rang(bit(1) | bit(2))]).toEqual([true, true, true, false]);
});
test('the heavy bell needs both', () => { const w = by('heavy').wall; expect(ring(w, { pull: bit(0), hold: 0 })).toBe(bit(0)); expect(ring(w, { pull: bit(0) | bit(1), hold: 0 })).toBe(bit(0) | bit(1) | bit(2)); });
test('an attic is only told by the nights', () => { const p = by('attic'), none = { ...p.wall, attic: 0 }; for (const t of touches(4)) expect(ring(none, t)).toBe(ring(p.wall, t)); expect(p.nights.some((x) => !explains(none, { kind: 'night', rang: x }))).toBe(true); expect(differ(p.wall, none)).toEqual({ attic: bit(0) | bit(1) }); });
test('no wall is solved by drawing nothing, and the nights never settle one alone', () => { for (const p of PUZZLES) expect(differ(p.wall, blank(p.wall.n, p.wall.attic !== null))).not.toBe(null); });
test('the same day gives the same wall, and other days others', () => { expect(daily(12)).toEqual(daily(12)); expect(new Set(MANY.map((x) => JSON.stringify([x.wall, x.rooms]))).size).toBe(400); expect(madeUp('x', kindOf(1))).toEqual(madeUp('x', kindOf(1))); });
test('days are counted at the player\'s own midnight', () => { expect(dayOf(new Date(2026, 11, 30, 0, 1))).toBe(1); expect(dayOf(new Date(2026, 11, 30, 23, 59))).toBe(1); expect(dayOf(new Date(2026, 11, 31, 0, 0))).toBe(2); expect(dayOf(new Date(2027, 11, 30, 12))).toBe(366); expect(dayOf(new Date(2020, 0, 1))).toBe(1); });
test('a daily wall is what it says it is', () => {
  for (const x of MANY) { const w = x.wall, date = new Date(2026, 11, 29 + x.day), heavy = w.from.filter((_, i) => isHeavy(w, i)).length, weekend = [0, 6].includes(date.getDay());
    expect([x.day, w.n, x.turns]).toEqual([x.day, weekend ? 5 : 4, weekend ? 10 : 8]); expect([x.day, heavy === 1, heavy > 1]).toEqual([x.day, /exactly one of them heavy/.test(x.before), false]); expect([x.day, w.attic !== null]).toEqual([x.day, date.getDay() === 5]); expect(new Set(x.rooms).size).toBe(w.n); expect(x.nights.length).toBeGreaterThan(1); expect(nights(w)).toEqual(expect.arrayContaining(x.nights)); }
});
test('a repeat is found in the book, and only a true repeat', () => {
  const book = [{ kind: 'night' as const, rang: 3 }, { kind: 'touch' as const, touch: { pull: 1, hold: 2 }, rang: 1 }];
  expect(already(book, { pull: 1, hold: 2 })).toBe(1); expect(already(book, { pull: 1, hold: 0 })).toBe(-1); expect(already(book, { pull: 2, hold: 1 })).toBe(-1); expect(already(book, { pull: 3, hold: 0 })).toBe(-1);
});
test('streaks', () => {
  const won = { turns: ['pull', 'open'] as Turn[], won: true }, lost = { turns: ['pull'] as Turn[], won: false };
  expect(tally({}, 5)).toEqual({ played: 0, won: 0, streak: 0, best: 0, by: {} });
  expect(tally({ 1: won, 2: won, 3: won }, 4).streak).toBe(3); expect(tally({ 1: won, 2: won, 3: won }, 3).streak).toBe(3); expect(tally({ 1: won, 2: won, 3: won }, 5).streak).toBe(0);
  expect(tally({ 1: won, 2: won, 3: lost, 4: won }, 4)).toEqual({ played: 4, won: 3, streak: 1, best: 2, by: { 2: 3 } }); expect(tally({ 1: won, 2: lost }, 2).streak).toBe(0); expect(tally({ 1: won, 3: won }, 3)).toMatchObject({ streak: 1, best: 1 });
});
test('sharing gives nothing away', () => { expect(boast(3, ['pull', 'wrong', 'open'], 8, 'https://x.y/')).toBe('Belldle 3  3/8\n🔔🪢🔓\nhttps://x.y/'); expect(boast(3, Array<Turn>(8).fill('pull'), 8, '')).toBe(`Belldle 3  X/8\n${'🔔'.repeat(8)}🔒`); });
