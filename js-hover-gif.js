/* Album hover animations (style="--gif:url(...)") load only when needed:
   on screens with a mouse, for cards that are on screen once the page
   has loaded, and at once for a card the pointer or keyboard reaches.
   Touch screens never show the hover, so they never download it. */
(function () {
  'use strict';
  var wraps = document.querySelectorAll('.photo-grid .photo-img-wrap');
  if (!wraps.length || !window.matchMedia('(hover: hover)').matches) return;
  function on(w) { w.classList.add('gif-on'); }
  document.querySelectorAll('.photo-grid a').forEach(function (a) {
    var w = a.querySelector('.photo-img-wrap');
    if (!w) return;
    a.addEventListener('pointerenter', function () { on(w); });
    a.addEventListener('focus', function () { on(w); });
  });
  if (!('IntersectionObserver' in window)) return;
  window.addEventListener('load', function () {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { on(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '200px 0px' });
    wraps.forEach(function (w) { io.observe(w); });
  });
})();
