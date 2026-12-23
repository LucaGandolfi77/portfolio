/* 7 · I due letti — two patients, one pair of hands, one anaesthetist. */
const frisia = {
  id: 'letti', bed: 0, hr: 108, mood: 'storm',
  title: ['I due letti', 'Two Beds'],
  patient: { name: 'Corrado Frisia', age: 49, job: ['ispettore', 'inspector'], face: 'frisia' },
  tools: ['forceps', 'clamp', 'suction', 'gauze', 'cautery', 'needle'],
  breath: { period: 4.0 }, motion: { dy: .07, dx: .016, dz: .055 }, sway: 1.5, shallow: true,
  sheets: [
    { id: 'skin', tex: 'skin_c', z: 0, thick: .16, slit: { half: .54, rot: -.5, bow: .05, max: .32, cx: 0, cy: 0, cut: true, open: .75 } },
    { id: 'floor', tex: 'muscle', texRot: 2.1, z: -.19 },
  ],
  workZ: -.12, poolZ: -.16, models: ['schegge', 'vasi'],
  parts: [{ model: 'trunk', x: .0, y: -.05, z: -.20, scale: .55, rot: -.35, pulse: .8 }],
  objects: [{ id: 'wood', kind: 'wood', model: 'splinter', x: .02, y: .05, z: -.09, ang: .75, rot: .75, len: .52, gx: .15, gy: .14, rise: .22, tol: .06, drag: 1.6, give: .22 }],
  clamps: [{ id: 'k1', vessel: 'v', x: -.17, y: .02, z: -.13, rot: .2 }],
  ties: [{ id: 't1', x: .05, y: -.07, z: -.13, r: .06 }],
  phases: [
    { id: 'who', type: 'choice', on: 'floor', zoom: 1.1, who: 'nives', fx: { bleed: [{ id: 'a1', x: -.05, y: .10, rate: .55 }] },
      ask: ['L’ispettore ha una scheggia di boccaporto nel fianco e perde a vista d’occhio. La capitana dice «prima lui» e intanto è bianca come un lenzuolo.', 'The inspector has a hatch splinter in his side, bleeding in plain sight. The captain says “him first” while going white as a sheet.'],
      options: [
        { id: 'frisia', label: ['Comincio da Frisia', 'I start with Frisia'], detail: ['Si vede quanto perde. Si può passare di letto quando vuoi.', 'You can see what he loses. You may change beds whenever you like.'], fx: { flag: 'frisiaFirst' } },
        { id: 'oria', label: ['Comincio dalla capitana', 'I start with the captain'], detail: ['Chi non si lamenta, di solito, mente. Teo preme sull’altro.', 'The one who doesn’t complain is usually lying. Teo presses on the other.'], fx: { flag: 'oriaFirst', swap: true } },
      ] },
    { id: 'clamp', type: 'clamp', ids: ['k1'], on: 'floor', tool: 'clamp', par: 7, zoom: 1.3, fx: { damp: { v2: .2 } }, goal: ['Frisia: chiudi il vaso a monte', 'Frisia: close the vessel upstream'], say: ['frisia', 'Metta a verbale… che sono cosciente.', 'Let the record show… I am conscious.'] },
    { id: 'wood', type: 'extract', ids: ['wood'], on: 'floor', tool: 'forceps', par: 9, zoom: 1.3, goal: ['Fuori la scheggia, dritta', 'The splinter out, straight'], end: { bleed: [{ id: 'm', x: .05, y: -.07, rate: 2.2, vessel: 'v2' }, { x: -.18, y: .16, rate: .5 }] } },
    { id: 'tie', type: 'tie', ids: ['t1'], on: 'floor', tool: 'needle', par: 8, zoom: 1.35, end: { occlude: ['v2'] }, goal: ['Lega il vaso', 'Tie the vessel'] },
    { id: 'dry', type: 'seal', on: 'floor', tool: 'cautery', par: 8, zoom: 1.2, fx: { release: ['k1'] }, goal: ['Asciuga il resto', 'Dry the rest'] },
    { id: 'count', type: 'count', on: 'floor', tool: 'forceps', par: 4, goal: ['Conta delle garze', 'Gauze count'] },
    { id: 'close', type: 'suture', slit: 'skin', on: 'skin', tool: 'needle', n: 5, par: 14, gape: .24, dry: true, goal: ['Chiudi Frisia', 'Close Frisia'] },
  ],
};
const oria = {
  id: 'letti', bed: 1, hr: 116, mood: 'storm',
  title: ['I due letti', 'Two Beds'],
  patient: { name: 'Oria Vassalli', age: 55, job: ['capitana', 'captain'], face: 'oria' },
  tools: ['scalpel', 'retractor', 'suction', 'gauze', 'cautery', 'needle', 'forceps'],
  breath: { period: 3.7 }, motion: { dy: .075, dx: .016, dz: .06 }, sway: 1.5,
  sheets: [
    { id: 'skin', tex: 'skin_b', z: 0, thick: .14, slit: { half: .52, rot: .35, bow: -.02, max: .42, cx: 0, cy: 0 } },
    { id: 'floor', tex: 'spleen', tint: 0xffd8d0, z: -.36 },
  ],
  workZ: -.26, poolZ: -.31,
  phases: [
    { id: 'skin', type: 'cut', slit: 'skin', on: 'skin', tool: 'scalpel', par: 6, fx: { bleed: [{ id: 'o1', x: -.18, y: .10, rate: .40 }, { id: 'o2', x: .22, y: -.12, rate: .40 }] }, goal: ['Oria: incidi', 'Oria: cut'], say: ['oria', 'Se entra acqua in sala macchine… il quadro è a sinistra. A sinistra.', 'If the engine room floods… the panel’s on the left. The left.'] },
    { id: 'open', type: 'retract', slit: 'skin', on: 'skin', tool: 'retractor', to: .8, par: 5, goal: ['Apri', 'Open'] },
    { id: 'pool', type: 'drain', on: 'floor', tool: 'suction', par: 9, to: .12, zoom: 1.15, keep: 0, fx: { surface: false, flood: { x: 0, y: 0, a: 170 }, breath: {} }, goal: ['Aspira', 'Suction'] },
    { id: 'find', type: 'seal', on: 'floor', tool: 'cautery', par: 12, zoom: 1.2, fx: { bleed: [{ x: .02, y: .26, rate: .7 }] }, goal: ['Tre punti che perdono: chiudili tutti', 'Three leaks: close them all'], say: ['nives', 'Da quanto ti faceva male, Oria? …Certo. Certo che non era niente.', 'How long has it hurt, Oria? …Of course. Of course it was nothing.'] },
    { id: 'count', type: 'count', on: 'floor', tool: 'forceps', par: 4, goal: ['Conta delle garze', 'Gauze count'] },
    { id: 'close', type: 'suture', slit: 'skin', on: 'skin', tool: 'needle', n: 5, par: 14, gape: .24, dry: true, goal: ['Chiudi la capitana', 'Close the captain'] },
  ],
};
export default { ...frisia, n: 7, duo: [frisia, oria] };
