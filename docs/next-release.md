# Team and KontrolCore Server: published

Team and KontrolCore Server were released in 6.280.0 (2026-11-17) and the site describes them. The pages are always built now (the old
`KONTROL_NEXT` switch is fixed on in `tools/build.mjs`):

- `/team-test-automation/`, `/distributed-browser-automation/`, `/headless-test-server/`, the rewritten local-and-remote and headless guides,
  three more cards on the Guides page and the home page, a Team and servers band on the home page, and a Team and servers section on `/features/`.
- `/pricing/` has the Team and Server rows. The team pack sizes and prices on the team page (Team 5 $79, Team 10 $149, Team 25 $329, one-off) are the
  suggested ones from the extension repo (`CLAUDE.md`); there are **no buy buttons yet**: add each pack's Stripe link when the packs are live.
- `content/privacy-table.html` lists the Team, KontrolCore Server and server download channels, as the extension's Settings does.
- The legal pages are copied from the extension repo with `node tools/sync-legal-to-website.js` (run it from the extension repo, pointing at this checkout).
- The manuals for the installed version are copied with `node tools/sync-manuals-to-website.js <this checkout> --release` (from the extension repo).

## Facts to keep in step with the extension repo
Servers: Windows and Linux installers (Ubuntu 22.04 and 24.04, Debian 12 and systems built on them); the Windows installer is not code-signed yet, so
"Windows warns" stays on the server page until it is. Up to ten servers per licence key, none using a device seat, free in a team pack. The free trial
does not include Team or servers. Remote runs are on by default on each machine. The Docker image is not mentioned anywhere on the site, on purpose.

## Still to do by hand
- Team pack buy buttons: the owner gave three Stripe links on 2026-11-17 but they are **test-mode links** (`buy.stripe.com/test_...`), so they are not on the site. Add each pack's live link next to its row in the team pack table (`teamPrice` in `tools/build.mjs`).
- (Done: the Edge Add-ons link is next to the Chrome Web Store one in the footer, the home page, the Standard plan and the closing band.)
- Search Console: submit the new sitemap and request indexing for the new pages; re-run the Rich Results Test.
- Re-check the features page against the next release (labels are not shared with a team yet; the manuals' Team screenshots are from before the review screen rework).
