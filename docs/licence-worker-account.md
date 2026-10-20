# Licence worker: endpoints for the licence page

The website's `/account` page calls two endpoints that the licence worker (`cloudflare-worker/kontrol-license-worker.js` in the `plingwood/kontrol` repo) does not have yet. Until they are deployed the page says "The licence service does not offer this lookup yet."

This is a change to the licence service. It is built, with tests, a SETUP.md note and the rate rules, on the `claude/licence-account-endpoints` branch of `plingwood/kontrol`. It is live only once that branch is merged and `kontrol-license-worker.js` is pasted into the Cloudflare Worker again (SETUP.md, section 1).

## Contract

`POST /account/lookup` with `{ "licenseKey": "..." }` answers
`{ ok: true, active: boolean, maxDevices: number, devices: [{ ref, label, lastSeenAt }] }`, or `{ ok: false, reason: 'not_found' | 'missing_key' }`.
It returns nothing else from the record (no email, no payment details), and writes nothing.

`POST /account/release` with `{ "licenseKey": "...", "ref": "<ref from a lookup>" }` frees that seat and answers `{ ok: true }`
(or `{ ok: false, reason }`). `ref` is the same opaque 5-byte hash the declined `/validate` answer already lists (KON-343).

## Handlers

Add beside `handleRelease`, and route them in `fetch` next to `/release`.

```js
async function handleAccountLookup(request, env) {
  const body = await request.json().catch(() => null);
  const licenseKey = body?.licenseKey?.trim();
  if (!licenseKey) return jsonResponse({ ok: false, reason: 'missing_key' }, 400);
  const raw = await env.LICENSES.get(`license:${licenseKey}`);
  if (!raw) return jsonResponse({ ok: false, reason: 'not_found' });
  const record = JSON.parse(raw);
  const devices = pruneStaleDevices({ ...(record.devices && typeof record.devices === 'object' ? record.devices : {}) });
  const seats = [];
  for (const [id, info] of Object.entries(devices)) seats.push({ ref: await deviceRef(id), label: info.label || '', lastSeenAt: info.lastSeenAt });
  seats.sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  const maxDevices = Math.max(DEFAULT_MAX_DEVICES, typeof record.maxDevices === 'number' ? record.maxDevices : 0);
  return jsonResponse({ ok: true, active: record.status === 'active', maxDevices, devices: seats });
}

async function handleAccountRelease(request, env) {
  const body = await request.json().catch(() => null);
  const licenseKey = body?.licenseKey?.trim();
  const ref = typeof body?.ref === 'string' ? body.ref : '';
  if (!licenseKey || !ref) return jsonResponse({ ok: false, reason: 'missing_key' }, 400);
  const raw = await env.LICENSES.get(`license:${licenseKey}`);
  if (!raw) return jsonResponse({ ok: false, reason: 'not_found' });
  const record = JSON.parse(raw);
  const devices = record.devices && typeof record.devices === 'object' ? record.devices : {};
  for (const id of Object.keys(devices)) {
    if (await deviceRef(id) === ref) {
      delete devices[id];
      record.devices = devices;
      await env.LICENSES.put(`license:${licenseKey}`, JSON.stringify(record));
      break;
    }
  }
  return jsonResponse({ ok: true });
}
```

Routes:

```js
if (url.pathname === '/account/lookup' && request.method === 'POST') return await handleAccountLookup(request, env);
if (url.pathname === '/account/release' && request.method === 'POST') return await handleAccountRelease(request, env);
```

Rate rules (the key is a bearer secret, so keep guessing slow; add beside `release`):

```js
{ name: 'account-lookup', method: 'POST', path: '/account/lookup', limits: [{ max: 10, windowSec: 60 }, { max: 100, windowSec: 3600 }], maxBodyBytes: 4096 },
{ name: 'account-release', method: 'POST', path: '/account/release', limits: [{ max: 10, windowSec: 60 }], maxBodyBytes: 4096 },
```

## To check before it ships

- Tests in `kontrol-license-worker.test.js`: lookup of a missing, revoked and active key; stale devices not listed; no write on lookup; release by ref frees only that seat.
- A short note in `cloudflare-worker/SETUP.md`.
- `privacy.html` and the outbound registry describe the extension's sends. This is a website send, already covered on the website's privacy page; decide whether the extension's privacy policy should mention the page too.
- Keys are `KTRL-` plus 12 random bytes (96 bits) from `generateLicenseKey()`, so guessing one is not practical; the rate rules above are a second guard.

I ran these handlers against a copy of the worker's own `deviceRef` and `pruneStaleDevices` with an in-memory KV: lookup lists only live seats, returns no email, release removes one seat, and an unknown key answers `not_found`.
