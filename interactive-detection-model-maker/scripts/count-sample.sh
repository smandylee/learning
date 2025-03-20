#!/bin/bash
set -e
set -o pipefail

images="$(sqlite3 db.sqlite3 "select count(*) from image")"
boxes="$(sqlite3 db.sqlite3 "select count(*) from bounding_box")"
keypoints="$(sqlite3 db.sqlite3 "select count(*) from keypoint")"

echo "images: $images"
echo "boxes: $boxes"
echo "keypoints: $keypoints"
