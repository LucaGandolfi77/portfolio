import { fauna, speciesIds, type EcologyState, type Habitat } from './catalog';
import { wildlifePhotos } from './photos';
import type { Language } from '../data/types';

const habitats:Record<Habitat,{it:string;en:string}>={
  town:{it:'Piazze del borgo',en:'Town squares'},park:{it:'Prati e boschi dello Stirone',en:'Stirone meadows and woods'},
  bank:{it:'Rive dello Stirone',en:'Stirone riverbanks'},water:{it:'Acqua dello Stirone',en:'Stirone stream'},
  walls:{it:'Muretti e facciate al sole',en:'Sunny walls and façades'}
};
export function renderAtlas(parent:HTMLElement,state:EcologyState,lang:Language,changed:()=>void){
  const t=(it:string,en:string)=>lang==='it'?it:en, photos=wildlifePhotos();
  const panel=document.createElement('details'),summary=document.createElement('summary');
  const seen=speciesIds.filter(id=>state.records[id]?.observed).length;
  summary.textContent=t('Atlante naturalistico dello Stirone','Stirone nature atlas')+' · '+seen+'/'+speciesIds.length;
  panel.append(summary);parent.append(panel);
  const intro=document.createElement('p');
  intro.textContent=t('Apri Cartolina e inquadra un animale al centro per registrare una foto. Avvicinati a cani e gatti per conoscerli e adottarli (massimo 2).',
    'Open Postcard and frame an animal in the center to record a photo. Approach dogs and cats to meet and adopt them (up to 2).');
  panel.append(intro);
  for(const id of speciesIds){
    const row=document.createElement('details');row.className='wildlife-entry';
    const head=document.createElement('summary'),r=state.records[id];
    head.textContent=(r?.observed?'✓ ':'○ ')+fauna[id].name[lang]+(state.adopted.includes(id)?t(' · adottato',' · adopted'):'');
    row.append(head);
    const note=document.createElement('p');note.textContent=fauna[id].note[lang];row.append(note);
    const place=document.createElement('p');place.textContent=habitats[fauna[id].habitat][lang];row.append(place);
    if(r){
      const count=document.createElement('p');count.textContent=t('Foto · ','Photos · ')+r.photos;row.append(count);
    }
    if(photos[id]){
      const img=document.createElement('img');img.src=photos[id]!;img.alt=fauna[id].name[lang];
      img.className='wildlife-photo';row.append(img);
    }
    if(state.adopted.includes(id)){
      const b=document.createElement('button');b.className='borgo-chip';b.textContent=t('Termina adozione','End adoption');
      b.onclick=()=>{state.adopted=state.adopted.filter(a=>a!==id);changed();};row.append(b);
    }
    panel.append(row);
  }
}
