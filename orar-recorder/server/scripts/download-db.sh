#!/bin/bash
set -e
set -o pipefail

ssh orar "
cd ~/orar-recorder/ && \
du -h db.sqlite3 && \
sqlite3 db.sqlite3 '.dump' | zstd > dump.sql.zst
"

rsync -SavLP \
  orar:~/orar-recorder/dump.sql.zst \
  .

du -h dump.sql.zst

zstd -d -f dump.sql.zst
rm -f remote.sqlite3
sqlite3 remote.sqlite3 < dump.sql

du -h remote.sqlite3

read -p "Replace local db? (y/N): " ans
if [ "$ans" = "y" ]; then
  echo "Replacing local db..."
  sqlite3 remote.sqlite3 '.backup db.sqlite3'
else
  echo "Skipping local db replacement."
fi
