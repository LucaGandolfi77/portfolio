# VoxForge Studio: analisi audiolibri in italiano

Data: 22-23 dicembre 2026 · Versione analizzata: 1.0.0 (pubblicata) → corretta in 1.1.0 (branch `claude/audiolibro-analisi`, non pubblicata)

## 1. In breve

- **Il progetto è `projects/voxforge-studio`**: è l'unico che trasforma PDF, EPUB, Markdown e TXT in audio (MP3/WAV/ZIP). Gli altri candidati (`shhh-reader`, `silent-voice-reader`, `reader`) sono lettori, non generano audiolibri.
- **Prima delle correzioni l'italiano non funzionava affatto.** L'unica voce italiana (Piper *Riccardo*) falliva sempre con `no available backend found` (404 su cdnjs), sia in locale sia sul sito pubblicato. Il motore predefinito, Kokoro, nel browser ha solo voci inglesi.
- **Dopo le correzioni funziona**: TXT, EPUB, PDF e Markdown italiani diventano audio sul dispositivo, anche offline dopo il primo utilizzo. La voce Riccardo è comprensibile, ma è di qualità bassa (16 kHz, timbro metallico). Sbaglia ancora alcune parole straniere e qualche accento.
- **Il testo dei libri non lascia mai il dispositivo.** In rete passano solo download di file statici: il modello vocale da Hugging Face, il fonemizzatore da jsDelivr e, per Kokoro, il runtime da jsDelivr.
- **Il limite principale è la memoria.** Tutto il libro resta in RAM fino all'export. Un libro di 15.000 parole (1 h 34 min) ha raggiunto **769 MB** di memoria JS (misurato). Il conto torna: a 16 kHz in float32, 1 h 34 min sono circa 360 MB di PCM, e l'unione dei segmenti li raddoppia. Il picco arriva alla fine, quando i segmenti vengono uniti e codificati. **Stima, non misurata:** un romanzo tipico di circa 90.000 parole (circa 10 ore) significa circa 2,3 GB di PCM, raddoppiati all'unione, che una scheda del browser probabilmente non regge. Oggi quindi: capitoli e libri brevi sì, un romanzo intero in una volta probabilmente no.
- **Raccomandazione**: come voce predefinita privata, gratuita e nel browser, Piper italiano (oggi Riccardo, poi *Paola* o *Serena* se il test va bene). Come modalità di qualità superiore, locale sul Mac, **Qwen3-TTS 0.6B** (Apache 2.0) oppure **Kyutai Pocket TTS** (CC BY 4.0, su CPU). Da valutare con lo stesso brano di prova prima di scegliere.

## 2. Come ho provato

- **Ambiente**: Mac Apple Silicon, Chromium headless di Playwright (`tools/quality/node_modules`) per le prove automatiche e il pannello browser dell'app per la vista telefono (375×812). Build servita in locale con un server statico, come su GitHub Pages: senza header COOP/COEP, quindi niente thread WebAssembly. **Tutte le velocità sono a thread singolo.**
- **Sito pubblicato**: `https://lucagandolfi77.github.io/portfolio/projects/voxforge-studio/site/`, provato per confermare il guasto e per Kokoro.
- **File di prova**: scritti da me, con testo italiano originale. Non ho usato libri esistenti.
  - `italiano.txt`, `.md`, `.epub` e `.pdf`, circa 160 parole: accenti, apostrofi, *pèsca/pésca*, *ancora/àncora*, date, orari, euro, numeri romani, abbreviazioni, sigle, parole straniere, dialoghi con « » e trattini, una parola spezzata a fine riga. L'EPUB contiene un indice `nav` con `linear="no"`. Il PDF ha un'intestazione ripetuta e i numeri di pagina.
  - `lungo.txt`: 15.019 parole in 20 capitoli generati, per misurare memoria e durata.
