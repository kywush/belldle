import '@fontsource/gupter/latin-400.css';
import '@fontsource/gupter/latin-500.css';
import '@fontsource/gupter/latin-700.css';
import '@fontsource-variable/commissioner/wght.css';
import './style.css';
import { chime, quiet, setQuiet } from './sound.ts';
import { already, bit, blank, differ, explains, has, isHeavy, members, ring, size, type Note, type Touch, type Wall } from './wall.ts';
import { daily, dayOf, PUZZLES, type Daily, type Puzzle } from './walls.ts';
import { boast, read, tally, write, type Turn } from './record.ts';

type Kid = Node | string | null | false;
function make(ns: string | null, tag: string, at: Record<string, unknown>, kids: Kid[]): Element {
  const e = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(at)) if (v === undefined || v === null || v === false) continue; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else e.setAttribute(k, v === true ? '' : String(v));
  e.append(...kids.filter((k): k is Node | string => k !== null && k !== false)); return e;
}
const h = (tag: string, at: Record<string, unknown> = {}, ...kids: Kid[]) => make(null, tag, at, kids) as HTMLElement;
const s = (tag: string, at: Record<string, unknown> = {}, ...kids: Kid[]) => make('http://www.w3.org/2000/svg', tag, at, kids) as SVGElement;

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Bells stand around the edge, so that a string between two of them has no need to go behind a third. */
const PLACE: Record<number, [number, number][]> = { 2: [[150, 270], [490, 270]], 3: [[130, 380], [320, 120], [510, 380]], 4: [[140, 120], [500, 120], [140, 420], [500, 420]], 5: [[320, 80], [545, 215], [460, 450], [180, 450], [95, 215]], 6: [[110, 130], [320, 80], [530, 130], [110, 410], [320, 450], [530, 410]] };
/** Beside the book there is width to spare, so the bells stand further apart. */
const wide = matchMedia('(min-width: 821px)'), ACROSS = () => (wide.matches ? 900 : 640), DOWN = 600;
const app = document.getElementById('app')!, today = () => dayOf(new Date());
const memory = { get: (): Record<string, number> => { try { return JSON.parse(localStorage.getItem('bells') ?? '{}') as Record<string, number>; } catch { return {}; } }, set: (id: string, n: number) => { try { const m = memory.get(); if (!(m[id]! <= n)) localStorage.setItem('bells', JSON.stringify({ ...m, [id]: n })); } catch { /* not kept, then */ } } };

let p: Puzzle | Daily, mine: Wall, notes: Note[], touch: Touch, open = false, said: Kid[] = [], rang = 0, ringing = false, from: number | null = null, turns: Turn[] = [], shown = -1, look: number | null = null;
const the = (i: number) => `the ${p.rooms[i]!.toLowerCase()}`;
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const names = (set: number) => list(members(set).map(the));
const isDaily = (q: Puzzle): q is Daily => 'day' in q, left = () => (isDaily(p) ? p.turns - turns.length : Infinity), count = (t: Turn) => turns.filter((x) => x === t).length;
/** Nobody has played here yet, so somebody may want to learn first. */
const isNew = () => { const k = read(); return !k.now && !Object.keys(k.days).length && !Object.keys(memory.get()).length; };
const drawn = () => mine.from.some((f) => f);

