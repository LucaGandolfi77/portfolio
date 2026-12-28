// OPIS' (Inventory) — timeline. Built from ../02-screenplay.md and ../03-shot-list.md.
// Every shot: set, camera ([px,py,pz, lx,ly,lz, fov], {from,to}, or a close-up {cu, a, d, fov, z}), light preset,
// actor marks/poses/moves/gaze, dialogue [who, English, Italian], captions for what is written on paper, sound cues,
// and `ink`: [[from, to, key]] = what the pencil writes on the sheet during the shot (keys are in sheet.js).
// Shot length comes from the dialogue (see main.js), with `min` seconds as a floor.
// Actor ids: lyu = Lyudmila, ole = Oleg, tim = Timofei, zoy = Zoya, ark = Arkady.

export const TITLE = "OPIS'";

const ID = { LYUDMILA: "lyu", OLEG: "ole", TIMOFEI: "tim", ZOYA: "zoy" };
const line = (who) => (en, it) => ({ who, id: ID[who], en, it, caption: who === "SHEET" });
const LY = line("LYUDMILA"), OL = line("OLEG"), TI = line("TIMOFEI"), ZO = line("ZOYA"), CAP = line("SHEET");
const cu = (id, a, d, fov, z = 0, more = {}) => ({ cu: id, a, d, fov, z, ...more });

export const SCENES = [
  { id: 1, en: "Yard, night", it: "Cortile, notte" },
  { id: 2, en: "Kitchen: the first lines", it: "Cucina: le prime righe" },
  { id: 3, en: "Front room", it: "La stanza del padre" },
  { id: 4, en: "Oleg arrives", it: "Arriva Oleg" },
  { id: 5, en: "The list", it: "L'elenco" },
  { id: 6, en: "Front room, night", it: "La stanza del padre, notte" },
  { id: 7, en: "The knock", it: "Bussano" },
  { id: 8, en: "Zoya's questions", it: "Le domande di Zoya" },
  { id: 9, en: "Oleg's figures", it: "Le cifre di Oleg" },
  { id: 10, en: "The father rises", it: "Il padre si alza" },
  { id: 11, en: "The descent", it: "La discesa" },
  { id: 12, en: "The icon and the confession", it: "L'icona e la confessione" },
  { id: 13, en: "Zoya leaves", it: "Zoya se ne va" },
  { id: 14, en: "Pre-dawn: the sale line", it: "Prima dell'alba: la riga barrata" },
  { id: 15, en: "Dawn, the gate", it: "Alba, il cancello" },
  { id: 16, en: "Not for sale", it: "Non in vendita" },
];

const K = "kitchen", F = "frontroom", Y = "yard";
const SHEET_CAM = [-0.52, 0, 1.36, -0.22, 0, 0.79, 34];           // over Lyuda's shoulder, sheet near her (scenes 2 to 5)
const SHEET_LATE = [-0.30, 0, 1.28, -0.03, 0, 0.79, 32];          // the same view once the sheet has moved (scenes 11 to 16)