- **Trascrizione**: `SpeechTranscriber` di macOS (framework Speech) in italiano, con il modello `it_IT` già installato sul Mac (nessun download). **La trascrizione misura la comprensibilità, non la naturalezza.** Il riconoscitore riscrive a modo suo numeri e simboli ("14º", "€"), quindi non dice *come* sono stati pronunciati date e importi: per quelli serve l'ascolto. Come controllo ho trascritto lo stesso testo letto dalla voce Apple *Alice* (`say -v Alice`). Dove Alice viene trascritta bene e Riccardo no, l'errore è della sintesi e non del riconoscitore.

## 3. Risultati delle prove

| Funzione | Esito | Note |
|---|---|---|
| Caricamento TXT / MD | ✅ | MD: 2 capitoli dai titoli `#`/`##`, 1:03 di audio. |
| TXT con capitoli | ⚠️ | Un TXT è sempre **una sola sezione**: i titoli "Capitolo N" non dividono i capitoli. |
| Caricamento EPUB | ✅ dopo la correzione | Prima l'indice veniva letto come primo capitolo ("Indice dei capitoli..."). |
| Caricamento PDF | ✅ dopo la correzione | Prima l'intestazione ripetuta veniva letta a ogni pagina. Le sezioni sono **pagine**, non capitoli. |
| Scelta voce italiana | ❌ → ✅ | Prima: 404 per tutte le voci Piper. Ora: un testo italiano seleziona da solo Piper Riccardo. |
| Cambio voce Piper | ❌ → ✅ | Prima, cambiando voce si continuava a usare il primo modello caricato (singleton di `piper-tts-web`). |
| Generazione | ✅ | 158 parole → 1:05 di audio in 22-30 s, download del modello incluso. |
| Riproduzione, pausa e ripresa, ricerca | ⚠️ non provato a mano | Usa il controllo `<audio>` nativo del browser e il clic sulla forma d'onda per saltare. Non ho eseguito play, pausa e ripresa in automatico. |
| Export MP3 / WAV / ZIP | ✅ | Nomi dei file con lettere accentate ora leggibili ("citta", non "citt-"). |
| Vault offline (IndexedDB) | ✅ (codice) | Salvataggio e rilettura presenti; non ho ripetuto la prova dopo un riavvio del browser. |
| Ricarica pagina | ⚠️ | Il documento caricato e l'audio non salvato nel Vault **si perdono**. Non c'è ripresa di una generazione interrotta. |
| Offline | ✅ dopo un primo uso online | Generare una volta online, poi passare offline e ricaricare: la generazione funziona (18,8 s). Non ho verificato se a servire i file sia la nuova cache del service worker o la normale cache HTTP del browser. |
| Telefono (375 px) | ✅ layout | Interfaccia leggibile, avviso sui diritti visibile. **L'interfaccia è in inglese.** La generazione su un telefono vero non è stata provata. |
| Kokoro (predefinito) su testo italiano | ❌ | WER 63 %, vedi §4.4. Ora un testo italiano passa da solo a Piper. |

### Misure

| Misura | Valore |
|---|---|
| Velocità Piper Riccardo, 1 thread | 15.019 parole → **1:33:46** di audio in **21:06** = **4,4× più veloce del tempo reale** |
| Tempo al primo segmento (primo avvio, download incluso) | 12-16 s |
| Tempo totale per 160 parole, cache calda (offline) | 18,8 s per 1:03 di audio |
| Memoria JS di picco, libro di 15.000 parole | **769 MB** (`performance.memory`; la memoria wasm non è contata del tutto) |
| Memoria JS, testo breve | 60-110 MB |
| MP3 del libro lungo a 96 kbps | 64,4 MB |
| Download per l'italiano | modello Riccardo 28,1 MB + fonemizzatore espeak-ng 18,1 MB + runtime ONNX wasm 14,8 MB (dal sito) |
| Download Kokoro q8 (motore predefinito) | 92,4 MB + voce (misurato); con WebGPU il codice passa a fp32, più pesante (non misurato) |

## 4. Italiano nel dettaglio

### 4.1 Trascrizioni (estratti)