function start(q: Puzzle): void {
  p = q; mine = blank(q.wall.n); notes = q.nights.map((x) => ({ kind: 'night', rang: x })); touch = { pull: 0, hold: 0 }; open = false; rang = 0; ringing = false; from = null; turns = []; shown = -1; look = null;
  // What was kept counts only if it is about this wall: the first Friday's was changed after that day had begun in some places.
  const kept = isDaily(q) ? read().now : undefined; if (kept && isDaily(q) && kept.day === q.day && kept.notes.every((x) => (x.kind === 'night' || x.kind === 'touch') && explains(q.wall, x))) { notes = kept.notes; mine = kept.mine; turns = kept.turns; open = kept.over; if (open) mine = structuredClone(q.wall); }
  said = []; draw(); scrollTo(0, 0);
}
const save = () => { if (isDaily(p)) write(p.day, { notes, mine, turns, over: open }); };
/** Tap: pull it, then hold it, then leave it. */
function cycle(i: number): void {
  if (open) return;
  const b = bit(i); rang = 0; shown = -1;
  if (has(touch.pull, i)) touch = { pull: touch.pull & ~b, hold: touch.hold | b }; else if (has(touch.hold, i)) touch = { ...touch, hold: touch.hold & ~b }; else touch = { ...touch, pull: touch.pull | b };
  draw();
}
function tie(a: number, b: number): void {
  if (open || a === b) return;
  mine.from[b]! ^= bit(a);
  if (size(mine.from[b]!) < 2) mine.heavy &= ~bit(b);
  said = []; save(); draw();
}
function strike(set: number): void { rang = set; ringing = true; chime(members(set)); draw(); setTimeout(() => { ringing = false; }, 1100); }
const tell = (t: Touch) => `Pull ${names(t.pull)}${t.hold ? ` while holding ${names(t.hold)} still` : ''}`;
const label = (k: number): string => { const n = notes[k]!, same = notes.slice(0, k + 1).filter((x) => x.kind === n.kind && (x.kind !== 'touch' || n.kind !== 'touch' || !x.drawing === !n.drawing)).length; return n.kind === 'night' ? DAYS[same - 1]! : `${n.drawing ? 'Drawing' : 'Try'} ${same}`; };
const alsoRang = (now: number, pulled: number) => { const o = now & ~pulled; return o ? `${names(o)} rang too` : 'nothing else rang'; };
/** Put a line of the book back on the wall. Looking again costs nothing. */
function show(k: number, first = ''): void {
  if (open) return; const n = notes[k]!, own = n.kind === 'touch' ? ring(mine, n.touch) : 0;
  shown = k; touch = n.kind === 'touch' ? { ...n.touch } : { pull: 0, hold: 0 };
  said = [h('b', {}, `${first}${label(k)}. `), n.kind === 'touch' ? `${tell(n.touch)}: ${alsoRang(n.rang, n.touch.pull)}.${drawn() && own !== n.rang ? ` On your strings, ${size(own & ~n.touch.pull) ? names(own & ~n.touch.pull) : 'nothing else'} would.` : ''}` : `${up(names(n.rang))} rang. Nobody wrote down which one was pulled.`];
  strike(n.rang);
  // On a phone the book is below the wall, so go up and look.
  const wall = app.querySelector('.wall')!, r = wall.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) wall.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function doIt(): void {
  if (!touch.pull || left() <= 1 && already(notes, touch) < 0) return;
  const old = already(notes, touch); if (old >= 0) { show(old, 'You have done this. '); return; }
  const now = ring(p.wall, touch); notes.push({ kind: 'touch', touch, rang: now }); turns.push('pull'); shown = notes.length - 1;
  said = [`${up(alsoRang(now, touch.pull))}.`]; save(); strike(now);
}
function end(): void { open = true; shown = -1; look = null; touch = { pull: 0, hold: 0 }; mine = structuredClone(p.wall); save(); strike(bit(p.wall.n) - 1); (app.querySelector('.house .main') as HTMLElement).focus({ preventScroll: true }); }
function tryOpen(): void {
  // The book already says no: that is worth pointing at, and not worth a turn.
  const no = notes.findIndex((n) => !explains(mine, n)); if (no >= 0) { show(no, 'The book already rules that out. '); return; }
  const d = differ(p.wall, mine);
  if (!d) { turns.push('open'); if (!isDaily(p)) memory.set(p.id, count('pull')); end(); return; }
  turns.push('wrong'); if (left() <= 0) { end(); return; }
  const real = ring(p.wall, d), yours = ring(mine, d), missing = real & ~yours, extra = yours & ~real;
  notes.push({ kind: 'touch', touch: d, rang: real, drawing: true }); shown = notes.length - 1; touch = d;
  said = [h('b', {}, 'Not yet. '), `${tell(d)}: `, [missing && `${names(missing)} ${size(missing) > 1 ? 'ring' : 'rings'}, and not on yours`, extra && `${names(extra)} ${size(extra) > 1 ? 'stay' : 'stays'} silent, and not on yours`].filter(Boolean).join('; '), '. It is in the book now.'];
  save(); strike(real);
}

