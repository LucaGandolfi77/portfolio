# Tower Defense

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Modalità

Cinque modalità classiche (Campagna, Endless, Challenge 20, Hardcore, Sandbox) e quattro modalità **Pharma**.

### Pharma — torri-farmaco contro patogeni

> Gioco di fantasia: farmaci e patogeni sono inventati e non costituiscono un consiglio medico. Per la salute rivolgiti sempre a un medico o a un farmacista.

- **Mappe**: Torrente ematico (20 ondate), Vie respiratorie (22, percorso a spirale, molti virus), Intestino (25, biofilm e funghi), Epidemia (infinita, mappa casuale).
- **Torri** (nomi di fantasia): Murolisina (antibiotico, solo batteri), Replicostat (antivirale, solo virus), Febrifrigo (antipiretico ad area), Mnemovax (vaccino: zona dove i patogeni subiscono più danno e non mutano), Guardia Bianca (globuli bianchi: ignora le resistenze), Ergolisi (antimicotico), Lucegerm (raggi UV).
- **Patogeni**: batteri, Gemino che si divide, virus che mutano, biofilm che proteggono i vicini, spore che germinano in funghi, due boss.
- **Resistenza**: ogni classe di farmaco (antibiotici, antivirali, antimicotici) perde efficacia quanto più la si usa; cala col tempo se la si lascia riposare.
- **Abilità** (tasti Q W E R): Pausa terapeutica, Risposta febbrile, Richiamo immunitario, Sterilizzazione.

### Grafica Blender

Gli sprite Pharma (21, in `assets/pharma-atlas.png`) sono modellati e renderizzati da script Blender headless in `blender/` e impacchettati in un solo atlante (circa 350 KB, un solo `drawImage` per entità: leggero anche su telefono). Per rigenerarli:

```bash
node games/tower-defense/scripts/build-sprites.mjs   # richiede Blender (variabile BLENDER se non è nel PATH)
```

### Test

```bash
node scripts/run-tests.mjs games/tower-defense
```

`test/pharma.test.mjs` usa il motore reale senza DOM: controlla dati e traduzioni, meccaniche (efficacia, resistenza, mutazioni, divisione, germinazione, abilità) e fa giocare dei bot con seme per verificare il bilanciamento (varietà di farmaci e abilità vincono; un solo farmaco no).
