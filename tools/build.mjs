// Builds the whole site: index.html, the product pages, how it works, features, pricing, privacy and security, the licence page,
// the blog (blog/src/*.md -> blog/*.html, blog/posts.json) and the four policy pages (legal/src/*.html, copied from the extension repo).
// No dependencies: run `node tools/build.mjs` and commit the output. Cloudflare Pages serves the files as they are.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { diagrams } from './diagrams.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STORE = 'https://chromewebstore.google.com/detail/kontrol/hbalnnammdojlihomnbnmohaelllfmgo';
const EDGE = 'https://microsoftedge.microsoft.com/addons/detail/kontrolcore/loojaondknoacaeiamhbngndcegjadkc';
const BUY = 'https://buy.stripe.com/28E9AV2NFbxI3N3fOfa3u01';
const API = 'https://kontrol-license.plingwood.workers.dev';
const SITE = 'https://www.kontrolcore.com';
const OG_IMAGE = `${SITE}/images/og-image.jpg`;
const sitemapPaths = new Set(['/']);
const NAV = [['/products/', 'Products'], ['/news/', 'News'], ['/how-it-works/', 'How it works'], ['/features/', 'Features'], ['/pricing/', 'Pricing'], ['/privacy-and-security/', 'Privacy and security'], ['/blog/', 'Blog'], ['/account/', 'Your licence']];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Every page is written as <name>/index.html and linked as /<name>/, which any static host serves.
const ROUTES = ['news', 'how-it-works', 'pricing', 'privacy-and-security', 'account', 'privacy', 'privacy-mobile', 'terms', 'refunds', 'security'];
const fixLinks = (html) => html
  .replace(new RegExp(`href="/(${ROUTES.join('|')})"`, 'g'), 'href="/$1/"')
  .replace(/href="\/blog\/([a-z0-9-]+)"/g, 'href="/blog/$1/"');
const pretty = (f) => (/(^|\/)index\.html$/.test(f) ? f : f.replace(/\.html$/, '/index.html'));
const out = (file, html) => { const f = join(ROOT, pretty(file)); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, fixLinks(html)); };

