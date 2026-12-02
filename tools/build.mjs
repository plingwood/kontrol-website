// Builds every page except the home page (index.html is written by hand): how it works, pricing, privacy and security,
// the licence page, the blog (blog/src/*.md -> blog/*.html, blog/posts.json) and the four policy pages
// (legal/src/*.html, kept as they come from the extension repo, -> privacy.html, terms.html, refunds.html, security.html).
// No dependencies: run `node tools/build.mjs` and commit the output. Cloudflare Pages serves the files as they are.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STORE = 'https://chromewebstore.google.com/detail/kontrol/hbalnnammdojlihomnbnmohaelllfmgo';
const EDGE = 'https://microsoftedge.microsoft.com/addons/detail/kontrolcore/loojaondknoacaeiamhbngndcegjadkc';
const BUY = 'https://buy.stripe.com/28E9AV2NFbxI3N3fOfa3u01';
const API = 'https://kontrol-license.plingwood.workers.dev';
const SITE = 'https://www.kontrolcore.com';
const OG_IMAGE = `${SITE}/images/og-image.jpg`;
const sitemapPaths = new Set(['/']);
const FONT_PRELOADS = `<link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>`;
const NAV = [['/', 'Home'], ['/products/', 'Products'], ['/how-it-works', 'How it works'], ['/features/', 'Features'], ['/guides/', 'Guides'], ['/pricing', 'Pricing'], ['/privacy-and-security', 'Privacy and security'], ['/blog/', 'Blog'], ['/account', 'Your licence']];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Every page is written as <name>/index.html and linked as /<name>/, which any static host serves (no clean-URL feature needed).
// Hosts that do offer clean URLs redirect /<name> to /<name>/, so old links keep working.
const ROUTES = ['how-it-works', 'pricing', 'privacy-and-security', 'account', 'privacy', 'terms', 'refunds', 'security'];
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

// ---------------------------------------------------------------- shared graphics
const CHIP = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<symbol id="chip" viewBox="0 0 160 160"><g class="ic-chip">
<rect x="36" y="36" width="88" height="88" rx="10"/><rect x="50" y="50" width="60" height="60" rx="6" class="inner"/>
<path d="M20 58h16M20 80h16M20 102h16M124 58h16M124 80h16M124 102h16M58 20v16M80 20v16M102 20v16M58 124v16M80 124v16M102 124v16"/>
<path class="gem" d="M80 64l13 7.5v17L80 96l-13-7.5v-17z"/></g></symbol>
</defs></svg>
`;
const GRID = '<g class="grid"><path d="M0 0h1440M0 85h1440M0 170h1440M0 255h1440M0 340h1440M0 425h1440M0 0v440M120 0v440M240 0v440M360 0v440M480 0v440M600 0v440M720 0v440M840 0v440M960 0v440M1080 0v440M1200 0v440M1320 0v440M1440 0v440"/></g>';
const PAGE_TRACES = ``;
// A chip with traces running out to both sides, and floating labels around it (decorative).
const heroArt = () => `<div class="stage heroart" aria-hidden="true"><img class="heroart-mark" src="/images/kontrolcore-aurora.svg" alt="" width="220" height="220"></div>`;
const tick = '<span class="mk pass"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>';
const dotRed = '<span class="rdot"></span>';

// Illustrations reused from the home page.
const VIS = {
  build: `<div class="vis"><svg viewBox="0 0 240 150" aria-hidden="true">
<rect class="fr" x="8" y="8" width="224" height="134" rx="10"/><path class="ln" d="M8 34h224"/><circle class="d" cx="22" cy="21" r="3.5"/><circle class="d" cx="34" cy="21" r="3.5"/><circle class="d" cx="46" cy="21" r="3.5"/>
<rect class="el b" x="30" y="56" width="84" height="30" rx="7"/><path class="ln" d="M30 106h130M30 120h96"/>
<path class="cur" d="M96 82l22 10-9 3 5 9-5 3-5-9-6 6z"/>
<path class="dash" d="M200 60c-20 6-40 4-62 24"/>
<g class="recpill"><rect x="150" y="42" width="72" height="22" rx="11"/><circle cx="164" cy="53" r="4.5"/><text x="174" y="57">Recording</text></g></svg></div>`,
  run: `<div class="vis"><svg viewBox="0 0 240 150" aria-hidden="true">
<g class="row"><circle class="okc" cx="34" cy="38" r="10"/><path class="okp" d="M29 38l4 4 7-8"/><rect class="bar" x="54" y="33" width="88" height="10" rx="5"/></g>
<g class="row"><circle class="okc" cx="34" cy="75" r="10"/><path class="okp" d="M29 75l4 4 7-8"/><rect class="bar" x="54" y="70" width="64" height="10" rx="5"/></g>
<g class="row"><circle class="okc" cx="34" cy="112" r="10"/><path class="okp" d="M29 112l4 4 7-8"/><rect class="bar" x="54" y="107" width="76" height="10" rx="5"/></g>
<circle class="clk" cx="188" cy="75" r="34"/><path class="clk h" d="M188 55v20l14 9"/>
<path class="arr" d="M156 52a38 38 0 0 1 64-6M220 98a38 38 0 0 1-64 6"/><path class="arr" d="M222 34v14h-14M154 116v-14h14"/></svg></div>`,
  told: `<div class="vis"><svg viewBox="0 0 240 150" aria-hidden="true">
<rect class="fr" x="82" y="8" width="76" height="134" rx="14"/><path class="ln" d="M108 20h24"/>
<rect class="note" x="92" y="40" width="56" height="34" rx="8"/><circle class="rd" cx="103" cy="52" r="4"/><path class="ln" d="M112 52h28M100 64h40"/>
<rect class="note f" x="92" y="82" width="56" height="26" rx="8"/><path class="ln" d="M100 95h40"/>
<path class="wave" d="M60 70a28 28 0 0 0 0 20M48 62a42 42 0 0 0 0 36M180 70a28 28 0 0 1 0 20M192 62a42 42 0 0 1 0 36"/></svg></div>`,
  seats: `<div class="vis"><svg viewBox="0 0 240 150" aria-hidden="true">
<g class="dev"><rect class="fr" x="12" y="30" width="62" height="84" rx="9"/><rect class="scr" x="20" y="40" width="46" height="52" rx="4"/><path class="ln" d="M28 104h30"/><circle class="okc" cx="43" cy="66" r="10"/><path class="okp" d="M38 66l4 4 7-8"/></g>
<g class="dev"><rect class="fr" x="89" y="30" width="62" height="84" rx="9"/><rect class="scr" x="97" y="40" width="46" height="52" rx="4"/><path class="ln" d="M105 104h30"/><circle class="okc" cx="120" cy="66" r="10"/><path class="okp" d="M115 66l4 4 7-8"/></g>
<g class="dev free"><rect class="fr" x="166" y="30" width="62" height="84" rx="9"/><rect class="scr" x="174" y="40" width="46" height="52" rx="4"/><path class="ln" d="M182 104h30"/></g>
<text class="cap" x="120" y="138" text-anchor="middle">One key, up to three devices</text></svg></div>`,
  shield: `<div class="vis"><svg viewBox="0 0 240 150" aria-hidden="true">
<path class="fr" d="M120 12l54 18v40c0 32-22 54-54 68-32-14-54-36-54-68V30z"/>
<rect class="el b" x="98" y="62" width="44" height="34" rx="7"/><path class="lock" d="M106 62v-9a14 14 0 0 1 28 0v9"/><circle class="rd2" cx="120" cy="79" r="4.5"/><path class="ln" d="M120 83v7"/></svg></div>`,
};

// ---------------------------------------------------------------- page shell
function shell({ file, path, title, desc, body, script, noindex = false, type = 'website', ld = null }) {
  const route = path || (file.endsWith('/') ? file : `${file}/`);
  const url = SITE + route;
  if (!noindex) sitemapPaths.add(route);
  const nav = NAV.map(([h, t]) => `<a href="${h}"${h === file ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}<link rel="canonical" href="${url}">
