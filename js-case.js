/* ==================================================================
   PROJECT PAGE
   - Shows the images one after the other; each stays for its own time
     (data-s on the thumbnail, in seconds).
   - Choosing an image stops the sequence. "Play" starts it again.
   - Arrow keys and swipes move between images, Esc leaves full screen.
   ================================================================== */
(function () {
  'use strict';

  const page = document.body;
  const stage = document.querySelector('.stage');
  const thumbs = Array.from(document.querySelectorAll('.thumb'));
  const count = document.querySelector('.count');
  const playBtn = document.querySelector('[data-do="play"]');
  const soundBtn = document.querySelector('[data-do="sound"]');
  const zoomBtns = document.querySelectorAll('[data-do="zoom"]');
  if (!stage || !thumbs.length) return;

  const many = thumbs.length > 1;
  let index = -1;
  let playing = many;
  let sound = false;
  let media = null;

  const two = (n) => String(n).padStart(2, '0');
  const isVideo = (t) => /\.mp4$/.test(t.getAttribute('href'));

  thumbs.forEach((t) => {
    t.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><rect x="2" y="2" pathLength="100"/></svg>');
    const rect = t.querySelector('rect');
    rect.style.width = 'calc(100% - 4px)';
    rect.style.height = 'calc(100% - 4px)';
  });

  function preload(i) {
    const t = thumbs[(i + thumbs.length) % thumbs.length];
    if (!isVideo(t)) new Image().src = t.href;
  }

  function show(i) {
    index = (i + thumbs.length) % thumbs.length;
    const t = thumbs[index];
    const old = stage.querySelector('.stage__media');
    let el;
    let ready = 'load';

    if (isVideo(t)) {
      el = document.createElement('video');
      el.muted = !sound;
      el.loop = true;
      el.autoplay = true;
      el.playsInline = true;
      el.poster = t.dataset.poster || '';
      ready = 'playing';
    } else {
      el = document.createElement('img');
      el.alt = t.dataset.alt || '';
    }
    el.className = 'stage__media';
    media = el;

    thumbs.forEach((x) => {
      x.classList.remove('is-timing');
      x.classList.toggle('is-on', x === t);
      if (x === t) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current');
    });
    t.style.setProperty('--slot', (window.caseSeconds && !isVideo(t) ? window.caseSeconds : t.dataset.s) + 's');

    // The time only starts to count once the image is really there
    el.addEventListener(ready, () => { if (media === el) t.classList.add('is-timing'); }, { once: true });
    el.addEventListener('error', () => { if (media === el) t.classList.add('is-timing'); }, { once: true });
    el.src = t.href;
    if (old) old.remove();
    stage.prepend(el);
    if (isVideo(t)) { const p = el.play(); if (p) p.catch(() => {}); }

    const row = t.parentElement;
    if (row.scrollWidth > row.clientWidth) {
      row.scrollTo({ left: t.offsetLeft - row.clientWidth / 2 + t.offsetWidth / 2, behavior: 'smooth' });
    }
    if (count) count.textContent = two(index + 1) + ' / ' + two(thumbs.length);
    if (soundBtn) soundBtn.hidden = !(isVideo(t) && t.dataset.sound === '1');
    preload(index + 1);
  }

  function setPlaying(on) {
    playing = on && many;
    page.classList.toggle('is-playing', playing);
    if (playBtn) { playBtn.textContent = playing ? 'Pause' : 'Play'; playBtn.hidden = !many; }
  }

  function setSound(on) {
    sound = on;
    if (media && media.tagName === 'VIDEO') media.muted = !on;
    if (soundBtn) soundBtn.textContent = on ? 'Sound off' : 'Sound on';
    if (on) setPlaying(false);      // let the film run to the end
  }

  function choose(i) { setPlaying(false); show(i); }

  function zoom(on) {
    page.classList.toggle('is-zoomed', on);
    if (on) setPlaying(false);
    if (media && media.tagName === 'VIDEO') media.controls = on;
  }

  // The frame closed: next image
  document.addEventListener('animationend', (e) => {
    if (e.animationName === 'frame' && playing) show(index + 1);
  });

  thumbs.forEach((t, i) => t.addEventListener('click', (e) => { e.preventDefault(); choose(i); }));
  if (playBtn) playBtn.addEventListener('click', () => {
    if (playing) setPlaying(false);
    else { if (sound) setSound(false); setPlaying(true); show(index + 1); }
  });
  if (soundBtn) soundBtn.addEventListener('click', () => setSound(!sound));
  zoomBtns.forEach((b) => b.addEventListener('click', () => zoom(!page.classList.contains('is-zoomed'))));

  // Click = full screen. Swipe = previous / next.
  let x0 = null, y0 = 0, swiped = false;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; swiped = false; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (many && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; choose(index + (dx < 0 ? 1 : -1)); }
  });
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  stage.addEventListener('click', (e) => {
    if (swiped || !e.target.classList.contains('stage__media')) return;
    if (e.target.controls) return;  // a film in full screen keeps its own controls
    zoom(!page.classList.contains('is-zoomed'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (page.classList.contains('is-zoomed')) zoom(false);
      else location.href = document.querySelector('.back').href;
    } else if (e.key === 'ArrowRight' && many) choose(index + 1);
    else if (e.key === 'ArrowLeft' && many) choose(index - 1);
  });

  /* ---- The title fills the width of its column ---- */
  const title = document.querySelector('.title');
  function fit() {
    if (!title) return;
    title.style.whiteSpace = 'nowrap';
    title.style.display = 'inline-block';
    title.style.fontSize = '100px';
    const room = title.parentElement.clientWidth;
    const size = Math.min(100 * room / title.offsetWidth, window.innerHeight * 0.2, 190);
    title.style.fontSize = Math.floor(size) + 'px';
    title.style.display = 'block';
  }
  fit();
  if (document.fonts) document.fonts.ready.then(fit);
  window.addEventListener('resize', fit);

  setPlaying(many);
  show(0);
})();
