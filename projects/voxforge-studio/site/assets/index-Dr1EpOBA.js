import{r as e}from"./rolldown-runtime-C_36Fl_j.js";import{t}from"./jszip-DHpTrJhl.js";import{t as n}from"./lamejs-DclS6pra.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var r=e(t(),1);function i(e,t=.007,n=24e3){let r=Math.floor(n*.025),i=0,a=e.length-1;for(;i<a&&Math.abs(e[i])<t;)i++;for(;a>i&&Math.abs(e[a])<t;)a--;if(i>=a)return new Float32Array;let o=Math.max(0,i-r),s=Math.min(e.length,a+r);return e.subarray(o,s)}function a(e,t,n=!0){let r=e.map(e=>({pcm:n?i(e.pcm,.007,t):e.pcm,pauseSamples:Math.max(0,Math.round(e.pauseAfterMs/1e3*t))})),a=0;for(let e=0;e<r.length;e++)a+=r[e].pcm.length,e<r.length-1&&(a+=r[e].pauseSamples);let o=new Float32Array(a),s=0;for(let e=0;e<r.length;e++){let t=r[e];o.set(t.pcm,s),s+=t.pcm.length,e<r.length-1&&(s+=t.pauseSamples)}return o}function o(e,t=-16,n=.94){if(e.length===0)return e;let r=0,i=0;for(let t=0;t<e.length;t++){let n=e[t];Math.abs(n)>.01&&(r+=n*n,i++)}let a=i>0?Math.sqrt(r/i):0,o=10**(t/20),s=a>1e-5?Math.min(4,o/a):1,c=new Float32Array(e.length);for(let t=0;t<e.length;t++){let r=e[t]*s;if(Math.abs(r)>.85){let e=r<0?-1:1,i=Math.abs(r)-.85;c[t]=e*Math.min(n,.85+Math.tanh(i*4)*(n-.85))}else c[t]=r}return c}function s(e,t,n){if(t===n||e.length===0)return e;let r=t/n,i=Math.max(1,Math.round(e.length/r)),a=new Float32Array(i);for(let t=0;t<i;t++){let n=t*r,i=Math.floor(n),o=n-i,s=e[i]??0,c=e[i+1]??s;a[t]=s+(c-s)*o}return a}function c(e){let t=new Int16Array(e.length);for(let n=0;n<e.length;n++){let r=Math.max(-1,Math.min(1,e[n]));t[n]=Math.round(r<0?r*32768:r*32767)}return t}function l(e,t=140){if(e.length===0)return Array(t).fill(.05);let n=Math.max(1,Math.floor(e.length/t)),r=[];for(let i=0;i<t;i++){let t=i*n,a=Math.min(e.length,t+n),o=0;for(let n=t;n<a;n+=4){let t=Math.abs(e[n]);t>o&&(o=t)}r.push(Math.max(.04,Math.min(1,o)))}return r}function u(e,t){let n=c(e),r=new ArrayBuffer(44+n.byteLength),i=new DataView(r),a=(e,t)=>{for(let n=0;n<t.length;n++)i.setUint8(e+n,t.charCodeAt(n))};return a(0,`RIFF`),i.setUint32(4,36+n.byteLength,!0),a(8,`WAVE`),a(12,`fmt `),i.setUint32(16,16,!0),i.setUint16(20,1,!0),i.setUint16(22,1,!0),i.setUint32(24,t,!0),i.setUint32(28,t*2,!0),i.setUint16(32,2,!0),i.setUint16(34,16,!0),a(36,`data`),i.setUint32(40,n.byteLength,!0),new Int16Array(r,44).set(n),new Blob([r],{type:`audio/wav`})}function d(e,t,r,i=!0,a){let l=performance.now(),u=c(s(i?o(e):e,t,r.sampleRate)),d=new n(r.channels,r.sampleRate,r.kbps),f=1152,p=[];for(let e=0;e<u.length;e+=f){let t=u.subarray(e,e+f),n=r.channels===2?d.encodeBuffer(t,t):d.encodeBuffer(t);n.length>0&&p.push(new Uint8Array(n)),a&&e%(f*20)==0&&a(Math.min(.99,e/Math.max(1,u.length)))}let m=d.flush();m.length>0&&p.push(new Uint8Array(m));let h=new Blob(p,{type:`audio/mpeg`}),g=e.length*2+44,ee=e.length/t;return a?.(1),{preset:r,blob:h,bytes:h.size,rawWavBytes:g,compressionRatio:g/Math.max(1,h.size),durationSec:ee,encodeMs:Math.round(performance.now()-l)}}var f=[{id:`ultra_compact`,name:`Ultra-Compact Voice`,badge:`Smallest`,kbps:32,sampleRate:16e3,channels:1,description:`~240 KB/min · Mono 16 kHz · Best for WhatsApp & huge books`},{id:`pocket_book`,name:`Pocket Audiobook`,badge:`Balanced`,kbps:64,sampleRate:22050,channels:1,description:`~480 KB/min · Mono 22.05 kHz · Audible-class speech efficiency`},{id:`podcast_std`,name:`Podcast Standard`,badge:`Recommended`,kbps:96,sampleRate:24e3,channels:1,description:`~720 KB/min · Mono 24 kHz · Native Kokoro clarity`},{id:`hifi_speech`,name:`Hi-Fi Broadcast`,badge:`Crisp`,kbps:128,sampleRate:44100,channels:2,description:`~960 KB/min · Stereo 44.1 kHz · Universal player compatibility`},{id:`studio_master`,name:`Studio Master`,badge:`HQ`,kbps:192,sampleRate:44100,channels:2,description:`~1.44 MB/min · Stereo 44.1 kHz · Warm rich harmonics`},{id:`archival_320`,name:`Archival 320k`,badge:`Max MP3`,kbps:320,sampleRate:44100,channels:2,description:`~2.4 MB/min · Stereo 44.1 kHz · Maximum LAME CBR fidelity`}],p=`voxforge_studio_vault_v1`,m=`audiobooks`;function h(){return new Promise((e,t)=>{let n=indexedDB.open(p,1);n.onupgradeneeded=()=>{n.result.objectStoreNames.contains(m)||n.result.createObjectStore(m,{keyPath:`id`})},n.onsuccess=()=>e(n.result),n.onerror=()=>t(n.error)})}async function g(e){let t=await h();await new Promise((n,r)=>{let i=t.transaction(m,`readwrite`);i.objectStore(m).put(e),i.oncomplete=()=>n(),i.onerror=()=>r(i.error)}),t.close()}async function ee(){let e=await h(),t=await new Promise((t,n)=>{let r=e.transaction(m,`readonly`).objectStore(m).getAll();r.onsuccess=()=>t(r.result.sort((e,t)=>t.createdAt-e.createdAt)),r.onerror=()=>n(r.error)});return e.close(),t}async function te(e){let t=await h();await new Promise((n,r)=>{let i=t.transaction(m,`readwrite`);i.objectStore(m).delete(e),i.oncomplete=()=>n(),i.onerror=()=>r(i.error)}),t.close()}function _(e){let t=e.trim();return t?t.split(/\s+/).length:0}function v(e){return e.replace(/\r\n/g,`
`).replace(/(\w)-\n(\w)/g,`$1$2`).replace(/[\u2018\u2019]/g,`'`).replace(/[\u201C\u201D]/g,`"`).replace(/\u2014/g,`, `).replace(/\u2013/g,` to `).replace(/\u2026/g,`...`).replace(/https?:\/\/\S+/g,``).replace(/[ \t]+/g,` `).replace(/\n{3,}/g,`

