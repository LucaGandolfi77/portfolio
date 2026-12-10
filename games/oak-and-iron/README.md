# ⚔️ OAK & IRON

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-10

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

RTS medievale mobile-first ispirato ai classici del genere: economia a quattro risorse, costruzione su griglia, avanzamento d'età, combattimento a counter, nebbia di guerra a tre stati e IA da schermaglia.

Prototipo giocabile in TypeScript strict con Three.js, simulazione a passo fisso e pathfinding in Web Worker. Asset 3D low-poly generati in Blender.

## Controlli

### Touch (mobile)
- **Trascina** per muovere la mappa · **pizzica** per lo zoom.
- **Tocca** un'unità o un edificio per selezionarlo · **doppio tocco** seleziona lo stesso tipo visibile.
- **RIQUADRO** attiva la selezione a rettangolo · **ATTACCA-MUOVI** imposta la modalità attacco-movimento.
- Con unità selezionate: tocca il terreno per muovere, una risorsa per raccogliere, un edificio danneggiato per riparare, un nemico per attaccare.
- **MINIMAPPA** tocca o trascina per spostare la camera.
- Pannello comandi in basso: costruisci, allena, ricerca, cambia posa.

### Tastiera / mouse (desktop)
| Azione | Comando |
|---|---|
| Muovi camera | trascina il campo |
| Zoom | rotella / pinch |
| Seleziona | click su unità o edificio |
| Comando | click destro (o tap con unità selezionate) |
| Pausa | `Esc` / pulsante ❚❚ |

## Meccaniche

- **Risorse**: Cibo, Legna, Oro, Pietra e Popolazione (`attuale / limite`).
- **Economia**: i contadini raccolgono fino a 10 di carico, tornano al punto di raccolta più vicino (Centro del Villaggio, Campo di Legna, Campo Minerario) e riprendono. Le fattorie sono fonti di cibo rinnovabili.
- **Costruzione**: edifici su griglia con anteprima verde/rossa; le fondamenta partono al 10% e crescono con più contadini (rendimenti decrescenti).
- **Età**: Dark Age → Feudal Age → Castle Age dal Centro del Villaggio, con costi e prerequisiti.
- **Tecnologie**: Telaio, Ascia Doppia, Forgiatura, Corazza a Scaglie, Impennaggio, Allevamento.
- **Combattimento**: Miliziano, Lanciere, Arciere, Esploratore a cavallo, Contadino. Bonus del tipo: lanciere contro cavalleria, arciere contro fanteria, cavalleria contro arcieri e contadini.
- **Pose**: aggressiva, difensiva, granitica. Parata con finestra di deflessione, schivata con invincibilità, fiala di miele.
- **Boss e IA**: l'IA raccoglie, costruisce case e caserme, avanza d'età, allena un esercito misto e lancia ondate. Vittoria distruggendo Centro del Villaggio e unità nemiche, o resa.
- **Nebbia di guerra**: inesplorata (nero), esplorata (offuscata, mostra edifici visti), visibile (unità aggiornate). Calcolata nella simulazione e caricata su una `DataTexture` letta dallo shader del terreno e dalla minimappa.
- **Salvataggio**: stato della schermaglia in `localStorage` ogni 10 s e alla chiusura, con "CONTINUA" dal titolo.

## Architettura

