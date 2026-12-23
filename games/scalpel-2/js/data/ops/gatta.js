/* 3 · La gatta — tiny field, quick breath, a thread that must not be pulled. */
export default {
  id: 'gatta', n: 3, hr: 168, mood: 'small',
  title: ['La gatta', 'The Cat'],
  patient: { name: 'Gòmena', age: 6, job: ['gatta di bordo', 'ship’s cat'], face: 'gomena' },
  tools: ['syringe', 'scalpel', 'retractor', 'forceps', 'suction', 'cautery', 'needle', 'gauze'],
  breath: { period: 2.5, drop: 1.25 }, motion: { dy: .045, dx: .01, dz: .045 }, heartAmp: .006,
  sheets: [
    { id: 'skin', tex: 'skin_cat', z: 0, thick: .10, slit: { half: .50, rot: 1.45, bow: .02, max: .36, cx: 0, cy: 0 } },
    { id: 'wall', tex: 'stomach', z: -.26, thick: .07, hk: .8, lips: ['#f3b5a4', '#ee9d8c', '#e58878', '#d8705f', '#c4574c', '#a23f3a'], slit: { half: .34, rot: .25, bow: .03, max: .27, cx: .02, cy: .02, blood: .12 } },
    { id: 'floor', tex: 'stomach', tint: 0xd98a80, z: -.62 },
  ],
  workZ: -.30, poolZ: -.40, models: ['schegge'], focus: { zoom: 1.12 },
  objects: [
    { id: 'line', kind: 'thread', model: 'line', x: -.02, y: .0, z: -.31, ang: 3.0, rot: -.1, len: .62, gx: .0, gy: .0, drag: 3.4, give: .12, tol: .085, rise: .1, fragile: true, onYank: { st: -3 } },
    { id: 'ring', kind: 'ring', model: 'ring', x: .06, y: .02, z: -.31, ang: .8, len: .30, gx: .07, gy: .07, tol: .065, give: .16, rise: .2 },
  ],
  phases: [
    { id: 'dose', type: 'inject', x: .0, y: .30, want: .5, on: 'skin', tool: 'syringe', par: 6, fy0: .1,
      goal: ['Mezza dose: spingi piano e fermati alla tacca', 'Half a dose: press slowly, stop at the mark'], say: ['nives', 'Tre chili e duecento. Respira il doppio di te e non te lo perdona.', 'Three kilos two. She breathes twice as fast as you and won’t forgive you for it.'] },
    { id: 'skin', type: 'cut', slit: 'skin', on: 'skin', tool: 'scalpel', par: 7, goal: ['Un taglio corto, leggero', 'A short, light cut'] },
    { id: 'open', type: 'retract', slit: 'skin', on: 'skin', tool: 'retractor', to: .75, par: 6, goal: ['Apri appena', 'Open just enough'] },
    { id: 'belly', type: 'cut', slit: 'wall', on: 'wall', tool: 'scalpel', par: 7, zoom: 1.35, fx: { surface: false }, goal: ['Incidi lo stomaco lontano dai vasi', 'Cut the stomach, away from the vessels'], say: ['teo', 'C’è qualcosa di tondo. Se è un bottone della mia divisa giuro che…', 'There’s something round. If that’s a button off my uniform, I swear…'] },
    { id: 'bopen', type: 'retract', slit: 'wall', on: 'wall', tool: 'retractor', to: .7, par: 6, zoom: 1.35, goal: ['Allarga con due dita di forza', 'Widen it, barely any force'] },
    { id: 'thread', type: 'choice', on: 'floor', zoom: 1.5, who: 'nives',
      ask: ['È un anello. Ma è legato a un filo da pesca, e il filo prosegue giù. Se tiri, si arriccia tutto.', 'It is a ring. But it is tied to fishing line, and the line runs on. Pull, and everything bunches up.'],
      options: [
        { id: 'slide', label: ['Sfilo il filo, piano', 'Slide the line out, slowly'], detail: ['Tutto in una volta. Serve una mano lentissima.', 'All in one go. It takes a very slow hand.'], fx: { flag: 'slide' } },
        { id: 'cut', label: ['Taglio il filo', 'Cut the line'], detail: ['L’anello esce subito. Il resto lo dovrà fare la gatta.', 'The ring comes free at once. The rest is up to the cat.'], fx: { flag: 'snip', order: -10 } },
      ] },
    { id: 'snip', type: 'sever', if: 'snip', a: { x: -.12, y: .10 }, b: { x: -.12, y: -.08 }, on: 'floor', tool: 'scalpel', par: 5, zoom: 1.6, end: { remove: 'line' }, goal: ['Un colpo netto sul filo', 'One clean stroke across the line'] },
    { id: 'slide', type: 'extract', ids: ['line'], if: 'slide', on: 'floor', tool: 'forceps', par: 14, zoom: 1.5, goal: ['Tira pianissimo: il cerchio deve restare verde', 'Pull very gently: keep the gauge green'], say: ['oria', 'Qui ponte. Come sta? …Chiedo per l’equipaggio.', 'Bridge here. How is she? …Asking for the crew.'] },
    { id: 'ring', type: 'extract', ids: ['ring'], on: 'floor', tool: 'forceps', par: 7, zoom: 1.5, goal: ['Ora l’anello', 'Now the ring'], end: { bleed: [{ x: .10, y: .05, rate: .7 }] } },
    { id: 'seal', type: 'seal', on: 'floor', tool: 'cautery', par: 6, zoom: 1.5, goal: ['Un vasetto solo: un tocco', 'One tiny vessel: one touch'], say: ['teo', 'C’è inciso qualcosa dentro. «Al largo, sempre. L.»', 'There’s an engraving. “Out at sea, always. L.”'] },
    { id: 'count', type: 'count', on: 'floor', tool: 'forceps', par: 4, goal: ['Conta delle garze: togli quelle rimaste', 'Gauze count: take out what is left'] },
    { id: 'sew1', type: 'suture', slit: 'wall', on: 'wall', tool: 'needle', n: 4, par: 11, gape: .3, zoom: 1.45, dry: true, goal: ['Chiudi lo stomaco: punti fitti', 'Close the stomach: tight stitches'] },
    { id: 'sew2', type: 'suture', slit: 'skin', on: 'skin', tool: 'needle', n: 5, par: 13, gape: .22, dry: true, goal: ['La pelle. Poi un collare per una settimana', 'The skin. Then a collar for a week'], end: { sound: 'meow' } },
  ],
};
