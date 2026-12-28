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
  const bar = document.querySelector('.film');
  const range = document.querySelector('.film__line');
  const time = document.querySelector('.film__time');
  const zoomBtns = document.querySelectorAll('[data-do="zoom"]');
  if (!stage || !thumbs.length) return;

  const CHOSEN_SECONDS = 8;
  const many = thumbs.length > 1;
  let index = -1;
  let playing = many;
  let sound = false;
  let media = null;
  let dragging = false;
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

  /* ---- Images and films are made one step ahead ----
     The next one already waits, hidden, inside the page. Films are fully
     requested before their turn, so they start at once. */
  const waiting = new Map();

  function make(i) {
    const t = thumbs[i];
    let el;
    if (isVideo(t)) {
      el = document.createElement('video');
      el.muted = true;
      el.defaultMuted = true;
      el.playsInline = true;
      el.setAttribute('playsinline', '');
      el.preload = 'auto';
      if (t.dataset.poster) el.poster = t.dataset.poster;
      el.className = 'stage__media is-film is-next';
    } else {
      el = document.createElement('img');
      el.alt = t.dataset.alt || '';
      el.className = 'stage__media is-next';
    }
    el.src = t.href;
    stage.prepend(el);
    return el;
  }

  function prepare(i) {
    const n = (i + thumbs.length) % thumbs.length;
    waiting.forEach((el, k) => { if (k !== n) { drop(el); waiting.delete(k); } });
    if (n !== index && !waiting.has(n)) waiting.set(n, make(n));
  }

  function drop(el) {
    if (el.tagName === 'VIDEO') { el.pause(); el.removeAttribute('src'); el.load(); }
    el.remove();
  }

  // Browsers may refuse to start a film with sound: then it starts without
  function start(el) {
    const p = el.play();
    if (p) p.catch(() => {
      if (media !== el || el.muted) return;
      el.muted = true;
      sound = false;
      labelSound();
      const again = el.play();
      if (again) again.catch(() => {});
    });
  }

  function show(i, chosen) {
    index = (i + thumbs.length) % thumbs.length;
    const t = thumbs[index];
    const film = isVideo(t);
    toEnd = film && !!(chosen || sound);
    const old = media;
    const el = waiting.get(index) || make(index);
    waiting.delete(index);
    media = el;

    thumbs.forEach((x) => {
      x.classList.remove('is-timing');
      x.classList.toggle('is-on', x === t);
      if (x === t) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current');
    });
    t.style.setProperty('--slot', Math.max(Number(t.dataset.s), chosen ? CHOSEN_SECONDS : 0) + 's');
    t.style.setProperty('--gone', '0s');

    // The time only starts to count once the image is really there
    const begin = () => {
      if (media !== el || t.classList.contains('is-timing')) return;
      if (toEnd) followFilm();
      t.classList.add('is-timing');
      prepare(index + 1);
    };
    el.addEventListener('error', () => { if (media === el) { toEnd = false; begin(); } }, { once: true });
    if (film) {
      el.muted = !sound;
      el.loop = !toEnd;
      el.addEventListener('playing', begin);
      el.addEventListener('ended', () => { if (media === el && playing) show(index + 1); });
      el.addEventListener('timeupdate', () => { if (media === el) line(); });
      el.addEventListener('loadedmetadata', () => { if (media === el) place(); });
      start(el);
    } else if (el.complete && el.naturalWidth) begin();
    else el.addEventListener('load', begin, { once: true });

    el.classList.remove('is-next');
    if (old && old !== el) drop(old);

    if (row.scrollWidth > row.clientWidth) {
      row.scrollTo({ left: t.offsetLeft - row.clientWidth / 2 + t.offsetWidth / 2, behavior: 'smooth' });
    }
    if (count) count.textContent = two(index + 1) + ' / ' + two(thumbs.length);
    bar.hidden = !film;
    if (film) { soundBtn.hidden = t.dataset.sound !== '1'; line(); place(); }
  }

  /* ---- The row of small images fades where there is more to see ---- */
  const row = thumbs[0].parentElement;
  function fade() {
    row.classList.toggle('more-left', row.scrollLeft > 4);
    row.classList.toggle('more-right', row.scrollLeft < row.scrollWidth - row.clientWidth - 4);
  }
  row.addEventListener('scroll', fade, { passive: true });
  window.addEventListener('resize', fade);
  window.addEventListener('load', fade);

  /* ---- Sound and time line under a film ---- */
  const clock = (s) => Math.floor(s / 60) + ':' + two(Math.floor(s % 60));

  function line() {
    const d = media.duration || 0;
    const k = d ? media.currentTime / d : 0;
    if (!dragging) range.value = Math.round(k * 1000);
    range.style.setProperty('--done', k * 100 + '%');
    time.textContent = d ? clock(media.currentTime) + ' / ' + clock(d) : '';
  }

  // The strip takes the width of the film itself, not of the whole area
  function place() {
    if (!media || media.tagName !== 'VIDEO') return;
    const w = media.offsetWidth, h = media.offsetHeight;
    const r = media.videoWidth ? media.videoWidth / media.videoHeight : w / h;
    const fw = Math.min(w, h * r), fh = Math.min(h, w / r);
    const bw = Math.max(fw, Math.min(w, 260));
    bar.style.width = bw + 'px';
    bar.style.left = media.offsetLeft + (w - bw) / 2 + 'px';
    bar.style.top = media.offsetTop + (h + fh) / 2 + 'px';
  }
  window.addEventListener('resize', place);

  range.addEventListener('input', () => {
    if (!media.duration) return;
    dragging = true;
    media.currentTime = range.value / 1000 * media.duration;
    playOut();
    line();
  });
  range.addEventListener('change', () => { dragging = false; });

  // From here the film runs to its end before the next image comes
  function playOut() {
    toEnd = true;
    media.loop = false;
    followFilm();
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
    if (playBtn) { playBtn.querySelector('span').textContent = playing ? 'Pause' : 'Play'; playBtn.hidden = !many; }
  }

  function labelSound() { soundBtn.querySelector('span').textContent = sound ? 'Sound off' : 'Sound on'; }

  function setSound(on) {
    sound = on;
    labelSound();
    if (!media || media.tagName !== 'VIDEO') return;
    media.muted = !on;
    if (on) { playOut(); if (media.paused) start(media); }
  }

  function choose(i) { show(i, true); }

  function zoom(on) {
    page.classList.toggle('is-zoomed', on);
    if (on) { resume = playing; setPlaying(false); }
    else if (resume) { setPlaying(true); if (media && media.ended) show(index + 1); }
    place();
  }

  // The frame closed: next image
  document.addEventListener('animationend', (e) => {
    if (e.animationName === 'frame' && playing && !toEnd) show(index + 1);
  });

  thumbs.forEach((t, i) => t.addEventListener('click', (e) => { e.preventDefault(); choose(i); }));
  if (playBtn) playBtn.addEventListener('click', () => {
    if (playing) { setPlaying(false); if (media.tagName === 'VIDEO') media.pause(); }
    else { setPlaying(true); if (media.tagName === 'VIDEO' && !media.ended) { playOut(); start(media); } else show(index + 1); }
  });
  if (soundBtn) soundBtn.addEventListener('click', () => setSound(!sound));
  zoomBtns.forEach((b) => b.addEventListener('click', () => zoom(!page.classList.contains('is-zoomed'))));

  // Click = full screen. Swipe = previous / next.
  let x0 = null, y0 = 0, swiped = false;
  stage.addEventListener('pointerdown', (e) => { if (bar.contains(e.target)) return; x0 = e.clientX; y0 = e.clientY; swiped = false; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (many && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; choose(index + (dx < 0 ? 1 : -1)); }
  });
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  stage.addEventListener('click', (e) => {
    if (swiped || !e.target.classList.contains('stage__media')) return;
    zoom(!page.classList.contains('is-zoomed'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (page.classList.contains('is-zoomed')) zoom(false);
      else location.href = document.querySelector('.back').href;
    } else if (e.target === range) return;      // the arrows move the film
    else if (e.key === 'ArrowRight' && many) choose(index + 1);
    else if (e.key === 'ArrowLeft' && many) choose(index - 1);
  });

  setPlaying(many);
  fade();
  show(0);
})();