`).trim()}function ne(e){return v(e.replace(/```[\s\S]*?```/g,`
`).replace(/`([^`]+)`/g,`$1`).replace(/^---[\s\S]*?---\n?/m,``).replace(/!\[([^\]]*)\]\([^)]+\)/g,`$1`).replace(/\[([^\]]+)\]\([^)]+\)/g,`$1`).replace(/^#{1,6}\s+(.*)$/gm,`$1.
`).replace(/^>\s?/gm,``).replace(/^[-*+]\s+/gm,``).replace(/^\d+\.\s+/gm,``).replace(/[*_~]{1,3}/g,``).replace(/\|/g,`, `).replace(/<[^>]+>/g,` `))}function y(e,t=240,n=700){let r=[],i=0;for(let a of e){if(!a.enabled)continue;let e=v(a.text);if(!e)continue;let o=e.split(/\n{2,}/).map(e=>e.replace(/\n/g,` `).trim()).filter(Boolean);o.forEach((e,s)=>{let c=e.match(/[^.!?]+[.!?]*|[^.!?]+$/g)??[e],l=``,u=e=>{let t=l.trim();t&&(r.push({index:i++,text:t,pauseAfterMs:e,sectionTitle:a.title}),l=``)};for(let e of c){let n=e.trim();if(n){if(n.length>t){u(160);let e=n.split(/\s+/),o=``;for(let n of e)(o+` `+n).trim().length>t&&o?(r.push({index:i++,text:o.trim(),pauseAfterMs:120,sectionTitle:a.title}),o=n):o=o?`${o} ${n}`:n;o.trim()&&(l=o.trim())}else(l+` `+n).trim().length>t&&l&&u(160),l=l?`${l} ${n}`:n}}u(s===o.length-1?n:380)})}return r}function re(e,t=1){let n=152*Math.max(.5,t);return Math.max(1,Math.round(e/n*60))}function ie(e,t){return Math.round(e*t*1e3/8)}function b(e){return e<1024?`${e} B`:e<1048576?`${(e/1024).toFixed(1)} KB`:`${(e/1048576).toFixed(2)} MB`}function x(e){let t=Math.max(0,Math.round(e)),n=Math.floor(t/3600),r=Math.floor(t%3600/60),i=t%60;return n>0?`${n}:${String(r).padStart(2,`0`)}:${String(i).padStart(2,`0`)}`:`${r}:${String(i).padStart(2,`0`)}`}var ae=`modulepreload`,oe=function(e,t){return new URL(e,t).href},se={},ce={},le=function(e){return e.pathname.endsWith(`.css`)},ue=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},S=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=oe(t,n);let r=s(t),i=le(r);return ue(se,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?ce[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:ae,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete ce[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(ce[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})};function C(e,t=`Untitled Note`){let n=v(e),r=_(n);return{title:t,sourceType:`text`,sections:[{id:`sec-1`,title:t,text:n,wordCount:r,enabled:!0}],totalWords:r}}function de(e,t=`Markdown Document`){let n=e.split(/^(?=#{1,2}\s+)/m).filter(e=>e.trim().length>0),r=[];if(n.forEach((e,t)=>{let n=e.match(/^#{1,2}\s+(.+)$/m),i=n?n[1].trim():`Section ${t+1}`,a=ne(e),o=_(a);o>0&&r.push({id:`md-${t+1}`,title:i,text:a,wordCount:o,enabled:!0})}),r.length===0){let n=ne(e),i=_(n);r.push({id:`md-1`,title:t,text:n,wordCount:i,enabled:!0})}return{title:t,sourceType:`md`,sections:r,totalWords:r.reduce((e,t)=>e+t.wordCount,0)}}async function fe(e,t){let n=await S(()=>import(`./pdfjs-B5hdmj_1.js`),[],import.meta.url);n.GlobalWorkerOptions.workerSrc=new URL(new URL(`pdf.worker.min-yatZIOMy.mjs`,import.meta.url).href,``+import.meta.url).toString();let r=await n.getDocument({data:new Uint8Array(e)}).promise,i=[];for(let e=1;e<=r.numPages;e++){let t=await(await r.getPage(e)).getTextContent(),n=null,a=[],o=``;for(let e of t.items){if(!(`str`in e))continue;let t=Math.round((e.transform?.[5]??0)/4);n!==null&&Math.abs(t-n)>1?(o.trim()&&a.push(o.trim()),o=e.str):o+=(o&&!o.endsWith(` `)&&!e.str.startsWith(` `)?` `:``)+e.str,n=t}o.trim()&&a.push(o.trim());let s=v(a.filter(e=>!/^\d{1,4}$/.test(e.trim())).join(`
`)),c=_(s);c>0&&i.push({id:`pdf-p${e}`,title:`Page ${e}`,text:s,wordCount:c,enabled:!0})}return{title:t.replace(/\.pdf$/i,``),sourceType:`pdf`,sections:i,totalWords:i.reduce((e,t)=>e+t.wordCount,0)}}function pe(e,t){let n=decodeURIComponent(t.split(`#`)[0]);if(!e)return n.replace(/^\/+/,``);let r=`${e}/${n}`.split(`/`),i=[];for(let e of r)e&&e!==`.`&&(e===`..`?i.pop():i.push(e));return i.join(`/`)}async function me(e,t){let n=await r.default.loadAsync(e),i=new DOMParser,a=await n.file(`META-INF/container.xml`)?.async(`string`);if(!a)throw Error(`Invalid EPUB: missing META-INF/container.xml`);let o=i.parseFromString(a,`application/xml`).querySelector(`rootfile`)?.getAttribute(`full-path`);if(!o)throw Error(`Invalid EPUB: missing OPF rootfile path`);let s=await n.file(o)?.async(`string`);if(!s)throw Error(`Invalid EPUB: missing ${o}`);let c=i.parseFromString(s,`application/xml`),l=c.querySelector(`title`)?.textContent?.trim()||t.replace(/\.epub$/i,``),u=o.includes(`/`)?o.slice(0,o.lastIndexOf(`/`)):``,d=new Map;c.querySelectorAll(`manifest > item`).forEach(e=>{let t=e.getAttribute(`id`),n=e.getAttribute(`href`);t&&n&&d.set(t,pe(u,n))});let f=[];c.querySelectorAll(`spine > itemref`).forEach(e=>{let t=e.getAttribute(`idref`);t&&f.push(t)});let p=[],m=0;for(let e of f){let t=d.get(e);if(!t)continue;let r=await n.file(t)?.async(`string`);if(!r)continue;let a=i.parseFromString(r,`text/html`);a.querySelectorAll(`script, style, nav`).forEach(e=>e.remove());let o=a.querySelector(`h1, h2, h3, title`)?.textContent?.trim()||`Chapter ${m+1}`,s=v(a.body?.textContent??``),c=_(s);c>=5&&(m++,p.push({id:`epub-c${m}`,title:o.slice(0,64),text:s,wordCount:c,enabled:!0}))}return{title:l,sourceType:`epub`,sections:p,totalWords:p.reduce((e,t)=>e+t.wordCount,0)}}async function he(e){let t=e.name.toLowerCase();if(t.endsWith(`.pdf`))return fe(await e.arrayBuffer(),e.name);if(t.endsWith(`.epub`))return me(await e.arrayBuffer(),e.name);if(t.endsWith(`.md`)||t.endsWith(`.markdown`))return de(await e.text(),e.name.replace(/\.(md|markdown)$/i,``));let n=C(await e.text(),e.name.replace(/\.txt$/i,``));return n.sourceType=`txt`,n}var ge=[{id:`af_heart`,engine:`kokoro`,name:`Heart (US)`,lang:`en-US`,gender:`F`,note:`Grade A · Warm & expressive flagship`},{id:`af_bella`,engine:`kokoro`,name:`Bella (US)`,lang:`en-US`,gender:`F`,note:`Grade A- · Clear audiobook narrator`},{id:`af_sky`,engine:`kokoro`,name:`Sky (US)`,lang:`en-US`,gender:`F`,note:`Bright & conversational`},{id:`af_nova`,engine:`kokoro`,name:`Nova (US)`,lang:`en-US`,gender:`F`,note:`Calm studio podcast tone`},{id:`af_nicole`,engine:`kokoro`,name:`Nicole (US)`,lang:`en-US`,gender:`F`,note:`Soft intimate narration`},{id:`am_adam`,engine:`kokoro`,name:`Adam (US)`,lang:`en-US`,gender:`M`,note:`Deep authoritative narrator`},{id:`am_michael`,engine:`kokoro`,name:`Michael (US)`,lang:`en-US`,gender:`M`,note:`Balanced documentary voice`},{id:`bf_emma`,engine:`kokoro`,name:`Emma (UK)`,lang:`en-GB`,gender:`F`,note:`Crisp British narrator`},{id:`bm_george`,engine:`kokoro`,name:`George (UK)`,lang:`en-GB`,gender:`M`,note:`Classic British audiobook`},{id:`bm_daniel`,engine:`kokoro`,name:`Daniel (UK)`,lang:`en-GB`,gender:`M`,note:`Modern British studio`}],_e=[{id:`it_IT-riccardo-x_low`,engine:`piper`,name:`Riccardo (IT)`,lang:`it-IT`,gender:`M`,note:`Fast Italian VITS (~18 MB)`},{id:`en_US-lessac-medium`,engine:`piper`,name:`Lessac (US)`,lang:`en-US`,gender:`F`,note:`High-clarity US English VITS`},{id:`en_US-ryan-medium`,engine:`piper`,name:`Ryan (US)`,lang:`en-US`,gender:`M`,note:`Natural US Male VITS`},{id:`en_GB-alba-medium`,engine:`piper`,name:`Alba (UK)`,lang:`en-GB`,gender:`F`,note:`Scottish/British VITS`},{id:`es_ES-davefx-medium`,engine:`piper`,name:`DaveFX (ES)`,lang:`es-ES`,gender:`M`,note:`Spanish Castilian VITS`},{id:`fr_FR-siwis-medium`,engine:`piper`,name:`Siwis (FR)`,lang:`fr-FR`,gender:`F`,note:`French studio VITS`},{id:`de_DE-thorsten-medium`,engine:`piper`,name:`Thorsten (DE)`,lang:`de-DE`,gender:`M`,note:`German natural VITS`},{id:`pt_BR-faber-medium`,engine:`piper`,name:`Faber (PT-BR)`,lang:`pt-BR`,gender:`M`,note:`Brazilian Portuguese VITS`},{id:`zh_CN-huayan-medium`,engine:`piper`,name:`Huayan (ZH)`,lang:`zh-CN`,gender:`F`,note:`Mandarin Chinese VITS`}];function w(e){return e===`kokoro`?ge:_e}function ve(e){let t=new DataView(e),n=t.getUint16(22,!0)||1,r=t.getUint32(24,!0)||22050,i=t.getUint16(34,!0)||16,a=12,o=44,s=e.byteLength-44;for(;a+8<=e.byteLength;){let n=String.fromCharCode(t.getUint8(a),t.getUint8(a+1),t.getUint8(a+2),t.getUint8(a+3)),r=t.getUint32(a+4,!0);if(n===`data`){o=a+8,s=Math.min(r,e.byteLength-o);break}a+=8+r}let c=i/8,l=Math.floor(s/(c*n)),u=new Float32Array(l);if(i===16)for(let e=0;e<l;e++){let r=t.getInt16(o+e*2*n,!0);u[e]=r/32768}else if(i===32)for(let e=0;e<l;e++)u[e]=t.getFloat32(o+e*4*n,!0);return{pcm:u,sampleRate:r}}var ye=class{worker=null;cancelled=!1;piperVoiceLoaded=null;cancel(){this.cancelled=!0,this.worker?.postMessage({type:`cancel`})}async synthesize(e,t){if(this.cancelled=!1,e.length===0)throw Error(`No text to synthesize.`);return t.engine===`kokoro`?this.runKokoro(e,t):this.runPiper(e,t)}runKokoro(e,t){this.worker||=new Worker(new URL(new URL(`ttsWorker-BM400Zcq.js`,import.meta.url).href,``+import.meta.url),{type:`module`});let n=this.worker;return new Promise((r,i)=>{let o=[];n.onmessage=e=>{let n=e.data;if(n.type===`status`)t.onStatus(n.message,n.progress??0,n.activeDevice);else if(n.type===`chunk`)o.push({pcm:n.pcm,pauseAfterMs:n.pauseAfterMs}),t.onStatus(`Synthesized ${n.index+1} / ${n.total} segments`,(n.index+1)/Math.max(1,n.total));else if(n.type===`done`){let e=a(o,n.sampleRate,t.trimSilence);r({pcm:e,sampleRate:n.sampleRate,durationSec:e.length/n.sampleRate,chunkCount:o.length})}else n.type===`cancelled`?i(Error(`Synthesis cancelled by user.`)):n.type===`error`&&i(Error(n.error))},n.onerror=e=>i(Error(e.message||`Kokoro worker error`)),n.postMessage({type:`synthesize`,chunks:e,voice:t.voice,speed:t.speed,dtype:t.dtype,device:t.device})})}async runPiper(e,t){t.onStatus(`Loading Piper VITS voice (${t.voice})...`,.02,`WASM`);let n=await S(()=>import(`./piper-tts-web-CJRN-1N1.js`),[],import.meta.url),r=n.TtsSession;this.piperVoiceLoaded&&this.piperVoiceLoaded!==t.voice&&(r._instance=void 0);let i=await n.TtsSession.create({voiceId:t.voice,wasmPaths:be(),progress:e=>{if(e.total>0){let n=e.loaded/e.total;t.onStatus(`Downloading Piper voice (${Math.round(n*100)}%)`,n*.2,`WASM`)}}});this.piperVoiceLoaded=t.voice;let o=[],s=22050;for(let n=0;n<e.length;n++){if(this.cancelled)throw Error(`Synthesis cancelled by user.`);t.onStatus(`Synthesizing segment ${n+1} / ${e.length} (Piper VITS)`,.2+n/e.length*.8,`WASM`);let r=ve(await(await i.predict(e[n].text)).arrayBuffer());s=r.sampleRate,o.push({pcm:r.pcm,pauseAfterMs:e[n].pauseAfterMs})}let c=a(o,s,t.trimSilence);return{pcm:c,sampleRate:s,durationSec:c.length/s,chunkCount:o.length}}};function be(){let e=`https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize`;return{onnxWasm:void 0,piperData:`${e}.data`,piperWasm:`${e}.wasm`}}`serviceWorker`in navigator&&navigator.serviceWorker.register(`./sw.js`,{scope:`./`});var xe=`Welcome to VoxForge Studio. Drop any PDF, EPUB, Markdown, or text file to generate natural neural speech right inside your browser, completely free and private. Once synthesized, export mastered MP3 files at multiple bitrates and file sizes instantaneously.`,T=document.getElementById(`app`),Se=new ye,E=`studio`,D=C(xe,`VoxForge Demo`),O=xe,k=`kokoro`,A=`af_heart`,j=`q8`,M=`auto`,N=1,P=650,F=!0,I=!0,L=`podcast_std`,R=!1,z=`Ready · 100% Free Local Neural TTS`,B=0,V=`Checking GPU...`,H=null,U=new Map,W=`podcast_std`,G=null,K=[];async function Ce(){let e=navigator;if(e.gpu)try{V=await e.gpu.requestAdapter()?`WebGPU Accelerated`:`WASM CPU Ready`,Q();return}catch{}V=`WASM CPU Ready`,Q()}function we(){return D.sections.reduce((e,t)=>t.enabled?e+t.wordCount:e,0)}function Te(){return f.find(e=>e.id===L)??f[2]}function q(e,t){let n=URL.createObjectURL(e),r=document.createElement(`a`);r.href=n,r.download=t,r.click(),setTimeout(()=>URL.revokeObjectURL(n),5e3)}function J(e){return e.toLowerCase().replace(/[^a-z0-9-_]+/gi,`-`).replace(/^-|-$/g,``)||`voxforge-audio`}function Ee(e,t,n=0){let r=e.getContext(`2d`);if(!r)return;let i=Math.min(window.devicePixelRatio||1,2),a=e.clientWidth||500,o=e.clientHeight||76;e.width=Math.round(a*i),e.height=Math.round(o*i),r.scale(i,i),r.clearRect(0,0,a,o);let s=a/t.length,c=o/2;t.forEach((e,i)=>{let a=i*s,l=Math.max(4,e*(o-14)),u=i/t.length<=n;r.fillStyle=u?`#38bdf8`:`#334155`,r.fillRect(a+.8,c-l/2,Math.max(1.5,s-1.6),l)})}async function De(e){R=!0,z=`Parsing ${e.name}...`,B=.1,Q();try{D=await he(e),O=D.sections.map(e=>e.text).join(`

`),z=`Loaded "${D.title}" (${D.sections.length} sections · ${D.totalWords} words)`,B=0}catch(e){z=`Parse error: ${e instanceof Error?e.message:String(e)}`}finally{R=!1,Q()}}async function Oe(){let e=y(D.sections,230,P);if(e.length===0)z=`Please enter text or select at least one chapter/page.`,Q();else{R=!0,U.clear(),G&&=(URL.revokeObjectURL(G),null),B=.02,z=`Starting ${k===`kokoro`?`Kokoro-82M`:`Piper VITS`} (${e.length} segments)...`,Q();try{let t=await Se.synthesize(e,{engine:k,voice:A,speed:N,dtype:j,device:M,trimSilence:I,onStatus:(e,t,n)=>{z=e,B=t*.88,n&&(V=`${n.toUpperCase()} Active`),X()}});H=t;let n=Te();z=`Mastering & LAME MP3 encoding (${n.kbps} kbps)...`,B=.92,X();let r=d(t.pcm,t.sampleRate,n,F,e=>{B=.9+e*.1,X()});U.set(n.id,r),W=n.id,G=URL.createObjectURL(r.blob),z=`Complete! ${x(r.durationSec)} audio -> ${b(r.bytes)} MP3 (${r.compressionRatio.toFixed(1)}× smaller than WAV)`,B=1}catch(e){z=`Error: ${e instanceof Error?e.message:String(e)}`,B=0}finally{R=!1,Q()}}}function Y(e){if(!H)return null;let t=U.get(e);if(t)return t;let n=f.find(t=>t.id===e);if(!n)return null;let r=d(H.pcm,H.sampleRate,n,F);return U.set(e,r),r}async function ke(){if(!H)return;z=`Encoding all 6 MP3 compression levels into ZIP...`,Q();let e=new r.default,t=J(D.title);for(let n of f){let r=Y(n.id);r&&e.file(`${t}-${n.kbps}kbps-${n.channels===1?`mono`:`stereo`}.mp3`,r.blob)}let n=await e.generateAsync({type:`blob`});q(n,`${t}-all-mp3-sizes.zip`),z=`Exported ZIP with all 6 MP3 compression sizes (${b(n.size)})`,Q()}function X(){let e=document.getElementById(`prog-fill`),t=document.getElementById(`prog-text`);e&&(e.style.width=`${Math.round(B*100)}%`),t&&(t.textContent=z)}async function Z(){K=await ee(),Q()}function Q(){let e=we(),t=re(e,N),n=y(D.sections,230,P).length,r=w(k);T.innerHTML=`
    <header class="topbar">
      <div class="brand">
        <h1>🎙 VoxForge Studio</h1>
        <p>PDF · EPUB · Markdown · Text → Free Local SOTA Neural TTS → Multi-Compression MP3</p>
      </div>
      <div class="badges">
        <span class="badge good">⚡ ${V}</span>
        <span class="badge">🔒 100% Free & Local</span>
        <div class="tabs">
          <button class="${E===`studio`?`active`:``}" id="tab-studio">Studio</button>
          <button class="${E===`vault`?`active`:``}" id="tab-vault">Vault (${K.length})</button>
        </div>
      </div>
    </header>

    ${E===`vault`?je():Ae(e,t,n,r)}
  `,T.querySelector(`#tab-studio`).addEventListener(`click`,()=>{E=`studio`,Q()}),T.querySelector(`#tab-vault`).addEventListener(`click`,()=>{E=`vault`,Z()}),E===`vault`?Ne():Me()}function Ae(e,t,n,r){let i=U.get(W);return`
    <div class="grid-2">
      <!-- 1. DOCUMENT & TEXT INGESTION -->
      <section class="card">
        <h2>1. Document or Text Input <span class="badge">${D.sourceType.toUpperCase()}</span></h2>
        <div class="dropzone" id="dropzone">
          <strong>📄 Drop PDF, EPUB, Markdown (.md), or Text (.txt) here</strong>
          <small>or click to browse from your phone / computer</small>
          <input type="file" id="file-input" accept=".pdf,.epub,.md,.markdown,.txt,application/pdf,application/epub+zip,text/plain,text/markdown" hidden />
        </div>

        <label class="field">Document Title
          <input type="text" id="doc-title" value="${$(D.title)}" />
        </label>

        ${D.sections.length>1?`
          <div class="row" style="justify-content:space-between">
            <span style="font-size:12px;color:var(--muted)">Chapters / Pages (${D.sections.filter(e=>e.enabled).length}/${D.sections.length} selected)</span>
            <div style="display:flex;gap:6px;flex:0 0 auto">
              <button id="sec-all" style="padding:4px 8px;font-size:11px">All</button>
              <button id="sec-first5" style="padding:4px 8px;font-size:11px">First 5</button>
              <button id="sec-none" style="padding:4px 8px;font-size:11px">None</button>
            </div>
          </div>
          <div class="sections-box">
            ${D.sections.map(e=>`
              <div class="sec-item">
                <label>
                  <input type="checkbox" data-sec-id="${e.id}" ${e.enabled?`checked`:``} />
                  <span>${$(e.title)}</span>
                </label>
                <span style="color:var(--muted)">${e.wordCount} w</span>
              </div>`).join(``)}
          </div>`:`
          <label class="field">Direct Text (paste or edit)
            <textarea id="direct-text">${$(O)}</textarea>
          </label>`}

        <div class="stats-strip">
          <span class="stat-pill"><b>${e.toLocaleString()}</b> words</span>
          <span class="stat-pill">Est. <b>${x(t)}</b></span>
          <span class="stat-pill"><b>${n}</b> neural chunks</span>
        </div>
      </section>

      <!-- 2. SOTA NEURAL TTS ENGINE -->
      <section class="card">
        <h2>2. Free SOTA Neural TTS Engine</h2>
        <div class="row">
          <button id="eng-kokoro" class="${k===`kokoro`?`active`:``}">
            🌟 Kokoro-82M v1.0<br/><small style="font-weight:400;color:var(--muted)">SOTA Studio English · WebGPU/WASM</small>
          </button>
          <button id="eng-piper" class="${k===`piper`?`active`:``}">
            🌍 Piper Neural VITS<br/><small style="font-weight:400;color:var(--muted)">Multilingual (IT/EN/ES/FR/DE) · Fast</small>
          </button>
        </div>

        <label class="field">Voice Model
          <select id="voice-sel">
            ${r.map(e=>`<option value="${e.id}" ${e.id===A?`selected`:``}>${e.name} [${e.gender}] — ${e.note}</option>`).join(``)}
          </select>
        </label>

        ${k===`kokoro`?`
          <div class="row">
            <label class="field">Model Quantization
              <select id="dtype-sel">
                <option value="q8" ${j===`q8`?`selected`:``}>q8 (~92 MB · Best Quality/Size)</option>
                <option value="q4" ${j===`q4`?`selected`:``}>q4 (~45 MB · Fast Mobile)</option>
                <option value="fp32" ${j===`fp32`?`selected`:``}>fp32 (WebGPU Max Precision)</option>
              </select>
            </label>
            <label class="field">Compute Device
              <select id="dev-sel">
                <option value="auto" ${M===`auto`?`selected`:``}>Auto (WebGPU → WASM)</option>
                <option value="webgpu" ${M===`webgpu`?`selected`:``}>WebGPU</option>
                <option value="wasm" ${M===`wasm`?`selected`:``}>WASM CPU</option>
              </select>
            </label>
          </div>`:``}

        <div class="row">
          <label class="field">Speaking Speed: <b>${N.toFixed(2)}×</b>
            <input type="range" id="speed-rng" min="0.75" max="1.45" step="0.05" value="${N}" />
          </label>
          <label class="field">Chapter Pause: <b>${P} ms</b>
            <input type="range" id="pause-rng" min="250" max="1100" step="50" value="${P}" />
          </label>
        </div>

        <label class="toggle-line">
          <input type="checkbox" id="chk-master" ${F?`checked`:``} />
          <span>Broadcast Loudness Mastering (-16 LUFS RMS + Soft Limiter)</span>
        </label>
        <label class="toggle-line">
          <input type="checkbox" id="chk-trim" ${I?`checked`:``} />
          <span>Trim Dead Edge Silence Between Sentences</span>
        </label>
      </section>
    </div>

    <!-- 3. MP3 COMPRESSION & SIZE PRESETS -->
    <section class="card">
      <h2>3. MP3 Compression & File Size Preset <span style="font-size:12px;color:var(--muted)">LAME MP3 · Re-encode any size instantly after synthesis</span></h2>
      <div class="preset-grid">
        ${f.map(e=>{let n=ie(t,e.kbps);return`
            <button class="preset-card ${e.id===L?`selected`:``}" data-preset="${e.id}">
              <div class="top">
                <span>${e.kbps} kbps · ${e.channels===1?`Mono`:`Stereo`}</span>
                <span class="tag">${e.badge}</span>
              </div>
              <small>${e.name} (${e.sampleRate/1e3} kHz)</small>
              <span class="est">Est. ${b(n)}</span>
            </button>
          `}).join(``)}
      </div>

      <div class="row">
        <button id="btn-run" class="primary" ${R?`disabled`:``}>
          ${R?`⏳ Synthesizing Speech...`:`⚡ Synthesize Speech & Encode ${Te().kbps} kbps MP3`}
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
          <button id="btn-dl-active" class="primary">⬇ Download ${i.preset.kbps}k MP3 (${b(i.bytes)})</button>
          <button id="btn-save-vault">💾 Save to Offline Vault</button>
          <button id="btn-dl-wav">🎼 Lossless WAV (${b(i.rawWavBytes)})</button>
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
                  <td>${t?`<b style="color:var(--good)">${b(t.bytes)}</b>`:`~${b(ie(H.durationSec,e.kbps))}`}</td>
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
  `}function je(){return K.length===0?`<section class="card"><h2>Offline Audiobook Vault</h2><p style="color:var(--muted)">No saved MP3 audiobooks yet. Generate an MP3 in Studio and click "Save to Offline Vault" to keep it playable offline.</p></section>`:`
    <section class="card">
      <h2>Offline Audiobook Vault (${K.length} saved locally in IndexedDB)</h2>
      <div class="vault-list">
        ${K.map(e=>`
          <div class="vault-item">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <b>${$(e.title)}</b>
                <div style="font-size:11px;color:var(--muted)">${e.engine} · ${e.voice} · ${e.presetName} (${e.kbps} kbps) · ${x(e.durationSec)} · ${b(e.bytes)}</div>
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
  `}function Me(){let e=T.querySelector(`#dropzone`),t=T.querySelector(`#file-input`);e.addEventListener(`click`,()=>t.click()),e.addEventListener(`dragover`,t=>{t.preventDefault(),e.classList.add(`dragover`)}),e.addEventListener(`dragleave`,()=>e.classList.remove(`dragover`)),e.addEventListener(`drop`,t=>{t.preventDefault(),e.classList.remove(`dragover`);let n=t.dataTransfer?.files?.[0];n&&De(n)}),t.addEventListener(`change`,()=>{let e=t.files?.[0];e&&De(e)});let n=T.querySelector(`#doc-title`);n.addEventListener(`input`,()=>{D.title=n.value});let r=T.querySelector(`#direct-text`);r&&r.addEventListener(`input`,()=>{O=r.value,D=C(O,D.title||`Untitled Note`);let e=T.querySelector(`.stats-strip`);if(e){let t=we();e.innerHTML=`<span class="stat-pill"><b>${t.toLocaleString()}</b> words</span>
          <span class="stat-pill">Est. <b>${x(re(t,N))}</b></span>
          <span class="stat-pill"><b>${y(D.sections,230,P).length}</b> neural chunks</span>`}}),T.querySelector(`#sec-all`)?.addEventListener(`click`,()=>{D.sections.forEach(e=>e.enabled=!0),Q()}),T.querySelector(`#sec-first5`)?.addEventListener(`click`,()=>{D.sections.forEach((e,t)=>e.enabled=t<5),Q()}),T.querySelector(`#sec-none`)?.addEventListener(`click`,()=>{D.sections.forEach(e=>e.enabled=!1),Q()}),T.querySelectorAll(`[data-sec-id]`).forEach(e=>{e.addEventListener(`change`,()=>{let t=e.getAttribute(`data-sec-id`),n=D.sections.find(e=>e.id===t);n&&(n.enabled=e.checked),Q()})}),T.querySelector(`#eng-kokoro`)?.addEventListener(`click`,()=>{k=`kokoro`,A=w(`kokoro`)[0].id,Q()}),T.querySelector(`#eng-piper`)?.addEventListener(`click`,()=>{k=`piper`,A=w(`piper`)[0].id,Q()}),T.querySelector(`#voice-sel`).addEventListener(`change`,e=>{A=e.target.value}),T.querySelector(`#dtype-sel`)?.addEventListener(`change`,e=>{j=e.target.value}),T.querySelector(`#dev-sel`)?.addEventListener(`change`,e=>{M=e.target.value}),T.querySelector(`#speed-rng`).addEventListener(`input`,e=>{N=Number(e.target.value),Q()}),T.querySelector(`#pause-rng`).addEventListener(`input`,e=>{P=Number(e.target.value),Q()}),T.querySelector(`#chk-master`).addEventListener(`change`,e=>{F=e.target.checked}),T.querySelector(`#chk-trim`).addEventListener(`change`,e=>{I=e.target.checked}),T.querySelectorAll(`[data-preset]`).forEach(e=>{e.addEventListener(`click`,()=>{L=e.getAttribute(`data-preset`),Q()})}),T.querySelector(`#btn-run`)?.addEventListener(`click`,()=>void Oe()),T.querySelector(`#btn-cancel`)?.addEventListener(`click`,()=>Se.cancel());let i=T.querySelector(`#waveform`),a=T.querySelector(`#audio-player`);if(i&&H){let e=l(H.pcm,140);Ee(i,e,0),a&&(a.addEventListener(`timeupdate`,()=>{let t=a.duration?a.currentTime/a.duration:0;Ee(i,e,t)}),i.addEventListener(`click`,e=>{let t=i.getBoundingClientRect(),n=Math.max(0,Math.min(1,(e.clientX-t.left)/t.width));a.duration&&(a.currentTime=n*a.duration)}))}T.querySelector(`#btn-dl-active`)?.addEventListener(`click`,()=>{let e=U.get(W);e&&q(e.blob,`${J(D.title)}-${e.preset.kbps}kbps.mp3`)}),T.querySelector(`#btn-save-vault`)?.addEventListener(`click`,async()=>{let e=U.get(W);e&&(await g({id:`vf-${Date.now()}`,title:D.title,engine:k===`kokoro`?`Kokoro-82M`:`Piper VITS`,voice:A,presetName:e.preset.name,kbps:e.preset.kbps,durationSec:e.durationSec,bytes:e.bytes,createdAt:Date.now(),blob:e.blob}),z=`Saved "${D.title}" to Offline Vault!`,await Z())}),T.querySelector(`#btn-dl-wav`)?.addEventListener(`click`,()=>{H&&q(u(H.pcm,H.sampleRate),`${J(D.title)}-lossless.wav`)}),T.querySelector(`#btn-dl-zip`)?.addEventListener(`click`,()=>void ke()),T.querySelectorAll(`[data-enc-dl]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=Y(e.getAttribute(`data-enc-dl`));t&&(q(t.blob,`${J(D.title)}-${t.preset.kbps}kbps.mp3`),Q())})}),T.querySelectorAll(`[data-enc-play]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.getAttribute(`data-enc-play`),n=Y(t);n&&(G&&URL.revokeObjectURL(G),W=t,G=URL.createObjectURL(n.blob),Q())})})}function Ne(){T.querySelectorAll(`[data-v-dl]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=K.find(t=>t.id===e.getAttribute(`data-v-dl`));t&&q(t.blob,`${J(t.title)}-${t.kbps}kbps.mp3`)})}),T.querySelectorAll(`[data-v-del]`).forEach(e=>{e.addEventListener(`click`,async()=>{await te(e.getAttribute(`data-v-del`)),await Z()})})}function $(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}Ce(),Z(),Q();export{S as t};