<meta name="theme-color" content="#f4f5f8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#101318" media="(prefers-color-scheme: dark)">
<meta property="og:site_name" content="KontrolCore">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="KontrolCore: automate without complexity">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${OG_IMAGE}">
${FONT_PRELOADS}
<link rel="icon" href="/images/favicon-64.png" type="image/png">
<link rel="apple-touch-icon" href="/images/favicon-180.png">
<link rel="stylesheet" href="/style.css?v=2">
<link rel="stylesheet" href="/launch.css?v=3">${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
${CHIP}<a class="skip" href="#main">Skip to content</a>
<header class="site">
  <div class="wrap bar">
    <a class="brand" href="/"><img class="mark" src="/images/kontrolcore-aurora.svg" alt="" width="34" height="36"><span class="wm"><span class="wm-name"><b>Kontrol</b>Core</span><small>Automation platform</small></span></a>
    <nav aria-label="Main">${nav}</nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site">
  <div class="wrap foot">
    <a class="brand" href="/"><img class="mark" src="/images/kontrolcore-aurora.svg" alt="" width="34" height="36"><span class="wm"><span class="wm-name"><b>Kontrol</b>Core</span><small>Automation platform</small></span></a>
    <p class="links"><a href="${STORE}">Get it on the Chrome Web Store</a> <a href="${EDGE}">Get it on Microsoft Edge Add-ons</a> <a href="/features/">Features</a> <a href="/guides/">Guides</a> <a href="/privacy">Privacy</a> <a href="/terms">Terms</a> <a href="/refunds">Refunds</a> <a href="/security">Security</a></p>
  </div>
</footer>${script ? `\n<script src="${script}" defer></script>` : ''}
</body>
</html>
`;
}

// A short night band at the top of an inner page: eyebrow, title, lead, optional art on the right.
const pageHero = ({ eyebrow, title, lead = '', extra = '', art = '' }) => `<section class="band night page-hero">
  ${PAGE_TRACES}
  <div class="wrap${art ? ' split' : ''}">
    <div class="copy">
      ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
      <h1>${title}</h1>
      ${lead ? `<p class="lead">${lead}</p>` : ''}
      ${extra}
    </div>
    ${art}
  </div>
</section>`;

const closingBand = (title, lead) => `<section class="band night closing">
  
  <div class="wrap">
    <div class="lockup"><img class="mark" src="/images/kontrolcore-aurora.svg" alt="" width="150" height="158"><p class="lockup-name"><b>Kontrol</b>Core</p><p class="lockup-tag">Automation platform</p></div>
    <h2>${title}</h2>
    <p class="lead">${lead}</p>
    <p class="actions"><a class="btn primary big" href="${STORE}">Add to Chrome</a> <a class="btn big" href="${EDGE}">Add to Edge</a></p>
  </div>
</section>`;

const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const readingMinutes = (text) => Math.max(1, Math.round(text.split(/\s+/).length / 220));
const tagChips = (tags) => tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('');

// ---------------------------------------------------------------- how it works
const step = (n, title, copy, vis, rev) => `<section class="band${n % 2 ? '' : ' tinted'}">
  <div class="wrap split${rev ? ' rev' : ''}">
    <div class="copy">
      <div class="stepnum" aria-hidden="true">${n}</div>
      <h2 class="section-title">${title}</h2>
      ${copy}
    </div>
    ${vis}
  </div>
</section>`;
out('how-it-works.html', shell({
  file: '/how-it-works', title: 'How KontrolCore works — author, execute and coordinate', desc: 'Record or list the steps of a website test, run it once, on a loop or on a schedule, and get told when it fails. It all runs in your own Chrome browser.',
  body: [
    "<section class=\"band\"><div class=\"wrap launch\"><p class=\"launch-kicker\">THE LAUNCH WORKFLOW</p><h2>Choose how you author. Choose where you run.</h2><div class=\"suite-detail-grid\"><article class=\"suite-node\"><h3>Author</h3><p>Use the visual builder or Expert's scenario files and CLI. Move files between them without loss.</p></article><article class=\"suite-node\"><h3>Execute</h3><p>Run locally or on Server for unattended execution. Team is optional.</p></article><article class=\"suite-node\"><h3>Coordinate</h3><p>Hub keeps team data, results and schedules on your network. Mobile delivers alerts and commands.</p></article></div><p><a href=\"/products/\">Explore the suite architecture →</a></p></div></section>",
    pageHero({
      eyebrow: 'How it works', title: 'Build it. <span class="accent">Run it.</span> Get told.',
      lead: 'A scenario is a list of steps KontrolCore performs on a website. You build it, choose when it runs, and decide how you want to hear about failures.',
      art: heroArt([`${dotRed}Recording`, `${tick}<span>Scenario saved</span>`, 'Run on a loop']),
    }),
    step(1, 'Build a scenario', `<p class="lead">Use the recorder to capture what you do on a page, or add steps yourself. Every action and check step is available in the free version.</p>
      <ul class="plain"><li>Pro adds logic steps: If/Else, While, Break, Stop Loop and Run Scenario.</li><li>Pro also adds the Workflow editor, to arrange them.</li></ul>`, VIS.build, false),
    step(2, 'Run it', `<ul class="plain">
      <li><strong>Once:</strong> run a scenario a single time. Run Now, Test and Debug work on anything, on any plan.</li>
      <li><strong>Loop:</strong> repeat it. Free allows up to three Loops at once, at least 5 minutes between runs. Pro goes down to 15 seconds.</li>
      <li><strong>Schedule (Pro):</strong> run at set times.</li>
      <li><strong>Video (Pro):</strong> record a video of a run so you can see what happened.</li></ul>`, VIS.run, true),
    step(3, 'Get told', `<p class="lead">Results and metrics are kept in the extension. Notifications tell you when something fails.</p>
      <ul class="plain"><li>Send alerts to your phone, or to a webhook you set up.</li><li>Control KontrolCore from your phone.</li><li>AI features are off by default and use your own key.</li></ul>`, VIS.told, false),
    closingBand('Try it on your own site.', 'Install it, record one scenario, and see what it tells you.'),
  ].join('\n'),
}));

// ---------------------------------------------------------------- pricing
const CHECK = '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const DASH = '<svg class="ic off" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const cell = (v) => v === 1 ? `${CHECK}<span class="sr">Included</span>` : v === 0 ? `${DASH}<span class="sr">Not included</span>` : v;
const ROWS = [['Every action and check step', 1, 1], ['Once runs, Run Now, Test, Debug', 1, 1], ['Recorder, results and metrics', 1, 1], ['Notifications and phone remote control', 1, 1], ['AI features (your own key)', 1, 1], ['Visual preview', 1, 1], ['Loops', 'Up to 3 at once, 5 minutes or more apart', 'More Loops, down to 15 seconds'], ['Scheduled runs', 0, 1], ['Video recording of runs', 0, 1], ['Workflow editor', 0, 1], ['Logic steps: If/Else, While, Break, Stop Loop, Run Scenario', 'Build, test and debug', 'Run unattended'], ['One-time code step (authenticator codes)', 'Build, test and debug', 'Run unattended'], ['Suites, run by hand', 1, 1], ['Scheduled and monitoring suites', 0, 1], ['Team: shared scenarios, review, run on every machine', 0, 'On your own three devices, or a team pack'], ['KontrolCore Server: headless runs and schedules', 0, 'Up to ten servers per key, no device seat']];
out('pricing.html', shell({
  file: '/pricing', title: 'KontrolCore pricing — choose your automation tools', desc: 'KontrolCore Standard is free. KontrolCore Pro is a one-off $29 with no subscription, covers up to three of your devices, and is refundable for 30 days.',
  body: [
    "<section class=\"band\"><div class=\"wrap launch\"><p class=\"launch-kicker\">CHOOSE WHAT YOU NEED</p><h2>Two authoring paths. Independent operational choices.</h2><div class=\"tablecard\"><table><thead><tr><th>Authoring</th><th>Alone</th><th>With a team</th><th>On a server</th><th>On a hub</th></tr></thead><tbody><tr><th>Visual</th><td>Standard / Pro</td><td>Team</td><td>Server</td><td>Hub</td></tr><tr><th>Code</th><td>Expert</td><td>Expert + Team</td><td>Expert + Server</td><td>Expert + Hub</td></tr></tbody></table></div><p>Mobile is free across the suite and takes no device seat. The prices below apply to the browser extension and its existing team packs; no new Expert or Hub price is quoted here.</p><p><a href=\"/products/\">Compare products →</a></p></div></section>",
    pageHero({
      eyebrow: 'Pricing', title: 'Free to use. <span class="accent">Pay once</span> for Pro.',
      lead: 'No subscription. One key covers up to three of your devices.',
      art: heroArt(['$29, one-off', `${tick}<span>No subscription</span>`, 'Free for 30 days, inside KontrolCore']),
    }),
    `<section class="band"><div class="wrap">
  <div class="plans">
    <article>
      <svg class="deco" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="44"/><circle cx="60" cy="60" r="14"/><path d="M60 8v20M60 92v20M8 60h20M92 60h20"/></svg>
      <h2>Standard</h2><p class="price">Free</p>
      <ul class="plain"><li>Every action and check step, and the recorder</li><li>Run Now, Test and Debug of anything</li><li>Results, metrics and notifications</li><li>Phone remote control and AI features</li><li>Up to three Loops at once</li><li>Suites run by hand</li></ul>
      <p class="actions"><a class="btn" href="${STORE}">Add to Chrome</a> <a class="btn" href="${EDGE}">Add to Edge</a></p>
    </article>
    <article class="pro">
      <svg class="deco" viewBox="0 0 120 120" aria-hidden="true"><circle cx="40" cy="60" r="24"/><circle cx="40" cy="60" r="8"/><path d="M64 60h48M96 60v16M108 60v10"/></svg>
      <h2>Pro</h2><p class="price">$29 <span>one-off, no subscription</span></p>
      <ul class="plain"><li>Scheduled runs</li><li>More Loops, down to 15 seconds</li><li>Video recording of runs</li><li>The Workflow editor and logic steps</li><li>Scheduled and monitoring suites</li><li>Team and KontrolCore Server, on your own three devices (up to ten servers, no device seat)</li><li>One key for up to three of your devices</li></ul>
      <p class="actions"><a class="btn primary" href="${BUY}">Buy Pro</a></p>
      <p class="note">Refundable within 30 days. See the <a href="/refunds">refund policy</a>. You can also try Pro free for 30 days from inside KontrolCore, in the Upgrade window.</p>
    </article>
  </div>
</div></section>`,
    `<section class="band tinted"><div class="wrap">
  <h2 class="section-title">What is in each plan</h2>
  <div class="tablecard"><div class="tablewrap"><table>
    <thead><tr><th scope="col">Feature</th><th scope="col">Standard</th><th scope="col">Pro</th></tr></thead>
    <tbody>${ROWS.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${cell(b)}</td><td>${cell(c)}</td></tr>`).join('')}</tbody>
  </table></div></div>
</div></section>`,
    closingBand('Start free.', 'Install it, build a scenario, and upgrade only if you need schedules, faster Loops or video.'),
  ].join('\n'),
}));

// ---------------------------------------------------------------- privacy and security
const boundary = `<figure class="boundary" aria-label="Scenarios, results and settings stay inside your browser. Each way out is its own switch.">
        <svg viewBox="0 0 520 230" aria-hidden="true">
          <rect class="fr" x="8" y="8" width="300" height="214" rx="16"/>
          <text class="cap" x="26" y="34">Your browser</text>
          <rect class="pill" x="26" y="52" width="120" height="34" rx="9"/><text x="40" y="74">Scenarios</text>
          <rect class="pill" x="160" y="52" width="130" height="34" rx="9"/><text x="174" y="74">Results</text>
          <rect class="pill" x="26" y="100" width="120" height="34" rx="9"/><text x="40" y="122">Settings</text>
          <rect class="pill" x="160" y="100" width="130" height="34" rx="9"/><text x="174" y="122">Metrics</text>
          <text class="cap2" x="26" y="196">Nothing here is sent anywhere.</text>
          <g class="out"><path class="wire" d="M308 62h60M308 115h60M308 168h60"/>
            <g class="sw"><rect x="334" y="54" width="22" height="14" rx="7"/><circle cx="341" cy="61" r="4.5"/></g>
            <g class="sw"><rect x="334" y="107" width="22" height="14" rx="7"/><circle cx="341" cy="114" r="4.5"/></g>
            <g class="sw"><rect x="334" y="160" width="22" height="14" rx="7"/><circle cx="341" cy="167" r="4.5"/></g>
            <rect class="pill o" x="368" y="44" width="144" height="36" rx="9"/><text x="382" y="67">Phone alerts</text>
            <rect class="pill o" x="368" y="97" width="144" height="36" rx="9"/><text x="382" y="120">Webhooks</text>
            <rect class="pill o" x="368" y="150" width="144" height="36" rx="9"/><text x="382" y="173">AI, your own key</text></g>
        </svg>
        <figcaption class="note">An illustration. Each way out has its own switch, and they start off.</figcaption>
      </figure>`;
