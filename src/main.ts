import '@fontsource/gupter/latin-400.css';
import '@fontsource/gupter/latin-500.css';
import '@fontsource/gupter/latin-700.css';
import '@fontsource-variable/commissioner/wght.css';
import './style.css';
import { chime, quiet, setQuiet } from './sound.ts';
import { already, bit, blank, differ, explains, fromAttic, has, isHeavy, members, ring, size, type Note, type Touch, type Wall } from './wall.ts';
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

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ATTIC = -1;
const PLACE: Record<number, [number, number][]> = { 2: [[150, 270], [490, 270]], 3: [[130, 380], [320, 120], [510, 380]], 4: [[140, 130], [500, 130], [140, 400], [500, 400]], 5: [[320, 90], [540, 230], [450, 440], [190, 440], [100, 230]], 6: [[110, 120], [320, 80], [530, 120], [110, 400], [320, 440], [530, 400]] };
const app = document.getElementById('app')!, today = () => dayOf(new Date());
const memory = { get: (): Record<string, number> => { try { return JSON.parse(localStorage.getItem('bells') ?? '{}') as Record<string, number>; } catch { return {}; } }, set: (id: string, n: number) => { try { const m = memory.get(); if (!(m[id]! <= n)) localStorage.setItem('bells', JSON.stringify({ ...m, [id]: n })); } catch { /* not kept, then */ } } };

let p: Puzzle | Daily, mine: Wall, notes: Note[], touch: Touch, open = false, said: Kid[] = [], rang = 0, ringing = false, from: number | null = null, turns: Turn[] = [], shown = -1;
const the = (i: number) => `the ${p.rooms[i]!.toLowerCase()}`;
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const names = (set: number) => list(members(set).map(the));
const isDaily = (q: Puzzle): q is Daily => 'day' in q, left = () => (isDaily(p) ? p.turns - turns.length : Infinity), count = (t: Turn) => turns.filter((x) => x === t).length;
/** Nobody has played here yet, so somebody may want to learn first. */
const isNew = () => { const k = read(); return !k.now && !Object.keys(k.days).length && !Object.keys(memory.get()).length; };
const drawn = () => mine.from.some((f) => f) || !!mine.attic;

