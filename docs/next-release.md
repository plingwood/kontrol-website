# Notes for the next release

The site was rewritten in December 2026 to match the KontrolCore 2.0 interface: one stylesheet (`style.css`), one generator (`tools/build.mjs`, which writes every page including the home page), a real product screenshot (`images/app-builder.jpg`) and no decorative artwork.

- Pages: home, `/products/` and one page per product (KontrolCore, Code, Server, Hub, Mobile), how it works, features, pricing, privacy and security, blog, licence page and the four legal pages. The old guide pages redirect (`_redirects`).
- Legal pages are copied from the extension repo with `node tools/sync-legal-to-website.js` (run from the extension repo); manuals with `node tools/sync-manuals-to-website.js <this checkout> --release`.
- Team packs (Team 5 $79, Team 10 $149, Team 25 $329) are shown with no buy buttons: add each pack's live Stripe link (not a `test_` link) next to its row in `TEAM_PACKS` in `tools/build.mjs`.
- Code (shown with a "Beta access with Pro" pill), Hub and Mobile are described as the launch pages did; re-check them against what is built before the next release.
- Retake `images/app-builder.jpg` when the workspace look changes. Run `node tools/build.mjs` and `node tools/check-built.mjs` before every pull request.
