
## Checking the build

`node tools/check-built.mjs` fails when the committed pages differ from what `node tools/build.mjs` produces. It runs on every pull request (`.github/workflows/check-built.yml`).
