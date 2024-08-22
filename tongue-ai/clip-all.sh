#!/bin/bash
set -e
set -o pipefail

files=$(ls res/sample/*.mp4)
for file in $files; do
  file=$(basename $file)
  if [ -f res/clip/$file.txt ]; then
    continue
  fi
  ./clip.sh res/sample/$file
  mv res/clip/*.png unclassified/
  npx image-dataset --rename
  touch res/clip/$file.txt
done
