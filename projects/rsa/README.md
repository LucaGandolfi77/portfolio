# Laboratorio Crittografico — Crypto Lab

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

Laboratorio crittografico didattico nel browser con **interfaccia liquid glass**
(Midnight Glass / Opal Glass), **caveau 3D in vetro generato con Blender** e
algoritmi BigInt/WebCrypto. Tutto resta locale, nessun dato viene inviato online.

## Funzionalità

- **Interfaccia liquid glass**: sfondo liquido animato, pannelli in vetro con
  blur/saturazione, bordi speculari, sheen pointer, rifrazione SVG progressiva
  su Chromium desktop (fallback pulito altrove e con reduced-motion). Temi
  **Midnight Glass** e **Opal Glass** con toggle in header, persistiti in
  `lab_crypto_settings_v1`.
- **Caveau 3D (Blender 5.3)**: lucchetto procedurale in vetro con cristalli
  PrimeA (p), PrimeB (q), nucleo n, arco metallico apribile e chiave dorata.
  Modello `models3d/rsa-lock.glb` caricato con Three.js vendorizzato, drag per
  ruotare, stati luminosi e animazione dell'arco; fallback agli still Blender
  (`locked`, `unlocked`, `error`) senza WebGL o con reduced-motion.
- **RSA didattico**:
  - generazione chiavi BigInt (Miller–Rabin) in un **Web Worker** con progresso
    e annullamento; lunghezze 512/1024/2048 bit; salvataggio in `lab_rsa_key_v2`
    compatibile con la versione 0.1;
  - cifra/decifra testo con `c = mᵉ mod n`, decifratura diretta o **CRT/Garner**
    (`dp`, `dq`, `q⁻¹ mod p`, `m₁`, `m₂`, ricomposizione) e confronto tempi;
  - firma/verifica didattica con SHA-256 troncato;
  - esporta/importa JSON e fingerprint SHA-256 della chiave pubblica.
- **Attacchi didattici**:
  - fattorizzazione con trial division, Fermat e **Pollard rho** (metodo auto),
    contatore passi e tempo; coppia 48-bit casuale dimostrativa; limite demo 80
    bit per evitare blocchi;
  - malleabilità RSA grezza: moltiplicazione del cifrato `(c·kᵉ)ᵈ` e
    falsificazione di firma su hash arbitrario.
- **RSA-OAEP + AES-GCM ibrido reale**: modalità WebCrypto separata con chiave
  RSA-OAEP 2048 (SHA-256) che incapsula una chiave AES-256-GCM usa e getta;
  output JSON base64 (chiave incapsulata, iv, ciphertext).
- **AES-256-GCM**: PBKDF2-SHA256 a 120k / 310k / 1000 iterazioni, **AAD**
  opzionale, manomissione output per dimostrare l'autenticazione GCM.
- **Cifrari classici**: Cesare, Vigenère, XOR, **Atbash**, **Rail Fence**,
  brute-force Cesare con scoring italiano e **analisi delle frequenze** a barre.
- **Hash, HMAC e KDF**: SHA-1/256/384/512, HMAC, hash di file via drag&drop,
  confronto digest, **PBKDF2-SHA256** e **HKDF-SHA256** (256 bit).
- **Proof-of-Work lab**: ricerca nonce SHA-256 con 4/8/12/16 bit a zero,
  tentativi, tempo e annullamento.
- **Visuale RSA**: flusso passo-passo con φ(n), cifratura, decifratura CRT,
  ricomposizione e verifica round-trip; collegamento al Caveau 3D.
- **PWA offline**: service worker versionato con precache della shell, del GLB,
  degli still e delle icone; manifest con icone dedicate.

## Pipeline Blender

```bash
# prerequisiti: Blender 5.3 CLI, cwebp, Pillow (per le icone)
blender -b -P projects/rsa/blender/build_crypto_lab.py
blender -b -P projects/rsa/blender/build_crypto_lab.py -- --quick
blender -b -P projects/rsa/blender/build_crypto_lab.py -- --showcase-only

python3 projects/rsa/tools/make_icons.py
```

Output: `models3d/rsa-lock.glb`, `models3d/stills/{locked,unlocked,error}.webp`,
`graphics/hero.webp`, `graphics/og.webp`, `graphics/icon-source.png`,
`icons/{icon-192,icon-512,icon-maskable-512,apple-touch-icon,og-image}.png`.

## Struttura

```text
projects/rsa/
├─ index.html
├─ css/app.css              # design system liquid glass
├─ js/
│  ├─ crypto-core.js        # algoritmi puri (testabili in Node)
│  ├─ app.js                # UI, stato, WebCrypto, worker e visual flow
│  ├─ glass.js              # sheen, rifrazione e refresh tema
│  ├─ keygen-worker.js      # generazione primi RSA fuori dal main thread
│  └─ rsa-3d.js             # viewer Three.js del lucchetto Blender
├─ blender/build_crypto_lab.py
├─ tools/make_icons.py
├─ models3d/                # rsa-lock.glb + stills
├─ graphics/ · icons/ · icon.svg
├─ tests/crypto-core.test.mjs
├─ manifest.webmanifest · sw.js · version.json
```

## Sviluppo e test

```bash
python3 -m http.server 8080   # apri /projects/rsa/
node --test projects/rsa/tests/*.test.mjs
npm --prefix tools/quality test -- e2e/rsa.spec.mjs
npm run versions:check
```

## Avvertenza

Il laboratorio è **solo educativo**: il RSA BigInt usa testo grezzo senza
padding, chiavi corte e attacchi dimostrativi. La modalità RSA-OAEP + AES-GCM
usa WebCrypto ed è più vicina alla pratica, ma resta una demo. Non usare queste
chiavi per sistemi reali.
