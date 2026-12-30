export const HOLD=.6, LIMIT=10, BONUS=8;

export function startFocus(depth,zoom){
 const center=Math.max(15,Math.min(85,(depth-10)*6));
 return {center,goal:center,value:center<50?90:10,margin:10-zoom,elapsed:0,steady:0};
}

export function advanceFocus(f,dt){
 f.elapsed+=dt;
 // The focus distance wanders gently as the subject moves.
 f.goal=f.center+7*Math.sin(f.elapsed*1.35);
 const error=Math.abs(f.value-f.goal);
 f.steady=error<=f.margin?f.steady+dt:0;
 if(f.steady>=HOLD)return 'sharp';
 return f.elapsed>=LIMIT?'miss':'adjust';
}
