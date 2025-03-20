#!/bin/bash
set -e
set -o pipefail

source .env

if [ -z "$SERVER" ]; then
  echo "SERVER is not set in .env"
  exit 1
fi

if [ -z "$PROJECT_DIR" ]; then
  echo "PROJECT_DIR is not set in .env"
  exit 1
fi

rsync -SavLP \
  model-url.txt \
  public \
  "$SERVER:$PROJECT_DIR/"
