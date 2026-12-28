# Site Architecture and Link Map

> Generated from the repository with `python3 tools/seo/generate_site_link_map.py`.
> HTML links are checked against the filesystem. External URLs and browser-special schemes are documented as exceptions.

## Summary

- HTML files scanned: 525
- HTML-to-HTML edges: 336
- JavaScript-generated catalog routes: 305
- Orphan candidates: 360
- Broken or inconsistent references: 22

## Architecture

```text
portfolio/
├── index.html                         Main portfolio shell and curated home
├── pages/main/projects.html            Searchable project archive
├── games/index.html                    Searchable game archive
├── lab/index.html                      Browser Lab hub
├── games/arcade-lab/index.html         Arcade Lab hub
├── games/quotesmith/                   Offline quote quiz PWA
├── projects/                           Standalone tools and experiments
├── games/                              Standalone games and game collections
├── pages/content/                      Books, movies, music, poems, media
├── pages/experiments/                  Easter eggs and hidden experiments
├── assets/js/catalog-data.js            Shared project/game catalog data
├── assets/js/catalog-home.js            Curated homepage renderer
├── assets/js/catalog.js                 Archive filters and favorites
├── assets/js/projects-data.js           Project catalog source data
├── manifest.json / sw.js                Portfolio PWA shell
├── sitemap.xml / robots.txt             Crawl configuration
└── tools/seo/                           Audit and report generators
```

## Main Entry Points

| Entry point | Role | Links to |
|---|---|---|
| `index.html` | Main portfolio | Projects archive, games archive, Lab, interests, content pages |
| `pages/main/projects.html` | Full project archive | Catalog targets generated from `projects-data.js` |
| `games/index.html` | Full game archive | Catalog targets generated from `catalog-data.js` |
| `lab/index.html` | Browser experiments | Self-contained tools |
| `games/arcade-lab/index.html` | Mini-game collection | Self-contained games |
| `games/quotesmith/index.html` | Quote quiz PWA | `data.js`, `engine.js`, `script.js`, service worker |
## HTML to HTML Map

### `games.html`
- `games/arcade-lab/index.html`
- `games/quotesmith/index.html`
- `index.html`
- `projects.html`

### `games/3dgame/legacy-3dgame.html`
- `games/3dgame/index.html`

### `games/aetherstorm-dominion/site/index.html`
- `games/aetherstorm-dominion/index.html`

### `games/airhockey/legacy-airhockey.html`
- `games/airhockey/index.html`

### `games/animal-crossing/index.html`
- `games/laguna/index.html`

### `games/animal-crossing/legacy-animal_crossing.html`
- `games/animal-crossing/index.html`

### `games/arcade-lab/index.html`
- `games/index.html`
- `index.html`

### `games/arcade-lab/offline.html`
- `games/arcade-lab/index.html`

### `games/arena-royale-2/index.html`
- `index.html`

### `games/aviator/legacy-aviator.html`
- `games/aviator/index.html`

### `games/backgammon/legacy-backgammon.html`
- `games/backgammon/index.html`

### `games/bar-blu/index.html`
- `games.html`

### `games/baseball-pwa/index.html`
- `games.html`

### `games/battlelands-royale/legacy-battlelands_royale.html`
- `games/battlelands-royale/index.html`

### `games/battleship/legacy-battleship.html`
- `games/battleship/index.html`

### `games/blackjack/index.html`
- `games/index.html`

### `games/blackjack/legacy-blackjack.html`
- `games/blackjack/index.html`

### `games/brawl-stars/legacy-brawl_stars.html`
- `games/brawl-stars/index.html`

### `games/briscola/index.html`
- `games/index.html`

### `games/briscola/legacy-briscola.html`
- `games/briscola/index.html`

### `games/cards/index.html`
- `games/index.html`

### `games/cards/legacy-cards.html`
- `games/cards/index.html`

### `games/cdd.html`
- `games/cdd/index.html`

### `games/cdd/index.html`
- `games/index.html`

### `games/cdd/legacy-cdd.html`
- `games/cdd/index.html`

### `games/chess/index.html`
- `games/index.html`

### `games/chess/legacy-chess.html`
- `games/chess/index.html`

### `games/chronodrone/index.html`
- `index.html`

### `games/city-sim/legacy-city_sim.html`
- `games/city-sim/index.html`

### `games/clash-royale/legacy-clash_royale.html`
- `games/clash-royale/index.html`

### `games/coloring_book/index.html`
- `games/index.html`

### `games/coloring_book/legacy-coloring_book.html`
- `games/coloring_book/index.html`

### `games/coop-game/legacy-coop-game.html`
- `games/coop-game/index.html`

### `games/court-clash/index.html`
- `games.html`

### `games/court-clash/offline.html`
- `games/court-clash/index.html`

### `games/dama/index.html`
- `games/index.html`

### `games/dama/legacy-dama.html`
- `games/dama/index.html`

### `games/darkorbit-reborn/index.html`
- `games/ember-meridian/index.html`

### `games/drinking-game/legacy-drinking_game.html`
- `games/drinking-game/index.html`

### `games/duat/index.html`
- `index.html`

### `games/echoes-of-the-last-dawn/legacy-echoes-of-the-last-dawn.html`
- `games/echoes-of-the-last-dawn/index.html`

### `games/emiciclo/index.html`
- `games.html`

### `games/esposta/android/app/src/main/assets/public/offline.html`
- `games/esposta/android/app/src/main/assets/public/index.html`

### `games/esposta/ios/App/App/public/offline.html`
- `games/esposta/ios/App/App/public/index.html`

### `games/esposta/offline.html`
- `games/esposta/index.html`

### `games/esposta/www/offline.html`
- `games/esposta/www/index.html`

### `games/farkle/legacy-farkle.html`
- `games/farkle/index.html`

### `games/fidenza-aperta/index.html`
- `index.html`

### `games/flappy-bird/index.html`
- `games/index.html`

### `games/flappy-bird/legacy-flappy_bird.html`
- `games/flappy-bird/index.html`

### `games/forza4/index.html`
- `index.html`

### `games/forza4/legacy-forza4.html`
- `games/forza4/index.html`

### `games/friends-tycoon/legacy-friends-tycoon.html`
- `games/friends-tycoon/index.html`

### `games/geom_dash/index.html`
- `games/index.html`

### `games/geom_dash/legacy-geom_dash.html`
- `games/geom_dash/index.html`

### `games/goose/index.html`
- `games/index.html`

### `games/goose/legacy-goose.html`
- `games/goose/index.html`

### `games/guess-who/index.html`
- `games/index.html`

### `games/guess-who/legacy-guess_who.html`
- `games/guess-who/index.html`

### `games/index.html`
- `games/arcade-lab/index.html`
- `games/quotesmith/index.html`
- `index.html`
- `projects.html`

### `games/kart/legacy-kart.html`
- `games/kart/index.html`

### `games/laguna/index.html`
- `index.html`

### `games/marea-viva/index.html`
- `games/index.html`
- `games/marea-viva/marea.html`

### `games/marea-viva/marea.html`
- `games/marea-viva/index.html`

### `games/marea-viva/slot.html`
- `games/marea-viva/index.html`

### `games/math-duel/legacy-math_duel.html`
- `games/math-duel/index.html`

### `games/memory/index.html`
- `index.html`

### `games/memory/legacy-memory.html`
- `games/memory/index.html`

### `games/mobile-air-hockey/index.html`
- `games/index.html`

### `games/mobile-air-hockey/legacy-mobile_air_hockey.html`
- `games/mobile-air-hockey/index.html`

### `games/morfalia/index.html`
- `games.html`

### `games/mystic-quest/legacy-mystic-quest.html`
- `games/mystic-quest/index.html`

### `games/orlog/legacy-orlog.html`
- `games/orlog/index.html`

### `games/orto-magico/index.html`
- `index.html`

### `games/orto-magico/legacy-orto-magico.html`
- `games/orto-magico/index.html`

### `games/petali-parametri/index.html`
- `games.html`

### `games/piano-fall/index.html`
- `games.html`

### `games/pinball-classic/index.html`
- `index.html`

### `games/pinball/legacy-pinball.html`
- `games/pinball/index.html`

### `games/pixel-runner/legacy-pixel_runner.html`
- `games/pixel-runner/index.html`

### `games/plane/legacy-plane.html`
- `games/plane/index.html`

### `games/pokedex-classic/index.html`
- `index.html`

### `games/pokedex/index.html`
- `index.html`

### `games/pokedex/legacy-pokedex.html`
- `games/pokedex/index.html`

### `games/pokemon-classic/index.html`
- `index.html`

### `games/pokemon/index.html`
- `index.html`

### `games/pokemon/legacy-pokemon.html`
- `games/pokemon/index.html`

### `games/poker/index.html`
- `games/index.html`

### `games/poker/legacy-poker.html`
- `games/poker/index.html`

### `games/pokopia-clone/legacy-pokopia-clone.html`
- `games/pokopia-clone/index.html`

### `games/quantum-forge/legacy-quantum-forge.html`
- `games/quantum-forge/index.html`

### `games/quantum-tictactoe/index.html`
- `games/index.html`

### `games/quantum-tictactoe/legacy-quantum_tictactoe.html`
- `games/quantum-tictactoe/index.html`

### `games/quotesmith/index.html`
- `games/index.html`
- `index.html`

### `games/quotesmith/www/index.html`
- `games/index.html`
- `games/quotesmith/index.html`

### `games/rasputin/index.html`
- `index.html`

### `games/regno-di-moneta/privacy.html`
- `games/regno-di-moneta/index.html`

### `games/ripple-cove-pwa/index.html`
- `games.html`

### `games/rpg/legacy-rpg.html`
- `games/rpg/index.html`

### `games/scia-di-fuoco/index.html`
- `games/scia-di-fuoco/site/index.html`

### `games/scopa/index.html`
- `games/index.html`

### `games/scopa/legacy-scopa.html`
- `games/scopa/index.html`

### `games/shogi/index.html`
- `games.html`

### `games/shogi/legacy-shogi.html`
- `games/shogi/index.html`

### `games/slot-collect/legacy-slot_collect.html`
- `games/slot-collect/index.html`

### `games/slot/index.html`
- `index.html`

### `games/slot/legacy-slot.html`
- `games/slot/index.html`

### `games/snake/index.html`
- `index.html`

### `games/snake/legacy-snake.html`
- `games/snake/index.html`

### `games/space-invaders/legacy-space_invaders.html`
- `games/space-invaders/index.html`

### `games/split-the-g/index.html`
- `games.html`

