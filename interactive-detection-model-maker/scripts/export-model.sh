#!/bin/bash
set -e
set -o pipefail

source python_modules/bin/activate

model="res/models"
while [ ! -f "$model" ]; do
  if [ -f "$model/weights/best.pt" ]; then
    model="${model}/weights/best.pt"
    break
  fi
  echo "dir: $model"
  ls "$model"
  read -p "relative path: " path
  model="$model/$path"
done

echo "Exporting model: $model"

yolo model="${model}" mode=export format=tfjs

model="$(dirname "$model")/best_web_model"

echo
echo "Model exported to: $model"