function start(q: Puzzle): void {
  p = q; mine = blank(q.wall.n, q.wall.attic !== null); notes = q.nights.map((x) => ({ kind: 'night', rang: x })); touch = { pull: 0, hold: 0 }; open = false; rang = 0; ringing = false; from = null; turns = []; shown = -1;
  const kept = isDaily(q) ? read().now : undefined; if (kept && isDaily(q) && kept.day === q.day) { notes = kept.notes; mine = kept.mine; turns = kept.turns; open = kept.over; if (open) mine = structuredClone(q.wall); }
  said = []; draw(); scrollTo(0, 0);
}
const save = () => { if (isDaily(p)) write(p.day, { notes, mine, turns, over: open }); };
/** Tap: pull it, then hold it, then leave it. */
function cycle(i: number): void {
  if (open) return;
  if (i === ATTIC) { said = ['The attic bell is out of reach. All you have is what was heard at night.']; draw(); return; }
  const b = bit(i); rang = 0; shown = -1;
  if (has(touch.pull, i)) touch = { pull: touch.pull & ~b, hold: touch.hold | b }; else if (has(touch.hold, i)) touch = { ...touch, hold: touch.hold & ~b }; else touch = { ...touch, pull: touch.pull | b };
  draw();
}
function tie(a: number, b: number): void {
  if (open || a === b || b === ATTIC) return;
  if (a === ATTIC) mine.attic = (mine.attic ?? 0) ^ bit(b); else mine.from[b]! ^= bit(a);
  if (size(mine.from[b]!) < 2) mine.heavy &= ~bit(b);
  said = []; save(); draw();
}
function strike(set: number): void { rang = set; ringing = true; chime(members(set)); draw(); setTimeout(() => { ringing = false; }, 1100); }
const tell = (t: Touch) => `Pull ${names(t.pull)}${t.hold ? ` while holding ${names(t.hold)} still` : ''}`;
const label = (k: number): string => { const n = notes[k]!, same = notes.slice(0, k + 1).filter((x) => x.kind === n.kind && (x.kind !== 'touch' || n.kind !== 'touch' || !x.drawing === !n.drawing)).length; return n.kind === 'night' ? DAYS[same - 1]! : n.kind === 'attic' ? 'Attic' : `${n.drawing ? 'Drawing' : 'Try'} ${same}`; };
const alsoRang = (now: number, pulled: number) => { const o = now & ~pulled; return o ? `${names(o)} rang too` : 'nothing else rang'; };
/** Put a line of the book back on the wall. Looking again costs nothing. */
function show(k: number, first = ''): void {
  if (open) return; const n = notes[k]!, own = n.kind === 'touch' ? ring(mine, n.touch) : 0;
  shown = k; touch = n.kind === 'touch' ? { ...n.touch } : { pull: 0, hold: 0 };
  said = [h('b', {}, `${first}${label(k)}. `), n.kind === 'touch' ? `${tell(n.touch)}: ${alsoRang(n.rang, n.touch.pull)}.${drawn() && own !== n.rang ? ` On your strings, ${size(own & ~n.touch.pull) ? names(own & ~n.touch.pull) : 'nothing else'} would.` : ''}` : n.kind === 'attic' ? `When it is pulled, ${names(n.rang)} ${size(n.rang) > 1 ? 'ring' : 'rings'}.` : `${up(names(n.rang))} rang. Nobody wrote down which one was pulled.`];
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
function end(): void { open = true; shown = -1; touch = { pull: 0, hold: 0 }; mine = structuredClone(p.wall); save(); strike(bit(p.wall.n) - 1); (app.querySelector('.house .main') as HTMLElement).focus({ preventScroll: true }); }
function tryOpen(): void {
  // The book already says no: that is worth pointing at, and not worth a turn.
  const no = notes.findIndex((n) => !explains(mine, n)); if (no >= 0) { show(no, 'The book already rules that out. '); return; }
  const d = differ(p.wall, mine);
  if (!d) { turns.push('open'); if (!isDaily(p)) memory.set(p.id, count('pull')); end(); return; }
  turns.push('wrong'); if (left() <= 0) { end(); return; }
  if ('attic' in d) { notes.push({ kind: 'attic', rang: d.attic }); shown = notes.length - 1; touch = { pull: 0, hold: 0 }; said = [h('b', {}, 'Not yet. '), `Your strings fit everything you can touch, but not the attic. When it is pulled, ${names(d.attic)} ${size(d.attic) > 1 ? 'ring' : 'rings'}${fromAttic(mine) ? `. On yours, ${names(fromAttic(mine))}.` : '.'}`]; save(); strike(d.attic); return; }
  const real = ring(p.wall, d.touch), yours = ring(mine, d.touch), missing = real & ~yours, extra = yours & ~real;
  notes.push({ kind: 'touch', touch: d.touch, rang: real, drawing: true }); shown = notes.length - 1; touch = d.touch;
  said = [h('b', {}, 'Not yet. '), `${tell(d.touch)}: `, [missing && `${names(missing)} ${size(missing) > 1 ? 'ring' : 'rings'}, and not on yours`, extra && `${names(extra)} ${size(extra) > 1 ? 'stay' : 'stays'} silent, and not on yours`].filter(Boolean).join('; '), '. It is in the book now.'];
  save(); strike(real);
}

// ───────────── the wall
const at = (i: number): [number, number] => (i === ATTIC ? [320, 38] : p.wall.attic !== null ? [PLACE[p.wall.n]![i]![0], PLACE[p.wall.n]![i]![1] * 0.86 + 92] : PLACE[p.wall.n]![i]!);
/** How far a string bends, so that it never seems to touch a bell it does not reach. */
function bend(a: number, b: number): number {
  const [x0, y0] = at(a), [x1, y1] = at(b), len = Math.hypot(x1 - x0, y1 - y0); let best = 34, room = -1;
  for (const v of [34, -34, 70, -70, 110, -110, 160, -160, 210, -210]) {
    let near = Infinity;
    for (let t = 0.12; t < 0.9; t += 0.04) { const u = 1 - t, cx = (x0 + x1) / 2 - (y1 - y0) / len * v, cy = (y0 + y1) / 2 + (x1 - x0) / len * v, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1; for (let i = 0; i < p.wall.n; i++) if (i !== a && i !== b) { const [q, r] = at(i); near = Math.min(near, Math.hypot(x - q, (y - r) * 0.8)); } if (y < -20 || y > 550 || x < 10 || x > 630) near = Math.min(near, 0); }
    // The other way round must not lie on top of this one.
    if (a !== ATTIC && b !== ATTIC && has(mine.from[a]!, b) && v < 0) near = Math.min(near, 1);
    if (near > 78) return v; if (near > room) { room = near; best = v; }
  }
  return best;
}
const plate = (i: number) => Math.max(92, p.rooms[i]!.length * 11 + 24);
/** How far from the middle of a bell an arrow must stop so that its head shows, past the spring, the plate and the knot. */
const clear = (i: number, dx: number, dy: number): number => { const l = Math.hypot(dx, dy); return Math.min((plate(i) / 2 + 20) / Math.max(1e-6, Math.abs(dx) / l), (dy < 0 ? 88 : size(mine.from[i]!) > 1 ? 114 : 84) / Math.max(1e-6, Math.abs(dy) / l)); };
function curve(a: number, b: number): { d: string; tip: string } {
  const [x0, y0] = at(a), [x1, y1] = at(b), y = 30, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), by = bend(a, b), nx = -dy / len * by, ny = dx / len * by, cx = (x0 + x1) / 2 + nx, cy = (y0 + y1) / 2 + ny + y;
  const cut = (px: number, py: number, r: number): [number, number] => { const ux = cx - px, uy = cy - py, l = Math.hypot(ux, uy); return [px + ux / l * r, py + uy / l * r]; };
  const [sx, sy] = cut(x0, y0 + (a === ATTIC ? 40 : y), a === ATTIC ? 6 : 62), [ex, ey] = cut(x1, y1 + y, clear(b, cx - x1, cy - y1 - y)), g = Math.atan2(ey - cy, ex - cx), q = (r: number, w: number) => `${ex + Math.cos(g) * r - Math.sin(g) * w},${ey + Math.sin(g) * r + Math.cos(g) * w}`;
  return { d: `M${sx},${sy}Q${cx},${cy} ${ex},${ey}`, tip: `${q(15, 0)} ${q(-3, 9)} ${q(-3, -9)}` };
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
  const all = isHeavy(mine, i), [x, y] = at(i), word = all ? (n > 2 ? 'needs all' : 'needs both') : (n > 2 ? 'any will do' : 'either will do'), w = word.length * 7.6 + 18, turn = () => { if (open) return; mine.heavy ^= bit(i); said = []; save(); draw(); };
  return s('g', { class: `knot${all ? ' all' : ''}`, 'data-k': i, transform: `translate(${x} ${y + 101})`, tabindex: open ? undefined : 0, role: 'button', 'aria-label': `${p.rooms[i]}: ${word}. Change it`, onclick: turn, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); } } }, s('rect', { x: -w / 2, width: w, height: 25, rx: 12.5 }), s('text', { y: 17.5 }, word));
}
function wallView(): SVGElement {
  const strings: SVGElement[] = [], add = (a: number, b: number) => { const c = curve(a, b); strings.push(s('path', { class: 'hit', d: c.d, onclick: () => tie(a, b) }), s('path', { class: 'string', d: c.d, pathLength: open ? 1 : undefined }), s('polygon', { class: 'tip', points: c.tip })); };
  mine.from.forEach((f, b) => members(f).forEach((a) => add(a, b))); if (mine.attic) members(mine.attic).forEach((b) => add(ATTIC, b));
  const guide = s('path', { class: 'string pending' }), v = s('svg', { class: 'wall', viewBox: p.wall.attic !== null ? '0 -34 640 634' : '0 0 640 600', role: 'group', 'aria-label': 'The wall of bells' },
    p.wall.attic !== null && s('g', { class: 'bell attic', 'data-i': ATTIC, tabindex: open ? undefined : 0, role: 'button', 'aria-label': `The attic, out of reach${from === ATTIC ? ', a string starts here' : ''}` }, s('path', { class: 'eaves', d: 'M130,74L320,-24L510,74z' }), s('path', { class: 'unseen', d: 'M320,16c-11,0 -15,10 -16,19c0,8 -3,12 -7,16h46c-4,-4 -7,-8 -7,-16c-1,-9 -5,-19 -16,-19z' }), s('text', { class: 'name', x: 320, y: 70, style: 'font-size:17px;fill:currentColor' }, 'Attic')),
    ...strings, ...p.rooms.map((_, i) => bell(i)), ...p.rooms.map((_, i) => knot(i)), guide);
  const where = (e: PointerEvent) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform((v as SVGSVGElement).getScreenCTM()!.inverse()); return [q.x, q.y] as const; };
  const over = (e: PointerEvent) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.bell') as SVGElement | null; return b ? +b.dataset.i! : null; };
  let down: { i: number; x: number; y: number; moved: boolean } | null = null;
  v.addEventListener('pointerdown', (e) => { const b = (e.target as Element).closest('.bell') as SVGElement | null; if (!b || open) return; const [x, y] = where(e); down = { i: +b.dataset.i!, x, y, moved: false }; v.setPointerCapture(e.pointerId); });
  v.addEventListener('pointermove', (e) => { if (!down) return; const [x, y] = where(e); if (Math.hypot(x - down.x, y - down.y) > 14) down.moved = true; if (!down.moved) return; const [ax, ay] = at(down.i); guide.setAttribute('d', `M${ax},${ay + (down.i === ATTIC ? 0 : 30)}L${x},${y}`); const o = over(e); v.querySelectorAll('.bell').forEach((b) => b.classList.toggle('aim', +(b as SVGElement).dataset.i! === o && o !== down!.i && o !== ATTIC)); });
  v.addEventListener('pointerup', (e) => { const d = down; down = null; if (!d) return; const o = over(e); if (!d.moved) cycle(d.i); else if (o !== null && o !== d.i) tie(d.i, o); else { guide.removeAttribute('d'); } });
  v.addEventListener('pointercancel', () => { down = null; guide.removeAttribute('d'); });
  v.addEventListener('keydown', (e) => { const b = (e.target as Element).closest('.bell') as SVGElement | null; if (!b || open) return; const i = +b.dataset.i!; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (from !== null) { const a = from; from = null; if (a === i) draw(); else tie(a, i); } else cycle(i); } else if (e.key.toLowerCase() === 's') { from = i; said = [`A string starts at ${i === ATTIC ? 'the attic' : the(i)}. Go to another bell and press Enter.`]; draw(); } else if (e.key === 'Escape') { from = null; said = []; draw(); } });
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
    !open && h('ul', { class: 'how' }, h('li', {}, 'Tap a bell to pull it. Tap again to hold it still.'), h('li', {}, 'Drag from bell to bell to draw a string. Tap a string to take it away.'), h('li', {}, 'Tap a line in this book to see it on the wall again.'), isDaily(p) && h('li', {}, 'A new pull costs a turn, and so does a wrong drawing. Repeats are free.'), h('li', { class: 'keys' }, 'With a keyboard: Enter on a bell, or S to start a string.')),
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
addEventListener('hashchange', () => start(find(location.hash.slice(1))));
// A page left open overnight: the clock keeps going, and a finished wall makes way for the next.
const tick = () => { if (isDaily(p) && open && p.day !== today()) go('today'); else { const e = app.querySelector('.next'); if (e) e.textContent = wait(); } };
setInterval(tick, 20000); document.addEventListener('visibilitychange', tick);
start(find(location.hash.slice(1)));
