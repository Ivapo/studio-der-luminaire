# Studio der Luminaire: website

Three proposals for the studio's website, in plain HTML, CSS and JavaScript. There is no build step.

- `a/`: the more cyberpunk one, a 3D hall that leads to the sun
- `b/`: the softer one, a sideways walk along a wool landscape
- `c/`: in between, one big hall that goes from morning to night
- `a/play/`, `b/play/`, `c/play/`: a game for each: the well (BlockOut style), the flight (Flappy Bird style) and the playground (no score)
- `shared/projects.js`: portfolio texts and pictures, used by all three
- `img/`: web-ready pictures; the originals are in `source/`, which git ignores

Run it: `python3 -m http.server 4173`, then open http://localhost:4173

Test the game rules: `npm test`
