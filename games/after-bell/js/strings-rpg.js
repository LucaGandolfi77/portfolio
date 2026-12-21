/* Strings for exploration, battle and the Remix Booth. Merged into the main dictionary at import time.
   Skill and Echo names are proper names: they stay English in both languages. */
import { DICT, t } from './strings.js';

const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v)) merge(a[k] = a[k] || {}, v); else a[k] = v; } };
const SK = { redink: 'Red Ink', lastcall: 'Last Call', coldshoulder: 'Cold Shoulder', freezerburn: 'Freezer Burn', coldfront: 'Cold Front', snackbreak: 'Snack Break', secondwind: 'Second Wind', braceup: 'Brace Up', hustleup: 'Hustle Up', psycheout: 'Psych Out', slowclap: 'Slow Clap', rallycry: 'Rally Cry', whistleblast: 'Whistle Blast', foulcall: 'Foul Call', clockout: 'Clock Out', timeout: 'Time Out', trayflip: 'Tray Flip', foodfight: 'Food Fight', sitelsewhere: 'Sit Elsewhere', gravyflood: 'Gravy Flood', highnote: 'High Note', stagefright: 'Stage Fright', floodlights: 'Floodlights', marchingdrums: 'Marching Drums', finalwhistle: 'Final Whistle', bodycheck: 'Body Check', dogpile: 'Dog Pile', drumline: 'Drum Line' };
const SPN = { final_draft: 'The Final Draft', deep_end: 'The Deep End', blank_canvas: 'The Blank Canvas', last_bell: 'The Last Bell', sir_rally: 'Sir Rally', bigman: 'The Big Man', diva: 'The Diva', table_king: 'Table King', overtime: 'Overtime' };
const title = (id) => id.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
export const skillName = (id) => SK[id] || title(id);
export const spName = (id) => SPN[id] || title(id);

