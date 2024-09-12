#!/bin/bash
set -e
set -o pipefail

ssh orar "
cd ~/orar-recorder/ && \
sqlite3 db.sqlite3 '.backup remote.sqlite3'
"

rsync -SavLP \
  orar:~/orar-recorder/remote.sqlite3 \
  .
