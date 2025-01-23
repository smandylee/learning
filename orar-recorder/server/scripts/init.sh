set -e

npm i --legacy-peer-deps
npm run db:setup

cd sEMG-store
npm i --legacy-peer-deps
npm run db:setup