out('privacy-and-security.html', shell({
  file: '/privacy-and-security', title: 'Privacy and security in KontrolCore', desc: 'What the KontrolCore extension can send off your computer, when it does, and how to report a security problem. Nothing runs in the background of ordinary browsing.',
  body: [
    "<section class=\"band\"><div class=\"wrap launch\"><p class=\"launch-kicker\">SELF-HOSTED ARCHITECTURE</p><h2>Your network is the data boundary.</h2><div class=\"suite-detail-grid\"><article class=\"suite-node\"><h3>Hub</h3><p>Team data, results history, schedules and server fleet coordination stay on your machine, reached over your network or VPN.</p></article><article class=\"suite-node\"><h3>Licence service</h3><p>Hosted licence checks only: keys, trials and team packs. Signed tickets are checked offline.</p></article><article class=\"suite-node\"><h3>Migration</h3><p>Existing hosted team data moves to Hub on request, then is deleted from the hosted team database.</p></article></div><p>The detailed table below describes the browser extension's individual data transfers; it is not a complete Hub data inventory.</p></div></section>",
    pageHero({
      eyebrow: 'Privacy and security', title: 'What leaves your computer, <span class="accent">and when.</span>',
      lead: 'The KontrolCore browser extension does not run in the background of ordinary browsing. Its individual data transfers are listed below. The same list is shown inside KontrolCore, in Settings, under "What leaves this computer".',
      art: heroArt(['Runs in your browser', `${tick}<span>No analytics or trackers</span>`, 'Every send is listed']),
    }),
    `<section class="band"><div class="wrap split">
    <div class="copy"><h2 class="section-title">Your data stays where you made it</h2>
      <p class="lead">For local extension use, scenarios, results and settings stay in your browser. Each feature that can send something elsewhere is off until you turn it on, and each has its own switch.</p>
      <p>The table below lists browser extension transfers.</p></div>
    ${boundary}
  </div></section>`,
    `<section class="band tinted"><div class="wrap">
  <h2 class="section-title">What can leave your computer</h2>
  <div class="tablecard">${readFileSync(join(ROOT, 'content/privacy-table.html'), 'utf8')}</div>
</div></section>`,
    `<section class="band"><div class="wrap split top">
    <div class="copy"><h2 class="section-title">This website</h2>
      <p class="lead">This website does not use analytics, trackers or cookies.</p>
      <p>The one place it sends anything is the <a href="/account">licence page</a>: when you press Look up or Release seat, your licence key (and, for a release, the reference of the seat) goes to <code>kontrol-license.plingwood.workers.dev</code>, the same service the extension uses. The page keeps the key in memory only and forgets it when you close or reload it.</p>
      <p>The full <a href="/privacy">privacy policy</a> is on its own page.</p></div>
    <div class="copy"><h2 class="section-title">Reporting a security problem</h2>
      <p class="lead">Email <a href="mailto:kontrolapplication@gmail.com">kontrolapplication@gmail.com</a> with "Security" in the subject, and please keep details private until it is fixed.</p>
      <p>Scope and what to expect are on the <a href="/security">security page</a>.</p>
      ${VIS.shield}</div>
  </div></section>`,
  ].join('\n'),
}));

// ---------------------------------------------------------------- the licence page
out('account.html', shell({
  file: '/account', title: 'Your KontrolCore licence', desc: 'Look up a KontrolCore licence key to see which devices hold a seat and free one.', script: '/js/account.js', noindex: true,
  body: [
    pageHero({
      eyebrow: 'Your licence', title: 'See your seats, <span class="accent">free one.</span>',
      lead: 'Look up your licence key to see which devices hold a seat on it, and free one. There is no account, password or sign-in: the key is the only thing you need.',
      art: heroArt(['One key', `${tick}<span>Up to three devices</span>`, 'Nothing stored here']),
    }),
    `<section class="band"><div class="wrap">
  <div class="split">
    <form id="lookup" class="card" data-api="${API}" novalidate>
      <label class="field"><span>Licence key</span><input id="key" name="key" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="mono" required></label>
      <p class="actions"><button class="btn primary" type="submit">Look up</button> <button class="btn" type="button" id="clear" hidden>Clear</button></p>
      <p class="note">Your key is sent to the KontrolCore licence service (<code>kontrol-license.plingwood.workers.dev</code>) and nowhere else. This page does not store it, set cookies or use analytics. Closing or reloading the page forgets it.</p>
    </form>
    ${VIS.seats}
  </div>
  <div id="result" role="status" aria-live="polite" tabindex="-1"></div>
  <noscript><p>This page needs JavaScript to look up a key.</p></noscript>
</div></section>`,
    `<section class="band tinted"><div class="wrap">
  <h2 class="section-title">Other things you may need</h2>
  <ul class="plain wide">
    <li>Your key was shown on the page you reached after buying.</li>
    <li>A refund within 30 days: see the <a href="/refunds">refund policy</a>.</li>
    <li>To free the seat on the device you are using, you can also use "Release this device" in the Upgrade window inside KontrolCore.</li>
  </ul>
</div></section>`,
  ].join('\n'),
}));

// ---------------------------------------------------------------- the blog
const posts = readdirSync(join(ROOT, 'blog/src')).filter((f) => f.endsWith('.md')).map((f) => {
  const { meta, body } = frontMatter(readFileSync(join(ROOT, 'blog/src', f), 'utf8'));
  return { slug: f.replace(/\.md$/, ''), ...meta, minutes: readingMinutes(body), ...markdown(body) };
}).sort((a, b) => b.date.localeCompare(a.date));

for (const p of posts) {
  const toc = p.toc.length > 1 ? `<aside class="toc" aria-label="On this page"><strong>On this page</strong><ul class="plain">${p.toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ul></aside>` : '';
  out(`blog/${p.slug}.html`, shell({
    file: '/blog/', path: `/blog/${p.slug}/`, type: 'article', title: `${p.title} - KontrolCore blog`, desc: p.summary, script: '/js/blog.js',
    ld: { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.summary, datePublished: p.date, dateModified: p.date, mainEntityOfPage: `${SITE}/blog/${p.slug}/`, image: OG_IMAGE, author: { '@type': 'Organization', name: 'KontrolCore', url: SITE }, publisher: { '@type': 'Organization', name: 'KontrolCore', url: SITE, logo: { '@type': 'ImageObject', url: `${SITE}/images/kontrolcore-mark.png` } } },
    body: [
      pageHero({ eyebrow: '<a href="/blog/">Blog</a>', title: esc(p.title), lead: esc(p.summary), extra: `<p class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read · ${tagChips(p.tags)}</p>` }),
      `<section class="band"><div class="wrap post-layout">
  <article class="prose-body">
    ${p.html}
    <p class="actions"><button class="btn" type="button" data-copy-link>Copy link</button> <a class="btn primary" href="${STORE}">Add to Chrome</a></p>
    <p class="note"><a href="/blog/">All posts</a></p>
  </article>
  ${toc}
</div></section>`,
    ].join('\n'),
  }));
}
out('blog/posts.json', JSON.stringify(posts.map(({ slug, title, date, tags, summary, minutes }) => ({ slug, title, date, tags, summary, minutes })), null, 2) + '\n');

const allTags = [...new Set(posts.flatMap((p) => p.tags))].sort();
const list = posts.map((p) => `<li class="post" data-tags="${esc(p.tags.join(','))}" data-text="${esc((p.title + ' ' + p.summary + ' ' + p.tags.join(' ')).toLowerCase())}">
    <h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2>
    <p class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read · ${tagChips(p.tags)}</p>
    <p>${esc(p.summary)}</p>
  </li>`).join('\n  ');
out('blog/index.html', shell({
  file: '/blog/', title: 'KontrolCore blog', desc: 'Plain notes on website testing with KontrolCore: how it works, what leaves your computer, and what each plan includes.', script: '/js/blog.js',
  body: [
    pageHero({
      eyebrow: 'Blog', title: 'Plain notes on <span class="accent">how KontrolCore works.</span>',
      extra: `<div class="filters" id="filters" hidden>
      <label class="field"><span>Search posts</span><input type="search" id="q" autocomplete="off" placeholder="For example: loop, privacy"></label>
      <div class="chips" role="group" aria-label="Filter by tag">${allTags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
      <p class="note" id="count" role="status" aria-live="polite"></p>
    </div>`,
      art: heroArt(['Privacy', 'Plans', `${tick}<span>No tracking here</span>`]),
    }),
    `<section class="band"><div class="wrap">
  <ul class="posts" id="posts">
  ${list}
  </ul>
  <p class="note" id="none" hidden>No posts match. Clear the search or pick another tag.</p>
</div></section>`,
  ].join('\n'),
}));

