# Progress note (for whoever resumes)
Version 0.3.1 is on main and online; 0.4.0 (twelve peoples) and 0.5.0 (twenty peoples, The Lost Recipe, almanac) and 0.6.0 (powers, places, weather) are online too; 0.7.0 (four sides, large lands, defensive rivals, gentler levels) is on branch `claude/crown-and-keep-complete`.

- Sources, models and `site/` match. Rebuild with `npm run build` after any change in `src/` or `public/`.
- A people is one entry in `src/core/civs.ts` (rules, looks, monument), two in `src/core/civText.ts` (words, historical note), one kit in `blender/ck/folk*.py`, one monument in `blender/ck/wonders*.py` and one face in `public/icons/peoples.jpg` (same order as `CIV_IDS`).
- The packs of the peoples are not precached: `src/render/gl/folkStore.ts` fetches them on demand and keeps them in a cache of its own.
- Missions: `src/campaign/scenarios.ts` (Forty Bells), `recipe.ts` (The Lost Recipe), words of the latter in `src/core/recipeText.ts`.
- Scripts play every people against the Azure Crown with `MATCHES=peoples`; with `MATCHES=campaign` all sixteen missions are won when played and lost when ignored.
- Powers and places are options of `World` (`powers`, `sites`): off, matches are identical to 0.5. Weather is only drawn (`src/render/gl/Sky.ts`), chosen in `src/core/weather.ts`.
- Measured in December 2026 by scripts: nearly every skirmish now ends by holding the places, when the loser has a median of a seventh of the winner's people (over half in 14 of 176). Against the Crown peoples win between 2 and 6 of 6; Fidenza 9 of 12 is the strongest measured on 12.
- Sides are `Owner` 0 to 3 (0 is the player); `World.sides`, `standing` and `fallen` say who plays, who is left and who is out. The smallest land, 64 tiles, is generated exactly as before 0.7 because old saves and missions are rebuilt from their seed; larger ones come from `wideMap` and repeat a quarter turn at a time.
- Measured for 0.7 with a deliberately slow scripted player (`BOT=casual`, a guess at a person on a phone), wins on Calm, Fair and Fierce: two sides on the small land 12, 7 and 2 of 12; three sides 12, 8 and 2 of 12; four sides 11, 5 and 2 of 12. With the levels of 0.6 the same player won 7 of 12 on Calm and 1 of 12 on Fair.
- Defensive rivals never beat the slow player, but sieges are long: against one, 12 of 12 won on Calm (measured with slightly larger garrisons) and 6 of 12 within 45 minutes on Fair; three together on Fair were never all beaten in that time.
- With three sides the player never starts between the two rivals: scripts lost every match from there.
- Never tried: a real iPhone, a person listening to the sound, people playing for balance.

## Sources of the historical notes
Checked in December 2026. `told` marks what historians doubt or cannot check, `myth` what is wrong.

- Azure Crown: en.wikipedia.org/wiki/Iron_Crown
- Elves: en.wikipedia.org/wiki/Wi%C3%B0_f%C3%A6rstice
- Dwarves, Orcs: en.wikipedia.org/wiki/Orc, en.wikipedia.org/wiki/Dwarves_in_Middle-earth
- Mushroom Folk: guinnessworldrecords.com/world-records/66481-largest-fungi, oregonencyclopedia.org
- Salsomaggiore: cultura.gov.it/luogo/terme-berzieri, visitsalsomaggiore.it; Galileo Chini and 1923: en.wikipedia.org/wiki/Galileo_Chini, museidigenova.it/en/node/12930
- Fidenza and Sigeric: en.wikipedia.org/wiki/Via_Francigena, peterrobins.co.uk/itineraries/sigeric.html
- Cats: thijsporck.com/2016/08/08/paws-pee-and-pests/
- Geese: Livy; en.wikipedia.org/wiki/Marcus_Manlius_Capitolinus
- Grannies (Caterina Sforza): en.wikipedia.org/wiki/Giovanni_delle_Bande_Nere
- Anolini: Salimbene only through secondary sources; he does not name anolini
- Ministry: wordhistories.net/2018/01/11/red-tape-origin/, wordorigins.org
- Lost Legion: wordorigins.org/big-list-entries/salary
- Vikings: history.com, en.wikipedia.org/wiki/Carl_Emil_Doepler (also Gjermundbu)
- Danse Macabre: en.wikipedia.org/wiki/Danse_Macabre, publicdomainreview.org
- Clockwork Court: nationalgeographic.com, publicdomainreview.org (al-Jazari)
- Parma: gohistoric.com, piazzaduomoparma.com; siege of 1247-48: en.wikipedia.org/wiki/Battle_of_Parma
- Umarells: en.wikipedia.org/wiki/Umarell
- Snails: bl.uk/stories/blogs/posts/knight-v-snail, bangor.ac.uk
- Emus: en.wikipedia.org/wiki/Emu_War
