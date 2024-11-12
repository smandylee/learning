#!/bin/bash
set -e
set -o pipefail

npx tsc-macro
npm run build
npm run build:test

rsync -SavLP \
  public \
  orar:~/orar-recorder