### `games/spoon-river/index.html`
- `games.html`

### `games/steel-waves/index.html`
- `games/index.html`

### `games/steel-waves/legacy-steel_waves.html`
- `games/steel-waves/index.html`

### `games/stormtide/index.html`
- `index.html`

### `games/taboo/legacy-taboo.html`
- `games/taboo/index.html`

### `games/tamagotchi/index.html`
- `games/index.html`
- `games/webgl-diagnostics/index.html`

### `games/tamagotchi/legacy-tamagotchi.html`
- `games/tamagotchi/index.html`

### `games/tetris/index.html`
- `index.html`

### `games/tetris/legacy-tetris.html`
- `games/tetris/index.html`

### `games/tokyo/legacy-tokyo.html`
- `games/tokyo/index.html`

### `games/tower-defense/index.html`
- `games.html`
- `games/index.html`

### `games/tower-defense/legacy-tower_defense.html`
- `games/tower-defense/index.html`

### `games/uno/legacy-UNO.html`
- `games/uno/index.html`

### `games/vetralia/index.html`
- `games.html`

### `games/visual-novels/index.html`
- `index.html`
- `pages/content/karamazov.html`
- `pages/content/luca_life.html`
- `pages/content/proust.html`
- `pages/main/ai_tale.html`
- `pages/main/fidenzaroundabout.html`

### `games/votopoli/privacy.html`
- `games/votopoli/index.html`

### `games/warship/index.html`
- `games.html`

### `games/warship/legacy-warship.html`
- `games/warship/index.html`

### `games/watermelon-classic/index.html`
- `index.html`

### `games/watermelon-fall.html`
- `games/watermelon-fall/index.html`

### `games/watermelon-fall/index.html`
- `games.html`

### `games/watermelon.html`
- `games/watermelon-classic/index.html`

### `games/watermelon/index.html`
- `games.html`

### `games/watermelon/legacy-watermelon-fall.html`
- `games/watermelon/index.html`

### `games/watermelon/legacy-watermelon.html`
- `games/watermelon/index.html`

### `games/webgl-diagnostics/index.html`
- `games/tamagotchi/index.html`

### `games/webgl-diagnostics/legacy-webgl_diagnostics.html`
- `games/webgl-diagnostics/index.html`

### `games/weight-guesser/offline.html`
- `games/weight-guesser/index.html`

### `games/wikipedia/legacy-wikipedia_game.html`
- `games/wikipedia/index.html`

### `games/wikithriving/site/privacy.html`
- `games/wikithriving/site/index.html`

### `games/yatzee-solo/index.html`
- `index.html`

### `games/yatzee-solo/legacy-yatzee_solo.html`
- `games/yatzee-solo/index.html`

### `games/yatzee/index.html`
- `index.html`

### `games/yatzee/legacy-yatzee.html`
- `games/yatzee/index.html`

### `index.html`
- `games.html`
- `pages/content/movies.html`
- `pages/content/music.html`
- `pages/content/photobook.html`
- `pages/content/poem.html`
- `pages/content/tvshows.html`
- `pages/main/archive.html`
- `pages/main/blog.html`
- `pages/main/books.html`
- `pages/main/cookie-policy.html`
- `pages/main/life_comic.html`
- `pages/main/piano.html`
- `pages/main/privacy-policy.html`
- `pages/main/quantum_lab.html`
- `pages/main/quotes.html`
- `pages/main/recipe.html`
- `pages/main/technology.html`
- `pages/main/the.html`
- `projects.html`
- `projects/air-canvas/index.html`
- `projects/atlas/index.html`
- `projects/audio-transcriber/index.html`
- `projects/payamazadi/index.html`
- `projects/rsa/index.html`
- `projects/tiny-ai/index.html`
- `projects/vision-lab/index.html`
- `projects/vola-pwa/index.html`

### `pages/content/poem.html`
- `index.html`

### `pages/experiments/aviator_viper.html`
- `index.html`

### `pages/experiments/easter_egg.html`
- `index.html`

### `pages/main/archive.html`
- `games/3dgame/index.html`
- `games/city-sim/index.html`
- `games/pinball-classic/index.html`
- `games/pokedex-classic/index.html`
- `games/pokemon-classic/index.html`
- `games/referendum-game/index.html`
- `index.html`
- `pages/experiments/8.html`
- `pages/experiments/aviator_viper.html`
- `pages/experiments/easter_egg.html`
- `pages/main/luca_quiz.html`
- `pages/main/places.html`
- `pages/main/quantum_lab.html`
- `projects/beer/index.html`
- `projects/quizzes/engineer_quiz.html`
- `projects/quizzes/quiz01.html`
- `projects/quizzes/quiz02.html`
- `projects/quizzes/quiz_fastfood.html`
- `projects/quizzes/taylor_swift_quiz.html`
- `projects/text-image-researcher/index.html`

### `pages/main/blog.html`
- `index.html`

### `pages/main/cookie-policy.html`
- `index.html`

### `pages/main/fidenzaroundabout.html`
- `pages/main/visualnovels.html`

### `pages/main/life_comic.html`
- `index.html`

### `pages/main/offline.html`
- `index.html`

### `pages/main/pinball.html`
- `games/pinball-classic/index.html`

### `pages/main/places.html`
- `index.html`

### `pages/main/pokedex.html`
- `games/pokedex-classic/index.html`

### `pages/main/pokemon.html`
- `games/pokemon-classic/index.html`

### `pages/main/privacy-policy.html`
- `index.html`

### `pages/main/python.html`
- `index.html`

### `pages/main/quantum_lab.html`
- `index.html`

### `pages/main/technology.html`
- `index.html`
- `projects/air-canvas/index.html`
- `projects/gba-emulator/index.html`
- `projects/kinect/index.html`
- `projects/morse/index.html`
- `projects/sierpinski/index.html`
- `projects/walkietalkie/index.html`

### `pages/main/timeline.html`
- `index.html`

### `pages/main/visualnovels.html`
- `games/visual-novels/index.html`

### `projects.html`
- `games.html`
- `index.html`

### `projects/ai-colorizer/index.html`
- `index.html`

### `projects/alcohol-tracker/index.html`
- `index.html`

### `projects/apollo-11/index.html`
- `projects.html`

### `projects/armochromy/index.html`
- `index.html`

### `projects/atlas/index.html`
- `projects.html`

### `projects/atlas/legacy-gps.html`
- `projects/atlas/index.html`

### `projects/atlas/legacy-world_weather.html`
- `projects/atlas/index.html`

### `projects/dumb-phone/index.html`
- `projects.html`

### `projects/face-compare/index.html`
- `index.html`

### `projects/fidenza-3d/index.html`
- `projects.html`

### `projects/gba-emulator/index.html`
- `index.html`

### `projects/kinect/index.html`
- `index.html`

### `projects/kinect/offline.html`
- `projects/kinect/index.html`

### `projects/l-inventario-della-luna/index.html`
- `projects/anna-karenina-film/index.html`
- `projects/la-corona-e-la-testa-v2/index.html`
- `projects/les-miserables-film/index.html`

### `projects/mesh-camera2/index.html`
- `projects/fruit-eater/index.html`

### `projects/mira/index.html`
- `projects.html`
- `projects/air-canvas/index.html`
- `projects/armochromy/index.html`
- `projects/aura-camera/index.html`
- `projects/camera-compression/index.html`
- `projects/face-lab/index.html`
- `projects/kinect-2/index.html`
- `projects/mesh-camera2/index.html`
- `projects/nails/index.html`
- `projects/neural-style-transfer/index.html`
- `projects/rave/index.html`
- `projects/smile_detection/index.html`
- `projects/tracker/index.html`
- `projects/virtual-puppeteer/index.html`
- `projects/vision-lab/index.html`

### `projects/nails/index.html`
- `index.html`

### `projects/nba_simulator/legacy-nba_simulator.html`
- `projects/nba_simulator/index.html`

### `projects/nba_simulator/offline.html`
- `projects/nba_simulator/index.html`

### `projects/neural-style-transfer/offline.html`
- `projects/neural-style-transfer/index.html`

### `projects/offline-editor-studio/index.html`
- `index.html`

### `projects/offline-library/index.html`
- `index.html`

### `projects/ombra-fidenza/index.html`
- `projects/fidenza-3d/index.html`

### `projects/opis-film/index.html`
- `projects.html`

### `projects/pocket-wild/legacy-pocket-wild.html`
- `projects/pocket-wild/index.html`

### `projects/privacy-audit/index.html`
- `index.html`

### `projects/qr-studio/index.html`
- `projects.html`

### `projects/qr-studio/legacy-create_qrcode.html`
- `projects/qr-studio/index.html`

### `projects/qr-studio/legacy-qrcode.html`
- `projects/qr-studio/index.html`

### `projects/quiz-lab/index.html`
- `projects.html`

### `projects/quizzes/cinghiale_quiz.html`
- `projects.html`

### `projects/quizzes/collega_quiz.html`
- `projects.html`

### `projects/quizzes/gabbiano_quiz.html`
- `projects.html`

### `projects/quizzes/gelato_quiz.html`
- `projects.html`

### `projects/quizzes/ikea_quiz.html`
- `projects.html`

### `projects/quizzes/iq_quiz.html`
- `projects.html`

### `projects/quizzes/luca_quiz.html`
- `projects.html`

### `projects/quizzes/milanese_quiz.html`
- `projects.html`

### `projects/quizzes/notifica_quiz.html`
- `projects.html`

### `projects/quizzes/panettone_quiz.html`
- `projects.html`

### `projects/quizzes/pasta_quiz.html`
- `projects.html`

### `projects/quizzes/quiz01.html`
- `projects.html`

### `projects/quizzes/quiz02.html`
- `projects.html`

### `projects/quizzes/quiz_fastfood.html`
- `projects.html`

### `projects/quizzes/scusa_quiz.html`
- `projects.html`

### `projects/quizzes/stem-ai.html`
- `projects.html`

### `projects/quizzes/stem-biology.html`
- `projects.html`

### `projects/quizzes/stem-climate.html`
- `projects.html`

### `projects/quizzes/stem-food.html`
- `projects.html`

### `projects/quizzes/stem-logic.html`
- `projects.html`

### `projects/quizzes/stem-math.html`
- `projects.html`

### `projects/quizzes/stem-physics.html`
- `projects.html`

### `projects/quizzes/stem-space.html`
- `projects.html`

### `projects/quizzes/toothpaste_quiz.html`
- `projects.html`

### `projects/quizzes/treno_quiz.html`
- `projects.html`

