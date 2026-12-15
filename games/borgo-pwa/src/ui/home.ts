import { accessories, stations, palette, type GarageStyle } from '../data/transport';
import { jobShop } from '../jobs/state';
import { buyJobItem } from '../simulation/EconomySystem';
import { STAMPS, stampEarned } from '../data/stamps';
import { FESTIVAL_POSTCARDS } from '../data/festival';
import { withOutfit } from '../game/appearance';
import { untilHour, credits, furnish, furniture, outfits, pieces, allOutfits, wardrobe } from '../game/home';
import { calendar } from '../game/life';
import { nextAnnualEvents } from '../simulation/AnnualCalendar';
import { mail } from '../game/mail';
import { topics } from '../game/memories';
import { ticketNote } from '../game/ticket';
import { QUEST_ORDER, QUESTS } from '../data/quests';
import { VEHICLES } from '../data/town';
import { PHOTO_SPOTS, loadPhotos, pinnedPhoto, pinPhoto } from '../data/photo';
import type { GameState } from '../core/GameState';

export function homePanel(
  s: GameState,
  initial: string,
  park: (id: string) => boolean,
  save: () => boolean,
  preview = false
) {
  const lang = s.settings.lang,
    it = lang === 'it',
    l = s.life,
    h = l.home;
  const t = (a: string, b: string) => (it ? a : b);
  const dlg = document.createElement('dialog');
  dlg.className = 'apartment';
  dlg.setAttribute('aria-label', t('Casa tua', 'Your home'));
  dlg.onkeydown = (e) => e.stopPropagation();
  const top = document.createElement('header'),
    title = document.createElement('h2'),
    wallet = document.createElement('span');
  title.textContent = t('Casa tua', 'Your home');
  const nav = document.createElement('nav'),
    body = document.createElement('section'),
    status = document.createElement('p');
  status.setAttribute('role', 'status');
  top.append(title, wallet);
  dlg.append(top, nav, status, body);
  const tabs: Record<string, string> = {
    rug: t('Arredi', 'Furnishings'),
    photos: t('Parete', 'Wall'),
    library: t('Libreria', 'Bookshelf'),
    wardrobe: t('Armadio', 'Wardrobe'),
    shop: t('Bottega', 'Shop'),
    pet: t('Rame', 'Copper'),
    calendar: t('Agenda', 'Events'),
    garage: 'Garage',
    fuori:'Fuori Onda',
    bed: t('Letto', 'Bed')
  };
  let tab = initial;
  const button = (label: string, action: () => void, where: HTMLElement = body) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = action;
    where.append(b);
    return b;
  };
  const paragraph = (text: string) => {
    const p = document.createElement('p');
    p.textContent = text;
    body.append(p);
  };
  const close = button(t('Chiudi', 'Close'), () => dlg.close(), top);
  const buttons = Object.entries(tabs).map(([id, label]) => {
    const b = button(
      label,
      () => {
        tab = id;
        render();
      },
      nav
    );
    return { b, id };
  });
  const changed = (msg = t('Salvato', 'Saved')) =>
    render(
      save()
        ? msg
        : t('Spazio insufficiente. Modifica solo in memoria.', 'Storage full. Changes are temporary.')
    );
  function render(msg = '') {
    const focus = [...body.querySelectorAll('button')].findIndex((x) => x === document.activeElement);
    body.replaceChildren();
    wallet.textContent = credits(s) + t(' gettoni', ' tokens');
    buttons.forEach(({ b, id }) => b.setAttribute('aria-pressed', String(tab === id)));
    status.textContent = msg;
    switch (tab) {
      case 'rug':
        paragraph(
          t(
            '4 gettoni di benvenuto. Ottieni 3 per incarico, 2 per cartolina della Posta e 1 ogni 4 luoghi scoperti.',
            '4 welcome tokens. Earn 3 per errand, 2 per Town mail postcard and 1 every 4 places discovered.'
          )
        );
        button(
          t('Tappeto · ', 'Rug · ') + (l.blueRug ? t('Blu', 'Blue') : t('Terracotta', 'Rust')),
          () => {
            l.blueRug = !l.blueRug;
            changed();
          }
        );
        for (const k of pieces) {
          const item = furniture[k],
            bought = h.owned.includes(k);
          const action = bought
            ? h.displayed.includes(k)
              ? t('Riponi', 'Store')
              : t('Esponi', 'Display')
            : t('Compra · ', 'Buy · ') + item.cost;
          const b = button(item[lang] + '  ·  ' + action, () => {
            if (furnish(s, k)) changed();
          });
          b.disabled = !bought && credits(s) < item.cost;
        }
        break;
      case 'shop': {
        paragraph(t('Spendi i gettoni guadagnati nei turni. Gli acquisti restano nel tuo profilo.',
          'Spend shift tokens. Purchases stay in your profile.'));
        for(const kind of ['outfit','paint','souvenir'] as const){
          paragraph(kind==='outfit'?t('Abiti','Outfits'):kind==='paint'?t('Finiture per i mezzi','Vehicle finishes'):t('Ricordi da esporre','Collectibles to display'));
          for(const [id,item] of Object.entries(jobShop[kind])){
            const owned=(l.jobs[kind] as string[]).includes(id);
            const b=button(item.name[lang]+' · '+(owned?t('Acquistato','Owned'):t('Compra · ','Buy · ')+item.cost),()=>{
              if(buyJobItem(s,kind,id))changed(t('Acquisto completato.','Purchase complete.'));
            });
            b.disabled=owned||credits(s)<item.cost;
          }
        }
        for(const id of l.jobs.souvenir)paragraph(jobShop.souvenir[id].description[lang]);
        break;
      }
      case 'wardrobe':
        for (const id of allOutfits.filter(id=>wardrobe.includes(id)||l.jobs.outfit.some(k=>k===id))) {
          const b = button(outfits[id][lang], () => {
            h.outfit = id;
            l.appearance = withOutfit({ appearance: l.appearance, outfit: id }, id).appearance;
            changed();
          });
          b.setAttribute('aria-pressed', String(h.outfit === id));
          b.style.borderLeft = '12px solid #' + outfits[id].colors[3].toString(16).padStart(6, '0');
        }
        break;
      case 'photos': {
        const pinned = pinnedPhoto();
        paragraph(
          t(
            'Sei cornici. Seleziona le stampe in ordine oppure lascia la parete automatica. Puoi appendere anche uno scatto libero dalla sua anteprima.',
            'Six frames. Select prints in order or leave the wall automatic. Pin a free shot from its preview.'
          )
        );
        if (pinned && !preview)
          button(t('Togli lo scatto in primo piano', 'Unpin featured shot'), () => {
            if (pinPhoto(null)) changed();
          });
        button(t('Ordine automatico', 'Automatic order'), () => {
          h.prints = [];
          changed();
        });
        const photos = loadPhotos();
        for (const photo of photos) {
          const id = photo.spotId,
            number = h.prints.indexOf(id);
          const b = button(
            (number >= 0 ? number + 1 + ' · ' : '') + PHOTO_SPOTS.find((p) => p.id === id)!.name[lang],
            () => {
              h.prints = number >= 0 ? h.prints.filter((k) => k !== id) : [...h.prints, id];
              changed();
            }
          );
          const img = document.createElement('img');
          img.src = photo.image;
          img.alt = '';
          b.prepend(img);
          b.setAttribute('aria-pressed', String(number >= 0));
          b.disabled = number < 0 && h.prints.length >= (pinned ? 5 : 6);
        }
        break;
      }
      case 'fuori': {
        if(!s.campaign.active && !s.campaign.done.includes('01')) {
          paragraph(t('Una cartolina dello Scarlet invita a ritirare una cassetta del 1986.',
            'A postcard from the Scarlet invites you to collect a tape from 1986.'));
          button(t('Apri l’invito','Open invitation'),()=>dlg.close('fo-invite'));
        }
        paragraph(t('I ricordi della campagna sono esposti sulla mensola di casa.','Campaign keepsakes are displayed on your shelf.'));
        for(const reward of s.campaign.rewards) paragraph(reward);
        if(s.campaign.ending) {
          paragraph(t('Epilogo scelto · ','Chosen ending · ')+s.campaign.ending);
          paragraph(t('Rivedi un epilogo in anteprima. Il salvataggio resta invariato.','Preview an ending without changing your save.'));
          for(const ending of ['Piazza aperta','Il contratto','Lato B'])
            button(ending,()=>dlg.close('fo-ending:'+ending));
        }
        break;
      }
      case 'library': {
        const objects = it
          ? [
              'Pagnotta',
              'Busta sigillata',
              'Vaso di fiori',
              'Gazzetta',
              'Volume rilegato',
              'Tazzina',
              'Campanella'
            ]
          : [
              'Loaf',
              'Sealed envelope',
              'Flower vase',
              'Newspaper',
              'Bound book',
              'Espresso cup',
              'Little bell'
            ];
        paragraph(
          t('Ricordi degli incarichi', 'Errand keepsakes') +
            ' · ' +
            QUEST_ORDER.filter((id) => s.quests[id] === 'done').length +
            '/7'
        );
        QUEST_ORDER.forEach((id, i) => {
          if (s.quests[id] === 'done')
            paragraph(objects[i] + ' · ' + QUESTS[id].name[lang] + ' — ' + QUESTS[id].description[lang]);
        });
        if (l.ticket !== 'hidden') paragraph('18:42 · ' + ticketNote(l.ticket, lang));
        for (const id of topics)
          if (l.mailbox[id] === 'sent') paragraph(mail[id].title[lang] + ' — ' + mail[id].message[lang]);
        for (const card of FESTIVAL_POSTCARDS)
          if (s.postcards.includes(card.id))
            paragraph(card.title[lang] + ' — ' + card.description[lang]);
        const stamps = STAMPS.filter((stamp) => stampEarned(stamp, s.discovered));
        if (stamps.length) {
          const album = document.createElement('details');
          const summary = document.createElement('summary');
          summary.textContent = t('Timbri raccolti', 'Collected stamps') + ' · ' + stamps.length;
          album.append(summary);
          for (const stamp of stamps) {
            const entry = document.createElement('p');
            entry.textContent = stamp.name[lang] + ' — ' + stamp.description[lang];
            album.append(entry);
          }
          body.append(album);
        }
        if (s.letters.length)
          paragraph(t('Lettere ritrovate', 'Recovered letters') + ' · ' + s.letters.length + '/3');
        if (body.childElementCount === 1)
          paragraph(
            t(
              'Completa un incarico per riempire il primo ripiano.',
              'Complete an errand to fill your first shelf.'
            )
          );
        break;
      }
      case 'pet':
        if (!l.metCat)
          paragraph(
            t(
              'Fai amicizia con Rame in Piazza Duomo. Poi potrai preparargli la cesta.',
              'Befriend Copper in Cathedral Square, then prepare his basket.'
            )
          );
        else {
          paragraph(
            t(
              'Rame può riposare qui quando sei in casa. Fuori, continua le sue passeggiate.',
              'Copper can rest here while you are home. Outside he still takes his walks.'
            )
          );
          if (h.cat) button(t('Accarezza Rame', 'Pet Copper'), () => dlg.close('pet'));
          button(
            h.cat
              ? t('Riponi la coperta', 'Put away blanket')
              : t('Invita Rame a casa', 'Invite Copper home'),
            () => {
              h.cat = !h.cat;
              changed();
            }
          );
        }
        break;
      case 'calendar': {
        const clock = calendar(s.elapsed, l.offset);
        for (const { event: e, day } of nextAnnualEvents(clock.day, clock.hour, 12)) {
          paragraph(
            (day === clock.day ? t('Oggi', 'Today') : e.date[lang]) +
              ' · ' +
              e.start +
              ':00–' +
              e.end +
              ':00 · ' +
              e.name[lang] +
              ' — ' +
              e.place[lang]
          );
          const delay = (day - clock.day) * 1440 + e.start * 60 - clock.minute;
          if (delay > 0) button(t('Attendi l’inizio', 'Wait for start') + ' · ' + e.name[lang], () => {
            l.offset += delay;
            dlg.close('rest');
          });
        }
        break;
      }
      case 'garage':
        paragraph(
          t(
            'Scegli un mezzo da esporre in garage. Puoi anche farlo parcheggiare vicino a casa.',
            'Choose a vehicle to display in the garage or park it outside your home.'
          )
        );
        button(
          t('Parcheggia fuori', 'Park outside') +
            ' · ' +
            VEHICLES.find((v) => v.id === h.vehicle)!.name[lang],
          () => {
            if (park(h.vehicle))
              changed(t('Ti aspetta fuori, in Piazza Duomo.', 'Waiting outside in Cathedral Square.'));
            else render(t('Non c’è posto libero.', 'No free parking space.'));
          }
        );
        for(const kind of ['car','bike'] as const){
          paragraph(kind==='car'?t('Finitura auto','Car finish'):t('Finitura bici','Bike finish'));
          const plain=button(t('Originale','Original'),()=>{l.jobs.finish[kind]=null;changed();});
          plain.setAttribute('aria-pressed',String(l.jobs.finish[kind]===null));
          for(const id of l.jobs.paint){
            const paint=jobShop.paint[id];
            const b=button(paint.name[lang],()=>{l.jobs.finish[kind]=id;changed();});
            b.style.borderLeft='12px solid #'+paint.color.toString(16).padStart(6,'0');
            b.setAttribute('aria-pressed',String(l.jobs.finish[kind]===id));
          }
        }
        {
          const selected = VEHICLES.find(v => v.id === h.vehicle)!;
          const style: GarageStyle = l.garage[selected.id] ?? {color:selected.color,accessory:'none',radio:'borgo'};
          const change = (patch: Partial<GarageStyle>) => {
            l.garage[selected.id] = {...style,...patch};
            changed();
          };
          if (selected.model) {
          paragraph(t('Personalizza · ', 'Customize · ') + selected.name[lang]);
          for (const color of palette) {
            const b = button('#' + color.toString(16).padStart(6,'0').toUpperCase(),()=>change({color}));
            b.style.borderLeft = '12px solid #' + color.toString(16).padStart(6,'0');
            b.setAttribute('aria-pressed',String(style.color===color));
          }
          paragraph(t('Accessori','Accessories'));
          const labels = {none:t('Nessuno','None'),rack:t('Portapacchi','Rack'),sport:t('Sportivo','Sport')};
          for (const accessory of accessories) {
            const b=button(labels[accessory],()=>change({accessory}));
            b.setAttribute('aria-pressed',String(style.accessory===accessory));
          }
          }
          paragraph(t('Radio di bordo · P durante la guida','Vehicle radio · P while driving'));
          const radioLabels = {borgo:'Radio Borgo',jazz:'Borgo Jazz',night:t('Borgo Notte','Borgo Night')};
          for (const radio of stations) {
            const b=button(radioLabels[radio],()=>change({radio}));
            b.setAttribute('aria-pressed',String(style.radio===radio));
          }
        }
        for (const v of VEHICLES) {
          const b = button(v.name[lang], () => {
            h.vehicle = v.id;
            h[v.kind] = v.id;
            changed();
          });
          b.setAttribute('aria-pressed', String(h.vehicle === v.id));
        }
        break;
      case 'bed': {
        const clock = calendar(s.elapsed, l.offset);
        paragraph(t('Ora sono le ', 'Current time ') + clock.time);
        for (const hour of [8, 12, 17, 20, 23]) {
          const next = hour * 60 <= clock.minute;
          button(
            (next ? t('Domani', 'Tomorrow') : t('Oggi', 'Today')) +
              ' · ' +
              String(hour).padStart(2, '0') +
              ':00',
            () => {
              l.offset += untilHour(clock.minute, hour);
              dlg.close('rest');
            }
          );
        }
        break;
      }
    }
    if (focus >= 0) body.querySelectorAll('button')[focus]?.focus({ preventScroll: true });
  }
  render();
  return new Promise<string>((resolve) => {
    dlg.onclose = () => {
      dlg.remove();
      resolve(dlg.returnValue);
    };
    document.body.append(dlg);
    dlg.showModal();
    close.focus();
  });
}
