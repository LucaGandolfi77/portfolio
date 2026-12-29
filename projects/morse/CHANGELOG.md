# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- **Rifacimento liquid glass**: shell condivisa, pannelli in vetro, alone
  ambientale, tema chiaro/scuro, HUD hero con statistiche, editor vetro,
  oscilloscopio incorniciato, loader/modali/toast glass e layout mobile-first
  con controlli ≥44 px.
- **Preferiti gestibili**: pannello dedicato con ripristino e rimozione;
  pulsante preferiti con `aria-pressed`.
- **Gestione cronologia e progressi**: svuota cronologia e azzera record di
  allenamento con modali di conferma.
- **Segnale più ricco**: statistiche punti/linee/unità/durata, forma d’onda
  selezionabile (sinusoidale, triangolare, quadra) persistita nelle
  impostazioni.
- **Player audio**: azioni MediaSession play/pause/stop, fade-out pulito allo
  stop, token Morse attivo mostrato durante la riproduzione.
- **Preset rapidi** (`SOS`, `CQ CQ`, `HELLO WORLD`), filtro categoria nella
  tabella Morse e ricerca accessibile.
- Test di struttura `structure.test.mjs` e test Playwright E2E desktop/mobile.

### Changed

- **Prestazioni**: l’oscilloscopio non usa più un `requestAnimationFrame`
  infinito; si ridisegna solo durante il playback (max ~30 fps) o al cambio
  segnale, con pausa su tab nascosta e rispetto di `prefers-reduced-motion`.
- Canvas trasparente con palette adattiva al tema; calcolo intervalli ottimizzato.
- `i18n` rileva anche `pf.lang` della shell condivisa.
- Input/editor a 16 px su mobile; sezioni con `aria-expanded` e chevron animato.
- Manifest aggiornato con colori `#070a1f` e descrizione liquid glass; versione
  portata a 0.2.0 Alpha.

### Fixed

- La barra spaziatrice non attiva più il Play globale quando il focus è su un
  pulsante o altro controllo interattivo.
- Tabella Morse e cronologia sono ora pulsanti accessibili da tastiera;
  i modal gestiscono focus trap, Escape e ripristino del focus.
- Il player chiude correttamente il contesto audio con dissolvenza invece di un
  taglio secco.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
