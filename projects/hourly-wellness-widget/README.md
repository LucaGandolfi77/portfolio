# Hourly Wellness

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

Widget PWA in **liquid glass** per una pausa di respirazione guidata di **60 secondi ogni ora**: ciclo 4s inspira / 6s espira, serie di giorni consecutivi, statistiche settimanali reali, promemoria allineati all’orologio e suoni guida generati sul dispositivo. Nessun microfono, nessun account, nessun upload.

## Cosa fa

- **Pausa guidata da 60s**: 6 cicli da 10s (4s inspira, 6s espira) con orb in vetro, anello di progresso, fase e secondi rimanenti; pausa/riprendi e termine anticipato senza modificare la serie.
- **Countdown reale**: prossimo promemoria calcolato sull’orologio locale in base a 1h (in cima all’ora), 2h (ore pari), 3h (multipli di tre) o disattivato; aggiornato ogni secondo e formattato senza errori (`1h 34m`, `34m 30s`).
- **Serie e statistiche**: giorni locali consecutivi con almeno una pausa completata (zero serie senza pause), pause di oggi, pause totali, minuti di respiro, ultima pausa e striscia degli ultimi 7 giorni con conteggi reali.
- **Promemoria**: permesso notifiche richiesto solo con un click esplicito; pianificazione allineata al prossimo slot e alla frequenza; uso di Notification Triggers dove supportato, altrimenti timer mentre l’app/PWA è aperta.
- **Suoni opzionali**: cue tenui su avvio, cambio fase, pausa e completamento generati con WebAudio; nessun file audio e nessun microfono.
- **Installazione PWA**: banner `beforeinstallprompt` con dismiss persistente, manifest, icone locali 192/512/maskable/apple-touch e icona SVG.
- **Liquid glass**: temi **Midnight Glass** e **Opal Glass** dalla Project Shell, sfondo liquido, pannelli in vetro con sheen, orb e overlay in vetro; su mobile blob statici e blur ridotto.
- **Accessibilità**: un solo `h1`, tab ARIA con frecce/Home/End, focus trap ed Escape nelle finestre, target ≥44 px, zoom abilitato, `prefers-reduced-motion` rispettato, testi EN/IT completi.
- **Offline**: service worker versionato con network-first e fallback cache; shell, moduli, stili e icone disponibili senza rete.

## Struttura

```text
projects/hourly-wellness-widget/
├─ index.html               # shell, hero, Home / Statistiche / Impostazioni, overlay
├─ styles.css               # liquid glass, orb, layout desktop/mobile
├─ app.js                   # controller UI, sessione, countdown, stats, dialoghi
├─ manifest.webmanifest     # PWA + shortcut
├─ sw.js                    # cache versionata, network-first, notifiche
├─ icon.svg · icons/        # icone locali generate in stile liquid glass
├─ tools/make_icons.py      # rigenera le icone PNG (Pillow)
├─ js/
│  ├─ wellness-core.js      # logica pura: respiro, slot, giorni, serie, settimana
│  ├─ i18n.js               # dizionari EN/IT
│  └─ notifications.js      # permessi e pianificazione promemoria
└─ tests/wellness-core.test.mjs
```

## Dati locali

| Chiave | Contenuto |
| --- | --- |
| `hww_stats` | `{ log: { 'YYYY-MM-DD': pause }, totalBreaks, lastBreak }` |
| `hww_settings` | `{ frequency: '1h' \| '2h' \| '3h' \| 'off', sound }` |
| `hww_prompt_dismissed` | promemoria “Non ora” già scelto |
| `hww_install_dismissed` | banner installazione già chiuso |
| `hww_lang` | lingua locale (sincronizzata con la Project Shell) |

I vecchi salvataggi `0.1.0` (`streak`, `totalBreaks`, `lastBreak`) vengono migrati in giorni locali consecutivi senza perdere la serie. Tema e lingua sono gestiti dalla Project Shell (`pf.theme`, `pf.lang`).

## Sviluppo e test

```bash
python3 -m http.server 8080
# http://localhost:8080/projects/hourly-wellness-widget/
```

Test:

```bash
node --test projects/hourly-wellness-widget/tests/*.test.mjs
python3 projects/hourly-wellness-widget/tools/make_icons.py   # rigenera le icone locali
```

La spec Playwright `tools/quality/e2e/hourly-wellness.spec.mjs` copre primo avvio senza modali bloccanti, promemoria dismissibile, sessione 60s con clock controllato (inspira/espira, pausa, completamento), statistiche e settimana, fine anticipata, frequenze countdown, notifiche di prova, reset con conferma, tema/lingua, focus trap, banner installazione, layout mobile e offline.

## Limiti

- I promemoria dipendono dal browser: senza un server push o Notification Triggers, le notifiche partono mentre l’app (o la PWA) è aperta. L’interfaccia lo dichiara esplicitamente.
- Le notifiche richiedono HTTPS o `localhost`.
- Non c’è integrazione con widget nativi del sistema operativo: il “widget” è l’app/PWA installabile.
