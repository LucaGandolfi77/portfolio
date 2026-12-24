/* 5 · L'ago — a needle that walks with every breath; the probe finds it, you decide when to go in. */
export default {
  id: 'ago', n: 5, hr: 80, mood: 'night',
  title: ['L’ago che cammina', 'The Walking Needle'],
  patient: { name: 'Zita Morandi', age: 58, job: ['sarta di Porto Alto', 'seamstress from Porto Alto'], face: 'zita' },
  tools: ['probe', 'scalpel', 'retractor', 'syringe', 'cautery', 'forceps', 'suction', 'needle'],
  breath: { period: 4.6 }, motion: { dy: .08, dx: .02, dz: .06 },
  sheets: [
    { id: 'skin', tex: 'skin_c', z: 0, thick: .13, slit: { half: .40, rot: .15, bow: .0, max: .34, cx: 0, cy: 0 } },
    { id: 'wall', tex: 'muscle', texRot: 1.2, z: -.17, hk: .6, thick: .12, slit: { half: .32, rot: 1.1, bow: 0, max: .28, cx: 0, cy: 0, blood: .12 } },
    { id: 'floor', tex: 'lung', tint: 0xe8b8ae, z: -.46, hk: .6 },
  ],
  workZ: -.27, poolZ: -.36, models: ['schegge'],
  objects: [{ id: 'ago', kind: 'needle', model: 'sewneedle', echo: true, x: -.42, y: -.30, z: -.27, ang: .9, rot: .9, len: .46, gx: .10, gy: .13, rise: .2, tol: .06, give: .18, drag: 1.3, drift: { x: .034, y: .026, r: -.03 }, edge: { x: .50, y: .40, r: .22, fx: { st: -14, bleed: { x: .22, y: .16, rate: 1.2 }, sound: 'alarm', flag: 'touched' } } }],
  phases: [
    { id: 'numb', type: 'inject', x: -.05, y: -.05, want: 1, on: 'skin', tool: 'syringe', par: 6, goal: ['Addormenta la zona: spingi fino alla tacca', 'Numb the area: press to the mark'], say: ['nives', 'Un ago da ricamo, entrato dal gomito tre settimane fa. Da allora viaggia.', 'An embroidery needle, in through the elbow three weeks ago. It has been travelling since.'] },
    { id: 'scan', type: 'scan', obj: 'ago', on: 'skin', tool: 'probe', par: 10, time: 1.8, goal: ['Fai scorrere la sonda e resta sull’ago', 'Slide the probe and stay on the needle'], say: ['teo', 'La lastra diceva spalla. Questa non è la spalla.', 'The X-ray said shoulder. This is not the shoulder.'], end: { aim: { slit: 'skin', obj: 'ago', dx: .10, dy: .08 } } },
    { id: 'when', type: 'choice', on: 'skin', who: 'nives',
      ask: ['Si muove a ogni respiro, verso il polmone. Possiamo anticiparlo o rincorrerlo.', 'It moves with every breath, towards the lung. We can wait ahead of it or chase it.'],
      options: [
        { id: 'ahead', label: ['Lo aspetto più avanti', 'Wait ahead of it'], detail: ['Taglio dove sarà. Più comodo, ma arriverà vicino al polmone.', 'Cut where it will be. Easier, but it will get close to the lung.'], fx: { aim: { slit: 'skin', obj: 'ago', dx: .24, dy: .18 } } },
        { id: 'chase', label: ['Vado subito, qui', 'Go now, right here'], detail: ['Lo prendo prima che si avvicini. Ma non ho margine: niente soste.', 'Catch it before it gets close. No margin, no pauses.'], fx: { move: { ago: { drift: { x: .018, y: .013, r: -.02 } } }, order: 0 } },
      ] },
    { id: 'skin', type: 'cut', slit: 'skin', on: 'skin', tool: 'scalpel', par: 6, goal: ['Incidi', 'Cut'] },
    { id: 'open', type: 'retract', slit: 'skin', on: 'skin', tool: 'retractor', to: .75, par: 5, goal: ['Apri', 'Open'] },
    { id: 'scan2', type: 'scan', obj: 'ago', on: 'wall', tool: 'probe', par: 7, time: 1.1, zoom: 1.15, keep: 0, fx: { surface: false }, goal: ['Dov’è adesso? Ricontrolla', 'Where is it now? Check again'], end: { aim: { slit: 'wall', obj: 'ago', dx: .05, dy: .05 }, move: { ago: { still: true } } }, say: ['nives', 'Eccolo. Adesso lo tengo lì io: respira corto finché non hai finito.', 'There. I’ll pin it: shallow breaths until you’re done.'] },
    { id: 'wall', type: 'cut', slit: 'wall', on: 'wall', tool: 'scalpel', par: 6, zoom: 1.3, goal: ['Dritto sopra l’ago', 'Straight down onto the needle'] },
    { id: 'wopen', type: 'retract', slit: 'wall', on: 'wall', tool: 'retractor', to: .75, par: 5, zoom: 1.3, goal: ['Allarga le fibre', 'Part the fibres'] },
    { id: 'pull', type: 'extract', ids: ['ago'], on: 'floor', tool: 'forceps', par: 9, zoom: 1.5, goal: ['Sfilalo per la cruna, diritto', 'Draw it out by the eye, dead straight'] },
    { id: 'dry', type: 'seal', on: 'floor', tool: 'cautery', par: 8, zoom: 1.35, fx: { bleed: { x: .12, y: .06, rate: .7 } }, goal: ['Chiudi quello che perde', 'Seal what still leaks'], say: ['teo', 'È dritto. Tre settimane in giro per una persona, e non si è nemmeno piegato.', 'Perfectly straight. Three weeks touring a person and not even bent.'] },
    { id: 'sew1', type: 'suture', slit: 'wall', on: 'wall', tool: 'needle', n: 3, par: 9, gape: .26, zoom: 1.25, dry: true, goal: ['Ricuci il muscolo', 'Sew the muscle'] },
    { id: 'sew2', type: 'suture', slit: 'skin', on: 'skin', tool: 'needle', n: 4, par: 12, gape: .22, dry: true, goal: ['Lei cuce da quarant’anni: ti giudicherà', 'She has sewn for forty years: she will judge you'] },
  ],
};
