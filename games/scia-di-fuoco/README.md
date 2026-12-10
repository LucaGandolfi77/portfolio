# Scia di Fuoco · Firewake

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Prototype<br>
**Ultimo aggiornamento:** 2026-12-10

## Stato del progetto

Prototipo giocabile. Non è ancora stato provato su un telefono vero.

## Versione corrente

`0.2.0`
<!-- versioning:end -->

PWA mobile-first di combattimento navale moderno: 3 contro 3 contro i bot, in verticale o in orizzontale,
offline, italiano e inglese.
Navi, nomi, interfaccia e grafica sono originali; il genere è l'unico riferimento.

- Gioca: `games/scia-di-fuoco/` (porta a `site/`, la build committata)
- Stack: TypeScript, Vite, three.js, vite-plugin-pwa; modelli generati con Blender 5.x

## Come si gioca

| Azione | Touch | Tastiera |
|---|---|---|
| Telegrafo di macchina (Indietro, Ferma, 1/4, 1/2, Avanti) | colonna a sinistra | W / S |
| Timone (con inerzia) | ◀ ▶ | A / D |
| Girare la vista e mirare (su/giù = distanza) | trascina sul mare | trascina col mouse, rotella |
| Fuoco (tieni premuto) | FUOCO | Spazio |
| Cannone / Missili | icone accanto a FUOCO | 1 / 2, Q |
| Flare | FLARE | F |
| Binocolo | icona binocolo | Z |
| Pausa | ❚❚ | P / Esc |

- **Cannone**: tiro balistico. Il rombo giallo è il punto di anticipo: portaci vicino il mirino e
  diventa verde (piccolo aiuto alla mira per i pollici).
- **Missili VLS**: tieni il nemico nel cono visivo finché il riquadro diventa rosso. Partono in
  verticale e poi virano. Le isole bloccano l'aggancio.
- **Flare**: deviano la maggior parte dei missili in arrivo. **CIWS** automatico a corto raggio.
- Si vince affondando le tre navi nemiche, o con più navi (poi più scafo) allo scadere dei 5 minuti.
- I **dobloni** guadagnati comprano potenziamenti, salvati in `localStorage`.

## Struttura

```
blender/     script bpy headless (navi, isole, icone)
config/      vite.config.mjs, finish-build.mjs (service worker)
public/      models/*.glb, draco/ (decoder), icons/, manifest.json
src/sim/     simulazione pura (fisica, armi, bot, progressi): nessun DOM, testata con Node
src/render/  mare, scie, effetti con pool, caricamento modelli e geometria di riserva
src/ui/      controlli multi-touch, HUD, menu
src/audio/   Web Audio spazializzato e vibrazione
site/        build pubblicata su GitHub Pages (committata)
test/        node --test; scripts/e2e.mjs prova nel browser
```

## Sviluppo

Dalla cartella `games/scia-di-fuoco/` (serve Node 22.18 o più recente):

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run build` controlla i tipi, compila in `site/` e scrive `site/sw.js`. Dopo ogni modifica ai
sorgenti o ai modelli va rieseguito e `site/` va committato.

```bash
npm test
```

Prova completa nel browser (usa Playwright di `tools/quality`):

```bash
node scripts/e2e.mjs
```

## Provare sul telefono in rete locale (HTTPS)

Service worker e blocco dell'orientamento richiedono HTTPS. Il modo più semplice è un certificato
locale con [mkcert](https://github.com/FiloSottile/mkcert):

```bash
brew install mkcert
```

```bash
mkcert -install
```

```bash
mkdir -p .cert && mkcert -cert-file .cert/cert.pem -key-file .cert/key.pem localhost "$(ipconfig getifaddr en0)"
```

```bash
npm run build && npm run preview
```

Sul telefono (stessa Wi-Fi) apri `https://IP-DEL-MAC:4188/`. Il telefono deve fidarsi della CA di
mkcert: `mkcert -CAROOT` mostra la cartella con `rootCA.pem`; mandalo al telefono e installalo
(iOS: Impostazioni → Generali → VPN e gestione dispositivi, poi Info → Attendibilità certificati;
Android: Impostazioni → Sicurezza → Installa certificato CA). `.cert/` è ignorata da git.

