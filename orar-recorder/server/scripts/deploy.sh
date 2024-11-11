#!/bin/bash
set -e
set -o pipefail

npx tsc-macro
npm run build
npm run build:test
npx tsc

rsync -SavLP \
  package.json \
  tsconfig.json \
  dist \
  public \
  migrations \
	*.ts \
	src \
  orar:~/orar-recorder

rsync -SavLP \
  uploads/action \
  orar:~/orar-recorder/uploads

ssh orar "
cd ~/orar-recorder && \
source ~/.nvm/nvm.sh && \
pnpm i && \
npx knex migrate:latest && \
npx ts-node seed.ts && \
pm2 reload orar-recorder
"
