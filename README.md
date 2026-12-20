# DeathRoll website

Scroll-driven site for Team DeathRoll (HTU Hackerspace). The 3D robot follows you
between sections, opens its cover and comes apart in the Anatomy section.

## Preview
Double-click **Open DeathRoll website.command**. It starts a local server and opens the browser.

## Live site
https://userleen00.github.io/deathroll/  (repo: github.com/userLeen00/deathroll)

`main` holds everything; the `gh-pages` branch is just the `site/` folder, which GitHub serves.
After changing anything, publish it with (from this folder):
```
git add -A && git commit -m "what changed"
git push origin main
git subtree push --prefix site origin gh-pages
```
The live site updates about a minute later.

## Folders
- `site/index.html` — all the text. Team names, story stops and achievements are plain HTML.
- `site/style.css` — palette: black `#0a0a0b`, fight red `#e10600`, hazard yellow `#ffd60a`.
- `site/assets/photos/` — resized copies (originals: `01_Robots/DeathRoll/Photos/Team-build-and-arena/`).
- `src/main.js` — 3D robot, scroll story, film section, memories strip.
- `src/sound.js` — every sound is generated live (no audio files).
- `tools/bake-normals.js` — run again only if the 3D model changes.

## How the robot moves
Any element with `data-bot='{...}'` is a waypoint. When it is in the middle of the screen the robot goes to:
`x`,`y` (screen position, -1..1), `s` (size), `rx`/`ry` (tilt/turn), `cover` (0 shut, 1 open),
`exp` (0 assembled, 1 exploded), `o` (0 hidden, 1 visible), `spin` (drum speed), `auto` (slow turn).

## Rebuild after editing src/
```
ln -sfn ~/.claude/skills/teardown/node_modules node_modules
node_modules/.bin/esbuild src/main.js --bundle --format=esm --minify --outfile=site/app.js
```
