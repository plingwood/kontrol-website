(function () {
  var filters = document.getElementById('filters'), entries = document.getElementById('entries'), none = document.getElementById('none');
  if (!filters || !entries) return;
  var chips = Array.prototype.slice.call(filters.querySelectorAll('.chip')), items = Array.prototype.slice.call(entries.querySelectorAll('.entry'));
  function apply(tag) {
    var shown = 0;
    items.forEach(function (e) { var ok = !tag || e.getAttribute('data-tags').split(',').indexOf(tag) !== -1; e.hidden = !ok; if (ok) shown++; });
    chips.forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-tag') === tag ? 'true' : 'false'); });
    none.hidden = shown !== 0;
  }
  chips.forEach(function (c) { c.addEventListener('click', function () { apply(c.getAttribute('data-tag')); }); });
  filters.hidden = false;
})();
