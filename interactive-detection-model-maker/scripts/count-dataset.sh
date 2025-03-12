#!/bin/bash
set -e
set -o pipefail

echo "total: $(find dataset -type f | grep labels | wc -l) samples"
echo
echo "train: $(find dataset/train -type f | grep labels | wc -l) samples"
echo "val: $(find dataset/val -type f | grep labels | wc -l) samples"
echo "test: $(find dataset/test -type f | grep labels | wc -l) samples"
