import type { Note, Wall } from './wall.ts';

/** What a turn went on: pulling, a wrong drawing, or the drawing that opened the wall. */
export type Turn = 'pull' | 'wrong' | 'open';
export interface Game { notes: Note[]; mine: Wall; turns: Turn[]; over: boolean }
export interface Kept { days: Record<number, { turns: Turn[]; won: boolean }>; now?: Game & { day: number } }
const KEY = 'belldle';
export function read(): Kept { try { const r = JSON.parse(localStorage.getItem(KEY) ?? '') as Kept; return r && typeof r.days === 'object' && r.days ? r : { days: {} }; } catch { return { days: {} }; } }
export function write(day: number, g: Game): void {
  try { const r = read(); r.now = { day, ...g }; if (g.over) r.days[day] = { turns: g.turns, won: g.turns.at(-1) === 'open' }; localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* not kept, then */ }
}
export interface Tally { played: number; won: number; streak: number; best: number; by: Record<number, number> }
/** A streak is still alive the day after its last win: today's wall may not have been tried yet. */
export function tally(days: Kept['days'], today: number): Tally {
  const nums = Object.keys(days).map(Number).sort((a, b) => a - b), by: Record<number, number> = {}; let best = 0, run = 0, last = -9;
  for (const d of nums) { const g = days[d]!; if (g.won) { run = d === last + 1 ? run + 1 : 1; last = d; best = Math.max(best, run); by[g.turns.length] = (by[g.turns.length] ?? 0) + 1; } else run = 0; }
  return { played: nums.length, won: nums.filter((d) => days[d]!.won).length, streak: last >= today - 1 && days[today]?.won !== false ? run : 0, best, by };
}
const SIGN: Record<Turn, string> = { pull: '🔔', wrong: '🪢', open: '🔓' };
/** Says how it went and nothing about the wall. */
export const boast = (day: number, turns: Turn[], of: number, link: string): string => `Belldle ${day}  ${turns.at(-1) === 'open' ? turns.length : 'X'}/${of}\n${turns.map((t) => SIGN[t]).join('')}${turns.at(-1) === 'open' ? '' : '🔒'}${link ? `\n${link}` : ''}`;
