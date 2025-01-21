#!/bin/bash
set -e
set -o pipefail

npx tsc-macro
npm run build
npx tsc

rsync -SavLP \
  --exclude public/videos \
  package.json \
  tsconfig.json \
  dist \
  public \
  migrations \
	*.ts \
	src \
  orar:~/orar-recorder

rsync -SavLP \
  sEMG-store/package.json \
  sEMG-store/migrations \
  sEMG-store/*.ts \
  orar:~/orar-recorder/sEMG-store

rsync -SavLP \
  uploads/action \
  orar:~/orar-recorder/uploads

ssh orar "
cd ~/orar-recorder && \
cd sEMG-store && \
source ~/.nvm/nvm.sh && \
set -x && \
time pnpm i && \
time npx knex migrate:latest && \
cd .. && \
time pnpm i && \
time npx knex migrate:latest && \
time npx ts-node seed.ts && \
time pm2 reload orar-recorder
"