const en = {
  pn: { active_hint: 'Up to four fight at once. Everyone gets XP; the bench gets half.', pw: 'POW', wi: 'WIT', gr: 'GRD', sd: 'SPD', full: 'The squad is full (4).', in: 'In the squad', out: 'On the bench', prop: 'Choose a prop', gear: 'Accessory', nogear: 'Nothing', remix: 'Remix Booth', echo_hint: 'Echoes: {n}/{max}. Equip one to your character.', weak: 'Weak', equip: 'Equip', remix_need: 'You need two spare Echoes.', remix_a: 'First Echo', remix_b: 'Second Echo', inherit: 'inherits', remixed: 'Remixed into {name}!' },
  b: {
    hype: 'HYPE', weakhit: 'WEAK!', weak: 'Weakness', frozen: 'Froze up!', miss: 'MISS', null: 'NULL', repel: 'REPEL', drain: 'DRAIN', endure: 'HANGS ON', down: 'FUMBLED', encore: 'ENCORE!', pass: 'PASS THE BALL!', pass_in: 'Hustle +{n}%',
    revive: 'BACK UP', cure: 'CURED', stat: { atk: 'Power', def: 'Guard', spd: 'Speed' }, ail: { dizzy: 'Dizzy', scared: 'Scared', mute: 'Mute' }, scanned: 'SCANNED', hailmary: 'HAIL MARY!', showtime: 'SHOWTIME!', newweak: 'NEW WEAKNESS',
    recruit: '{name} signed your yearbook!', gift_item: 'Got {name}!', gift_money: 'Got ${n}!', flee: 'Ran off', angry: 'Not interested', notalk: 'No Pep Talk for this one.', norun: 'Cannot get away!', escaped: 'Got away safely!',
    attack: 'Attack', skill: 'Skill', talk: 'Pep Talk', item: 'Item', guard: 'Guard', run: 'Run', all: 'all', noskills: 'No skills yet.', noitems: 'Nothing to use.', holdup: 'Everybody is down! HAIL MARY, or try a Pep Talk.',
    p: { late: 'It showed up late for something.', lonely: 'It looks lonely.', scared: 'It is trembling.', proud: 'It is strutting around.', tired: 'It looks exhausted.', lost: 'It looks lost.' },
    ambush_p: 'AMBUSH!', ambush_e: 'CAUGHT!', boss: 'BOSS', fight: 'RERUN!', victory: 'Victory', defeat: 'Fumbled...', xp: 'XP', learned: 'learned', signed: '{name} signed the yearbook',
  },
  xp: { coach_t: 'The Afterhours', coach_touch: 'Drag the stick to move (push it all the way to run). Red Reruns patrol: sneak up behind one for an ambush. The yellow button opens chests, safe rooms and stairs.', coach_keys: 'WASD or arrows to move, Shift runs, C sneaks. Red Reruns patrol: sneak up behind one for an ambush. E or Space opens chests, safe rooms and stairs. Esc pauses.', coach_ok: 'Got it', alert: 'Alert', crouch: 'Sneak', ambush: 'AMBUSH', safe: 'SAFE ROOM', stairs: 'STAIRS', boss: 'BOSS DOOR', chest: 'OPEN', hidden: 'Hidden', careful: 'Careful...', exit: 'EXIT' },
  fl: { safe: 'Safe room', heal: 'Rest (heal everyone)', save: 'Save', party: 'Party', leave: 'Leave the Afterhours', go: 'Keep going', rested: 'Everyone feels better.', stairs: 'Go up to the next floor?', yes: 'Go', boss: 'Open the door?', pause: 'Paused', resume: 'Resume', items: 'Items', status: 'Status', chestget: 'Found', locked: 'It is locked...', wipe: 'Your party was fumbled.', wipe_t: 'The Afterhours chews you up. Load your last save and try again.', clear: 'Floor cleared', cleared: 'The Afterhours closes. Back to class.', useitem: 'Use on whom?' },
  over: { wipe: 'Fumbled', wipe_t: 'Everyone went down in the Afterhours.' },
};
const it = {
  pn: { active_hint: 'In quattro combattono insieme. Tutti guadagnano XP; chi è in panchina la metà.', pw: 'FOR', wi: 'ING', gr: 'DIF', sd: 'VEL', full: 'La squadra è piena (4).', in: 'In squadra', out: 'In panchina', prop: 'Scegli un attrezzo', gear: 'Accessorio', nogear: 'Niente', remix: 'Cabina Remix', echo_hint: 'Echi: {n}/{max}. Equipaggiane uno al tuo personaggio.', weak: 'Debole', equip: 'Equipaggia', remix_need: 'Servono due Echi di scorta.', remix_a: 'Primo Eco', remix_b: 'Secondo Eco', inherit: 'eredita', remixed: 'Remix riuscito: {name}!' },
  b: {
    hype: 'CARICA', weakhit: 'DEBOLE!', weak: 'Debolezza', frozen: 'Paralizzato!', miss: 'MANCATO', null: 'NULLO', repel: 'RIFLESSO', drain: 'ASSORBE', endure: 'RESISTE', down: 'IN FUMBLE', encore: 'ANCORA!', pass: 'PASSA LA PALLA!', pass_in: 'Slancio +{n}%',
    revive: 'IN PIEDI', cure: 'GUARITO', stat: { atk: 'Forza', def: 'Difesa', spd: 'Velocità' }, ail: { dizzy: 'Stordito', scared: 'Spaventato', mute: 'Muto' }, scanned: 'ANALIZZATO', hailmary: 'HAIL MARY!', showtime: 'SHOWTIME!', newweak: 'NUOVA DEBOLEZZA',
    recruit: '{name} ha firmato il tuo annuario!', gift_item: 'Ricevuto: {name}!', gift_money: 'Ricevuti ${n}!', flee: 'Scappa via', angry: 'Non gli interessa', notalk: 'Questo non ascolta incoraggiamenti.', norun: 'Non si scappa!', escaped: 'Fuga riuscita!',
    attack: 'Attacco', skill: 'Abilità', talk: 'Incoraggia', item: 'Oggetto', guard: 'Difesa', run: 'Fuga', all: 'tutti', noskills: 'Ancora nessuna abilità.', noitems: 'Niente da usare.', holdup: 'Sono tutti a terra! HAIL MARY, oppure prova a parlarci.',
    p: { late: 'È arrivato in ritardo a qualcosa.', lonely: 'Sembra solo.', scared: 'Sta tremando.', proud: 'Si pavoneggia.', tired: 'Sembra esausto.', lost: 'Sembra perso.' },
    ambush_p: 'IMBOSCATA!', ambush_e: 'SCOPERTO!', boss: 'BOSS', fight: 'RIPETIZIONE!', victory: 'Vittoria', defeat: 'Fumble...', xp: 'XP', learned: 'impara', signed: '{name} ha firmato l\'annuario',
  },
  xp: { coach_t: 'L\'Afterhours', coach_touch: 'Trascina lo stick per muoverti (spingilo fino in fondo per correre). I Rerun rossi fanno la ronda: arriva alle spalle di uno per un\'imboscata. Il pulsante giallo apre forzieri, stanze sicure e scale.', coach_keys: 'WASD o frecce per muoverti, Shift corri, C ti accovacci. I Rerun rossi fanno la ronda: arriva alle spalle di uno per un\'imboscata. E o Spazio apre forzieri, stanze sicure e scale. Esc mette in pausa.', coach_ok: 'Ho capito', alert: 'Allarme', crouch: 'Furtivo', ambush: 'IMBOSCATA', safe: 'STANZA SICURA', stairs: 'SCALE', boss: 'PORTA DEL BOSS', chest: 'APRI', hidden: 'Nascosto', careful: 'Attenzione...', exit: 'USCITA' },
  fl: { safe: 'Stanza sicura', heal: 'Riposa (cura tutti)', save: 'Salva', party: 'Squadra', leave: 'Esci dall\'Afterhours', go: 'Continua', rested: 'Tutti si sentono meglio.', stairs: 'Salire al piano successivo?', yes: 'Vai', boss: 'Aprire la porta?', pause: 'Pausa', resume: 'Riprendi', items: 'Oggetti', status: 'Stato', chestget: 'Trovato', locked: 'È chiuso a chiave...', wipe: 'La squadra è andata a terra.', wipe_t: 'L\'Afterhours ti ha masticato. Carica l\'ultimo salvataggio e riprova.', clear: 'Piano completato', cleared: 'L\'Afterhours si chiude. Si torna a lezione.', useitem: 'Su chi?' },
  over: { wipe: 'Fumble', wipe_t: 'Siete andati tutti a terra nell\'Afterhours.' },
};
merge(DICT.en, en); merge(DICT.it, it);
export { t };