// ---------------------------------------------------------------- the policy pages: the extension repo's text, in the site's shell
for (const [src, file, route] of [['privacy', 'privacy.html', '/privacy'], ['terms', 'terms.html', '/terms'], ['refunds', 'refunds.html', '/refunds'], ['security', 'security.html', '/security']]) {
  const raw = readFileSync(join(ROOT, 'legal/src', `${src}.html`), 'utf8');
  const title = raw.match(/<title>(.*?)<\/title>/s)[1];
  const desc = raw.match(/<meta name="description" content="(.*?)">/s)[1];
  const main = raw.match(/<main>([\s\S]*?)<\/main>/)[1];
  const h1 = main.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  const updated = (main.match(/<p class="updated">([\s\S]*?)<\/p>/) || [, ''])[1];
  // the extension repo's hosted pages carry their own logo block (two inline pictures) above the title: the site's header already has the logo
  const rest = main.replace(/<div class="brand">[\s\S]*?<\/div>/, '').replace(/<h1>[\s\S]*?<\/h1>/, '').replace(/<p class="updated">[\s\S]*?<\/p>/, '');
  out(file, shell({
    file: route, title, desc,
    body: [
      pageHero({ eyebrow: 'Legal', title: h1, lead: updated }),
      `<section class="band"><div class="wrap legal">${rest}</div></section>`,
    ].join('\n'),
  }));
}

// Old addresses (the pages used to be <name>.html) keep working: hosts that read a _redirects file (Cloudflare, Netlify) send them to the new ones.
writeFileSync(join(ROOT, '_redirects'), [
  '# Generated by tools/build.mjs. The pages used to be <name>.html; they are now <name>/.',
  '/index.html / 301',
  ...ROUTES.map((r) => `/${r}.html /${r}/ 301`),
  '/blog/index.html /blog/ 301',
  ...posts.map((p) => `/blog/${p.slug}.html /blog/${p.slug}/ 301`),
].join('\n') + '\n');


// ---------------------------------------------------------------- guides (target phrases: QA automation testing, no code, local or remote execution, headless, no subscription)
const section = (title, copy, vis = '', { rev = false, tinted = false } = {}) => `<section class="band${tinted ? ' tinted' : ''}">
  <div class="wrap${vis ? ` split${rev ? ' rev' : ''}` : ''}">
    <div class="copy"><h2 class="section-title">${title}</h2>${copy}</div>${vis}
  </div>
</section>`;
const GUIDES = [
  { slug: 'qa-automation-testing', title: 'QA automation testing without a QA team', card: 'Assertions, suites, schedules and alerts, run in your own Chrome.' },
  { slug: 'no-code-testing', title: 'No-code website testing in Chrome', card: 'Record a test and replay it, or build it from a list of steps. No code to write.' },
  { slug: 'local-and-remote-execution', title: 'Run tests locally, from your phone or from a pipeline', card: 'Local by default. Control it from your phone, or start it from a CI job or cron entry.' },
  { slug: 'headless-vs-real-browser', title: 'Headless browser testing vs a real browser', card: 'KontrolCore runs in a real Chrome window. When that is right, and how to export to Playwright.' },
];
// ---- The next release (team runs and headless servers). Built only when KONTROL_NEXT is set: "preview" to look at it, "1" to publish it.
// Off by default, so none of it is generated, linked or in the sitemap. Anything the repo and the owner have not told us is an OWN() marker;
// with KONTROL_NEXT=1 the build fails while any marker is left. See docs/next-release.md.
const NEXT = '1'; // Team and KontrolCore Server are released (6.280.0): their pages are always built
const ownerNotes = [];
const OWN = (what) => { ownerNotes.push(what); return `<mark class="owner">[[OWNER: ${what}]]</mark>`; };
if (NEXT) {
  GUIDES.push(
    { slug: 'team-test-automation', title: 'Team test automation: share scenarios, review changes, run on every machine', card: 'Shared scenarios, second-person review, and one session run on every machine in your team.' },
    { slug: 'distributed-browser-automation', title: 'Local and distributed browser automation', card: 'Run on this computer, or send one session to every machine in your team and see a result from each.' },
    { slug: 'headless-test-server', title: 'Run tests on a server, headless', card: 'A machine in your team can be a server that runs tests headless, with no browser window.' },
  );
}
const guideLinks = (except) => `<ul class="plain wide">${GUIDES.filter((g) => g.slug !== except).map((g) => `<li><a href="/${g.slug}/">${g.title}</a></li>`).join('')}</ul>`;
const priceNote = `<p>The free version has every action and check step. Pro is a one-off $29 with no subscription, and one key covers up to three of your devices. See <a href="/pricing/">pricing</a>.</p>`;
const guide = (g, { desc, eyebrow = 'Guide', heroTitle, lead, art, sections }) => out(`${g.slug}.html`, shell({
  file: '/guides/', path: `/${g.slug}/`, title: `${g.title} | KontrolCore`, desc,
  body: [pageHero({ eyebrow, title: heroTitle, lead, art }), ...sections, section('More guides', guideLinks(g.slug), '', { tinted: true }), closingBand('Try it on your own site.', 'Install it, record one scenario, and see what it tells you.')].join('\n'),
}));

guide(GUIDES[0], {
  desc: 'Automate QA checks in your own Chrome: assertions, suites, schedules and alerts. No code, no subscription: free, with Pro $29 once.',
  heroTitle: 'QA automation testing <span class="accent">without a QA team.</span>',
  lead: 'KontrolCore turns the checks a QA person runs by hand into scenarios that run in your own Chrome: on demand, on a loop, on a schedule, or from your build pipeline. Free to start, no subscription.',
  art: heroArt(['Assertions', `${tick}<span>Suites</span>`, 'No subscription']),
  sections: [
    section('The checks a scenario can make', `<p class="lead">Every action and check is in the free version.</p>
      <ul class="plain two"><li>Text is present, or absent</li><li>An element is visible</li><li>How many elements match</li><li>The URL contains something</li><li>An element's attribute</li><li>The page looks the same (visual match)</li><li>The page is accessible (WCAG)</li><li>Media is playing</li><li>No requests failed</li><li>No broken links</li><li>Send a request to an API</li><li>Watch a number</li></ul>
      <p>Around them, the usual actions: go to a page, click, type, hover, scroll, press a key, wait, go back or forward, and switch tab.</p>`, VIS.run),
    section('Group scenarios into a suite', `<p class="lead">One verdict for the whole site.</p>
      <p>A suite runs several scenarios one after another and says passed if every scenario passed, failed if any did. Use it for "is the whole site OK?" before a release.</p>
      <p>Each scenario runs once, as an ordinary run, so it shows in results and metrics and raises alerts like any other run. Running a suite by hand is free. Running it at a set time each day needs Pro.</p>`, VIS.build, { rev: true, tinted: true }),
    section('Repeat it with different data', `<p class="lead">Give a scenario a CSV and use <code>{{column}}</code> in its steps.</p>
      <p>The same scenario then runs for each row. Pro adds logic steps (If/Else, While, Break, Stop Loop and Run Scenario) and the Workflow editor for scenarios that need to make decisions.</p>`),
    section('Know the moment it fails', `<p>Results and metrics stay in the extension, with a screenshot of the failed step. Notifications tell you when something fails, and you can send alerts to your phone or to a webhook you set up. Pro adds video recording of runs.</p>${priceNote}`, VIS.told, { tinted: true }),
  ],
});

guide(GUIDES[1], {
  desc: 'Record a website test and replay it, or build it from a list of steps. No code to write, no subscription, and everything runs in your own browser.',
  heroTitle: 'No-code website testing <span class="accent">in Chrome.</span>',
  lead: 'Record yourself using the site, or list the steps by hand. There is no code to write, no subscription to pay for, and the test runs in your own browser.',
  art: heroArt(['No code', `${tick}<span>Record and replay</span>`, 'No subscription']),
  sections: [
    section('Record it, or list the steps', `<p class="lead">The recorder captures what you do on a page.</p>
      <p>If you would rather build it yourself, add steps from a list: go to a page, click, type, hover, scroll, press a key, wait, go back or forward, and switch tab. Pick an element on the page and KontrolCore keeps a small picture of it on the step.</p>`, VIS.build),
    section('Add checks without code', `<p>Choose a check from a list: text present or absent, an element visible, an element count, the URL, an element's attribute, the page looks the same, the page is accessible, no failed requests, no broken links. Every action and check is in the free version.</p>
      <p>See <a href="/qa-automation-testing/">QA automation testing</a> for the full list and for suites.</p>`, VIS.run, { rev: true, tinted: true }),
    section('Bring flows in, or take them out', `<p>Import a recording exported from Chrome's Recorder (DevTools, Recorder, Export, JSON), or export a scenario as a Playwright test file for <code>@playwright/test</code>. Steps with no equivalent in Playwright are left as comments, and you are told how many.</p>`),
    section('AI features, if you want them', `<p>AI features can help draft a scenario or suggest checks. They are off by default and use your own Anthropic key, and what they send is listed on the <a href="/privacy-and-security/">privacy and security page</a>.</p>${priceNote}`, VIS.shield, { tinted: true }),
  ],
});

guide(GUIDES[2], {
  desc: 'Run website tests in your own Chrome, control them from your phone, or start them from a CI pipeline or cron job on a machine where Chrome is open.',
  heroTitle: 'Run tests locally, <span class="accent">from your phone or a pipeline.</span>',
  lead: 'KontrolCore runs scenarios in the Chrome on your computer. You can control them from your phone, and Pro lets a CI job or cron entry run one and wait for the answer.',
  art: heroArt(['Local by default', `${tick}<span>Phone commands</span>`, 'Pipeline (Pro)']),
  sections: [
    section('Local by default', `<p class="lead">Scenarios run in your own Chrome, on your own computer.</p>
      <p>Each run uses its own window, opened without taking focus. Scenarios, results and settings stay in your browser unless you turn on something that sends them elsewhere, and every such feature is listed on the <a href="/privacy-and-security/">privacy and security page</a>.</p>`, VIS.build),
    section('Control it from your phone', `<p>Turn on phone alerts and phone commands and you can control KontrolCore from your phone through an ntfy topic you choose, with commands such as START, PAUSE, STOP, ACK, SNOOZE and STATUS followed by a scenario's name. Every command ends with a one-time code from your authenticator app, so a message on the topic cannot be replayed. Phone alerts and commands are free; the RUN command, used by pipelines, needs Pro.</p>`, VIS.told, { rev: true, tinted: true }),
    section('Run it from a pipeline or a cron job', `<p class="lead">Pro. A script posts <code>RUN</code> and the scenario's name, and waits for the answer.</p>
      <p>Copy <code>kontrol-run.sh</code> from the Channels screen. It needs only bash and curl. It exits 0 if the scenario passed, 1 if it failed, and 2 if KontrolCore could not run it, so a pipeline can tell "the site is broken" from "it did not run".</p>
      <p>The scenario must be a Once scenario with a unique name, and Chrome must be running on the computer with KontrolCore. KontrolCore checks the topic about once a minute, so a run starts up to a minute after the script asks.</p>`),
    section('What it is not', `<p>KontrolCore does not run your tests on servers we host. The browser is the one on the machine where KontrolCore is installed. To run tests on a server or a spare machine, open Chrome there with the extension and use the phone commands or the pipeline script to start them. It does not run scenarios across several machines at once.</p>
      <p>If you need a headless run, read <a href="/headless-vs-real-browser/">headless browser testing vs a real browser</a>.</p>${priceNote}`, '', { tinted: true }),
  ],
});