// ───────────── the wall
const at = (i: number): [number, number] => { const [x, y] = PLACE[p.wall.n]![i]!; return [x * ACROSS() / 640, y]; };
const plate = (i: number) => Math.max(92, p.rooms[i]!.length * 11 + 24);
const says = (i: number): string => { const n = size(mine.from[i]!); return n < 2 ? '' : isHeavy(mine, i) ? (n > 2 ? 'needs all' : 'needs both') : (n > 2 ? 'any will do' : 'either will do'); };
/** The room a bell takes up, with its plate and its label: how far it goes to each side, up and down from the middle of the brass. */
const room = (i: number) => ({ side: Math.max(plate(i), says(i).length * 7.6 + 18) / 2, up: 78, down: says(i) ? 98 : 67 });
type Bent = [number, number, number, number, number, number];
const bent = (a: number, b: number, by: number): Bent => { const [x0, y0] = at(a), [x1, y1] = at(b), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); return [x0, y0 + 30, (x0 + x1) / 2 - dy / l * by, (y0 + y1) / 2 + 30 + dx / l * by, x1, y1 + 30]; };
type Spot = [number, number];
/** The part of a string that shows, as points. */
const trace = (a: number, b: number, by: number, rooms: Box[]): Spot[] => { const [x0, y0, cx, cy, x1, y1] = bent(a, b, by), out: Spot[] = []; for (let t = 0; t <= 1; t += 0.02) { const u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1; if (away(x, y, rooms[a]!) > 6 && away(x, y, rooms[b]!) > 6) out.push([x, y]); } return out; };
interface Box { left: number; right: number; top: number; foot: number }
const box = (i: number): Box => { const [x, y] = at(i), m = room(i); return { left: x - m.side, right: x + m.side, top: y + 30 - m.up, foot: y + 30 + m.down }; };
const away = (x: number, y: number, b: Box): number => Math.max(b.left - x, x - b.right, b.top - y, y - b.foot);
/** How far each string bends: as little as will keep it clear of every other bell, and from running along another string. Crossing one is fine. */
let known: { key: string; by: number[] } = { key: '', by: [] };
function bends(ties: [number, number][]): number[] {
  // Only a new string or a changed label can move them.
  const key = JSON.stringify([p.rooms, ties, mine.heavy, ACROSS()]); if (known.key !== key) known = { key, by: settle(ties) }; return known.by;
}
function settle(ties: [number, number][]): number[] {
  const all = [0, 25, -25, 50, -50, 75, -75, 100, -100, 125, -125, 150, -150, 180, -180, 210, -210], laid: Spot[][] = [], out = new Array<number>(ties.length).fill(0), rooms = p.rooms.map((_, i) => box(i));
  const ways = ties.map(([a, b]) => (has(mine.from[a]!, b) ? [34, 60, 90, 120, 150] : all).map((v) => { const line = trace(a, b, v, rooms); let gap = Infinity; for (const [x, y] of line) for (let i = 0; i < rooms.length; i++) if (i !== a && i !== b) gap = Math.min(gap, away(x, y, rooms[i]!)); if (line.some(([x, y]) => x < 8 || x > ACROSS() - 8 || y < 4 || y > DOWN - 4)) gap = Math.min(gap, 0); return { v, line, gap }; }));
  // Those with the least choice go first.
  const least = (k: number) => Math.min(...ways[k]!.filter((w) => w.gap > 12).map((w) => Math.abs(w.v)), 999);
  for (const k of ties.map((_, i) => i).sort((x, y) => least(y) - least(x) || x - y)) {
    let best = ways[k]![0]!, low = Infinity;
    for (const w of ways[k]!) { let close = 0; for (const o of laid) { let n = 0; for (const [x, y] of w.line) if (o.some(([q, r]) => Math.abs(x - q) < 13 && Math.abs(y - r) < 13 && Math.hypot(x - q, y - r) < 13)) n++; close += Math.max(0, n / Math.max(1, w.line.length) - 0.06); } const cost = Math.abs(w.v) + close * 900 + (w.gap > 12 ? 0 : 2000 - w.gap * 10); if (cost < low) { low = cost; best = w; } }
    out[k] = best.v; laid.push(best.line);
  }
  return out;
}
/** Where a string leaves the room a bell takes up. */
const edge = (i: number, dx: number, dy: number, pad: number): number => { const l = Math.hypot(dx, dy), m = room(i); return Math.min((m.side + pad) / Math.max(1e-6, Math.abs(dx) / l), ((dy < 0 ? m.up : m.down) + pad) / Math.max(1e-6, Math.abs(dy) / l)); };
function curve(a: number, b: number, by: number): { d: string; tip: string; start: [number, number] } {
  const [x0, y0, cx, cy, x1, y1] = bent(a, b, by), cut = (x: number, y: number, far: number): [number, number] => { const l = Math.hypot(cx - x, cy - y); return [x + (cx - x) / l * far, y + (cy - y) / l * far]; };
  // Between neighbours there may be little left to draw: then both ends come closer to their bells.
  const half = Math.hypot(cx - x0, cy - y0), other = Math.hypot(cx - x1, cy - y1), from = Math.min(edge(a, cx - x0, cy - y0, 9), half - 6), to = Math.min(edge(b, cx - x1, cy - y1, 20), other - 6);
  const start = cut(x0, y0, from), [ex, ey] = cut(x1, y1, to), g = Math.atan2(y1 - cy, x1 - cx), q = (r: number, w: number) => `${ex + Math.cos(g) * r - Math.sin(g) * w},${ey + Math.sin(g) * r + Math.cos(g) * w}`;
  return { d: `M${start[0]},${start[1]}Q${cx},${cy} ${ex},${ey}`, tip: `${q(17, 0)} ${q(-4, 10)} ${q(-4, -10)}`, start };
}
function bell(i: number): SVGElement {
  const [x, y] = at(i), pull = has(touch.pull, i), hold = has(touch.hold, i), on = has(rang, i), wide = plate(i), doing = pull ? 'pull' : hold ? 'hold still' : '';
  return s('g', { class: `bell${on ? ' rang' : ''}${on && ringing ? ' ringing' : ''}`, 'data-i': i, transform: `translate(${x} ${y})`, tabindex: open ? undefined : 0, role: 'button', 'aria-label': `${p.rooms[i]}${pull ? ', you pull it' : hold ? ', you hold it still' : ''}${on ? ', rang' : ''}${from === i ? ', a string starts here' : ''}` },
    s('circle', { class: 'halo', cx: 0, cy: 28, r: 66 }), s('path', { class: 'spring', d: 'M-30,-32c14,-16 42,-14 42,3c0,13 -22,13 -20,1c2,-10 16,-6 14,4' }),
    s('g', { class: 'swing' }, s('path', { class: 'brass', d: 'M6,-20c-19,0 -26,18 -27,34c-1,14 -6,20 -12,27h78c-6,-7 -11,-13 -12,-27c-1,-16 -8,-34 -27,-34z' }), s('circle', { class: 'clapper', cx: 6, cy: 49, r: 7 }), hold && s('path', { class: 'cloth', d: 'M-31,8q36,14 74,0l5,17q-42,16 -84,0z' })),
    pull && s('path', { class: 'rope', d: 'M-30,-32q-28,4 -28,30v34' }), pull && s('path', { class: 'tassel', d: 'M-63,30h10l5,24h-20z' }),
    s('rect', { class: 'plate', x: -wide / 2, y: 64, width: wide, height: 31, rx: 3 }), s('text', { class: 'name', y: 86 }, p.rooms[i]!), doing && s('text', { class: 'doing', x: 0, y: -48 }, doing));
}
function knot(i: number): SVGElement | null {
  const n = size(mine.from[i]!); if (n < 2) return null;
  const all = isHeavy(mine, i), [x, y] = at(i), word = says(i), w = word.length * 7.6 + 18, turn = () => { if (open) return; mine.heavy ^= bit(i); said = []; save(); draw(); };
  return s('g', { class: `knot${all ? ' all' : ''}`, 'data-k': i, transform: `translate(${x} ${y + 101})`, tabindex: open ? undefined : 0, role: 'button', 'aria-label': `${p.rooms[i]}: ${word}. Change it`, onclick: turn, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); } } }, s('rect', { x: -w / 2, width: w, height: 25, rx: 12.5 }), s('text', { y: 17.5 }, word));
}
function wallView(): SVGElement {
  const strings: SVGElement[] = [], add = (a: number, b: number, by: number) => { const c = curve(a, b, by); strings.push(s('g', { class: 'tie', 'data-a': a, 'data-b': b, onclick: () => tie(a, b) }, s('path', { class: 'hit', d: c.d }), s('path', { class: 'string', d: c.d, pathLength: open ? 1 : undefined }), s('circle', { class: 'tail', cx: c.start[0], cy: c.start[1], r: 5 }), s('polygon', { class: 'tip', points: c.tip }))); };
  const ties = mine.from.flatMap((f, b) => members(f).map((a): [number, number] => [a, b])), by = bends(ties); ties.forEach(([a, b], k) => add(a, b, by[k]!));
  const guide = s('path', { class: 'string pending' }), v = s('svg', { class: 'wall', viewBox: `0 0 ${ACROSS()} ${DOWN}`, role: 'group', 'aria-label': 'The wall of bells' },
    ...strings, ...p.rooms.map((_, i) => bell(i)), ...p.rooms.map((_, i) => knot(i)), guide);
  const where = (e: PointerEvent) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform((v as SVGSVGElement).getScreenCTM()!.inverse()); return [q.x, q.y] as const; };
  const over = (e: PointerEvent) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.bell') as SVGElement | null; return b ? +b.dataset.i! : null; };
  let down: { i: number; x: number; y: number; moved: boolean } | null = null;
  v.addEventListener('pointerdown', (e) => { const b = (e.target as Element).closest('.bell') as SVGElement | null; if (!b || open) return; const [x, y] = where(e); down = { i: +b.dataset.i!, x, y, moved: false }; v.setPointerCapture(e.pointerId); });
  v.addEventListener('pointermove', (e) => { if (!down) return; const [x, y] = where(e); if (Math.hypot(x - down.x, y - down.y) > 14) down.moved = true; if (!down.moved) return; const [ax, ay] = at(down.i); guide.setAttribute('d', `M${ax},${ay + 30}L${x},${y}`); const o = over(e); v.querySelectorAll('.bell').forEach((b) => b.classList.toggle('aim', +(b as SVGElement).dataset.i! === o && o !== down!.i)); });
  v.addEventListener('pointerup', (e) => { const d = down; down = null; if (!d) return; const o = over(e); if (!d.moved) cycle(d.i); else if (o !== null && o !== d.i) tie(d.i, o); else { guide.removeAttribute('d'); } });
  v.addEventListener('pointercancel', () => { down = null; guide.removeAttribute('d'); });
  v.addEventListener('keydown', (e) => { const b = (e.target as Element).closest('.bell') as SVGElement | null; if (!b || open) return; const i = +b.dataset.i!; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (from !== null) { const a = from; from = null; if (a === i) draw(); else tie(a, i); } else cycle(i); } else if (e.key.toLowerCase() === 's') { from = i; said = [`A string starts at ${the(i)}. Go to another bell and press Enter.`]; draw(); } else if (e.key === 'Escape') { from = null; said = []; draw(); } });
  // Point at a bell, or tap it, and only the strings that touch it stay dark.
  const fade = (i: number | null) => { look = i; const mineToo = (t: Element) => (t as SVGElement).dataset.a === String(i) || (t as SVGElement).dataset.b === String(i), ties = [...v.querySelectorAll('.tie')], any = i !== null && ties.some(mineToo); for (const t of ties) t.classList.toggle('far', any && !mineToo(t)); };
  const which = (e: Event) => { const b = (e.target as Element).closest('.bell, .knot') as SVGElement | null; return b ? +(b.dataset.i ?? b.dataset.k)! : null; };
  v.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && !down) fade(which(e)); });
  v.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !down) fade(null); });
  v.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') fade(which(e)); });
  v.addEventListener('focusin', (e) => { if ((e.target as Element).matches(':focus-visible')) fade(which(e)); });
  if (look !== null) fade(look);
  return v;
}

