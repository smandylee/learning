#!/bin/bash
set -e
set -o pipefail

source python_modules/bin/activate

if [ $# == 1 ]; then
  if [ -d "$1" ]; then
    model="$1"
  else
    model="res/models/$1"
  fi
else
  model="res/models"
fi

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

imgsz=320
width=$(($imgsz))
height=$(($imgsz * 3 / 4))
echo "image width: $width"
echo "image height: $height"
imgsz="[$height,$width]"

yolo model="$model" mode=export format=tfjs imgsz="$imgsz"

weights="$(dirname "$model")"

model_name="$(basename "$(dirname "$weights")")"
prefix="$(echo "$model_name" | awk -F '-model-' '{print $1}')"
version="$(echo "$model_name" | awk -F '-model-' '{print $2}')"

dest="public/saved_models/$prefix-models/$version"

rm -rf "$dest"

mv -v "$weights/best_web_model" "$dest"
rm -rf "$weights/best_saved_model"
rm -f "$weights/best.pb"
rm -f "$weights/best.onnx"

echo
echo "Saved tfjs model to: $dest"