```
oak-and-iron/
├── index.html                  HUD, modali, schermate
├── vite.config.ts              Vite + vite-plugin-pwa (manifest, SW, precache GLB)
├── src/
│   ├── main.ts                 App: ciclo, schermate, salvataggi, cablaggio
│   ├── data/
│   │   ├── types.ts            entità, comandi, eventi
│   │   └── constants.ts        statistiche unità/edifici, età, tecnologie, counter
│   ├── engine/
│   │   ├── sim.ts              simulazione a passo fisso (economia, IA delle unità, combattimento)
│   │   ├── world.ts            mappa, risorse, occupazione, collider
│   │   ├── spatial.ts          spatial hash 2D
│   │   ├── pathfinding.ts      A* su griglia (puro)
│   │   ├── path.worker.ts      worker dedicato al pathfinding
│   │   └── pathService.ts      interfaccia worker / fallback sincrono
│   ├── ai/ai.ts                controller IA da schermaglia
│   ├── render/
│   │   ├── assets.ts           GLTF + merge, materiali team-color, fallback procedurali
│   │   └── scene.ts            Three.js, instancing, shader nebbia, overlay, minimappa
│   ├── ui/
│   │   ├── hud.ts              HUD contestuale, draft comandi, banner
│   │   ├── input.ts            Pointer Events, pan, pinch, tap, marquee
│   │   └── audio.ts            SFX procedurali con rate limit
│   └── style.css
├── blender/build_assets.py     generatore asset low-poly + export glTF
├── public/models/*.glb         asset Blender
├── public/icons/*.png         icone PWA (scripts/make-icons.mjs)
├── scripts/make-icons.mjs
└── tests/sim.test.ts           Vitest: griglia, A*, simulazione, salvataggi
```

### Simulazione e rendering disaccoppiati
- La simulazione gira a **15 Hz** (`FIXED_DT`) con accumulatore; il renderer interpola le posizioni a 60 FPS.
- Le richieste di percorso vanno al **Web Worker** (`path.worker.ts`); la simulazione non attende mai il pathfinding.
- Lo **spatial hash** serve separazione delle unità, acquisizione bersagli e picking.
- Nessun motore fisico: collisioni su griglia, steering e clamp.

### Budget mobile
- `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))` (1.0 su qualità bassa).
- `InstancedMesh` per unità, edifici, alberi, risorse e indicatori: poche decine di draw call anche con centinaia di oggetti.
- Una sola luce direzionale + ambiente; ombre "blob" disegnate nell'overlay 2D, niente shadow map.
- Pooling per frecce, indicatori, particelle e testi fluttuanti.

## Asset Blender

Gli asset sono generati proceduralmente da `blender/build_assets.py`:

```bash
blender -b --factory-startup --python games/oak-and-iron/blender/build_assets.py -- all
```

- Origine a `(0,0,0)` al centro dell'impronta a terra, unità rivolte verso `-Z` in glTF.
- Vertex color `Col` in dominio CORNER: RGB = albedo, A = maschera team-color (esportata come `COLOR_0` VEC4).
- Il materiale Three.js (`createTeamMaterial`) legge la maschera in `onBeforeCompile` e la miscela con il colore di squadra (blu/giallo contro rosso).
- Export glTF 2.0 `.glb` con `export_vertex_color: ACTIVE`. Draco non è abilitato nel prototipo (i file sono già piccoli); è documentato nel pipeline.

## Avvio e test

```bash
cd games/oak-and-iron
npm install
npm run dev       # http://127.0.0.1:5173
npm run typecheck
npm test          # Vitest
npm run build     # tsc + vite build + service worker
npm run preview
```

## Test su mobile in locale (HTTPS)

Il service worker e il lock di orientamento richiedono un'origine sicura: `localhost` va bene dal computer, ma dal telefono serve HTTPS.

```bash
# 1. esporre il dev server sulla LAN
npm run dev -- --host 0.0.0.0

# 2. (opzione A) certificato self-signed con il plugin basic-ssl
npm i -D @vitejs/plugin-basic-ssl
# in vite.config.ts: import basicSsl from '@vitejs/plugin-basic-ssl'; plugins: [basicSsl(), VitePWA(...)]
# riavvia npm run dev e apri https://<IP-del-computer>:5173 dal telefono
# accetta l'avviso di certificato una volta

# 3. (opzione B) tunnel HTTPS
npx localtunnel --port 5173

# 4. installa la PWA: Chrome Android → menu → Installa app
#    iOS Safari → Condividi → Aggiungi alla schermata Home
```

Senza HTTPS dal telefono la schermata gira comunque, ma service worker e installazione PWA restano disattivati.

## Crediti

Ideazione e codice: Luca Gandolfi. ispirato alla tradizione dei classic RTS medievali. Nessun asset protetto: modelli 3D originali generati in Blender, audio sintetizzato in Web Audio.

## Licenza

MIT.
