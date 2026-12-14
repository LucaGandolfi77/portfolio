import type { Language } from '../data/types';

type Words = [string, string];
type Puzzle = { title: Words; hint: Words; keys: Words; answer: string; hide?: boolean };
const puzzles: Record<string, Puzzle> = {
  'tasting-giacomazzi': {
    title: ['Al forno', 'At the bakery'],
    hint: ['Dal primo impasto alla pagnotta calda.', 'From dough to warm bread.'],
    keys: ['Inforna|Impasta|Lascia lievitare', 'Bake|Knead|Let rise'],
    answer: '120'
  },
  'tasting-scarlet': {
    title: ['Aperitivo', 'Aperitif'],
    hint: ['Prima il ghiaccio, poi gli agrumi. Finisci con il rosmarino.', 'Ice first, then citrus. Finish with rosemary.'],
    keys: ['Agrumi|Rosmarino|Ghiaccio', 'Citrus|Rosemary|Ice'],
    answer: '201'
  },
  bell: {
    title: ['Le tre campane', 'Three bells'],
    hint: ['Ripeti il richiamo di Nino', 'Repeat Nino’s call'],
    keys: ['Do|Mi|Sol', 'C|E|G'],
    answer: '0212',
    hide: true
  },
  organ: {
    title: ['Eco in navata', 'Nave echo'],
    hint: ['Imita le note', 'Echo the notes'],
    keys: ['Do|Mi|Sol', 'C|E|G'],
    answer: '01210',
    hide: true
  },
  espresso: {
    title: ['Un espresso', 'An espresso'],
    hint: ['Dai chicchi alla tazza, in tre gesti.', 'From beans to cup in three steps.'],
    keys: ['Estrai|Macina|Pressa', 'Brew|Grind|Tamp'],
    answer: '120'
  },
  coffee: {
    title: ['Il solito del Comune', 'The clerk’s usual'],
    hint: ['Ricorda l’ordine', 'Remember the order'],
    keys: ['Latte|Caffè|Zucchero', 'Milk|Coffee|Sugar'],
    answer: '120',
    hide: true
  },
  flowers: {
    title: ['Il mazzolino di Marta', 'Marta’s bouquet'],
    hint: [
      'Una margherita tra due papaveri, poi due viole.',
      'A daisy between two poppies, then two violets.'
    ],
    keys: ['Viola|Papavero|Margherita', 'Violet|Poppy|Daisy'],
    answer: '12100'
  },
  exhibit: {
    title: ['Frammenti del museo', 'Museum fragments'],
    hint: [
      'Ricomponi il bassorilievo dal basso verso l’alto.',
      'Rebuild the relief from bottom to top.'
    ],
    keys: ['Arco|Base|Colonna|Tetto', 'Arch|Base|Column|Roof'],
    answer: '1203'
  },
  book: {
    title: ['La dedica', 'The inscription'],
    hint: [
      '«A chi custodisce le chiavi». A chi era dedicato il libro?',
      '“To the keeper of the keys.” Who was the book for?'
    ],
    keys: ['San Michele|San Pietro|San Paolo', 'St Michael|St Peter|St Paul'],
    answer: '1'
  },
  newspaper: {
    title: ['Edizione della sera', 'Evening edition'],
    hint: [
      '«Arrivi alle 18.42, 18.55 e 19.10». Quale treno prende chi esce alle 18.50 e ha cinque minuti?',
      '“Arrivals at 18.42, 18.55 and 19.10.” Which train is five minutes after 18.50?'
    ],
    keys: ['19.10|18.42|18.55', '19.10|18.42|18.55'],
    answer: '2'
  },
  'letter-porta': {
    title: ['Il postino', 'The postman'],
    hint: [
      '«Tengo le mani in pasta dall’alba». A chi scrivo?',
      '“My hands are in dough from dawn.” Who am I?'
    ],
    keys: ['Ada|Marta|Sara', 'Ada|Marta|Sara'],
    answer: '0'
  },
  'letter-garibaldi': {
    title: ['La firma sbiadita', 'Faded signature'],
    hint: [
      '«Ho lasciato le viole al parco». Chi scrive?',
      '“I left the violets in the park.” Who wrote this?'
    ],
    keys: ['Elio|Lidia|Marta', 'Elio|Lidia|Marta'],
    answer: '2'
  },
  'letter-stazione': {
    title: ['Un ultimo francobollo', 'One last stamp'],
    hint: [
      '«Ti aspetto al binario con il caffè». Chi scrive?',
      '“Meet me on the platform for coffee.” Who wrote this?'
    ],
    keys: ['Beppe|Sara|Nino', 'Beppe|Sara|Nino'],
    answer: '1'
  },
  taverna: {
    title: ['La tavola', 'The table'],
    hint: ['Prima il pane, poi il formaggio, infine la frutta.', 'Bread, then cheese, then fruit.'],
    keys: ['Frutta|Pane|Formaggio', 'Fruit|Bread|Cheese'],
    answer: '120'
  },
  centro: {
    title: ['La commissione', 'Shopping list'],
    hint: ['Ricorda la lista', 'Remember the list'],
    keys: ['Mele|Pane|Fiori|Latte', 'Apples|Bread|Flowers|Milk'],
    answer: '3021',
    hide: true
  },
  guestbook: {
    title: ['Il registro', 'The register'],
    hint: ['Metti le firme in ordine alfabetico.', 'Sort the signatures alphabetically.'],
    keys: ['Nino|Ada|Marta|Elio', 'Nino|Ada|Marta|Elio'],
    answer: '1320'
  },
  swim: {
    title: ['Una vasca', 'One length'],
    hint: ['Alterna le bracciate fino al bordo.', 'Alternate strokes to the end of the pool.'],
    keys: ['Sinistra|Destra', 'Left|Right'],
    answer: '0101010101'
  }
};
export function challengeFor(id: string, kind: string) {
  if (id === 'tasting-giacomazzi' || id === 'tasting-scarlet') return id;
  if (id === 'tasting-stazione') return 'newspaper';
  if (id === 'tasting-centro') return 'centro';
  if (id === 'tasting-taverna') return 'taverna';
  return kind === 'tasting' ? 'espresso' : kind;
}

