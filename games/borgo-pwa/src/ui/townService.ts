import type { Language, Localized } from '../data/types';

export interface ServiceChoice { id: string; label: string; disabled?: boolean }
export function townService(lang: Language, name: string, lines: Localized[], choices: ServiceChoice[], image?:string): Promise<string | null> {
  const dialog = document.createElement('dialog');
  dialog.className = 'apartment town-service';
  const title = document.createElement('h2');
  title.textContent = name;
  const heading = document.createElement('div');
  heading.className = 'town-service-heading';
  heading.textContent = lang === 'it' ? 'Incontri del borgo' : 'Town encounters';
  dialog.append(heading, title);
  for (const line of lines) {
    const p = document.createElement('p'); p.textContent = line[lang]; dialog.append(p);
  }
  if(image && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)) {
    const photo=document.createElement('img');photo.src=image;photo.alt=lang==='it'?'Foto del Teatro Magnani':'Magnani Theatre photo';
    photo.style.maxWidth='100%';photo.style.height='auto';dialog.append(photo);
  }
  const nav = document.createElement('nav');
  dialog.append(nav);
  return new Promise(resolve => {
    let result: string | null = null;
    const add = (label: string, action: () => void, disabled = false) => {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = label; button.disabled = disabled;
      button.onclick = action; nav.append(button);
    };
    for (const choice of choices) add(choice.label, () => { result = choice.id; dialog.close(); }, choice.disabled);
    add(lang === 'it' ? 'Chiudi' : 'Close', () => dialog.close());
    dialog.addEventListener('keydown', e => e.stopPropagation());
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, { once: true });
    document.body.append(dialog); dialog.showModal();
  });
}
