# Belldle

A wall of servants' bells, joined by strings you cannot see. You know what rang on a few past nights. Pull some
bells, hold others still, draw the strings you think are there, then open the wall. There is a new wall every day,
the same one for everybody.

**[Play today's wall](https://kywush.github.io/belldle/)**

The whole game is one file, [`docs/index.html`](docs/index.html). Save it and it works without the internet too.

![Six bells and the strings behind them](docs/house.png)

## Rules

- Every night one bell is pulled, and nobody writes down which. When you pull, the house is quiet.
- Everything rings at once, so the order never gives it away.
- A held bell cannot ring, so it pulls nothing.
- A heavy bell rings only when every bell tied to it does.
- Eight turns for four bells, ten for five. A new pull costs a turn and so does a wrong drawing, which is answered
  with the simplest thing it gets wrong. The last turn can only go on opening the wall.
- Doing something twice is free. So is a drawing that the book already rules out. Tap any line in the book to see it
  on the wall again.

Walls get harder from Monday to Sunday: four plain bells, then a heavy one, then somebody in the attic on Friday, and
five bells at the weekend. The next wall comes at your own midnight.

## Learning

Nine walls made by hand teach one idea each: two things that only happen together, a reason that works through
something else, a reason that needs company, two things that cause each other, one you can never touch. The fifth,
*The spare*, is why this exists. If two things would each have been enough, taking either away changes nothing, and
both look as if they never mattered.

## For developers

`npm install`, then `npm run dev`, `npm test`, `npm run build` (which writes `docs/index.html`, the page that is served). `node scripts/play.ts desktop` (or `phone`) plays the
nine walls and eight days in a browser. The rules are in `src/wall.ts` and the daily walls in `src/walls.ts`; the
tests work out 400 days of walls by touch alone, to be sure that none is unfair. Changing how walls are made changes
every day's wall, past ones too.