Sorgente: *«Il papà – scusate, il nonno – sorrise.»*, *«Il treno parte il 21/06/2026»*, *«Capitolo I.»*, *«Il dott. Rossi»*

| Voce | Cosa ha capito il riconoscitore |
|---|---|
| Riccardo **prima** | "papa**to** sposate" (il trattino era diventato " to "), "21 **barra** 06 **barra** 2026", "Capitolo **dei**", "I **dot** Rossi" |
| Riccardo **dopo** | "il papà scusate il nonno sorrise", "il 21 giugno 2026", "Capitolo primo", "il dottor Rossi" |
| Apple Alice (controllo) | tutto corretto, compresi "Alma Mater" e "ONU" |

### 4.2 Tasso di errore sulle parole (WER) rispetto al testo scritto

| Voce | WER |
|---|---|
| Kokoro af_heart (predefinito, prima) | 63,3 % |
| Riccardo prima | 18,3 % |
| Riccardo dopo | 16,6 % |
| Apple Alice | 10,7 % |

Il campione è di 169 parole e il WER è calcolato sul testo **scritto**. Una parte dell'errore viene da come il riconoscitore scrive numeri e simboli, ed è presente anche per Alice. Trascrivendo tre volte lo stesso file ho ottenuto lo stesso risultato, ma con un solo brano la differenza 18,3 → 16,6 % è piccola. Il miglioramento si vede meglio negli errori specifici spariti ("barra", "to", "dot", "dei") che nel numero.

### 4.3 Cosa resta difficile per Riccardo

- **Parole straniere**: "Alma Mater" viene trascritto "annota", "Alma Matera" o "alamate". Alice lo legge bene, quindi l'errore è della voce.
- **Sigle**: "ONU" è instabile ("dell'U", "dell'ono"). "INPS" va bene.
- **Omografi**: "pesca" e "pèsca/pésca" vengono trascritti tutti "pesca": la trascrizione non distingue la vocale aperta da quella chiusa, serve l'ascolto. espeak-ng non disambigua dal contesto, quindi senza accento grafico la vocale è quella del dizionario.
- **Timbro**: 16 kHz e una voce "x_low" suonano metallici. Per un libro intero stancano.

### 4.4 Kokoro, il motore predefinito

`kokoro-js` (la versione per browser) espone solo voci inglesi americane e britanniche (`src/tts/voices.ts:14`). Kokoro-82M in Python ha due voci italiane, *if_sara* e *im_nicola*, ma con voto complessivo **C** nella scheda ufficiale, e `kokoro-js` non le supporta. **Misurato sul sito pubblicato** (Kokoro q8, WASM, voce af_heart): 92 MB di download, 355 s per 1:17 di audio, download compreso. La trascrizione è quasi incomprensibile: "Atevia April Finstra" al posto di "Ottavia aprì la finestra", "21 slash6 slash 2026", **WER 63,3 %**. Era questo che sentiva chi caricava un libro italiano e premeva *Generate*. Ora un testo riconosciuto come italiano passa da solo a Piper (`src/main.ts:137`).

## 5. Bug trovati e corretti

Ogni correzione è un commit separato sul branch, con test (`tests/piper.test.ts`, `tests/italian.test.ts`, `tests/pdf.test.ts`).

