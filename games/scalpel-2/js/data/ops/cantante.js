/* 8 · La voce — she stays awake and sings: her voice is the only map of the nerve. No Hold. */
const N = [[.33, .62], [.315, .5], [.29, .38], [.265, .26], [.25, .14], [.25, .02], [.262, -.1], [.285, -.22], [.32, -.34], [.36, -.46]];
const line = (a, n = 15) => { const o = []; for (let i = 0; i < n; i++) { const t = i / (n - 1) * (a.length - 1), k = Math.min(a.length - 2, Math.floor(t)), f = t - k; o.push({ x: a[k][0] + (a[k + 1][0] - a[k][0]) * f, y: a[k][1] + (a[k + 1][1] - a[k][1]) * f }); } return o; };
export default {
  id: 'cantante', n: 8, hr: 88, mood: 'night',
  title: ['La voce', 'The Voice'],
  patient: { name: 'Amalia Doria', age: 46, job: ['cantante', 'singer'], face: 'amalia' },
  tools: ['syringe', 'scalpel', 'retractor', 'cautery', 'clamp', 'needle', 'forceps', 'suction'],
  // One phrase per breath: a quick gasp, then a long held note. The note is the quiet.
  breath: { period: 6.6, inn: .13, out: .11, canHold: false }, song: [62, 65, 69, 67, 65, 64, 62, 60, 65, 69, 72, 69], motion: { dy: .12, dx: .02, dz: .06 },
  nerve: line(N, 40),
  sheets: [
    { id: 'skin', tex: 'skin_c', z: 0, thick: .12, slit: { half: .58, rot: -.05, bow: -.07, max: .50, cx: .02, cy: 0 } },
    { id: 'floor', tex: 'neck', z: -.40 },
  ],
  workZ: -.26, poolZ: -.36, models: ['gola'],
  parts: [{ model: 'trachea', x: -.30, y: 0, z: -.33 }, { model: 'lobe', x: -.06, y: -.02, z: -.32 }, { model: 'nerve', x: 0, y: 0, z: -.25 }, { model: 'art_top', x: .02, y: .30, z: -.27, pulse: .6 }, { model: 'vein_low', x: .02, y: -.32, z: -.28 }],
  objects: [{ id: 'mass', kind: 'mass', model: 'mass', x: .05, y: .0, z: -.24, ang: 2.5, rot: 0, len: .40, gx: -.10, gy: .06, rise: .24, tol: .08, give: .22, drag: 1.5 }],
  clamps: [{ id: 'k1', vessel: 'top', x: -.02, y: .32, z: -.22, rot: .3 }],
  ties: [{ id: 't1', x: .04, y: .24, z: -.21, r: .06 }],
  phases: [
    { id: 'numb', type: 'inject', x: .02, y: .0, want: 1, on: 'skin', tool: 'syringe', par: 6, goal: ['Addormenta solo la pelle', 'Numb only the skin'], say: ['nives', 'Lei resta sveglia, e canta. Il nodulo è appoggiato al nervo della voce: è l’unico modo di sapere dov’è.', 'She stays awake, and sings. The lump leans on the nerve of her voice: it’s the only way to know where it is.'] },
    { id: 'skin', type: 'cut', slit: 'skin', on: 'skin', tool: 'scalpel', par: 9, teach: 'song', goal: ['Incidi mentre tiene la nota', 'Cut while she holds the note'], say: ['amalia', 'Se stono, sappia che è colpa sua.', 'If I go flat, mind you, it’s your fault.'] },
    { id: 'open', type: 'retract', slit: 'skin', on: 'skin', tool: 'retractor', to: .85, par: 6, goal: ['Apri piano', 'Open gently'] },
    { id: 'clamp', type: 'clamp', ids: ['k1'], on: 'floor', tool: 'clamp', par: 7, zoom: 1.25, keep: 0, fx: { surface: false }, goal: ['Chiudi l’arteria in alto', 'Close the artery above'] },
    { id: 'tie', type: 'tie', ids: ['t1'], on: 'floor', tool: 'needle', par: 8, zoom: 1.35, goal: ['Un nodo tra la morsa e il nodulo', 'A knot between clamp and lump'] },
    { id: 'left', type: 'trace', on: 'floor', fx: { release: ['k1'] }, tool: 'cautery', par: 12, zoom: 1.45, pts: line([[-.02, .19], [-.12, .12], [-.16, 0], [-.12, -.12], [-.01, -.19]]), goal: ['Stacca il bordo libero: segui i punti', 'Free the easy edge: follow the dots'] },
    { id: 'right', type: 'trace', on: 'floor', tool: 'cautery', par: 14, zoom: 1.6, fx0: .08, teach: 'nerve', pts: line([[.05, .19], [.13, .13], [.165, .05]], 11), goal: ['Dal lato del nervo: se la voce trema, allontanati', 'The nerve side: if her voice shakes, move away'], say: ['nives', 'Ascoltala. Non guardare il filo giallo: ascolta lei.', 'Listen to her. Don’t look at the yellow thread: listen to her.'] },
    { id: 'rest', type: 'choice', on: 'floor', zoom: 1.5, fx0: .06, who: 'nives',
      ask: ['Il resto è incollato al nervo. Possiamo lasciarne una scaglia e controllarla ogni anno, o staccarla adesso rischiando la voce.', 'The rest is stuck to the nerve. We can leave a sliver and watch it every year, or free it now and risk her voice.'],
      options: [
        { id: 'leave', label: ['Lascio la scaglia', 'Leave the sliver'], detail: ['Canterà di sicuro. Dovrà tornare a farsi vedere, per sempre.', 'She will surely sing. She will have to come back for checks, for good.'], fx: { flag: 'leave' } },
        { id: 'free', label: ['La stacco tutta', 'Free all of it'], detail: ['Pochi millimetri dal nervo, nota per nota.', 'Millimetres from the nerve, note by note.'], fx: { flag: 'free' } },
      ] },
    { id: 'near', type: 'trace', if: 'free', on: 'floor', tool: 'cautery', par: 15, zoom: 1.75, fx0: .10, pts: line([[.17, .03], [.18, -.05], [.15, -.12], [.07, -.18]], 11), goal: ['Millimetri. Lavora solo dentro la nota', 'Millimetres. Work only inside the note'], say: ['amalia', 'Questa la cantava mia madre quando il mare era cattivo.', 'My mother sang this one when the sea was cruel.'] },
    { id: 'slice', type: 'sever', if: 'leave', on: 'floor', tool: 'scalpel', par: 5, zoom: 1.6, fx0: .08, a: { x: .13, y: .06 }, b: { x: .09, y: -.17 }, goal: ['Taglia il nodulo lasciando la scaglia', 'Cut the lump, leaving the sliver'] },
    { id: 'mass', type: 'extract', ids: ['mass'], on: 'floor', tool: 'forceps', par: 9, zoom: 1.4, goal: ['Portalo via dal nervo, in obliquo', 'Lift it away from the nerve, at a slant'], end: { bleed: [{ x: -.05, y: -.14, rate: .6 }, { x: -.10, y: .10, rate: .5 }] } },
    { id: 'dry', type: 'seal', on: 'floor', tool: 'cautery', par: 9, zoom: 1.35, goal: ['Asciuga, lontano dal giallo', 'Dry it, away from the yellow'] },
    { id: 'count', type: 'count', on: 'floor', tool: 'forceps', par: 3, goal: ['Conta delle garze', 'Gauze count'] },
    { id: 'close', type: 'suture', slit: 'skin', on: 'skin', tool: 'needle', n: 6, par: 20, gape: .22, dry: true, goal: ['Punti piccoli: la collana li coprirà', 'Small stitches: her necklace will cover them'] },
  ],
};
