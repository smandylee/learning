#!/bin/bash
set -e
set -o pipefail

npx tsc-macro
npm run build

rsync -SavLP \
  public \
  orar:~/orar-recorder
