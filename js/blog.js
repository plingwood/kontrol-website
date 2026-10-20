// Blog filter (search box plus tag buttons) and the copy-link button. The list is already in the page, so without this script every post still shows.
(function () {
  var filters = document.getElementById('filters');
  var list = document.getElementById('posts');
  if (filters && list) {
    var q = document.getElementById('q');
    var count = document.getElementById('count');
    var none = document.getElementById('none');
    var chips = Array.prototype.slice.call(filters.querySelectorAll('.chip'));
    var items = Array.prototype.slice.call(list.querySelectorAll('.post'));
    var active = {};

    var fromUrl = function () {
      var p = new URLSearchParams(location.search);
      q.value = p.get('q') || '';
      (p.get('tag') || '').split(',').forEach(function (t) { if (t) active[t] = true; });
    };
    var toUrl = function () {
      var p = new URLSearchParams();
      if (q.value.trim()) p.set('q', q.value.trim());
      var tags = Object.keys(active);
      if (tags.length) p.set('tag', tags.join(','));
      var s = p.toString();
      try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); } catch (e) { /* not essential */ }
    };
    var apply = function () {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      var tags = Object.keys(active);
      var shown = 0;
      items.forEach(function (li) {
        var have = li.getAttribute('data-tags').split(',');
        var text = li.getAttribute('data-text');
        var ok = tags.every(function (t) { return have.indexOf(t) !== -1; }) && words.every(function (w) { return text.indexOf(w) !== -1; });
        li.hidden = !ok;
        if (ok) shown++;
      });
      chips.forEach(function (c) { c.setAttribute('aria-pressed', active[c.getAttribute('data-tag')] ? 'true' : 'false'); });
      none.hidden = shown !== 0;
      count.textContent = shown === items.length ? items.length + (items.length === 1 ? ' post' : ' posts') : shown + ' of ' + items.length + ' posts';
      toUrl();
    };

    fromUrl();
    filters.hidden = false;
    q.addEventListener('input', apply);
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var t = c.getAttribute('data-tag');
        if (active[t]) delete active[t]; else active[t] = true;
        apply();
      });
    });
    apply();
  }

  var copy = document.querySelector('[data-copy-link]');
  if (copy) {
    var label = copy.textContent;
    copy.addEventListener('click', function () {
      var done = function (ok) {
        copy.textContent = ok ? 'Link copied' : 'Copy failed';
        setTimeout(function () { copy.textContent = label; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href.split('#')[0]).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  }
})();
