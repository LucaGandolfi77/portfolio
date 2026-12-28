# 📻 Walkie Talkie

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Walkie talkie P2P con interfaccia **liquid glass** e un modello 3D in vetro generato con **Blender 5.3**: push-to-talk, audio in rete mesh fra tutti gli operatori, messaggi, VU meter e controlli radio. Nessun server audio: la voce viaggia direttamente fra i browser via WebRTC.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/walkietalkie/index.html
```

1. Scegli **Crea canale** (il pulsante è subito visibile nella scena) e ottieni un codice di 4 caratteri, per esempio `K7Q2`.
2. Condividi il codice o il link `#channel=K7Q2`.
3. Chi riceve il codice apre **Unisciti**, lo inserisce e preme **Sintonizza**.
4. Tieni premuto il pulsante corallo (o la **barra spaziatrice**) per trasmettere; usa **Lock TX** per parlare a mani libere.

Al primo accesso il browser chiede il permesso microfono. La traccia resta **disattivata** finché non trasmetti: non c'è ascolto passivo. Il microfono richiede `https://` o `localhost`.

## Funzionalità

- **Interfaccia liquid glass**: pannelli in vetro con blur, saturazione, riflessi speculari, bordi luminosi e rifrazione SVG progressiva su Chromium; sfondo liquido animato; temi **Midnight Glass** (scuro) e **Opal Glass** (chiaro); icone SVG coerenti.
- **Modello 3D Blender**: walkie-talkie procedurale in vetro spesso con schermo luminoso, speaker forato, antenna in vetro con filamento, tasto PTT corallo e nucleo liquido. Export `models3d/walkietalkie.glb`, 24 frame di turntable, 3 still di stato, hero e immagine Open Graph.
- **Turntable interattivo**: su desktop il modello si trascina per ruotarlo (anche con le frecce da tastiera) e ruota lentamente a riposo; su mobile, con `prefers-reduced-motion` o senza frame disponibili mostra lo still Blender. Nessun WebGL obbligatorio.
- **Mesh P2P reale**: l'host coordina la lista operatori; ogni client si collega agli altri (la parte con ID lessicograficamente minore apre la connessione, evitando duplicati). Non c'è un solo canale host↔client.
- **Canali affidabili**: ID PeerJS con namespace `wt2-<CODICE>`, retry automatico se l'ID è occupato, attesa reale dell'apertura, timeout di join (12 s), errori distinguibili (canale inesistente, segnalazione irraggiungibile, timeout) e avviso se l'host lascia il canale.
- **Audio**: PTT mouse, touch e tastiera; Lock TX; VU meter del microfono e della voce in arrivo; volume, mute altoparlante, scelta dispositivo; echo/noise/gain applicati **subito** anche a sessione attiva; prompt “Tocca per ascoltare” se il browser blocca l'autoplay.
- **Chat**: messaggi propri evidenziati, nomi leggibili al posto degli UUID, messaggi rapidi, pulizia e reset al cambio canale.
- **Server di segnalazione configurabile** e **TURN facoltativo** in Impostazioni → Avanzate, per reti con NAT restrittivi.
- **PWA offline**: shell, moduli, GLB, still e 24 frame del turntable sono precachessati; creare o unirsi a un canale richiede rete o un PeerServer locale.
- **Accessibilità**: focus trap e ripristino del focus nelle modali, `aria-label`/`aria-pressed`, testi selezionabili, target ≥44 px, contrasto curato, EN/IT completi, `prefers-reduced-motion`.

## Modello 3D e pipeline Blender

```bash
# una volta sola (macOS): Blender 5.3.1 con CLI inclusa
brew install --cask blender
blender --version

# rigenera modello, turntable, still, hero e Open Graph
blender -b -P projects/walkietalkie/blender/build_walkie.py

# anteprima veloce in una cartella temporanea
blender -b -P projects/walkietalkie/blender/build_walkie.py -- --quick

# solo immagine Open Graph 1200×630
blender -b -P projects/walkietalkie/blender/build_walkie.py -- --og-only

# icone PWA dagli still Blender (richiede Pillow)
python3 projects/walkietalkie/tools/make_icons.py
```

Lo script `blender/build_walkie.py` costruisce tutto da zero, senza asset esterni: corpo in vetro con bevel, telaio radio, display con barre luminose, griglia speaker, antenna in vetro con filamento, PTT corallo, manopola laterale, anello LED e nucleo liquido. Usa Cycles CPU con denoise, luci area colorate e sfondo gradiente; esporta il GLB con i materiali fisici (trasmissione, IOR, coat, emissioni) e converte i render in WebP con `cwebp` (fallback PNG se assente). I file generati sono già inclusi nel progetto: Blender serve solo per rigenerarli.

