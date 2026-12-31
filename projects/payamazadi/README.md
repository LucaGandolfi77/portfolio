# Payamazadi — Persian Glass Messenger

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Messenger **peer-to-peer locale-first** in **vetro liquido persiano**, pensato per comunicare tra peers anche in contesti di rete instabile o senza server centrali. Nessun account, nessun cloud, nessun CDN: identità, conversazioni e messaggi restano nel browser. Include una **modalità iraniana** con palette feroze/lajvard/zafferano, motivi geometrici girih, RTL, numeri persiani e calendario Jalali.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/payamazadi/index.html
```

1. La prima apertura crea un'identità locale (chiave ECDSA P-256 in IndexedDB) e mostra la console Blender.
2. **Accoppiamento offline**: *Offline pair* → *Crea invito* → mostra il QR o copia il testo → l'altro peer genera la risposta → incolla la risposta e completa. Nessun server di signaling.
3. **Stanza**: *Room code* → crea o entra con un codice. Le schede sullo stesso dispositivo si trovano subito via `BroadcastChannel` (la prima scheda usa l'identità persistente, le altre un'identità ospite temporanea). Per peer su altre reti abilita il signaling PeerJS nelle impostazioni.
4. I messaggi scritti offline restano in coda e vengono consegnati quando un peer torna online; la cronologia locale si sincronizza con i peer mancanti.

## Funzionalità

- **Architettura reale P2P**: moduli separati per identità/crypto, protocollo firmato, router mesh con dedupe/TTL, sync store-and-forward, storage IndexedDB, trasporti e UI.
- **Trasporti**:
  - **WebRTC manuale** (offer/answer via QR, copia/incolla o Web Share) senza signaling server: funziona su stessa LAN/hotspot; STUN/TURN configurabili per reti diverse;
  - **BroadcastChannel** tra schede dello stesso browser/dispositivo;
  - **PeerJS opzionale** con stanza `PAM-XXXX`, PeerServer self-hostable (host, porta, TLS, path) e TURN; l'host della stanza inoltra i messaggi (stella con relay);
  - niente finto Bluetooth: Web Bluetooth non consente advertising/GATT server affidabili in una PWA ed è stato rimosso.
- **Messaggistica affidabile**: bolle con giorni, stati `queued → sent → delivered`, retry, coda offline, acknowledgment, richiesta/risposta dei messaggi mancanti, dedupe, limite hop e cronologia locale persistente per conversazione.
- **Identità e sicurezza**: Node ID derivato dalla chiave pubblica ECDSA P-256, envelope firmati e verificati, rendering testuale XSS-safe, **E2EE opzionale** per conversazione (PBKDF2 + AES-GCM 256; la passphrase non viene salvata e il plaintext dei messaggi cifrati non viene scritto su disco).
- **Privacy**: backup/import locale, cancellazione completa dei dati, diagnostica in-app, nessuna richiesta esterna di default (il signaling remoto è disattivato finché non lo abiliti).
- **Modalità iraniana**: palette **فیروزه‌ای / لاجوردی / زعفرانی / انار**, pattern **girih** locale, riflessi oro, tipografia persiana con fallback di sistema; **فارسی** con `dir="rtl"`, layout logico, numeri persiani `۰۱۲۳۴۵۶۷۸۹`, date del calendario **Jalali**; inglese e italiano completi. Toggle *Iranian mode* indipendente dalla lingua; passando a فارسی si attiva automaticamente.
- **Liquid glass**: Project Shell condiviso, temi Midnight/Opal, sfondo aurora, sheen, rifrazione SVG progressiva su Chromium desktop, layout desktop a due colonne e mobile con tab Chat/Peer/Connessione.
- **Blender 5.3**: medaglione **Shamseh** a 8 punte in vetro con arco persiano, tessere messaggio e costellazione di nodi; GLB, 24 frame turntable, 4 still di stato, hero, OG e icone PWA.
- **PWA offline**: service worker network-first con precache di shell, moduli, shared, vendor, GLB, still e frame; manifest e icone any/maskable.

## Modello 3D e pipeline Blender

```bash
# una volta sola (macOS): Blender 5.3.1 con CLI inclusa
brew install --cask blender
blender --version

