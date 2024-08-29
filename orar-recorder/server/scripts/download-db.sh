#!/bin/bash
set -e
set -o pipefail

rsync -SavLP \
  orar:~/orar-recorder/db.sqlite3 remote.sqlite3
