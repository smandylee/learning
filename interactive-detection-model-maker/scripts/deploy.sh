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

if [ -z "$PM2_NAME" ]; then
  echo "PM2_NAME is not set in .env"
  exit 1
fi

npm run build
npm run build:lib

rsync -SavLP \
  --exclude 'public/saved_models' \
  dist \
  public \
  src \
  migrations \
  *.ts \
  package.json \
  tsconfig.json \
  "$SERVER:$PROJECT_DIR/"

ssh "$SERVER" "
  source .nvm/nvm.sh && \
  cd '$PROJECT_DIR' && \
  pnpm install && \
  npx knex migrate:latest && \
  pm2 reload '$PM2_NAME' || \
  pm2 start --name '$PM2_NAME' dist/src/main.js && \
  pm2 log '$PM2_NAME'
"
