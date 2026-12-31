# WebLinux — Linux x86 nel browser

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

Macchina virtuale **x86 nel browser** in **vetro liquido**: scegli un profilo di avvio all’inizio e parti con kernel più o meno ricchi. Tutto gira in locale con **v86** (WebAssembly) e **xterm.js**, senza server e senza CDN: BIOS, motore, librerie e immagini incluse sono nel progetto e funzionano offline.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/web-linux/
```

1. All’avvio compare il **Boot manager**: scegli un profilo kernel (o il tuo custom) e regola RAM/rete.
2. Premi **Avvia**: l’immagine viene scaricata dalla cache locale, verificata con SHA-256 e passata a v86; il loader mostra download, verifica e boot.
3. Nel runtime hai terminale o schermo VGA in vetro, soft-key touch, cambio kernel, riavvio e pannello info con comandi/librerie del profilo.

## Profili kernel

| Profilo | Kernel / OS | Immagine | RAM | Display | Cosa include |
|---|---|---|---|---|---|
| **Linux 6.8** (consigliato) | Buildroot Linux 6.8 | `images/buildroot6.bin` (~9,6 MB) | 128–512 MB | seriale | BusyBox, **Lua 5.4**, `curl`, `wget`, `telnet`, `ping`, `tcpdump`, `socat`, `links`, `joe`, `tree`, `xz`, `/mnt` 9p, rete `udhcpc` |
| **Linux 4** | Buildroot Linux 4 | `images/linux4.iso` (~7,4 MB) | 64–256 MB | seriale | BusyBox essenziale, `wget`, `ping`, `telnet`, `/mnt` host9p; profilo più leggero |
| **KolibriOS** | KolibriOS | `images/kolibri.img` (~1,4 MB) | 32–128 MB | VGA grafico | desktop scritto in assembly, app e giochi, mouse |
| **FreeDOS 7.22** | FreeDOS | `images/freedos722.img` (~720 KB) | 32–64 MB | VGA testo | prompt DOS, `nasm`, `vim`, `debug`, Rogue, Invaders/Snake/Tetris |
| **Custom / Heavy** | ISO/IMG/bzImage dell’utente | file locale o URL CORS | 64–1024 MB | seriale o VGA | carica distro più pesanti (Alpine, SliTaz, Debian…) o altri kernel x86; dispositivo di boot e cmdline configurabili |

Tutte le immagini incluse sono verificate con SHA-256 (`js/profiles.js`) prima del boot. Le immagini custom via URL vengono messe in cache nel browser (Cache Storage) e riusate offline; è richiesto CORS sul server di origine. Il relay di rete opzionale usa `wss://relay.widgetry.org/`.

## Funzionalità

- **Boot manager** in Project Shell con temi Midnight/Opal (Auto/Scuro/Chiaro) e lingua EN/IT.
- **Scheda profilo** con badge, RAM consigliata, dimensione, display, feature e comandi; navigazione da tastiera con frecce.
- **Loader trasparente**: progresso byte, integrità SHA-256, caricamento motore, boot, annulla/riprova/torna ai kernel.
- **Runtime**: frame terminale xterm.js o schermo VGA, toggle display, riavvio, cambio kernel con distruzione ordinata di v86, info kernel.
- **Soft-key dock**: Ctrl a serratura, Esc, Tab, frecce, `| - / ~`, pulsante tastiera; su VGA invia testo/keycode a v86.
- **Persistenza** preferenze in `pf.weblinux.prefs` (profilo, RAM, rete, opzioni custom), senza salvare URL o file.
- **Accessibilità**: skip link, `h1` unico, focus trap su loader/modale, `aria-live`, ruoli radio, target ≥44 px, input 16 px su mobile, `prefers-reduced-motion`, viewport zoomabile.
- **PWA offline**: service worker network-first con precache di shell, moduli, vendor xterm/v86/BIOS/wasm, icone e immagini incluse.

## Struttura

```text
projects/web-linux/
├── index.html              # Project Shell, sprite SVG, boot chooser e runtime
├── css/app.css             # Liquid Glass, temi, boot cards, terminale, dock
├── js/
│   ├── app.js              # UI, loader, persistenza, info, eventi
│   ├── vm.js               # WebLinuxVM: v86, xterm, seriale, VGA, cleanup
│   ├── storage.js          # fetch con progresso, SHA-256, cache immagini, prefs
│   ├── profiles.js         # registro kernel e logica pura preferenze/custom
│   ├── i18n.js             # dizionari EN/IT + sync Project Shell
│   └── glass.js            # sheen/rifrazione progressiva
├── vendor/
│   ├── xterm/              # xterm.js 5.5.0 + addon-fit 0.10.0 + licenze
│   ├── v86/                # v86 0.5.441, wasm, BIOS + licenze
│   └── NOTICE.md
├── images/                 # buildroot6.bin, linux4.iso, kolibri.img, freedos722.img
├── icons/                  # PNG 192/512/maskable/apple + OG 1200×630
├── tools/make_icons.py     # genera icone, OG e icon.svg (Pillow)
├── sw.js                   # service worker versionato
├── manifest.webmanifest
├── tests/                  # test Node (profili, i18n, struttura)
└── version.json
```

## Sviluppo e verifica

```bash
# test Node del progetto
node --test projects/web-linux/tests/*.test.mjs

# rifare icone e OG (richiede Pillow)
python3 projects/web-linux/tools/make_icons.py

# test end-to-end (desktop + mobile)
npm --prefix tools/quality test -- e2e/web-linux.spec.mjs
```

Le icone e l’immagine Open Graph sono generate da `tools/make_icons.py` in stile vetro (terminale e orbita ciano→viola→oro); non serve Blender.