| Output | Uso |
| --- | --- |
| `models3d/walkietalkie.glb` | modello 3D riutilizzabile, incluso nella cache offline |
| `assets/walkie/turntable/walkie-00..23.webp` | 24 frame trasparenti per il turntable desktop |
| `assets/walkie/state-listening.webp` | still a riposo, fallback mobile e base per le icone |
| `assets/walkie/state-tx.webp`, `state-rx.webp` | still per trasmissione e ricezione |
| `assets/walkie/hero.webp` | render di riferimento del modello |
| `assets/walkie/og.webp` | immagine Open Graph 1200×630 |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple e favicon |

## Architettura

```
walkietalkie/
├── index.html · css/app.css · manifest.webmanifest · icon.svg · sw.js
├── blender/build_walkie.py     pipeline Blender 5.3 headless
├── models3d/walkietalkie.glb   modello procedurale
├── assets/walkie/              turntable, still, hero, og
├── icons/                      icone PWA generate dagli still Blender
├── tools/make_icons.py         compositing icone con Pillow
├── vendor/peerjs.min.js        PeerJS 1.5.2 vendoriato (nessun CDN)
├── js/
│   ├── config.js               default, messaggi rapidi, stringhe EN/IT
│   ├── i18n.js · storage.js · glass.js
│   ├── audio.js                getUserMedia, analisi locale/remota, VU, effetti
│   ├── network.js              PeerJS: host/join, mesh, timeout, TURN, chat
│   ├── stage.js                turntable, still di stato, fallback
│   ├── ui.js                   scena, PTT, peer, chat, modali, toast, focus
│   └── main.js                 orchestrazione
└── tests/logic-test.mjs        test Node senza browser
```

I moduli `config.js`, `audio.js`, `network.js`, `storage.js` e `stage.js` non contengono markup: la logica di rete e audio è testabile in Node con stub.

## Come funziona la mesh

- L'host registra su PeerJS l'ID `wt2-<CODICE>`; il codice mostrato resta di 4 caratteri. Se l'ID è occupato, `startHost` riprova con un nuovo codice (fino a 5 tentativi) prima di segnalare l'errore.
- Il joiner apre un data channel e una chiamata verso l'host e aspetta la conferma entro 12 secondi. Se il canale non esiste, la segnalazione non risponde o scade il tempo, la sessione viene chiusa e l'errore mostrato, senza restare su “Connesso…” all'infinito.
- L'host invia al nuovo arrivato la lista degli altri peer e avvisa gli altri del nuovo arrivo; per ogni coppia di client solo il peer con ID minore apre data channel e chiamata.
- Chiusure ed errori del canale dati propagano `peer_leave` e rimuovono l'`<audio>` corrispondente. Un errore della sola chiamata audio non chiude la chat: l'app avvisa e lascia il canale dati attivo.
- Se l'host esce, gli operatori già collegati restano in mesh e ricevono un avviso; se non resta nessuno, la sessione torna allo stato iniziale.

## Limiti

- PeerJS usa un **server di segnalazione** (default `0.peerjs.com`) per scambiare gli ID: serve internet o un PeerServer locale in LAN. La voce, invece, è end-to-end via WebRTC.
- Dietro NAT restrittivi può essere necessario un server **TURN** (campi in Impostazioni → Avanzate) o uno STUN raggiungibile.
- Ogni peer apre N−1 connessioni audio: oltre ~8 operatori il carico cresce rapidamente (per gruppi grandi serve un SFU).
- Il turntable completo è pensato per desktop; su mobile si usa lo still per risparmiare dati e batteria.
- `getUserMedia` richiede `https://` o `localhost`.
- La versione `0.2.0` usa ID PeerJS con namespace `wt2-` e non è interoperabile con sessioni `0.1.0` aperte contemporaneamente.

## PeerServer locale e TURN

```bash
npm i -g peer
peerjs --port 9000 --path /
```

Poi in **Impostazioni** imposta Host `localhost`, Porta `9000`, disattiva TLS e chiudi la modale: le impostazioni di segnalazione si applicano al collegamento successivo. Per un TURN aggiungi URL (`turn:`/`turns:`), utente e credenziale nella sezione avanzata.

## Test

```bash
node projects/walkietalkie/tests/logic-test.mjs
# test browser deterministici (PeerJS e microfono sostituiti da stub nel test)
npx playwright test tools/quality/e2e/walkietalkie.spec.mjs --project=chromium
```

Il test Node copre configurazione/i18n, storage, codec canale, namespace, audio e riconfigurazione, opzioni TURN, struttura dei moduli, asset Blender, PWA e assenza di CDN. La spec Playwright verifica primo avvio, turntable, due schede create/join/chat/PTT/lock/mute/uscita, canale errato, impostazioni persistenti, cambio dispositivo live, guida tradotta, focus trap, layout mobile senza overflow e ricarica offline con shell e render Blender in cache.