guide(GUIDES[3], {
  desc: 'KontrolCore runs in a real Chrome window, not a headless browser. See when that is the right choice and how to export a scenario to Playwright for headless runs.',
  heroTitle: 'Headless browser testing <span class="accent">or a real browser?</span>',
  lead: 'A headless browser runs without a visible window, which suits servers and CI. A real browser is what your visitors use. KontrolCore is the second kind.',
  art: heroArt(['Real Chrome window', `${tick}<span>Export to Playwright</span>`, 'No subscription']),
  sections: [
    section('KontrolCore runs in real Chrome', `<p class="lead">It is a Chrome extension, so every run happens in an ordinary Chrome window.</p>
      <p>Each run opens in its own window without taking focus, so a failure screenshot shows what a visitor would have seen. KontrolCore is not a headless tool, and it only runs in Chrome.</p>`, VIS.build),
    section('When a real browser is the better choice', `<ul class="plain"><li>You want the test to see the page as a visitor does, in the browser they use.</li><li>You want to record by using the site, then replay it, with no code.</li><li>You want results, screenshots and metrics in one place, and to be told when something fails.</li></ul>`, VIS.run, { rev: true, tinted: true }),
    section('When you need a headless run', `<p>Export the scenario as a Playwright test file (<code>.spec.js</code>, for <code>@playwright/test</code>). Playwright runs tests headless by default, so you can put the file in a build pipeline.</p>
      <p>Each step becomes the nearest Playwright call: clicks, typing, waits, page checks, element checks and requests. Steps with no honest equivalent, such as the visual match, the accessibility and media checks, Watch a number, the failed-requests check, tabs and the logic steps, are left as comments, and you are told how many.</p>`),
    section('Cost', `<p>Exporting is part of the extension. There is no subscription for KontrolCore.</p>${priceNote}`, '', { tinted: true }),
  ],
});

if (NEXT) {
  const exampleGrid = `<div class="tablecard"><div class="tablewrap"><table>
    <caption class="note">Example: a session of three scenarios sent to three machines. Every cell says in words what happened.</caption>
    <thead><tr><th scope="col">Scenario</th><th scope="col">Office desktop</th><th scope="col">Laptop</th><th scope="col">Test server</th></tr></thead>
    <tbody><tr><th scope="row">Checkout</th><td>Passed</td><td>Passed</td><td>Failed</td></tr>
    <tr><th scope="row">Login</th><td>Passed</td><td>Passed</td><td>Passed</td></tr>
    <tr><th scope="row">Search</th><td>Passed</td><td>Not run: needs Search v4, has v3</td><td>Passed</td></tr></tbody></table></div></div>`;
  const teamPrice = `<p>Team is included with Pro on your own three devices: a machine with a Pro licence joins a team made of that licence's own devices. To work with other people, buy a team pack. It is a one-off payment with no subscription, it includes Pro on every machine in the team, and servers in the team are free.</p>
    <div class="tablecard"><div class="tablewrap"><table>
    <thead><tr><th scope="col">Team pack</th><th scope="col">Machines</th><th scope="col">Price, once</th></tr></thead>
    <tbody><tr><th scope="row">Team 5</th><td>5</td><td>$79</td></tr><tr><th scope="row">Team 10</th><td>10</td><td>$149</td></tr><tr><th scope="row">Team 25</th><td>25</td><td>$329</td></tr></tbody></table></div></div>
    <p class="note">Count machines, not people. If you already have Pro on the machine you buy the pack with, your own machine does not use one of the pack's places. The free 30-day trial does not include Team. Refundable within 30 days.</p>`;

  guide(GUIDES[4], {
    desc: 'Share scenarios with your team, review each other\'s changes, and run one session on every machine. One-off team packs, no subscription.',
    heroTitle: 'Team test automation, <span class="accent">on your own machines.</span>',
    lead: 'Share scenarios, review each other\'s changes like code, and run one session on every machine in your team, from the browser each person already has. No subscription.',
    art: heroArt(['Second-person review', `${tick}<span>Run on every machine</span>`, 'No subscription']),
    sections: [
      section('Shared scenarios, reviewed by a second person', `<p class="lead">A team scenario is read-only on each machine. Changes go through a proposal.</p>
        <p>Anyone can propose a change. Someone other than the person who proposed it has to accept it, and a change made against an out-of-date version is flagged as stale. A rejection needs a reason. To go back, restore an earlier version as a new proposal, which is reviewed the same way.</p>`, VIS.build),
      section('Review changes like code', `<p>The review screen shows what changed step by step: unchanged runs of steps fold away, and in a changed step only the words that differ are marked, in a split or a unified view. Add comments to a step, resolve them, and approve or request changes. Request changes is a flag and never blocks an accept. You can ask up to five people to review, and any one of them may decide.</p>`, VIS.run, { rev: true, tinted: true }),
      section('Run a session on every machine', `<p class="lead">Send one suite to the machines in your team and see a result from each.</p>
        <p>Any member can send a session. Each machine decides for itself: the Allow runs switch on each machine is on by default, and anyone can turn it off on their own machine. A machine runs exactly the versions the session names, and if it cannot, it says why in words, such as "not run: needs Checkout v7, has v6".</p>
        <p>Every run is kept as a session: the whole outcome across every machine, with what each scenario did, what changed since the last session (which accepted change requests, which machine started failing) and a bug report to copy for a failure on any machine. See <a href="/distributed-browser-automation/">distributed browser automation</a>.</p>`, VIS.told),
      section('Your machines, joined on purpose', `<p>Nothing is sent to a team until a machine joins it. A guided setup takes you through four steps in a fixed order (you, team, project, server) and asks nothing twice. You join with one code box: the start of the code says what it does (<code>TEAM-</code> joins, <code>CLAIM-</code> claims a pack you bought, <code>RECOVER-</code> takes ownership back).</p>
        <p>The owner sees the members, can remove one and can change the team code. Team data is stored in a shared team database that we host with Google (Firebase) in Europe. Every way Team sends something is listed on the <a href="/privacy-and-security/">privacy and security page</a>.</p>`, VIS.shield, { rev: true, tinted: true }),
      section('Team projects, an audit and a live view', `<p>A team has its own projects: a new scenario or suite goes into one, and it appears in the same project on every member's machine. The Team tab has Change Requests, Sessions and Members, and an Audit tab keeps a searchable record of who proposed, commented, approved, accepted and ran what, with filters, saved views and CSV or JSON export. The Team tab updates the moment a teammate changes something.</p>`, '', {}),
      section('Price', teamPrice, '', {}),
    ],
  });

  guide(GUIDES[5], {
    desc: 'Run a scenario on this computer, or send one session to every machine in your team and see a result from each. Local and distributed browser automation, no subscription.',
    heroTitle: 'Local and distributed <span class="accent">browser automation.</span>',
    lead: 'Run a scenario on this computer. Or send one session to every machine in your team, and see what each one made of it.',
    art: heroArt(['Local', `${tick}<span>Distributed</span>`, 'No subscription']),
    sections: [
      section('Local: your own Chrome', `<p class="lead">Every scenario runs in the Chrome on your computer.</p><p>That is the default, and it needs no team. See <a href="/local-and-remote-execution/">running tests locally, from your phone or from a pipeline</a>.</p>`, VIS.build),
      section('Distributed: one session, many machines', `<p class="lead">Send a session to every machine in your team.</p><p>Each machine runs it in its own browser and reports back a verdict, or says in words why it did not run. You see all of it in one grid.</p>${exampleGrid}`, '', { tinted: true }),
      section('Why more than one machine', `<p>Machines differ: the operating system, the Chrome version, the network, the office they sit in. A page that works on your computer can fail on another. Running on the machines you actually have shows you that.</p><p>One of those machines can be a server that runs tests headless: see <a href="/headless-test-server/">headless test servers</a>.</p>`),
      section('Price', teamPrice, '', { tinted: true }),
    ],
  });

  guide(GUIDES[6], {
    desc: 'A machine in your team can be a server that runs tests headless, with no browser window. It runs the real KontrolCore extension, on a schedule, with your browser closed.',
    heroTitle: 'Headless test servers, <span class="accent">in your team.</span>',
    lead: 'A machine in your team can be a server that runs tests headless, with no browser window, and reports its results like any other machine.',
    art: heroArt(['Headless', `${tick}<span>A machine in your team</span>`, 'Runs with your browser closed']),
    sections: [
      section('What a headless server is', `<p class="lead">A headless browser runs without a visible window.</p><p>On your own computer KontrolCore runs in a real Chrome window. A server runs your tests headless instead. It is the real KontrolCore extension running in a headless Chromium, not a separate re-creation, so your scenarios and every step behave the same way. You can have several servers.</p>`, VIS.run),
      section('A machine in your team', `<p>A server joins your team as a machine, named with your name and "KontrolCore Server". Send it a session and the answer appears in the team's results grid like any other machine's, with a verdict or the reason it did not run.</p><p>You can also keep a schedule on the server. It then runs the session with your own browser closed, and the result is recorded in the grid like any other run.</p>`, '', { tinted: true }),
      section('Logins', `<p>Scenarios can sign in with ordinary steps, including a step for one-time codes. If a site needs you to sign in yourself, the server can open its own browser profile in a visible window once. You sign in there, and the server returns to headless with the sign-in kept. A sign-in check tells you whether the server is still signed in.</p>`),
      section('Set it up', `<p>Download the installer from the Servers tab (a licence or a team pack is needed; the free trial does not include it). There is a Windows installer and a Linux installer for Ubuntu 22.04 and 24.04, Debian 12 and systems built on them, such as Linux Mint. The Windows installer is not code-signed yet, so Windows warns before it runs.</p>
        <p>The installer shows a server code. In the Servers tab press the plus, type the server's address and the code, and the server joins your team as one of its machines. Another computer works the same way: allowing other computers is a separate switch on the server, and between computers every request is encrypted. A server uses Chromium, or the Edge or Chrome installed on that machine.</p>`, '', { tinted: true }),
      section('Several servers, one session at a time', `<p>The Servers tab lists your servers, each with Start, Stop, Restart, its schedules and its console. A server runs one session at a time and queues the rest, so more servers means more sessions at once. Each has its own browser profile, so each is signed in once to the sites your tests use, and a check tells you when a sign-in has expired.</p>`),
      section('Which plan covers it', `<p>A server does not use one of your three device seats. One licence key covers up to ten servers, and servers are free in a team pack too. The free 30-day trial does not include servers or Team. There is no subscription for KontrolCore.</p>`, '', { tinted: true }),
    ],
  });

  guide(GUIDES[2], {
    desc: 'Run website tests in your own Chrome, headless on a server, or on every machine in your team. Control them from your phone or start them from a CI pipeline.',
    heroTitle: 'Run tests locally, <span class="accent">on a server or across machines.</span>',
    lead: 'KontrolCore runs scenarios in the Chrome on your computer, headless on a server, or on every machine in your team. You can control them from your phone, and Pro lets a CI job or cron entry run one and wait for the answer.',
    art: heroArt(['Local by default', `${tick}<span>Server (headless)</span>`, 'Every machine']),
    sections: [
    section('Local by default', `<p class="lead">Scenarios run in your own Chrome, on your own computer.</p>
      <p>Each run uses its own window, opened without taking focus. Scenarios, results and settings stay in your browser unless you turn on something that sends them elsewhere, and every such feature is listed on the <a href="/privacy-and-security/">privacy and security page</a>.</p>`, VIS.build),
    section('Control it from your phone', `<p>Turn on phone alerts and phone commands and you can control KontrolCore from your phone through an ntfy topic you choose, with commands such as START, PAUSE, STOP, ACK, SNOOZE and STATUS followed by a scenario's name. Every command ends with a one-time code from your authenticator app, so a message on the topic cannot be replayed. Phone alerts and commands are free; the RUN command, used by pipelines, needs Pro.</p>`, VIS.told, { rev: true, tinted: true }),
    section('Run it from a pipeline or a cron job', `<p class="lead">Pro. A script posts <code>RUN</code> and the scenario's name, and waits for the answer.</p>
      <p>Copy <code>kontrol-run.sh</code> from the Channels screen. It needs only bash and curl. It exits 0 if the scenario passed, 1 if it failed, and 2 if KontrolCore could not run it, so a pipeline can tell "the site is broken" from "it did not run".</p>
      <p>The scenario must be a Once scenario with a unique name, and Chrome must be running on the computer with KontrolCore. KontrolCore checks the topic about once a minute, so a run starts up to a minute after the script asks.</p>`),
      section('Run it on a server', `<p>A machine in your team can be a server that runs tests headless, with no browser window. See <a href="/headless-test-server/">headless test servers</a>.</p>`, '', { tinted: true }),
      section('Run it across machines', `<p>Send one session to every machine in your team and see a result from each. See <a href="/distributed-browser-automation/">distributed browser automation</a> and <a href="/team-test-automation/">team test automation</a>.</p>${priceNote}`),
    ],
  });

  guide(GUIDES[3], {
    desc: 'KontrolCore runs in a real Chrome window on your computer and headless on a server. See when to use each, and how to export a scenario to Playwright.',
    heroTitle: 'Headless browser testing <span class="accent">or a real browser?</span>',
    lead: 'A headless browser runs without a visible window, which suits servers and CI. A real browser is what your visitors use. KontrolCore does both: a real Chrome window on your computer, and headless on a server.',
    art: heroArt(['Real Chrome window', `${tick}<span>Headless server</span>`, 'No subscription']),
    sections: [
      section('Real Chrome on your computer', `<p class="lead">Every run on your computer happens in an ordinary Chrome window.</p><p>Each run opens in its own window without taking focus, so a failure screenshot shows what a visitor would have seen.</p>`, VIS.build),
    section('When a real browser is the better choice', `<ul class="plain"><li>You want the test to see the page as a visitor does, in the browser they use.</li><li>You want to record by using the site, then replay it, with no code.</li><li>You want results, screenshots and metrics in one place, and to be told when something fails.</li></ul>`, VIS.run, { rev: true, tinted: true }),
      section('Headless on a server', `<p>A machine in your team can be a server that runs tests headless. See <a href="/headless-test-server/">headless test servers</a>.</p>`),
    section('Or take it into code', `<p>Export the scenario as a Playwright test file (<code>.spec.js</code>, for <code>@playwright/test</code>). Playwright runs tests headless by default, so you can put the file in a build pipeline.</p>
      <p>Each step becomes the nearest Playwright call: clicks, typing, waits, page checks, element checks and requests. Steps with no honest equivalent, such as the visual match, the accessibility and media checks, Watch a number, the failed-requests check, tabs and the logic steps, are left as comments, and you are told how many.</p>`),
      section('Cost', `<p>There is no subscription for KontrolCore.</p>${priceNote}`, '', { tinted: true }),
    ],
  });
}

