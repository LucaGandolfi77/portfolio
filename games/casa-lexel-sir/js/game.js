import { createScene } from './scene3d.js';

const tasks = [
  ['M01','Riassetta la camera per Sir','CAMERA SIR',5,'♧'],['M02','Cambia il mobile lavandino bagno','BAGNO',5,'▤'],
  ['M03','Riassetta la sala sport','SALA SPORT',5,'◉'],['M04','Aggiusta frigorifero','CUCINA',5,'▣'],
  ['M05','Pulisci il vialetto col pulivapor','VIALETTO',5,'⌁'],['M06','Butta le mattonelle rotte','GIARDINO',3,'▱'],
  ['M07','Butta la legna nella legnaia','LEGNAIA',4,'♨'],['M08','Svuota la soffitta','MANSARDA',18,'□'],
  ['M09','Butta i ferrivecchi','GIARDINO',4,'⚙'],['M10','Vendi i fumetti','CAMERA LEXEL',6,'▤'],
  ['M11','Vendi i mobili antichi','MANSARDA',6,'♜'],['M12','Strappa le erbacce','ORTO',4,'✿'],
  ['M13','Pulisci le tapparelle','CASA',5,'▥'],['M14','Imbianca il corridoio','CORRIDOIO',5,'▱'],
  ['M15','Stucca le crepe','CASA',5,'⌁'],['M16','Cambia i battiscopa','CASA',5,'━'],
  ['M17','Installa le telecamere','ESTERNO',5,'◉'],['M18','Lucida i lampadari','SALONE',5,'✧']
].map(([id,title,room,points,icon])=>({id,title,room,points,icon}));
const catalog = [
  ['letto','Letto matrimoniale','Camera'],['divano','Divano salvia','Salone'],['tavolo','Tavolo da pranzo','Salone'],
  ['sedia','Sedia imbottita','Salone'],['libreria','Libreria','Camera Lexel'],['armadio','Armadio doppio','Camera'],['palestra','Attrezzi sportivi','Sala sport'],
  ['pianta','Pianta in vaso','Decorazione'],['frigo','Frigorifero','Cucina'],['scrivania','Scrivania','Camera Lexel'],['tappeto','Tappeto','Salone']
].map(([id,name,room])=>({id,name,room}));
const paintColors=[['#f2e7d4','Avorio'],['#e9cbb4','Pesca'],['#d7e0cb','Salvia'],['#c5d6dc','Azzurro'],['#d6c9e6','Lilla'],['#dfb88d','Sabbia']];
const trophyDefs=[
  ['NEW BORN',s=>s.done.includes('M01')],['GREEN THEORY',s=>s.done.includes('M03')&&s.done.includes('M10')],
  ['CHI BEN INCOMINCIA',s=>s.done.includes('M08')],['ROM',s=>s.scrapSold],['MANGAFÈ',s=>s.comicCash>100000],
  ['MERCATOPOLI',s=>s.furnitureCash>300000],['ai lobi lampadari come quelli che hai nel tuo soggiorno',s=>s.done.includes('M18')],
  ['FRATELLO MIO ANCHE UN MILIONE È PARTITO DA UNO',s=>s.done.length===18]
];
const blank={done:[],trophies:[],comicCash:0,furnitureCash:0,scrapSold:false,shopCount:0,side:{},active:null,character:'LEXEL',furniture:[],wallColors:{},cracksFixed:[]};
let state;try{state={...blank,...JSON.parse(localStorage.getItem('casa-lexel-sir-save')||'{}')};state.furniture=Array.isArray(state.furniture)?state.furniture:[];state.wallColors=state.wallColors||{};state.cracksFixed=Array.isArray(state.cracksFixed)?state.cracksFixed:[];}catch{state={...blank};}
const $=s=>document.querySelector(s),canvas=$('#world');
createScene(canvas,{done:state.done,character:state.character,furniture:state.furniture,wallColors:state.wallColors,cracksFixed:state.cracksFixed});
function save(){localStorage.setItem('casa-lexel-sir-save',JSON.stringify(state));$('#saveStatus').textContent='SALVATO · LOCALE';}
function percent(){return tasks.filter(t=>state.done.includes(t.id)).reduce((n,t)=>n+t.points,0);}
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800);}
function update(){const p=percent();$('#percent').textContent=p+'%';$('#meter').style.width=p+'%';$('#trophyCount').textContent=state.trophies.length;$('#activeTitle').textContent=state.active?tasks.find(t=>t.id===state.active)?.title:'Scegli una missione';$('#activeHint').textContent=state.active?`Vai in ${tasks.find(t=>t.id===state.active)?.room} e avvicinati all’oggetto`:'Esplora la casa e completa i lavori';$('#switchBtn').textContent='CAMBIA · '+state.character;}
function unlock(){for(const [name,check] of trophyDefs)if(check(state)&&!state.trophies.includes(name)){state.trophies.push(name);toast(`TROFEO SBLOCCATO · ${name}`);}save();update();}
function completeMission(id){const task=tasks.find(t=>t.id===id);if(!task||state.done.includes(id))return;if(id==='M01'&&!state.furniture.some(item=>item.id==='letto'&&Math.hypot(item.x+4,item.z+2)<2.2)){toast('SCEGLI E POSIZIONA UN LETTO NELLA CAMERA DI SIR');return;}if(id==='M14'&&!Object.keys(state.wallColors).some(key=>/^Tramezzo(\.?004)?$/.test(key))){toast('DIPINGI UN DIVISORIO DEL CORRIDOIO');return;}if(id==='M15'&&state.cracksFixed.length<3){toast('RIPARA TUTTE LE CREPE DELLA CASA');return;}state.done.push(id);if(id==='M09')state.scrapSold=true;if(id==='M10')state.comicCash=105000;if(id==='M11')state.furnitureCash=305000;window.dispatchEvent(new CustomEvent('casa:mission-completed',{detail:{missionId:id}}));toast(`${task.title.toUpperCase()} · +${task.points}%`);state.active=null;unlock();if($('#drawer').classList.contains('open'))showPanel('missions');}
function showPanel(type){
  window.dispatchEvent(new Event('casa:editor-cancel'));
  const panels={missions:['IL TUO DIARIO','Missioni'],map:['ESPLORAZIONE','Mappa'],trophies:['COLLEZIONE','Trofei'],shop:['ATTIVITÀ RICORRENTI','Attività'],furnish:['PROGETTA LA CASA','Arreda']};
  const [ey,title]=panels[type]||panels.missions;$('#panelEyebrow').textContent=ey;$('#panelTitle').textContent=title;const c=$('#panelContent');
  if(type==='missions'){
    c.innerHTML='<div class="mission-list">'+tasks.map(t=>`<div class="mission-row ${state.done.includes(t.id)?'done':''}" data-id="${t.id}"><span class="mission-icon">${state.done.includes(t.id)?'✓':t.icon}</span><span><strong>${t.title}</strong><small>${t.room} · ${state.done.includes(t.id)?'COMPLETATA':'Disponibile'}</small></span><span class="points">${state.done.includes(t.id)?'✓':t.points+'%'}</span></div>`).join('')+'</div>';
    c.querySelectorAll('.mission-row').forEach(row=>row.onclick=()=>{state.active=row.dataset.id;$('#drawer').classList.remove('open');update();toast('INCARICO SELEZIONATO');});
  }else if(type==='trophies'){
    c.innerHTML=trophyDefs.map(([n])=>`<div class="badge ${state.trophies.includes(n)?'':'locked'}">${state.trophies.includes(n)?'🏆':'◇'} &nbsp; <b>${n}</b><br><small>${state.trophies.includes(n)?'SBLOCCATO':'Da conquistare'}</small></div>`).join('');
  }else if(type==='map'){
    c.innerHTML='<p class="badge">VIALETTO → SALA SPORT → SALONE → CORRIDOIO</p>'+['MANSARDA','CAMERA SIR','BAGNO','CAMERA LEXEL','CUCINA','GIARDINO','ORTO','LEGNAIA'].map(x=>`<div class="badge">⌖ &nbsp; ${x}</div>`).join('');
  }else if(type==='furnish'){
    c.innerHTML='<p class="badge editor-copy">La casa parte vuota. Scegli un arredo, tocca il punto della stanza e ruotalo finché ti piace.</p><div class="furniture-catalog">'+catalog.map(item=>`<button class="furniture-card" data-item="${item.id}"><span>＋</span><b>${item.name}</b><small>${item.room}</small></button>`).join('')+'</div><h3 class="editor-subhead">PARETI</h3><div class="paint-palette">'+paintColors.map(([color,name])=>`<button class="paint-swatch" data-color="${color}" aria-label="Dipingi di ${name}" title="${name}" style="--swatch:${color}"></button>`).join('')+'</div><button class="buy editor-action" id="repairMode">RIPARA LE CREPE · '+state.cracksFixed.length+'/3</button>';
    if(state.furniture.length){
      c.insertAdjacentHTML('afterbegin','<h3 class="editor-subhead">IN CASA · SPOSTA O RIMUOVI</h3><div class="placed-list">'+state.furniture.map((item,index)=>
       `<button data-edit="${index}">${catalog.find(x=>x.id===item.id)?.name||'Arredo'} · ${index+1} ↗</button>`).join('')+'</div>');
      c.querySelectorAll('[data-edit]').forEach(button=>button.onclick=()=>{
       const index=Number(button.dataset.edit);
       window.dispatchEvent(new CustomEvent('casa:catalog-select',{detail:{id:state.furniture[index].id,index}}));
       $('#drawer').classList.remove('open');
      });
    }
    c.querySelectorAll('[data-item]').forEach(button=>button.onclick=()=>{window.dispatchEvent(new CustomEvent('casa:catalog-select',{detail:{id:button.dataset.item}}));$('#drawer').classList.remove('open');toast('TOCCA LA STANZA PER SCEGLIERE DOVE METTERLO');});
    c.querySelectorAll('[data-color]').forEach(button=>button.onclick=()=>{window.dispatchEvent(new CustomEvent('casa:paint-color',{detail:{color:button.dataset.color}}));$('#drawer').classList.remove('open');toast('TOCCA UNA PARETE PER DIPINGERLA');});
    $('#repairMode').onclick=()=>{window.dispatchEvent(new CustomEvent('casa:editor-mode',{detail:{mode:'repair'}}));$('#drawer').classList.remove('open');toast('TOCCA LE CREPE SULLE PARETI');};
  }else{
    c.innerHTML=`<div class="badge"><b>Fai la spesa</b><p>Attività settimanale · ${state.shopCount}/10 spese completate</p><button class="buy" id="groceries">COMPLETA SPESA</button></div><div class="badge"><b>Pranzo condominiale</b><p>Si rinnova il 1° e il 16 di ogni mese</p><button class="buy" id="lunch">COMPLETA PRANZO</button></div>`;
    $('#groceries').onclick=()=>{const week=Math.floor(Date.now()/604800000);if(state.side.grocery===week)return toast('SPESA GIÀ COMPLETATA QUESTA SETTIMANA');state.side.grocery=week;state.shopCount++;save();toast(state.shopCount===10?'RISDORA È ARRIVATA IN CUCINA!':'SPESA COMPLETATA');showPanel('shop');};$('#lunch').onclick=()=>toast('PRANZO CONDOMINIALE COMPLETATO');
  }
  $('#drawer').classList.add('open');
}
window.addEventListener('casa:interact',e=>completeMission(e.detail?.missionId));
window.addEventListener('casa:furniture-updated',e=>{state.furniture=e.detail?.furniture||[];save();});
window.addEventListener('casa:furniture-placed',e=>{const item=e.detail;if(!item)return;if(item.id==='letto'&&!state.done.includes('M01')&&Math.hypot(item.x+4,item.z+2)<2.2)completeMission('M01');else if(item.id==='palestra'&&item.x>2&&item.x<6&&item.z< -2&&item.z> -6&&!state.done.includes('M03'))completeMission('M03');else if(item.id==='frigo'&&item.x>2&&item.x<6&&item.z>2&&item.z<6&&!state.done.includes('M04'))completeMission('M04');else toast('ARREDO AGGIUNTO');if($('#drawer').classList.contains('open'))showPanel('furnish');});
window.addEventListener('casa:wall-painted',e=>{state.wallColors[e.detail.name]=e.detail.color;save();if(/^Tramezzo(\.?004)?$/.test(e.detail.name)&&!state.done.includes('M14'))completeMission('M14');else toast('PARETE DIPINTA');});
window.addEventListener('casa:crack-repaired',e=>{if(!state.cracksFixed.includes(e.detail.id))state.cracksFixed.push(e.detail.id);save();if(state.cracksFixed.length>=3&&!state.done.includes('M15'))completeMission('M15');else toast(`CREPA RIPARATA · ${state.cracksFixed.length}/3`);if($('#drawer').classList.contains('open'))showPanel('furnish');});
$('#switchBtn').onclick=()=>{state.character=state.character==='LEXEL'?'SIR':'LEXEL';window.dispatchEvent(new CustomEvent('casa:character-change',{detail:{character:state.character}}));save();update();toast(`ORA GIOCHI CON ${state.character}`);};
$('#menuBtn').onclick=()=>showPanel('missions');$('#closeBtn').onclick=()=>$('#drawer').classList.remove('open');$('#mapBtn').onclick=()=>showPanel('map');
document.querySelectorAll('.nav-item').forEach(button=>button.onclick=()=>{document.querySelectorAll('.nav-item').forEach(item=>item.classList.remove('selected'));button.classList.add('selected');showPanel(button.dataset.panel);});
window.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();$('#switchBtn').click();}if(e.key.toLowerCase()==='m')showPanel('map');if(e.key==='Escape')window.dispatchEvent(new Event('casa:editor-cancel'));});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});update();showPanel('missions');$('#drawer').classList.remove('open');
