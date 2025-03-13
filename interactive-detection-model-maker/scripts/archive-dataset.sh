#!/bin/bash
set -e
set -o pipefail

if [ -z "$name" ]; then
  read -p "name of dataset (e.g. dataset-tongue-single): " name
fi

rm -rf "$name.zip"
zip -r "$name.zip" dataset

echo "Dataset archived in $name.zip"
