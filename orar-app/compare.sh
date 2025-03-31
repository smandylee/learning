#!/bin/bash
set -e
set -o pipefail

if [ $# != 1 ]; then
  echo >&2 "Error: expect relative path to file/directory in argument"
  exit 1
fi

meld "$1" ../../orar-app-demo/orar-app/"$1"