1. **Piper non partiva mai.** `piper-tts-web` 1.0.5 puntava l'onnxruntime incluso nella build (1.31) alla cartella cdnjs della versione 1.18.0, che non ha `ort-wasm-simd-threaded.mjs`: 404, poi `no available backend found`. Correzione: il runtime incluso carica il proprio wasm dal sito (`src/tts/ttsManager.ts:148`).
2. **Il cambio di voce Piper era ignorato** per il singleton della libreria (`src/tts/ttsManager.ts:98`).
3. **Il trattino "–" diventava " to "**, quindi "papà – scusate" veniva letto "papà to scusate". Ora tutti i trattini sono una pausa; gli intervalli numerici restano con il trattino (`src/parsers/chunker.ts:37-38`).
4. **La sillabazione a fine riga ignorava le lettere accentate** (`\w` senza flag `u`). Ora usa `\p{L}` e non unisce i composti come "Emilia-Romagna" (`src/parsers/chunker.ts:34`).
5. **Normalizzazione italiana** (nuovo file `src/parsers/italianNormalizer.ts`): date, orari, euro, abbreviazioni comuni, numeri romani dopo "capitolo/parte/libro", prima di "secolo" e dopo i nomi propri ("Luigi XIV"). Si applica solo alle voci italiane.
6. **L'indice EPUB veniva letto** (`src/parsers/documentParser.ts:182-187`).
7. **Le intestazioni e i piè di pagina PDF venivano letti** a ogni pagina, così come numeri di pagina tipo "- 2 -" e "pag. 3" (`src/parsers/documentParser.ts:68`).
8. **Offline**: il wasm di onnxruntime (sopra il limite del precache) e i file su jsDelivr ora vengono messi in cache al primo uso (`vite.config.ts`).
9. **Avviso diritti/DRM** sotto l'area di caricamento (`src/main.ts:303`) e nomi dei file senza caratteri persi (`src/main.ts:100`).

## 6. Problemi aperti (non corretti)

- **Tutto in RAM**: i segmenti, poi il PCM unito, poi la masterizzazione e l'MP3 vengono costruiti per l'intero libro (`src/tts/ttsManager.ts:63,130`, `src/main.ts:192`). Va fatto un capitolo alla volta, salvando su OPFS o IndexedDB.
- **Piper gira sul thread principale** (`runPiper` in `src/tts/ttsManager.ts`): durante la sintesi l'interfaccia può rallentare, e l'annullamento agisce solo tra un segmento e l'altro.
- **Nessuna ripresa**: se la pagina si chiude a metà libro, si ricomincia da capo. Niente streaming: si ascolta solo alla fine.
- **Capitoli**: un TXT ha una sola sezione e un PDF è diviso in pagine. Non c'è un export per capitolo né un M4B con i marcatori di capitolo.
- **Loudness**: la masterizzazione punta a -16 dB RMS (sui campioni attivi) con picco a circa -0,5 dBFS. Per gli audiolibri lo standard ACX chiede da -23 a -18 dB RMS e picchi sotto -3 dB.
- **Interfaccia solo in inglese**; il testo incollato a mano non attiva il riconoscimento della lingua.
- **Dipendenze da CDN** al primo uso (jsDelivr per il fonemizzatore) e cache offline che parte solo dopo un primo utilizzo online.

## 7. Privacy: cosa va in rete

Nessuna chiamata invia il testo del libro a un servizio esterno. L'ho verificato registrando tutte le richieste di rete durante le prove. Gli unici host esterni sono:
- `huggingface.co`: download del modello vocale (Piper o Kokoro);
- `cdn.jsdelivr.net`: il fonemizzatore Piper (`@diffusionstudio/piper-wasm`) e, per Kokoro, il runtime di transformers.js;
- prima della correzione, `cdnjs.cloudflare.com` (la richiesta che falliva).

Questi servizi vedono il tuo indirizzo IP e il fatto che scarichi una voce, non il contenuto dei libri. Nel codice pubblicato non ci sono chiavi API.

## 8. Stato dell'arte (dicembre 2026)

Legenda: **dichiarato** = affermato dagli autori; **misurato** = misurato da me in questa analisi.

