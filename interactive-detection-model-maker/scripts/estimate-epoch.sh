#!/bin/bash
set -e
set -o pipefail

if [ $# == 1 ]; then
  count="$1"
  echo "dataset size: $count"
else
  read -p "dataset size (number of images): " count
fi

echo "E = 0.3 * N ^ 0.8 + 20"

epochs="$(node -p "(0.3 * $count ** 0.8 + 20).toFixed(1)")"

echo "suggested epochs to train from fresh base model: $epochs"
