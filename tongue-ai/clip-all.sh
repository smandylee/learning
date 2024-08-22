#!/bin/bash
set -e
set -o pipefail

files=$(ls res/sample/*.mp4)
for file in $files; do
  file=$(basename $file)
  if [ -f res/txt/$file.txt ]; then
    continue
  fi
  ./clip.sh res/sample/$file
  images=$(ls res/clip)
  for image in $images; do
    ffmpeg -i res/clip/$image unclassified/$image.jpeg
    rm res/clip/$image
  done
  npx image-dataset --rename
  touch res/txt/$file.txt
done