| Modello | Italiano | Licenza codice / pesi (uso commerciale) | Dimensione | Dove gira | Testi lunghi, espressività, più voci | Note |
|---|---|---|---|---|---|---|
| **Piper** – it_IT *riccardo* x_low | sì, 1 voce M | codice MIT (piper-tts-web), GPL-3.0 per il nuovo `piper1-gpl`; dati M-AILABS, licenza "vedi URL" | 28 MB, 16 kHz | **browser (WASM)**, Mac, Raspberry Pi | stabile su testi lunghi (frase per frase), poco espressiva, 1 voce | **misurato**: 4,4× tempo reale su 1 thread, WER 16,6 % |
| **Piper** – it_IT *paola* medium | sì, F | dati CC0 (OHF voice-datasets); fine-tuning dall'inglese | 63 MB, 22 kHz | browser se compatibile; la scheda dice "richiede Piper 1.5+" | come sopra, qualità più alta dichiarata | **da provare**: la libreria web usa un fonemizzatore più vecchio |
| **Piper** – it_IT *serena* medium | sì, F | dati CC-BY-4.0, ma **sintetici** (27 h generate da un altro TTS) | 63 MB, 22 kHz | come sopra | non verificato | non presente in `piper-tts-web` |
| **Kokoro-82M** v1.0 | Python sì (if_sara, im_nicola, **voto C**); `kokoro-js` no | Apache-2.0 / Apache-2.0 | 82M (92 MB q8) | browser solo in inglese; Mac via Python o MLX | buona prosodia in inglese, italiano debole per ammissione degli autori | **dichiarato** C dagli autori |
| **Kyutai Pocket TTS** | sì (modello `italian` e variante `italian_24l`) | codice MIT / pesi CC BY 4.0 (attribuzione, uso commerciale ammesso); accesso con accettazione dei termini su Hugging Face | 100M (`italian` 219 MB, `italian_24l` 672 MB) | **CPU**: "~6× tempo reale su MacBook Air M4, 2 core" (**dichiarato**); browser solo con port non ufficiali | streaming, ~200 ms al primo audio (**dichiarato**); clonazione vocale disponibile ma da non usare su persone reali | candidato forte per la modalità locale |
| **Qwen3-TTS** 12Hz 0.6B / 1.7B | sì (10 lingue) | Apache-2.0 / Apache-2.0 | 0.6B (circa 0.9B parametri reali), 1.7B | Mac via MLX (`mlx-audio`) o PyTorch; non nel browser | streaming "97 ms" (**dichiarato**); 9 voci preimpostate, nessuna madrelingua italiana; variante VoiceDesign (1.7B) per creare voci da descrizione | alta qualità dichiarata, da verificare in italiano |
| **Supertonic 3** | sì (31 lingue, WER italiano 1,75 nella loro tabella) | codice MIT / pesi OpenRAIL-M | 99M, 44,1 kHz | **browser WebGPU/WASM** | voci preimpostate | **repository archiviato il 9 settembre 2026**: nessun aggiornamento futuro |
| **Chatterbox Multilingual** V3 | sì (23 lingue) | MIT / MIT | 0.5B | Mac (PyTorch/MPS), server; port ONNX della comunità | espressivo, controllo dell'enfasi | **filigrana PerTh** in ogni file; nessun fine-tuning italiano dedicato |
| **Voxtral TTS** (Mistral) | sì (9 lingue) | pesi **CC BY-NC 4.0** (non commerciale) | 4B | GPU/server | alta qualità dichiarata | troppo grande per il telefono, non commerciale |
| **XTTS-v2**, **F5-TTS**, **Fish Audio** | sì | pesi non commerciali / licenze di ricerca | 0.3-1B+ | GPU | basati su clonazione vocale | esclusi: licenza e clonazione |

Runtime utili: **sherpa-onnx** (WASM, supporta tutte le voci Piper), **onnxruntime-web** (già usato), **transformers.js** (Kokoro), **mlx-audio** (Kokoro e Qwen3-TTS su Apple Silicon).

## 9. La pipeline completa: cosa serve

