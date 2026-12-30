export const tiers=['Comune','Insolito','Raro','Epico','Leggendario','Mitico','Segreto'];
export const colors=[0xf9f4da,0x6aff96,0x4abaff,0xb37aff,0xffbb29,0xff5489,0x51fff8];
export const forms=['Naturale','Oro','Cristallo','Arcobaleno','Galattica','Gigante'];
export const themes=['Mandarino','Laguna','Lavanda'];
export const baseBridge={x:0,z:15,horizontal:false};
export const atBase=(x,z)=>(x/13.6)**2+((z-30)/8.6)**2<=1;
export const phaseAt=t=>((t%180)+180)%180;
export const shower=t=>phaseAt(t)>=80&&phaseAt(t)<110;
export function roll(t,random=Math.random){
 const r=random()*(shower(t)?.28:1);
 const tier=[.55,.29,.12,.045,.013,.003].filter(n=>r<n).length;
 const v=random()*(shower(t)?.25:1);
 const form=[.22,.10,.035,.008].filter(n=>v<n).length;
 return {tier,form};
}
export function prepare(s,now=Date.now()){
 s.tracks??={};s.gear??={};s.machineLevel??=0;
 s.variants??={};
 s.pen??=s.pets.slice(0,2);
 s.slots??=2;s.theme??=0;s.bank??=0;s.stamp??=now;
 for(const id of s.pets)s.variants[id]??={selected:0,ranks:{0:0}};
}
export function quality(s,id){
 const record=s.variants[id];
 return {form:record.selected,tier:record.ranks[record.selected]};
}
export function production(s){
 return s.pen.reduce((sum,id)=>{
  const {tier,form}=quality(s,id);
  return sum+1+tier+form*2;
 },0);
}
export function accrue(s,now=Date.now()){
 prepare(s,now);
 const elapsed=Math.max(0,Math.min(14400000,now-s.stamp));
 s.bank+=elapsed*production(s)/60000;
 s.stamp=Math.max(s.stamp,now);
}
export function collect(s){
 const amount=Math.floor(s.bank);
 s.bank-=amount;s.coins+=amount;
 return amount;
}
export function remember(s,id,{tier=0,form=0}){
 const record=s.variants[id]??={selected:form,ranks:{}};
 record.ranks[form]=Math.max(record.ranks[form]??0,tier);
 const old=quality(s,id);
 if(tier+form*2>old.tier+old.form*2)record.selected=form;
 if(s.pen.length<s.slots&&!s.pen.includes(id))s.pen.push(id);
}
export function expand(s){
 const cost=(s.slots-1)*100;
 if(s.slots>=5||s.coins<cost)return false;
 s.coins-=cost;s.slots++;return true;
}
