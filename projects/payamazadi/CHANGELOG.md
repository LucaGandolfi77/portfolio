# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Architettura modulare reale: identità, crypto, protocollo, router mesh, sync, storage, trasporti e rete separati da UI.
- Trasporto **WebRTC manuale** senza signaling server: offer/answer via QR (generato in locale con qrcode-generator, scansione opzionale con jsQR lazy), copia/incolla e Web Share; ICE STUN/TURN configurabili.
- Trasporto **BroadcastChannel** tra schede dello stesso dispositivo; la scheda primaria usa l'identità persistente, le altre un'identità ospite temporanea per chattare davvero tra tab.
- Trasporto **PeerJS opzionale** per stanze `PAM-XXXX` con PeerServer configurabile (host, porta, TLS, path) e relay a stella tramite l'host; disattivato di default per evitare richieste esterne.
- Identità ECDSA P-256 persistente (Node ID derivato dalla chiave pubblica), envelope firmati e verificati.
- E2EE opzionale per conversazione con passphrase (PBKDF2 + AES-GCM 256): la passphrase non viene salvata e il plaintext dei messaggi cifrati non viene scritto in IndexedDB.
- Coda offline con stati `queued → sent → delivered`, retry, ack, richieste/risposte sync dei messaggi mancanti, dedupe e TTL/hop per relay.
- Conversazioni recenti persistite, backup/import JSON locale, cancellazione completa, diagnostica in-app.
- **Modalità iraniana**: palette feroze/lajvard/zafferano/melograno, pattern girih SVG locale, riflessi oro, toggle persistente; **فارسی** con RTL, numeri persiani e calendario Jalali; inglese e italiano completi.
- Interfaccia liquid glass con Project Shell, temi Midnight/Opal, onboarding con stage Blender, workspace chat/peer/topologia a due colonne e tab mobile Chat/Peer/Connessione, modali accessibili con focus trap.
- Modello 3D Blender 5.3 **Shamseh** con arco persiano, tessere messaggio e costellazione: `models3d/payamazadi.glb`, 24 frame turntable, 4 still di stato (idle, seeking, connected, error), hero, OG, icone PWA e `girih.svg`.
- Test Node (29 casi) e nuova spec Playwright `tools/quality/e2e/payamazadi.spec.mjs` per desktop e mobile, inclusi WebRTC manuale reale, stanza tra tab, E2EE, offline.

### Changed

- Riscrittura completa di `index.html` (da singolo file con CSS/JS inline a shell + `css/app.css` + moduli ES in `js/`), manifest, service worker (network-first con fallback cache e precache di shell, moduli, shared, vendor, GLB, still e frame).
- Vendori locali `peerjs.min.js`, `qrcode-generator.js`, `jsQR.js` con `vendor/NOTICE.md`; nessun CDN.
- README completo con architettura, flussi, comandi Blender, limiti e privacy; versione portata a `0.2.0`.

### Fixed

- Rimossi simulazioni finte: niente più peer demo/echo, route finte o Bluetooth GATT senza scambio dati.
- Eliminato il rischio XSS: i messaggi sono renderizzati con `textContent`, mai con `innerHTML`.
- Rimossi handler inline `onclick`/`alert()`, aggiunti canonical/description/h1 e registrazione service worker in pagina (audit clean).
- Service worker cache-first sostituito con network-first; offline shell testato con asset Blender.
- Identità stabile fra reload (scheda primaria) e cifratura reale dei messaggi con verifica delle firme.
- Gestione corretta di errori/timeout WebRTC, stanze non raggiungibili, messaggi duplicati e riconnessioni.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
