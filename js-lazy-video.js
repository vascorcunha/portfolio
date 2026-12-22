/* Grid videos marked data-autoplay start loading and playing only when
   they come near the screen, and pause when they leave it. Without this,
   every video on a project page downloaded at once on arrival. */
(function () {
  'use strict';
  var vids = document.querySelectorAll('video[data-autoplay]');
  if (!vids.length) return;
  function play(v) {
    if (v.preload !== 'auto') { v.preload = 'auto'; }
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  if (!('IntersectionObserver' in window)) { vids.forEach(play); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) play(e.target);
      else if (!e.target.paused) e.target.pause();
    });
  }, { rootMargin: '300px 0px' });
  vids.forEach(function (v) { io.observe(v); });
})();
