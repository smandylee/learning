#!/bin/bash
set -e
set -o pipefail

cd res
scp index.html hk-feelingss.ai:orar-app/public/ta.html
scp flame.png hk-feelingss.ai:orar-app/public/flame.png