// ---------------------------------------------------------------- the features page (what the released product does today; planned items stay out until release)
const LIMITS_NOW = `<ul class="plain wide"><li>KontrolCore is a browser extension for Chrome and Edge: it tests in those browsers only.</li><li>Scenarios run while Chrome is open on a machine that is on.</li><li>Each run happens in a real browser window on your own computer. It is not a headless tool.</li><li>There are no cloud runs: nothing runs on servers we host.</li><li>It does not automate mobile apps or native desktop apps.</li></ul>`;
const LIMITS_NEXT = `<ul class="plain wide"><li>KontrolCore is a browser extension for Chrome and Edge: it tests in those browsers only.</li><li>Scenarios run while the browser is open on a machine that is on, or on a headless test server. See <a href="/headless-test-server/">headless test servers</a>.</li><li>There are no cloud runs: nothing runs on servers we host.</li><li>It does not automate mobile apps or native desktop apps.</li></ul>`;
out('features.html', shell({
  file: '/features/', title: 'KontrolCore features — visual and code-based automation', desc: 'No-code recorder, every action and check, loops and schedules, suites, Team and servers, metrics, alerts and phone commands. Runs in your own Chrome. No subscription.',
  body: [
    "<section class=\"band\"><div class=\"wrap launch\"><p class=\"launch-kicker\">THE COMPLETE SUITE</p><h2>Tools for each stage of automation.</h2><div class=\"suite-detail-grid\"><article class=\"suite-node\"><h3>Visual and code</h3><p>Two authoring paths with lossless scenario interchange.</p><a href=\"/products/expert/\">Expert →</a></article><article class=\"suite-node\"><h3>Local and unattended</h3><p>Run on your machine or your Windows and Linux servers.</p><a href=\"/products/server/\">Server →</a></article><article class=\"suite-node\"><h3>Coordination and alerts</h3><p>Self-hosted Hub and free Android Mobile.</p><a href=\"/products/hub/\">Hub →</a> · <a href=\"/products/mobile/\">Mobile →</a></article></div><p>The detailed feature list below describes the visual browser extension.</p></div></section>",
    pageHero({
      eyebrow: 'Features', title: 'Everything you need to <span class="accent">test and watch a site.</span>',
      lead: 'Record a scenario, run it once, on a loop or on a schedule, and get told when it fails. No code, no subscription, and it all runs in your own Chrome.',
      art: heroArt(['No code', `${tick}<span>Alerts</span>`, 'No subscription']),
    }),
    section('Build scenarios without code', `<p class="lead">Record yourself using the site, or list the steps by hand.</p>
      <ul class="plain two"><li>The recorder captures clicks, typing, dropdown choices and menus you hover over.</li><li>It follows you into new tabs and records inside other sites' frames, such as a payment box.</li><li>Every action and check is free to build and test: go to a page, click, type, hover, scroll, press a key, wait, go back or forward, switch tab.</li><li>Checks: text present or absent, element visible, element count, URL, element attribute, looks the same, accessible (WCAG), media playing, no failed requests, no broken links.</li><li>Send an API request and check its status, its JSON and how long it took.</li><li>Watch a number, such as a price or a count.</li><li>Elements are found by visible text, label, placeholder or accessible name, so steps read like "Click Pay now" and survive a redesign.</li><li>Pick on page, Check on page and Test this step show what a step will find before you run it.</li><li>Self Heal suggests a replacement when an element has moved.</li><li>Run the same steps with different data from a CSV of up to 2,000 rows.</li><li>Starter scenarios and practice pages, plus duplicate and archive.</li></ul>`, VIS.build),
    section('Draft and tidy with AI, if you want it', `<p class="lead">Off by default, and it uses your own Anthropic key.</p>
      <ul class="plain"><li>Draft with AI builds a scenario from a goal in plain words.</li><li>The recording copilot suggests the next step.</li><li>Tidy with AI gives steps plain names and spots repeats. Suggest checks reads a page and proposes what is worth checking.</li><li>Explain a failure in plain English, and analyse a pattern of failures as flaky, a regression, environmental or unclear.</li></ul>
      <p>What the AI features send is listed on the <a href="/privacy-and-security/">privacy and security page</a>.</p>`, '', { tinted: true }),
    section('Run it your way', `<ul class="plain two"><li><strong>Once, on a loop, or on a schedule:</strong> a schedule runs at a set time on the days you choose (Pro). Free allows up to three loops at once, at least five minutes apart; Pro goes down to 15 seconds.</li><li><strong>Run, Test and Debug:</strong> Test runs once in a window you can watch and stores nothing. Debug steps through with breakpoints, step over, into and out, retry and run to here.</li><li><strong>Triggers:</strong> start a scenario when Chrome starts or when a matching page opens (Pro to start).</li><li><strong>Suites:</strong> run several scenarios one after another and get one verdict, or let a suite follow a label so it always runs the scenarios that carry it. Scheduling and monitoring suites need Pro.</li><li><strong>Video:</strong> record a run to video (Pro).</li><li><strong>Your phone or a pipeline:</strong> control scenarios from your phone, or run one from a CI job or cron entry with a script (Pro).</li></ul>`, VIS.run),
    section('Start fast, keep it organised', `<ul class="plain two"><li><strong>Quick Start:</strong> a guided page for a first scenario: name and address, once or repeating every 15 seconds, record the steps, run it.</li><li><strong>Projects:</strong> keep scenarios in projects, each with its own colour that tints the whole Workspace so you always know where you are.</li><li><strong>Labels:</strong> tag scenarios, filter the list by label, and let a suite follow a label so it always runs the scenarios that carry it, leaving out any you choose.</li><li><strong>Suites:</strong> a named set of scenarios with one verdict, run by hand, on a schedule or as a monitoring window (scheduling and monitoring need Pro).</li><li><strong>Big libraries stay fast:</strong> the scenario library moves quietly to a faster store in the browser, and lists page 15 at a time.</li><li><strong>One look:</strong> dates and times are 24-hour with their date, whatever the computer's settings.</li></ul>`, '', { tinted: true }),
    section('Work as a team, run on servers', `<p class="lead">Team and KontrolCore Server are in the same extension, with Pro.</p>
      <ul class="plain two"><li><strong>Shared scenarios and suites,</strong> read-only on each machine. Changes go through a change request that a second person accepts.</li><li><strong>A review screen</strong> that compares versions step by step, with comments on a step, approve and request changes.</li><li><strong>Team projects,</strong> an Audit tab with filters, saved views and export, and a Team tab that updates the moment a teammate acts.</li><li><strong>Run a suite on every machine,</strong> and see each machine's answer as one session, with what changed since the last one.</li><li><strong>Headless servers:</strong> a Windows or Linux installer, several servers with their own schedules and console, a one-time visible sign-in, and a sign-in expiry alert.</li><li><strong>Run on a server</strong> from the Servers tab, for a team scenario or your own suite.</li></ul>
      <p>See <a href="/team-test-automation/">team test automation</a> and <a href="/headless-test-server/">headless test servers</a>. Team packs are on the <a href="/pricing/">pricing page</a>.</p>`, VIS.run),
    section('See what happened', `<ul class="plain two"><li>Every run is stored with its result, timings and a screenshot of a failed step.</li><li>Results can be filtered, saved as views, kept live and saved as HTML reports.</li><li>Failures are grouped by cause, so four runs with the same problem read as one line.</li><li>Copy bug report makes text to paste into Jira, GitHub, Slack or an email.</li><li>Metrics show average, median and 95th-percentile times, streaks and a reliability bar for the last 60 runs.</li><li>Charts: load time, Core Web Vitals, step time, step failure rate, pass rate, failures by hour and spread.</li><li>Export the numbers as a CSV, or share a status page that has no steps or addresses in it.</li></ul>`, VIS.told, { rev: true, tinted: true }),
    section('Get told when it breaks', `<ul class="plain two"><li>A scenario that keeps failing is one incident, not one alert per run, and recovery is always announced.</li><li>Rules read as sentences: tell me on this computer or my phone, mark it urgent, add an AI explanation, pause or stop the scenario. Pro adds posting to a webhook and running another scenario.</li><li>Conditions include failures in a row, a step name, a slow run, reliability, no run recorded for a while and a daily summary.</li><li>Wait before telling me, do not repeat within a set time, and remind me until I acknowledge it.</li><li>Preview replays the last seven days to show how often a rule would have fired.</li><li>Watch a page tells you when some text appears or disappears.</li><li>Phone alerts and commands use ntfy. Commands include START, PAUSE, STOP, RESET, ROW, ACK, SNOOZE and STATUS, each ending with a one-time code. Do-not-disturb hours and snooze are built in.</li></ul>`),
    section('Private by design', `<p class="lead">Scenarios, results and settings stay in your browser.</p>
      <p>Nothing is sent in the background for analytics. Every way KontrolCore can send something elsewhere is listed in Settings, with a receipt of the last 100 sends (host and size, never content). When no scenario is running in a tab, nothing runs there. See the full list on the <a href="/privacy-and-security/">privacy and security page</a>.</p>`, VIS.shield, { rev: true, tinted: true }),
    `<section class="band"><div class="wrap">
  <h2 class="section-title">Free, and Pro for a one-off $29</h2>
  <div class="plans">
    <article>
      <svg class="deco" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="44"/><circle cx="60" cy="60" r="14"/><path d="M60 8v20M60 92v20M8 60h20M92 60h20"/></svg>
      <h3>Standard, free</h3>
      <ul class="plain"><li>Every action and check step, and the recorder</li><li>Once runs, Run Now, Test and Debug of anything</li><li>Results, metrics, reports and the status page</li><li>Notifications, phone alerts and phone commands</li><li>AI features, with your own key</li><li>Up to three loops at once</li><li>Suites run by hand</li></ul>
    </article>
    <article class="pro">
      <svg class="deco" viewBox="0 0 120 120" aria-hidden="true"><circle cx="40" cy="60" r="24"/><circle cx="40" cy="60" r="8"/><path d="M64 60h48M96 60v16M108 60v10"/></svg>
      <h3>Pro, $29 once</h3>
      <ul class="plain"><li>Scheduled runs and loops down to 15 seconds</li><li>Video recording of runs</li><li>The Workflow editor, logic steps and the one-time code step</li><li>Team and KontrolCore Server, on your own three devices</li><li>Webhooks, and running another scenario from an alert</li><li>Triggers that start a scenario by themselves</li><li>Running a scenario from a pipeline</li><li>Scheduled and monitoring suites</li></ul>
      <p class="actions"><a class="btn primary" href="${BUY}">Buy Pro</a></p>
      <p class="note">One key covers up to three of your devices, with no subscription. Refundable within 30 days. See <a href="/pricing/">pricing</a>.</p>
    </article>
  </div>
</div></section>`,
    section('What it does not do', NEXT ? LIMITS_NEXT : LIMITS_NOW, '', { tinted: true }),
    closingBand('Try it on your own site.', 'Install it, record one scenario, and see what it tells you.'),
  ].join('\n'),
}));

