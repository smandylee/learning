#!/bin/bash
# ssh login for manual deploy setup (e.g. to setup nginx and run seed)
set -e
set -o pipefail

ssh -t orar "
  cd ~/orar-recorder
  \$0 --login
"