export const SHOTS = [
  // ---- Scene 1: yard, night
  { scene: 1, set: Y, cam: { from: [-3.4, 4.6, 1.9, 0.3, -2.0, 1.2, 42], to: [-2.6, 3.8, 1.8, 0.5, -2.0, 1.2, 42] }, light: "night", min: 6,
    pose: { tim: "chop" }, sfx: [[1.6, "axe"], [4.2, "axe"]] },
  { scene: 1, set: Y, cam: [0.1, 0.5, 1.25, 1.45, -1.55, 1.15, 40], light: "night", min: 6, pose: { tim: "chop" }, sfx: [[1.5, "axe"], [4.0, "axe"]] },
  { scene: 1, set: Y, cam: cu("tim", 24, 1.05, 30, -0.05), light: "night", min: 5, cast: { tim: [1.5, -1.9, 0, 180] },
    look: { tim: [[0, "stump"], [1.6, "house"], [3.8, "sky"]] }, sfx: [[1.2, "wind"]] },

  // ---- Scene 2: kitchen, first lines
  { scene: 2, set: K, cam: { from: [1.5, 2.2, 1.65, -0.3, -0.3, 1.1, 44], to: [0.9, 1.9, 1.55, -0.45, -0.1, 1.1, 40] }, min: 6,
    pose: { lyu: "write" }, ink: [[0.5, 6, "1"]], sfx: [[0.5, "stove_pop"], [3.8, "stove_pop"]] },
  { scene: 2, set: K, cam: SHEET_CAM, min: 7, pose: { lyu: "write" }, pov: "lyu", ink: [[0, 5.5, "2"]],
    lines: [CAP("Inventory of property. 1. Tiled stove, 1956. In working order.", "Inventario dei beni. 1. Stufa di maiolica, 1956. Funzionante.")] },
  { scene: 2, set: K, cam: cu("lyu", 28, 0.95, 29), min: 4.5, pose: { lyu: ["write", "idle"] }, look: { lyu: [[0, "sheet"], [1.6, "stairs"]] }, sfx: [[1.2, "distant_steps"]] },

  // ---- Scene 3: front room
  { scene: 3, set: F, cam: [1.7, -1.7, 1.75, -0.9, 0.35, 0.95, 44], light: "dark", min: 5, pose: { ark: "tap" }, look: { ark: "window" },
    sfx: [[1.4, "knock_rail"], [2.1, "knock_rail"], [2.8, "knock_rail"]] },
  { scene: 3, set: F, cam: cu("ark", 18, 0.85, 28), light: "dark", min: 4, pose: { ark: "idle" }, look: { ark: [[0, "window"], [1.5, "door"]] }, sfx: [[1.0, "distant_steps"]] },
  { scene: 3, set: F, cam: [-1.75, -1.9, 1.6, -0.45, 0.35, 1.2, 42], light: "dark", min: 4, wait: 2.0, pose: { ark: "idle" }, look: { ark: "tim", tim: "ark" },
    move: { tim: [[0, 1.6, 0.6, 0, -90], [2.4, -0.30, 0.1, 0, -70]] },
    lines: [TI("The notary's coming in the morning, Papa. We're doing the list tonight.", "Domattina viene il notaio, papà. Facciamo l'elenco stanotte."), TI("I know. I know.", "Lo so. Lo so.")] },
  { scene: 3, set: F, cam: cu("tim", -30, 1.3, 40, 0.06, { look: -0.2 }), light: "dark", min: 5, pose: { tim: "read" }, look: { tim: [[0, "book"], [2.2, "ark"]] },
    lines: [TI("Not tonight. Tonight it's the house.", "Non stanotte. Stanotte tocca alla casa.")] },
  { scene: 3, set: F, cam: cu("ark", -22, 0.9, 28), light: "dark", min: 5, pose: { ark: "idle" }, look: { ark: [[0, "tim"], [1.8, "window"]] }, sfx: [[2.5, "wind"]] },

  // ---- Scene 4: Oleg arrives
  { scene: 4, set: K, cam: [-1.9, -1.3, 1.65, 0.6, 0.8, 1.15, 44], min: 3, pose: { lyu: "write", ole: "idle" }, look: { lyu: "sheet", ole: "lyu" }, ink: [[0, 0, "3"]],
    move: { ole: [[0, 1.6, 2.25, 0, -10], [2.6, 1.1, 0.75, 0, -35], [3.6, 0.84, -0.05, 0, -90]] },
    lines: [OL("You wrote the stove already. Good.", "Hai già scritto la stufa. Bene.")], sfx: [[0.3, "door"], [1.0, "step"], [1.8, "step"], [2.6, "step"], [3.3, "step"]] },
  { scene: 4, set: K, cam: cu("lyu", -24, 1.05, 30), min: 3, pose: { lyu: "idle" }, to: "ole",
    lines: [LY("I'm not writing the samovar until you've told me who's buying it.", "Il samovar non lo scrivo finché non mi dici chi compra.")] },
  { scene: 4, set: K, cam: cu("ole", 26, 1.1, 30), min: 3, pose: { ole: "raise" }, to: "lyu",
    lines: [OL("A man from Kstovo. He pays for the building. The samovar is a bonus.", "Uno di Kstovo. Paga la casa. Il samovar è in omaggio."), OL("The deposit's in. You know that. The firm won't wait past nine.", "La caparra è versata, lo sai. La ditta non aspetta oltre le nove.")] },
  { scene: 4, set: K, cam: [0.15, 2.0, 1.5, 0.05, 0, 1.28, 36], min: 3, pose: { lyu: "table", ole: "raise" },
    lines: [LY("I know what the firm wants. I'm asking what the father wants.", "So cosa vuole la ditta. Ti chiedo cosa vuole nostro padre."), OL("He wants what he's always wanted. He wants nobody to ask him.", "Quello che ha sempre voluto. Che nessuno glielo chieda.")], look: { ole: [[0, "lyu"], [5.5, "stairs"], [8, "lyu"]] } },
  { scene: 4, set: K, cam: [-1.2, 1.0, 1.6, 1.1, 0.62, 1.3, 42], min: 3, wait: 1.2, cast: { ole: [0.84, -0.05, 0, 165] }, pose: { ole: "idle", tim: "idle" }, move: { tim: [[0, 1.6, 2.3, 0, 0], [2.2, 1.35, 1.35, 0, -12]] }, look: { ole: "tim", tim: "ole" },
    lines: [TI("That's not true.", "Non è vero."), OL("Look who came home to tell us what's true.", "Guarda chi è tornato a dirci cosa è vero.")] },
  { scene: 4, set: K, cam: cu("tim", 22, 1.0, 30), min: 3, cast: { tim: [1.35, 1.35, 0, -12] }, pose: { tim: "idle" }, look: { tim: "ole" },
    lines: [TI("You said the notary wanted a son who has taken vows. So I came.", "Hai detto che il notaio voleva il figlio che ha preso i voti. Eccomi."), TI("Papa asked me too.", "Me l'ha chiesto anche papà.")] },
  { scene: 4, set: K, cam: cu("ole", -24, 1.0, 30), min: 3, cast: { ole: [0.84, -0.05, 0, 150], tim: [1.35, 1.35, 0, -12] }, look: { ole: "tim" }, lines: [OL("Papa asked you? With what, his mouth?", "Papà te l'ha chiesto? E con che cosa, con la bocca?")] },
  { scene: 4, set: K, cam: SHEET_CAM, min: 6, letter: true, pov: "lyu", ink: [[0, 0, "4"]],
    lines: [CAP("“Tima. Come home. Father.”", "«Tima. Vieni a casa. Papà.»"), LY("With his hand. He wrote a letter. Left-handed. It took him four days.", "Con la mano. Ha scritto una lettera. Con la sinistra. Ci ha messo quattro giorni.")] },
  { scene: 4, set: K, cam: cu("lyu", 26, 0.95, 28), min: 3, pose: { lyu: "idle" }, to: "ole", lines: [LY("Nobody ever taught him to write with that hand.", "Nessuno gli ha mai insegnato a scrivere con quella mano.")] },
  { scene: 4, set: K, cam: cu("ole", 24, 0.95, 28), min: 4, pose: { ole: "idle" }, look: { ole: [[0, "bottle"], [2.2, "lyu"]] }, lines: [OL("Then he wrote it so he could say no, in the end.", "Allora l'ha scritta per poter dire di no, alla fine.")] },

  // ---- Scene 5: the list
  { scene: 5, set: K, cam: SHEET_CAM, min: 8, pose: { lyu: "write" }, pov: "lyu", ink: [[0, 0, "5"], [0, 0, "6"], [0, 0, "7"], [0, 0, "8"], [0.3, 6, "9"]],
    lines: [CAP("4. Samovar, copper, 1938.  5. Hunting rifle.  7. Gramophone “Kolos”.", "4. Samovar di rame, 1938.  5. Fucile da caccia.  7. Grammofono «Kolos»."), CAP("9. Wall clock. Stopped.", "9. Orologio da parete. Fermo.")] },
  { scene: 5, set: K, cam: { from: SHEET_CAM, to: [-0.55, 0, 1.12, -0.34, 0.03, 0.79, 34] }, min: 6, pose: { lyu: "write" }, pov: "lyu", ink: [[0, 0, "10"], [0, 0, "11"], [0.3, 5.2, "12"]],
    lines: [CAP("12. Icon of Saint Nicholas, wood.", "12. Icona di San Nicola, legno.")] },
  { scene: 5, set: K, cam: { from: [1.35, -0.7, 1.72, 1.5, -2.4, 1.72, 30], to: [1.45, -1.15, 1.72, 1.5, -2.4, 1.73, 28] }, min: 5,
    lines: [LY("Twelve. The icon. It's Mama's. Put it down as hers, not as the house's.", "Dodici. L'icona. È della mamma. Va scritta come sua, non della casa.")] },
  { scene: 5, set: K, cam: [0.25, 2.25, 1.55, 0.05, -0.2, 1.2, 40], min: 3, pose: { lyu: "table", ole: "raise", tim: "belt" }, look: { ole: "lyu" },
    lines: [OL("It's in the house. It goes with the house.", "È in casa. Va con la casa."), TI("It goes with Mama.", "Va con la mamma.")] },
  { scene: 5, set: K, cam: cu("ole", 28, 1.0, 30), min: 3, pose: { ole: "reach" }, look: { ole: "tim" },
    lines: [OL("Mama's been dead nine years, Tima. Things don't go with the dead.", "La mamma è morta da nove anni, Tima. Le cose non vanno con i morti."), OL("They go with the living, who pay for the roof.", "Vanno con i vivi, che pagano il tetto.")] },
  { scene: 5, set: K, cam: cu("lyu", -26, 0.95, 28), min: 3, pose: { lyu: "idle" }, look: { lyu: [[0, "icon"], [2.4, "ole"]] }, lines: [LY("It's the only thing in this room that was never for sale.", "È l'unica cosa in questa stanza che non è mai stata in vendita.")] },
  { scene: 5, set: K, cam: cu("ole", 10, 1.05, 30), min: 3, pose: { ole: "raise" }, look: { ole: [[0, "lyu"], [3.2, "clock"]] },
    lines: [OL("Everything in this room is for sale. Look at the clock.", "Tutto in questa stanza è in vendita. Guarda l'orologio.")] },
  { scene: 5, set: K, cam: { from: [-1.45, -1.0, 1.85, -1.7, -2.4, 2.0, 30], to: [-1.6, -1.35, 1.92, -1.7, -2.4, 2.0, 28] }, min: 5,
    lines: [OL("It's been stopped for two years. Nobody wants to fix it, because nobody wants to know what time it is.", "È fermo da due anni. Nessuno lo aggiusta, perché nessuno vuole sapere che ora è.")] },
  { scene: 5, set: K, cam: cu("tim", 46, 0.95, 28), min: 4, pose: { tim: "belt" }, look: { tim: [[0, "clock"], [2.6, "sheet"]] }, lines: [TI("Ten past four.", "Le quattro e dieci.")] },
  { scene: 5, set: K, cam: [0.25, 2.25, 1.55, 0.05, -0.2, 1.2, 40], min: 4, pose: { lyu: "table", ole: "raise", tim: "belt" }, look: { tim: "sheet" }, lines: [OL("Ten past four in the morning, or the afternoon. You choose.", "Le quattro e dieci del mattino o del pomeriggio. Scegli tu.")] },

  // ---- Scene 6: front room, night
  { scene: 6, set: F, cam: [1.4, -1.5, 1.5, -1.0, 0.4, 1.0, 40], light: "dark", min: 5, pose: { ark: "idle" }, look: { ark: "door" }, sfx: [[1.5, "laugh_far"]] },
  { scene: 6, set: F, cam: { from: [-0.35, -0.65, 1.45, -1.0, 0.25, 0.92, 34], to: [-0.50, -0.45, 1.3, -1.0, 0.25, 0.90, 32] }, light: "dark", min: 5, pose: { ark: ["idle", "fist"] }, look: { ark: "door" } },
  { scene: 6, set: F, cam: cu("ark", 20, 0.8, 24, 0, { d2: 0.62 }), light: "dark", min: 6, pose: { ark: "fist" }, look: { ark: [[0, "door"], [3.4, "blanket"]] }, sfx: [[2.0, "wind"]] },

  // ---- Scene 7: the knock
  { scene: 7, set: K, cam: [0.25, 2.25, 1.55, 0.05, -0.2, 1.2, 40], min: 5, pose: { lyu: "table", ole: "raise", tim: "belt" }, look: { lyu: [[0, "sheet"], [0.8, "door"]], ole: [[0, "lyu"], [1.2, "door"]], tim: [[0, "sheet"], [1.0, "door"]] },
    lines: [OL("Who comes in a blizzard on Christmas Eve?", "Chi viene, con la bufera, la vigilia di Natale?")], sfx: [[0.5, "knock"], [0.9, "knock"], [1.3, "knock"], [2.5, "knock"], [2.9, "knock"]] },
  { scene: 7, set: K, cam: [0.75, 0.1, 1.5, 1.55, 2.4, 1.28, 38], min: 5, pose: { zoy: "lantern" }, move: { zoy: [[0, 1.6, 2.75, 0, 0], [1.8, 1.6, 2.35, 0, -8]] }, look: { zoy: "ole" },
    lines: [ZO("Belyaev.", "Beljaev."), LY("Yes. Come in, you're letting the cold in.", "Sì. Entrate, fate entrare il freddo."), ZO("I'll stand where I am.", "Resto dove sono.")], cast: { lyu: [0.62, 1.55, 0, 140] }, sfx: [[0.2, "door"], [0.6, "wind"]] },
  { scene: 7, set: K, cam: cu("ole", -22, 1.05, 30), min: 3, cast: { ole: [0.84, -0.05, 0, 160], zoy: [1.6, 2.35, 0, -8] }, pose: { ole: "idle" }, look: { ole: "zoy" }, lines: [OL("Zoya Mikhailovna. It's late.", "Zoja Michajlovna. È tardi.")] },
  { scene: 7, set: K, cam: cu("zoy", 16, 1.0, 30), min: 4, cast: { zoy: [1.6, 2.35, 0, -8] }, pose: { zoy: "lantern" }, look: { zoy: "ole" },
    lines: [ZO("It's always late, for you. Your lawyer sent a car to my street at eleven this morning.", "Per voi è sempre tardi. Il vostro avvocato ha mandato una macchina nella mia via, alle undici."), ZO("The driver didn't get out. I'm not going to hear it from a driver.", "L'autista non è sceso. Io certe cose non le sento da un autista.")] },
  { scene: 7, set: K, cam: [-0.5, -0.9, 1.6, 0.9, 1.4, 1.2, 40], min: 4, pose: { zoy: ["lantern", "statement"], ole: "idle" }, cast: { ole: [0.84, -0.05, 0, 170] }, move: { zoy: [[0, 1.6, 2.35, 0, -8], [2.4, 1.05, 1.45, 0, -15]] }, look: { zoy: "ole", ole: "zoy" },
    lines: [ZO("The court sits on the twelfth. Forty thousand roubles if I say my husband was drunk at his post.", "Il tribunale si riunisce il dodici. Quarantamila rubli se dico che mio marito era ubriaco in servizio."), ZO("If I say he went back to the hut with a bottle.", "Se dico che è tornato nella baracca con una bottiglia.")], sfx: [[0.8, "step"], [1.7, "step"]] },
  { scene: 7, set: K, cam: cu("zoy", 24, 1.05, 34, 0, { look: -0.08 }), min: 3, cast: { zoy: [1.05, 1.45, 0, -15] }, pose: { zoy: "statement" }, look: { zoy: "ole" },
    lines: [ZO("I'm not signing it. I came to say that to your face, because you're the one who sent it.", "Non firmo. Sono venuta a dirvelo in faccia, perché l'avete mandato voi."), OL("Our lawyer —", "Il nostro avvocato…"), ZO("Your lawyer's a man with a pen.", "Il vostro avvocato è un uomo con una penna.")] },
  { scene: 7, set: K, cam: cu("zoy", 14, 0.85, 26), min: 3, cast: { zoy: [1.05, 1.45, 0, -15] }, pose: { zoy: "lantern" }, look: { zoy: "ole" },
    lines: [ZO("My boy asked me something last night. He asked whether his father was a drunk.", "Ieri sera mio figlio mi ha chiesto una cosa. Se suo padre era un ubriacone.")], sfx: [[7.0, "stove_pop"]] },
  { scene: 7, set: K, cam: cu("zoy", 12, 1.5, 38, 0.05, { look: -0.12 }), min: 4, pose: { zoy: "lantern" }, look: { zoy: [[0, "lyu"], [2, "tim"], [3.6, "ole"]] },
    lines: [ZO("So I'm asking the family. One question each. You can answer, or you can keep your glass.", "Allora lo chiedo alla famiglia. Una domanda a testa. Potete rispondere, o tenervi il bicchiere.")] },

  // ---- Scene 8: Zoya's questions (her lantern now stands on the table)
  { scene: 8, set: K, lantern: "table", cam: [0.35, -1.45, 1.55, -0.05, 0.4, 1.22, 40], min: 4, pose: { zoy: "belt", lyu: "idle" },
    lines: [ZO("Pharmacist. Your father's pension. Who collects it?", "Farmacista. La pensione di vostro padre. Chi la ritira?"), LY("I do.", "Io."), ZO("With whose hand?", "Con la mano di chi?")] },
  { scene: 8, set: K, lantern: "table", cam: cu("lyu", 22, 0.85, 26), min: 4, pose: { lyu: "idle" }, look: { lyu: [[0, "sheet"], [2.6, "zoy"]] }, lines: [LY("His.", "La sua."), ZO("Yours.", "La vostra.")] },
  { scene: 8, set: K, lantern: "table", cam: cu("lyu", 18, 0.9, 28, 0, { d2: 0.72 }), min: 4, pose: { lyu: "idle" }, look: { lyu: [[0, "sheet"], [1.2, "zoy"]] },
    lines: [LY("Mine. For two years. When he can't hold a pen, I hold it for him.", "La mia. Da due anni. Quando lui non può tenere la penna, la tengo io."), LY("Nobody in the district asked me to stop, because nobody in the district has ever been paid by the state on time.", "Nel distretto nessuno mi ha detto di smettere, perché qui lo Stato non ha mai pagato nessuno in tempo.")] },
  { scene: 8, set: K, lantern: "table", cam: [0.1, 2.0, 1.5, 0.05, 0, 1.28, 36], min: 4, pose: { lyu: "table", ole: "raise" },
    lines: [OL("Lyuda.", "Ljuda."), LY("And the sale. The notary's papers. Whose hand is at the bottom?", "E la vendita. Le carte del notaio. Di chi è la mano in fondo?"), OL("That's enough.", "Basta così."), LY("Whose hand, Oleg?", "Di chi è la mano, Oleg?")] },
  { scene: 8, set: K, lantern: "table", cam: cu("ole", 24, 0.95, 28), min: 4, pose: { ole: "idle" }, look: { ole: [[0, "bottle"], [2.0, "lyu"], [6.0, "bottle"]] },
    lines: [OL("Mine. On the notary's copy. I signed the Belyaev name on his authority, which is the same thing.", "Mia. Sulla copia del notaio. Ho firmato Beljaev per conto suo, che è la stessa cosa."), OL("He gave it to me in the autumn.", "Me l'ha data lui, in autunno."), LY("He can't give anything.", "Lui non può dare niente."), OL("He gave it to me with his good hand.", "Me l'ha data con la mano buona.")] },

  // ---- Scene 9: Oleg's figures
  { scene: 9, set: K, lantern: "table", cam: [-1.35, 0.5, 1.55, 0.75, 0.40, 1.3, 36], min: 3, pose: { zoy: "belt", ole: "idle" },
    lines: [ZO("The sawmill. The night of the fire. How many men were on the books?", "La segheria. La notte dell'incendio. Quanti uomini a libro paga?"), OL("Eleven. Two of them drunk, the inspector said.", "Undici. Due ubriachi, ha detto l'ispettore."), ZO("And the watchman?", "E il guardiano?")] },
  { scene: 9, set: K, lantern: "table", cam: cu("ole", -24, 0.95, 28), min: 3, pose: { ole: "raise" }, to: "zoy", look: { ole: [[0, "bottle"], [1.4, "zoy"], [4.6, "bottle"]] },
    lines: [OL("Ruslan Gorbunov. Your husband. He was the watchman.", "Ruslan Gorbunov. Vostro marito. Era lui il guardiano."), ZO("Was he drunk?", "Era ubriaco?"), OL("The report says so.", "Così dice il rapporto.")] },
  { scene: 9, set: K, lantern: "table", cam: cu("zoy", 18, 0.9, 28), min: 3, pose: { zoy: "reach" }, to: "ole", look: { zoy: "ole" },
    lines: [ZO("I didn't ask the report. I asked you.", "Non l'ho chiesto al rapporto. L'ho chiesto a voi."), ZO("Who wrote the figure for the insurance? Who drove the truck to the lake next morning, with the stove-pipe in the back?", "Chi ha scritto la cifra per l'assicurazione? Chi ha portato il camion al lago, la mattina dopo, con il tubo della stufa dietro?"), OL("Nobody drove any truck.", "Nessuno ha portato nessun camion."), ZO("Then the stove-pipe walked.", "Allora il tubo ci è andato a piedi.")] },
  { scene: 9, set: K, lantern: "table", cam: cu("ole", 20, 0.95, 28, 0, { d2: 0.75 }), min: 4, pose: { ole: ["idle", "bow"] }, look: { ole: [[0, "bottle"], [2.4, "zoy"], [8, "bottle"]] },
    lines: [OL("I wrote the figures. Forty-one thousand, for the hut and the stock.", "Le cifre le ho scritte io. Quarantunomila, per la baracca e il legname."), OL("The insurer wanted a cause. There was a list of men who drank on shift. I put him on it.", "L'assicurazione voleva una causa. C'era una lista di chi beveva in servizio. Ce l'ho messo."), ZO("You put him on it.", "Ce l'avete messo.")] },
  { scene: 9, set: K, lantern: "table", cam: [-0.45, 2.3, 1.65, 0.2, -0.05, 1.2, 42], min: 5, pose: { zoy: "belt", ole: "idle", lyu: "idle", tim: "clasp" },
    look: { ole: [[0, "zoy"], [6, "stairs"]], lyu: [[0, "ole"], [6.4, "stairs"]], tim: [[0, "sheet"], [6.2, "stairs"]], zoy: [[0, "ole"], [6.8, "stairs"]] },
    lines: [OL("Papa said we had to put somebody on it.", "Papà ha detto che qualcuno bisognava mettercelo."), ZO("Then ask him.", "Allora chiedetelo a lui.")], sfx: [[7.4, "knock_rail"]] },

  // ---- Scene 10: the father rises
  { scene: 10, set: F, cam: [1.3, -1.45, 1.5, -0.8, 0.35, 1.1, 40], light: "dark", min: 5, pose: { ark: "tap", tim: "idle" }, look: { ark: [[0, "rail"], [3, "tim"]], tim: "ark" },
    move: { tim: [[1.4, 1.9, 0.5, 0, -90], [3.4, -0.10, 0.15, 0, -75]] }, lines: [], sfx: [[0.6, "knock_rail"], [1.2, "knock_rail"], [1.8, "knock_rail"]] },
  { scene: 10, set: F, cam: cu("ark", 22, 0.8, 26), light: "dark", min: 4, cast: { tim: [-0.10, 0.15, 0, -75] }, pose: { ark: "point", tim: "idle" }, look: { ark: [[0, "tim"], [2.6, "door"], [4.8, "tim"]] },
    lines: [TI("Papa. You'll break your neck.", "Papà. Così ti rompi il collo.")] },
  { scene: 10, set: F, cam: cu("tim", -22, 0.95, 28), light: "dark", min: 4, cast: { tim: [-0.10, 0.15, 0, -75] }, look: { tim: [[0, "ark"], [2.0, "door"], [3.4, "ark"]] }, lines: [TI("You want to go down.", "Vuoi scendere.")] },
  { scene: 10, set: F, cam: [2.1, -1.7, 1.5, -0.1, 0.2, 1.05, 42], light: "dark", min: 7, ark: "stand", pose: { ark: "idle", tim: "support" }, look: { ark: "door", tim: "ark" },
    move: { ark: [[0.5, -0.40, 0.25, 0, 80], [7, 0.9, 0.25, 0, 90]], tim: [[0.5, -0.45, 0.72, 0, 75], [7, 0.85, 0.72, 0, 90]] }, sfx: [[1.4, "step"], [2.6, "step"], [3.8, "step"], [5.0, "step"], [6.2, "step"]] },

  // ---- Scene 11: the descent
  { scene: 11, set: K, lantern: "table", cam: { from: [-1.4, 2.0, 1.7, 2.3, 0.5, 1.75, 42], to: [-0.8, 2.2, 1.6, 2.3, 1.4, 1.25, 42] }, light: "stove", min: 11, ark: "stand",
    pose: { ark: "idle", tim: "supportL" }, look: { ark: "ole", tim: "ark" },
    move: { ark: [[0, 2.32, -0.1, 1.44, 0], [0.5, 2.32, -0.1, 1.44, 180], [9.5, 2.32, 2.0, 0.18, 180], [10.5, 2.32, 2.25, 0, 180]], tim: [[0, 2.72, -0.1, 1.44, 180], [0.8, 2.72, -0.1, 1.44, 180], [9.8, 2.72, 1.95, 0.18, 180], [10.8, 2.72, 2.2, 0, 180]] },
    sfx: [[1.4, "step"], [2.7, "step"], [4.0, "step"], [5.3, "step"], [6.6, "step"], [7.9, "step"], [9.2, "step"]] },
  { scene: 11, set: K, lantern: "table", cam: [1.95, 0.32, 1.85, 0.1, 0.18, 1.25, 44], light: "stove", min: 4, pose: { ole: "idle", lyu: "idle", zoy: "belt" }, cast: { ole: [0.84, -0.05, 0, 100], zoy: [0.66, 0.86, 0, 60] }, look: { ole: "stairs", lyu: "stairs", zoy: "stairs" }, sfx: [[1.0, "step"], [2.6, "step"]] },
  { scene: 11, set: K, lantern: "table", cam: [-0.05, -1.5, 1.6, 0.12, 0.9, 1.15, 44], light: "stove", min: 8, poseAt: [4.3, 5.8], ark: "stand", pose: { ark: ["idle", "sheet"], lyu: "idle", ole: "idle", zoy: "belt" },
    move: { ark: [[0, 1.3, 1.7, 0, -70], [3.4, -0.10, 1.05, 0, -60], [4.4, -0.25, 0.56, 0, 0]] }, look: { ark: [[0, "ole"], [2.6, "line12"]], lyu: "ark", ole: "ark", zoy: "ark" }, cast: { zoy: [0.95, 0.95, 0, -50], tim: [1.55, 1.8, 0, -45] },
    sfx: [[0.8, "step"], [1.9, "step"], [3.0, "step"], [4.1, "step"]] },

  // ---- Scene 12: the icon and the confession
  { scene: 12, set: K, lantern: "table", cam: { from: [-0.42, -0.42, 1.32, -0.06, 0.12, 0.80, 36], to: [-0.36, -0.36, 1.18, -0.06, 0.12, 0.80, 34] }, min: 7, ark: "stand", pose: { ark: "sheet" }, look: { ark: "line12" },
    lines: [CAP("12. Icon of Saint Nicholas.", "12. Icona di San Nicola.")], sfx: [[2.0, "stove_pop"]] },
  { scene: 12, set: K, lantern: "table", cam: [1.4, -1.0, 1.72, 1.5, -2.4, 1.74, 27], min: 3.5 },
  { scene: 12, set: K, lantern: "table", cam: cu("ark", 14, 0.85, 26, -0.05), min: 5, ark: "stand", pose: { ark: "sheet" }, look: { ark: [[0, "line12"], [2.4, "ole"]] }, mouth: { ark: 2.4 },
    lines: [TI("He's saying no.", "Sta dicendo di no.")] },
  { scene: 12, set: K, lantern: "table", cam: [0.25, 2.3, 1.75, -0.05, 0, 1.2, 38], min: 5, ark: "stand", pose: { ark: "sheet", lyu: "idle", ole: "idle", tim: "belt" }, cast: { ark: [-0.25, 0.56, 0, 0] },
    look: { ark: "ole", tim: "ark" }, lines: [LY("He's saying it's his.", "Sta dicendo che è sua."), OL("You gave me the house. You gave me the hand.", "Mi hai dato la casa. Mi hai dato la mano.")] },
  { scene: 12, set: K, lantern: "table", cam: cu("ark", 14, 0.76, 25, -0.03, { d2: 0.66 }), min: 7, ark: "stand", pose: { ark: "sheet" }, look: { ark: [[0, "ole"], [3.6, "tim"]] }, lids: { ark: -31 } },
  { scene: 12, set: K, lantern: "table", cam: cu("tim", 16, 0.85, 27), min: 5, pose: { tim: "belt" }, look: { tim: [[0, "ark"], [2.4, "zoy"]] },
    lines: [TI("Ruslan went into the hut for the ledgers. Didn't he.", "Ruslan è entrato nella baracca per i registri. Vero?"), ZO("Say it.", "Ditelo.")] },
  { scene: 12, set: K, lantern: "table", cam: { from: [0.35, 1.75, 1.6, 0.0, -0.6, 1.25, 36], to: [0.2, 1.1, 1.5, 0.0, -0.6, 1.25, 34] }, light: "stove", min: 5, pose: { tim: ["belt", "table"] }, look: { tim: [[0, "zoy"], [4, "sheet"], [9, "zoy"]] },
    lines: [TI("I was twenty-four. Just back from the army. I was on the gate.", "Avevo ventiquattro anni. Appena tornato dal militare. Ero al cancello."), TI("Oleg sent me to the hut with a bottle for the men. I was supposed to stay on the gate.", "Oleg mi ha mandato alla baracca con una bottiglia per gli uomini. Io dovevo stare al cancello.")] },
  { scene: 12, set: K, lantern: "table", cam: cu("tim", -14, 0.85, 28, -0.04, { d2: 0.72 }), light: "stove", min: 5, pose: { tim: "table" }, look: { tim: [[0, "sheet"], [6.5, "zoy"], [10, "sheet"]] },
    lines: [TI("I went in, and I lit a cigarette off the stove, and I went back out.", "Sono entrato, ho acceso una sigaretta alla stufa e sono uscito."), TI("I didn't see the spark land on the ledgers. I didn't look.", "Non ho visto la scintilla cadere sui registri. Non ho guardato."), ZO("Go on.", "Avanti.")] },
  { scene: 12, set: K, lantern: "table", cam: cu("zoy", 10, 0.85, 26), light: "stove", min: 5, pose: { zoy: "belt" }, cast: { tim: [0, -0.70, 0, 180] }, look: { zoy: "tim" },
    lines: [TI("I saw the smoke at the window. I ran, I shouted. Then Oleg came down the road and looked at me.", "Ho visto il fumo alla finestra. Ho corso, ho gridato. Poi Oleg è arrivato dalla strada e mi ha guardato."), TI("He said: you were never here.", "Ha detto: tu qui non ci sei mai stato.")] },
  { scene: 12, set: K, lantern: "table", cam: cu("tim", 12, 0.78, 27, -0.04, { d2: 0.66 }), light: "stove", min: 5, pose: { tim: "table" }, look: { tim: [[0, "zoy"], [4, "sheet"], [8, "zoy"]] },
    lines: [TI("And Ruslan went in. Through the front. For the books. Because the books were what the insurer would want.", "E Ruslan è entrato. Dalla porta davanti. Per i registri. Perché l'assicurazione avrebbe voluto quelli."), TI("And the roof came down.", "Ed è crollato il tetto.")], sfx: [[13, "stove_pop"]] },
  { scene: 12, set: K, lantern: "table", cam: cu("ark", 10, 0.75, 24, -0.04), light: "stove", min: 5, ark: "stand", pose: { ark: "sheet" }, look: { ark: [[0, "tim"], [3.4, "sheet"]] } },
  { scene: 12, set: K, lantern: "table", cam: cu("tim", -18, 0.8, 27), light: "stove", min: 4, pose: { tim: "clasp" }, look: { tim: [[0, "ole"], [4.5, "zoy"]] },
    lines: [TI("Oleg wrote the report. I signed it. It says Ruslan was drinking and went back to his post.", "Oleg ha scritto il rapporto. Io l'ho firmato. Dice che Ruslan beveva ed è tornato al suo posto."), TI("I've said the prayer for it every morning for two years. It doesn't work.", "Ci dico sopra la preghiera ogni mattina, da due anni. Non funziona."), TI("It's not supposed to be a prayer. It's supposed to be the truth.", "Non doveva essere una preghiera. Doveva essere la verità.")] },
  { scene: 12, set: K, lantern: "table", cam: cu("ole", 20, 0.95, 28), light: "stove", min: 4, pose: { ole: "bow" }, look: { ole: "bottle" }, to: "tim", lines: [OL("You're going to say that in front of the court.", "E questo lo dirai davanti al tribunale.")] },
  { scene: 12, set: K, lantern: "table", cam: [-1.05, 1.75, 1.6, 0.3, 0.05, 1.28, 40], light: "stove", min: 4, pose: { tim: "idle", ole: "idle", zoy: "belt" }, look: { tim: "zoy", zoy: "tim", ole: "tim" },
    lines: [TI("I'm going to say it in front of her.", "Lo dico davanti a lei."), OL("She can't pay the rent with it.", "Con quello non ci paga l'affitto."), ZO("No.", "No.")] },

  // ---- Scene 13: Zoya leaves
  { scene: 13, set: K, lantern: "table", cam: [-1.6, 0.75, 1.58, 0.45, 0.05, 1.28, 40], min: 4, pose: { zoy: "paper", tim: "idle" }, look: { zoy: [[0, "down"], [1.0, "tim"]], tim: "zoy" },
    lines: [ZO("Did you think I'd forgive you?", "Pensavate che vi perdonassi?"), TI("No.", "No.")] },
  { scene: 13, set: K, lantern: "table", cam: cu("zoy", 14, 0.85, 27, 0, { d2: 0.72 }), min: 4, pose: { zoy: "belt" }, cast: { tim: [0, -0.70, 0, 180] }, look: { zoy: "tim" },
    lines: [ZO("Good. Because a confession isn't a debt paid. It's a thing said out loud, so you don't carry it alone.", "Bene. Perché una confessione non è un debito pagato. È una cosa detta ad alta voce, per non portarla da soli."), ZO("Now it's on the table with the bottle. Pick it up, or don't. It's still his.", "Adesso è sul tavolo, con la bottiglia. Raccoglietela o no. È sempre sua.")] },
  { scene: 13, set: K, lantern: "table", cam: cu("ole", -18, 0.95, 28), min: 4, pose: { ole: "bow" }, look: { ole: "zoy" }, cast: { zoy: [0.66, 0.86, 0, -38] },
    lines: [ZO("I'll go and tell my son his father wasn't a drunk. I'll tell him you're the one who wrote that he was.", "Vado a dire a mio figlio che suo padre non era un ubriacone. E che a scriverlo siete stato voi.")] },
  { scene: 13, set: K, cam: [0.55, 0.1, 1.5, 1.55, 2.3, 1.3, 38], min: 5, pose: { zoy: "lantern" }, move: { zoy: [[0, 1.45, 1.75, 0, 170], [0.8, 1.55, 2.0, 0, 170], [1.6, 1.55, 2.0, 0, 330]] }, look: { zoy: "lyu" },
    lines: [ZO("Pharmacist.", "Farmacista."), LY("Yes.", "Sì."), ZO("Sign it yourself, next time. Your own name. It'll cost less.", "La prossima volta firmate voi. Col vostro nome. Costerà meno.")], cast: { lyu: [-0.68, 0, 0, 130] }, sfx: [[1.0, "step"]] },
  { scene: 13, set: Y, cam: [-2.4, -2.2, 1.7, 0.3, 2.2, 0.9, 42], light: "night", min: 8, pose: { zoy: "lantern" }, look: { zoy: "front" }, move: { zoy: [[0, -0.6, -1.4, 0, 172], [8, 0.0, 3.2, 0, 175]] }, sfx: [[0.3, "door"], [2.0, "wind"], [5.0, "wind"]] },

  // ---- Scene 14: pre-dawn
  { scene: 14, set: K, cam: { from: [1.3, 2.2, 1.6, -0.2, -0.1, 0.95, 42], to: [0.9, 1.9, 1.5, -0.25, 0.1, 0.95, 38] }, light: "stove", min: 7, ark: "chair", cast: { ark: [-0.25, 0.70, 0, 0], ole: [0.55, -1.95, 0, 180] },
    pose: { ark: "sleep", lyu: "table", ole: "bow" }, look: { lyu: "ark" }, sfx: [[0.8, "stove_pop"], [4.8, "stove_pop"]] },
  { scene: 14, set: K, cam: cu("lyu", 20, 0.9, 28), light: "stove", min: 5, cast: { ark: [-0.25, 0.70, 0, 0] }, ark: "chair", pose: { lyu: "write", ark: "sleep" }, look: { lyu: [[0, "ark"], [2.4, "sheet"]] } },
  { scene: 14, set: K, cam: { from: SHEET_LATE, to: [-0.40, 0, 1.10, -0.13, 0, 0.79, 32] }, light: "stove", min: 8, cast: { ark: [-0.25, 0.70, 0, 0] }, ark: "chair", pose: { lyu: "write", ark: "sleep" }, pov: "lyu", ink: [[1.5, 5.6, "strike"]],
    lines: [CAP("House sold — “Vetluga-Les”.", "Casa venduta — «Vetluga-Les».")] },
  { scene: 14, set: K, cam: [-2.0, -1.85, 1.6, 0.2, -0.75, 1.22, 44], light: "stove", min: 4, cast: { ole: [0.92, -1.55, 0, -70], lyu: [-0.68, 0, 0, 40] }, pose: { ole: "bow", lyu: "idle" }, look: { lyu: "sheet", ole: "window" },
    lines: [OL("The firm will sue.", "La ditta ci farà causa.")] },
  { scene: 14, set: K, cam: cu("lyu", -20, 0.9, 27, 0, { d2: 0.76 }), light: "stove", min: 5, wait: 1.2, cast: { lyu: [-0.68, 0, 0, 40] }, pose: { lyu: "idle" }, look: { lyu: [[0, "sheet"], [1.0, [0.92, -1.55, 1.68]]] },
    lines: [LY("Then they'll have to list me.", "Allora dovranno mettere in elenco anche me.")] },

  // ---- Scene 15: dawn, the gate
  { scene: 15, set: Y, cam: [-2.4, 3.9, 2.0, 0.6, -1.6, 1.1, 40], light: "dawn", min: 6, pose: { tim: "chop" }, sfx: [[2.0, "axe"], [4.4, "wind"]] },
  { scene: 15, set: Y, cam: cu("tim", 20, 1.0, 29), light: "dawn", min: 6, look: { tim: [[0, "sky"], [2.2, "road"], [4.4, "house"]] }, cast: { tim: [1.5, -1.9, 0, 180] } },
  { scene: 15, set: Y, cam: { from: [2.4, 2.6, 1.6, 0.6, -0.8, 1.1, 42], to: [2.0, 2.0, 1.6, 0.0, -1.2, 1.1, 42] }, light: "dawn", min: 9, pose: { tim: "idle" },
    look: { tim: [[0, "road"], [4.2, "house"]] }, move: { tim: [[0.5, 0.9, -1.4, 0, 180], [3.2, 0.3, 0.2, 0, 185], [4.4, 0.3, 0.2, 0, 185], [5.2, 0.3, 0.2, 0, 330], [9, -1.2, -2.2, 0, 330]] }, sfx: [[0.6, "wind"], [6.0, "step"], [7.0, "step"], [8.0, "step"]] },

  // ---- Scene 16: not for sale
  { scene: 16, set: K, cam: { from: SHEET_LATE, to: [-0.46, 0, 1.12, -0.19, 0, 0.79, 34] }, light: "dawn", min: 11, ark: "chair", cast: { ark: [-0.25, 0.70, 0, 0] }, pose: { ark: "sleep" }, ink: [[0, 0, "zoya"]],
    lines: [CAP("Ruslan Gorbunov, night watchman.", "Ruslan Gorbunov, guardiano notturno."), CAP("Not for sale.", "Non in vendita.")] },
  { scene: 16, set: K, cam: cu("tim", -26, 0.95, 29), light: "dawn", min: 6, ark: "chair", cast: { tim: [0.55, 0.72, 0, -20] }, pose: { tim: "idle" }, look: { tim: [[0, "sheet"], [3.4, "ark"]] } },
  { scene: 16, set: K, cam: { from: [0.35, -1.35, 1.45, 0.12, 0.7, 1.24, 42], to: [0.30, -1.15, 1.42, 0.10, 0.7, 1.24, 42] }, light: "dawn", min: 9, ark: "chair", cast: { ark: [-0.25, 0.70, 0, 0], tim: [0.52, 0.78, 0, -12] }, pose: { ark: "sleep", tim: "read" },
    lines: [TI("“Out of the depths...”", "«Dal profondo…»")] },
  { scene: 16, set: K, cam: { from: [0.0, -0.9, 1.6, 0.0, -2.45, 1.55, 40], to: [0.0, -1.3, 1.6, 0.0, -2.45, 1.55, 40] }, light: "dawn", min: 6, sfx: [[1.5, "wind"]] },
];
