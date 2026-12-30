# WebLinux — vendored libraries

Tutte le librerie sono incluse localmente per funzionare offline, senza CDN.

| Libreria | Versione / commit | File | Licenza |
|---|---|---|---|
| xterm.js (`@xterm/xterm`) | 5.5.0 | `vendor/xterm/xterm.min.js`, `vendor/xterm/xterm.min.css` | MIT (`vendor/xterm/LICENSE`) |
| xterm addon-fit (`@xterm/addon-fit`) | 0.10.0 | `vendor/xterm/addon-fit.min.js` | MIT (`vendor/xterm/addon-fit.LICENSE`) |
| v86 | 0.5.441 + BIOS da `copy/v86@d7a5364d4c760cd9f758a3b5fe6654180f3c1e80` | `vendor/v86/libv86.js`, `v86.wasm`, `seabios.bin`, `vgabios.bin` | BSD-2-Clause (`vendor/v86/LICENSE`); BIOS LGPL (`bios/COPYING.LESSER` upstream) |

## Immagini kernel incluse

Origine: repository `copy/images` al commit `db92d8fd4a53dbd73b8e0588bb4bd8fe37a1975a` e mirror ufficiale v86 `https://i.copy.sh/` (Buildroot Linux 6.8). Le licenze seguono i rispettivi progetti:

- `images/buildroot6.bin` — Buildroot Linux 6.8 (BusyBox + Lua 5.4 + networking tools), da `i.copy.sh/buildroot-bzimage68.bin`;
- `images/linux4.iso` — Buildroot Linux 4, da `i.copy.sh/linux4.iso`;
- `images/kolibri.img` — KolibriOS, da `copy/images/kolibri.img`;
- `images/freedos722.img` — FreeDOS 7.22, da `copy/images/freedos722.img`.

Le immagini sono verificate con SHA-256 nel registro `js/profiles.js` prima dell'avvio.