### `projects/radio/index.html`
- `index.html`

### `projects/radio/legacy-radio.html`
- `projects/radio/index.html`

### `projects/raven-iq/index.html`
- `projects.html`

### `projects/rock-paper-scissors/index.html`
- `pages/main/technology.html`

### `projects/seriea-simulator/index.html`
- `index.html`

### `projects/slot-machine/index.html`
- `projects.html`

### `projects/swatch-beat-aluminium/index.html`
- `projects.html`

### `projects/text-lab/index.html`
- `projects.html`

### `projects/text-lab/legacy-text_recognition.html`
- `projects/text-lab/index.html`

### `projects/tracker/index.html`
- `index.html`

### `projects/tracker/legacy-tracker.html`
- `projects/tracker/index.html`

### `projects/tsne-3d/legacy-tsne-3d.html`
- `projects/tsne-3d/index.html`

### `projects/virtual-drums/index.html`
- `pages/main/technology.html`

### `projects/virtual-puppeteer/index.html`
- `index.html`

### `projects/vision-lab/index.html`
- `projects.html`

### `projects/vision-lab/legacy-facemesh_camera.html`
- `projects/vision-lab/index.html`

### `projects/vision-lab/legacy-smile_detection.html`
- `projects/vision-lab/index.html`

### `projects/vite-carrere/privacy.html`
- `projects/vite-carrere/index.html`

## JavaScript-Generated Routes

