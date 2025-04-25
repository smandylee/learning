#!/bin/bash
set -e
set -o pipefail

sqlite3 empty.sqlite3 '.backup db.sqlite3'

npx knex migrate:latest
npm run seed