// ───────────── the book
const mark = (what: 'rang' | 'silent' | 'pull' | 'hold') => s('svg', { width: 26, height: 26, viewBox: '0 0 26 26', 'aria-hidden': 'true' }, what === 'silent' ? s('circle', { cx: 13, cy: 13, r: 2.5, fill: 'var(--soft)' }) : what === 'hold' ? s('path', { d: 'M4,13h18', stroke: 'var(--ink)', 'stroke-width': 5, 'stroke-linecap': 'round' }) : s('circle', { cx: 13, cy: 13, r: 8, fill: 'var(--brass)', stroke: 'var(--ink)', 'stroke-width': 1.5 }), what === 'pull' && s('path', { d: 'M13,1v24', stroke: 'var(--cord)', 'stroke-width': 4, 'stroke-linecap': 'round' }));
const WORDS = { rang: 'rang', silent: 'silent', pull: 'pulled', hold: 'held' };
function word(): HTMLElement {
  const bad = notes.filter((n) => !explains(mine, n)).length;
  const fit = !drawn() ? 'Drag from one bell to another to draw the string you think is there.' : bad ? `Your strings cannot explain ${bad === 1 ? 'the marked line' : `the ${bad} marked lines`} in the book.` : 'Your strings explain everything in the book. That does not make them right.';
  return h('p', { class: 'word', role: 'status' }, ...said, said.length > 0 && ' ', (!said.length || drawn()) && fit);
}
const wait = (): string => { const n = new Date(), m = Math.ceil((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1).getTime() - n.getTime()) / 60000); return `The next wall comes in ${m >= 60 ? `${Math.floor(m / 60)} h ` : ''}${m % 60} min.`; };
function record(): HTMLElement {
  const t = tally(read().days, today()), top = Math.max(1, ...Object.values(t.by));
  return h('section', { class: 'record' }, h('h2', {}, 'Your walls'), h('p', {}, `${t.won} opened of ${t.played} played. ${t.streak > 1 ? `${t.streak} days in a row${t.best > t.streak ? `, ${t.best} at best` : ''}.` : t.best > 1 ? `${t.best} days in a row at best.` : ''}`),
    t.won > 0 && h('table', { class: 'by', 'aria-label': 'How many turns it took' }, h('tbody', {}, ...Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => n <= 8 || t.by[n]).map((n) => h('tr', { class: isDaily(p) && turns.at(-1) === 'open' && turns.length === n ? 'this' : '' }, h('th', { scope: 'row' }, `${n}`), h('td', {}, h('span', { style: `width:${Math.round(((t.by[n] ?? 0) / top) * 82)}%` }), t.by[n] ? ` ${t.by[n]}` : ''))))), h('p', { class: 'next' }, wait()));
}
function book(): HTMLElement {
  const odd = notes.map((n) => drawn() && !explains(mine, n));
  const rows = notes.map((n, k) => { const last = k === shown && ringing, name = label(k); return h('tr', { class: `${odd[k] ? 'odd' : ''}${last ? ' fresh' : ''}${k === shown ? ' shown' : ''}`, onclick: () => show(k) }, h('th', { scope: 'row' }, open ? name : h('button', { type: 'button', 'data-n': k, title: 'Show it on the wall', 'aria-label': `${name}: show it on the wall${odd[k] ? '. Not explained by your strings' : ''}` }, name)), ...p.rooms.map((_, i) => { const w = n.kind === 'touch' && has(n.touch.pull, i) ? 'pull' : n.kind === 'touch' && has(n.touch.hold, i) ? 'hold' : has(n.rang, i) ? 'rang' : 'silent'; return h('td', { title: `${p.rooms[i]}: ${WORDS[w]}`, 'aria-label': WORDS[w] }, mark(w)); })); });
  const done = memory.get(), kept = read(), day = today(), played = kept.days[day], under = kept.now?.day === day ? kept.now.turns.length : 0, tries = (n: number) => `opened, ${n} ${n === 1 ? 'try' : 'tries'}`;
  const item = (id: string, title: string, note: string) => h('li', {}, h('button', { type: 'button', onclick: () => go(id), 'aria-current': p.id === id ? 'true' : undefined }, title, note && h('span', {}, note)));
  return h('section', { class: 'book', 'aria-label': 'The book' }, open && isDaily(p) && record(), h('h2', {}, 'What rang'),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}), ...p.rooms.map((r) => h('th', { scope: 'col' }, r)))), h('tbody', { class: 'lines' }, ...rows)),
    h('div', { class: 'key' }, mark('rang'), 'rang', mark('silent'), 'silent', mark('pull'), 'you pulled it', mark('hold'), 'you held it still'),
    !open && h('ul', { class: 'how' }, h('li', {}, 'Tap a bell to pull it. Tap again to hold it still.'), h('li', {}, 'Drag from bell to bell to draw a string. Tap a string to take it away.'), h('li', {}, 'Point at a bell, or tap it, to pick out its strings. The dot is where a string starts.'), h('li', {}, 'Tap a line in this book to see it on the wall again.'), isDaily(p) && h('li', {}, 'A new pull costs a turn, and so does a wrong drawing. Repeats are free.'), h('li', { class: 'keys' }, 'With a keyboard: Enter on a bell, or S to start a string.')),
    h('nav', { class: 'walls', 'aria-label': 'Walls' }, h('h2', {}, 'Today'), h('ul', {}, item('today', `Belldle ${day}`, played ? (played.won ? `opened in ${played.turns.length}` : 'stayed shut') : under ? `${under} ${under === 1 ? 'turn' : 'turns'} used` : '')), h('h2', {}, 'Learn the wall'), h('ul', {}, ...PUZZLES.map((q) => item(q.id, q.title, q.id in done ? tries(done[q.id]!) : '')))));
}
/** One bead for each turn. */
function beads(q: Daily): HTMLElement {
  const n = left(), what = { pull: 'a pull', wrong: 'a wrong drawing', open: 'opened' };
  return h('div', { class: 'turns' }, s('svg', { viewBox: `0 0 ${q.turns * 26} 26`, width: q.turns * 26, height: 26, role: 'img', 'aria-label': turns.map((t) => what[t]).join(', ') || 'No turns used' }, s('path', { d: `M0,13H${q.turns * 26}`, class: 'thread' }), ...Array.from({ length: q.turns }, (_, i) => (turns[i] === 'wrong' ? s('path', { class: 'bead wrong', d: `M${i * 26 + 6},6l14,14m0,-14l-14,14` }) : s('circle', { class: `bead ${turns[i] ?? ''}`, cx: i * 26 + 13, cy: 13, r: 8 })))), h('span', {}, open ? '' : n === 1 ? 'Last turn: it can only go on opening the wall.' : `${n} turns left`));
}
async function share(b: HTMLElement): Promise<void> {
  if (!isDaily(p)) return; const text = boast(p.day, turns, p.turns, location.protocol.startsWith('http') ? location.origin + location.pathname : '');
  if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ text }); } catch { /* closed it */ } return; }
  let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { const a = h('textarea', { style: 'position:fixed;opacity:0' }) as HTMLTextAreaElement; a.value = text; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); b.focus(); }
  b.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => { b.textContent = 'Share how it went'; }, 2200);
}
function draw(): void {
  const hold = document.activeElement?.closest('[data-i],[data-k],[data-n]') as SVGElement | null, key = hold ? (hold.dataset.i !== undefined ? `[data-i="${hold.dataset.i}"]` : hold.dataset.n !== undefined ? `[data-n="${hold.dataset.n}"]` : `[data-k="${hold.dataset.k}"]`) : null, top = app.querySelector('.book')?.scrollTop ?? 0;
  const { pull, hold: held } = touch, next = PUZZLES[PUZZLES.findIndex((q) => q.id === p.id) + 1], won = turns.at(-1) === 'open', n = count('pull'), w = count('wrong'), again = already(notes, touch) >= 0, last = left() <= 1 && !again;
  const spent = `You opened it after ${n} ${n === 1 ? 'try' : 'tries'}${w ? ` and ${w} wrong ${w === 1 ? 'drawing' : 'drawings'}` : ''}.`;
  const before = !open ? p.before : isDaily(p) ? (won ? `Open, in ${turns.length} of ${p.turns} turns.` : 'Out of turns, so the wall opened itself. This is how the strings ran.') : `${p.after} ${spent}`;
  const button = (cls: string, text: string, onclick: (e: Event) => void, more: Record<string, unknown> = {}) => h('button', { class: cls, type: 'button', onclick, ...more }, text);
  app.replaceChildren(h('main', { class: `house${open ? ' open' : ''}` }, h('h1', {}, p.title), h('p', { class: 'before', role: open ? 'status' : undefined }, before), isDaily(p) && beads(p), wallView(), !open && word(),
    h('div', { class: 'acts' }, ...(open ? (isDaily(p) ? [button('main', 'Share how it went', (e) => void share(e.currentTarget as HTMLElement))] : [button('main', next ? `Next: ${next.title}` : 'Play today’s wall', () => go(next ? next.id : 'today')), button('plain', 'Close it and try again', () => start(p))])
      : [button('main', !pull ? (left() <= 1 ? 'Draw your strings, then open the wall' : 'Tap a bell to pull it') : last ? 'No turns left for pulling' : again ? 'Ring it again, free' : size(pull) + size(held) < 3 ? tell(touch) : `Pull ${size(pull)}, hold ${size(held)}`, doIt, { disabled: !pull || last }),
        (pull || held) > 0 && button('plain', 'Let go', () => { touch = { pull: 0, hold: 0 }; rang = 0; shown = -1; said = []; draw(); }), drawn() && button('plain', 'Open the wall', tryOpen)]),
      isDaily(p) && !open && isNew() && button('plain', 'New here? Learn with two bells', () => go(PUZZLES[0]!.id)),
      !isDaily(p) && !!next && button('plain', 'Skip to today’s wall', () => go('today')),
      button('plain push', quiet ? 'Turn sound on' : 'Turn sound off', () => { setQuiet(!quiet); draw(); }, { 'aria-pressed': String(quiet) }))), book());
  app.querySelector('.book')!.scrollTop = top; if (key) (app.querySelector(key) as HTMLElement | null)?.focus({ preventScroll: true });
}
const find = (id: string): Puzzle | Daily => PUZZLES.find((x) => x.id === id) ?? daily(today());
function go(id: string): void { try { history.replaceState(null, '', `#${id}`); } catch { /* no address of its own here */ } start(find(id)); }
wide.addEventListener('change', draw);
addEventListener('hashchange', () => start(find(location.hash.slice(1))));
// A page left open overnight: the clock keeps going, and a finished wall makes way for the next.
const tick = () => { if (isDaily(p) && open && p.day !== today()) go('today'); else { const e = app.querySelector('.next'); if (e) e.textContent = wait(); } };
setInterval(tick, 20000); document.addEventListener('visibilitychange', tick);
start(find(location.hash.slice(1)));
