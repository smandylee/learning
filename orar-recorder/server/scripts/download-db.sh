#!/bin/bash
set -e
set -o pipefail

function sync_db() {
  # e.g. db.sqlite3
  src_filename="$1"

  # e.g. remote.sqlite3
  dest_filename="$2"

  # e.g. db.sql
  dump_filename="$(echo "$src_filename" | sed 's/\.sqlite3$/.sql/')"

  # e.g. db.sql.zst
  archive_filename="$dump_filename.zst"

  echo "[sync] $src_filename -> $archive_filename -> $dest_filename"

  ssh orar "
  cd ~/orar-recorder/ && \
  du -h $src_filename && \
  sqlite3 $src_filename '.dump' | zstd > $archive_filename
  "

  rsync -SavLP \
    orar:~/orar-recorder/$archive_filename \
    .

  du -h $archive_filename

  zstd -d -f $archive_filename
  rm -f $dest_filename
  sqlite3 $dest_filename < $dump_filename

  du -h $dest_filename

  read -p "Replace local db? (y/N): " ans
  if [ "$ans" = "y" ]; then
    echo "Replacing local db..."
    sqlite3 $dest_filename ".backup $src_filename"
  else
    echo "Skipping local db replacement."
  fi
}

read -p "Download db [core/log/all]? " ans

if [ "$ans" = "core" ]; then
  sync_db db.sqlite3 remote.sqlite3
elif [ "$ans" = "log" ]; then
  sync_db log.sqlite3 remote-log.sqlite3
elif [ "$ans" = "all" ]; then
  sync_db db.sqlite3 remote.sqlite3
  sync_db log.sqlite3 remote-log.sqlite3
else
  echo "Invalid option: $ans"
  exit 1
fi
