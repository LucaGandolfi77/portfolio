import { isSpecies, type SpeciesId } from './catalog';
const KEY='borgo.wildlife.photos.v1';
export type WildlifePhotos=Partial<Record<SpeciesId,string>>;
export function wildlifePhotos():WildlifePhotos {
  try {
    const raw=JSON.parse(localStorage.getItem(KEY)??'{}') as Record<string,unknown>;
    return Object.fromEntries(Object.entries(raw).filter(([id,img])=>isSpecies(id)&&typeof img==='string'&&img.startsWith('data:image/jpeg;base64,')));
  } catch{return {};}
}
export function saveWildlifePhoto(id:SpeciesId,source:HTMLCanvasElement,box:{x:number;y:number;w:number;h:number}):boolean {
  try {
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=144;
    const ctx=canvas.getContext('2d');if(!ctx)return false;
    const scale=Math.max(192/box.w,144/box.h),w=192/scale,h=144/scale;
    const x=Math.max(0,Math.min(source.width-w,box.x+(box.w-w)/2));
    const y=Math.max(0,Math.min(source.height-h,box.y+(box.h-h)/2));
    ctx.drawImage(source,x,y,w,h,0,0,192,144);
    const photos=wildlifePhotos();photos[id]=canvas.toDataURL('image/jpeg',.72);
    localStorage.setItem(KEY,JSON.stringify(photos));return true;
  }catch{return false;}
}
export function clearWildlifePhotos(){try{localStorage.removeItem(KEY)}catch{/* storage unavailable */}}
