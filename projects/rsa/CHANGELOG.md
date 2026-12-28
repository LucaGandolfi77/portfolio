# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-28

### Added

- **Caveau 3D Blender**: pipeline procedurale `blender/build_crypto_lab.py`
  (lucchetto in vetro, cristalli p/q, nucleo, arco apribile, chiave dorata) con
  export `models3d/rsa-lock.glb`, still di stato locked/unlocked/error, hero,
  render Open Graph e sorgente icone; icone PWA e `og-image.png` dedicate.
- **Viewer Three.js** (`js/rsa-3d.js`) con drag, auto-rotazione, stati luminosi
  e animazione apertura arco; fallback agli still Blender senza WebGL o con
  reduced-motion; nuovo tab **Caveau 3D** collegato alle operazioni RSA.
- **Interfaccia liquid glass** completa (Midnight Glass / Opal Glass, toggle in
  header persistito, sfondo liquido animato, pannelli in vetro, sheen e
  rifrazione SVG progressiva su Chromium desktop).
- **Algoritmi e funzioni**: core puro in `js/crypto-core.js` con test Node;
  generazione chiavi in Web Worker con annullamento; decifratura **CRT/Garner**
  e confronto tempi; **attacchi didattici** (trial division, Fermat, Pollard
  rho, malleabilità cifrato/firma); modalità ibrida **RSA-OAEP + AES-GCM**
  (WebCrypto); AES con AAD, 310k iterazioni e test di manomissione; **Atbash**,
  **Rail Fence** e **analisi delle frequenze**; **PBKDF2/HKDF**; **Proof-of-Work**
  lab con ricerca nonce e annullamento; visuale RSA esteso con CRT e round-trip.
- Test unitari `tests/crypto-core.test.mjs` e spec Playwright
  `tools/quality/e2e/rsa.spec.mjs`.

### Changed

- CSS e JS estratti da `index.html` in `css/app.css`, `js/glass.js`,
  `js/app.js`, `js/crypto-core.js`, `js/keygen-worker.js`, `js/rsa-3d.js`;
  rimossi Google Fonts e dipendenze esterne di font.
- Accessibilità: canonical, zoom mobile riabilitato, tab `aria-selected`, focus
  visibile, etichette esplicite; manifest e service worker aggiornati con nuovi
  asset e cache runtime; versione portata a 0.2.0 (Alpha).

### Fixed

- Corretto il conteggio delle stats e aggiornata la guida con CRT, attacchi e
  modalità ibrida.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