// ---------------------------------------------------------------- markdown (the small subset the posts use)
function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => (/^(\/|https:\/\/|mailto:)/.test(u) ? `<a href="${u}">${t}</a>` : m));
}
function markdown(src) {
  const html = [], toc = [];
  let list = false, para = [];
  const flush = () => { if (para.length) { html.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const closeList = () => { if (list) { html.push('</ul>'); list = false; } };
  for (const line of src.split('\n')) {
    let m;
    if ((m = line.match(/^(##|###) (.+)$/))) {
      flush(); closeList();
      const id = slugify(m[2]), level = m[1].length;
      if (level === 2) toc.push({ id, text: m[2] });
      html.push(`<h${level} id="${id}">${inline(m[2])} <a class="anchor" href="#${id}" aria-label="Link to this section">#</a></h${level}>`);
    } else if ((m = line.match(/^- (.+)$/))) {
      flush(); if (!list) { html.push('<ul class="plain">'); list = true; }
      html.push(`<li>${inline(m[1])}</li>`);
    } else if (!line.trim()) { flush(); closeList(); }
    else para.push(line.trim());
  }
  flush(); closeList();
  return { html: html.join('\n'), toc };
}
function frontMatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('missing front matter');
  const meta = {};
  for (const l of m[1].split('\n')) { const i = l.indexOf(':'); meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  meta.tags = (meta.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  return { meta, body: m[2] };
}

// ---------------------------------------------------------------- page shell
const BRAND = `<a class="brand" href="/"><img src="/images/kontrolcore-mark.svg" alt="" width="30" height="30"><span><b>Kontrol</b><span>Core</span></span></a>`;
function shell({ file, path, title, desc, body, script, noindex = false, type = 'website', ld = null }) {
  const route = path || (file.endsWith('/') ? file : `${file}/`);
  const url = SITE + route;
  if (!noindex) sitemapPaths.add(route);
  const nav = NAV.map(([h, t]) => `<a href="${h}"${file.startsWith(h) && h !== '/' ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}<link rel="canonical" href="${url}">
<meta name="theme-color" content="#f6f7f9" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14161a" media="(prefers-color-scheme: dark)">
<meta property="og:site_name" content="KontrolCore">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="KontrolCore: web automation and testing on your own machines">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/images/favicon-64.png" type="image/png">
<link rel="apple-touch-icon" href="/images/favicon-180.png">
<link rel="stylesheet" href="/style.css?v=7">${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site">
  <div class="wrap bar">
    ${BRAND}
    <nav aria-label="Main">${nav}</nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site">
  <div class="wrap foot">
    ${BRAND}
    <p class="links"><a href="${STORE}">Chrome Web Store</a> <a href="${EDGE}">Microsoft Edge Add-ons</a> <a href="/privacy">Privacy</a> <a href="/privacy-mobile">Mobile app privacy</a> <a href="/terms">Terms</a> <a href="/refunds">Refunds</a> <a href="/security">Security</a></p>
  </div>
</footer>${script ? `\n<script src="${script}" defer></script>` : ''}
</body>
</html>
`;
}

// ---------------------------------------------------------------- building blocks
const section = (inner, cls = '') => `<section${cls ? ` class="${cls}"` : ''}><div class="wrap">${inner}</div></section>`;
const hero = ({ eyebrow = '', title, lead = '', actions = '', extra = '' }) => section(`${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}${actions ? `<p class="actions">${actions}</p>` : ''}${extra}`, 'hero');
const head = (title, lead = '') => `<div class="head"><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</div>`;
const rows = (items) => `<ul class="rows">${items.map(([t, p, href]) => `<li>${href ? `<a class="t" href="${href}">${t}</a>` : `<h3>${t}</h3>`}<p>${p}</p></li>`).join('')}</ul>`;
const cols = (items, two = false) => `<div class="cols${two ? ' two' : ''}">${items.map(([t, p]) => `<div><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>`;
const bullets = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const storeButtons = `<a class="btn primary" href="${STORE}">Add to Chrome</a> <a class="btn" href="${EDGE}">Add to Edge</a>`;
const closing = (title = 'Start with one scenario.', lead = 'Install it, record one scenario and see what it tells you.') => section(`<div class="head"><h2>${title}</h2><p class="lead">${lead}</p></div><p class="actions">${storeButtons} <a class="btn" href="/pricing/">See pricing</a></p>`);
const shot = (caption) => `<figure class="shot"><img src="/images/app-builder.jpg" alt="The KontrolCore workspace: an explorer of scenarios, suites and components, a list of steps, a step editor and a live preview" width="1600" height="867" loading="lazy"><figcaption>${caption}</figcaption></figure>`;
const CHECK = '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const DASH = '<svg class="ic off" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const cell = (v) => v === 1 ? `${CHECK}<span class="sr">Included</span>` : v === 0 ? `${DASH}<span class="sr">Not included</span>` : v;
const table = (headers, trs, cls = '') => `<div class="tablewrap"><table${cls ? ` class="${cls}"` : ''}><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${trs.join('')}</tbody></table></div>`;

// ---------------------------------------------------------------- the products (the launch pages: what the suite is made of)
const PRODUCTS = [
  { slug: 'kontrolcore', name: 'KontrolCore', role: 'Visual authoring', headline: 'Build scenarios in your browser.', line: 'Record interactions, assemble steps and add checks. Run, test and debug in Chrome or Edge.',
    details: [['Record or assemble', 'Create tests visually in Chrome or Edge, then test and debug them.'], ['Move between tools', 'Exchange scenario files with KontrolCore Code without loss.'], ['Start free', 'Standard includes the builder, Test and Debug; Pro adds unattended workflows.']] },
  { slug: 'code', name: 'KontrolCore Code', pill: 'Beta access with Pro', role: 'Code-based authoring', headline: 'Work with scenario files and the CLI.', line: 'An alternative authoring path for developers working with scenario files and command-line workflows.',
    details: [['Author as code', 'Work with scenario files, an engine and command-line workflows.'], ['Round trip', 'Open the same scenario in the visual builder without loss.'], ['Choose your execution', 'Run locally or on your own Server. Code does not require Team.']] },
  { slug: 'server', name: 'KontrolCore Server', role: 'Unattended execution', headline: 'Run on your own machines.', line: 'Execute automation unattended on your infrastructure, with schedules, and results back in your own Results.',
    details: [['Unattended execution', 'Run headless browsers on Windows or Linux.'], ['Schedules and queue', 'Execute scenarios authored in either the extension or KontrolCore Code.'], ['Join your team', 'A server joins your team through your Hub and runs the suites you send it.']] },
  { slug: 'hub', name: 'KontrolCore Hub', role: 'Self-hosted coordination', headline: 'Keep your team on your own network.', line: 'Team scenarios, change requests, runs and the audit record, held on a machine you own.',
    details: [['Your network', 'Run Hub on a Windows or Linux machine you own, reachable over your network or VPN.'], ['One place for the team', 'Shared scenarios and suites, change requests, runs on every machine and the audit record.'], ['A manager in your browser', 'See its status, back it up and update it from a page on the Hub machine.']] },
  { slug: 'mobile', name: 'KontrolCore Mobile', role: 'Alerts and commands', headline: 'Stay connected to your automation.', line: 'Receive alerts and issue commands from your phone while automation runs on your own machines.',
    details: [['Free Android app', 'Mobile is free across the suite and takes no device seat.'], ['Act on alerts', 'Receive failure alerts and issue run or stop commands.'], ['Across authoring paths', 'Stay connected whether tests were built visually or as code.']] },
];
// One icon and colour per product (colours in style.css, .pi.<slug>).
const ICON_PATHS = {
  kontrolcore: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18"/><path d="M11 12.5l6 2.6-2.6.8-.9 2.6z"/>',
  code: '<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.5 5l-3 14"/>',
  server: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01M12 7.5h4M12 16.5h4"/>',
  hub: '<circle cx="12" cy="12" r="2.8"/><circle cx="12" cy="4.5" r="1.8"/><circle cx="5.2" cy="17" r="1.8"/><circle cx="18.8" cy="17" r="1.8"/><path d="M12 9.2V6.3M9.6 13.5L6.7 16M14.4 13.5l2.9 2.5"/>',
  mobile: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
};
const productIcon = (p) => `<span class="pi ${p.slug}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[p.slug]}</svg></span>`;
const DIAGRAMS = diagrams(ICON_PATHS, (slug) => productIcon({ slug }));
const named = (p) => `${productIcon(p)}<span>${esc(p.name)}${pillOf(p)}</span>`;
const pillOf = (p) => (p.pill ? ` <span class="pill beta">${esc(p.pill)}</span>` : '');
const productRows = rows(PRODUCTS.map((p) => [named(p), `${esc(p.line)}`, `/products/${p.slug}/`]));

// Extra sections on the pages of the two products that are built and released today.
const SEATS = table(['Extra seats', 'Price, once'], [['5 seats', '$79'], ['10 seats', '$149'], ['25 seats', '$329']].map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`));
const EXTRA = {
  kontrolcore: [
    section(head('Build, run and be told') + cols([
      ['Build without code', 'Record yourself using the site, or list the steps by hand. Elements are found by visible text, label or accessible name, so steps read like "Click Pay now".'],
      ['Run it your way', 'Once, on a loop or on a schedule. Run Now, Test and Debug work on anything, on any plan.'],
      ['Know when it breaks', 'Results, metrics and a screenshot of the failed step stay in the extension. Alerts go to your desktop, your phone or a webhook.'],
    ])),
    section(head('Work as a team', 'Team is part of KontrolCore, with Pro.') + cols([
      ['Shared scenarios', 'Team scenarios are read-only on each machine. A change goes through a change request, which is accepted or rejected, with reviewers when you ask for them.'],
      ['Review', 'Compare versions step by step, comment on a step, approve or request changes. An audit tab keeps a searchable record.'],
      ['Run on every machine', 'Send one suite to every machine in the team and read each machine\'s answer as one session.'],
    ]) + `<p>Team data is kept on a KontrolCore Hub your team runs. Team is included with Pro, with a seat for each of the three devices on your licence. To add machines or other people, buy more seats: a one-off payment with no subscription. Teammates join with your team code and need no key of their own.</p>${SEATS}<p class="note">Servers take no seat. The free 30-day trial does not include Team. Refundable within 30 days.</p>`, ''),
  ],
  server: [
    section(head('Install and connect') + `<p>Download the server from the Servers tab in KontrolCore (a licence is needed; the free trial does not include it). There is a Windows download and a Linux installer for Ubuntu 22.04 and 24.04, Debian 12 and systems built on them, such as Linux Mint. The Windows download is not code-signed yet, so Windows warns before it runs.</p><p>The installer shows a server code. In the Servers tab, add the server's address and the code, and it joins your team as a machine. Another computer works the same way; between computers every request is encrypted. A server uses Chromium, or the Edge or Chrome installed on that machine.</p>`),
    section(head('Several servers, one run at a time') + `<p>The Servers tab lists your servers, each with Start, Stop, Restart, its schedules and its console. A server runs one run at a time and queues the rest, so more servers means more runs at once. Each server has its own browser profile, so it is signed in once to the sites your tests use, and a check tells you when a sign-in has expired.</p><p>One licence key covers up to ten servers and none uses a device seat. Servers never take a team seat.</p>`),
  ],
};

out('products.html', shell({ file: '/products/', path: '/products/', title: 'KontrolCore products: one connected automation suite', desc: 'Visual authoring, Code, Server, Hub and Mobile: author scenarios, run them on your own machines and stay informed.', body: [
  hero({ eyebrow: 'Products', title: 'One suite, five products.', lead: 'Author visually or as code, run unattended on your own machines, coordinate on your own network and stay connected from your phone.' }),
  section(head('Overview', 'Start with KontrolCore. Add the others when you need them.') + DIAGRAMS.map),
  section(rows(PRODUCTS.map((p) => [named(p), `<strong>${esc(p.role)}.</strong> ${esc(p.line)}`, `/products/${p.slug}/`]))),
  closing(),
].join('\n') }));
for (const p of PRODUCTS) {
  out(`products/${p.slug}.html`, shell({ file: `/products/${p.slug}/`, path: `/products/${p.slug}/`, title: `${p.name}: ${p.role.toLowerCase()}`, desc: `${p.line}`, body: [
    hero({ eyebrow: productIcon(p) + esc(p.name) + " · " + esc(p.role) + (p.pill ? ` <span class="pill beta">${esc(p.pill)}</span>` : ''), title: esc(p.headline), lead: esc(p.line), actions: p.slug === 'kontrolcore' ? `${storeButtons} <a class="btn" href="/pricing/">See pricing</a>` : `<a class="btn" href="/products/">All products</a>`, extra: p.slug === 'kontrolcore' ? shot('The workspace: explorer, step list, step editor and live preview.') : '' }),
    section(head('What it does') + rows(p.details)),
    ...(EXTRA[p.slug] || []),
    section(head('The rest of the suite') + rows(PRODUCTS.filter((q) => q.slug !== p.slug).map((q) => [named(q), esc(q.line), `/products/${q.slug}/`]))),
    closing(),
  ].join('\n') }));
}

// ---------------------------------------------------------------- home
const HOME_LD = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'KontrolCore', url: `${SITE}/`, logo: `${SITE}/images/kontrolcore-mark.png` },
  { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'KontrolCore', publisher: { '@id': `${SITE}/#org` } },
  { '@type': 'SoftwareApplication', name: 'KontrolCore', applicationCategory: 'DeveloperApplication', operatingSystem: 'Chrome, Edge', url: `${SITE}/`, downloadUrl: STORE, image: OG_IMAGE,
    description: 'Automation and testing for web apps and APIs: build visually or as code, run in your browser or on your own servers, share with your team and get told when something fails.',
    offers: [{ '@type': 'Offer', name: 'Standard', price: '0', priceCurrency: 'USD' }, { '@type': 'Offer', name: 'Pro', price: '29', priceCurrency: 'USD', description: 'One-off payment, no subscription, covers up to three devices' }], publisher: { '@id': `${SITE}/#org` } },
] };
out('index.html', shell({ file: '/', path: '/', title: 'KontrolCore: web automation and testing on your own machines', desc: 'Automate and test web apps and APIs, visually or as code, on your own machines. Free to start, Pro is a one-off $29. No cloud subscription.', ld: HOME_LD, body: [
  hero({ title: 'Automate, test and watch your web apps, on your own machines.', lead: 'Build visually or as code, run on your desktop or your servers, share with your team and control it from your phone. No cloud subscription.',
    actions: `${storeButtons} <a class="btn" href="/products/">Explore the suite</a>`, extra: `<p class="note">Free to start. Pro is a one-off $29, with one key for up to three devices.</p>${shot('The KontrolCore workspace: explorer, step list, step editor and live preview.')}` }),
  section(head('What you can do with it') + cols([
    ['Test web apps', 'Record a journey or write its steps, add checks, and debug it with breakpoints. Group scenarios into suites with one verdict.'],
    ['Test APIs', 'Send requests, check the status, body and response time, keep a value and use it in the next step.'],
    ['Automate the repetitive', 'Variables, loops, reusable components and runs over rows of data: fill forms, collect values, upload files.'],
    ['Watch and alert', 'Run on a loop or a schedule and be told on your desktop, your phone or a webhook when something changes or fails.'],
    ['Work as a team', 'Share scenarios, review changes, run a suite on every machine and keep an audit record on your own Hub.'],
    ['Run unattended', 'Put it on your own servers, start it from a pipeline or your phone, and read the results where you work.'],
  ])),
  section(head('One suite', 'Choose how you author and where you run. The pieces fit together.') + productRows),
  section(head('Pick how you build and where you run', 'Use one square or all of them. Nothing here needs a cloud subscription.') + DIAGRAMS.grid),
  section(head('Free, with an optional Pro') + `<div class="plans">
    <article><h3>Standard</h3><p class="price">Free</p><ul><li>Every action and check step, and the recorder</li><li>Run Now, Test and Debug of anything</li><li>Results, metrics and notifications</li><li>Phone remote control and AI features</li><li>Up to three Loops at once</li></ul></article>
    <article><h3>Pro</h3><p class="price">$29 <span>one-off, no subscription</span></p><ul><li>Scheduled runs, and Loops down to 15 seconds</li><li>Video recording, the Workflow editor and logic steps</li><li>Team and KontrolCore Server on your own devices</li><li>One key for up to three devices</li></ul></article></div><p class="actions"><a class="btn" href="/pricing/">Compare plans</a></p>`),
  section(head('Your data stays yours') + cols([
    ['Local by default', 'Scenarios, results and settings stay in your browser unless you turn on something that sends them elsewhere.'],
    ['Every send is listed', 'Each way KontrolCore can send something is shown in Settings, with a receipt of what was sent.'],
    ['Quiet in the browser', 'When no scenario is running in a tab, nothing of KontrolCore runs in it.'],
  ]) + `<p><a href="/privacy-and-security/">Privacy and security</a></p>`),
  closing(),
].join('\n') }));

// ---------------------------------------------------------------- how it works
out('how-it-works.html', shell({ file: '/how-it-works/', title: 'How KontrolCore works: author, run and stay informed', desc: 'Record or list the steps of a website test, run it once, on a loop or on a schedule, on your own machines, and get told when it fails.', body: [
  hero({ eyebrow: 'How it works', title: 'Author. Run. Stay informed.', lead: 'Choose how you author and where you run. Everything stays on machines you own.' }),
  section(rows([
    ['1. Author', 'Record what you do on a page or add steps yourself in the visual builder, or write scenario files with KontrolCore Code. Every action and check step is free; Pro adds logic steps and the Workflow editor.'],
    ['2. Run', 'Run once while you work, repeat on a loop, or run on a schedule. Run Now, Test and Debug work on anything. For unattended work, run on KontrolCore Server on your own infrastructure.'],
    ['3. Stay informed', 'Results and metrics stay with you. Alerts go to your desktop, your phone or a webhook, and Mobile lets you act on them.'],
    ['4. Coordinate', 'Team shares scenarios through reviewed change requests. Your Hub keeps the team data on your network.'],
  ])),
  closing(),
].join('\n') }));

// ---------------------------------------------------------------- features
const FEATURES = [
  ['Build without code', ['Record clicks, typing, dropdown choices and hovers, including new tabs and frames.', 'Every action and check step is free to build and test: go to a page, click, type, hover, scroll, press a key, wait, switch tab.', 'Checks: text, element visible, element count, URL, attribute, looks the same, accessible (WCAG), media, failed requests, broken links, API requests, and a watched number.', 'Elements are found by visible text, label or accessible name, so steps survive a redesign. Self Heal suggests a replacement when an element has moved.', 'Run the same steps with different data from a CSV.']],
  ['Variables, components and logic', ['Extract a value, set a variable, wait until, upload a file, set storage or a cookie.', 'Components: reusable steps with inputs, used by many scenarios.', 'Pro adds If/Else, While, For each, Break, Stop Loop and Run Scenario, and the Workflow editor.']],
  ['Run it your way', ['Once, on a loop or on a schedule. Free allows up to three loops at once, at least five minutes apart; Pro goes down to 15 seconds.', 'Test runs once and stores nothing. Debug steps through with breakpoints.', 'Suites run several scenarios with one verdict, by hand (free), on a schedule or as a monitoring window (Pro). A suite can follow a label.', 'Start a scenario from your phone, or from a pipeline with a script (Pro).']],
  ['See what happened', ['Every run keeps its result, timings and a screenshot of a failed step.', 'Failures are grouped by cause, and a bug report is one click to copy.', 'Metrics show averages, percentiles, streaks and reliability, with charts for load time, step time and pass rate.']],
  ['Get told', ['A scenario that keeps failing is one incident, not one alert per run, and recovery is announced.', 'Rules read as sentences and go to your desktop, your phone (ntfy) or a webhook.', 'Watch a page tells you when some text appears or disappears.']],
  ['Team and servers', ['Shared team scenarios with change requests and review, team projects and an audit, on your own Hub.', 'Run a suite on every machine and read each answer as one session.', 'KontrolCore Server runs headless on Windows or Linux with schedules, a queue and a one-time visible sign-in.']],
  ['AI, if you want it', ['Off by default, with your own Anthropic key: draft a scenario from a goal, suggest checks, explain a failure.']],
];
out('features.html', shell({ file: '/features/', title: 'KontrolCore features: build, run, monitor and get alerted', desc: 'A no-code recorder, every action and check, loops and schedules, suites, metrics, alerts, Team and servers. Runs in your own browser. No subscription.', body: [
  hero({ eyebrow: 'Features', title: 'Everything you need to automate and test the web.', lead: 'Build a scenario once, then test it, run it on a schedule, share it with your team or run it on your own servers.' }),
  ...FEATURES.map(([t, items]) => section(`<div class="cols two"><div><h2>${t}</h2></div><div>${bullets(items)}</div></div>`)),
  section(head('What it does not do') + bullets(['KontrolCore is a browser extension for Chrome and Edge: it tests in those browsers only.', 'There are no cloud runs: nothing runs on servers we host.', 'It does not automate mobile apps or native desktop apps.'])),
  closing(),
].join('\n') }));

// ---------------------------------------------------------------- pricing
const ROWS = [['Every action and check step', 1, 1], ['Once runs, Run Now, Test, Debug', 1, 1], ['Recorder, results and metrics', 1, 1], ['Notifications and phone remote control', 1, 1], ['AI features (your own key)', 1, 1], ['Suites, run by hand', 1, 1], ['Loops', 'Up to 3 at once, 5 minutes or more apart', 'More Loops, down to 15 seconds'], ['Scheduled runs and suites', 0, 1], ['Video recording of runs', 0, 1], ['Workflow editor', 0, 1], ['Logic steps and the one-time code step', 'Build, test and debug', 'Run unattended'], ['Team: shared scenarios, review, run on every machine', 0, 'Your own three devices, plus extra seats'], ['KontrolCore Server', 0, 'Up to ten servers per key, no device seat']];
out('pricing.html', shell({ file: '/pricing/', title: 'KontrolCore pricing: free, or $29 once with no subscription', desc: 'KontrolCore Standard is free. Pro is a one-off $29 with no subscription, covers up to three of your devices and is refundable for 30 days. Extra team seats are one-off too.', body: [
  hero({ eyebrow: 'Pricing', title: 'Free to use. Pay once for Pro.', lead: 'No subscription. One key covers up to three of your devices.' }),
  section(`<div class="plans">
    <article><h2>Standard</h2><p class="price">Free</p><ul><li>Every action and check step, and the recorder</li><li>Run Now, Test and Debug of anything</li><li>Results, metrics and notifications</li><li>Phone remote control and AI features</li><li>Up to three Loops at once</li><li>Suites run by hand</li></ul><p class="actions">${storeButtons}</p></article>
    <article><h2>Pro</h2><p class="price">$29 <span>one-off, no subscription</span></p><ul><li>Scheduled runs and suites</li><li>More Loops, down to 15 seconds</li><li>Video recording of runs</li><li>The Workflow editor and logic steps</li><li>Team and KontrolCore Server on your own devices</li><li>One key for up to three of your devices</li></ul><p class="actions"><a class="btn primary" href="${BUY}">Buy Pro</a></p><p class="note">Refundable within 30 days (<a href="/refunds">refund policy</a>). You can also try Pro free for 30 days from the Upgrade window inside KontrolCore.</p></article></div>`),
  section(head('What is in each plan') + table(['Feature', 'Standard', 'Pro'], ROWS.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${cell(b)}</td><td>${cell(c)}</td></tr>`))),
  section(head('Extra team seats', 'For more machines or other people. A one-off payment added to your Pro licence, no subscription. Servers take no seat.') + SEATS + `<p class="note">Count machines, not people. If you already have Pro on the machine you buy the pack with, that machine does not use one of the pack's places. The free trial does not include Team. Refundable within 30 days.</p>`),
].join('\n') }));

// ---------------------------------------------------------------- privacy and security
out('privacy-and-security.html', shell({ file: '/privacy-and-security/', title: 'Privacy and security in KontrolCore', desc: 'What KontrolCore can send off your computer, when it does, and how to report a security problem. Nothing runs in the background of ordinary browsing.', body: [
  hero({ eyebrow: 'Privacy and security', title: 'What leaves your computer, and when.', lead: 'The extension does not run in the background of ordinary browsing. Each data transfer is listed below, and the same list is shown in Settings under "What leaves this computer".' }),
  section(head('Your network is the data boundary') + cols([
    ['Hub', 'Team data, results history, schedules and server fleet coordination stay on your machine, reached over your network or VPN.'],
    ['Licence service', 'Hosted licence checks only: keys, seats and trials. Signed tickets are checked offline.'],
    ['Migration', 'Existing hosted team data moves to Hub on request, then is deleted from the hosted team database.'],
  ])),
  section(head('What can leave your computer') + readFileSync(join(ROOT, 'content/privacy-table.html'), 'utf8')),
  section(`<div class="cols two"><div><h2>This website</h2><p>This website does not use analytics, trackers or cookies.</p><p>The one place it sends anything is the <a href="/account">licence page</a>: when you press Look up or Release seat, your licence key (and, for a release, the reference of the seat) goes to <code>kontrol-license.plingwood.workers.dev</code>, the same service the extension uses. The page keeps the key in memory only.</p><p>The full <a href="/privacy">privacy policy</a> is on its own page.</p></div><div><h2>Reporting a security problem</h2><p>Email <a href="mailto:kontrolapplication@gmail.com">kontrolapplication@gmail.com</a> with "Security" in the subject, and please keep details private until it is fixed.</p><p>Scope and what to expect are on the <a href="/security">security page</a>.</p></div></div>`),
].join('\n') }));

// ---------------------------------------------------------------- the licence page
out('account.html', shell({ file: '/account/', title: 'Your KontrolCore licence', desc: 'Look up a KontrolCore licence key to see which devices hold a seat and free one.', script: '/js/account.js', noindex: true, body: [
  hero({ eyebrow: 'Your licence', title: 'Manage your licence.', lead: 'Look up your licence key to manage device seats. No account or password required.' }),
  section(`<form id="lookup" class="card" data-api="${API}" novalidate>
      <label class="field"><span>Licence key</span><input id="key" name="key" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="mono" required></label>
      <p class="actions"><button class="btn primary" type="submit">Look up</button> <button class="btn" type="button" id="clear" hidden>Clear</button></p>
      <p class="note">Your key is sent to the KontrolCore licence service (<code>kontrol-license.plingwood.workers.dev</code>) and nowhere else. This page does not store it, set cookies or use analytics. Closing or reloading the page forgets it.</p>
    </form>
    <div id="result" role="status" aria-live="polite" tabindex="-1"></div>
    <noscript><p>This page needs JavaScript to look up a key.</p></noscript>
    <h2 style="margin-top:48px">Other things you may need</h2>
    ${bullets(['Your key was shown on the page you reached after buying.', 'A refund within 30 days: see the <a href="/refunds">refund policy</a>.', 'To free the seat on the device you are using, you can also use "Release this device" in the Upgrade window inside KontrolCore.'])}`),
].join('\n') }));

// ---------------------------------------------------------------- the blog
const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const readingMinutes = (text) => Math.max(1, Math.round(text.split(/\s+/).length / 220));
const tagChips = (tags) => `<span class="tags">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</span>`;
const posts = readdirSync(join(ROOT, 'blog/src')).filter((f) => f.endsWith('.md')).map((f) => {
  const { meta, body } = frontMatter(readFileSync(join(ROOT, 'blog/src', f), 'utf8'));
  return { slug: f.replace(/\.md$/, ''), ...meta, minutes: readingMinutes(body), ...markdown(body) };
}).sort((a, b) => b.date.localeCompare(a.date));
for (const p of posts) {
  const toc = p.toc.length > 1 ? `<aside class="toc" aria-label="On this page"><strong>On this page</strong><ul>${p.toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ul></aside>` : '';
  out(`blog/${p.slug}.html`, shell({
    file: '/blog/', path: `/blog/${p.slug}/`, type: 'article', title: `${p.title} - KontrolCore blog`, desc: p.summary, script: '/js/blog.js',
    ld: { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.summary, datePublished: p.date, dateModified: p.date, mainEntityOfPage: `${SITE}/blog/${p.slug}/`, image: OG_IMAGE, author: { '@type': 'Organization', name: 'KontrolCore', url: SITE }, publisher: { '@type': 'Organization', name: 'KontrolCore', url: SITE, logo: { '@type': 'ImageObject', url: `${SITE}/images/kontrolcore-mark.png` } } },
    body: [
      hero({ eyebrow: '<a href="/blog/">Blog</a>', title: esc(p.title), lead: esc(p.summary), extra: `<p class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read · ${tagChips(p.tags)}</p>` }),
      section(`<div class="post-layout"><article class="post-body">${p.html}<p class="actions"><button class="btn" type="button" data-copy-link>Copy link</button> <a class="btn primary" href="${STORE}">Add to Chrome</a></p><p class="note"><a href="/blog/">All posts</a></p></article>${toc}</div>`),
    ].join('\n'),
  }));
}
out('blog/posts.json', JSON.stringify(posts.map(({ slug, title, date, tags, summary, minutes }) => ({ slug, title, date, tags, summary, minutes })), null, 2) + '\n');
const allTags = [...new Set(posts.flatMap((p) => p.tags))].sort();
const list = posts.map((p) => `<li class="post" data-tags="${esc(p.tags.join(','))}" data-text="${esc((p.title + ' ' + p.summary + ' ' + p.tags.join(' ')).toLowerCase())}"><h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2><p class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read · ${tagChips(p.tags)}</p><p>${esc(p.summary)}</p></li>`).join('\n');
out('blog/index.html', shell({ file: '/blog/', title: 'KontrolCore blog', desc: 'Plain notes on website testing with KontrolCore: how it works, what leaves your computer, and what each plan includes.', script: '/js/blog.js', body: [
  hero({ eyebrow: 'Blog', title: 'Plain notes on how KontrolCore works.', extra: `<div class="filters" id="filters" hidden><label class="field"><span>Search posts</span><input type="search" id="q" autocomplete="off" placeholder="For example: loop, privacy"></label><div class="chips" role="group" aria-label="Filter by tag">${allTags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div><p class="note" id="count" role="status" aria-live="polite"></p></div>` }),
  section(`<ul class="posts" id="posts">${list}</ul><p class="note" id="none" hidden>No posts match. Clear the search or pick another tag.</p>`),
].join('\n') }));

// ---------------------------------------------------------------- the policy pages: the extension repo's text, in the site's shell
for (const [src, file, route] of [['privacy', 'privacy.html', '/privacy'], ['privacy-mobile', 'privacy-mobile.html', '/privacy-mobile'], ['terms', 'terms.html', '/terms'], ['refunds', 'refunds.html', '/refunds'], ['security', 'security.html', '/security']]) {
  const raw = readFileSync(join(ROOT, 'legal/src', `${src}.html`), 'utf8');
  const title = raw.match(/<title>(.*?)<\/title>/s)[1];
  const desc = raw.match(/<meta name="description" content="(.*?)">/s)[1];
  const main = raw.match(/<main>([\s\S]*?)<\/main>/)[1];
  const h1 = main.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  const updated = (main.match(/<p class="updated">([\s\S]*?)<\/p>/) || [, ''])[1];
  const rest = main.replace(/<div class="brand">[\s\S]*?<\/div>/, '').replace(/<h1>[\s\S]*?<\/h1>/, '').replace(/<p class="updated">[\s\S]*?<\/p>/, '');
  out(file, shell({ file: route, title, desc, body: [hero({ eyebrow: 'Legal', title: h1, lead: updated }), section(`<div class="legal">${rest}</div>`)].join('\n') }));
}


// ---------------------------------------------------------------- news: product announcements only, newest first (add an entry at the top; small changes stay in the release notes inside the product)
const NEWS = [
  { id: 'workflow', date: '2026-11-19', accent: 'kc', tags: ['KontrolCore'], title: 'Tests that think: variables, loops and components', blurb: 'Keep a value from the page and use it later, loop over lists and elements, and reuse a set of steps as a component. Build more realistic scenarios without writing code.', links: [['See what KontrolCore does', '/products/kontrolcore/']] },
  { id: 'team-server', date: '2026-11-17', accent: 'team', tags: ['KontrolCore', 'Team', 'Server'], title: 'Team and KontrolCore Server are here', blurb: 'Share scenarios with your team and review every change like code. Run a suite on every machine, or unattended on your own servers, with schedules and a queue.', links: [['KontrolCore Team', '/products/kontrolcore/'], ['KontrolCore Server', '/products/server/']] },
  { id: 'edge', date: '2026-11-17', accent: 'edge', tags: ['KontrolCore'], title: 'KontrolCore is now on Microsoft Edge', blurb: 'The same extension, now on the Edge Add-ons store as well as the Chrome Web Store. One licence key works in both.', links: [['Get it for Edge', EDGE]] },
  { id: 'new-name', date: '2026-11-06', accent: 'kc', tags: ['KontrolCore'], title: 'Kontrol is now KontrolCore', blurb: 'A new name, a new logo and a new website. And you can try Pro free for 30 days from inside KontrolCore.', links: [['See pricing', '/pricing/']] },
];
const NEWS_TAGS = ['KontrolCore', 'Team', 'Server'];
const newsDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const entry = (n) => `<article class="entry ${n.accent}" id="${n.id}" data-tags="${n.tags.join(',')}">
  <p class="meta"><time datetime="${n.date}">${newsDate(n.date)}</time>${n.tags.map((t) => `<span class="pill ${t.toLowerCase()}">${t}</span>`).join('')}</p>
  <h2><a href="#${n.id}">${n.title}</a></h2><p class="blurb">${n.blurb}</p>
  <p class="actions">${n.links.map(([l, h], i) => `<a class="btn${i === 0 ? ' primary' : ''}" href="${h}">${l}</a>`).join(' ')}</p>
</article>`;
out('news.html', shell({ file: '/news/', title: 'KontrolCore news: new products and announcements', desc: 'New products and announcements from KontrolCore: Team, KontrolCore Server, Microsoft Edge and more.', script: '/js/news.js', body: [
  hero({ title: 'News', lead: 'New products and announcements.', extra: `<div class="filters" id="filters" hidden><div class="chips" role="group" aria-label="Filter by product"><button type="button" class="chip" data-tag="" aria-pressed="true">All</button>${NEWS_TAGS.map((t) => `<button type="button" class="chip" data-tag="${t}" aria-pressed="false">${t}</button>`).join('')}</div></div>` }),
  section(`<div class="entries" id="entries">${NEWS.map(entry).join('')}</div><p class="note" id="none" hidden>Nothing under this filter.</p>`),
  closing(),
].join('\n') }));

// ---------------------------------------------------------------- 404, redirects, sitemap, robots
writeFileSync(join(ROOT, '404.html'), fixLinks(shell({ file: '/404', path: '/404/', noindex: true, title: 'Page not found - KontrolCore', desc: 'That page does not exist on the KontrolCore site.', body: [
  hero({ eyebrow: 'Error 404', title: 'That page does not exist.', lead: 'The address may be mistyped, or the page may have moved. Try one of these instead:' }),
  section(rows([['Products', 'The suite and what each part does.', '/products/'], ['Features', 'What KontrolCore can do.', '/features/'], ['Pricing', 'Free, or Pro for a one-off $29.', '/pricing/'], ['Blog', 'Plain notes on how it works.', '/blog/']])),
].join('\n') })));
// Old addresses keep working: hosts that read a _redirects file (Cloudflare, Netlify) send them to the new pages.
const MOVED = [['/products/expert/', '/products/code/'], ['/guides/', '/how-it-works/'], ['/qa-automation-testing/', '/features/'], ['/no-code-testing/', '/products/kontrolcore/'], ['/local-and-remote-execution/', '/how-it-works/'], ['/headless-vs-real-browser/', '/products/server/'], ['/team-test-automation/', '/products/kontrolcore/'], ['/distributed-browser-automation/', '/products/server/'], ['/headless-test-server/', '/products/server/']];
writeFileSync(join(ROOT, '_redirects'), [
  '# Generated by tools/build.mjs.',
  '/index.html / 301',
  ...ROUTES.map((r) => `/${r}.html /${r}/ 301`),
  '/features.html /features/ 301',
  '/blog/index.html /blog/ 301',
  ...posts.map((p) => `/blog/${p.slug}.html /blog/${p.slug}/ 301`),
  ...MOVED.flatMap(([a, b]) => [`${a} ${b} 301`, `${a.replace(/\/$/, '')}.html ${b} 301`]),
].join('\n') + '\n');
// GoDaddy (Apache) reads neither _redirects nor _headers, so the same rules are written as .htaccess: redirects from the list above, headers from _headers.
const redirectRules = readFileSync(join(ROOT, '_redirects'), 'utf8').split('\n').filter((l) => l.startsWith('/')).map((l) => l.split(' ')).map(([from, to]) => (
  from === '/index.html' || from === '/blog/index.html'
    // only when the browser asked for the file by name: Apache also asks for it itself to answer the folder, which would loop
    ? `RewriteCond %{THE_REQUEST} \\s${from.replace(/\./g, '\\.')}[\\s?]\nRewriteRule ^ ${to} [R=301,L]`
    : `RewriteRule ^${from.slice(1).replace(/\./g, '\\.').replace(/\/$/, '/?')}$ ${to} [R=301,L]`));
const headerRules = readFileSync(join(ROOT, '_headers'), 'utf8').trim().split(/\n\s*\n/).map((block) => {
  const [path, ...lines] = block.split('\n');
  const set = lines.map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; });
  const env = path === '/*' ? '' : 'kc_' + path.replace(/[^a-z]+/gi, '_').replace(/^_|_$/g, '');
  const match = path.endsWith('/*') ? `^${path.slice(0, -1)}` : `^${path.replace(/\/$/, '')}(/(index\\.html)?)?$`;
  const headers = set.map(([k, v]) => `Header always set ${k} "${v}"${env ? ` env=${env}` : ''}`);
  return env ? [`SetEnvIf Request_URI "${match}" ${env}`, ...headers].join('\n') : headers.join('\n');
});
// '/account' and '/account/' share one block in .htaccess
writeFileSync(join(ROOT, '.htaccess'), [
  '# Generated by tools/build.mjs from _redirects and _headers. Do not edit.',
  'Options -Indexes',
  'ErrorDocument 404 /404.html',
  'AddType font/woff2 .woff2',
  '<IfModule mod_rewrite.c>', 'RewriteEngine On', ...redirectRules, '</IfModule>',
  '<IfModule mod_headers.c>', ...new Set(headerRules), '</IfModule>',
].join('\n') + '\n');
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...sitemapPaths].sort().map((r) => `  <url><loc>${SITE}${r}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /test-pages/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`built ${sitemapPaths.size} indexed pages, ${posts.length} posts and 4 policy pages`);
