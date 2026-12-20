#!/bin/bash
# Double-click to preview the DeathRoll website on this Mac.
# (The 3D robot needs a tiny local web server; opening index.html directly won't load it.)
cd "$(dirname "$0")/site" || exit 1
PORT=8777
open "http://127.0.0.1:$PORT/" &
echo "DeathRoll website running at http://127.0.0.1:$PORT/  (close this window to stop it)"
python3 -m http.server $PORT --bind 127.0.0.1
