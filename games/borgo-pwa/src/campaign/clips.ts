import type { CampaignProgress } from './campaign';
import type { Localized } from '../data/types';

type Clip={id:string;title:Localized;transcript:Localized;notes:readonly number[];photo?:boolean};
const l=(it:string,en:string):Localized=>({it,en});
const catalog:Clip[]=[
  {id:'02',title:l('Piano su ruote','Piano on wheels'),transcript:l('Quattro note dal pianoforte durante il trasporto.','Four notes from the piano during delivery.'),notes:[0,2,4,2]},
  {id:'03',title:l('Due voci','Two voices'),transcript:l('Il pendolare ricorda la sigla. Il mercante racconta il ritornello.','The commuter remembers the theme. The trader recalls the chorus.'),notes:[0,1,2,1]},
  {id:'04',title:l('Coro dei ciclisti','Cycling choir'),transcript:l('Il coro accompagna la pedalata fino alla stazione.','The choir rides along to the station.'),notes:[2,4,2,0]},
  {id:'05',title:l('Fotografia del Magnani','Magnani photograph'),transcript:l('Sul retro del programma compare la firma di Viola.','Viola’s signature appears on the programme.'),notes:[],photo:true},
  {id:'08',title:l('Voci dopo il temporale','Voices after the storm'),transcript:l('Sara e il coro restituiscono il segnale alla piazza.','Sara and the choir restore the square’s signal.'),notes:[0,2,1,4]},
  {id:'09',title:l('Prova di Viola','Viola’s rehearsal'),transcript:l('La sigla di prova dello studio, prima dell’offerta.','The studio rehearsal theme, before the offer.'),notes:[4,2,1,2]}
];
/** Clips are reconstructed from completed checkpoints and contain no microphone recording. */
export function campaignClips(p:CampaignProgress):Clip[] {
  return catalog.filter(c=>p.done.includes(c.id) || (p.active===c.id && p.step>=2));
}

/** Small bounded JPEG stored with the save and its backup. */
export function campaignPhoto(canvas:HTMLCanvasElement):string|null {
  try {
    const out=document.createElement('canvas');out.width=480;out.height=270;
    const ctx=out.getContext('2d');if(!ctx || !canvas.width || !canvas.height)return null;
    const ratio=Math.max(out.width/canvas.width,out.height/canvas.height);
    const w=out.width/ratio,h=out.height/ratio;
    ctx.drawImage(canvas,(canvas.width-w)/2,(canvas.height-h)/2,w,h,0,0,out.width,out.height);
    const image=out.toDataURL('image/jpeg',.65);
    return image.length<=100000 && image.startsWith('data:image/jpeg;base64,') ? image : null;
  } catch {return null;}
}
