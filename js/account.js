// The licence page. The key lives only in this closure: it is never written to storage, a cookie or the address bar.
(function () {
  var form = document.getElementById('lookup');
  var input = document.getElementById('key');
  var clear = document.getElementById('clear');
  var result = document.getElementById('result');
  var api = form.getAttribute('data-api');
  var key = '';
  var pendingRef = '';

  var el = function (tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  var say = function (text, cls) { result.textContent = ''; result.appendChild(el('p', text, cls || 'note')); };

  var post = function (path, body) {
    return fetch(api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.status = r.status; return j; }); });
  };

  var when = function (ms) {
    try { return new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' }); } catch (e) { return new Date(ms).toISOString(); }
  };

  var render = function (r) {
    result.textContent = '';
    var wrap = el('div', '', 'tint');
    wrap.appendChild(el('h2', r.active ? 'This licence is active' : 'This licence is not active'));
    var used = r.devices.length;
    wrap.appendChild(el('p', used + ' of ' + r.maxDevices + (r.maxDevices === 1 ? ' device' : ' devices') + ' in use.'));
    if (!r.active) wrap.appendChild(el('p', 'A licence that is not active cannot be used on a device. See the refund policy if you asked for a refund.'));
    if (used) {
      var box = el('div', '', 'tablewrap');
      var table = el('table');
      var head = el('thead'); var hr = el('tr');
      ['Browser', 'Last seen', 'Reference', ''].forEach(function (h) { var th = el('th', h); th.scope = 'col'; if (!h) th.className = 'sr'; if (h === 'Reference') th.className = 'ref'; hr.appendChild(th); });
      head.appendChild(hr); table.appendChild(head);
      var body = el('tbody');
      r.devices.forEach(function (d) {
        var tr = el('tr');
        var name = el('th', d.label || 'Unknown browser'); name.scope = 'row'; tr.appendChild(name);
        tr.appendChild(el('td', when(d.lastSeenAt)));
        tr.appendChild(el('td', d.ref, 'mono ref'));
        var td = el('td');
        var b = el('button', pendingRef === d.ref ? 'Confirm release' : 'Release seat', 'btn' + (pendingRef === d.ref ? ' danger' : ''));
        b.type = 'button';
        b.setAttribute('aria-label', (pendingRef === d.ref ? 'Confirm release of ' : 'Release seat held by ') + (d.label || 'unknown browser') + ', last seen ' + when(d.lastSeenAt));
        b.addEventListener('click', function () { release(d.ref); });
        td.appendChild(b); tr.appendChild(td);
        body.appendChild(tr);
      });
      table.appendChild(body); box.appendChild(table); wrap.appendChild(box);
      wrap.appendChild(el('p', 'KONTROL only tells the licence service the browser name and a random identifier, so devices are shown by browser and last-seen time. If you are not sure which is which, the most recently seen one is usually the device you are using now.', 'note'));
    }
    if (pendingRef) wrap.appendChild(el('p', 'Releasing a seat frees it straight away. Press "Confirm release" to go ahead, or look the key up again to cancel.', 'note'));
    result.appendChild(wrap);
  };

  var problem = function (r) {
    if (r.status === 429) return say('Too many attempts. Wait a minute and try again.');
    if (r.reason === 'not_found') return say('No licence matches that key. Check it for typing mistakes.');
    if (r.reason === 'missing_key') return say('Enter your licence key.');
    if (r.status === 404 || r.status === 405) return say('The licence service does not offer this lookup yet.');
    say('Something went wrong. Try again in a moment.');
  };

  var lookup = function () {
    say('Looking up...');
    return post('/account/lookup', { licenseKey: key }).then(function (r) {
      if (r.ok && Array.isArray(r.devices)) { render(r); result.focus(); } else problem(r);
    }, function () { say('Could not reach the licence service. Check your connection and try again.'); });
  };

  var release = function (ref) {
    if (pendingRef !== ref) { pendingRef = ref; lookup(); return; }
    pendingRef = '';
    say('Releasing...');
    post('/account/release', { licenseKey: key, ref: ref }).then(function (r) {
      if (r.ok) lookup(); else problem(r);
    }, function () { say('Could not reach the licence service. Check your connection and try again.'); });
  };

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    key = input.value.trim();
    pendingRef = '';
    if (!key) return say('Enter your licence key.');
    clear.hidden = false;
    lookup();
  });

  clear.addEventListener('click', function () {
    key = ''; pendingRef = ''; input.value = ''; result.textContent = ''; clear.hidden = true; input.focus();
  });
})();
