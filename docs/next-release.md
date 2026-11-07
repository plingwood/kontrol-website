# The next release: team runs and headless servers

The team features and the headless test server are not released. The site has pages ready for them, **off by default**: a normal
`node tools/build.mjs` does not generate, link or list them in the sitemap, and the live site says nothing about them.

## What is prepared (all in `tools/build.mjs`, inside `if (NEXT)`)
- `/team-test-automation/`: shared scenarios, second-person review, the review screen, Run on team, joining a team, price.
- `/distributed-browser-automation/`: "Local and distributed browser automation", with an example results grid (labelled as an example).
- `/headless-test-server/`: a machine in a team can be a server that runs tests headless.
- Rewritten versions of two existing guides (`/local-and-remote-execution/`, `/headless-vs-real-browser/`) that stop saying KontrolCore is only a
  real-Chrome, single-machine tool, plus three more cards on the Guides page and the home page.
- The feature is called "team features" on the site, never by its codename. The product name is KontrolCore.

## Look at it
`KONTROL_NEXT=preview node tools/build.mjs` builds everything, with each open question shown as a yellow `[[OWNER: ...]]` marker.
Do not commit that output: undo it with `git checkout -- . && git clean -fd`.

## Publish it at release
1. Answer each marker (search `OWN(` in `tools/build.mjs`) and replace it with the real text. Today they are:
   - team pack sizes and prices (after the team-pack terms are approved)
   - whether to name Google Firebase on the team page (the privacy policy already names it)
   - where the server installer or Docker image is downloaded from, and which operating systems are supported at release
     (the repo says the Docker image is private for now)
   - confirm that one licence key covers up to ten servers, that none counts as a device, and that the free trial does not include servers
     (the repo's design notes say so, KON-410, but it is a licensing decision to confirm)
2. `KONTROL_NEXT=1 node tools/build.mjs`. It refuses to finish while any marker is left. Commit the result.
3. Also needed before release, outside these pages:
   - the pricing page needs its own team-pack section (it is not part of this switch)
   - the privacy page (`content/privacy-table.html` and `legal/src/privacy.html`) must list the team channel, and the terms (`legal/src/terms.html`)
     need the team-pack section drafted in the extension repo (`design/terms-team-packs-draft.md`)
   - the extension's own help and the Chrome Web Store listing
   - the free trial does not include team features (the pages already say so)
   - re-run the Rich Results Test and submit the new sitemap in Search Console

## The features page
`/features/` describes what the released product does today and is live. With `KONTROL_NEXT` set, its "What it does not do" section swaps to
a version that no longer says "not headless" and links to the server page. At release also:
- the repo's next version renames "test sessions" to "suites" and changes several screens: re-read the features page and the guides against the new manual
- the features page lists the free and Pro features as of today: check it against the new release's tiers

## Facts for the server and team pages
They come from the extension repo (`design/kontrol-server.md`, `server/README.md`): the server is the real extension in a headless Chromium, joins the team as a
machine, can keep a schedule that runs with your browser closed, supports a one-time visible sign-in, and between computers uses an encrypted link. Re-check them against the
release before publishing.

## The privacy and terms pages already cover the team and the server
`legal/src/privacy.html` and `terms.html` are copied from the extension repo and now describe the team feature, team packs, the server and server downloads.
That text is live on the site, so the team feature is already public there. The "What can leave your computer" table on the privacy and security
page (`content/privacy-table.html`) does not list the team and server channels yet: add them when the team pages go live. Refunds and security pages
were not re-copied: compare them with the extension repo too.

## Not claimed
Nothing on these pages promises a date. "Headless" appears only for the server, as you described it. Distributed runs are described as the repo
builds them today: each machine opts in to remote runs (off by default), runs the exact versions named, and says why when it cannot.
