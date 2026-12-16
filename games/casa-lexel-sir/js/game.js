import { createScene } from './scene3d.js';
import { startMinigame } from './minigames.js';
import { openArtworkEditor } from './artwork-editor.js';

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
  ['pianta','Pianta in vaso','Decorazione'],['frigo','Frigorifero','Cucina'],['scrivania','Scrivania','Camera Lexel'],['tappeto','Tappeto','Salone'],
  ['comodino','Comodino con cassetti','Camera'],['poltrona','Poltrona salvia','Salone'],['lampada','Lampada da terra','Salone'],
  ['madia','Madia in noce','Ingresso'],['specchio','Specchio a figura intera','Camera'],['pouf','Pouf imbottito','Salone']
].map(([id,name,room])=>({id,name,room}));
const paintColors=[['#f2e7d4','Avorio'],['#e9cbb4','Pesca'],['#d7e0cb','Salvia'],['#c5d6dc','Azzurro'],['#d6c9e6','Lilla'],['#dfb88d','Sabbia'],['#e9d76a','Senape'],['#d58c71','Terracotta'],['#2f5567','Petrolio'],['#f2f0e9','Gesso']];
const trophyDefs=[
  ['NEW BORN',s=>s.done.includes('M01')],['GREEN THEORY',s=>s.done.includes('M03')&&s.done.includes('M10')],
  ['CHI BEN INCOMINCIA',s=>s.done.includes('M08')],['ROM',s=>s.scrapSold],['MANGAFÈ',s=>s.comicCash>100000],
  ['MERCATOPOLI',s=>s.furnitureCash>300000],['ai lobi lampadari come quelli che hai nel tuo soggiorno',s=>s.done.includes('M18')],
  ['FRATELLO MIO ANCHE UN MILIONE È PARTITO DA UNO',s=>s.done.length===18]
];
const blank={done:[],trophies:[],comicCash:0,furnitureCash:0,scrapSold:false,scrapCash:0,shopCount:0,side:{},active:null,character:'LEXEL',furniture:[],artworks:[],wallColors:{},cracksFixed:[],miniScores:{},mascots:{risdora:false,cammo:false}};
let state;try{state={...blank,...JSON.parse(localStorage.getItem('casa-lexel-sir-save')||'{}')};state.furniture=Array.isArray(state.furniture)?state.furniture:[];state.artworks=Array.isArray(state.artworks)?state.artworks:[];state.wallColors=state.wallColors||{};state.cracksFixed=Array.isArray(state.cracksFixed)?state.cracksFixed:[];state.miniScores=state.miniScores||{};state.mascots={...blank.mascots,...state.mascots};state.side=state.side||{};}catch{state={...blank};}
const $=s=>document.querySelector(s),canvas=$('#world');
createScene(canvas,{done:state.done,character:state.character,furniture:state.furniture,artworks:state.artworks,wallColors:state.wallColors,cracksFixed:state.cracksFixed});
function save(){localStorage.setItem('casa-lexel-sir-save',JSON.stringify(state));$('#saveStatus').textContent='SALVATO · LOCALE';}
function percent(){return tasks.filter(t=>state.done.includes(t.id)).reduce((n,t)=>n+t.points,0);}
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800);}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function update(){const p=percent();$('#percent').textContent=p+'%';$('#meter').style.width=p+'%';$('#trophyCount').textContent=state.trophies.length;$('#activeTitle').textContent=state.active?tasks.find(t=>t.id===state.active)?.title:'Scegli una missione';$('#activeHint').textContent=state.active?`Vai in ${tasks.find(t=>t.id===state.active)?.room} e avvicinati all’oggetto`:'Esplora la casa e completa i lavori';$('#switchBtn').textContent='CAMBIA · '+state.character;}
function unlock(){for(const [name,check] of trophyDefs)if(check(state)&&!state.trophies.includes(name)){state.trophies.push(name);toast(`TROFEO SBLOCCATO · ${name}`);}save();update();}
const outdoorMissions=['M05','M06','M07','M09','M12','M17'];
function roomSetupReady(id){if(id==='M01'&&!state.furniture.some(item=>item.id==='letto'&&Math.hypot(item.x+4,item.z+2)<2.2)){toast('POSIZIONA UN LETTO NELLA CAMERA DI SIR PRIMA DELLA PROVA');return false;}if(id==='M03'&&!state.furniture.some(item=>item.id==='palestra'&&item.x>2&&item.x<6&&item.z< -2&&item.z> -6)){toast('POSIZIONA GLI ATTREZZI NELLA SALA SPORT PRIMA DELLA PROVA');return false;}if(id==='M04'&&!state.furniture.some(item=>item.id==='frigo'&&item.x>2&&item.x<6&&item.z>2&&item.z<6)){toast('POSIZIONA IL FRIGORIFERO IN CUCINA PRIMA DELLA PROVA');return false;}if(id==='M14'&&!Object.keys(state.wallColors).some(key=>/^Tramezzo(\.?004)?$/.test(key))){toast('DIPINGI UN DIVISORIO DEL CORRIDOIO PRIMA DELLA PROVA');return false;}if(id==='M15'&&state.cracksFixed.length<3){toast(`RIPARA LE CREPE PRIMA DELLA PROVA · ${state.cracksFixed.length}/3`);return false;}return true;}
function completeMission(id,result){const task=tasks.find(t=>t.id===id);if(!task||state.done.includes(id)||!result||result.score<64)return;if(!roomSetupReady(id))return;state.done.push(id);state.miniScores[id]=result.score;if(id==='M09'){state.scrapSold=result.reward>0;state.scrapCash=result.reward||0;}if(id==='M10')state.comicCash=result.reward||0;if(id==='M11')state.furnitureCash=result.reward||0;window.dispatchEvent(new CustomEvent('casa:mission-completed',{detail:{missionId:id}}));toast(`${task.title.toUpperCase()} · +${task.points}% · QUALITÀ ${result.score}%`);state.active=null;if(outdoorMissions.every(m=>state.done.includes(m)))state.mascots.cammo=true;unlock();if($('#drawer').classList.contains('open'))showPanel('missions');}
function beginMission(id){if(state.done.includes(id))return toast('INCARICO GIÀ COMPLETATO');if(!roomSetupReady(id))return;state.active=id;update();startMinigame(id,result=>completeMission(id,result),()=>toast('PROVA INTERROTTA · PUOI RIPRENDERLA QUANDO VUOI'));}
function weekKey(date=new Date()){const d=new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));const yearStart=new Date(Date.UTC(d.getUTCFullYear(),0,1));return `${d.getUTCFullYear()}-${String(Math.ceil((((d-yearStart)/86400000)+1)/7)).padStart(2,'0')}`;}
function lunchKey(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${date.getDate()<16?'A':'B'}`;}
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
    c.innerHTML='<p class="badge">VIALETTO → SALA SPORT → SALONE → CORRIDOIO</p>'+['MANSARDA','CAMERA SIR','BAGNO','CAMERA LEXEL','CUCINA','GIARDINO','ORTO','LEGNAIA'].map(x=>`<div class="badge">⌖ &nbsp; ${x}${x==='CUCINA'&&state.mascots.risdora?' <b>· RISDORA ✿</b>':''}${x==='GIARDINO'&&state.mascots.cammo?' <b>· CAMMO ♣</b>':''}</div>`).join('');
  }else if(type==='furnish'){
    c.innerHTML=`<p class="badge editor-copy">Scegli un mobile, trascinalo nella stanza e ruotalo. Ora puoi anche creare quadri e graffiti personalizzati.</p><div class="furniture-catalog">${catalog.map(item=>`<button class="furniture-card" data-item="${item.id}"><span>＋</span><b>${item.name}</b><small>${item.room}</small></button>`).join('')}</div><h3 class="editor-subhead">COLORI PARETI</h3><div class="paint-palette">${paintColors.map(([color,name])=>`<button class="paint-swatch" data-color="${color}" aria-label="Dipingi di ${name}" title="${name}" style="--swatch:${color}"></button>`).join('')}</div><h3 class="editor-subhead">ARTE A PARETE</h3><p class="art-note">Disegna con mouse o dito, poi tocca una parete per appendere la tua opera.</p><div class="art-create-grid"><button class="art-create" id="createFrame">▣ CREA UN QUADRO</button><button class="art-create graffiti" id="createGraffiti">✦ DISEGNA UN GRAFFITO</button></div><button class="buy editor-action" id="repairMode">RIPARA LE CREPE · ${state.cracksFixed.length}/3</button>`;
    if(state.furniture.length){
      c.insertAdjacentHTML('afterbegin','<h3 class="editor-subhead">IN CASA · SPOSTA O RIMUOVI</h3><div class="placed-list">'+state.furniture.map((item,index)=>
       `<button data-edit="${index}">${catalog.find(x=>x.id===item.id)?.name||'Arredo'} · ${index+1} ↗</button>`).join('')+'</div>');
      c.querySelectorAll('[data-edit]').forEach(button=>button.onclick=()=>{
       const index=Number(button.dataset.edit);
       window.dispatchEvent(new CustomEvent('casa:catalog-select',{detail:{id:state.furniture[index].id,index}}));
       $('#drawer').classList.remove('open');
      });
    }
    if(state.artworks.length){
      c.insertAdjacentHTML('beforeend',`<h3 class="editor-subhead">LE TUE OPERE · ${state.artworks.length}</h3><div class="art-list">${state.artworks.map(art=>`<div class="art-row"><div class="art-row-copy"><b>${escapeHtml(art.title||'Senza titolo')}</b><small>${art.type==='graffiti'?'GRAFFITO':'QUADRO'} · ${art.position?'APPESO':'DA APPENDERE'}</small></div><button data-art-place="${art.id}">${art.position?'SPOSTA':'APPENDI'}</button><button data-art-edit="${art.id}">RIDISEGNA</button><button data-art-remove="${art.id}" aria-label="Rimuovi opera">✕</button></div>`).join('')}</div>`);
      c.querySelectorAll('[data-art-place]').forEach(button=>button.onclick=()=>{const artwork=state.artworks.find(item=>item.id===button.dataset.artPlace);if(!artwork)return;$('#drawer').classList.remove('open');window.dispatchEvent(new CustomEvent('casa:art-place-start',{detail:{artwork}}));toast('TOCCA UNA PARETE PER SCEGLIERE DOVE APPENDERLA');});
      c.querySelectorAll('[data-art-edit]').forEach(button=>button.onclick=()=>{const artwork=state.artworks.find(item=>item.id===button.dataset.artEdit);if(artwork)editArtwork(artwork);});
      c.querySelectorAll('[data-art-remove]').forEach(button=>button.onclick=()=>{state.artworks=state.artworks.filter(item=>item.id!==button.dataset.artRemove);save();window.dispatchEvent(new CustomEvent('casa:artwork-removed',{detail:{id:button.dataset.artRemove}}));showPanel('furnish');});
    }
    c.querySelectorAll('[data-item]').forEach(button=>button.onclick=()=>{window.dispatchEvent(new CustomEvent('casa:catalog-select',{detail:{id:button.dataset.item}}));$('#drawer').classList.remove('open');toast('TOCCA LA STANZA PER SCEGLIERE DOVE METTERLO');});
    c.querySelectorAll('[data-color]').forEach(button=>button.onclick=()=>{window.dispatchEvent(new CustomEvent('casa:paint-color',{detail:{color:button.dataset.color}}));$('#drawer').classList.remove('open');toast('TOCCA UNA PARETE PER DIPINGERLA');});
    $('#repairMode').onclick=()=>{window.dispatchEvent(new CustomEvent('casa:editor-mode',{detail:{mode:'repair'}}));$('#drawer').classList.remove('open');toast('TOCCA LE CREPE SULLE PARETI');};
    const createArtwork=type=>openArtworkEditor({type,onSave:drawing=>{
      if(state.artworks.length>=16){toast('HAI GIÀ 16 OPERE · RIMUOVINE UNA PER CREARNE ALTRE');return;}
      const artwork={id:`art-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,title:drawing.title,type:drawing.type,image:drawing.image,position:null,normal:null,rotation:0,wall:null};
      state.artworks.push(artwork);save();$('#drawer').classList.remove('open');window.dispatchEvent(new CustomEvent('casa:art-place-start',{detail:{artwork}}));toast('OPERA SALVATA · TOCCA UNA PARETE PER APPENDERLA');
    }});
    $('#createFrame').onclick=()=>createArtwork('frame');$('#createGraffiti').onclick=()=>createArtwork('graffiti');
  }else{
    const week=weekKey(),half=lunchKey();c.innerHTML=`<div class="badge"><b>Fai la spesa</b><p>Attività settimanale · ${state.shopCount}/10 spese · ${state.side.grocery===week?'già fatta questa settimana':'disponibile'}</p><button class="buy" id="groceries">AVVIA SPESA</button></div><div class="badge"><b>Pranzo condominiale</b><p>Si rinnova il 1° e il 16 di ogni mese · ${state.side.lunch===half?'già fatto in questa metà del mese':'disponibile'}</p><button class="buy" id="lunch">AVVIA PRANZO</button></div>`;
    $('#groceries').onclick=()=>{if(state.side.grocery===week)return toast('SPESA GIÀ COMPLETATA QUESTA SETTIMANA');startMinigame('GROCERY',()=>{state.side.grocery=week;state.shopCount++;const unlockRisdora=state.shopCount>=10&&!state.mascots.risdora;if(unlockRisdora)state.mascots.risdora=true;save();toast(unlockRisdora?'RISDORA È ARRIVATA IN CUCINA!':'SPESA COMPLETATA · SETTIMANALE');showPanel('shop');},()=>toast('SPESA INTERROTTA'));};$('#lunch').onclick=()=>{if(state.side.lunch===half)return toast('PRANZO GIÀ COMPLETATO IN QUESTO PERIODO');startMinigame('LUNCH',()=>{state.side.lunch=half;save();toast('PRANZO CONDOMINIALE COMPLETATO');showPanel('shop');},()=>toast('PRANZO INTERROTTO'));};
  }
  $('#drawer').classList.add('open');
}
window.addEventListener('casa:interact',e=>beginMission(e.detail?.missionId));
window.addEventListener('casa:furniture-updated',e=>{state.furniture=e.detail?.furniture||[];save();});
window.addEventListener('casa:furniture-placed',e=>{const item=e.detail;if(!item)return;toast('ARREDO AGGIUNTO · AVVICINATI E INTERAGISCI PER LA PROVA');if($('#drawer').classList.contains('open'))showPanel('furnish');});
window.addEventListener('casa:artwork-placed',e=>{const placed=e.detail,artwork=state.artworks.find(item=>item.id===placed?.id);if(!artwork)return;Object.assign(artwork,placed);save();toast(`${artwork.type==='graffiti'?'GRAFFITO':'QUADRO'} APPESO · ${artwork.title.toUpperCase()}`);if($('#drawer').classList.contains('open'))showPanel('furnish');});
window.addEventListener('casa:wall-painted',e=>{state.wallColors[e.detail.name]=e.detail.color;save();if(/^Tramezzo(\.?004)?$/.test(e.detail.name)&&!state.done.includes('M14')){toast('PARETE DIPINTA · AVVICINATI PER LA PROVA DEL RULLO');}else toast('PARETE DIPINTA');});
window.addEventListener('casa:crack-repaired',e=>{if(!state.cracksFixed.includes(e.detail.id))state.cracksFixed.push(e.detail.id);save();if(state.cracksFixed.length>=3&&!state.done.includes('M15'))toast('CREPE RIPARATE · AVVICINATI PER LA STUCCATURA FINALE');else toast(`CREPA RIPARATA · ${state.cracksFixed.length}/3`);if($('#drawer').classList.contains('open'))showPanel('furnish');});
$('#switchBtn').onclick=()=>{state.character=state.character==='LEXEL'?'SIR':'LEXEL';window.dispatchEvent(new CustomEvent('casa:character-change',{detail:{character:state.character}}));save();update();toast(`ORA GIOCHI CON ${state.character}`);};
function editArtwork(artwork){openArtworkEditor({type:artwork.type,artwork,onSave:drawing=>{Object.assign(artwork,drawing);save();window.dispatchEvent(new CustomEvent('casa:artwork-changed',{detail:{artwork}}));showPanel('furnish');toast('OPERA AGGIORNATA');}});}
$('#menuBtn').onclick=()=>showPanel('missions');$('#closeBtn').onclick=()=>$('#drawer').classList.remove('open');$('#mapBtn').onclick=()=>showPanel('map');
document.querySelectorAll('.nav-item').forEach(button=>button.onclick=()=>{document.querySelectorAll('.nav-item').forEach(item=>item.classList.remove('selected'));button.classList.add('selected');showPanel(button.dataset.panel);});
window.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();$('#switchBtn').click();}if(e.key.toLowerCase()==='m')showPanel('map');if(e.key==='Escape')window.dispatchEvent(new Event('casa:editor-cancel'));});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});update();showPanel('missions');$('#drawer').classList.remove('open');