// the guides hub
out('guides.html', shell({
  file: '/guides/', title: 'KontrolCore guides: QA automation, no-code testing and more', desc: 'Guides to automated website testing with KontrolCore: QA automation, no-code testing, running tests locally or from a pipeline, and headless vs real browsers.',
  body: [
    pageHero({ eyebrow: 'Guides', title: 'Automated website testing, <span class="accent">explained.</span>', lead: 'What KontrolCore can do, how it runs, and what it does not do.', art: heroArt(['QA automation', 'No code', `${tick}<span>No subscription</span>`]) }),
    `<section class="band"><div class="wrap"><ul class="posts">${GUIDES.map((g) => `<li class="post"><h2><a href="/${g.slug}/">${g.title}</a></h2><p>${g.card}</p></li>`).join('')}</ul></div></section>`,
    closingBand('Try it on your own site.', 'Install it, record one scenario, and see what it tells you.'),
  ].join('\n'),
}));

// ---------------------------------------------------------------- the 404 page, sitemap.xml and robots.txt
writeFileSync(join(ROOT, '404.html'), fixLinks(shell({
  file: '/404', path: '/404/', noindex: true, title: 'Page not found - KontrolCore', desc: 'That page does not exist on the KontrolCore site.',
  body: [
    pageHero({ eyebrow: 'Error 404', title: 'That page <span class="accent">does not exist.</span>', lead: 'The address may be mistyped, or the page may have moved. Try one of these instead:' }),
    `<section class="band"><div class="wrap"><ul class="plain wide">${[['/', 'Home'], ['/how-it-works', 'How it works'], ['/features/', 'Features'], ['/guides/', 'Guides'], ['/pricing', 'Pricing'], ['/privacy-and-security', 'Privacy and security'], ['/blog/', 'Blog']].map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul></div></section>`,
  ].join('\n'),
})));

 // Launch product pages. Generated alongside the existing content.
