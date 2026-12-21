# DeathRoll website

Scroll-driven site for Team DeathRoll (HTU Hackerspace). Real parts float around the name, slam together
into the 3D robot, and the robot then rolls through the whole page.

## Preview
Double-click **Open DeathRoll website.command**. It starts a local server and opens the browser.

## Change the words, photos or team
Everything written on the site is in `tools/build-page.py`. Do not edit `site/index.html`, it is generated. After editing:
```
bash build.sh
```

**Real team photos:** replace the figures in `site/assets/team/` and keep the same file names:
`abedalrahman.webp`, `yousef.webp`, `omar.webp`, `mohammad.webp`, `lina.webp`, `leen.webp`
(cut-out person, transparent background, 1000 x 1250).

**Videos:** raw phone clips live in `02_Videos/Themes/_TEMPLATE/1_Raw/`. `bash tools/make-clips.sh` cuts, slows and
colour-grades them into `site/assets/video/`, and saves the real drum sound. The raw files are never changed.

Photos are always shown whole. Never add cropping (`object-fit: cover`).

## Live site
https://userleen00.github.io/deathroll/  (repo: github.com/userLeen00/deathroll)

`main` holds everything; the `gh-pages` branch is just the `site/` folder, which GitHub serves. To publish:
```
git add -A && git commit -m "what changed"
git push origin main
git subtree push --prefix site origin gh-pages
```
The live site updates about a minute later.

## Folders
- `site/style.css`: one look only, black `#060506` with shadows of red `#e10a14`. No blue, no coloured backgrounds. Big lettering is Anton with the red shadow behind it (class `deep`), small text is Archivo.
- `site/assets/photos/`: each photo has three sizes, `NAME.webp`, `NAME-s.webp` (phones) and `NAME-b.webp` (blurred background light).
- `site/assets/models/`: light 3D robot, one for computers and one for phones. Made by `node tools/bake-lite.mjs` from `model-source/`.
- `src/main.js`: robot, scrolling, film, route. `src/map.js`: map and countdown. `src/sound.js`: plays the recordings.
- `tools/make-sounds.py`: packs every sound into `site/assets/audio/`. Robot sounds come from the team's videos, the others are free CC0 recordings in `sound-source/`. The song is "SIT DOWN" by Tigerblood Jewel (Epidemic Sound): it needs an active Epidemic Sound licence that covers this website, and the full song file must never go in this public repo.
- `tools/make-smoke.py`: the red smoke texture.

## How the robot moves
Any element with `data-bot='{...}'` is a stop. When it reaches the middle of the screen the robot goes to:
`x`,`y` (screen position, -1..1), `s` (size), `rx`/`ry` (tilt/turn), `cover` (0 shut, 1 open), `exp` (0 whole, 1 apart),
`o` (0 hidden, 1 visible), `spin` (drum speed), `auto` (slow turn), `hop` and `roll` (route jumps). `data-bot-m` changes any of these on phones.

## The red light and the journey line
`data-glow="x y size strength"` on a section moves the one red light behind the page to that place (x and y in % of the screen).
The stops of the line on the right side are the `RAIL` list in `tools/build-page.py`.