| Source | Line | Raw target | Resolved target | Status |
|---|---:|---|---|---|
| `assets/js/catalog-data.js` | 24 | `projects/sfera-di-neve/index.html` | `projects/sfera-di-neve/index.html` | valid |
| `assets/js/catalog-data.js` | 25 | `projects/domus-studio/index.html` | `projects/domus-studio/index.html` | valid |
| `assets/js/catalog-data.js` | 26 | `projects/l-inventario-della-luna/` | `projects/l-inventario-della-luna/index.html` | valid |
| `assets/js/catalog-data.js` | 27 | `projects/raven-iq/index.html` | `projects/raven-iq/index.html` | valid |
| `assets/js/catalog-data.js` | 28 | `projects/solaris-9/site/index.html` | `projects/solaris-9/site/index.html` | valid |
| `assets/js/catalog-data.js` | 29 | `projects/tarot-sanctuary/site/index.html` | `projects/tarot-sanctuary/site/index.html` | valid |
| `assets/js/catalog-data.js` | 30 | `projects/voxforge-studio/site/index.html` | `projects/voxforge-studio/site/index.html` | valid |
| `assets/js/catalog-data.js` | 31 | `projects/peel/index.html` | `projects/peel/index.html` | valid |
| `assets/js/catalog-data.js` | 32 | `projects/beer/index.html` | `projects/beer/index.html` | valid |
| `assets/js/catalog-data.js` | 33 | `projects/due-lumi/index.html` | `projects/due-lumi/index.html` | valid |
| `assets/js/catalog-data.js` | 34 | `projects/quizzes/engineer_quiz.html` | `projects/quizzes/engineer_quiz.html` | valid |
| `assets/js/catalog-data.js` | 35 | `projects/quizzes/luca_quiz.html` | `projects/quizzes/luca_quiz.html` | valid |
| `assets/js/catalog-data.js` | 36 | `projects/quizzes/quiz01.html` | `projects/quizzes/quiz01.html` | valid |
| `assets/js/catalog-data.js` | 37 | `projects/quizzes/quiz02.html` | `projects/quizzes/quiz02.html` | valid |
| `assets/js/catalog-data.js` | 38 | `projects/quizzes/quiz_fastfood.html` | `projects/quizzes/quiz_fastfood.html` | valid |
| `assets/js/catalog-data.js` | 39 | `projects/quizzes/taylor_swift_quiz.html` | `projects/quizzes/taylor_swift_quiz.html` | valid |
| `assets/js/catalog-data.js` | 40 | `projects/quizzes/milanese_quiz.html` | `projects/quizzes/milanese_quiz.html` | valid |
| `assets/js/catalog-data.js` | 41 | `projects/quizzes/toothpaste_quiz.html` | `projects/quizzes/toothpaste_quiz.html` | valid |
| `assets/js/catalog-data.js` | 42 | `projects/quiz-lab/index.html` | `projects/quiz-lab/index.html` | valid |
| `assets/js/catalog-data.js` | 43 | `projects/quizzes/pasta_quiz.html` | `projects/quizzes/pasta_quiz.html` | valid |
| `assets/js/catalog-data.js` | 44 | `projects/quizzes/gabbiano_quiz.html` | `projects/quizzes/gabbiano_quiz.html` | valid |
| `assets/js/catalog-data.js` | 45 | `projects/quizzes/cinghiale_quiz.html` | `projects/quizzes/cinghiale_quiz.html` | valid |
| `assets/js/catalog-data.js` | 46 | `projects/quizzes/notifica_quiz.html` | `projects/quizzes/notifica_quiz.html` | valid |
| `assets/js/catalog-data.js` | 47 | `projects/phonetic-transcriber/index.html` | `projects/phonetic-transcriber/index.html` | valid |
| `assets/js/catalog-data.js` | 48 | `projects/neural-vision/index.html` | `projects/neural-vision/index.html` | valid |
| `assets/js/catalog-data.js` | 49 | `projects/neural-style-transfer/index.html` | `projects/neural-style-transfer/index.html` | valid |
| `assets/js/catalog-data.js` | 50 | `projects/audio-neural-analysis/index.html` | `projects/audio-neural-analysis/index.html` | valid |
| `assets/js/catalog-data.js` | 51 | `projects/quizzes/ikea_quiz.html` | `projects/quizzes/ikea_quiz.html` | valid |
| `assets/js/catalog-data.js` | 52 | `projects/quizzes/collega_quiz.html` | `projects/quizzes/collega_quiz.html` | valid |
| `assets/js/catalog-data.js` | 53 | `projects/quizzes/treno_quiz.html` | `projects/quizzes/treno_quiz.html` | valid |
| `assets/js/catalog-data.js` | 54 | `projects/quizzes/scusa_quiz.html` | `projects/quizzes/scusa_quiz.html` | valid |
| `assets/js/catalog-data.js` | 55 | `projects/quizzes/gelato_quiz.html` | `projects/quizzes/gelato_quiz.html` | valid |
| `assets/js/catalog-data.js` | 56 | `projects/quizzes/iq_quiz.html` | `projects/quizzes/iq_quiz.html` | valid |
| `assets/js/catalog-data.js` | 57 | `projects/slot-machine/index.html` | `projects/slot-machine/index.html` | valid |
| `assets/js/catalog-data.js` | 58 | `projects/rave/index.html` | `projects/rave/index.html` | valid |
| `assets/js/catalog-data.js` | 59 | `projects/mira/index.html` | `projects/mira/index.html` | valid |
| `assets/js/catalog-data.js` | 60 | `projects/dumb-phone/index.html` | `projects/dumb-phone/index.html` | valid |
| `assets/js/catalog-data.js` | 61 | `projects/swatch-beat-aluminium/index.html` | `projects/swatch-beat-aluminium/index.html` | valid |
| `assets/js/catalog-data.js` | 63 | `projects/shhh-reader/index.html` | `projects/shhh-reader/index.html` | valid |
| `assets/js/catalog-data.js` | 64 | `projects/text-image-researcher/index.html` | `projects/text-image-researcher/index.html` | valid |
| `assets/js/catalog-data.js` | 65 | `projects/vola-pwa/index.html` | `projects/vola-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 66 | `projects/hourly-wellness-widget/index.html` | `projects/hourly-wellness-widget/index.html` | valid |
| `assets/js/catalog-data.js` | 67 | `projects/offline-editor-studio/index.html` | `projects/offline-editor-studio/index.html` | valid |
| `assets/js/catalog-data.js` | 68 | `projects/offline-library/index.html` | `projects/offline-library/index.html` | valid |
| `assets/js/catalog-data.js` | 69 | `projects/privacy-audit/index.html` | `projects/privacy-audit/index.html` | valid |
| `assets/js/catalog-data.js` | 70 | `projects/puzzle-scale/index.html` | `projects/puzzle-scale/index.html` | valid |
| `assets/js/catalog-data.js` | 71 | `projects/silent-journal/index.html` | `projects/silent-journal/index.html` | valid |
| `assets/js/catalog-data.js` | 72 | `projects/silent-voice-reader/index.html` | `projects/silent-voice-reader/index.html` | valid |
| `assets/js/catalog-data.js` | 73 | `projects/solar-system-tracker/index.html` | `projects/solar-system-tracker/index.html` | valid |
| `assets/js/catalog-data.js` | 74 | `projects/tramonto/index.html` | `projects/tramonto/index.html` | valid |
| `assets/js/catalog-data.js` | 75 | `projects/soundscape-studio/index.html` | `projects/soundscape-studio/index.html` | valid |
| `assets/js/catalog-data.js` | 76 | `verso-il-17/index.html` | `-` | broken |
| `assets/js/catalog-data.js` | 77 | `projects/seta-e-silicio/index.html` | `projects/seta-e-silicio/index.html` | valid |
| `assets/js/catalog-data.js` | 78 | `projects/aurora-ultima-pellicola/index.html` | `projects/aurora-ultima-pellicola/index.html` | valid |
| `assets/js/catalog-data.js` | 79 | `projects/carta-e-sale/index.html` | `projects/carta-e-sale/index.html` | valid |
| `assets/js/catalog-data.js` | 80 | `projects/giardino-ore-fredde/index.html` | `projects/giardino-ore-fredde/index.html` | valid |
| `assets/js/catalog-data.js` | 81 | `projects/countdown-to-san-dunen/index.html` | `projects/countdown-to-san-dunen/index.html` | valid |
| `assets/js/catalog-data.js` | 82 | `projects/web-linux/index.html` | `projects/web-linux/index.html` | valid |
| `assets/js/catalog-data.js` | 83 | `projects/quizzes/panettone_quiz.html` | `projects/quizzes/panettone_quiz.html` | valid |
| `assets/js/catalog-data.js` | 84 | `projects/audio-editor-pwa/index.html` | `projects/audio-editor-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 85 | `games/webgl-diagnostics/index.html` | `games/webgl-diagnostics/index.html` | valid |
| `assets/js/catalog-data.js` | 86 | `projects/fidenza-3d/index.html` | `projects/fidenza-3d/index.html` | valid |
| `assets/js/catalog-data.js` | 87 | `projects/sottovoce-fidenza/index.html` | `projects/sottovoce-fidenza/index.html` | valid |
| `assets/js/catalog-data.js` | 88 | `projects/aura-camera/index.html` | `projects/aura-camera/index.html` | valid |
| `assets/js/catalog-data.js` | 89 | `projects/smile_detection/index.html` | `projects/smile_detection/index.html` | valid |
| `assets/js/catalog-data.js` | 107 | `projects/mira/index.html` | `projects/mira/index.html` | valid |
| `assets/js/catalog-data.js` | 115 | `games/ago-e-fieno/` | `games/ago-e-fieno/index.html` | valid |
| `assets/js/catalog-data.js` | 116 | `games/anolini/` | `games/anolini/index.html` | valid |
| `assets/js/catalog-data.js` | 117 | `games/alpine-shred-pwa/index.html` | `games/alpine-shred-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 118 | `games/l-ultimo-bagno/` | `games/l-ultimo-bagno/index.html` | valid |
| `assets/js/catalog-data.js` | 119 | `games/weight-guesser/` | `games/weight-guesser/index.html` | valid |
| `assets/js/catalog-data.js` | 120 | `games/mythos-pocket/site/index.html` | `games/mythos-pocket/site/index.html` | valid |
| `assets/js/catalog-data.js` | 121 | `games/tripod-front-1899/site/index.html` | `games/tripod-front-1899/site/index.html` | valid |
| `assets/js/catalog-data.js` | 122 | `games/kharkovchanka/site/index.html` | `games/kharkovchanka/site/index.html` | valid |
| `assets/js/catalog-data.js` | 123 | `games/aetherstorm-dominion/index.html` | `games/aetherstorm-dominion/index.html` | valid |
| `assets/js/catalog-data.js` | 124 | `games/emiciclo/index.html` | `games/emiciclo/index.html` | valid |
| `assets/js/catalog-data.js` | 125 | `games/split-the-g/index.html` | `games/split-the-g/index.html` | valid |
| `assets/js/catalog-data.js` | 126 | `games/dietro-il-banco/` | `games/dietro-il-banco/index.html` | valid |
| `assets/js/catalog-data.js` | 127 | `games/mani-doliva/` | `games/mani-doliva/index.html` | valid |
| `assets/js/catalog-data.js` | 128 | `games/wait-for-rider/` | `games/wait-for-rider/index.html` | valid |
| `assets/js/catalog-data.js` | 129 | `games/spoon-river/` | `games/spoon-river/index.html` | valid |
| `assets/js/catalog-data.js` | 130 | `games/stormtide/` | `games/stormtide/index.html` | valid |
| `assets/js/catalog-data.js` | 131 | `games/chronodrone/` | `games/chronodrone/index.html` | valid |
| `assets/js/catalog-data.js` | 132 | `games/rally-beans/` | `games/rally-beans/index.html` | valid |
| `assets/js/catalog-data.js` | 133 | `games/spike-sands/` | `games/spike-sands/index.html` | valid |
| `assets/js/catalog-data.js` | 134 | `games/neon-paws/` | `games/neon-paws/index.html` | valid |
| `assets/js/catalog-data.js` | 135 | `games/pocket-tails/` | `games/pocket-tails/index.html` | valid |
| `assets/js/catalog-data.js` | 136 | `games/after-bell/` | `games/after-bell/index.html` | valid |
| `assets/js/catalog-data.js` | 137 | `games/bouncer-blitz/` | `games/bouncer-blitz/index.html` | valid |
| `assets/js/catalog-data.js` | 138 | `games/baseball-pwa/index.html` | `games/baseball-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 139 | `games/brick-wilds/site/index.html` | `games/brick-wilds/site/index.html` | valid |
| `assets/js/catalog-data.js` | 140 | `games/les-miserables-aube-des-ombres/index.html` | `games/les-miserables-aube-des-ombres/index.html` | valid |
| `assets/js/catalog-data.js` | 141 | `games/punto-linea/` | `games/punto-linea/index.html` | valid |
| `assets/js/catalog-data.js` | 142 | `games/after-dusk/` | `games/after-dusk/index.html` | valid |
| `assets/js/catalog-data.js` | 143 | `games/bucio/` | `games/bucio/index.html` | valid |
| `assets/js/catalog-data.js` | 144 | `games/piano-fall/` | `games/piano-fall/index.html` | valid |
| `assets/js/catalog-data.js` | 145 | `games/bar-blu/` | `games/bar-blu/index.html` | valid |
| `assets/js/catalog-data.js` | 146 | `games/ultimo-colore/` | `games/ultimo-colore/index.html` | valid |
| `assets/js/catalog-data.js` | 147 | `games/shake-me/` | `games/shake-me/index.html` | valid |
| `assets/js/catalog-data.js` | 148 | `games/agente-zero/` | `games/agente-zero/index.html` | valid |
| `assets/js/catalog-data.js` | 149 | `games/seba/` | `games/seba/index.html` | valid |
| `assets/js/catalog-data.js` | 150 | `games/esposta/index.html` | `games/esposta/index.html` | valid |
| `assets/js/catalog-data.js` | 151 | `games/de-rerum-gatta/index.html` | `games/de-rerum-gatta/index.html` | valid |
| `assets/js/catalog-data.js` | 152 | `games/zero-assoluto/index.html` | `games/zero-assoluto/index.html` | valid |
| `assets/js/catalog-data.js` | 153 | `games/coverage-galaxy/site/index.html` | `-` | broken |
| `assets/js/catalog-data.js` | 154 | `games/wikithriving/site/index.html` | `games/wikithriving/site/index.html` | valid |
| `assets/js/catalog-data.js` | 155 | `games/quotesmith/` | `games/quotesmith/index.html` | valid |
| `assets/js/catalog-data.js` | 156 | `games/arrowmatic/index.html` | `games/arrowmatic/index.html` | valid |
| `assets/js/catalog-data.js` | 157 | `games/csi-fidenza-christmas-dlc/index.html` | `games/csi-fidenza-christmas-dlc/index.html` | valid |
| `assets/js/catalog-data.js` | 158 | `games/csi-fidenza-christmas-dlc-02/index.html` | `games/csi-fidenza-christmas-dlc-02/index.html` | valid |
| `assets/js/catalog-data.js` | 159 | `games/csi-milano/` | `games/csi-milano/index.html` | valid |
| `assets/js/catalog-data.js` | 160 | `games/roma-forensics/` | `games/roma-forensics/index.html` | valid |
| `assets/js/catalog-data.js` | 161 | `games/csi-fidenza/` | `games/csi-fidenza/index.html` | valid |
| `assets/js/catalog-data.js` | 162 | `games/sinibbio/` | `games/sinibbio/index.html` | valid |
| `assets/js/catalog-data.js` | 163 | `games/math-duel/index.html` | `games/math-duel/index.html` | valid |
| `assets/js/catalog-data.js` | 164 | `games/watermelon-classic/index.html` | `games/watermelon-classic/index.html` | valid |
| `assets/js/catalog-data.js` | 165 | `games/watermelon-fall/index.html` | `games/watermelon-fall/index.html` | valid |
| `assets/js/catalog-data.js` | 166 | `games/cards/index.html` | `games/cards/index.html` | valid |
| `assets/js/catalog-data.js` | 167 | `games/uno/index.html` | `games/uno/index.html` | valid |
| `assets/js/catalog-data.js` | 168 | `games/drinking-game/index.html` | `games/drinking-game/index.html` | valid |
| `assets/js/catalog-data.js` | 169 | `games/briscola/index.html` | `games/briscola/index.html` | valid |
| `assets/js/catalog-data.js` | 170 | `games/scopa/index.html` | `games/scopa/index.html` | valid |
| `assets/js/catalog-data.js` | 171 | `games/guess-who/index.html` | `games/guess-who/index.html` | valid |
| `assets/js/catalog-data.js` | 172 | `games/shogi/index.html` | `games/shogi/index.html` | valid |
| `assets/js/catalog-data.js` | 173 | `games/italy-flight-sim/index.html` | `games/italy-flight-sim/index.html` | valid |
| `assets/js/catalog-data.js` | 174 | `games/italy-glight-sim/index.html` | `games/italy-glight-sim/index.html` | valid |
| `assets/js/catalog-data.js` | 175 | `games/italy-2d-flight-sim/index.html` | `games/italy-2d-flight-sim/index.html` | valid |
| `assets/js/catalog-data.js` | 176 | `games/italy-3d-flight-sim/index.html` | `games/italy-3d-flight-sim/index.html` | valid |
| `assets/js/catalog-data.js` | 177 | `games/plane/index.html` | `games/plane/index.html` | valid |
| `assets/js/catalog-data.js` | 178 | `games/aviator/index.html` | `games/aviator/index.html` | valid |
| `assets/js/catalog-data.js` | 179 | `games/mustang-pwa/` | `games/mustang-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 180 | `games/shotmind/index.html` | `games/shotmind/index.html` | valid |
| `assets/js/catalog-data.js` | 181 | `games/cdd/index.html` | `games/cdd/index.html` | valid |
| `assets/js/catalog-data.js` | 182 | `games/brawl-stars/index.html` | `games/brawl-stars/index.html` | valid |
| `assets/js/catalog-data.js` | 183 | `games/alien-invasion/index.html` | `games/alien-invasion/index.html` | valid |
| `assets/js/catalog-data.js` | 184 | `games/tower-defense/index.html` | `games/tower-defense/index.html` | valid |
| `assets/js/catalog-data.js` | 185 | `games/forza4/index.html` | `games/forza4/index.html` | valid |
| `assets/js/catalog-data.js` | 186 | `games/snake/index.html` | `games/snake/index.html` | valid |
| `assets/js/catalog-data.js` | 187 | `games/rpg/index.html` | `games/rpg/index.html` | valid |
| `assets/js/catalog-data.js` | 188 | `games/rpg-game/index.html` | `games/rpg-game/index.html` | valid |
| `assets/js/catalog-data.js` | 189 | `games/grimm-cenere-e-briciole/index.html` | `games/grimm-cenere-e-briciole/index.html` | valid |
| `assets/js/catalog-data.js` | 190 | `games/oak-and-iron/` | `games/oak-and-iron/index.html` | valid |
| `assets/js/catalog-data.js` | 191 | `games/duat/index.html` | `games/duat/index.html` | valid |
| `assets/js/catalog-data.js` | 192 | `games/crown-and-keep/site/index.html` | `games/crown-and-keep/site/index.html` | valid |
| `assets/js/catalog-data.js` | 193 | `games/medieval-skirmish/` | `games/medieval-skirmish/index.html` | valid |
| `assets/js/catalog-data.js` | 194 | `games/bros-saga-pwa/index.html` | `games/bros-saga-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 195 | `games/la-pittura-mai-finita/` | `games/la-pittura-mai-finita/index.html` | valid |
| `assets/js/catalog-data.js` | 196 | `games/umbra-sort-pwa/` | `games/umbra-sort-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 197 | `games/sand-loop-pwa/` | `games/sand-loop-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 198 | `games/ripple-cove-pwa/` | `games/ripple-cove-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 199 | `games/campo-fiorito/` | `games/campo-fiorito/index.html` | valid |
| `assets/js/catalog-data.js` | 200 | `games/purble-place/` | `games/purble-place/index.html` | valid |
| `assets/js/catalog-data.js` | 201 | `games/anime-fishing/` | `games/anime-fishing/index.html` | valid |
| `assets/js/catalog-data.js` | 202 | `games/king-shot-pwa/index.html` | `games/king-shot-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 203 | `games/nori-nook-pwa/` | `games/nori-nook-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 204 | `games/mobile-air-hockey/index.html` | `games/mobile-air-hockey/index.html` | valid |
| `assets/js/catalog-data.js` | 205 | `games/memory/index.html` | `games/memory/index.html` | valid |
| `assets/js/catalog-data.js` | 206 | `games/slot-collect/index.html` | `games/slot-collect/index.html` | valid |
| `assets/js/catalog-data.js` | 207 | `games/marea-viva/index.html` | `games/marea-viva/index.html` | valid |
| `assets/js/catalog-data.js` | 208 | `games/geom_dash/index.html` | `games/geom_dash/index.html` | valid |
| `assets/js/catalog-data.js` | 209 | `games/space-invaders/index.html` | `games/space-invaders/index.html` | valid |
| `assets/js/catalog-data.js` | 210 | `games/tetris/index.html` | `games/tetris/index.html` | valid |
| `assets/js/catalog-data.js` | 211 | `games/poker/index.html` | `games/poker/index.html` | valid |
| `assets/js/catalog-data.js` | 212 | `games/blackjack/index.html` | `games/blackjack/index.html` | valid |
| `assets/js/catalog-data.js` | 213 | `games/chess/index.html` | `games/chess/index.html` | valid |
| `assets/js/catalog-data.js` | 214 | `games/card-games/public/index.html` | `games/card-games/public/index.html` | valid |
| `assets/js/catalog-data.js` | 215 | `games/dama/index.html` | `games/dama/index.html` | valid |
| `assets/js/catalog-data.js` | 216 | `games/backgammon/index.html` | `games/backgammon/index.html` | valid |
| `assets/js/catalog-data.js` | 217 | `games/goose/index.html` | `games/goose/index.html` | valid |
| `assets/js/catalog-data.js` | 218 | `games/flappy-bird/index.html` | `games/flappy-bird/index.html` | valid |
| `assets/js/catalog-data.js` | 219 | `games/wikipedia/index.html` | `games/wikipedia/index.html` | valid |
| `assets/js/catalog-data.js` | 220 | `games/pixel-runner/index.html` | `games/pixel-runner/index.html` | valid |
| `assets/js/catalog-data.js` | 221 | `games/tamagotchi/index.html` | `games/tamagotchi/index.html` | valid |
| `assets/js/catalog-data.js` | 222 | `games/coloring_book/index.html` | `games/coloring_book/index.html` | valid |
| `assets/js/catalog-data.js` | 223 | `games/quantum-tictactoe/index.html` | `games/quantum-tictactoe/index.html` | valid |
| `assets/js/catalog-data.js` | 224 | `games/quantum-forge/index.html` | `games/quantum-forge/index.html` | valid |
| `assets/js/catalog-data.js` | 225 | `games/tokyo/index.html` | `games/tokyo/index.html` | valid |
| `assets/js/catalog-data.js` | 226 | `games/pinball-classic/index.html` | `games/pinball-classic/index.html` | valid |
| `assets/js/catalog-data.js` | 227 | `games/clash-royale/index.html` | `games/clash-royale/index.html` | valid |
| `assets/js/catalog-data.js` | 228 | `games/court-clash/index.html` | `games/court-clash/index.html` | valid |
| `assets/js/catalog-data.js` | 229 | `games/pokedex-classic/index.html` | `games/pokedex-classic/index.html` | valid |
| `assets/js/catalog-data.js` | 230 | `games/pokemon-classic/index.html` | `games/pokemon-classic/index.html` | valid |
| `assets/js/catalog-data.js` | 231 | `games/yatzee/index.html` | `games/yatzee/index.html` | valid |
| `assets/js/catalog-data.js` | 232 | `games/yatzee-solo/index.html` | `games/yatzee-solo/index.html` | valid |
| `assets/js/catalog-data.js` | 233 | `games/orlog/index.html` | `games/orlog/index.html` | valid |
| `assets/js/catalog-data.js` | 234 | `games/taboo/index.html` | `games/taboo/index.html` | valid |
| `assets/js/catalog-data.js` | 235 | `games/visual-novels/index.html` | `games/visual-novels/index.html` | valid |
| `assets/js/catalog-data.js` | 236 | `pages/content/karamazov.html` | `pages/content/karamazov.html` | valid |
| `assets/js/catalog-data.js` | 237 | `games/kart/index.html` | `games/kart/index.html` | valid |
| `assets/js/catalog-data.js` | 238 | `games/battleship/index.html` | `games/battleship/index.html` | valid |
| `assets/js/catalog-data.js` | 239 | `games/warship/index.html` | `games/warship/index.html` | valid |
| `assets/js/catalog-data.js` | 240 | `games/battlelands-royale/index.html` | `games/battlelands-royale/index.html` | valid |
| `assets/js/catalog-data.js` | 241 | `games/vetralia/index.html` | `games/vetralia/index.html` | valid |
| `assets/js/catalog-data.js` | 242 | `games/arena-royale-2/index.html` | `games/arena-royale-2/index.html` | valid |
| `assets/js/catalog-data.js` | 243 | `games/echoes-of-the-last-dawn/index.html` | `games/echoes-of-the-last-dawn/index.html` | valid |
| `assets/js/catalog-data.js` | 244 | `games/coop-game/index.html` | `games/coop-game/index.html` | valid |
| `assets/js/catalog-data.js` | 245 | `games/friends-tycoon/index.html` | `games/friends-tycoon/index.html` | valid |
| `assets/js/catalog-data.js` | 246 | `games/orto-magico/index.html` | `games/orto-magico/index.html` | valid |
| `assets/js/catalog-data.js` | 247 | `games/pokopia-clone/index.html` | `games/pokopia-clone/index.html` | valid |
| `assets/js/catalog-data.js` | 248 | `games/3dgame/index.html` | `games/3dgame/index.html` | valid |
| `assets/js/catalog-data.js` | 249 | `games/airhockey/index.html` | `games/airhockey/index.html` | valid |
| `assets/js/catalog-data.js` | 250 | `games/laguna/index.html` | `games/laguna/index.html` | valid |
| `assets/js/catalog-data.js` | 251 | `games/city-sim/index.html` | `games/city-sim/index.html` | valid |
| `assets/js/catalog-data.js` | 252 | `games/pinball/index.html` | `games/pinball/index.html` | valid |
| `assets/js/catalog-data.js` | 253 | `games/pokedex/index.html` | `games/pokedex/index.html` | valid |
| `assets/js/catalog-data.js` | 254 | `games/pokemon/index.html` | `games/pokemon/index.html` | valid |
| `assets/js/catalog-data.js` | 255 | `games/referendum-game/index.html` | `games/referendum-game/index.html` | valid |
| `assets/js/catalog-data.js` | 256 | `games/slot/index.html` | `games/slot/index.html` | valid |
| `assets/js/catalog-data.js` | 257 | `games/watermelon.html` | `games/watermelon.html` | valid |
| `assets/js/catalog-data.js` | 258 | `games/watermelon/index.html` | `games/watermelon/index.html` | valid |
| `assets/js/catalog-data.js` | 259 | `games/steel-waves/index.html` | `games/steel-waves/index.html` | valid |
| `assets/js/catalog-data.js` | 260 | `games/rivincita/index.html` | `games/rivincita/index.html` | valid |
| `assets/js/catalog-data.js` | 261 | `games/miraggio-hotel/index.html` | `games/miraggio-hotel/index.html` | valid |
| `assets/js/catalog-data.js` | 262 | `games/stanza9/index.html` | `games/stanza9/index.html` | valid |
| `assets/js/catalog-data.js` | 263 | `games/arcade-lab/index.html` | `games/arcade-lab/index.html` | valid |
| `assets/js/catalog-data.js` | 264 | `games/farkle/index.html` | `games/farkle/index.html` | valid |
| `assets/js/catalog-data.js` | 265 | `games/regno-di-moneta/index.html` | `games/regno-di-moneta/index.html` | valid |
| `assets/js/catalog-data.js` | 266 | `games/petali-parametri/index.html` | `games/petali-parametri/index.html` | valid |
| `assets/js/catalog-data.js` | 267 | `games/scarlius/index.html` | `games/scarlius/index.html` | valid |
| `assets/js/catalog-data.js` | 268 | `games/scalpel/index.html` | `games/scalpel/index.html` | valid |
| `assets/js/catalog-data.js` | 269 | `games/votopoli/index.html` | `games/votopoli/index.html` | valid |
| `assets/js/catalog-data.js` | 270 | `games/mystic-quest/index.html` | `games/mystic-quest/index.html` | valid |
| `assets/js/catalog-data.js` | 271 | `games/scalpel-2/index.html` | `games/scalpel-2/index.html` | valid |
| `assets/js/catalog-data.js` | 272 | `games/voidbound/index.html` | `games/voidbound/index.html` | valid |
| `assets/js/catalog-data.js` | 273 | `games/precision-skating-game/index.html` | `games/precision-skating-game/index.html` | valid |
| `assets/js/catalog-data.js` | 274 | `games/miraggio-pass/index.html` | `games/miraggio-pass/index.html` | valid |
| `assets/js/catalog-data.js` | 275 | `games/borgo-pwa/index.html` | `games/borgo-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 276 | `games/borgo-gta-pwa/index.html` | `games/borgo-gta-pwa/index.html` | valid |
| `assets/js/catalog-data.js` | 277 | `games/tg-bar-blu/` | `games/tg-bar-blu/index.html` | valid |
| `assets/js/catalog-data.js` | 278 | `games/casa-lexel-sir/index.html` | `games/casa-lexel-sir/index.html` | valid |
| `assets/js/catalog-data.js` | 279 | `games/borgo-notte-stagioni/index.html` | `games/borgo-notte-stagioni/index.html` | valid |
| `assets/js/catalog-data.js` | 280 | `games/fidenza-aperta/index.html` | `games/fidenza-aperta/index.html` | valid |
| `assets/js/catalog-data.js` | 281 | `games/morfalia/index.html` | `games/morfalia/index.html` | valid |
| `assets/js/catalog-data.js` | 282 | `games/citta-scordata/index.html` | `games/citta-scordata/index.html` | valid |
| `assets/js/catalog-data.js` | 283 | `games/rasputin/index.html` | `games/rasputin/index.html` | valid |
| `assets/js/catalog-data.js` | 284 | `games/ember-meridian/index.html` | `games/ember-meridian/index.html` | valid |
| `assets/js/projects-data.js` | 9 | `projects/la-corona-e-la-testa-v2/` | `projects/la-corona-e-la-testa-v2/index.html` | valid |
| `assets/js/projects-data.js` | 18 | `projects/la-corona-e-la-testa/` | `projects/la-corona-e-la-testa/index.html` | valid |
| `assets/js/projects-data.js` | 27 | `projects/les-miserables-film/` | `projects/les-miserables-film/index.html` | valid |
| `assets/js/projects-data.js` | 36 | `projects/anna-karenina-film/` | `projects/anna-karenina-film/index.html` | valid |
| `assets/js/projects-data.js` | 45 | `projects/opis-film/` | `projects/opis-film/index.html` | valid |
| `assets/js/projects-data.js` | 54 | `projects/atlas/` | `projects/atlas/index.html` | valid |
| `assets/js/projects-data.js` | 63 | `projects/payamazadi/index.html` | `projects/payamazadi/index.html` | valid |
| `assets/js/projects-data.js` | 72 | `projects/tiny-ai/index.html` | `projects/tiny-ai/index.html` | valid |
| `assets/js/projects-data.js` | 81 | `projects/audio-transcriber/index.html` | `projects/audio-transcriber/index.html` | valid |
| `assets/js/projects-data.js` | 90 | `projects/radio/legacy-radio.html` | `projects/radio/legacy-radio.html` | valid |
| `assets/js/projects-data.js` | 99 | `pages/main/python.html` | `pages/main/python.html` | valid |
| `assets/js/projects-data.js` | 108 | `projects/scraping/index.html` | `projects/scraping/index.html` | valid |
| `assets/js/projects-data.js` | 117 | `projects/seconds-distance/index.html` | `projects/seconds-distance/index.html` | valid |
| `assets/js/projects-data.js` | 126 | `projects/streaming/index.html` | `projects/streaming/index.html` | valid |
| `assets/js/projects-data.js` | 135 | `projects/sankey/index.html` | `projects/sankey/index.html` | valid |
| `assets/js/projects-data.js` | 144 | `projects/rsa/index.html` | `projects/rsa/index.html` | valid |
| `assets/js/projects-data.js` | 153 | `projects/walkietalkie/index.html` | `projects/walkietalkie/index.html` | valid |
| `assets/js/projects-data.js` | 162 | `projects/vision-lab/` | `projects/vision-lab/index.html` | valid |
| `assets/js/projects-data.js` | 171 | `projects/camera-compression/index.html` | `projects/camera-compression/index.html` | valid |
| `assets/js/projects-data.js` | 180 | `projects/face-compare/index.html` | `projects/face-compare/index.html` | valid |
| `assets/js/projects-data.js` | 189 | `projects/armochromy/index.html` | `projects/armochromy/index.html` | valid |
| `assets/js/projects-data.js` | 198 | `projects/fruit-eater/index.html` | `projects/fruit-eater/index.html` | valid |
| `assets/js/projects-data.js` | 207 | `projects/morse/index.html` | `projects/morse/index.html` | valid |
| `assets/js/projects-data.js` | 216 | `projects/longest-midi/index.html` | `projects/longest-midi/index.html` | valid |
| `assets/js/projects-data.js` | 225 | `projects/reader/index.html` | `projects/reader/index.html` | valid |
| `assets/js/projects-data.js` | 234 | `projects/iqos-timer/index.html` | `projects/iqos-timer/index.html` | valid |
| `assets/js/projects-data.js` | 243 | `projects/draw/index.html` | `projects/draw/index.html` | valid |
| `assets/js/projects-data.js` | 252 | `projects/fashion-detect/index.html` | `projects/fashion-detect/index.html` | valid |
| `assets/js/projects-data.js` | 261 | `projects/workout/index.html` | `projects/workout/index.html` | valid |
| `assets/js/projects-data.js` | 270 | `projects/sierpinski/index.html` | `projects/sierpinski/index.html` | valid |
| `assets/js/projects-data.js` | 279 | `projects/people-simulator/index.html` | `projects/people-simulator/index.html` | valid |
| `assets/js/projects-data.js` | 288 | `projects/tracker/legacy-tracker.html` | `projects/tracker/legacy-tracker.html` | valid |
| `assets/js/projects-data.js` | 297 | `projects/kinect/index.html` | `projects/kinect/index.html` | valid |
| `assets/js/projects-data.js` | 306 | `projects/kinect-2/index.html` | `projects/kinect-2/index.html` | valid |
| `assets/js/projects-data.js` | 315 | `projects/air-canvas/index.html` | `projects/air-canvas/index.html` | valid |
| `assets/js/projects-data.js` | 324 | `projects/rock-paper-scissors/index.html` | `projects/rock-paper-scissors/index.html` | valid |
| `assets/js/projects-data.js` | 333 | `projects/virtual-puppeteer/index.html` | `projects/virtual-puppeteer/index.html` | valid |
| `assets/js/projects-data.js` | 342 | `projects/virtual-drums/index.html` | `projects/virtual-drums/index.html` | valid |
| `assets/js/projects-data.js` | 351 | `projects/qr-studio/` | `projects/qr-studio/index.html` | valid |
| `assets/js/projects-data.js` | 360 | `projects/birds/index.html` | `projects/birds/index.html` | valid |
| `assets/js/projects-data.js` | 369 | `projects/croquet/index.html` | `projects/croquet/index.html` | valid |
| `assets/js/projects-data.js` | 378 | `projects/lyrics-finder/index.html` | `projects/lyrics-finder/index.html` | valid |
| `assets/js/projects-data.js` | 387 | `projects/nba_simulator/index.html` | `projects/nba_simulator/index.html` | valid |
| `assets/js/projects-data.js` | 396 | `projects/horse-simulator/index.html` | `projects/horse-simulator/index.html` | valid |
| `assets/js/projects-data.js` | 405 | `projects/seriea-simulator/index.html` | `projects/seriea-simulator/index.html` | valid |
| `assets/js/projects-data.js` | 414 | `projects/fantapanchina/index.html` | `projects/fantapanchina/index.html` | valid |
| `assets/js/projects-data.js` | 423 | `projects/vite-carrere/index.html` | `projects/vite-carrere/index.html` | valid |
| `assets/js/projects-data.js` | 432 | `projects/text-lab/` | `projects/text-lab/index.html` | valid |
| `assets/js/projects-data.js` | 441 | `projects/ai-colorizer/index.html` | `projects/ai-colorizer/index.html` | valid |
| `assets/js/projects-data.js` | 450 | `projects/coloring/index.html` | `projects/coloring/index.html` | valid |
| `assets/js/projects-data.js` | 459 | `projects/nails/index.html` | `projects/nails/index.html` | valid |
| `assets/js/projects-data.js` | 468 | `projects/gba-emulator/index.html` | `projects/gba-emulator/index.html` | valid |
| `assets/js/projects-data.js` | 477 | `projects/daisy-field/index.html` | `projects/daisy-field/index.html` | valid |
| `assets/js/projects-data.js` | 486 | `projects/ai-chat/index.html` | `projects/ai-chat/index.html` | valid |
| `assets/js/projects-data.js` | 495 | `projects/ecommerce/index.html` | `projects/ecommerce/index.html` | valid |
| `assets/js/projects-data.js` | 504 | `projects/file-manager/index.html` | `projects/file-manager/index.html` | valid |
| `assets/js/projects-data.js` | 513 | `projects/genetic-art/legacy-genetic-art.html` | `projects/genetic-art/legacy-genetic-art.html` | valid |
| `assets/js/projects-data.js` | 522 | `projects/tsne-3d/index.html` | `projects/tsne-3d/index.html` | valid |
| `assets/js/projects-data.js` | 531 | `projects/face-lab/legacy-face-lab.html` | `projects/face-lab/legacy-face-lab.html` | valid |
| `assets/js/projects-data.js` | 540 | `projects/neural-flock/legacy-neural-flock.html` | `projects/neural-flock/legacy-neural-flock.html` | valid |
| `assets/js/projects-data.js` | 549 | `projects/alcohol-tracker/index.html` | `projects/alcohol-tracker/index.html` | valid |
| `assets/js/projects-data.js` | 558 | `projects/pocket-wild/` | `projects/pocket-wild/index.html` | valid |
| `assets/js/projects-data.js` | 567 | `projects/apollo-11/index.html` | `projects/apollo-11/index.html` | valid |
| `assets/js/projects-data.js` | 576 | `projects/cello-browser/index.html` | `projects/cello-browser/index.html` | valid |
| `assets/js/projects-data.js` | 586 | `projects/ombra-fidenza/index.html` | `projects/ombra-fidenza/index.html` | valid |
| `assets/js/projects-data.js` | 595 | `projects/cabriolo-5am/index.html` | `projects/cabriolo-5am/index.html` | valid |
| `assets/js/projects-data.js` | 604 | `projects/pi-pwa-wrapper/public/index.html` | `projects/pi-pwa-wrapper/public/index.html` | valid |
| `assets/js/projects-data.js` | 613 | `projects/road-to-paraguay/index.html` | `projects/road-to-paraguay/index.html` | valid |
| `assets/js/projects-data.js` | 622 | `projects/cock-fight/index.html` | `projects/cock-fight/index.html` | valid |

