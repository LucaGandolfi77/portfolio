# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-28

### Added

- Restyle liquid glass completo: hero, orb del respiro, tab sticky, card, statistiche, impostazioni, overlay focus, modale di completamento, banner installazione e toast; temi Midnight Glass e Opal Glass dalla Project Shell.
- Orb del respiro in CSS/SVG con anello di progresso, alone e scala sincronizzata a inspira/espira; niente canvas o dipendenze esterne.
- Sessione guidata da 60s: 6 cicli 4s inspira / 6s espira, pausa/riprendi, termine anticipato e schermata di completamento in-app.
- Statistiche reali: serie di giorni locali consecutivi, pause di oggi, pause totali, minuti di respiro, ultima pausa e striscia ultimi 7 giorni con conteggi.
- Promemoria allineati all’orologio (1h/2h/3h/off), notifiche su click esplicito, notifica di prova e supporto progressivo a Notification Triggers.
- Suoni guida WebAudio opzionali (avvio, fasi, pausa, completamento) senza asset audio.
- Banner installazione PWA con `beforeinstallprompt` e dismiss persistente; icone locali 192/512/maskable/apple-touch e `icon.svg`.
- Project Shell con tema/lingua, canonical, `h1`, zoom abilitato, metadati social e manifest aggiornato.
- Test Node per respiro, countdown, giorni locali, serie, settimana, migrazione e i18n; nuova spec Playwright desktop/mobile con clock controllato, notifiche, reset, focus trap, install banner e offline.

### Changed

- Riscrittura modulare: `js/wellness-core.js` (logica pura), `js/i18n.js`, `js/notifications.js`, `app.js`; rimossi i moduli duplicati `breathing.js`, `streak.js`, `settings.js`, `notification.js`.
- Storage migrato con compatibilità per i salvataggi 0.1.0; log giornaliero come fonte unica delle statistiche.
- Service worker aggiornato con precache completo (moduli, icone, Project Shell), network-first con fallback offline e gestione `notificationclick`.
- Versione portata a `0.2.0`; README completo e baseline audit aggiornata.

### Fixed

- Rimosso il blocco “Accesso al microfono” al primo avvio: l’app non usa il microfono e il prompt notifiche è ora una card non bloccante.
- Corretto il ciclo del respiro (prima la fase restava sempre su inspira) e il calcolo del countdown (`60m 60s`, timer fermo).
- La frequenza dei promemoria ora è rispettata; i timer sono allineati ai prossimi slot.
- La serie non parte più da 1 e non aumenta a ogni pausa: conta giorni locali consecutivi.
- Vista settimanale reale al posto dei pallini hardcoded; date locali al posto di UTC.
- Eliminati controlli morti (ingranaggio, audiobar, indicatore microfono, pulsante modalità, registro widget) e listener duplicati su reset.
- Tema chiaro/scuro e lingua funzionanti tramite Project Shell; stringhe hardcoded rimosse.
- `alert`/`confirm` nativi sostituiti da modali in glass con focus trap.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
