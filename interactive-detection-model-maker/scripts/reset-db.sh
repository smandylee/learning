#!/bin/bash
set -e
set -o pipefail

sqlite3-cp empty.sqlite3 db.sqlite3

npx knex migrate:latest
npm run seed