# rigenera modello, turntable, still, hero e Open Graph
blender -b -P projects/payamazadi/blender/build_payamazadi.py

# anteprima veloce in una cartella temporanea
blender -b -P projects/payamazadi/blender/build_payamazadi.py -- --quick

# solo Open Graph 1200×630
blender -b -P projects/payamazadi/blender/build_payamazadi.py -- --og-only

# icone PWA e Open Graph PNG dagli asset Blender (richiede Pillow)
python3 projects/payamazadi/tools/make_icons.py
```

Lo script `blender/build_payamazadi.py` costruisce tutto da zero: arco persiano (iwan) in vetro con finiture oro, medaglione Shamseh a due stelle sovrapposte, anelli e nucleo luminoso, otto petali radiali ciano/zafferano/melograno, costellazione di nodi con filamenti, tre tessere messaggio in vetro, gocce e sfondo gradiente. Usa Cycles CPU con denoise, luci area e AgX; esporta il GLB con materiali fisici e converte i render in WebP con `cwebp` (fallback PNG). I file generati sono inclusi: Blender serve solo per rigenerarli.

| Output | Uso |
| --- | --- |
| `models3d/payamazadi.glb` | modello 3D riutilizzabile, in cache offline |
| `assets/payam/turntable/payam-00..23.webp` | 24 frame trasparenti per il turntable desktop |
| `assets/payam/state-idle.webp` | still a riposo / onboarding |
| `assets/payam/state-seeking.webp` | in attesa di connessione |
| `assets/payam/state-connected.webp` | peer connessi |
| `assets/payam/state-error.webp` | errore/timeout |
| `assets/payam/hero.webp`, `og.webp` | render di riferimento e Open Graph |
| `assets/payam/girih.svg` | pattern geometrico iraniano locale |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple, OG PNG, favicon |

## Architettura

```text
payamazadi/
├── index.html · css/app.css · manifest.webmanifest · icon.svg · sw.js
├── blender/build_payamazadi.py     pipeline Blender 5.3 headless
├── tools/make_icons.py             icone PWA da still Blender
├── models3d/payamazadi.glb
├── assets/payam/                    hero, og, 4 still, turntable, girih.svg
├── vendor/                          peerjs, qrcode-generator, jsQR + NOTICE
├── js/
│   ├── app.js                       controller UI, conversazioni, coda, UI E2EE
│   ├── config.js                    codici stanza, limiti, impostazioni, STUN/TURN
│   ├── crypto.js                    ECDSA P-256, firma, AES-GCM/PBKDF2
│   ├── protocol.js                  envelope firmabili, validazione, payload
│   ├── router.js                    dedupe, delivery, forward TTL/hop
│   ├── sync.js                      merge, missing ids, unread
│   ├── storage.js                   IndexedDB + fallback memoria, backup/import
│   ├── link.js                      primitiva link 1:1
│   ├── transport-broadcast.js       tab stesso dispositivo
│   ├── transport-rtc.js             WebRTC manuale offer/answer
│   ├── transport-peer.js            stanza PeerJS (host star + relay)
│   ├── network.js                   handshake firmato, relay, eventi sync/ack
│   ├── qr.js · glass.js · stage.js · i18n.js
└── tests/                           test Node su moduli puri + struttura
```

I moduli `config`, `crypto`, `protocol`, `router`, `sync`, `storage`, `link`, `transport-*` e `network` sono testabili in Node (Web Crypto incluso); `app.js` orchestra DOM, storage, trasporti e UI senza framework.

## Flussi

- **Hello handshake**: all'apertura di un link ogni nodo invia un `hello` firmato con la propria chiave pubblica; il destinatario verifica che il Node ID derivi dalla chiave e che la firma sia valida. I link diretti legano la chiave al peer; gli hello inoltrati registrano i peer remoti con hop.
- **Messaggi**: l'app crea un envelope `msg` firmato (e cifrato con AES-GCM se la conversazione ha una passphrase), lo salva in IndexedDB e lo invia se ci sono peer online; altrimenti resta `queued`. Gli ack marcano `delivered`.
- **Sync store-and-forward**: quando un peer compare, si invia `sync-req` con gli ID locali e il peer risponde con gli envelope mancanti; merge e dedupe per ID.
- **Relay**: il router consegna i messaggi locali (`to === self` o `*`) e inoltra gli altri finché `ttl > 1`, incrementando `hops`; `ttl`/`hops` sono fuori dalla parte firmata, quindi i relay non invalidano le firme.
- **E2EE**: la passphrase deriva con PBKDF2-SHA256 una chiave AES-GCM per conversazione; il testo cifrato viaggia nell'envelope, mentre su IndexedDB restano solo ciphertext + envelope (il plaintext vive in memoria nella sessione sbloccata). Su un nuovo dispositivo un messaggio cifrato risulta bloccato finché non si inserisce la passphrase.
- **RTC manuale**: SDP non-trickle con candidate ICE inclusi; il token `PAYAM1:…` è codificato in base64url e mostrato come QR o testo. Se il payload supera la capacità di un singolo QR, resta disponibile il copia/incolla.
- **Stanza**: `BroadcastChannel` è sempre attivo per le schede locali; PeerJS è opzionale e disattivato di default. La prima scheda del browser detiene l'identità persistente tramite un lease in `localStorage`; le altre usano un'identità ospite temporanea in `sessionStorage` per poter davvero chattare tra loro.

## Test

```bash
# test Node dell'app
node --test projects/payamazadi/tests/*.test.mjs

# test browser (desktop + mobile emulato)
npx playwright test tools/quality/e2e/payamazadi.spec.mjs --project=chromium --project=mobile-chromium
```

I test Node coprono crypto/firma/E2EE, protocollo/validazione, router TTL/dedupe, sync, storage e backup, QR token WebRTC, trasporto Broadcast e PeerJS con stub, handshake/rete reale in memoria a due e tre nodi, Jalali/numeri persiani, dizionari EN/IT/FA, struttura HTML/CSS, asset Blender, service worker e assenza di CDN/simulazioni finte. La spec Playwright verifica onboarding e turntable, modalità iraniana e FA RTL, stanza tra due schede con messaggi/ack/coda offline, WebRTC manuale tra due contesti separati, E2EE con passphrase errata/corretta, persistenza, backup/wipe, layout mobile, offline e asset in cache.

## Limiti e privacy

- **Nessun anonimato garantito**: i peer WebRTC diretti e un eventuale server TURN possono vedere indirizzi IP e metadati di rete. La passphrase protegge il contenuto dei messaggi attraverso i relay, non un dispositivo sbloccato.
- **Signaling**: l'accoppiamento QR offline non usa alcun server; su reti diverse da LAN/hotspot servono candidate ICE raggiungibili (STUN/TURN). PeerJS pubblico può essere bloccato o irraggiungibile: configura un PeerServer/TURN tuo oppure usa il QR.
- **Custodia della passphrase**: non viene salvata; se la perdi, i messaggi cifrati non sono recuperabili.
- **Storage**: in navigazione privata o con IndexedDB bloccato l'app usa la memoria e avvisa che i dati si perdono al reload.
- **Formati**: solo messaggi di testo (max 4096 caratteri); i trasferimenti di file non sono inclusi.
- Il backup JSON contiene l'identità (inclusa la chiave privata se esportato dalla scheda primaria) e i messaggi non cifrati: conservalo in luogo sicuro.
- Il turntable completo è per desktop; mobile e `prefers-reduced-motion` usano lo still.

Nessun dato, chiave o messaggio viene inviato a servizi esterni se non abiliti esplicitamente il signaling remoto. Tutto il resto è locale al browser.
