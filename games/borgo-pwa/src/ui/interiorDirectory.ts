import { catalogRooms, type CatalogInteriorId } from '../data/interiorCatalog';
import type { Language } from '../data/types';

export function interiorDirectory(lang: Language): Promise<CatalogInteriorId | null> {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'interior-directory';
    const title = document.createElement('h2');
    title.textContent = lang === 'it' ? 'Indice dei locali' : 'Interior directory';
    const intro = document.createElement('p');
    intro.textContent = lang === 'it' ? 'Scegli uno spazio da esplorare.' : 'Choose a space to explore.';
    const list = document.createElement('div');
    list.className = 'interior-directory-list';
    let selected: CatalogInteriorId | null = null;
    for (const room of catalogRooms) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = room.name[lang];
      button.onclick = () => { selected = room.id; dialog.close(); };
      list.append(button);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = lang === 'it' ? 'Chiudi' : 'Close';
    close.onclick = () => dialog.close();
    dialog.append(title, intro, list, close);
    dialog.addEventListener('close', () => { dialog.remove(); resolve(selected); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}