1. **Estrazione**: EPUB rispettando spine, `linear` e nav (fatto). PDF togliendo intestazioni, piè di pagina, numeri e sillabazione (fatto); manca il riconoscimento dei capitoli dai titoli. TXT e MD con divisione per "Capitolo/Parte".
2. **Pulizia e normalizzazione**: quella per lingua è fatta per l'italiano. Mancano: sigle (lettera per lettera oppure parola), numeri grandi e decimali, unità di misura, un piccolo dizionario di pronunce modificabile dall'utente per nomi, parole straniere e omografi (pèsca/pésca).
3. **Suddivisione**: per frasi, rispettando le abbreviazioni (risolto in parte dalla normalizzazione), con segmenti di 150-250 caratteri per Piper; per i modelli autoregressivi servono segmenti più corti per evitare allucinazioni.
4. **Dialoghi con più voci**: riconoscere « » e i trattini di dialogo e dare alle battute una seconda voce, da scegliere tra quelle italiane. Oggi in Piper web c'è una sola voce italiana usabile (Riccardo), quindi servirebbero Paola o Serena.
5. **Voce coerente tra segmenti**: stessa voce, seme fisso e stessi parametri. Per i modelli a token conviene passare l'audio del segmento precedente come contesto, se supportato.
6. **Streaming**: riprodurre il capitolo 1 mentre si genera il 2 (Web Audio o MediaSource).
7. **Loudness**: normalizzare per capitolo verso -20 dB RMS con picco a -3 dB (ACX), oppure -16/-19 LUFS per podcast e mobile.
8. **Marcatori di capitolo**: export M4B/MP4 con i capitoli, oppure un MP3 per capitolo più una playlist.
9. **Cache e ripresa**: salvare ogni capitolo finito su OPFS con una chiave (hash del testo, voce, parametri), così una generazione interrotta riparte dal capitolo successivo.

## 10. Architettura consigliata

**Principi**: i libri restano sul dispositivo; nessun servizio a pagamento; nessuna clonazione di voci di persone reali; avviso sui diritti e nessun aggiramento del DRM.

- **Modalità predefinita (browser, gratuita, privata)**: Piper italiano in un **Web Worker**, generando un capitolo alla volta su OPFS con streaming e ripresa. Voce: Riccardo oggi, Paola o Serena se il test passa. Il runtime e il fonemizzatore vanno serviti dal sito stesso, non da una CDN. Il fonemizzatore è 18 MB: va chiesto prima di aggiungerlo al repository.
- **Modalità "alta qualità" locale (Mac)**: un piccolo script o server **in locale** (`127.0.0.1`), mai remoto, con Qwen3-TTS 0.6B tramite `mlx-audio` oppure Pocket TTS su CPU. L'app lo usa solo se l'utente lo attiva, e il testo non lascia il Mac.
- **Supertonic 3** è l'unico con buona qualità e WebGPU nel browser, ma è archiviato: va tenuto solo come esperimento.

### Migrazione per fasi

1. **Fatto in questo branch**: Piper riparato, normalizzazione italiana, EPUB e PDF puliti, cache offline, avviso diritti.
2. **Memoria e ripresa**: Piper in un worker, generazione per capitolo su OPFS, streaming, export per capitolo e M4B, capitoli dai titoli nei TXT. Interfaccia in italiano.
3. **Voci migliori nel browser**: provare Paola e Serena, oppure passare a sherpa-onnx con una versione di Piper recente. Dizionario di pronunce.
4. **Modalità locale di alta qualità** (Qwen3-TTS o Pocket TTS sul Mac) dietro un interruttore esplicito.

## 11. Da scaricare per le prove (serve il tuo OK)

Proposta: provare queste due opzioni con lo stesso brano italiano (`italiano.txt`), poi trascrivere e ascoltare. Spazio libero sul disco al momento: circa 3,9 GB.

| Cosa | Fonte | Dimensione | Licenza | Come |
|---|---|---|---|---|
| 1. Piper `it_IT-paola-medium` | huggingface.co/rhasspy/piper-voices | 63,2 MB | repo MIT, dati CC0 | prima nel browser con la libreria attuale; se non parte (la scheda chiede Piper 1.5+), con `piper-tts` (piper1-gpl, GPL-3.0) da PyPI in un ambiente Python separato, circa 50-100 MB di dipendenze |
| 2. Kyutai Pocket TTS, modello `italian` | huggingface.co/kyutai/pocket-tts + pacchetto `pocket-tts` da PyPI | 219 MB di modello + una voce (circa 7 MB) + PyTorch per CPU (diverse centinaia di MB) | codice MIT, pesi CC BY 4.0 | **il repository è ad accesso controllato**: devi accettare tu i termini su Hugging Face con il tuo account (io non posso farlo) |

