#!/bin/bash
set -e
set -o pipefail

install="npm i --legacy-peer-deps"
hash slnpm 2> /dev/null && install="slnpm"
hash yarn 2> /dev/null && install="yarn"
hash pnpm 2> /dev/null && install="pnpm i --prefer-offline"

python="python"
hash python3 2> /dev/null && python="python3"

if [ ! -f python_modules/bin/activate ]; then
  $python -m venv python_modules
fi
source python_modules/bin/activate
pip install -r requirements.txt &

$install
npm run db:setup

echo "==============================================================================="
echo "| Hint: You may run 'npm start' in another terminal to start data annotation. |"
echo "==============================================================================="

echo "Importing videos to database..."
npm run seed

echo "Finished videos import to database."
echo ""
echo "Run 'npm start' to start the server"
