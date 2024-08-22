#!/bin/bash
set -e
set -o pipefail

rsync -SavLP feelingss.ai:~/orar-recorder/uploads/sample res