Alternativa senza accesso controllato: Qwen3-TTS-12Hz-0.6B-CustomVoice in 8 bit con `mlx-audio` (Apache-2.0). Però sono **1,97 GB** di file, più della metà dello spazio libero attuale.

## 12. Controlli eseguiti

- `npx vitest run` nel progetto: 13 test superati (4 file).
- `npm run build` (con `tsc --noEmit`): ok.
- Gate del repo: `run-tests.mjs` 116/116 superati; `check-syntax.mjs` ok; `validate-versions.js` 0 errori; `check-pwa-caches.js` 0 errori (avviso: il service worker generato da Vite non viene analizzato); `audit-pages.mjs` e `audit-projects.mjs` terminati senza errori (solo avvisi su altri progetti).

## 13. Cosa non ho verificato

- Generazione su un telefono vero (iPhone/Android): ho provato solo il layout con viewport mobile e la memoria su desktop.
- Kokoro con WebGPU (Chromium headless non ha GPU), quindi né il download fp32 né la velocità.
- Le voci Paola e Serena e i modelli della tabella: per questi riporto le dichiarazioni degli autori, non misure mie.
- La qualità percepita (naturalezza, stanchezza d'ascolto): va valutata ascoltando i campioni.
- Il Vault dopo un riavvio completo del browser e la cache offline sulla build vecchia.

## 14. Fonti

- Piper, scheda della voce paola: <https://huggingface.co/rhasspy/piper-voices/raw/main/it/it_IT/paola/medium/MODEL_CARD> (consultata il 22 dicembre 2026)
- Piper, scheda della voce riccardo: <https://huggingface.co/rhasspy/piper-voices/raw/main/it/it_IT/riccardo/x_low/MODEL_CARD>
- Piper, scheda della voce serena: <https://huggingface.co/rhasspy/piper-voices/raw/main/it/it_IT/serena/medium/MODEL_CARD>
- piper1-gpl (OHF-Voice, GPL-3.0): <https://github.com/OHF-Voice/piper1-gpl>
- piper-tts-web 1.0.5 (Mintplex Labs): <https://github.com/Mintplex-Labs/piper-tts-web>
- Kokoro-82M, voci e voti: <https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md>; kokoro.js: <https://github.com/hexgrad/kokoro/tree/main/kokoro.js>
- Kyutai Pocket TTS: <https://huggingface.co/kyutai/pocket-tts>, <https://github.com/kyutai-labs/pocket-tts> (rapporto tecnico del 13 gennaio 2026; codice di training rilasciato ad agosto 2026)
- Qwen3-TTS: <https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice>, rapporto tecnico <https://arxiv.org/abs/2601.15621> (gennaio 2026), <https://github.com/QwenLM/Qwen3-TTS>
- Supertonic 3 (archiviato il 9 settembre 2026): <https://github.com/supertone-inc/supertonic>, <https://huggingface.co/Supertone/supertonic>
- Chatterbox: <https://huggingface.co/ResembleAI/chatterbox>
- Voxtral TTS: <https://huggingface.co/mistralai/Voxtral-4B-TTS-2603>, <https://mistral.ai/news/voxtral-tts/> (marzo 2026)
- mlx-audio: <https://github.com/Blaizzy/mlx-audio>
- sherpa-onnx: <https://github.com/k2-fsa/sherpa-onnx>
- Requisiti audio ACX: <https://help.acx.com/s/article/acx-audio-submission-requirements>; Audacity, mastering per audiolibri: <https://support.audacityteam.org/audio-editing/audiobook-mastering>
