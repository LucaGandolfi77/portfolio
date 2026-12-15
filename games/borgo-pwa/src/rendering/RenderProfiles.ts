export type RenderQuality = 'eco' | 'normal' | 'high';
export interface RenderProfile {
  dpr:number; shadowSize:number; shadowReach:number; detailRadius:number;
  streamRadius:number; residentRadius:number; residentLimit:number; ambientLimit:number;
}
export function renderProfile(quality:RenderQuality,mobile:boolean):RenderProfile {
  if(quality==='eco') return {dpr:mobile?.85:1,shadowSize:0,shadowReach:90,
    detailRadius:65,streamRadius:450,residentRadius:45,residentLimit:4,ambientLimit:8};
  if(quality==='high') return {dpr:mobile?1.75:2.25,shadowSize:mobile?2048:4096,shadowReach:220,
    detailRadius:170,streamRadius:940,residentRadius:90,residentLimit:30,ambientLimit:40};
  return {dpr:mobile?1.25:1.75,shadowSize:mobile?1024:2048,shadowReach:140,
    detailRadius:110,streamRadius:760,residentRadius:70,residentLimit:14,ambientLimit:mobile?16:30};
}
export function isTouchDevice(nav:Pick<Navigator,'maxTouchPoints'|'userAgent'>,coarse:boolean) {
  return coarse || /iPhone|iPad|Android/i.test(nav.userAgent) ||
    (nav.maxTouchPoints>1 && /Mac/i.test(nav.userAgent));
}

/** Conservative first-run setting for phones; saved preferences take precedence. */
export function initialRenderQuality(userAgent:string):RenderQuality {
  return /iPhone|iPod|Android.*Mobile/i.test(userAgent)?'eco':'normal';
}
