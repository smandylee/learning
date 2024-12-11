#!/bin/bash
set -e
set -o pipefail

source scripts/config

local_sqlite3_rsync="$(hash sqlite3_rsync 2>/dev/null && echo yes || echo no)"
remote_sqlite3_rsync="$(ssh "$user@$host" "hash sqlite3_rsync 2>/dev/null && echo yes || echo no")"


if [ "$local_sqlite3_rsync" == "yes" ] && [ "$remote_sqlite3_rsync" == "yes" ]; then
  echo "Both local and remote sqlite3_rsync are available."
  echo "Using sqlite3_rsync..."

  sqlite3_rsync "$user@$host:$root_dir/data/db.sqlite3" "data/backup.sqlite3"
else
  if [ "$local_sqlite3_rsync" == "no" ] && [ "$remote_sqlite3_rsync" == "no" ]; then
    echo "Both local and remote sqlite3_rsync are not available."
  elif [ "$local_sqlite3_rsync" == "no" ]; then
    echo "Local sqlite3_rsync is not available."
  elif [ "$remote_sqlite3_rsync" == "no" ]; then
    echo "Remote sqlite3_rsync is not available."
  fi
  echo "Using sqlite3 and rsync..."

  ssh "$user@$host" "
    set -e
    cd $root_dir/data
    sqlite3 db.sqlite3 '.backup backup.sqlite3'
  "

  rsync -SavlPz "$user@$host:$root_dir/data/backup.sqlite3" "data/"
fi

cd data
ls -lh backup.sqlite3

read -p "Replace local db? (y/N): " ans
if [ "$ans" = "y" ]; then
  echo "Replacing local db..."
  sqlite3 backup.sqlite3 '.backup db.sqlite3'
else
  echo "Skipping local db replacement."
fi
