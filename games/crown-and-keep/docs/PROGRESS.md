# Progress note (for whoever resumes)
Version 0.3.1 is on main and online; 0.4.0 (twelve peoples) is on branch `claude/crown-and-keep-complete`.

- Sources, models and `site/` match. Rebuild with `npm run build` after any change in `src/` or `public/`.
- A people is one entry in `src/core/civs.ts` (rules, looks, monument), one in `src/core/civText.ts`, one kit in `blender/ck/folk.py`, one monument in `blender/ck/wonders.py` and one face in `public/icons/peoples.jpg` (same order as `CIV_IDS`).
- Scripts play every people against the Azure Crown with `MATCHES=peoples`; the campaign is still won in all eight missions, and lost when ignored.
- Never tried: a real iPhone, a person listening to the sound, people playing for balance.
