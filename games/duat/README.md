# DUAT // THE TWELVE GATES

<!-- versioning:start -->
**Versione:** `1.0.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Giocabile dal primo cancello a tutti e cinque i finali, su telefono e desktop. Non è ancora stato provato su un iPhone vero.

## Versione corrente

`1.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## The game

You have died at sunset. The sun has too, and like the sun you have one night, twelve hours
and twelve gates, to reach the morning. It is a third-person action adventure with exploration, puzzles
of light and water, a handful of bosses, and a black cat named **Behemoth** who has an opinion
about all of it. What you do and say changes the weight of your heart; in the last hour the heart
goes on the scales.

| Region | Hours | What is particular to them |
| --- | --- | --- |
| The West | I shore, II Isfet | the ferry; a flooded colonnade |
| The water country | III Wernes, IV Sobek's temple | reeds to hide in and star lamps; sluices that raise and lower the water |
| The deep | V Rosetau, VI workshop, VII unfinished pyramid | quicksand and a serpent boat; clay servants poured from moulds; mirrors, blocks and beams |
| The heights | VIII house of books, IX Two Truths | bridges that exist only while their stars shine; forty-two altars |
| Toward dawn | X lake of fire, XI Apep's shoal, XII the scales | geysers and drowned souls; the defence of the sun's boat; the Weighing |

Five endings, four difficulties (Story never kills you), Senet against the cat, New Game+.

## Controls

| | Touch | Keyboard and mouse |
| --- | --- | --- |
| Move / look | left thumb / right thumb | WASD / mouse |
| Strike, hold for a heavy blow | big button | left button |
| Dodge through a blow | arrow | Space |
| Guard; raise it at the last moment to parry | shield | right button |
| Drink / spell | flask / scroll | R / F |
| Lock on | eye, or tap the enemy | Q or Tab |
| Speak, read, open | tap the words | E |
| First or third person | settings | V |

A controller works too. Buttons can be moved, resized, faded and mirrored for left-handed play.

## Myth: what is attested and what is invented

The frame is the ancient one: in the royal Underworld Books the sun god crosses the night in twelve hours.

**From the sources:** the twelve hours; Wernes as a fertile land of the early night; Sokar's sand
and Rosetau in the middle of it; serpents that guard the gates; the drowned saved from the water; the
lake of fire; Apep attacking the barque from a sandbank and Isis working magic against him; the
Negative Confession before forty-two judges, the heart against the feather of Ma'at, Thoth writing,
Ammit (crocodile, lion, hippopotamus) waiting; Spell 30B, cut on heart scarabs; shabtis made to answer
in your place; Babi, the violent baboon; Maga, a crocodile called a son of Seth.

**The names of the gate serpents** (Tchetbi, Teka-hra, Set-em-Maat-f, Ab-ta, Sethu, Sebi and Reri) are
in old transcriptions of the Book of Gates. Sources do not agree on which hour each belongs to, and the
pages consulted give no meanings: where they stand here, the wrong names offered beside the right one, and
asking for a name with several choices, are inventions of this game.

**Invented:** Behemoth in Egypt; the souls and their stories; the overseer of the workshop, the unfinished
pyramid and its machinery, the star bridges, Ammit's Herald, the drinkable flask, Ka as something you
spend, the two endings in which you refuse to be weighed or take an oar. The mix of the Amduat, the Book of Gates and
the Book of the Dead in one night is a liberty too: they are separate works.

**Hieroglyphs:** short, common words set with a standard font, repeated as decoration on walls; they are not running texts.
Marks on painted friezes and small props are ornament only.

Sources read: [Amduat](https://en.wikipedia.org/wiki/Amduat),
[Book of Gates](https://en.wikipedia.org/wiki/Book_of_Gates),
[Gate deities](https://en.wikipedia.org/wiki/Gate_deities_of_the_underworld),
[the Book of Gates hour by hour](https://ancientegyptonline.co.uk/bookgates4/),
[the Amduat hour by hour](https://maat.sofiatopia.org/hidden_chamber03.htm).
Several souls echo Dante's (Charon, Minos, Francesca, Farinata, Ulysses, Ugolino) and the cat nods to Bulgakov's. All writing, models and music
are original; three.js and its license are in `vendor/`.

## Structure

- `content/`: every word in Italian and English, enemies, items; built into `data/` by `scripts/build-data.mjs`.
- `src/world/`: the twelve hours as plain data. `src/sim/`: the whole game without a screen, tested in Node.
- `src/gfx/`, `src/engine/`: rendering. `src/game/`, `src/ui/`, `src/audio/`: loop, controls, panels, sound.
- `blender/`: headless scripts for every model and animation. `docs/`: design and progress notes.

## Development

```bash
node --test games/duat/test/*.test.mjs
```

```bash
node games/duat/test/browser/phone.mjs webkit
```

```bash
node games/duat/test/browser/night.mjs webkit all enter
```

After editing `content/`, and after adding any file:

```bash
node games/duat/scripts/build-data.mjs
```

```bash
node games/duat/scripts/update-sw.mjs
```

Models need Blender 5 and [gltfpack](https://github.com/zeux/meshoptimizer); surfaces need the Noto Sans Egyptian Hieroglyphs font
(both only to rebuild, never to play):

```bash
node games/duat/scripts/build-models.mjs
```

```bash
node games/duat/scripts/make-textures.mjs
```

`?dev` in the address exposes the running game as `window.duat`; `?nosw` skips the offline worker.
