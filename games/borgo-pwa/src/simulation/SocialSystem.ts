import { mail, openMail } from '../game/mail';
import { NPCS } from '../data/town';
import type { NpcId, Localized } from '../data/types';
import { topics, type Topic } from '../game/memories';
import { meetings } from '../entities/NPC';
import type { GameState } from '../core/GameState';

const witnesses: Record<Topic, NpcId> = {
  cat: 'ada',
  bread: 'lidia',
  train: 'sara',
  bike: 'ada',
  song: 'nino'
};

function happened(s: GameState, topic: Topic) {
  switch (topic) {
    case 'cat':
      return s.life.metCat;
    case 'bread':
      return s.life.warm;
    case 'train':
      return s.life.helped > 0;
    case 'bike':
      return s.life.bicycle === 4;
    case 'song':
      return s.life.ticket === 'broadcast';
  }
}

export function followingRoutine(s: GameState) {
  return s.festival.phase === 'locked' || s.festival.phase === 'ready';
}

export function updateMemories(s: GameState) {
  const memory = s.life.social;
  const now = Math.floor(1020 + s.elapsed + s.life.offset);
  const last = memory.minute ?? now;
  const routine = followingRoutine(s);
  for (const topic of topics) {
    if (!happened(s, topic)) {
      delete memory.news[topic];
      continue;
    }
    const isNew = !memory.news[topic];
    const news = (memory.news[topic] ??= { known: [witnesses[topic]], told: [] });
    const known = news.known;
    if (known.length === NPCS.length) continue;
    if (!routine || topic === 'song') {
      // The festival brings everyone together. The radio reaches the whole town.
      news.known = NPCS.map((n) => n.id);
    } else if (!isNew && now > last) {
      // A repeated daily graph can add at most six new listeners. Bound imported time jumps.
      const firstDay = Math.max(Math.floor(last / 1440), Math.floor(now / 1440) - NPCS.length);
      for (let day = firstDay; day <= Math.floor(now / 1440); day++) {
        for (const m of meetings) {
          if (day * 1440 + m.start > now || day * 1440 + m.end <= last) continue;
          if (known.includes(m.host) === known.includes(m.guest)) continue;
          known.push(known.includes(m.host) ? m.guest : m.host);
        }
      }
    }
  }
  memory.minute = now;
}

const replies: Record<Topic, Localized> = {
  cat: {
    it: 'Rame ti segue ancora? Di solito per convincerlo a fare due passi serve una sardina.',
    en: 'Is Copper still following you? It usually takes a sardine to get him moving.'
  },
  bread: {
    it: 'Dicono che il tuo pane fosse ancora caldo. Al Magnani hanno seguito il profumo fino in platea.',
    en: 'Your bread was still warm. They followed the smell all the way to the stalls at the Magnani.'
  },
  train: {
    it: 'Una persona che hai aiutato in stazione ha chiesto come si scrive il tuo nome. Credo voglia mandarti una cartolina.',
    en: 'Someone you helped at the station asked how to spell your name. I think a postcard is coming.'
  },
  bike: {
    it: 'Da quando hai ritrovato la bici rossa, Ada canticchia mentre impasta. Non lo faceva da anni.',
    en: 'Since you found the red bike, Ada hums while kneading dough. She hasn’t done that for years.'
  },
  song: {
    it: 'Ho sentito il tuo pezzo alla radio. La quinta nota l’ha cantata tutto il vicolo.',
    en: 'I heard your tune on the radio. Everyone in the alley sang the fifth note.'
  }
};

export function hearTownRumour(s: GameState, listener: NpcId): Localized | undefined {
  updateMemories(s);
  for (const topic of topics) {
    const news = s.life.social.news[topic];
    if (!news?.known.includes(listener) || news.told.includes(listener)) continue;
    news.told.push(listener);
    if (openMail(s.life, topic)) {
      const hint = mail[topic].hint;
      return { it: replies[topic].it + ' ' + hint.it, en: replies[topic].en + ' ' + hint.en };
    }
    return replies[topic];
  }
}

const chats: Record<number, [Localized, Localized]> = {
  0: [
    { it: 'Perché il gatto dorme sotto le campane?', en: 'Why does the cat sleep under the bells?' },
    {
      it: 'Ha capito che prima di pranzo suonano dodici volte.',
      en: 'He knows they ring twelve times before lunch.'
    }
  ],
  4: [
    {
      it: 'Hai mai visto l’ombra dell’obelisco a mezzogiorno?',
      en: 'Seen the obelisk’s shadow at noon?'
    },
    {
      it: 'Sì. È l’unica che non fa la fila al bar.',
      en: 'Yes. It’s the only one that skips the café queue.'
    }
  ],
  2: [
    {
      it: 'Ieri al teatro qualcuno applaudiva a sala vuota.',
      en: 'Someone clapped in the empty theatre yesterday.'
    },
    {
      it: 'Ero io. Provavo il finale dalla platea.',
      en: 'That was me. Rehearsing the ending from the stalls.'
    }
  ]
};

export function nearbyChat(s: GameState, player: { x: number; z: number }) {
  if (!followingRoutine(s)) return;
  const total = Math.floor(1020 + s.elapsed + s.life.offset);
  const minute = total % 1440;
  const m = meetings.find(
    (m) =>
      minute >= m.start && minute < m.end && Math.hypot(m.seat.x - player.x, m.seat.z - player.z) < 10
  );
  if (!m) return;
  const lang = s.settings.lang;
  const names = [m.guest, m.host].map((id) => id[0].toUpperCase() + id.slice(1));
  const common = topics.filter((topic) => {
    const news = s.life.social.news[topic];
    return news?.known.includes(m.host) && news.known.includes(m.guest);
  });
  const shared = common.find(topic => !s.life.mailbox[topic]) ?? common[0];
  const lines = shared
    ? [
        replies[shared],
        {
          it: 'Questa me la segno. La racconto al prossimo giro.',
          en: 'I’ll remember that one for my next round.'
        }
      ]
    : chats[m.place];
  return {
    topic: shared,
    key: Math.floor(total / 1440) + '-' + m.start + '-' + m.place,
    lines: lines.map((line, i) => names[i] + ' · ' + line[lang])
  };
}
