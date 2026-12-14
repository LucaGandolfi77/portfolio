import { renderAdventure } from './adventure';
import { renderMail } from './mail';
import { advanceTicket, nextTicket, score, ticketChoices, ticketGoal, ticketLabels, ticketNote } from '../game/ticket';
import { routine, appointment, dayMinute } from '../entities/NPC';
import { cabinets } from '../gameplay/MinigameSystem';
import { townEvent } from '../game/townEvents';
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
  line(t('Giorno ', 'Day ') + (c.day + 1) + ' · ' + weatherLabel(l, state.elapsed, i));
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
  line(event.name[state.settings.lang] + ' · ' + event.place[state.settings.lang] +
    ' · ' + time(event.start) + '–' + time(event.end), agenda);
  if (seen) line(event.scene[state.settings.lang], agenda);
  else if (phase === 'live') line(t('In corso. Avvicinati a piedi.', 'Happening now. Approach on foot.'), agenda);
  else if (phase === 'over') line(t('Concluso per oggi.', 'Over for today.'), agenda);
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
