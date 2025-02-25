# orar-recorder

## Development

```bash
cd server
./scripts/init.sh
npm start
```

This install the dependencies and setup databases.

## Update from Git

```bash
git fetch
gitk --all
## [manually] review the remote changes
## [manually] commit local changes if necessary
git merge
```

Updates may involve changes in dependencies and database schema, please run the init script again after updating from git.
