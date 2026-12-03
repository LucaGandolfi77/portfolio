# Dietro il Banco

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Sei **Nino**, barman fermo dietro al bancone del suo bar. Alle sue spalle la bottigliera con tredici
bottiglie: vermouth rosso e bianco, bourbon, bitter rosso, gin, vodka, triple sec, spumante,
champagne, soda, succo di limone, zucchero liquido e succo di lime.

- **Si versa a occhio:** tocchi una bottiglia, Nino la prende; tieni premuto e lasci alla dose giusta.
- **Bicchiere, ghiaccio, strumento:** diretto, mixing glass o shaker; mescoli o shakeri tenendo premuto
  e filtri nel bicchiere. Soda e bollicine vanno nel bicchiere alla fine.
- **26 cocktail classici in cinque serate:** Aperitivo italiano (guidata), Il mixing glass, Sour e
  shaker, Lunghi e frizzanti, Bollicine. Dalla terza le dosi non sono scritte: si va a memoria o si
  apre il ricettario, a costo di un euro di mancia.
- Ogni drink ha un punteggio su 100, da 0 a 3 stelle e una mancia. Una serata si supera con il
  60 % dei drink da almeno una stella e apre la successiva.
- Tutto disegnato in canvas, senza immagini né librerie. PWA offline, italiano e inglese.

Il bitter è chiamato «bitter rosso» e non con il nome di una marca: il gioco non usa marchi.

```
js/data.js      bottiglie, bicchieri, ricette, serate, clienti (puro)
js/bar.js       cosa c'è sul bancone: versare, mescolare, filtrare (puro)
js/judge.js     punteggio, stelle, mance, esito della serata (puro)
js/evening.js   ordini della serata e salvataggio (puro)
js/scene.js     il bar e Nino in canvas
js/main.js      schermate, comandi, orologio
```

Verifiche:

```bash
node games/dietro-il-banco/test/logic-test.mjs
cd tools/quality && npx playwright test e2e/dietro-il-banco.spec.mjs --config=playwright.config.mjs
```

Hook per le prove: `window.__banco` (`start`, `hold`, `wait`, `perfect`, `serve`, `freeze`, `bar`, `ev`, `save`).
Icone: `node tools/quality/generate-dietro-il-banco-icons.mjs`.
