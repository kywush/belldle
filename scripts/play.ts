// Plays the walls the way a person would, with a mouse or a finger, and keeps pictures. Needs docs/index.html.
// node scripts/play.ts [desktop|phone]
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { bit, differ, isHeavy, members, ring } from '../src/wall.ts';
import { daily, PUZZLES, type Puzzle } from '../src/walls.ts';
const phone = process.argv[2] === 'phone', exe = process.env.CHROME ?? `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`, out = `shots/${phone ? 'phone' : 'desktop'}`; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: exe }), p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(4000); let bad = 0; const check = (w: string, ok: unknown) => { if (!ok) bad++; if (!ok || process.argv[3]) console.log(ok ? 'ok  ' : 'BAD ', w); };
p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.message); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log(m.text()); } });
const url = `file://${resolve('docs/index.html')}`, spot = async (i: number) => { const r = (await p.locator(`.bell[data-i="${i}"] ${i < 0 ? '.unseen' : '.brass'}`).boundingBox())!; return [r.x + r.width / 2, r.y + r.height / 2] as const; };
const tap = async (i: number) => { const [x, y] = await spot(i); await p.mouse.click(x, y); };
const string = async (a: number, z: number) => { const f = await spot(a), t = await spot(z); await p.mouse.move(...f); await p.mouse.down(); await p.mouse.move((f[0] + t[0]) / 2, (f[1] + t[1]) / 2, { steps: 3 }); await p.mouse.move(...t, { steps: 3 }); await p.mouse.up(); };
const solve = async (q: Puzzle, skip = false) => { for (const [z, f] of q.wall.from.entries()) for (const a of members(f)) if (!(skip && a === 0 && z === 1)) await string(a, z); for (const z of members(q.wall.attic ?? 0)) await string(-1, z); for (let i = 0; i < q.wall.n; i++) if (isHeavy(q.wall, i)) await p.locator(`.knot[data-k="${i}"]`).click(); };
const lines = () => p.locator('.lines tr').count(), left = async () => (await p.locator('.turns').innerText()).trim(), said = () => p.locator('.word').innerText();
const on = async (day: number, hour = 12) => { await p.clock.setFixedTime(new Date(2026, 11, 29 + day, hour)); await p.goto('about:blank'); await p.goto(`${url}#today`); await p.waitForTimeout(100); };
try {
  for (const q of PUZZLES) {
    await p.goto('about:blank'); await p.goto(`${url}#${q.id}`); await p.waitForTimeout(120); if (['two', 'heavy', 'attic', 'house'].includes(q.id)) await p.screenshot({ path: `${out}/${q.id}-1.png` });
    await tap(0); await tap(1); await tap(1); check(`${q.id}: pull one, hold one`, /while holding/.test(await p.locator('.main').innerText()) || q.wall.n > 9);
    await p.click('.main'); check(`${q.id}: the try is written down`, (await lines()) === q.nights.length + 1); await p.click('text=Let go');
    await string(0, 1); const right = q.wall.from[1] === bit(0) && q.wall.n === 2; if (!right) { await p.click('text="Open the wall"'); check(`${q.id}: a wrong drawing is refused, with a reason`, /Not yet|already rules/.test(await said())); if (['backup', 'attic'].includes(q.id)) await p.screenshot({ path: `${out}/${q.id}-wrong.png` }); }
    if (!(q.wall.from[1]! & bit(0))) await string(0, 1);
    await solve(q, true);
    check(`${q.id}: the right drawing explains everything`, (await p.locator('tr.odd').count()) === 0); if (['house', 'loop', 'attic'].includes(q.id)) await p.screenshot({ path: `${out}/${q.id}-2.png` });
    await p.click('text="Open the wall"'); await p.waitForTimeout(q.id === 'house' || q.id === 'backup' ? 2300 : 150); check(`${q.id}: it opens`, (await p.locator('.house.open').count()) === 1); check(`${q.id}: no stray words`, !/undefined|null|NaN|false/.test(await p.locator('body').innerText())); if (['house', 'backup'].includes(q.id)) await p.screenshot({ path: `${out}/${q.id}-open.png`, fullPage: phone });
  }
  // ─── one a day, a whole week of them
  await p.evaluate(() => localStorage.clear());
  for (let day = 1; day <= 7; day++) {
    const q = daily(day); await on(day); check(`day ${day}: ${q.before}`, (await p.locator('h1').innerText()) === `Belldle ${day}` && (await left()) === `${q.turns} turns left`); await p.screenshot({ path: `${out}/day${day}-1.png` });
    check(`day ${day}: no stray words`, !/undefined|null|NaN|false/.test(await p.locator('body').innerText()));
    await tap(0); await p.click('.main'); check(`day ${day}: a pull costs a turn`, (await left()) === `${q.turns - 1} turns left` && (await lines()) === q.nights.length + 1);
    check(`day ${day}: the same pull again is free`, /free/.test(await p.locator('.main').innerText())); await p.click('.main'); check(`day ${day}: and is not written twice`, (await left()) === `${q.turns - 1} turns left` && (await lines()) === q.nights.length + 1 && /You have done this/.test(await said()));
    await p.click('text=Let go'); await tap(0); await p.click('.main'); check(`day ${day}: nor after letting go`, (await left()) === `${q.turns - 1} turns left` && (await lines()) === q.nights.length + 1); await p.click('text=Let go');
    await p.locator('.lines tr').first().click(); const lit = await p.locator('.bell.rang').count(); check(`day ${day}: a night comes back on the wall`, lit === members(q.nights[0]!).length && (await p.locator('.lines tr.shown').count()) === 1);
    await p.locator('.lines tr').last().click(); check(`day ${day}: a try comes back on the wall`, (await p.locator('.bell .rope').count()) === 1 && (await p.locator('.bell.rang').count()) === members(ring(q.wall, { pull: 1, hold: 0 })).length); await p.waitForTimeout(phone ? 700 : 0); check(`day ${day}: and the wall is in sight`, await p.locator('.wall').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > -2 && r.bottom <= innerHeight + 2; })); if (day === 1) await p.screenshot({ path: `${out}/day1-shown.png` });
    await p.reload(); await p.waitForTimeout(100); await p.evaluate(() => scrollTo(0, 0)); check(`day ${day}: a reload changes nothing`, (await left()) === `${q.turns - 1} turns left` && (await lines()) === q.nights.length + 1);
    if (day === 4) { // use them all up
      for (let hold = 1; /^\d/.test(await left()) && hold < 40; hold++) { for (let i = 0; i < 4; i++) if (hold % 5 === i || (hold >> 2) % 4 === i) await tap(i); if (await p.locator('.main').isEnabled()) await p.click('.main'); if (await p.locator('text=Let go').count()) await p.click('text=Let go'); }
      check('day 4: the last turn is for opening', /Last turn/.test(await left())); await tap(1); await tap(2); await tap(3); const m = p.locator('.main'); check('day 4: no more pulling', (await m.isDisabled()) || /free/.test(await m.innerText())); await p.click('text=Let go'); await p.screenshot({ path: `${out}/day4-last.png` });
      // a drawing the book already rules out costs nothing
      await string(0, 1); if (await p.locator('.lines tr.odd').count()) { await p.click('text="Open the wall"'); check('day 4: a drawing the book rules out is free', /already rules/.test(await said()) && !(await p.locator('.house.open').count())); }
      if (!members(q.wall.from[1]!).includes(0)) await string(0, 1); await solve(q, true);
    } else await solve(q);
    check(`day ${day}: the right drawing explains everything`, (await p.locator('.lines tr.odd').count()) === 0); await p.click('text="Open the wall"'); await p.waitForTimeout(150); check(`day ${day}: it opens`, new RegExp(day === 4 ? `in ${q.turns} of ${q.turns}` : `in 2 of ${q.turns}`).test(await p.locator('.before').innerText()));
    await p.reload(); await p.waitForTimeout(100); await p.evaluate(() => scrollTo(0, 0)); check(`day ${day}: it stays open`, (await p.locator('.house.open').count()) === 1 && (await p.locator('.record').innerText()).includes(`${day} opened of ${day} played`)); if (day === 7) { await p.waitForTimeout(2200); await p.screenshot({ path: `${out}/day7-open.png`, fullPage: phone }); }
  }
  check('a week in a row', /7 days in a row/.test(await p.locator('.record').innerText()));
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: async (x: { text: string }) => { (window as unknown as { got: string }).got = x.text; } }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (x: string) => { (window as unknown as { got: string }).got = x; } } }); }); await p.click('text=Share how it went'); check('sharing', (await p.evaluate(() => (window as unknown as { got: string }).got)) === 'Belldle 7  2/8\n🔔🔓');
  // ─── running out, by drawing wrongly every time. Any drawing that fits the book will do.
  { const q = daily(8); await on(8); check('a new day, a new wall', (await p.locator('h1').innerText()) === 'Belldle 8'); await p.evaluate(({ n, nights }) => { const from = Array(n).fill(0); localStorage.setItem('belldle', JSON.stringify({ days: { 7: { turns: ['pull', 'open'], won: true } }, now: { day: 8, notes: nights.slice(0, 0), mine: { n, from, heavy: 0, attic: null }, turns: Array(7).fill('pull'), over: false } })); }, { n: q.wall.n, nights: q.nights }); await p.reload(); await p.waitForTimeout(100); await p.evaluate(() => scrollTo(0, 0));
    const w = { ...q.wall, from: q.wall.from.map(() => 0), heavy: 0 }; w.from[1] = 1; if (!differ(q.wall, w)) throw new Error('that was right'); await string(0, 1); await p.click('text="Open the wall"'); check('out of turns: the wall opens itself', /Out of turns/.test(await p.locator('.before').innerText()) && /1 opened of 2 played/.test(await p.locator('.record').innerText())); await p.waitForTimeout(2200); await p.screenshot({ path: `${out}/lost.png`, fullPage: phone }); }
  // ─── who sees what first
  await p.goto(url); await p.waitForTimeout(80); check('somebody who has played gets today', /Belldle/.test(await p.locator('h1').innerText())); await p.evaluate(() => localStorage.clear()); await p.goto('about:blank'); await p.goto(url); await p.waitForTimeout(80); check('somebody new gets today too', (await p.locator('h1').innerText()) === 'Belldle 8'); await p.screenshot({ path: `${out}/new.png` }); await p.click('text=New here?'); check('or learns first', (await p.locator('h1').innerText()) === 'Two bells'); await p.click('text=Skip to today’s wall'); check('and comes back', (await p.locator('h1').innerText()) === 'Belldle 8'); await tap(0); await p.click('.main'); check('nobody is new after a pull', !(await p.locator('text=New here?').count()));
  if (!phone) { // only the keyboard
    await p.goto('about:blank'); await p.goto(`${url}#two`); await p.locator('.bell[data-i="1"]').focus(); await p.keyboard.press('Enter'); check('keyboard: pulls', /Pull the kitchen/.test(await p.locator('.main').innerText())); await p.keyboard.press('s'); await p.locator('.bell[data-i="0"]').focus(); await p.keyboard.press('Enter'); check('keyboard: ties', (await p.locator('.string:not(.pending)').count()) === 1); await p.locator('text="Open the wall"').focus(); await p.keyboard.press('Enter'); check('keyboard: opens', (await p.locator('.house.open').count()) === 1);
    await p.locator('.main').click(); check('next wall', (await p.locator('h1').innerText()) === 'Rang together'); await p.reload(); check('remembers what was opened', (await p.locator('.walls span').count()) > 0);
  }
  check('nothing sticks out sideways', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
} catch (e) { bad++; console.log('STOPPED', (e as Error).message.slice(0, 400)); await p.screenshot({ path: `${out}/stopped.png` }); }
await b.close(); console.log(phone ? 'phone' : 'desktop', bad ? `${bad} BAD` : `plays through 9 walls and 8 days`); process.exitCode = bad ? 1 : 0;
