import { journeyStops } from '../game/donninoJourney';
import { donninoHints, donninoMemoryLabel } from '../game/donnino';
import { localTime } from '../simulation/Seasons';
import { historicalEras, historyNoteIds } from '../data/historicalEras';
import { epochOrder, isAlternateEpoch } from '../game/epochs';
import { renderJobs } from '../jobs/panels';
import { barStaff, paperHeadline } from '../game/townMemory';
import { profiles, residentActivity } from '../simulation/Residents';
import { renderAtlas } from '../ecology/panels';
import { fairgroundOpen } from '../data/fairground';
import { renderAdventure } from './adventure';
import { renderMail } from './mail';
import { advanceTicket, nextTicket, score, ticketChoices, ticketGoal, ticketLabels, ticketNote } from '../game/ticket';
import { routine, appointment, dayMinute } from '../entities/NPC';
import { cabinets } from '../gameplay/MinigameSystem';
import { townEvent } from '../game/townEvents';
import { narrativeDate, nextAnnualEvents } from '../simulation/AnnualCalendar';
import { NPCS } from '../data/town';
import { calendar, memories, modes, schedule, sounds } from '../game/life';
import { clues, friendship, postcards, visitors, weatherLabel } from '../game/stories';
import type { GameState } from '../core/GameState';
import { formatLapTime } from '../game/race';

