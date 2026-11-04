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
   - whether to name Google Firebase on the site, and the team channel on the privacy page
   - whether a headless server reports into the team results grid like any other machine
   - how to set up a server machine, what it needs, and how it is licensed and priced
2. `KONTROL_NEXT=1 node tools/build.mjs`. It refuses to finish while any marker is left. Commit the result.
3. Also needed before release, outside these pages:
   - the pricing page needs its own team-pack section (it is not part of this switch)
   - the privacy page (`content/privacy-table.html` and `legal/src/privacy.html`) must list the team channel, and the terms (`legal/src/terms.html`)
     need the team-pack section drafted in the extension repo (`design/terms-team-packs-draft.md`)
   - the extension's own help and the Chrome Web Store listing
   - the free trial does not include team features (the pages already say so)
   - re-run the Rich Results Test and submit the new sitemap in Search Console

## Not claimed
Nothing on these pages promises a date. "Headless" appears only for the server, as you described it. Distributed runs are described as the repo
builds them today: each machine opts in to remote runs (off by default), runs the exact versions named, and says why when it cannot.
