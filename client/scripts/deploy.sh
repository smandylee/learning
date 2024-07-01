#!/bin/bash
set -e
set -o pipefail

npm run build

rsync -SavLP \
  public \
  orar:~/orar-recorder
