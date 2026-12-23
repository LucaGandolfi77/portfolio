# Progresso del rifacimento

- [x] 0.1.0 giocata su telefono e desktop, misure e foto "prima" (fuori repo, SSD)
- [x] Fixture 0.1.0: 3 salvataggi reali + codici stanza (`test/fixtures/`)
- [x] Piano (`docs/PLAN.md`)
- [ ] Architettura modulare + migrazione salvataggi testata
- [ ] Gameplay: desideri, routine, memoria, storia fino al finale, diario e mappa
- [ ] Grafica Blender: stanze giorno/notte, mobili, personaggi 4 direzioni
- [ ] Mobile, audio, offline, inglese
- [ ] Partite automatiche fino al finale, gate del repo, docs e catalogo

## Stato al 23-12-2026, pomeriggio
Fatto e committato:
- `b1a7d845`: contenuti come dati (`js/content/`) e simulazione senza DOM (`js/sim/`), 11 test Node verdi:
  migrazione delle 3 fixture 0.1.0 (la chiave v1 resta intatta), ripiego su `_prev`, codici stanza vecchi/nuovi/ostili,
  partita automatica fino ai 3 finali e ai desideri del dopo-finale, ritmo (cap. 1-2 il primo giorno, poi uno al giorno).
- `40aa899b`: asset 2.5D da Blender headless (`tools/blender/miraggio_iso_world.py`, `miraggio_iso_chars.py`):
  10 stanze giorno/notte (~700 KB), atlas mobili 2048x706 (173 KB, 72 sprite), 19 strati personaggio (2,16 MB).

Budget memoria personaggi (decisione): un atlas strato è 1024x2893 = ~11,8 MB decodificato. Si caricano solo gli strati
in uso (skin, pants, top, fixed + capelli/accessori presenti nella stanza), mai tinti interi: si tinge e compone per
singolo frame in canvas piccoli, cache LRU limitata a ~20 MB di pixel.

`today()` = data reale (locale). Override `?dev&day=N` per i test e2e.

Prossimi passi: renderer canvas (ordinamento per rettangoli di impronta, con test), fetta verticale atrio + desiderio di
Pino, poi UI completa, gabbiano Tino, audio, PWA, e2e, rimozione vecchi js e test, docs/catalogo.
