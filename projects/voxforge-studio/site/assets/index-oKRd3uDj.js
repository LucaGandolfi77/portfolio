import{r as e}from"./rolldown-runtime-C_36Fl_j.js";import{t}from"./jszip-DHpTrJhl.js";import{t as n}from"./lamejs-DclS6pra.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var r=e(t(),1);function i(e,t=.007,n=24e3){let r=Math.floor(n*.025),i=0,a=e.length-1;for(;i<a&&Math.abs(e[i])<t;)i++;for(;a>i&&Math.abs(e[a])<t;)a--;if(i>=a)return new Float32Array;let o=Math.max(0,i-r),s=Math.min(e.length,a+r);return e.subarray(o,s)}function a(e,t,n=!0){let r=e.map(e=>({pcm:n?i(e.pcm,.007,t):e.pcm,pauseSamples:Math.max(0,Math.round(e.pauseAfterMs/1e3*t))})),a=0;for(let e=0;e<r.length;e++)a+=r[e].pcm.length,e<r.length-1&&(a+=r[e].pauseSamples);let o=new Float32Array(a),s=0;for(let e=0;e<r.length;e++){let t=r[e];o.set(t.pcm,s),s+=t.pcm.length,e<r.length-1&&(s+=t.pauseSamples)}return o}function o(e,t=-16,n=.94){if(e.length===0)return e;let r=0,i=0;for(let t=0;t<e.length;t++){let n=e[t];Math.abs(n)>.01&&(r+=n*n,i++)}let a=i>0?Math.sqrt(r/i):0,o=10**(t/20),s=a>1e-5?Math.min(4,o/a):1,c=new Float32Array(e.length);for(let t=0;t<e.length;t++){let r=e[t]*s;if(Math.abs(r)>.85){let e=r<0?-1:1,i=Math.abs(r)-.85;c[t]=e*Math.min(n,.85+Math.tanh(i*4)*(n-.85))}else c[t]=r}return c}function s(e,t,n){if(t===n||e.length===0)return e;let r=t/n,i=Math.max(1,Math.round(e.length/r)),a=new Float32Array(i);for(let t=0;t<i;t++){let n=t*r,i=Math.floor(n),o=n-i,s=e[i]??0,c=e[i+1]??s;a[t]=s+(c-s)*o}return a}function c(e){let t=new Int16Array(e.length);for(let n=0;n<e.length;n++){let r=Math.max(-1,Math.min(1,e[n]));t[n]=Math.round(r<0?r*32768:r*32767)}return t}function l(e,t=140){if(e.length===0)return Array(t).fill(.05);let n=Math.max(1,Math.floor(e.length/t)),r=[];for(let i=0;i<t;i++){let t=i*n,a=Math.min(e.length,t+n),o=0;for(let n=t;n<a;n+=4){let t=Math.abs(e[n]);t>o&&(o=t)}r.push(Math.max(.04,Math.min(1,o)))}return r}function u(e,t){let n=c(e),r=new ArrayBuffer(44+n.byteLength),i=new DataView(r),a=(e,t)=>{for(let n=0;n<t.length;n++)i.setUint8(e+n,t.charCodeAt(n))};return a(0,`RIFF`),i.setUint32(4,36+n.byteLength,!0),a(8,`WAVE`),a(12,`fmt `),i.setUint32(16,16,!0),i.setUint16(20,1,!0),i.setUint16(22,1,!0),i.setUint32(24,t,!0),i.setUint32(28,t*2,!0),i.setUint16(32,2,!0),i.setUint16(34,16,!0),a(36,`data`),i.setUint32(40,n.byteLength,!0),new Int16Array(r,44).set(n),new Blob([r],{type:`audio/wav`})}function d(e,t,r,i=!0,a){let l=performance.now(),u=c(s(i?o(e):e,t,r.sampleRate)),d=new n(r.channels,r.sampleRate,r.kbps),f=1152,p=[];for(let e=0;e<u.length;e+=f){let t=u.subarray(e,e+f),n=r.channels===2?d.encodeBuffer(t,t):d.encodeBuffer(t);n.length>0&&p.push(new Uint8Array(n)),a&&e%(f*20)==0&&a(Math.min(.99,e/Math.max(1,u.length)))}let m=d.flush();m.length>0&&p.push(new Uint8Array(m));let h=new Blob(p,{type:`audio/mpeg`}),g=e.length*2+44,ee=e.length/t;return a?.(1),{preset:r,blob:h,bytes:h.size,rawWavBytes:g,compressionRatio:g/Math.max(1,h.size),durationSec:ee,encodeMs:Math.round(performance.now()-l)}}var f=[{id:`ultra_compact`,name:`Ultra-Compact Voice`,badge:`Smallest`,kbps:32,sampleRate:16e3,channels:1,description:`~240 KB/min · Mono 16 kHz · Best for WhatsApp & huge books`},{id:`pocket_book`,name:`Pocket Audiobook`,badge:`Balanced`,kbps:64,sampleRate:22050,channels:1,description:`~480 KB/min · Mono 22.05 kHz · Audible-class speech efficiency`},{id:`podcast_std`,name:`Podcast Standard`,badge:`Recommended`,kbps:96,sampleRate:24e3,channels:1,description:`~720 KB/min · Mono 24 kHz · Native Kokoro clarity`},{id:`hifi_speech`,name:`Hi-Fi Broadcast`,badge:`Crisp`,kbps:128,sampleRate:44100,channels:2,description:`~960 KB/min · Stereo 44.1 kHz · Universal player compatibility`},{id:`studio_master`,name:`Studio Master`,badge:`HQ`,kbps:192,sampleRate:44100,channels:2,description:`~1.44 MB/min · Stereo 44.1 kHz · Warm rich harmonics`},{id:`archival_320`,name:`Archival 320k`,badge:`Max MP3`,kbps:320,sampleRate:44100,channels:2,description:`~2.4 MB/min · Stereo 44.1 kHz · Maximum LAME CBR fidelity`}],p=`voxforge_studio_vault_v1`,m=`audiobooks`;function h(){return new Promise((e,t)=>{let n=indexedDB.open(p,1);n.onupgradeneeded=()=>{n.result.objectStoreNames.contains(m)||n.result.createObjectStore(m,{keyPath:`id`})},n.onsuccess=()=>e(n.result),n.onerror=()=>t(n.error)})}async function g(e){let t=await h();await new Promise((n,r)=>{let i=t.transaction(m,`readwrite`);i.objectStore(m).put(e),i.oncomplete=()=>n(),i.onerror=()=>r(i.error)}),t.close()}async function ee(){let e=await h(),t=await new Promise((t,n)=>{let r=e.transaction(m,`readonly`).objectStore(m).getAll();r.onsuccess=()=>t(r.result.sort((e,t)=>t.createdAt-e.createdAt)),r.onerror=()=>n(r.error)});return e.close(),t}async function te(e){let t=await h();await new Promise((n,r)=>{let i=t.transaction(m,`readwrite`);i.objectStore(m).delete(e),i.oncomplete=()=>n(),i.onerror=()=>r(i.error)}),t.close()}var ne=[`zero`,`uno`,`due`,`tre`,`quattro`,`cinque`,`sei`,`sette`,`otto`,`nove`,`dieci`,`undici`,`dodici`,`tredici`,`quattordici`,`quindici`,`sedici`,`diciassette`,`diciotto`,`diciannove`],re=[``,``,`venti`,`trenta`,`quaranta`,`cinquanta`,`sessanta`,`settanta`,`ottanta`,`novanta`],ie=[``,`primo`,`secondo`,`terzo`,`quarto`,`quinto`,`sesto`,`settimo`,`ottavo`,`nono`,`decimo`],ae=[`gennaio`,`febbraio`,`marzo`,`aprile`,`maggio`,`giugno`,`luglio`,`agosto`,`settembre`,`ottobre`,`novembre`,`dicembre`];function _(e){if(!Number.isInteger(e)||e<0||e>9999)return String(e);if(e<20)return ne[e];if(e<100){let t=Math.floor(e/10),n=e%10,r=re[t];return(n===1||n===8)&&(r=r.slice(0,-1)),n===0?r:r+(n===3?`tré`:ne[n])}if(e<1e3){let t=Math.floor(e/100),n=e%100,r=t===1?`cento`:`${ne[t]}cento`;if(n===0)return r;let i=_(n);return(n>=80&&n<90?r.slice(0,-1):r)+i}let t=Math.floor(e/1e3),n=e%1e3,r=t===1?`mille`:`${_(t)}mila`;return n===0?r:r+_(n)}function v(e){if(!Number.isInteger(e)||e<1||e>9999)return String(e);if(e<=10)return ie[e];let t=_(e);return t.endsWith(`tré`)?`${t.slice(0,-1)}eesimo`:t.endsWith(`sei`)?`${t}esimo`:(t.endsWith(`mille`),`${t.slice(0,-1)}esimo`)}var oe={I:1,V:5,X:10,L:50,C:100,D:500,M:1e3};function y(e){if(!/^[IVXLCDM]+$/.test(e))return null;let t=0;for(let n=0;n<e.length;n++){let r=oe[e[n]],i=oe[e[n+1]]??0;t+=r<i?-r:r}return se(t)===e?t:null}function se(e){let t=[[1e3,`M`],[900,`CM`],[500,`D`],[400,`CD`],[100,`C`],[90,`XC`],[50,`L`],[40,`XL`],[10,`X`],[9,`IX`],[5,`V`],[4,`IV`],[1,`I`]],n=``;for(let[r,i]of t)for(;e>=r;)n+=i,e-=r;return n}var ce=[[/\bdott\.ssa(?=\s)/gi,`dottoressa`],[/\bprof\.ssa(?=\s)/gi,`professoressa`],[/\bsig\.ra(?=\s)/gi,`signora`],[/\bsig\.na(?=\s)/gi,`signorina`],[/\bsigg\.(?=\s)/gi,`signori`],[/\bdott\.(?=\s)/gi,`dottor`],[/\bsig\.(?=\s)/gi,`signor`],[/\bprof\.(?=\s)/gi,`professor`],[/\bavv\.(?=\s)/gi,`avvocato`],[/\bing\.(?=\s)/gi,`ingegner`],[/\bpagg\.(?=\s)/gi,`pagine`],[/\bpag\.(?=\s)/gi,`pagina`],[/\bart\.(?=\s*\d)/gi,`articolo`],[/\bn\.(?=\s*\d)/g,`numero`],[/\bvol\.(?=\s)/gi,`volume`],[/\bfig\.(?=\s)/gi,`figura`],[/\bad es\.(?=\s)/gi,`ad esempio`]],le=`(capitolo|cap\\.|parte|libro|atto|scena|tomo|volume|vol\\.|canto|sezione|secolo)`;function ue(e,t){return e[0]===e[0].toUpperCase()&&e[0]!==e[0].toLowerCase()?t[0].toUpperCase()+t.slice(1):t}function de(e){let t=e;t=t.replace(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g,(e,t,n,r)=>{let i=Number(t),a=Number(n);return i<1||i>31||a<1||a>12?e:`${i===1?`primo`:i} ${ae[a-1]} ${r}`}),t=t.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g,(e,t,n)=>{let r=Number(n);return r===0?`${Number(t)}`:`${Number(t)} e ${r}`});let n=(e,t)=>{let n=t?Number(t):0,r=e.replace(/\./g,``),i=r===`1`?`un`:r;return n?`${i} euro e ${n}`:`${i} euro`};t=t.replace(/€\s?(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?/g,(e,t,r)=>n(t,r)),t=t.replace(/\b(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?\s?(?:€|euro\b)/g,(e,t,r)=>n(t,r));for(let[e,n]of ce)t=t.replace(e,e=>ue(e,n));return t=t.replace(/\becc\.(\s+(?=[A-ZÀ-Ý])|\s*$)?/g,(e,t)=>t===void 0?`eccetera`:`eccetera.${t}`),t=t.replace(RegExp(`\\b${le}\\s+([IVXLCDM]{1,7})\\b`,`gi`),(e,t,n)=>{let r=y(n);return r?`${ue(t,t.toLowerCase()===`cap.`?`capitolo`:t.toLowerCase()===`vol.`?`volume`:t)} ${v(r)}`:e}),t=t.replace(/\b([IVXLCDM]{1,7})\s+(secolo|millennio)\b/g,(e,t,n)=>{let r=y(t);return r?`${v(r)} ${n}`:e}),t=t.replace(/\b([A-ZÀ-Ý][a-zà-ÿ]+)\s+([IVX]{2,6})\b/g,(e,t,n)=>{let r=y(n);return r&&r>=2&&r<=30?`${t} ${v(r)}`:e}),t}var fe=new Set([`il`,`la`,`che`,`di`,`e`,`è`,`non`,`per`,`una`,`un`,`sono`,`della`,`del`,`nel`,`con`,`si`,`le`,`gli`,`ma`,`anche`,`come`,`più`,`questo`,`era`,`perché`]),pe=new Set([`the`,`and`,`of`,`to`,`is`,`that`,`it`,`was`,`for`,`with`,`as`,`his`,`her`,`you`,`this`,`are`,`be`,`have`,`not`]);function me(e){let t=e.toLowerCase().match(/\p{L}+/gu)?.slice(0,4e3)??[],n=0,r=0;for(let e of t)fe.has(e)&&n++,pe.has(e)&&r++;return n+r<3?`unknown`:n>r*1.5?`it`:r>n*1.5?`en`:`unknown`}function b(e){let t=e.trim();return t?t.split(/\s+/).length:0}function x(e){return e.replace(/\r\n/g,`
`).replace(/(\p{L})-\n(\p{Ll})/gu,`$1$2`).replace(/[\u2018\u2019]/g,`'`).replace(/[\u201C\u201D]/g,`"`).replace(/(\d)\s*\u2013\s*(\d)/g,`$1-$2`).replace(/([.!?\u2026])[ \t]*[\u2013\u2014][ \t]*/g,`$1 `).replace(/[ \t]*[\u2013\u2014][ \t]*/g,`, `).replace(/\u2026/g,`...`).replace(/https?:\/\/\S+/g,``).replace(/[ \t]+/g,` `).replace(/^[ ,]+/gm,``).replace(/\n{3,}/g,`

