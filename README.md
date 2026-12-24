# Studio der Luminaire: website

Three proposals for the studio's website, in plain HTML, CSS and JavaScript. There is no build step.

Live: https://ivapo.github.io/studio-der-luminaire/ (GitHub Pages, published from `main` on every push)

- `a/`: the more cyberpunk one, a 3D hall that leads to the sun
- `b/`: the softer one, a sideways walk along a wool landscape
- `c/`: in between, one big hall that goes from morning to night
- `a/play/`, `b/play/`, `c/play/`: a game for each: the well (BlockOut style), the flight (Flappy Bird style) and the playground (no score)
- `shared/projects.js`: portfolio texts and pictures, used by all three
- `img/`: web-ready pictures; the originals are in `source/`, which git ignores

Run it: `python3 -m http.server 4173`, then open http://localhost:4173

Test the game rules: `npm test`

## Where to change things

- Portfolio texts and pictures: `shared/projects.js`. Bio and contact texts: `index.html` in each version.
- Fonts and flat colours: the top of `style.css` in each version.
- Colours of the spaces: `stops` in `a/main.js`, `ZONES` in `b/land.js`, `HOURS` in `c/hall.js`.
- The route through the hall in C: `STOPS` in `c/main.js` (where you stand, what you look at, what time it is).

## Still open

- A photo of Maria for the bio, and a check of all texts by the studio
- Photo credits
- Which version to continue with, then the studio's own brand style
