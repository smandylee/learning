#!/bin/bash
set -e
set -o pipefail

install="npm i --legacy-peer-deps"
hash slnpm 2> /dev/null && install="slnpm"
hash yarn 2> /dev/null && install="yarn"
hash pnpm 2> /dev/null && install="pnpm i --prefer-offline"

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
