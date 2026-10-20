// Builds the blog (blog/src/*.md -> blog/*.html, blog/posts.json) and the licence page (account.html).
// No dependencies: run `node tools/build.mjs` and commit the output. Cloudflare Pages serves the files as they are.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STORE = 'https://chromewebstore.google.com/detail/kontrol/hbalnnammdojlihomnbnmohaelllfmgo';
const API = 'https://kontrol-license.plingwood.workers.dev';
const NAV = [['/', 'Home'], ['/how-it-works', 'How it works'], ['/pricing', 'Pricing'], ['/privacy-and-security', 'Privacy and security'], ['/blog/', 'Blog'], ['/account', 'Your licence']];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => (/^(\/|https:\/\/|mailto:)/.test(u) ? `<a href="${u}">${t}</a>` : m));
}

// The small subset the posts use: ## and ### headings, paragraphs, - lists, **bold**, `code`, [links](url).
function markdown(src) {
  const out = [], toc = [];
  let list = false, para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const closeList = () => { if (list) { out.push('</ul>'); list = false; } };
  for (const line of src.split('\n')) {
    let m;
    if ((m = line.match(/^(##|###) (.+)$/))) {
      flush(); closeList();
      const id = slugify(m[2]), level = m[1].length;
      if (level === 2) toc.push({ id, text: m[2] });
      out.push(`<h${level} id="${id}">${inline(m[2])} <a class="anchor" href="#${id}" aria-label="Link to this section">#</a></h${level}>`);
    } else if ((m = line.match(/^- (.+)$/))) {
      flush(); if (!list) { out.push('<ul class="plain">'); list = true; }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if (!line.trim()) { flush(); closeList(); }
    else para.push(line.trim());
  }
  flush(); closeList();
  return { html: out.join('\n'), toc };
}

function frontMatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('missing front matter');
  const meta = {};
  for (const l of m[1].split('\n')) { const i = l.indexOf(':'); meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  meta.tags = (meta.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  return { meta, body: m[2] };
}

function shell({ file, title, desc, body, script }) {
  const nav = NAV.map(([h, t]) => `<a href="${h}"${h === file ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" href="/images/logo32.svg" type="image/svg+xml">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site">
  <div class="wrap bar">
    <a class="brand" href="/"><picture><source media="(prefers-color-scheme: dark)" srcset="/images/kontrol-wordmark.png"><img src="/images/kontrol-wordmark-dark.png" alt="KONTROL" width="108" height="28"></picture></a>
    <nav aria-label="Main">${nav}</nav>
    <a class="btn primary" href="${STORE}">Add to Chrome</a>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site">
  <div class="wrap foot">
    <p><a href="${STORE}">KONTROL on the Chrome Web Store</a></p>
    <p class="links"><a href="/privacy">Privacy</a> <a href="/terms">Terms</a> <a href="/refunds">Refunds</a> <a href="/security">Security</a></p>
  </div>
</footer>${script ? `\n<script src="${script}" defer></script>` : ''}
</body>
</html>
`;
}

const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const readingMinutes = (text) => Math.max(1, Math.round(text.split(/\s+/).length / 220));

// ---- blog
const posts = readdirSync(join(ROOT, 'blog/src')).filter((f) => f.endsWith('.md')).map((f) => {
  const { meta, body } = frontMatter(readFileSync(join(ROOT, 'blog/src', f), 'utf8'));
  return { slug: f.replace(/\.md$/, ''), ...meta, minutes: readingMinutes(body), ...markdown(body) };
}).sort((a, b) => b.date.localeCompare(a.date));

const tagChips = (tags) => tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('');

for (const p of posts) {
  const toc = p.toc.length > 1 ? `<nav class="toc" aria-label="On this page"><strong>On this page</strong><ul class="plain">${p.toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ul></nav>` : '';
  const body = `<article class="hero"><div class="wrap prose">
  <p class="note"><a href="/blog/">Blog</a></p>
  <h1>${esc(p.title)}</h1>
  <p class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read · ${tagChips(p.tags)}</p>
  ${toc}
  ${p.html}
  <p class="actions"><button class="btn" type="button" data-copy-link>Copy link</button> <a class="btn primary" href="${STORE}">Add to Chrome</a></p>
  <p class="note"><a href="/blog/">All posts</a></p>
</div></article>`;
  writeFileSync(join(ROOT, 'blog', `${p.slug}.html`), shell({ file: '/blog/', title: `${p.title} - KONTROL blog`, desc: p.summary, body, script: '/js/blog.js' }));
}

writeFileSync(join(ROOT, 'blog/posts.json'), JSON.stringify(posts.map(({ slug, title, date, tags, summary, minutes }) => ({ slug, title, date, tags, summary, minutes })), null, 2) + '\n');

const allTags = [...new Set(posts.flatMap((p) => p.tags))].sort();
const list = posts.map((p) => `<li class="post" data-tags="${esc(p.tags.join(','))}" data-text="${esc((p.title + ' ' + p.summary + ' ' + p.tags.join(' ')).toLowerCase())}">
    <h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2>
    <p class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read · ${tagChips(p.tags)}</p>
    <p>${esc(p.summary)}</p>
  </li>`).join('\n  ');
writeFileSync(join(ROOT, 'blog/index.html'), shell({
  file: '/blog/', title: 'KONTROL blog', desc: 'Plain notes on how KONTROL works, what it sends, and what each plan includes.',
  script: '/js/blog.js',
  body: `<section class="hero"><div class="wrap">
  <h1>Blog</h1>
  <p class="lead">Plain notes on how KONTROL works.</p>
  <div class="filters" id="filters" hidden>
    <label class="field"><span>Search posts</span><input type="search" id="q" autocomplete="off" placeholder="For example: loop, privacy"></label>
    <div class="chips" role="group" aria-label="Filter by tag">${allTags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
    <p class="note" id="count" role="status" aria-live="polite"></p>
  </div>
</div></section>
<section><div class="wrap">
  <ul class="posts" id="posts">
  ${list}
  </ul>
  <p class="note" id="none" hidden>No posts match. Clear the search or pick another tag.</p>
</div></section>`,
}));

// ---- licence page
writeFileSync(join(ROOT, 'account.html'), shell({
  file: '/account', title: 'Your KONTROL licence', desc: 'Look up a KONTROL licence key to see which devices hold a seat and free one.',
  script: '/js/account.js',
  body: `<section class="hero"><div class="wrap prose">
  <h1>Your licence</h1>
  <p class="lead">Look up your licence key to see which devices hold a seat on it, and free one. There is no account, password or sign-in: the key is the only thing you need.</p>
  <form id="lookup" class="tint" data-api="${API}" novalidate>
    <label class="field"><span>Licence key</span><input id="key" name="key" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="mono" required></label>
    <p class="actions"><button class="btn primary" type="submit">Look up</button> <button class="btn" type="button" id="clear" hidden>Clear</button></p>
    <p class="note">Your key is sent to the KONTROL licence service (<code>kontrol-license.plingwood.workers.dev</code>) and nowhere else. This page does not store it, set cookies or use analytics. Closing or reloading the page forgets it.</p>
  </form>
  <div id="result" role="status" aria-live="polite" tabindex="-1"></div>
  <noscript><p>This page needs JavaScript to look up a key.</p></noscript>
  <h2>Other things you may need</h2>
  <ul class="plain">
    <li>Your key was shown on the page you reached after buying.</li>
    <li>A refund within 30 days: see the <a href="/refunds">refund policy</a>.</li>
    <li>To free the seat on the device you are using, you can also use "Release this device" in the Upgrade window inside KONTROL.</li>
  </ul>
</div></section>`,
}));

console.log(`built ${posts.length} posts, blog index, account page`);