export function challenge(
  key: string,
  lang: Language,
  reduced: boolean,
  note: (n: number) => void
): Promise<boolean> {
  const i = lang === 'it' ? 0 : 1;
  const timed = key === 'hoop' || key === 'overture';
  const puzzle = puzzles[key];
  if (!puzzle && !timed) return Promise.resolve(true);
  return new Promise(resolve => {
    const modal = document.createElement('dialog');
    modal.className = 'borgo-game menu-card';
    modal.setAttribute('aria-labelledby', 'challenge-heading');
    const title = document.createElement('h2'),
      hint = document.createElement('p'),
      readout = document.createElement('p'),
      keys = document.createElement('div');
    title.id = 'challenge-heading';
    readout.setAttribute('aria-live', 'polite');
    keys.className = 'borgo-keys';
    modal.append(title, hint, readout, keys);
    document.body.append(modal);
    let frame = 0,
      steps = 0;
    const finish = (won: boolean) => {
      cancelAnimationFrame(frame);
      modal.close();
      modal.remove();
      resolve(won);
    };
    modal.oncancel = e => {
      e.preventDefault();
      finish(false);
    };
    const button = (label: string, action: () => void, parent: HTMLElement = keys) => {
      const b = document.createElement('button');
      b.className = 'borgo-chip';
      b.textContent = label;
      b.onclick = action;
      parent.append(b);
      return b;
    };
    if (timed) {
      const hoop = key === 'hoop';
      title.textContent = hoop ? ['Tiro da tre', 'Three-pointer'][i] : ['La bacchetta', 'The baton'][i];
      const goal = hoop ? 1 : 4;
      hint.textContent = [
        'Premi quando il cursore entra nella fascia verde.',
        'Press when the marker reaches the green band.'
      ][i];
      const track = document.createElement('div'),
        cursor = document.createElement('span');
      track.className = 'borgo-track';
      track.append(cursor);
      keys.before(track);
      const start = performance.now();
      let position = 0,
        last = -1,
        cycle = 0;
      const draw = (now: number) => {
        const t = (now - start) / (hoop ? 2000 : 1300);
        cycle = Math.floor(t);
        position = t - cycle;
        cursor.style.left = position * 100 + '%';
        frame = requestAnimationFrame(draw);
      };
      if (!reduced) draw(start);
      else {
        hint.textContent = [
          'Imposta il cursore nella fascia verde.',
          'Set the marker in the green band.'
        ][i];
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.value = '0';
        slider.ariaLabel = title.textContent;
        slider.oninput = () => {
          position = Number(slider.value) / 100;
          cursor.style.left = slider.value + '%';
          cycle++;
        };
        keys.before(slider);
      }
      button(hoop ? ['Tira', 'Shoot'][i] : ['Dirigi', 'Conduct'][i], () => {
        if (position < 0.39 || position > 0.61 || cycle === last) {
          readout.textContent = ['Riprova', 'Try again'][i];
          return;
        }
        last = cycle;
        note(steps % 3);
        steps++;
        readout.textContent = steps + ' / ' + goal;
        if (steps === goal) finish(true);
      });
    } else {
      title.textContent = puzzle.title[i];
      hint.textContent = puzzle.hint[i];
      const labels = puzzle.keys[i].split('|');
      const sequence = [...puzzle.answer].map(n => labels[Number(n)]).join(' · ');
      const play = () => {
        keys.replaceChildren();
        readout.textContent = '0 / ' + puzzle.answer.length;
        labels.forEach((label, n) =>
          button(label, () => {
            note(n);
            if (String(n) !== puzzle.answer[steps]) {
              steps = 0;
              readout.textContent = ['Riprova dal principio', 'Try again from the beginning'][i];
              return;
            }
            steps++;
            readout.textContent = steps + ' / ' + puzzle.answer.length;
            if (steps === puzzle.answer.length) finish(true);
          })
        );
        if (puzzle.hide) button(['Rivedi', 'Review'][i], show);
        keys.querySelector('button')?.focus();
      };
      const show = () => {
        steps = 0;
        keys.replaceChildren();
        readout.textContent = sequence;
        button(['Ho memorizzato', 'Ready'][i], play);
      };
      if (puzzle.hide) show();
      else play();
    }
    const footer = document.createElement('footer');
    modal.append(footer);
    button(['Annulla', 'Cancel'][i], () => finish(false), footer);
    button(['Salta prova', 'Skip challenge'][i], () => finish(true), footer);
    modal.showModal();
    keys.querySelector('button')?.focus();
  });
}
