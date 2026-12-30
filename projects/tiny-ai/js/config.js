/* Tiny AI — verified models, backends and bilingual strings */

export const HF_API = 'https://huggingface.co/api/models/';
export const LIB_VERSIONS = Object.freeze({ transformers: '4.4.0', webllm: '0.2.89' });
export const TRANSFORMERS_URL = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${LIB_VERSIONS.transformers}`;
export const WEBLLM_URL = `https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@${LIB_VERSIONS.webllm}/+esm`;
export const WEBLLM_CONFIG = `https://raw.githubusercontent.com/mlc-ai/web-llm/v${LIB_VERSIONS.webllm}/src/config.ts`;
export const OPENROUTER = 'https://openrouter.ai/api/v1';

/*
 * Local catalog — verified on 2026-12-29 against Hugging Face API and WebLLM 0.2.89.
 * - transformersjs: `dtypes` lists only files that exist in /onnx; `devices` lists
 *   where those files can actually run (q4f16 needs WebGPU, q4 works on WASM too).
 * - webgpu: `size` is the minimum VRAM reported by prebuiltAppConfig, `features`
 *   lists adapter features required by the model.
 * - openrouter: fallback list; the live free text models are discovered at runtime.
 */
export const MODELS = {
  transformersjs: [
    /* small instruct — reliable on WASM and WebGPU */
    { id:'onnx-community/SmolLM2-135M-Instruct-ONNX-GQA', label:'SmolLM2 135M GQA ⭐', size:112, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/SmolLM2-360M-Instruct-ONNX', label:'SmolLM2 360M', size:260, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/LFM2.5-350M-ONNX', label:'LFM 2.5 350M', size:243, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/functiongemma-270m-it-ONNX', label:'FunctionGemma 270M', size:406, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/gemma-3-270m-it-ONNX', label:'Gemma 3 270M ⭐', size:260, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/Qwen2.5-0.5B-Instruct', label:'Qwen 2.5 0.5B Instruct', size:461, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/Qwen3.5-0.8B-Text-ONNX', label:'Qwen 3.5 0.8B Text', size:448, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/Qwen3-0.6B-ONNX-OPT', label:'Qwen3 0.6B (OPT)', size:339, tier:'small', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    /* medium — WebGPU recommended, WASM fallback when memory allows */
    { id:'onnx-community/gemma-3-1b-it-ONNX-GQA', label:'Gemma 3 1B GQA', size:728, tier:'medium', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/Qwen3-1.7B-ONNX', label:'Qwen3 1.7B', size:1360, tier:'medium', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/LFM3-1.7B-ONNX', label:'LFM3 1.7B', size:1038, tier:'medium', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    { id:'onnx-community/Llama-3.2-1B-Instruct-ONNX', label:'Llama 3.2 1B', size:1039, tier:'medium', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu','wasm'] },
    /* large — WebGPU only (no WASM-compatible 4-bit export) */
    { id:'onnx-community/Qwen3-4B-ONNX', label:'Qwen3 4B', size:2702, tier:'large', verified:true, chat:true, dtypes:['q4f16','fp16'], devices:['webgpu'] },
    { id:'onnx-community/Phi-4-mini-instruct-ONNX', label:'Phi 4 Mini', size:2433, tier:'large', verified:true, chat:true, dtypes:['q4f16','q4'], devices:['webgpu'] }
  ],
  webgpu: [
    /* Verified against @mlc-ai/web-llm 0.2.89 prebuiltAppConfig (v0.2.89 tag).
       size = vram_required_MB; features = required_features. */
    { id:'SmolLM2-135M-Instruct-q0f16-MLC', label:'SmolLM2 135M (q0f16)', size:359, tier:'small', verified:true, vram:true, features:['shader-f16'] },
    { id:'SmolLM2-360M-Instruct-q4f16_1-MLC', label:'SmolLM2 360M', size:376, tier:'small', verified:true, vram:true, features:['shader-f16'] },
    { id:'gemma3-1b-it-q4f16_1-MLC', label:'Gemma 3 1B', size:711, tier:'medium', verified:true, vram:true },
    { id:'Llama-3.2-1B-Instruct-q4f16_1-MLC', label:'Llama 3.2 1B', size:879, tier:'medium', verified:true, vram:true },
    { id:'LFM2.5-1.2B-Instruct-q4f16_1-MLC', label:'LFM 2.5 1.2B', size:1001, tier:'medium', verified:true, vram:true, features:['shader-f16'] },
    { id:'Qwen3-0.6B-q4f16_1-MLC', label:'Qwen3 0.6B', size:1403, tier:'medium', verified:true, vram:true },
    { id:'Qwen3.5-0.8B-q4f16_1-MLC', label:'Qwen 3.5 0.8B', size:1629, tier:'medium', verified:true, vram:true },
    { id:'SmolLM2-1.7B-Instruct-q4f16_1-MLC', label:'SmolLM2 1.7B', size:1774, tier:'medium', verified:true, vram:true, features:['shader-f16'] },
    { id:'Qwen3-1.7B-q4f16_1-MLC', label:'Qwen3 1.7B', size:2036, tier:'large', verified:true, vram:true },
    { id:'SmolLM3-3B-q4f16_1-MLC', label:'SmolLM3 3B', size:2053, tier:'large', verified:true, vram:true, features:['shader-f16'] },
    { id:'Qwen3.5-2B-q4f16_1-MLC', label:'Qwen 3.5 2B', size:2245, tier:'large', verified:true, vram:true },
    { id:'gemma-4-E2B-it-q4f16_1-MLC', label:'Gemma 4 E2B', size:3387, tier:'large', verified:true, vram:true, features:['shader-f16'] },
    { id:'Qwen3-4B-q4f16_1-MLC', label:'Qwen3 4B', size:3431, tier:'large', verified:true, vram:true },
    { id:'Phi-4-mini-instruct-q4f16_1-MLC', label:'Phi 4 Mini', size:3437, tier:'large', verified:true, vram:true },
    { id:'Qwen3.5-4B-q4f16_1-MLC', label:'Qwen 3.5 4B', size:3867, tier:'large', verified:true, vram:true }
  ],
  openrouter: [
    /* Fallback; refreshed at runtime from /api/v1/models (free text models). */
    { id:'liquid/lfm-3-1.7b:free', label:'LiquidAI: LFM3-1.7B', tier:'cloud' },
    { id:'z-ai/glm-5.3:free', label:'Z.ai: GLM 5.3', tier:'cloud' },
    { id:'google/gemma-4-26b-a4b-it:free', label:'Google: Gemma 4 26B A4B', tier:'cloud' },
    { id:'nvidia/nemotron-3.5-lightning:free', label:'NVIDIA: Nemotron 3.5 Lightning', tier:'cloud' },
    { id:'prime-intellect/intellect-4:free', label:'Prime Intellect: INTELLECT-4', tier:'cloud' },
    { id:'recursive/flint-v1.1:free', label:'Recursive: Flint 1.1', tier:'cloud' }
  ]
};

export const BACKENDS = [
  { id:'transformersjs', en:'In-browser · Transformers.js', it:'Nel browser · Transformers.js', icon:'⚡', recommended:true },
  { id:'webgpu', en:'In-browser · WebLLM (WebGPU)', it:'Nel browser · WebLLM (WebGPU)', icon:'🚀' },
  { id:'openrouter', en:'Cloud · OpenRouter', it:'Cloud · OpenRouter', icon:'☁️' },
  { id:'server', en:'Advanced · Local server', it:'Avanzate · Server locale', icon:'🖥️', advanced:true }
];

export const TIERS = {
  tiny: { en:'Tiny · <50 MB', it:'Micro · <50 MB', color:'#5ef0a8' },
  small: { en:'Small · <500 MB', it:'Piccoli · <500 MB', color:'#4de8ff' },
  medium: { en:'Medium · <2 GB', it:'Medi · <2 GB', color:'#ffd166' },
  large: { en:'Large · >2 GB', it:'Grandi · >2 GB', color:'#ff6b9d' },
  cloud: { en:'Cloud · API key', it:'Cloud · chiave API', color:'#a98bff' }
};

export const PRESETS = [
  { id:'balanced', en:'Balanced', it:'Bilanciato', temperature:0.7, maxTokens:256, system:'' },
  { id:'creative', en:'Creative', it:'Creativo', temperature:1.1, maxTokens:384, system:'You are a creative writing partner.' },
  { id:'precise', en:'Precise', it:'Preciso', temperature:0.2, maxTokens:256, system:'Answer concisely and factually.' },
  { id:'code', en:'Code', it:'Codice', temperature:0.3, maxTokens:512, system:'You are a senior developer. Answer with clean code and brief explanations.' }
];

export const DEFAULT_SETTINGS = Object.freeze({
  backend:'transformersjs', model:'onnx-community/SmolLM2-135M-Instruct-ONNX-GQA',
  device:'auto', temperature:0.7, maxTokens:256, theme:'dark', lang:'en', showAdvanced:false,
  serverUrl:'http://127.0.0.1:11434/api/chat', serverModel:'llama3.2'
});

export const STR = {
  it: {
    skip:'Vai al contenuto', title:'TINY AI', tagline:'Modelli reali, nel tuo browser. Nessun server, nessuna chiave.',
    backend:'Backend', model:'Modello', device:'Dispositivo', tokens:'Token', temperature:'Temperatura',
    system:'Prompt di sistema', preset:'Preset', conversations:'Conversazioni', newChat:'Nuova chat',
    clearChat:'Pulisci chat', clearCache:'Cancella cache modelli', apiKey:'Chiave API',
    send:'Invia', typeMessage:'Scrivi un messaggio…', thinking:'Pensiero…', loading:'Caricamento modello…',
    verify:'Verifica modelli', verified:'Verificato', unavailable:'Non disponibile', online:'Online',
    offline:'Offline', capabilities:'Capacità dispositivo', ram:'RAM stimata', download:'Download stimato',
    speed:'Velocità', tokensPerSec:'token/s', copy:'Copia', copied:'Copiato', exportMd:'Esporta MD',
    exportJson:'Esporta JSON', delete:'Elimina', search:'Cerca chat…', settings:'Impostazioni',
    advanced:'Avanzate', errors:'Errore', noModels:'Nessun modello compatibile',
    modelReady:'Modello pronto', modelError:'Impossibile caricare il modello', stop:'Ferma',
    welcome:'Scegli un modello verificato e inizia a chattare. I modelli piccoli girano anche su iPhone via WASM.',
    lang:'IT / EN', theme:'Tema', ok:'OK', cancel:'Annulla', confirmClear:'Cancellare tutti i modelli salvati?',
    context:'Contesto', memory:'Memoria', gpu:'WebGPU', wasm:'WASM', webnn:'WebNN', unsupported:'Non supportato',
    shaderF16:'Shader F16', vram:'VRAM', server:'Server locale (Ollama)',
    serverUrl:'URL endpoint', serverModel:'Nome modello',
    serverHint:'Configura URL e modello del server locale nelle Impostazioni.',
    verifyHint:'Verifica gli ID e i requisiti dei modelli per il backend selezionato.',
    needWebgpu:'Richiede WebGPU', needF16:'Richiede shader-f16', needMemory:'Memoria insufficiente',
    needWasm:'WASM non disponibile', serverNotConfigured:'Configura URL e modello del server locale'
  },
  en: {
    skip:'Skip to content', title:'TINY AI', tagline:'Real models, in your browser. No server, no key.',
    backend:'Backend', model:'Model', device:'Device', tokens:'Tokens', temperature:'Temperature',
    system:'System prompt', preset:'Preset', conversations:'Conversations', newChat:'New chat',
    clearChat:'Clear chat', clearCache:'Clear model cache', apiKey:'API key',
    send:'Send', typeMessage:'Type a message…', thinking:'Thinking…', loading:'Loading model…',
    verify:'Verify models', verified:'Verified', unavailable:'Unavailable', online:'Online',
    offline:'Offline', capabilities:'Device capabilities', ram:'Estimated RAM', download:'Estimated download',
    speed:'Speed', tokensPerSec:'tok/s', copy:'Copy', copied:'Copied', exportMd:'Export MD',
    exportJson:'Export JSON', delete:'Delete', search:'Search chats…', settings:'Settings',
    advanced:'Advanced', errors:'Error', noModels:'No compatible models',
    modelReady:'Model ready', modelError:'Could not load model', stop:'Stop',
    welcome:'Pick a verified model and start chatting. Small models run on iPhone via WASM too.',
    lang:'IT / EN', theme:'Theme', ok:'OK', cancel:'Cancel', confirmClear:'Delete all cached models?',
    context:'Context', memory:'Memory', gpu:'WebGPU', wasm:'WASM', webnn:'WebNN', unsupported:'Unsupported',
    shaderF16:'Shader F16', vram:'VRAM', server:'Local server (Ollama)',
    serverUrl:'Endpoint URL', serverModel:'Model name',
    serverHint:'Set the local server URL and model in Settings.',
    verifyHint:'Verify model IDs and requirements for the selected backend.',
    needWebgpu:'Requires WebGPU', needF16:'Requires shader-f16', needMemory:'Not enough memory',
    needWasm:'WASM unavailable', serverNotConfigured:'Configure the local server URL and model'
  }
};
