# Scalpel 2 — stato dei lavori (per riprendere)
- Branch `claude/scalpel-2-rework`, worktree sull'SSD esterno; temporanei in `/Volumes/PortableSSD/portfolio-scalpel-2-tmp`.
- Decisione di resa: 3D in tempo reale (three.js r186 copiato in `vendor/`), tessuti come fogli deformabili con una fessura, texture/normali/altezze cotte da Blender (`blender/patches.py`), modelli da `blender/models.py`. Provata: taglio e apertura convincono, 2.5D scartato.
- `js/sim/` simulazione pura (Node), `js/view/` resa, `js/ui/`, `js/audio/`, `js/data/ops/` operazioni come dati.
- Rigenerare l'arte: `scripts/art.sh patches|models|icons|portraits` poi `scripts/pack.sh`.