export function renderNotes(root: HTMLElement, state: GameState, track: () => void) {
  const l = state.life,
    i = state.settings.lang === 'it' ? 0 : 1,
    c = calendar(state.elapsed, l.offset);
  const t = (it: string, en: string) => (i ? en : it);
  const mailOpen = root.querySelector<HTMLDetailsElement>('.town-mail')?.open;
  root.replaceChildren();
  const line = (text: string, parent: HTMLElement = root) => {
    const p = document.createElement('p');
    p.textContent = text;
    parent.append(p);
  };
  const section = (name: string) => {
    const d = document.createElement('details'),
      h = document.createElement('summary');
    h.textContent = name;
    d.append(h);
    root.append(d);
    return d;
  };
  line(narrativeDate(c.day, state.settings.lang) + ' · ' + weatherLabel(l, state.elapsed, i,localTime(state).weather));
  const { event, phase, seen } = townEvent(state);
  line(l.metCat
    ? t('Rame · Dopo una carezza ti segue a piedi per tre minuti.', 'Copper · Pet him to take a three-minute walk together.')
    : t('Cerca il gatto rosso vicino ad Ada in Piazza Duomo, dalle 7 alle 21 quando non piove.', 'Look for the ginger cat near Ada in Cathedral Square from 7 to 21 in dry weather.'));
  if(c.season===2||c.season===3){
    const k=l.keepsakes;
    line(t('Piazza Duomo · Castagne ','Cathedral Square · Chestnuts ')+k.nuts.length+'/5 · '+
      (c.season===2?t('Raccogline tre per la sciarpa del mercatino invernale.','Gather three for a winter market scarf.'):
        t('Pupazzo ','Snowman ')+k.layers+'/3 · '+(k.scarf?t('Sciarpa ottenuta','Scarf earned'):t('Mercatino 08–22','Market 08–22'))));
  }
  const neighbors=section(t('Vita di quartiere','Around the neighbourhood'));
  for(const person of l.residents.people){
    const profile=profiles.find(p=>p.id===person.id);
    if(profile) line(profile.name+' · '+residentActivity(person)[state.settings.lang],neighbors);
  }
  const donnino = section(t('San Donnino · La memoria del Duomo', 'Saint Donnino · Memory of the cathedral'));
  line(donninoHints[l.donnino.stage][state.settings.lang], donnino);
  if (l.donnino.memory) line(donninoMemoryLabel(l.donnino.memory, state.settings.lang), donnino);
  const journey=section(t('Sulle tracce di San Donnino','In Saint Donnino’s footsteps'));
  const progress=l.donninoJourney;
  line(t('Specchio temporale → San Donnino. Tappe ','Time mirror → Saint Donnino. Stops ')+progress.stage+'/'+journeyStops.length,journey);
  if(progress.stage<journeyStops.length) line(journeyStops[progress.stage].hint[state.settings.lang],journey);
  for(const stop of journeyStops.slice(0,progress.stage)) line(stop.title[state.settings.lang],journey);
  if(progress.memory) line(progress.memory==='arte'?t('Ricordo: la pietra scolpita','Memory: carved stone'):t('Ricordo: il cammino','Memory: the journey'),journey);
  if(progress.stage===5) line(l.donninoMiracle
    ? t('Il miracolo dello Stirone · Episodio completato. Puoi rivederlo presso il ponte.','The miracle of the Stirone · Episode complete. Revisit it by the bridge.')
    : t('Nuovo episodio · Cerca il cerchio azzurro vicino al ponte sullo Stirone.','New episode · Find the blue circle near the Stirone bridge.'),journey);
  renderJobs(root,state,track);
  renderAtlas(root,l.ecology,state.settings.lang,track);
  renderAdventure(root,state,track);
  const received = Object.values(l.mailbox).filter(stage => stage === 'sent').length;
  const post = section(t('Posta del borgo', 'Town mail') + ' · ' + received + ' ✉');
  post.className = 'town-mail';
  post.open = mailOpen ?? Object.values(l.mailbox).some(stage => stage !== 'sent');
  renderMail(post, l, state.settings.lang, track);
  const story = section(t('Le 18:42 · Il biglietto di domani', '18:42 · Tomorrow’s ticket'));
  story.open = l.ticket !== 'hidden' || !!ticketGoal(l);
  line(ticketNote(l.ticket, state.settings.lang), story);
  const option = (text: string, action: () => void) => {
    const button = document.createElement('button');
    button.className = 'borgo-chip';
    button.textContent = text;
    button.onclick = () => { action(); track(); };
    story.append(button);
  };
  if (l.ticket === 'ticket') {
    line(t('Quattro note sul biglietto. Provale al pianoforte del Magnani, partendo dal Do più alto.',
      'Four notes on the ticket. Try the Magnani piano, starting on high C.') + ' ♫ ' + score(state.settings.lang), story);
  }
  if (ticketGoal({ ticket: l.ticket, tracked: 'ticket' })) {
    const follow = (id: 'ticket' | 'encore', label: string) => {
      option(l.tracked === id ? t('Smetti di seguire', 'Stop tracking') + ' · ' + label : label, () => {
        l.task = null;
        l.tracked = l.tracked === id ? null : id;
      });
    };
    follow('ticket', l.ticket === 'ticket' || l.ticket === 'echo'
      ? t('Torna a casa', 'Track home') : t('Segui le 18:42', 'Track the 18:42'));
    if (l.ticket === 'ticket') follow('encore', t('Segui la musica', 'Track the music'));
  }
  if (state.interior === 'casa') {
    for (const ending of ticketChoices) {
      if (nextTicket(l.ticket, ending)) {
        option(ticketLabels[ending][state.settings.lang], () => advanceTicket(l, ending));
      }
    }
  }
  const agenda = section(t('Calendario del borgo', 'Town calendar'));
  agenda.open = true;
  const time = (hour: number) => String(hour).padStart(2, '0') + ':00';
  line(event.date[state.settings.lang] + ' · ' + event.name[state.settings.lang] + ' · ' + event.place[state.settings.lang] +
    ' · ' + time(event.start) + '–' + time(event.end), agenda);
  if (seen) line(event.scene[state.settings.lang], agenda);
  else if (phase === 'live') line(t('In corso. Avvicinati a piedi.', 'Happening now. Approach on foot.'), agenda);
  for (const { event: future } of nextAnnualEvents(c.day, c.hour, 12)) {
    if (future.id === event.id) continue;
    line(future.date[state.settings.lang] + ' · ' + future.name[state.settings.lang] + ' · ' +
      future.place[state.settings.lang] + ' · ' + time(future.start) + '–' + time(future.end), agenda);
  }
  if (fairgroundOpen(c.day,c.hour)) {
    const b=document.createElement('button');b.className='borgo-chip';
    b.textContent=l.tracked==='fairground'?t('Smetti di seguire il luna park','Stop tracking the fairground'):
      t('Segui il luna park in via Emanuelli','Track the Via Emanuelli fairground');
    b.onclick=()=>{l.task=null;l.tracked=l.tracked==='fairground'?null:'fairground';track();};
    agenda.append(b);
  }
  if (cabinets.some(({ id }) => l.arcadeBest[id] !== undefined)) {
    const arcade = section(t('Record della sala giochi', 'Arcade records'));
    for (const cabinet of cabinets) {
      const best = l.arcadeBest[cabinet.id];
      if (best !== undefined) line(cabinet.name[state.settings.lang] + ' · ' + best, arcade);
    }
  }
  if (['ready', 'active'].includes(state.festival.phase)) {
    const b = document.createElement('button');
    b.className = 'borgo-chip';
    b.textContent = t('Segui la festa', 'Track festival');
    b.onclick = () => {
      l.task = null;
      l.tracked = 'festival';
      track();
    };
    root.append(b);
  }
  if (state.quests.bread === 'active' && l.breadAt !== null)
    line(
      t('Pane caldo ancora per ', 'Warm bread for ') +
        Math.max(0, Math.ceil(150 - state.elapsed + l.breadAt)) +
        ' s'
    );
  if (state.quests.bread === 'done')
    line(
      l.warm
        ? t('Ada ricorda il pane caldo.', 'Ada remembers the warm bread.')
        : t('Il pane freddo è diventato bruschetta.', 'The cold bread became bruschetta.')
    );
  const personal = section(t('Il paese si ricorda di te', 'The town remembers you'));
  const memory = l.townMemory;
  const ballHints = {
    unmet: t('Luca gioca in piazza dal pomeriggio. Fermati a parlare con lui.', 'Luca plays in the square in the afternoon. Stop for a chat.'),
    search: t('Il pallone di Luca è vicino ai portici di Piazza Duomo.', 'Luca’s ball is near the Cathedral Square arcades.'),
    carrying: t('Riporta il pallone a Luca in piazza.', 'Bring the ball back to Luca in the square.'),
    returned: t('Luca ricorda che gli hai ritrovato il pallone.', 'Luca remembers you found his ball.')
  };
  line(ballHints[memory.ball], personal);
  line(t('Incontri ricordati · ', 'People who remember you · ') + Object.keys(memory.people).length, personal);
  line(t('Nina vende il giornale alla piccola edicola tra Piazza Duomo e Via Emilia.',
    'Nina sells papers at the small newsstand between Cathedral Square and Via Emilia.'), personal);
  for (const [key, encounter] of Object.entries(memory.people)) {
    const [kind, id] = key.split(':');
    const name = kind === 'resident' ? profiles.find(p => p.id === id)?.name :
      kind === 'staff' ? (id === 'edicola' ? 'Nina' : id === 'giacomazzi' ? 'Forno Giacomazzi' : barStaff[id]?.name) :
      id[0].toUpperCase() + id.slice(1);
    if (name) line(name + ' · ' + encounter.days + t(' giorni di incontri', ' days of encounters'), personal);
  }
  for (const [id, orders] of Object.entries(memory.orders)) {
    if (orders.length) line(id[0].toUpperCase() + id.slice(1) + ' · ' +
      t('Ordini ricordati in ', 'Orders remembered across ') + orders.length + t(' giorni', ' days'), personal);
  }
  if (memory.breadGifts.length) line(t('Pani regalati dal forno · ', 'Loaves gifted by the bakery · ') + memory.breadGifts.length, personal);
  if (memory.paperDays.length) {
    line(t('Giornali conservati', 'Saved newspapers'), personal);
    for (const day of [...memory.paperDays].reverse()) {
      line(t('Giorno ', 'Day ') + (day + 1) + ' · ' + paperHeadline(day)[state.settings.lang], personal);
    }
  }
  const people = section(t('Volti del borgo', 'Faces of the town'));
  line(
    t(
      'Parla con ciascuno ogni giorno. Le stelle aprono confidenze.',
      'Talk daily. Stars unlock confidences.'
    ),
    people
  );
  if (['locked', 'ready'].includes(state.festival.phase)) {
    line(t('Incontri al Duomo, obelisco e teatro alle 09:38, 17:38 e 22:38. Alle 13:16 solo all’obelisco.',
      'Meetings at the cathedral, obelisk and theatre at 09:38, 17:38 and 22:38. At 13:16 only at the obelisk.'), people);
  }
  const topics = {
    cat: t('Rame', 'Copper'), bread: t('Pane caldo', 'Warm bread'),
    train: t('Aiuto in stazione', 'Station help'), bike: t('Bici rossa', 'Red bike'),
    song: t('La quinta nota', 'The fifth note')
  };
  for (const key of Object.keys(topics) as (keyof typeof topics)[]) {
    const news = l.social.news[key];
    if (news) line(topics[key] + t(' · Lo sanno in ', ' · Word has reached ') +
      news.known.length + '/' + NPCS.length, people);
  }
  const spots = i
    ? ['Cathedral', 'Market', 'Theatre', 'Bell tower', 'Obelisk', 'Verdi', 'Station']
    : ['Duomo', 'Mercato', 'Teatro', 'Campanile', 'Obelisco', 'Verdi', 'Stazione'];
  const minute = dayMinute(state.elapsed, l.offset);
  const title = (id: string) => id[0].toUpperCase() + id.slice(1);
  for (const n of NPCS) {
    const meeting = appointment(n.id, minute);
    const hearts = friendship(state, n.id);
    const where = ['done', 'active', 'procession'].includes(state.festival.phase)
      ? t('Festa', 'Feast')
      : meeting ? spots[meeting.place] + t(' con ', ' with ') + title(meeting.host === n.id ? meeting.guest : meeting.host)
      : routine(n, minute).walking ? t('In cammino · vedi mappa', 'Walking · see map')
      : spots[NPCS.indexOf(schedule(n, c.hour))];
    line(
      title(n.id) +
        '  ' +
        '★'.repeat(hearts) +
        '☆'.repeat(5 - hearts) +
        ' · ' +
        where,
      people
    );
  }
  const stories = section(t('Storie da seguire', 'Local stories'));
  line(
    l.bicycle === 4
      ? t('La bici rossa · Ada e suo padre', 'Red bike · Ada and her father')
      : t(
          'Tra le 17 e le 20 cerca una bici rossa in Piazza Duomo. Seguila verso la Porta.',
          'Find a red bicycle near the cathedral between 17 and 20. Follow it to the gate.'
        ) +
          ' ' +
          l.bicycle +
          '/4',
    stories
  );
  line(
    l.helped === 5
      ? t('Tutti i viaggiatori hanno trovato la loro strada.', 'All travellers have found their way.')
      : l.visitor
        ? visitors[l.visitor - 1][i]
        : t(
            'Alle 18.42 e agli altri arrivi aspetta al binario per aiutare un viaggiatore.',
            'Wait on the platform for the 18.42 or any other arrival to help a traveller.'
          ) +
          ' ' +
          l.helped +
          '/5',
    stories
  );
  line(
    state.tiles.length === 12
      ? clues[l.mystery][i]
      : t('Raccogli 12 tessere per scoprire un segreto.', 'Collect 12 tiles to uncover a secret.'),
    stories
  );
  const cards = section(t('Ieri e oggi', 'Then and now') + ' · ' + l.memories.length + '/3');
  line(
    t(
      'Ai treppiedi del Duomo, Teatro e Piazza Garibaldi, ruota la vista fino a ◆ e scatta. La prima memoria sblocca il volo nella Passeggiata.',
      'At the cathedral, theatre and Garibaldi tripods, rotate to ◆ and shoot. The first memory unlocks flight in Walk mode.'
    ),
    cards
  );
  memories.forEach((m, j) => {
    if (l.memories.includes(m)) line(postcards[j][i], cards);
  });
  const history=section(t('Taccuino delle epoche','Era journal')+' · '+l.historyRead.length+'/'+historyNoteIds.length);
  line(t('Esplora i punti dorati negli scenari dello Specchio temporale.',
    'Explore the golden markers in the Time Mirror scenes.'),history);
  for(const epoch of epochOrder){
    if(!isAlternateEpoch(epoch))continue;
    historicalEras[epoch].notes.forEach((note,index)=>{
      if(l.historyRead.includes(epoch+'-'+index))line(historicalEras[epoch].name[state.settings.lang]+' · '+note.title[state.settings.lang]+' — '+note.text[state.settings.lang],history);
    });
  }
  const audio = section(t('La città sonora', 'Sound walk') + ' · ' + l.sounds.length + '/7');
  const names = i
    ? ['Bell', 'Train', 'Stirone', 'Coffee', 'Bike bell', 'Steps', 'Music']
    : ['Campana', 'Treno', 'Stirone', 'Caffè', 'Campanello bici', 'Passi', 'Musica'];
  sounds.forEach((s, j) => line((l.sounds.includes(s) ? '♪ ' : '○ ') + names[j], audio));
  const laps = section(t('Giro del Centro', 'Centre circuit'));
  line(
    t(
      'Parti dalla bandiera di Piazza Garibaldi con il mezzo scelto. Cambiare mezzo annulla il giro. In volo segui le quote.',
      'Start at the flag in Garibaldi Square in your chosen mode. Switching cancels the lap. Match the altitude in flight.'
    ),
    laps
  );
  modes.forEach((m, j) =>
    line(
      (i ? ['Foot', 'Bike', 'Car', 'Flight'] : ['Piedi', 'Bici', 'Auto', 'Volo'])[j] +
        ' · ' +
        (l.races[m] ? formatLapTime(l.races[m]!.time) : '—'),
      laps
    )
  );
}