## Broken or Inconsistent References

| Source | Line | Target | Status | Detail |
|---|---:|---|---|---|
| `games/metalstorm-pwa/public/arcade.html` | 15 | `./?mode=arcade` | **broken** | Target HTML file or directory index does not exist. |
| `games/quotesmith/android/app/src/main/assets/public/index.html` | 20 | `../../index.html` | **broken** | Target HTML file or directory index does not exist. |
| `games/quotesmith/android/app/src/main/assets/public/index.html` | 25 | `../index.html` | **broken** | Target HTML file or directory index does not exist. |
| `games/quotesmith/ios/App/App/public/index.html` | 20 | `../../index.html` | **broken** | Target HTML file or directory index does not exist. |
| `games/quotesmith/ios/App/App/public/index.html` | 25 | `../index.html` | **broken** | Target HTML file or directory index does not exist. |
| `index.html` | 322 | `./assets/CV_Gandolfi_Luca.pdf` | **broken** | Target HTML file or directory index does not exist. |
| `index.html` | 357 | `./assets/CV_Gandolfi_Luca.pdf` | **broken** | Target HTML file or directory index does not exist. |
| `index.html` | 637 | `./assets/CV_Gandolfi_Luca.pdf` | **broken** | Target HTML file or directory index does not exist. |
| `labs/newsroom/site/template.html` | 29 | `{{SITE_URL}}` | **broken** | Target HTML file or directory index does not exist. |
| `labs/pi-agents/dashboard/index.html` | 47 | `../tracker/index.json` | **broken** | Target HTML file or directory index does not exist. |
| `labs/pi-agents/dashboard/index.html` | 48 | `../TRACEABILITY.md` | **broken** | Target HTML file or directory index does not exist. |
| `labs/pi-agents/dashboard/index.html` | 49 | `../tracker/README.md` | **broken** | Target HTML file or directory index does not exist. |
| `labs/pi-agents/dashboard/index.html` | 50 | `../README.md` | **broken** | Target HTML file or directory index does not exist. |
| `labs/pi-agents/deploy/ambient-lock-widget/public/index.html` | 72 | `/app/` | **inconsistent** | Root-absolute path bypasses the GitHub Pages /portfolio/ prefix. |
| `labs/pi-agents/deploy/ambient-lock-widget/public/index.html` | 134 | `/app/` | **inconsistent** | Root-absolute path bypasses the GitHub Pages /portfolio/ prefix. |
| `labs/pixel-stretch-app/public/privacy.html` | 22 | `index.html` | **broken** | Target HTML file or directory index does not exist. |
| `projects/l-inventario-della-luna/index.html` | 495 | `./og-poster.jpg` | **broken** | Target HTML file or directory index does not exist. |
| `projects/longest-midi/index.html` | 221 | `../../assets/midi/Vattene_amore.mid` | **broken** | Target HTML file or directory index does not exist. |
| `projects/shhh-reader/public/index.html` | 72 | `/app/` | **inconsistent** | Root-absolute path bypasses the GitHub Pages /portfolio/ prefix. |
| `projects/shhh-reader/public/index.html` | 134 | `/app/` | **inconsistent** | Root-absolute path bypasses the GitHub Pages /portfolio/ prefix. |
| `assets/js/catalog-data.js` | 76 | `verso-il-17/index.html` | **broken** | Generated catalog target does not exist. |
| `assets/js/catalog-data.js` | 153 | `games/coverage-galaxy/site/index.html` | **broken** | Generated catalog target does not exist. |

