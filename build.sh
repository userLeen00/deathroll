#!/bin/bash
# Rebuilds the site: words and layout (tools/build-page.py), then the script (src/main.js).
cd "$(dirname "$0")" && python3 tools/build-page.py && ln -sfn ~/.claude/skills/teardown/node_modules node_modules && node_modules/.bin/esbuild src/main.js --bundle --format=esm --minify --outfile=site/app.js --log-level=warning; rm -f node_modules
