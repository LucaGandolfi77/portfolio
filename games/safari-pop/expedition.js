import {habitats,names as regular} from './wildlife.js';
import {roll,shower} from './ranch.js';

export const guardians=['Cervo solare','Leone di perla','Drago dei ghiacci','Fenice','Quetzal reale','Sfinge','Leviatano','Grifone','Gufo astrale','Drago di quarzo'];
export const names=[...regular,...guardians];
export const secretId=area=>regular.length+area;
export const unlocked=(state,area)=>habitats[area][2].every(id=>state.book[id]);
export const gear=[
 ['net','Retino lungo',90,'Cattura fino a 4,2 m'],
 ['shoes','Scarpe da corsa',130,'Corri il 25% più veloce'],
 ['trap','Trappola',180,'Rallenta le uova vicino a te'],
 ['pro','Fotocamera Pro',220,'Zoom fino a 5×'],
 ['night','Visione notturna',260,'Rivela animali bonus di notte'],
 ['thermal','Sensore termico',340,'Evidenzia i soggetti nascosti'],
 ['luck','Fotocamera leggendaria',500,'Più probabilità di mutazioni e rarità']
];
export const reach=s=>s.gear?.net?4.2:2.65;
export const rarityScore=egg=>egg.tier*10+egg.form;
export function track(s,id,area,stars,manual,t,random=Math.random){
 const perfect=manual&&stars===3;
 const luck=(s.gear.luck?.6:1)*(perfect?.45:1);
 const drop=roll(t,()=>random()*luck);
 const tier=id>=secretId(0)?6:Math.max(stars-1,drop.tier,perfect&&shower(t)?4:0);
 const egg={id,area,stars,tier,form:drop.form};
 if(!s.tracks[id]||rarityScore(egg)>rarityScore(s.tracks[id]))s.tracks[id]=egg;
 s.lastTrack=id;
 return s.tracks[id];
}
export function buy(s,key){
 const item=gear.find(g=>g[0]===key);
 if(!item||s.gear[key]||s.coins<item[2])return false;
 s.coins-=item[2];s.gear[key]=true;
 return true;
}
export function deposit(s,now=Date.now(),random=Math.random){
 if(!s.egg||s.machine)return false;
 const egg={...s.egg};
 const level=s.machineLevel;
 if(random()<[.08,.24,.45][level])egg.form=Math.max(egg.form??0,1+Math.floor(random()*5));
 s.machine={egg,ready:now+[60,40,20][level]*1000};
 s.egg=null;
 return true;
}
export function upgrade(s){
 const price=[150,350][s.machineLevel];
 if(!price||s.coins<price)return false;
 s.coins-=price;s.machineLevel++;
 return true;
}
