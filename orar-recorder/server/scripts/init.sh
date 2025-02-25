set -e

npm i --legacy-peer-deps
npm run db:setup

cd sEMG-store
npm i --legacy-peer-deps
npm run db:setup

cd ../../client
npm i --legacy-peer-deps

cd ../../orar-app
npm i --legacy-peer-deps