`).trim()}function he(e){return x(e.replace(/```[\s\S]*?```/g,`
`).replace(/`([^`]+)`/g,`$1`).replace(/^---[\s\S]*?---\n?/m,``).replace(/!\[([^\]]*)\]\([^)]+\)/g,`$1`).replace(/\[([^\]]+)\]\([^)]+\)/g,`$1`).replace(/^#{1,6}\s+(.*)$/gm,`$1.
`).replace(/^>\s?/gm,``).replace(/^[-*+]\s+/gm,``).replace(/^\d+\.\s+/gm,``).replace(/[*_~]{1,3}/g,``).replace(/\|/g,`, `).replace(/<[^>]+>/g,` `))}function S(e,t=240,n=700,r=``){let i=r.toLowerCase().startsWith(`it`),a=[],o=0;for(let r of e){if(!r.enabled)continue;let e=x(r.text),s=i?de(e):e;if(!s)continue;let c=s.split(/\n{2,}/).map(e=>e.replace(/\n/g,` `).trim()).filter(Boolean);c.forEach((e,i)=>{let s=e.match(/[^.!?]+[.!?]*|[^.!?]+$/g)??[e],l=``,u=e=>{let t=l.trim();t&&(a.push({index:o++,text:t,pauseAfterMs:e,sectionTitle:r.title}),l=``)};for(let e of s){let n=e.trim();if(n){if(n.length>t){u(160);let e=n.split(/\s+/),i=``;for(let n of e)(i+` `+n).trim().length>t&&i?(a.push({index:o++,text:i.trim(),pauseAfterMs:120,sectionTitle:r.title}),i=n):i=i?`${i} ${n}`:n;i.trim()&&(l=i.trim())}else(l+` `+n).trim().length>t&&l&&u(160),l=l?`${l} ${n}`:n}}u(i===c.length-1?n:380)})}return a}function ge(e,t=1){let n=152*Math.max(.5,t);return Math.max(1,Math.round(e/n*60))}function _e(e,t){return Math.round(e*t*1e3/8)}function C(e){return e<1024?`${e} B`:e<1048576?`${(e/1024).toFixed(1)} KB`:`${(e/1048576).toFixed(2)} MB`}function w(e){let t=Math.max(0,Math.round(e)),n=Math.floor(t/3600),r=Math.floor(t%3600/60),i=t%60;return n>0?`${n}:${String(r).padStart(2,`0`)}:${String(i).padStart(2,`0`)}`:`${r}:${String(i).padStart(2,`0`)}`}var ve=`modulepreload`,ye=function(e,t){return new URL(e,t).href},be={},xe={},Se=function(e){return e.pathname.endsWith(`.css`)},Ce=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},we=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=ye(t,n);let r=s(t),i=Se(r);return Ce(be,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?xe[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:ve,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete xe[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(xe[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})};function T(e,t=`Untitled Note`){let n=x(e),r=b(n);return{title:t,sourceType:`text`,sections:[{id:`sec-1`,title:t,text:n,wordCount:r,enabled:!0}],totalWords:r}}function Te(e,t=`Markdown Document`){let n=e.split(/^(?=#{1,2}\s+)/m).filter(e=>e.trim().length>0),r=[];if(n.forEach((e,t)=>{let n=e.match(/^#{1,2}\s+(.+)$/m),i=n?n[1].trim():`Section ${t+1}`,a=he(e),o=b(a);o>0&&r.push({id:`md-${t+1}`,title:i,text:a,wordCount:o,enabled:!0})}),r.length===0){let n=he(e),i=b(n);r.push({id:`md-1`,title:t,text:n,wordCount:i,enabled:!0})}return{title:t,sourceType:`md`,sections:r,totalWords:r.reduce((e,t)=>e+t.wordCount,0)}}function Ee(e){let t=e=>e.toLowerCase().replace(/\d+/g,`#`).replace(/\s+/g,` `).trim(),n=e=>/^(?:[-–—\s]*|pag(?:ina|\.)?\s*)\d{1,4}(?:\s*(?:\/|di)\s*\d{1,4})?[-–—\s]*$/i.test(e.trim()),r=e=>{let r=e.filter(e=>!n(e));return new Set([...r.slice(0,2),...r.slice(-2)].map(t))},i=new Map;for(let t of e)for(let e of r(t))i.set(e,(i.get(e)??0)+1);let a=Math.max(2,Math.ceil(e.length/2));return e.map(e=>{let r=e.filter(e=>!n(e)),o=new Set([...r.slice(0,2),...r.slice(-2)]);return r.filter(e=>!(o.has(e)&&(i.get(t(e))??0)>=a))})}async function De(e,t){let n=await we(()=>import(`./pdfjs-B5hdmj_1.js`),[],import.meta.url);n.GlobalWorkerOptions.workerSrc=new URL(new URL(`pdf.worker.min-yatZIOMy.mjs`,import.meta.url).href,``+import.meta.url).toString();let r=await n.getDocument({data:new Uint8Array(e)}).promise,i=[],a=[];for(let e=1;e<=r.numPages;e++){let t=await(await r.getPage(e)).getTextContent(),n=null,i=[],o=``;for(let e of t.items){if(!(`str`in e))continue;let t=Math.round((e.transform?.[5]??0)/4);n!==null&&Math.abs(t-n)>1?(o.trim()&&i.push(o.trim()),o=e.str):o+=(o&&!o.endsWith(` `)&&!e.str.startsWith(` `)?` `:``)+e.str,n=t}o.trim()&&i.push(o.trim()),a.push(i)}let o=Ee(a);for(let e=1;e<=o.length;e++){let t=x(o[e-1].join(`
`)),n=b(t);n>0&&i.push({id:`pdf-p${e}`,title:`Page ${e}`,text:t,wordCount:n,enabled:!0})}return{title:t.replace(/\.pdf$/i,``),sourceType:`pdf`,sections:i,totalWords:i.reduce((e,t)=>e+t.wordCount,0)}}function Oe(e,t){let n=decodeURIComponent(t.split(`#`)[0]);if(!e)return n.replace(/^\/+/,``);let r=`${e}/${n}`.split(`/`),i=[];for(let e of r)e&&e!==`.`&&(e===`..`?i.pop():i.push(e));return i.join(`/`)}async function ke(e,t){let n=await r.default.loadAsync(e),i=new DOMParser,a=await n.file(`META-INF/container.xml`)?.async(`string`);if(!a)throw Error(`Invalid EPUB: missing META-INF/container.xml`);let o=i.parseFromString(a,`application/xml`).querySelector(`rootfile`)?.getAttribute(`full-path`);if(!o)throw Error(`Invalid EPUB: missing OPF rootfile path`);let s=await n.file(o)?.async(`string`);if(!s)throw Error(`Invalid EPUB: missing ${o}`);let c=i.parseFromString(s,`application/xml`),l=c.querySelector(`title`)?.textContent?.trim()||t.replace(/\.epub$/i,``),u=o.includes(`/`)?o.slice(0,o.lastIndexOf(`/`)):``,d=new Map,f=new Set;c.querySelectorAll(`manifest > item`).forEach(e=>{let t=e.getAttribute(`id`),n=e.getAttribute(`href`);t&&n&&d.set(t,Oe(u,n)),t&&/\bnav\b/.test(e.getAttribute(`properties`)??``)&&f.add(t)});let p=[];c.querySelectorAll(`spine > itemref`).forEach(e=>{let t=e.getAttribute(`idref`);t&&!f.has(t)&&e.getAttribute(`linear`)!==`no`&&p.push(t)});let m=[],h=0;for(let e of p){let t=d.get(e);if(!t)continue;let r=await n.file(t)?.async(`string`);if(!r)continue;let a=i.parseFromString(r,`text/html`);a.querySelectorAll(`script, style, nav`).forEach(e=>e.remove());let o=a.querySelector(`h1, h2, h3, title`)?.textContent?.trim()||`Chapter ${h+1}`,s=x(a.body?.textContent??``),c=b(s);c>=5&&(h++,m.push({id:`epub-c${h}`,title:o.slice(0,64),text:s,wordCount:c,enabled:!0}))}return{title:l,sourceType:`epub`,sections:m,totalWords:m.reduce((e,t)=>e+t.wordCount,0)}}async function Ae(e){let t=e.name.toLowerCase();if(t.endsWith(`.pdf`))return De(await e.arrayBuffer(),e.name);if(t.endsWith(`.epub`))return ke(await e.arrayBuffer(),e.name);if(t.endsWith(`.md`)||t.endsWith(`.markdown`))return Te(await e.text(),e.name.replace(/\.(md|markdown)$/i,``));let n=T(await e.text(),e.name.replace(/\.txt$/i,``));return n.sourceType=`txt`,n}var je=[{id:`af_heart`,engine:`kokoro`,name:`Heart (US)`,lang:`en-US`,gender:`F`,note:`Grade A · Warm & expressive flagship`},{id:`af_bella`,engine:`kokoro`,name:`Bella (US)`,lang:`en-US`,gender:`F`,note:`Grade A- · Clear audiobook narrator`},{id:`af_sky`,engine:`kokoro`,name:`Sky (US)`,lang:`en-US`,gender:`F`,note:`Bright & conversational`},{id:`af_nova`,engine:`kokoro`,name:`Nova (US)`,lang:`en-US`,gender:`F`,note:`Calm studio podcast tone`},{id:`af_nicole`,engine:`kokoro`,name:`Nicole (US)`,lang:`en-US`,gender:`F`,note:`Soft intimate narration`},{id:`am_adam`,engine:`kokoro`,name:`Adam (US)`,lang:`en-US`,gender:`M`,note:`Deep authoritative narrator`},{id:`am_michael`,engine:`kokoro`,name:`Michael (US)`,lang:`en-US`,gender:`M`,note:`Balanced documentary voice`},{id:`bf_emma`,engine:`kokoro`,name:`Emma (UK)`,lang:`en-GB`,gender:`F`,note:`Crisp British narrator`},{id:`bm_george`,engine:`kokoro`,name:`George (UK)`,lang:`en-GB`,gender:`M`,note:`Classic British audiobook`},{id:`bm_daniel`,engine:`kokoro`,name:`Daniel (UK)`,lang:`en-GB`,gender:`M`,note:`Modern British studio`}],Me=[{id:`it_IT-paola-medium`,engine:`piper`,name:`Paola (IT)`,lang:`it-IT`,gender:`F`,note:`Italian VITS, 22 kHz (~63 MB + 18 MB phonemizer)`},{id:`it_IT-riccardo-x_low`,engine:`piper`,name:`Riccardo (IT)`,lang:`it-IT`,gender:`M`,note:`Italian VITS, 16 kHz (~28 MB + 18 MB phonemizer)`},{id:`en_US-lessac-medium`,engine:`piper`,name:`Lessac (US)`,lang:`en-US`,gender:`F`,note:`High-clarity US English VITS`},{id:`en_US-ryan-medium`,engine:`piper`,name:`Ryan (US)`,lang:`en-US`,gender:`M`,note:`Natural US Male VITS`},{id:`en_GB-alba-medium`,engine:`piper`,name:`Alba (UK)`,lang:`en-GB`,gender:`F`,note:`Scottish/British VITS`},{id:`es_ES-davefx-medium`,engine:`piper`,name:`DaveFX (ES)`,lang:`es-ES`,gender:`M`,note:`Spanish Castilian VITS`},{id:`fr_FR-siwis-medium`,engine:`piper`,name:`Siwis (FR)`,lang:`fr-FR`,gender:`F`,note:`French studio VITS`},{id:`de_DE-thorsten-medium`,engine:`piper`,name:`Thorsten (DE)`,lang:`de-DE`,gender:`M`,note:`German natural VITS`},{id:`pt_BR-faber-medium`,engine:`piper`,name:`Faber (PT-BR)`,lang:`pt-BR`,gender:`M`,note:`Brazilian Portuguese VITS`},{id:`zh_CN-huayan-medium`,engine:`piper`,name:`Huayan (ZH)`,lang:`zh-CN`,gender:`F`,note:`Mandarin Chinese VITS`}];function E(e){return e===`kokoro`?je:Me}function Ne(e){let t=new DataView(e),n=t.getUint16(22,!0)||1,r=t.getUint32(24,!0)||22050,i=t.getUint16(34,!0)||16,a=12,o=44,s=e.byteLength-44;for(;a+8<=e.byteLength;){let n=String.fromCharCode(t.getUint8(a),t.getUint8(a+1),t.getUint8(a+2),t.getUint8(a+3)),r=t.getUint32(a+4,!0);if(n===`data`){o=a+8,s=Math.min(r,e.byteLength-o);break}a+=8+r}let c=i/8,l=Math.floor(s/(c*n)),u=new Float32Array(l);if(i===16)for(let e=0;e<l;e++){let r=t.getInt16(o+e*2*n,!0);u[e]=r/32768}else if(i===32)for(let e=0;e<l;e++)u[e]=t.getFloat32(o+e*4*n,!0);return{pcm:u,sampleRate:r}}var Pe=class{worker=null;cancelled=!1;piperVoiceLoaded=null;cancel(){this.cancelled=!0,this.worker?.postMessage({type:`cancel`})}async synthesize(e,t){if(this.cancelled=!1,e.length===0)throw Error(`No text to synthesize.`);return t.engine===`kokoro`?this.runKokoro(e,t):this.runPiper(e,t)}runKokoro(e,t){this.worker||=new Worker(new URL(new URL(`ttsWorker-BM400Zcq.js`,import.meta.url).href,``+import.meta.url),{type:`module`});let n=this.worker;return new Promise((r,i)=>{let o=[];n.onmessage=e=>{let n=e.data;if(n.type===`status`)t.onStatus(n.message,n.progress??0,n.activeDevice);else if(n.type===`chunk`)o.push({pcm:n.pcm,pauseAfterMs:n.pauseAfterMs}),t.onStatus(`Synthesized ${n.index+1} / ${n.total} segments`,(n.index+1)/Math.max(1,n.total));else if(n.type===`done`){let e=a(o,n.sampleRate,t.trimSilence);r({pcm:e,sampleRate:n.sampleRate,durationSec:e.length/n.sampleRate,chunkCount:o.length})}else n.type===`cancelled`?i(Error(`Synthesis cancelled by user.`)):n.type===`error`&&i(Error(n.error))},n.onerror=e=>i(Error(e.message||`Kokoro worker error`)),n.postMessage({type:`synthesize`,chunks:e,voice:t.voice,speed:t.speed,dtype:t.dtype,device:t.device})})}async runPiper(e,t){t.onStatus(`Loading Piper VITS voice (${t.voice})...`,.02,`WASM`);let n=await we(()=>import(`./piper-tts-web-DyjIA-Cd.js`),[],import.meta.url),r=n.TtsSession;this.piperVoiceLoaded&&this.piperVoiceLoaded!==t.voice&&(r._instance=void 0);let i=await n.TtsSession.create({voiceId:t.voice,wasmPaths:Fe(),progress:e=>{if(e.total>0){let n=e.loaded/e.total;t.onStatus(`Downloading Piper voice (${Math.round(n*100)}%)`,n*.2,`WASM`)}}});this.piperVoiceLoaded=t.voice;let o=[],s=22050;for(let n=0;n<e.length;n++){if(this.cancelled)throw Error(`Synthesis cancelled by user.`);t.onStatus(`Synthesizing segment ${n+1} / ${e.length} (Piper VITS)`,.2+n/e.length*.8,`WASM`);let r=Ne(await(await i.predict(e[n].text)).arrayBuffer());s=r.sampleRate,o.push({pcm:r.pcm,pauseAfterMs:e[n].pauseAfterMs})}let c=a(o,s,t.trimSilence);return{pcm:c,sampleRate:s,durationSec:c.length/s,chunkCount:o.length}}};function Fe(){let e=`https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize`;return{onnxWasm:void 0,piperData:`${e}.data`,piperWasm:`${e}.wasm`}}var Ie=200,Le=/^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i,Re=/^(alice|federica|emma|paola|luca|samantha|alex|daniel|karen|moira|tessa|rishi|serena|microsoft|google)\b/i,ze=/siri|premium|enhanced|natural|neural|ottimizzata/i;function Be(e){return ze.test(`${e.name} ${e.voiceURI}`)?0:Re.test(e.name)?1:Le.test(e.name)?3:2}function Ve(e,t){let n=t.toLowerCase().split(/[-_]/)[0],r=new Set;return e.filter(e=>e.localService===!0&&e.lang.toLowerCase().split(/[-_]/)[0]===n).filter(e=>!r.has(e.voiceURI)&&r.add(e.voiceURI)).sort((e,t)=>Be(e)-Be(t))}var He=class{deps;state=`idle`;index=0;error=``;rate=1;onChange=()=>{};chunks=[];voice=null;run=0;cancelledAt=-1/0;timer;current=null;constructor(e){this.deps=e}get total(){return this.chunks.length}get sectionTitle(){return this.chunks[this.index]?.sectionTitle??``}start(e,t){t.localService&&e.length!==0&&(this.halt(),this.chunks=e,this.voice=t,this.index=0,this.error=``,this.state=`playing`,this.speakWhenSettled())}pause(){this.state===`playing`&&(this.halt(),this.state=`paused`,this.onChange())}resume(){this.state===`paused`&&(this.state=`playing`,this.speakWhenSettled())}stop(){this.state!==`idle`&&(this.halt(),this.state=`idle`,this.index=0,this.onChange())}setVoice(e){e.localService&&(this.voice=e,this.state===`playing`&&(this.halt(),this.speakWhenSettled()))}halt(){this.run++,clearTimeout(this.timer),this.current&&(this.deps.synth.cancel(),this.cancelledAt=Date.now()),this.current=null}speakWhenSettled(){let e=this.cancelledAt+Ie-Date.now();if(e<=0)return this.speakCurrent();this.timer=setTimeout(()=>this.speakCurrent(),e),this.onChange()}speakCurrent(){let e=this.run,t=this.chunks[this.index],n=this.deps.createUtterance(t.text);n.voice=this.voice,n.lang=this.voice.lang,n.rate=this.rate,n.onend=()=>{e===this.run&&(this.current=null,this.index+1>=this.chunks.length?this.stop():(this.index++,this.onChange(),this.timer=setTimeout(()=>this.speakCurrent(),t.pauseAfterMs)))},n.onerror=t=>{e===this.run&&(this.error=t.error,this.stop())},this.current=n,this.deps.synth.speak(n),this.onChange()}};`serviceWorker`in navigator&&navigator.serviceWorker.register(`./sw.js`,{scope:`./`});var Ue=`Welcome to VoxForge Studio. Drop any PDF, EPUB, Markdown, or text file to generate natural neural speech right inside your browser, completely free and private. Once synthesized, export mastered MP3 files at multiple bitrates and file sizes instantaneously.`,D=document.getElementById(`app`),We=new Pe,O=`studio`,k=T(Ue,`VoxForge Demo`),A=Ue,j=`kokoro`,M=`af_heart`,N=`q8`,P=`auto`,F=1,I=650,L=!0,Ge=!0,Ke=`podcast_std`,R=!1,z=`Ready · 100% Free Local Neural TTS`,B=0,V=`Checking GPU...`,H=null,U=new Map,W=`podcast_std`,G=null,K=[],q=`speechSynthesis`in window?new He({synth:window.speechSynthesis,createUtterance:e=>new SpeechSynthesisUtterance(e)}):null,qe=``;async function Je(){let e=navigator;if(e.gpu)try{V=await e.gpu.requestAdapter()?`WebGPU Accelerated`:`WASM CPU Ready`,Q();return}catch{}V=`WASM CPU Ready`,Q()}function Ye(){return k.sections.reduce((e,t)=>t.enabled?e+t.wordCount:e,0)}function Xe(){return f.find(e=>e.id===Ke)??f[2]}function J(e,t){let n=URL.createObjectURL(e),r=document.createElement(`a`);r.href=n,r.download=t,r.click(),setTimeout(()=>URL.revokeObjectURL(n),5e3)}function Ze(){return E(j).find(e=>e.id===M)?.lang??``}function Y(e){return e.normalize(`NFD`).replace(/[\u0300-\u036f]/g,``).toLowerCase().replace(/[^a-z0-9-_]+/gi,`-`).replace(/^-|-$/g,``)||`voxforge-audio`}function Qe(e,t,n=0){let r=e.getContext(`2d`);if(!r)return;let i=Math.min(window.devicePixelRatio||1,2),a=e.clientWidth||500,o=e.clientHeight||76;e.width=Math.round(a*i),e.height=Math.round(o*i),r.scale(i,i),r.clearRect(0,0,a,o);let s=a/t.length,c=o/2;t.forEach((e,i)=>{let a=i*s,l=Math.max(4,e*(o-14)),u=i/t.length<=n;r.fillStyle=u?`#38bdf8`:`#334155`,r.fillRect(a+.8,c-l/2,Math.max(1.5,s-1.6),l)})}function $e(){let e=me(k.sections.map(e=>e.text).join(`
`).slice(0,2e4));return e===`unknown`?navigator.language:e}function et(){return q?Ve(window.speechSynthesis.getVoices(),$e()):[]}function X(){let e=et();return e.find(e=>e.voiceURI===qe)??e[0]}function tt(){return q?q.state===`idle`?q.error?`Lettura interrotta: ${q.error}`:`Voci del dispositivo: niente da scaricare, il testo non esce da qui. Non crea un MP3.`:`${q.state===`paused`?`In pausa`:`Lettura`} · brano ${q.index+1} di ${q.total} · ${q.sectionTitle}`:``}function nt(){if(!q)return`<small>Questo browser non può leggere ad alta voce.</small>`;let e=et(),t=X();if(!t)return`<b>🔊 Leggi subito</b><small>Nessuna voce installata sul dispositivo per questa lingua (${$($e())}). Puoi aggiungerne una dalle impostazioni di sistema, oppure creare l'MP3 qui sotto.</small>`;let{state:n}=q;return`
    <div class="reader-row">
      ${n===`idle`?`<button id="read-play">🔊 Leggi subito</button>`:`<button id="read-play">${n===`playing`?`⏸ Pausa`:`▶ Riprendi`}</button><button id="read-stop">⏹ Ferma</button>`}
      <select id="read-voice" aria-label="Voce del dispositivo">
        ${e.map(e=>`<option value="${$(e.voiceURI)}" ${e===t?`selected`:``}>${$(e.name)}</option>`).join(``)}
      </select>
    </div>
    <small id="read-status">${$(tt())}</small>`}function rt(){let e=document.getElementById(`reader-panel`);if(!e)return;let t=e.contains(document.activeElement)?document.activeElement.id:``;e.innerHTML=nt(),it(),t&&(document.getElementById(t)??document.getElementById(`read-play`))?.focus()}function it(){document.getElementById(`read-play`)?.addEventListener(`click`,()=>{if(!q)return;if(q.state===`playing`)return q.pause();if(q.state===`paused`)return q.resume();let e=X(),t=S(k.sections,230,I,$e());e&&t.length!==0&&(q.rate=F,q.start(t,e))}),document.getElementById(`read-stop`)?.addEventListener(`click`,()=>q?.stop()),document.getElementById(`read-voice`)?.addEventListener(`change`,e=>{qe=e.target.value;let t=X();t&&q?.setVoice(t)})}async function at(e){q?.stop(),R=!0,z=`Parsing ${e.name}...`,B=.1,Q();try{k=await Ae(e),A=k.sections.map(e=>e.text).join(`

`),z=`Loaded "${k.title}" (${k.sections.length} sections · ${k.totalWords} words)`,me(A)===`it`&&!Ze().startsWith(`it`)&&(j=`piper`,M=Me.find(e=>e.lang.startsWith(`it`)).id,z+=` · Testo italiano: voce italiana Piper selezionata`),B=0}catch(e){z=`Parse error: ${e instanceof Error?e.message:String(e)}`}finally{R=!1,Q()}}async function ot(){let e=S(k.sections,230,I,Ze());if(e.length===0)z=`Please enter text or select at least one chapter/page.`,Q();else{q?.stop(),R=!0,U.clear(),G&&=(URL.revokeObjectURL(G),null),B=.02,z=`Starting ${j===`kokoro`?`Kokoro-82M`:`Piper VITS`} (${e.length} segments)...`,Q();try{let t=await We.synthesize(e,{engine:j,voice:M,speed:F,dtype:N,device:P,trimSilence:Ge,onStatus:(e,t,n)=>{z=e,B=t*.88,n&&(V=`${n.toUpperCase()} Active`),lt()}});H=t;let n=Xe();z=`Mastering & LAME MP3 encoding (${n.kbps} kbps)...`,B=.92,lt();let r=d(t.pcm,t.sampleRate,n,L,e=>{B=.9+e*.1,lt()});U.set(n.id,r),W=n.id,G=URL.createObjectURL(r.blob),z=`Complete! ${w(r.durationSec)} audio -> ${C(r.bytes)} MP3 (${r.compressionRatio.toFixed(1)}× smaller than WAV)`,B=1}catch(e){z=`Error: ${e instanceof Error?e.message:String(e)}`,B=0}finally{R=!1,Q()}}}function st(e){if(!H)return null;let t=U.get(e);if(t)return t;let n=f.find(t=>t.id===e);if(!n)return null;let r=d(H.pcm,H.sampleRate,n,L);return U.set(e,r),r}async function ct(){if(!H)return;z=`Encoding all 6 MP3 compression levels into ZIP...`,Q();let e=new r.default,t=Y(k.title);for(let n of f){let r=st(n.id);r&&e.file(`${t}-${n.kbps}kbps-${n.channels===1?`mono`:`stereo`}.mp3`,r.blob)}let n=await e.generateAsync({type:`blob`});J(n,`${t}-all-mp3-sizes.zip`),z=`Exported ZIP with all 6 MP3 compression sizes (${C(n.size)})`,Q()}function lt(){let e=document.getElementById(`prog-fill`),t=document.getElementById(`prog-text`);e&&(e.style.width=`${Math.round(B*100)}%`),t&&(t.textContent=z)}async function Z(){K=await ee(),Q()}function Q(){let e=Ye(),t=ge(e,F),n=S(k.sections,230,I).length,r=E(j);D.innerHTML=`
    <header class="topbar">
      <div class="brand">
        <h1>🎙 VoxForge Studio</h1>
        <p>PDF · EPUB · Markdown · Text → Free Local SOTA Neural TTS → Multi-Compression MP3</p>
      </div>
      <div class="badges">
        <span class="badge good">⚡ ${V}</span>
        <span class="badge">🔒 100% Free & Local</span>
        <div class="tabs">
          <button class="${O===`studio`?`active`:``}" id="tab-studio">Studio</button>
          <button class="${O===`vault`?`active`:``}" id="tab-vault">Vault (${K.length})</button>
        </div>
      </div>
    </header>

    ${O===`vault`?dt():ut(e,t,n,r)}
  `,D.querySelector(`#tab-studio`).addEventListener(`click`,()=>{O=`studio`,Q()}),D.querySelector(`#tab-vault`).addEventListener(`click`,()=>{O=`vault`,Z()}),O===`vault`?pt():ft()}function ut(e,t,n,r){let i=U.get(W);return`
    <div class="grid-2">
      <!-- 1. DOCUMENT & TEXT INGESTION -->
      <section class="card">
        <h2>1. Document or Text Input <span class="badge">${k.sourceType.toUpperCase()}</span></h2>
        <div class="dropzone" id="dropzone">
          <strong>📄 Drop PDF, EPUB, Markdown (.md), or Text (.txt) here</strong>
          <small>or click to browse from your phone / computer</small>
          <small class="rights-note">Carica solo libri che hai il diritto di usare (tuoi, di pubblico dominio o con licenza). I file protetti da DRM non sono supportati. Il testo resta sul tuo dispositivo.</small>
          <input type="file" id="file-input" accept=".pdf,.epub,.md,.markdown,.txt,application/pdf,application/epub+zip,text/plain,text/markdown" hidden />
        </div>

        <label class="field">Document Title
          <input type="text" id="doc-title" value="${$(k.title)}" />
        </label>

        ${k.sections.length>1?`
          <div class="row" style="justify-content:space-between">
            <span style="font-size:12px;color:var(--muted)">Chapters / Pages (${k.sections.filter(e=>e.enabled).length}/${k.sections.length} selected)</span>
            <div style="display:flex;gap:6px;flex:0 0 auto">
              <button id="sec-all" style="padding:4px 8px;font-size:11px">All</button>
              <button id="sec-first5" style="padding:4px 8px;font-size:11px">First 5</button>
              <button id="sec-none" style="padding:4px 8px;font-size:11px">None</button>
            </div>
          </div>
          <div class="sections-box">
            ${k.sections.map(e=>`
              <div class="sec-item">
                <label>
                  <input type="checkbox" data-sec-id="${e.id}" ${e.enabled?`checked`:``} />
                  <span>${$(e.title)}</span>
                </label>
                <span style="color:var(--muted)">${e.wordCount} w</span>
              </div>`).join(``)}
          </div>`:`
          <label class="field">Direct Text (paste or edit)
            <textarea id="direct-text">${$(A)}</textarea>
          </label>`}

        <div class="stats-strip">
          <span class="stat-pill"><b>${e.toLocaleString()}</b> words</span>
          <span class="stat-pill">Est. <b>${w(t)}</b></span>
          <span class="stat-pill"><b>${n}</b> neural chunks</span>
        </div>

        <div class="reader-panel" id="reader-panel">${nt()}</div>
      </section>

      <!-- 2. SOTA NEURAL TTS ENGINE -->
      <section class="card">
        <h2>2. Free SOTA Neural TTS Engine</h2>
        <div class="row">
          <button id="eng-kokoro" class="${j===`kokoro`?`active`:``}">
            🌟 Kokoro-82M v1.0<br/><small style="font-weight:400;color:var(--muted)">SOTA Studio English · WebGPU/WASM</small>
          </button>
          <button id="eng-piper" class="${j===`piper`?`active`:``}">
            🌍 Piper Neural VITS<br/><small style="font-weight:400;color:var(--muted)">Multilingual (IT/EN/ES/FR/DE) · Fast</small>
          </button>
        </div>

        <label class="field">Voice Model
          <select id="voice-sel">
            ${r.map(e=>`<option value="${e.id}" ${e.id===M?`selected`:``}>${e.name} [${e.gender}] — ${e.note}</option>`).join(``)}
          </select>
        </label>

        ${j===`kokoro`?`
          <div class="row">
            <label class="field">Model Quantization
              <select id="dtype-sel">
                <option value="q8" ${N===`q8`?`selected`:``}>q8 (~92 MB · Best Quality/Size)</option>
                <option value="q4" ${N===`q4`?`selected`:``}>q4 (~45 MB · Fast Mobile)</option>
                <option value="fp32" ${N===`fp32`?`selected`:``}>fp32 (WebGPU Max Precision)</option>
              </select>
            </label>
            <label class="field">Compute Device
              <select id="dev-sel">
                <option value="auto" ${P===`auto`?`selected`:``}>Auto (WebGPU → WASM)</option>
                <option value="webgpu" ${P===`webgpu`?`selected`:``}>WebGPU</option>
                <option value="wasm" ${P===`wasm`?`selected`:``}>WASM CPU</option>
              </select>
            </label>
          </div>`:``}

        <div class="row">
          <label class="field">Speaking Speed: <b>${F.toFixed(2)}×</b>
            <input type="range" id="speed-rng" min="0.75" max="1.45" step="0.05" value="${F}" />
          </label>
          <label class="field">Chapter Pause: <b>${I} ms</b>
            <input type="range" id="pause-rng" min="250" max="1100" step="50" value="${I}" />
          </label>
        </div>

        <label class="toggle-line">
          <input type="checkbox" id="chk-master" ${L?`checked`:``} />
          <span>Broadcast Loudness Mastering (-16 LUFS RMS + Soft Limiter)</span>
        </label>
        <label class="toggle-line">
          <input type="checkbox" id="chk-trim" ${Ge?`checked`:``} />
          <span>Trim Dead Edge Silence Between Sentences</span>
        </label>
      </section>
    </div>

    <!-- 3. MP3 COMPRESSION & SIZE PRESETS -->
    <section class="card">
      <h2>3. MP3 Compression & File Size Preset <span style="font-size:12px;color:var(--muted)">LAME MP3 · Re-encode any size instantly after synthesis</span></h2>
      <div class="preset-grid">
        ${f.map(e=>{let n=_e(t,e.kbps);return`
            <button class="preset-card ${e.id===Ke?`selected`:``}" data-preset="${e.id}">
              <div class="top">
                <span>${e.kbps} kbps · ${e.channels===1?`Mono`:`Stereo`}</span>
                <span class="tag">${e.badge}</span>
              </div>
              <small>${e.name} (${e.sampleRate/1e3} kHz)</small>
              <span class="est">Est. ${C(n)}</span>
            </button>
          `}).join(``)}
      </div>

      <div class="row">
        <button id="btn-run" class="primary" ${R?`disabled`:``}>
          ${R?`⏳ Synthesizing Speech...`:`⚡ Synthesize Speech & Encode ${Xe().kbps} kbps MP3`}
        </button>
        ${R?`<button id="btn-cancel" class="danger" style="flex:0 0 auto">✕ Cancel</button>`:``}
      </div>

      <div class="progress-wrap">
        <div class="progress-bar"><div class="progress-fill" id="prog-fill" style="width:${Math.round(B*100)}%"></div></div>
        <small id="prog-text" style="color:var(--muted)">${$(z)}</small>
      </div>
    </section>

    <!-- 4. PLAYER & MULTI-COMPRESSION EXPORT MATRIX -->
    ${H&&i&&G?`
      <section class="card">
        <h2>4. Mastered MP3 Player & Multi-Size Export Studio</h2>
        <canvas class="waveform" id="waveform"></canvas>
        <audio id="audio-player" controls src="${G}"></audio>

        <div class="row">
          <button id="btn-dl-active" class="primary">⬇ Download ${i.preset.kbps}k MP3 (${C(i.bytes)})</button>
          <button id="btn-save-vault">💾 Save to Offline Vault</button>
          <button id="btn-dl-wav">🎼 Lossless WAV (${C(i.rawWavBytes)})</button>
          <button id="btn-dl-zip">📦 Batch Export All 6 Sizes (.zip)</button>
        </div>

        <h3 style="margin:6px 0 0;font-size:13px;color:var(--accent-2)">Instant Multi-Compression Matrix (Zero Re-Synthesis!)</h3>
        <table class="matrix-table">
          <thead>
            <tr>
              <th>Preset</th>
              <th>Format</th>
              <th>File Size</th>
              <th>Ratio vs WAV</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${f.map(e=>{let t=U.get(e.id);return`
                <tr>
                  <td><b>${e.name}</b></td>
                  <td>${e.kbps} kbps · ${e.sampleRate/1e3} kHz · ${e.channels===1?`Mono`:`Stereo`}</td>
                  <td>${t?`<b style="color:var(--good)">${C(t.bytes)}</b>`:`~${C(_e(H.durationSec,e.kbps))}`}</td>
                  <td>${t?`${t.compressionRatio.toFixed(1)}×`:`—`}</td>
                  <td>
                    <button data-enc-dl="${e.id}" style="padding:5px 10px;font-size:11px">
                      ${t?`⬇ Download`:`⚙ Encode & Download`}
                    </button>
                    <button data-enc-play="${e.id}" style="padding:5px 10px;font-size:11px">▶</button>
                  </td>
                </tr>
              `}).join(``)}
          </tbody>
        </table>
      </section>`:``}
  `}function dt(){return K.length===0?`<section class="card"><h2>Offline Audiobook Vault</h2><p style="color:var(--muted)">No saved MP3 audiobooks yet. Generate an MP3 in Studio and click "Save to Offline Vault" to keep it playable offline.</p></section>`:`
    <section class="card">
      <h2>Offline Audiobook Vault (${K.length} saved locally in IndexedDB)</h2>
      <div class="vault-list">
        ${K.map(e=>`
          <div class="vault-item">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <b>${$(e.title)}</b>
                <div style="font-size:11px;color:var(--muted)">${e.engine} · ${e.voice} · ${e.presetName} (${e.kbps} kbps) · ${w(e.durationSec)} · ${C(e.bytes)}</div>
              </div>
              <div style="display:flex;gap:6px">
                <button data-v-dl="${e.id}">⬇ MP3</button>
                <button data-v-del="${e.id}" class="danger">🗑</button>
              </div>
            </div>
            <audio controls src="${URL.createObjectURL(e.blob)}"></audio>
          </div>`).join(``)}
      </div>
    </section>
  `}function ft(){it();let e=D.querySelector(`#dropzone`),t=D.querySelector(`#file-input`);e.addEventListener(`click`,()=>t.click()),e.addEventListener(`dragover`,t=>{t.preventDefault(),e.classList.add(`dragover`)}),e.addEventListener(`dragleave`,()=>e.classList.remove(`dragover`)),e.addEventListener(`drop`,t=>{t.preventDefault(),e.classList.remove(`dragover`);let n=t.dataTransfer?.files?.[0];n&&at(n)}),t.addEventListener(`change`,()=>{let e=t.files?.[0];e&&at(e)});let n=D.querySelector(`#doc-title`);n.addEventListener(`input`,()=>{k.title=n.value});let r=D.querySelector(`#direct-text`);r&&r.addEventListener(`input`,()=>{A=r.value,k=T(A,k.title||`Untitled Note`);let e=D.querySelector(`.stats-strip`);if(e){let t=Ye();e.innerHTML=`<span class="stat-pill"><b>${t.toLocaleString()}</b> words</span>
          <span class="stat-pill">Est. <b>${w(ge(t,F))}</b></span>
          <span class="stat-pill"><b>${S(k.sections,230,I).length}</b> neural chunks</span>`}q?.state===`idle`?rt():q?.stop()}),D.querySelector(`#sec-all`)?.addEventListener(`click`,()=>{k.sections.forEach(e=>e.enabled=!0),Q()}),D.querySelector(`#sec-first5`)?.addEventListener(`click`,()=>{k.sections.forEach((e,t)=>e.enabled=t<5),Q()}),D.querySelector(`#sec-none`)?.addEventListener(`click`,()=>{k.sections.forEach(e=>e.enabled=!1),Q()}),D.querySelectorAll(`[data-sec-id]`).forEach(e=>{e.addEventListener(`change`,()=>{let t=e.getAttribute(`data-sec-id`),n=k.sections.find(e=>e.id===t);n&&(n.enabled=e.checked),Q()})}),D.querySelector(`#eng-kokoro`)?.addEventListener(`click`,()=>{j=`kokoro`,M=E(`kokoro`)[0].id,Q()}),D.querySelector(`#eng-piper`)?.addEventListener(`click`,()=>{j=`piper`,M=E(`piper`)[0].id,Q()}),D.querySelector(`#voice-sel`).addEventListener(`change`,e=>{M=e.target.value}),D.querySelector(`#dtype-sel`)?.addEventListener(`change`,e=>{N=e.target.value}),D.querySelector(`#dev-sel`)?.addEventListener(`change`,e=>{P=e.target.value}),D.querySelector(`#speed-rng`).addEventListener(`input`,e=>{F=Number(e.target.value),q&&(q.rate=F),Q()}),D.querySelector(`#pause-rng`).addEventListener(`input`,e=>{I=Number(e.target.value),Q()}),D.querySelector(`#chk-master`).addEventListener(`change`,e=>{L=e.target.checked}),D.querySelector(`#chk-trim`).addEventListener(`change`,e=>{Ge=e.target.checked}),D.querySelectorAll(`[data-preset]`).forEach(e=>{e.addEventListener(`click`,()=>{Ke=e.getAttribute(`data-preset`),Q()})}),D.querySelector(`#btn-run`)?.addEventListener(`click`,()=>void ot()),D.querySelector(`#btn-cancel`)?.addEventListener(`click`,()=>We.cancel());let i=D.querySelector(`#waveform`),a=D.querySelector(`#audio-player`);if(i&&H){let e=l(H.pcm,140);Qe(i,e,0),a&&(a.addEventListener(`timeupdate`,()=>{let t=a.duration?a.currentTime/a.duration:0;Qe(i,e,t)}),i.addEventListener(`click`,e=>{let t=i.getBoundingClientRect(),n=Math.max(0,Math.min(1,(e.clientX-t.left)/t.width));a.duration&&(a.currentTime=n*a.duration)}))}D.querySelector(`#btn-dl-active`)?.addEventListener(`click`,()=>{let e=U.get(W);e&&J(e.blob,`${Y(k.title)}-${e.preset.kbps}kbps.mp3`)}),D.querySelector(`#btn-save-vault`)?.addEventListener(`click`,async()=>{let e=U.get(W);e&&(await g({id:`vf-${Date.now()}`,title:k.title,engine:j===`kokoro`?`Kokoro-82M`:`Piper VITS`,voice:M,presetName:e.preset.name,kbps:e.preset.kbps,durationSec:e.durationSec,bytes:e.bytes,createdAt:Date.now(),blob:e.blob}),z=`Saved "${k.title}" to Offline Vault!`,await Z())}),D.querySelector(`#btn-dl-wav`)?.addEventListener(`click`,()=>{H&&J(u(H.pcm,H.sampleRate),`${Y(k.title)}-lossless.wav`)}),D.querySelector(`#btn-dl-zip`)?.addEventListener(`click`,()=>void ct()),D.querySelectorAll(`[data-enc-dl]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=st(e.getAttribute(`data-enc-dl`));t&&(J(t.blob,`${Y(k.title)}-${t.preset.kbps}kbps.mp3`),Q())})}),D.querySelectorAll(`[data-enc-play]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.getAttribute(`data-enc-play`),n=st(t);n&&(G&&URL.revokeObjectURL(G),W=t,G=URL.createObjectURL(n.blob),Q())})})}function pt(){D.querySelectorAll(`[data-v-dl]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=K.find(t=>t.id===e.getAttribute(`data-v-dl`));t&&J(t.blob,`${Y(t.title)}-${t.kbps}kbps.mp3`)})}),D.querySelectorAll(`[data-v-del]`).forEach(e=>{e.addEventListener(`click`,async()=>{await te(e.getAttribute(`data-v-del`)),await Z()})})}function $(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}if(q){let e=q.state;q.onChange=()=>{let t=document.getElementById(`read-status`);t&&q.state===e?t.textContent=tt():rt(),e=q.state},window.speechSynthesis.addEventListener?.(`voiceschanged`,rt),window.addEventListener(`pagehide`,()=>q.stop())}Je(),Z(),Q();export{we as t};