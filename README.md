
## Building

`node tools/build.mjs` writes every page; `style.css` is the only stylesheet.

## Checking the build

`node tools/check-built.mjs` fails when the committed pages differ from what `node tools/build.mjs` produces. It runs on every pull request (`.github/workflows/check-built.yml`).

## Test pages

`/test-pages/` holds one small static page for each KontrolCore step type (see `test-pages/index.html`), for running KontrolCore against. They are hand-written, not built, and kept out of search with `noindex` and `Disallow` in `robots.txt`. `_headers` allows same-site framing there for the frame page.
