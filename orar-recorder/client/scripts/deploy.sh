#!/bin/bash
set -e
set -o pipefail

npx tsc-macro
npm run build
npm run build:test

rsync -SavLP \
  --exclude public/videos \
  public \
  orar:~/orar-recorder
