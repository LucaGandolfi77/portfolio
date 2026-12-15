export type Clamor = {score:number; reported:boolean};
export function clamorLevel(score:number) {
  return score>=80?'Sei in diretta':score>=50?'Ti cercano in piazza':score>=20?'Ne parlano al bar':'Il borgo è tranquillo';
}
export function addClamor(state:Clamor,amount:number){
  state.score=Math.max(0,Math.min(100,state.score+amount));
  if(state.score<50)state.reported=false;
}
export function decayClamor(state:Clamor){addClamor(state,-5);}
