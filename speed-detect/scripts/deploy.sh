#!/bin/bash
set -e
set -o pipefail

npx esbuild src/pa.ts --bundle --outfile=dist/pa.js
scp pa.html hk-feelingss.ai:orar-app/public/
scp dist/pa.js hk-feelingss.ai:orar-app/public/dist/
