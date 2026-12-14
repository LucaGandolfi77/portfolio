import type { Life } from './life';
import { topics, type Topic } from './memories';
import type { Localized, NpcId } from '../data/types';
import type { InteriorId } from '../data/interiors';

type Letter = {
  title: Localized;
  activity: string;
  place: InteriorId;
  hint: Localized;
  found: Localized;
  recipient: NpcId;
  message: Localized;
};
export const mail: Record<Topic, Letter> = {
  cat: {
    title: { it: 'Il tasto di Rame', en: 'Copper’s key' },
    activity: 'duomo-organ',
    place: 'duomo',
    recipient: 'nino',
    hint: {
      it: 'Rame entra in Duomo e si siede sempre sotto la stessa canna. Ascolta l’organo.',
      en: 'Copper always sits under the same pipe in the cathedral. Play the organ.'
    },
    found: {
      it: 'Una zampata sullo spartito indica un Fa. Mostrala a Nino.',
      en: 'A paw print marks an F on the score. Show it to Nino.'
    },
    message: {
      it: 'È la nota che uso per chiamarlo a cena. Da quando ha imparato a suonarla da solo, mangia quattro volte al giorno.',
      en: 'That’s the note I use to call him for dinner. Since he learnt to play it himself, he eats four times a day.'
    }
  },
  bread: {
    title: { it: 'Posto numero quattro', en: 'Seat number four' },
    activity: 'teatro-overture',
    place: 'teatro',
    recipient: 'lidia',
    hint: {
      it: 'Nel sacchetto del pane c’era un vecchio programma. Al Magnani suona il segnale d’ouverture.',
      en: 'An old programme was in the bread bag. Cue the overture at the Magnani.'
    },
    found: {
      it: 'Dalla quarta poltrona cade un biglietto da due lire. Portalo a Lidia.',
      en: 'A two-lira ticket slips from the fourth seat. Take it to Lidia.'
    },
    message: {
      it: 'La mia prima serata a teatro. Mamma mi portò pane caldo perché temeva che l’opera durasse fino a colazione.',
      en: 'My first evening at the theatre. Mum brought warm bread in case the opera went on until breakfast.'
    }
  },
  train: {
    title: { it: 'Fermo posta', en: 'General delivery' },
    activity: 'comunale-guestbook',
    place: 'comunale',
    recipient: 'elio',
    hint: {
      it: 'Un viaggiatore cerca il tuo indirizzo. Firma il registro del Palazzo Comunale.',
      en: 'A traveller needs your address. Sign the guestbook at Town Hall.'
    },
    found: {
      it: 'Tra le pagine trovi una busta indirizzata a «Chi ha aspettato con me». Chiedi a Elio.',
      en: 'An envelope says “To the person who waited with me”. Ask Elio.'
    },
    message: {
      it: 'Il mio treno aveva due ore di ritardo. Ora che sono arrivata, darei due ore per tornare su quella panchina.',
      en: 'My train was two hours late. Now I’m here, I’d give two hours to sit on that bench again.'
    }
  },
  bike: {
    title: { it: 'Due ruote e un filo', en: 'Two wheels and a thread' },
    activity: 'museo-exhibit',
    place: 'museo',
    recipient: 'ada',
    hint: {
      it: 'Sul sellino della bici rossa c’è il numero di una vetrina. Esamina i cimeli al Museo Musini.',
      en: 'The red saddle bears a display case number. Inspect the relics at the Musini Museum.'
    },
    found: {
      it: 'Sul retro di una stampa c’è il disegno di una bici con un filo rosso. Portalo ad Ada.',
      en: 'A bike with a red thread is sketched behind a print. Show it to Ada.'
    },
    message: {
      it: 'Papà teneva quel filo per non farmi cadere. Il giorno che imparai a pedalare scoprii che l’aveva tagliato da una settimana.',
      en: 'Dad held that thread to keep me upright. When I learnt to ride I found he’d cut it a week earlier.'
    }
  },
  song: {
    title: { it: 'In onda dal vicolo', en: 'Live from the alley' },
    activity: 'home-radio',
    place: 'casa',
    recipient: 'sara',
    hint: {
      it: 'Dopo la quinta nota qualcuno ha lasciato il microfono acceso. Accendi la radio a casa.',
      en: 'Someone left a microphone on after the fifth note. Turn on the radio at home.'
    },
    found: {
      it: 'Tra le voci distingui il tintinnio di una tazzina. Parlane con Sara.',
      en: 'You recognise the clink of a cup behind the voices. Tell Sara.'
    },
    message: {
      it: 'Non avevamo un direttore. Ho battuto il cucchiaino sul bordo e per tre minuti tutto il vicolo ha tenuto il tempo.',
      en: 'We had no conductor. I tapped my spoon against the rim and the whole alley kept time for three minutes.'
    }
  }
};

export type Mailbox = Partial<Record<Topic, 'clue' | 'found' | 'sent'>>;
export type MailTrack = `mail-${Topic}`;
export function isMailTrack(id: unknown): id is MailTrack {
  return topics.some((topic) => 'mail-' + topic === id);
}

export function readMailbox(l: Life, raw?: Mailbox) {
  for (const id of topics) {
    const stage = raw?.[id];
    const news = l.social.news[id];
    if (!news) continue;
    if (stage === 'clue' || stage === 'found' || stage === 'sent') l.mailbox[id] = stage;
    // Previously heard stories remain playable even when all speakers have already told them.
    else if (news.told.length) l.mailbox[id] = 'clue';
  }
  if (isMailTrack(l.tracked) && !mailGoal(l)) l.tracked = null;
}

export function openMail(l: Life, id: Topic) {
  if (!l.social.news[id] || l.mailbox[id]) return false;
  l.mailbox[id] = 'clue';
  return true;
}

export function findMail(l: Life, activity: string) {
  const id = topics.find((k) => l.mailbox[k] === 'clue' && mail[k].activity === activity);
  if (!id) return;
  l.mailbox[id] = 'found';
  return mail[id];
}

export function deliverMail(l: Life, npc: NpcId) {
  const id = topics.find((k) => l.mailbox[k] === 'found' && mail[k].recipient === npc);
  if (!id) return;
  l.mailbox[id] = 'sent';
  if (l.tracked === `mail-${id}`) l.tracked = null;
  return mail[id];
}

export function mailGoal(l: Life) {
  const id = topics.find((k) => l.tracked === 'mail-' + k);
  if (!id) return;
  const item = mail[id];
  switch (l.mailbox[id]) {
    case 'clue':
      return { place: item.place, label: item.title };
    case 'found': {
      const name = item.recipient[0].toUpperCase() + item.recipient.slice(1);
      return { person: item.recipient, label: { it: 'Parla con ' + name, en: 'Talk to ' + name } };
    }
  }
}