Alternativa solo Android, senza certificati: collega il telefono via USB, in Chrome sul Mac apri
`chrome://inspect` → *Port forwarding* → `4188 → localhost:4188`, poi sul telefono apri
`http://localhost:4188/` (localhost è considerato sicuro).

## Pipeline Blender

### Rigenerare tutto

Dalla radice del repository:

```bash
blender -b --factory-startup -P games/scia-di-fuoco/blender/build_ships.py -- "$PWD/games/scia-di-fuoco/public/models"
```

```bash
blender -b --factory-startup -P games/scia-di-fuoco/blender/build_islands.py -- "$PWD/games/scia-di-fuoco/public/models"
```

```bash
blender -b --factory-startup -P games/scia-di-fuoco/blender/build_icons.py
```

### Cosa fa `build_ships.py`, passo per passo

1. **Modella** in coordinate di gioco (x = sinistra, y = alto, z = prua) e converte nell'asse Z-up
   di Blender: lo scafo a sezioni, ponte, plancia, albero, fumaioli, hangar, battelli, ringhiere.
2. **Nomina e collega le parti**, ognuna con l'origine sul proprio perno:

   ```
   Hull_Main                 origine al centro di galleggiamento, quota 0 = linea d'acqua
     Turret_Main             perno sull'asse di rotazione orizzontale
       Barrel_Main           perno sull'asse di elevazione
         Muzzle_Point        (Empty)
     VLS_Launchers
       Missile_Spawn_01..08  (Empty)
     Radar_Top               ruota di continuo
     Helipad_Point           (Empty)
     CIWS_Point              (Empty)
   ```
3. **Materiale unico**: atlas 1024×1024 (16 riquadri disegnati con numpy) più una mappa ORM
   512×512 con la stessa disposizione (R = occlusione, G = rugosità, B = metallo).
4. **AO cotta nei vertici** (raycast) in `COLOR_0`: niente shadow map sulle navi.
5. **Controlla il budget** (10.000–15.000 triangoli) ed esporta.

### Impostazioni di export glTF 2.0

Le applica `common.export_glb`; a mano, in *File → Export → glTF 2.0*:

| Voce | Valore |
|---|---|
| Format | glTF Binary (`.glb`) |
| Transform → +Y Up | attivo |
| Data → Mesh → Apply Modifiers | attivo |
| Data → Mesh → Vertex Colors | Active |
| Material → Images | WebP, qualità 82 |
| Data → Compression (Draco) | attivo, livello 6; posizione 14, normali 10, UV 12, colore 8 |
| Animation | disattivata |

**KTX2** richiederebbe l'encoder `toktx`, non installato: si usano texture WebP. La compressione
geometrica è Draco (inclusa in Blender); il decoder glTF di three.js è in `public/draco/`
(libreria Draco di Google, licenza Apache 2.0).

### Peso dei modelli

| File | Triangoli | Dimensione |
|---|---|---|
| destroyer_kaldra.glb | 12.254 | ~250 KB |
| frigate_venturo.glb | 10.978 | ~235 KB |
| island_a…d.glb | 1.650–1.830 | ~55 KB l'una |

### Geometria di riserva

Se un `.glb` manca o non si carica, `src/render/fallback.ts` costruisce una nave o un'isola
segnaposto con gli stessi nomi dei nodi: il gioco parte sempre. Per provarlo: `?nomodels`.

## Prestazioni

- `devicePixelRatio` limitato a 1,5; se i fotogrammi scendono sotto 50 si riducono risoluzione e
  particelle a scalini (`src/render/quality.ts`).
- Proiettili, missili, flare, esplosioni e fumo vengono da pool fissi.
- Circa 40 draw call e 80.000 triangoli in battaglia.

## Limiti del prototipo

- Misurato in Chromium su Mac con viewport da telefono; i 60 fps su un telefono di fascia media
  sono l'obiettivo, non ancora verificato su un dispositivo vero.
- Un solo scenario (quattro isole), solo contro i bot.
- Su iOS la vibrazione non è disponibile e Safari su iPhone non va a schermo intero: per giocare
  senza barre, «Condividi → Aggiungi alla schermata Home».
