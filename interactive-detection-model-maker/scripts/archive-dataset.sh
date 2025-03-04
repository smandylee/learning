#!/bin/bash
set -e
set -o pipefail

name="dataset-tongue-single"

rm -rf "$name.zip"
zip -r "$name.zip" dataset

echo "Dataset archived in $name.zip"