const PRODUCTS = [
  [
    "kontrolcore",
    "KontrolCore",
    "Visual authoring",
    "Build scenarios in your browser.",
    "Record interactions, assemble steps and add checks. Run, test and debug scenarios in Chrome or Edge.",
    "/features/",
    "Explore features"
  ],
  [
    "expert",
    "KontrolCore Expert",
    "Code-based authoring",
    "Work with scenario files and the CLI.",
    "An alternative authoring path for developers working with scenario files and command-line workflows.",
    "/how-it-works/",
    "Explore the workflow"
  ],
  [
    "server",
    "KontrolCore Server",
    "Unattended execution",
    "Run on your own machines.",
    "Execute automation unattended on your infrastructure, with schedules and results coordinated through the suite.",
    "/headless-test-server/",
    "Explore server execution"
  ],
  [
    "hub",
    "KontrolCore Hub",
    "Self-hosted coordination",
    "Connect your automation environment.",
    "Coordinate team data, results, schedules and the server fleet through a self-hosted layer.",
    "/team-test-automation/",
    "Explore team automation"
  ],
  [
    "mobile",
    "KontrolCore Mobile",
    "Alerts and commands",
    "Stay connected to your automation.",
    "Receive alerts and issue commands from your phone while automation runs on your own machines.",
    "/local-and-remote-execution/",
    "Explore remote execution"
  ]
];
const PRODUCT_DETAILS = {"kontrolcore":["Record or assemble","Create tests visually in Chrome or Edge, then test and debug them.","Move between tools","Exchange scenario files with Expert without loss.","Start free","Standard includes the builder, Test and Debug; Pro adds unattended workflows."],"expert":["Author as code","Work with scenario files, an engine and command-line workflows.","Round trip","Open the same scenario in the visual builder without loss.","Choose your execution","Run locally or on your own Server. Expert does not require Team."],"server":["Unattended execution","Run headless browsers on Windows or Linux.","Schedules and queue","Execute scenarios authored in either the extension or Expert.","Coordinate through Hub","Share results and heartbeat with the self-hosted coordination layer."],"hub":["Your network","Run Hub on a machine you own, reachable over your network or VPN.","One coordination layer","Team data, results history, schedules and the server fleet live here.","Alert relay","Relay alerts and commands between the suite and Mobile."],"mobile":["Free Android app","Mobile is free across the suite and takes no device seat.","Act on alerts","Receive failure alerts and issue run or stop commands.","Across authoring paths","Stay connected whether tests were built visually or as code."]};
const suiteMap = "<div class=\"suite-map\"><div class=\"suite-author\"><p class=\"suite-label\">AUTHOR · CHOOSE EITHER PATH</p><div class=\"suite-author-grid\"><article class=\"suite-node\"><span class=\"suite-icon\" aria-hidden=\"true\">▤</span><h3><a href=\"/products/kontrolcore/\">KontrolCore</a></h3><p>Visual builder · Chrome and Edge</p></article><div class=\"suite-exchange\"><span aria-hidden=\"true\">⇄</span><b>Same scenario file</b><small>Lossless round trip</small></div><article class=\"suite-node\"><span class=\"suite-icon\" aria-hidden=\"true\">&lt;/&gt;</span><h3><a href=\"/products/expert/\">KontrolCore Expert</a></h3><p>Scenario files · Engine · CLI</p></article></div></div><div class=\"suite-flow\"><span>Either authoring path can run on Server</span><span aria-hidden=\"true\">↓</span></div><div class=\"suite-runtime\"><article class=\"suite-node\"><p class=\"suite-label\">EXECUTE</p><h3><a href=\"/products/server/\">KontrolCore Server</a></h3><p>Headless browser · Windows and Linux · Schedules and queue</p></article><article class=\"suite-node\"><p class=\"suite-label\">CONNECT</p><h3><a href=\"/products/mobile/\">KontrolCore Mobile</a></h3><p>Free Android app · Alerts and commands · No device seat</p></article></div><div class=\"suite-flow\"><span aria-hidden=\"true\">↕</span><span>All four products connect to Hub</span></div><article class=\"suite-hub\"><p class=\"suite-label\">YOUR NETWORK OR VPN</p><h3><a href=\"/products/hub/\">KontrolCore Hub</a></h3><p>Team data · Results history · Schedules · Server fleet · Alert relay</p></article><p class=\"suite-foot\">Self-hosted data and execution. Hosted licence checks only.</p></div>";
const PRODUCT_ART = {"kontrolcore":"<svg class=\"product-art\" viewBox=\"0 0 400 300\" aria-hidden=\"true\" focusable=\"false\"><rect class=\"art-panel\" x=\"28\" y=\"38\" width=\"344\" height=\"224\" rx=\"9\"/><path class=\"art-line\" d=\"M28 70H372 M242 70V262\"/><text x=\"44\" y=\"59\">VISUAL AUTHORING</text><rect class=\"art-panel\" x=\"44\" y=\"90\" width=\"180\" height=\"36\" rx=\"9\"/><text x=\"56\" y=\"112\">01  Open page</text><rect class=\"art-panel\" x=\"44\" y=\"138\" width=\"180\" height=\"36\" rx=\"9\"/><text x=\"56\" y=\"160\">02  Interact</text><rect class=\"art-panel\" x=\"44\" y=\"186\" width=\"180\" height=\"36\" rx=\"9\"/><text x=\"56\" y=\"208\">03  Check</text><text x=\"257\" y=\"102\">TEST</text><path class=\"art-line\" d=\"M258 125l8 8 15-17 M258 161l8 8 15-17 M258 197l8 8 15-17\"/></svg>","expert":"<svg class=\"product-art\" viewBox=\"0 0 400 300\" aria-hidden=\"true\" focusable=\"false\"><rect class=\"art-panel\" x=\"28\" y=\"38\" width=\"344\" height=\"224\" rx=\"9\"/><text x=\"45\" y=\"60\">SCENARIO FILE</text><path class=\"art-line\" d=\"M28 72H372 M48 103h116 M65 125h190 M65 147h145 M48 169h100\"/><rect class=\"art-panel\" x=\"45\" y=\"193\" width=\"310\" height=\"50\" rx=\"9\"/><text x=\"58\" y=\"222\">› CLI  /  Engine</text></svg>","server":"<svg class=\"product-art\" viewBox=\"0 0 400 300\" aria-hidden=\"true\" focusable=\"false\"><rect class=\"art-panel\" x=\"46\" y=\"45\" width=\"308\" height=\"48\" rx=\"9\"/><text x=\"65\" y=\"75\">SCHEDULE</text><circle class=\"art-dot\" cx=\"330\" cy=\"69\" r=\"5\"/><rect class=\"art-panel\" x=\"46\" y=\"108\" width=\"308\" height=\"48\" rx=\"9\"/><text x=\"65\" y=\"138\">QUEUE</text><circle class=\"art-dot\" cx=\"330\" cy=\"132\" r=\"5\"/><rect class=\"art-panel\" x=\"46\" y=\"171\" width=\"308\" height=\"48\" rx=\"9\"/><text x=\"65\" y=\"201\">EXECUTION</text><circle class=\"art-dot\" cx=\"330\" cy=\"195\" r=\"5\"/><path class=\"art-line\" d=\"M200 93v15 M200 156v15\"/></svg>","hub":"<svg class=\"product-art\" viewBox=\"0 0 400 300\" aria-hidden=\"true\" focusable=\"false\"><rect class=\"art-panel\" x=\"130\" y=\"100\" width=\"140\" height=\"100\" rx=\"9\"/><text x=\"180\" y=\"143\">HUB</text><text x=\"151\" y=\"165\">SELF-HOSTED</text><rect class=\"art-panel\" x=\"24\" y=\"32\" width=\"106\" height=\"38\" rx=\"9\"/><text x=\"36\" y=\"56\">TEAM</text><rect class=\"art-panel\" x=\"270\" y=\"32\" width=\"106\" height=\"38\" rx=\"9\"/><text x=\"282\" y=\"56\">RESULTS</text><rect class=\"art-panel\" x=\"24\" y=\"232\" width=\"106\" height=\"38\" rx=\"9\"/><text x=\"36\" y=\"256\">SCHEDULES</text><rect class=\"art-panel\" x=\"270\" y=\"232\" width=\"106\" height=\"38\" rx=\"9\"/><text x=\"282\" y=\"256\">SERVERS</text><path class=\"art-line\" d=\"M77 70v80h53 M323 70v80h-53 M77 232v-82 M323 232v-82\"/></svg>","mobile":"<svg class=\"product-art\" viewBox=\"0 0 400 300\" aria-hidden=\"true\" focusable=\"false\"><rect class=\"art-panel\" x=\"126\" y=\"20\" width=\"148\" height=\"260\" rx=\"9\"/><rect class=\"art-panel\" x=\"139\" y=\"66\" width=\"122\" height=\"68\" rx=\"9\"/><text x=\"150\" y=\"90\">ALERT</text><text x=\"150\" y=\"112\">Scenario failed</text><rect class=\"art-panel\" x=\"139\" y=\"150\" width=\"122\" height=\"35\" rx=\"9\"/><text x=\"174\" y=\"172\">RUN</text><rect class=\"art-panel\" x=\"139\" y=\"195\" width=\"122\" height=\"35\" rx=\"9\"/><text x=\"170\" y=\"217\">STOP</text><path class=\"art-line\" d=\"M180 36h40 M185 260h30\"/></svg>"};
const productLinks = PRODUCTS.map(([slug,name,role]) => `<article class="launch-product"><small>${esc(role)}</small><h3><a href="/products/${slug}/">${esc(name)}</a></h3></article>`).join('');
out('products/index.html', shell({file:'/products/',title:'KontrolCore products — one connected automation suite',desc:'Explore visual authoring, Expert, Server, Hub and Mobile.',body:`<div class="launch"><section class="launch-section"><div class="wrap"><p class="launch-kicker">THE PLATFORM</p><h1>One suite. Five products.</h1><p class="launch-lead">Visual and code-based authoring, unattended execution and self-hosted coordination.</p>${suiteMap}</div></section></div>`}));
for (const [slug,name,role,headline,description,link,label] of PRODUCTS) {
  out(`products/${slug}/index.html`,shell({file:`/products/${slug}/`,title:`${name} — ${role}`,desc:description,body:`<div class="launch"><section class="launch-hero"><div class="wrap product-hero-grid"><div><p class="launch-kicker">${esc(role)}</p><h1>${esc(name)}</h1><h2>${esc(headline)}</h2><p class="launch-lead">${esc(description)}</p><div class="actions"><a class="btn primary" href="${link}">${esc(label)}</a><a class="btn" href="/products/">All products</a></div></div><div class="product-art-wrap">${PRODUCT_ART[slug]}<p class="product-art-caption">Conceptual product illustration</p></div></div></section><section class="launch-section launch-alt"><div class="wrap"><p class="launch-kicker">WHAT IT DOES</p><div class="suite-detail-grid">${[0,2,4].map(i=>`<article class="suite-node"><h3>${esc(PRODUCT_DETAILS[slug][i])}</h3><p>${esc(PRODUCT_DETAILS[slug][i+1])}</p></article>`).join("")}</div></div></section><section class="launch-section"><div class="wrap"><p class="launch-kicker">ONE CONNECTED SUITE</p><h2>Explore the platform.</h2><div class="launch-product-grid">${productLinks}</div></div></section></div>`}));
}

const sitemap = [...sitemapPaths].sort();
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((r) => `  <url><loc>${SITE}${r}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /test-pages/\n\nSitemap: ${SITE}/sitemap.xml\n`);

if (NEXT === '1' && ownerNotes.length) {
  console.error(`\nKONTROL_NEXT=1 but ${ownerNotes.length} owner note(s) are still open. Fill them in (tools/build.mjs), then build again:\n - ${ownerNotes.join('\n - ')}`);
  process.exit(1);
}
console.log(`built how it works, pricing, privacy and security, licence page, ${posts.length} posts, blog index and 4 policy pages`);
