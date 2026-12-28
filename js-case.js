/* ==================================================================
   PROJECT PAGE
   - Shows the images one after the other; each stays for its own time
     (data-s on the thumbnail, in seconds). Films stay 15 s at most.
   - A chosen image stays 8 seconds, then the sequence goes on.
   - A chosen film, or a film with the sound on, plays to its end.
   - "Pause" stops everything until "Play".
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

  const CHOSEN_SECONDS = 8;
  const many = thumbs.length > 1;
  let index = -1;
  let playing = many;
  let sound = false;
  let media = null;
  let toEnd = false;        // the film on screen plays to its end
  let resume = false;       // go on by itself after full screen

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

  function show(i, chosen) {
    index = (i + thumbs.length) % thumbs.length;
    const t = thumbs[index];
    toEnd = isVideo(t) && !!(chosen || sound);
    const old = stage.querySelector('.stage__media');
    let el;
    let ready = 'load';

    if (isVideo(t)) {
      el = document.createElement('video');
      el.muted = !sound;
      el.loop = !toEnd;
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
    t.style.setProperty('--slot', Math.max(Number(t.dataset.s), chosen ? CHOSEN_SECONDS : 0) + 's');
    t.style.setProperty('--gone', '0s');

    // The time only starts to count once the image is really there
    el.addEventListener(ready, () => {
      if (media !== el) return;
      if (toEnd) followFilm();
      t.classList.add('is-timing');
    }, { once: true });
    el.addEventListener('ended', () => { if (media === el && playing) show(index + 1); });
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

  // The frame closes together with the end of the film
  function followFilm() {
    const t = thumbs[index];
    if (media.duration) t.style.setProperty('--slot', media.duration + 's');
    t.style.setProperty('--gone', -media.currentTime + 's');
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
    if (on && media && media.tagName === 'VIDEO') {      // let the film run to the end
      toEnd = true;
      media.loop = false;
      followFilm();
    }
  }

  function choose(i) { show(i, true); }

  function zoom(on) {
    page.classList.toggle('is-zoomed', on);
    if (on) { resume = playing; setPlaying(false); }
    else if (resume) { setPlaying(true); if (media && media.ended) show(index + 1); }
    if (media && media.tagName === 'VIDEO') media.controls = on;
  }

  // The frame closed: next image
  document.addEventListener('animationend', (e) => {
    if (e.animationName === 'frame' && playing && !toEnd) show(index + 1);
  });

  thumbs.forEach((t, i) => t.addEventListener('click', (e) => { e.preventDefault(); choose(i); }));
  if (playBtn) playBtn.addEventListener('click', () => {
    if (playing) { setPlaying(false); if (toEnd) media.pause(); }
    else { setPlaying(true); if (toEnd && media.paused && !media.ended) media.play(); else show(index + 1); }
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

  setPlaying(many);
  show(0);
})();