## Orphan Candidates

These files have no incoming HTML-to-HTML link in the scanned graph. Some are intentional direct-entry apps or build artifacts.

- `games/3dgame/legacy-3dgame.html`
- `games/_kit/template/index.html`
- `games/aether-dreadnoughts/index.html`
- `games/aetherstorm-dominion/site/index.html`
- `games/after-bell/index.html`
- `games/after-dusk/dev.html`
- `games/after-dusk/index.html`
- `games/age-of-empires-pwa/index.html`
- `games/agente-zero/index.html`
- `games/ago-e-fieno/index.html`
- `games/airhockey/legacy-airhockey.html`
- `games/alien-invasion/index.html`
- `games/alpine-shred-pwa/index.html`
- `games/animal-crossing/legacy-animal_crossing.html`
- `games/anime-fishing/index.html`
- `games/anolini/index.html`
- `games/arcade-lab/offline.html`
- `games/arena-royale-2/index.html`
- `games/arrowmatic/index.html`
- `games/aviator/legacy-aviator.html`
- `games/backgammon/legacy-backgammon.html`
- `games/bar-blu/index.html`
- `games/baseball-pwa/index.html`
- `games/battlelands-royale/legacy-battlelands_royale.html`
- `games/battleship/legacy-battleship.html`
- `games/blackjack/legacy-blackjack.html`
- `games/borgo-gta-pwa/index.html`
- `games/borgo-notte-stagioni/index.html`
- `games/borgo-pwa/index.html`
- `games/bouncer-blitz/index.html`
- `games/brawl-stars/legacy-brawl_stars.html`
- `games/brick-wilds/index.html`
- `games/brick-wilds/site/index.html`
- `games/briscola/legacy-briscola.html`
- `games/bros-saga-pwa/index.html`
- `games/bucio/index.html`
- `games/campo-fiorito/index.html`
- `games/card-games/public/index.html`
- `games/cards/legacy-cards.html`
- `games/casa-lexel-sir/index.html`
- `games/cdd.html`
- `games/cdd/legacy-cdd.html`
- `games/chess/legacy-chess.html`
- `games/chronodrone/index.html`
- `games/citta-scordata/index.html`
- `games/city-sim/legacy-city_sim.html`
- `games/clash-royale/legacy-clash_royale.html`
- `games/coloring_book/legacy-coloring_book.html`
- `games/coop-game/legacy-coop-game.html`
- `games/court-clash/offline.html`
- `games/coverage-galaxy/index.html`
- `games/crown-and-keep/dev/stage.html`
- `games/crown-and-keep/dev/viewer.html`
- `games/crown-and-keep/index.html`
- `games/crown-and-keep/site/index.html`
- `games/csi-fidenza-christmas-dlc-02/index.html`
- `games/csi-fidenza-christmas-dlc/index.html`
- `games/csi-fidenza/index.html`
- `games/csi-milano/index.html`
- `games/dama/legacy-dama.html`
- `games/darkorbit-reborn/index.html`
- `games/de-rerum-gatta/android/app/src/main/assets/public/index.html`
- `games/de-rerum-gatta/index.html`
- `games/de-rerum-gatta/ios/App/App/public/index.html`
- `games/de-rerum-gatta/www/index.html`
- `games/dietro-il-banco/index.html`
- `games/drinking-game/legacy-drinking_game.html`
- `games/duat/index.html`
- `games/echoes-of-the-last-dawn/android/app/src/main/assets/public/index.html`
- `games/echoes-of-the-last-dawn/ios/App/App/public/index.html`
- `games/echoes-of-the-last-dawn/legacy-echoes-of-the-last-dawn.html`
- `games/echoes-of-the-last-dawn/www/index.html`
- `games/emiciclo/index.html`
- `games/esposta/android/app/src/main/assets/public/offline.html`
- `games/esposta/ios/App/App/public/offline.html`
- `games/esposta/offline.html`
- `games/esposta/www/offline.html`
- `games/farkle/legacy-farkle.html`
- `games/fidenza-aperta/index.html`
- `games/flappy-bird/legacy-flappy_bird.html`
- `games/forza4/legacy-forza4.html`
- `games/friends-tycoon/legacy-friends-tycoon.html`
- `games/geom_dash/legacy-geom_dash.html`
- `games/gigant-battle-pwa/index.html`
- `games/goose/legacy-goose.html`
- `games/grimm-cenere-e-briciole/index.html`
- `games/guess-who/legacy-guess_who.html`
- `games/italy-2d-flight-sim/index.html`
- `games/italy-3d-flight-sim/index.html`
- `games/italy-flight-sim/index.html`
- `games/italy-glight-sim/index.html`
- `games/kart/legacy-kart.html`
- `games/kharkovchanka/index.html`
- `games/kharkovchanka/site/index.html`
- `games/king-shot-pwa/index.html`
- `games/king-shot-pwa/scripts/og.html`
- `games/l-ultimo-bagno/index.html`
- `games/la-pittura-mai-finita/index.html`
- `games/la-pittura-mai-finita/offline.html`
- `games/les-miserables-aube-des-ombres/index.html`
- `games/mani-doliva/index.html`
- `games/marea-viva/slot.html`
- `games/math-duel/legacy-math_duel.html`
- `games/medieval-skirmish/index.html`
- `games/memory/legacy-memory.html`
- `games/metalstorm-pwa/index.html`
- `games/metalstorm-pwa/public/arcade.html`
- `games/miraggio-hotel/index.html`
- `games/miraggio-pass/index.html`
- `games/mobile-air-hockey/legacy-mobile_air_hockey.html`
- `games/morfalia/index.html`
- `games/mustang-pwa/index.html`
- `games/mystic-quest/legacy-mystic-quest.html`
- `games/mythos-pocket/index.html`
- `games/mythos-pocket/site/index.html`
- `games/neon-paws/index.html`
- `games/nori-nook-pwa/index.html`
- `games/oak-and-iron/index.html`
- `games/orlog/legacy-orlog.html`
- `games/orto-magico/android/app/src/main/assets/public/index.html`
- `games/orto-magico/ios/App/App/public/index.html`
- `games/orto-magico/legacy-orto-magico.html`
- `games/orto-magico/www/index.html`
- `games/petali-parametri/index.html`
- `games/piano-fall/index.html`
- `games/pinball/legacy-pinball.html`
- `games/pixel-runner/legacy-pixel_runner.html`
- `games/plane/legacy-plane.html`
- `games/pocket-tails/index.html`
- `games/pokedex/legacy-pokedex.html`
- `games/pokemon/legacy-pokemon.html`
- `games/poker/legacy-poker.html`
- `games/pokopia-clone/legacy-pokopia-clone.html`
- `games/precision-skating-game/index.html`
- `games/punto-linea/index.html`
- `games/purble-place/index.html`
- `games/quantum-forge/legacy-quantum-forge.html`
- `games/quantum-tictactoe/legacy-quantum_tictactoe.html`
- `games/quotesmith/android/app/src/main/assets/public/index.html`
- `games/quotesmith/ios/App/App/public/index.html`
- `games/quotesmith/www/index.html`
- `games/rally-beans/index.html`
- `games/rasputin/index.html`
- `games/regno-di-moneta/privacy.html`
- `games/ripple-cove-pwa/index.html`
- `games/rivincita/index.html`
- `games/roma-forensics/index.html`
- `games/rpg-game/index.html`
- `games/rpg/legacy-rpg.html`
- `games/sand-loop-pwa/index.html`
- `games/scalpel-2/index.html`
- `games/scalpel/index.html`
- `games/scarlius/index.html`
- `games/scia-di-fuoco/index.html`
- `games/scia-di-fuoco/src/index.html`
- `games/scopa/legacy-scopa.html`
- `games/seba/index.html`
- `games/shake-me/index.html`
- `games/shogi/legacy-shogi.html`
- `games/shotmind/index.html`
- `games/sinibbio/index.html`
- `games/slot-collect/legacy-slot_collect.html`
- `games/slot/legacy-slot.html`
- `games/slot/offline.html`
- `games/snake/legacy-snake.html`
- `games/snake/offline.html`
- `games/space-invaders/legacy-space_invaders.html`
- `games/spike-sands/index.html`
- `games/split-the-g/index.html`
- `games/spoon-river/index.html`
- `games/stanza9/index.html`
- `games/steel-waves/legacy-steel_waves.html`
- `games/stormtide/index.html`
- `games/syncro-roller-cup/index.html`
- `games/taboo/legacy-taboo.html`
- `games/tamagotchi/legacy-tamagotchi.html`
- `games/tetris/legacy-tetris.html`
- `games/tg-bar-blu/index.html`
- `games/tokyo/legacy-tokyo.html`
- `games/tower-defense/legacy-tower_defense.html`
- `games/tripod-front-1899/index.html`
- `games/tripod-front-1899/site/index.html`
- `games/ultimo-colore/index.html`
- `games/umbra-sort-pwa/index.html`
- `games/uno/legacy-UNO.html`
- `games/vetralia/index.html`
- `games/voidbound/index.html`
- `games/votopoli/privacy.html`
- `games/wait-for-rider/index.html`
- `games/warship/legacy-warship.html`
- `games/watermelon-fall.html`
- `games/watermelon.html`
- `games/watermelon/legacy-watermelon-fall.html`
- `games/watermelon/legacy-watermelon.html`
- `games/webgl-diagnostics/legacy-webgl_diagnostics.html`
- `games/weight-guesser/offline.html`
- `games/wikipedia/legacy-wikipedia_game.html`
- `games/wikithriving/site/privacy.html`
- `games/yatzee-solo/legacy-yatzee_solo.html`
- `games/yatzee/legacy-yatzee.html`
- `games/zero-assoluto/index.html`
- `labs/emberfall/client/index.html`
- `labs/fantasy-manager/index.html`
- `labs/newsroom/site/template.html`
- `labs/pi-agents/dashboard/index.html`
- `labs/pi-agents/deploy/ambient-lock-widget/index.html`
- `labs/pi-agents/deploy/ambient-lock-widget/landing.html`
- `labs/pi-agents/deploy/ambient-lock-widget/public/app.html`
- `labs/pi-agents/deploy/ambient-lock-widget/public/index.html`
- `labs/pi-agents/deploy/ambient-lock-widget/public/privacy.html`
- `labs/pi-agents/deploy/mindful-break/index.html`
- `labs/pi-agents/deploy/silent-canvas/index.html`
- `labs/style-preview/index.html`
- `pages/content/memes.html`
- `pages/experiments/next-movie.html`
- `pages/main/offline.html`
- `pages/main/pinball.html`
- `pages/main/pokedex.html`
- `pages/main/pokemon.html`
- `pages/main/python.html`
- `pages/main/timeline.html`
- `projects/_shared/_template.html`
- `projects/ai-chat/index.html`
- `projects/ai-colorizer/index.html`
- `projects/alcohol-tracker/index.html`
- `projects/apollo-11/index.html`
- `projects/atlas/legacy-gps.html`
- `projects/atlas/legacy-world_weather.html`
- `projects/audio-editor-pwa/index.html`
- `projects/audio-editor-pwa/legacy-audio-editor-pwa.html`
- `projects/audio-neural-analysis/index.html`
- `projects/audio-neural-analysis/legacy-audio-neural-analysis.html`
- `projects/aurora-ultima-pellicola/index.html`
- `projects/birds/index.html`
- `projects/cabriolo-5am/index.html`
- `projects/carta-e-sale/index.html`
- `projects/cello-browser/index.html`
- `projects/cock-fight/index.html`
- `projects/cock-fight/tools/poses.html`
- `projects/coloring/index.html`
- `projects/countdown-to-san-dunen/index.html`
- `projects/croquet/index.html`
- `projects/daisy-field/index.html`
- `projects/domus-studio/index.html`
- `projects/draw/index.html`
- `projects/due-lumi/index.html`
- `projects/due-lumi/legacy-due-lumi.html`
- `projects/dumb-phone/index.html`
- `projects/ecommerce/index.html`
- `projects/face-compare/index.html`
- `projects/face-lab/legacy-face-lab.html`
- `projects/fantapanchina/index.html`
- `projects/fashion-detect/index.html`
- `projects/file-manager/index.html`
- `projects/genetic-art/index.html`
- `projects/genetic-art/legacy-genetic-art.html`
- `projects/giardino-ore-fredde/index.html`
- `projects/horse-simulator/index.html`
- `projects/hourly-wellness-widget/index.html`
- `projects/iqos-timer/index.html`
- `projects/kinect/offline.html`
- `projects/l-inventario-della-luna/index.html`
- `projects/la-corona-e-la-testa/index.html`
- `projects/longest-midi/index.html`
- `projects/lyrics-finder/index.html`
- `projects/mira/index.html`
- `projects/nba_simulator/legacy-nba_simulator.html`
- `projects/nba_simulator/offline.html`
- `projects/neural-flock/index.html`
- `projects/neural-flock/legacy-neural-flock.html`
- `projects/neural-style-transfer/legacy-neural-style-transfer.html`
- `projects/neural-style-transfer/offline.html`
- `projects/neural-vision/index.html`
- `projects/neural-vision/legacy-neural-vision.html`
- `projects/offline-editor-studio/index.html`
- `projects/offline-library/index.html`
- `projects/ombra-fidenza/index.html`
- `projects/opis-film/index.html`
- `projects/peel/_probe_bi.html`
- `projects/peel/_probe_u2.html`
- `projects/peel/index.html`
- `projects/people-simulator/index.html`
- `projects/phonetic-transcriber/index.html`
- `projects/phonetic-transcriber/legacy-phonetic-transcriber.html`
- `projects/pi-pwa-wrapper/public/index.html`
- `projects/pocket-wild/legacy-pocket-wild.html`
- `projects/privacy-audit/index.html`
- `projects/puzzle-scale/index.html`
- `projects/qr-studio/legacy-create_qrcode.html`
- `projects/qr-studio/legacy-qrcode.html`
- `projects/quiz-lab/index.html`
- `projects/quizzes/cinghiale_quiz.html`
- `projects/quizzes/collega_quiz.html`
- `projects/quizzes/gabbiano_quiz.html`
- `projects/quizzes/gelato_quiz.html`
- `projects/quizzes/ikea_quiz.html`
- `projects/quizzes/iq_quiz.html`
- `projects/quizzes/luca_quiz.html`
- `projects/quizzes/milanese_quiz.html`
- `projects/quizzes/notifica_quiz.html`
- `projects/quizzes/panettone_quiz.html`
- `projects/quizzes/pasta_quiz.html`
- `projects/quizzes/scusa_quiz.html`
- `projects/quizzes/stem-ai.html`
- `projects/quizzes/stem-biology.html`
- `projects/quizzes/stem-climate.html`
- `projects/quizzes/stem-food.html`
- `projects/quizzes/stem-logic.html`
- `projects/quizzes/stem-math.html`
- `projects/quizzes/stem-physics.html`
- `projects/quizzes/stem-space.html`
- `projects/quizzes/toothpaste_quiz.html`
- `projects/quizzes/treno_quiz.html`
- `projects/radio/legacy-radio.html`
- `projects/radio/offline.html`
- `projects/rave/legacy-rave.html`
- `projects/raven-iq/index.html`
- `projects/reader/index.html`
- `projects/road-to-paraguay/index.html`
- `projects/rock-paper-scissors/index.html`
- `projects/sankey/index.html`
- `projects/scraping/index.html`
- `projects/seconds-distance/index.html`
- `projects/seriea-simulator/index.html`
- `projects/seta-e-silicio/index.html`
- `projects/sfera-di-neve/index.html`
- `projects/shhh-reader/index.html`
- `projects/shhh-reader/landing.html`
- `projects/shhh-reader/legacy-shhh-reader.html`
- `projects/shhh-reader/public/app.html`
- `projects/shhh-reader/public/index.html`
- `projects/shhh-reader/public/privacy.html`
- `projects/silent-journal/index.html`
- `projects/silent-journal/public/index.html`
- `projects/silent-voice-reader/index.html`
- `projects/silent-voice-reader/public/index.html`
- `projects/slot-machine/index.html`
- `projects/solar-system-tracker/index.html`
- `projects/solaris-9/index.html`
- `projects/solaris-9/site/index.html`
- `projects/sottovoce-fidenza/index.html`
- `projects/soundscape-studio/index.html`
- `projects/soundscape-studio/public/index.html`
- `projects/streaming/index.html`
- `projects/swatch-beat-aluminium/index.html`
- `projects/tarot-sanctuary/index.html`
- `projects/tarot-sanctuary/site/index.html`
- `projects/text-lab/legacy-text_recognition.html`
- `projects/tracker/legacy-tracker.html`
- `projects/tramonto/index.html`
- `projects/tsne-3d/legacy-tsne-3d.html`
- `projects/verso-il-17/index.html`
- `projects/virtual-drums/index.html`
- `projects/vision-lab/legacy-facemesh_camera.html`
- `projects/vision-lab/legacy-smile_detection.html`
- `projects/vite-carrere/privacy.html`
- `projects/voxforge-studio/index.html`
- `projects/voxforge-studio/site/index.html`
- `projects/web-linux/index.html`
- `projects/workout/index.html`

## Link Rules

- Use relative paths for all internal links; GitHub Pages serves this repository below `/portfolio/`.
- Prefer directory routes such as `games/quotesmith/` only when the directory contains `index.html`.
- Keep catalog routes in `assets/js/catalog-data.js` and project routes in `assets/js/projects-data.js`.
- Treat `mailto:`, `tel:`, CDN URLs, `data:`, and `chrome://` as explicit exceptions.
- Re-run the generator after adding or moving an HTML page.

## Related Reports

- `seo/reports/link-audit-report.md` - full repository SEO/link audit
- `seo/reports/orphan-pages.txt` - orphan detection from the SEO auditor
- `seo/reports/sitemap-robots-audit.md` - sitemap and robots checks
- `config/seo.json` - primary and sitemap route configuration

