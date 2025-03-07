#!/bin/bash
set -e
set -o pipefail

npx esbuild src/app.ts --bundle --outfile=dist/ka.js
scp index.html hk-feelingss.ai:orar-app/public/ka.html
scp dist/ka.js hk-feelingss.ai:orar-app/public/dist/ka.js
