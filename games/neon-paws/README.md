# Neon Paws

<!-- versioning:start -->
**Versione:** `0.5.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.5.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un'avventura 3D per browser (PWA) in cui un gatto zenzero, Pip, cerca la strada di casa in una città sotterranea al neon popolata da robot gentili.

> **Ispirato a**, ma non affiliato con, i giochi d'avventura in cui si controlla un gatto in una città di robot. Neon Paws è un gioco originale: nomi, personaggi, storia, livelli e grafica sono nuovi. Nessun asset di altri giochi è usato.

Ottimizzato per mobile (joystick virtuale, pulsanti contestuali), giocabile anche da desktop (WASD, mouse, gamepad). Modelli, animazioni e ambienti sono generati con Blender in modo scriptato (`blender/`).

## Stato

Milestone 5 (0.5.0): storia completa in 5 capitoli (tetto, vicolo, mercato, Sotterraneo, Torre di Ventilazione) con finale, titoli di coda e obiettivi. Seguirà la rifinitura 1.0.0.

## Controlli

| | Muovi | Trotto | Salta | Miao | Camera |
|---|---|---|---|---|---|
| Tastiera/mouse | WASD / frecce | Maiusc | Spazio | Q (E = azione) | trascina |
| Touch | stick a sinistra | stick a fondo | pulsante ⤴ (si accende vicino a un rialzo) | 🐱 | trascina |
| Gamepad | stick sinistro | | A | X | stick destro |

## Sviluppo

```bash
python3 -m http.server 8137          # dalla radice del portfolio
node --test games/neon-paws/test/*.test.mjs
cd games/neon-paws/blender && ./build_all.sh   # rigenera i GLB (richiede: pip install bpy)
```

Il pulsante rosa compare vicino a ciò con cui si può interagire (anche tasto E, gamepad B).

Apri `?dev` per vedere fps, draw call e triangoli.
