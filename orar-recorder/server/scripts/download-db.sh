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

read -p "Replace local db? (y/N): " ans
if [ "$ans" = "y" ]; then
  echo "Replacing local db..."
  sqlite3 remote.sqlite3 '.backup db.sqlite3'
else
  echo "Skipping local db replacement."
fi
