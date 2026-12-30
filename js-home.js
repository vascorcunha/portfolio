/* ================================================================
   V — Menu controller
   - State management (home / creative / photography)
   - Loading screen (CSS-driven; skipped on refresh in same tab)
   - Keyboard navigation (Arrows, PageUp/PageDown, Escape)
   - Scroll / swipe: down opens Creative, up opens Photography
   - Phone: the centre logo animates by itself after the loader
   - Lazy-loading of grid GIFs / images on first panel open
   ================================================================ */
(function () {
  'use strict';

  const VALID_STATES = ['home', 'creative', 'photography'];
  const LOADER_SEEN_KEY = 'v-loader-seen';

  const body = document.body;
  const loadingScreen = document.getElementById('loadingScreen');
  const creativePanel = document.getElementById('creativePanel');
  const photographyPanel = document.getElementById('photographyPanel');

  /* ----------------------------------------------------------------
     Middle of the glass (iPhone, Safari, held upright)
     Safari's bar at the bottom is much taller than the clock at the top,
     so the middle of the page is higher than the middle of the phone.
     The sentence and the V move down by the difference (--mid).
     ---------------------------------------------------------------- */
  (function () {
    const ua = navigator.userAgent;
    if (!loadingScreen || !/iPhone/.test(ua) || !/Version\/.*Safari\//.test(ua)) return;
    if (!window.matchMedia('(orientation: portrait)').matches || navigator.standalone) return;
    const clock = screen.height >= 852 && screen.height !== 896 ? 60 : screen.height >= 812 ? 47 : 20;
    const shift = screen.height / 2 - clock - loadingScreen.offsetHeight / 2;
    if (shift > 0) document.documentElement.style.setProperty('--mid', Math.min(shift, 60) + 'px');
  })();

  /* ----------------------------------------------------------------
     Loading screen
     - Animation runs once per browser session via CSS.
     - On refresh (same tab/session), we skip it entirely.
     ---------------------------------------------------------------- */
  if (loadingScreen) {
    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(LOADER_SEEN_KEY) === '1';
    } catch (_) { /* sessionStorage may be blocked — fall through and play loader */ }

    if (alreadySeen) {
      // Skip animations entirely
      loadingScreen.classList.add('is-skipped');
      loadingScreen.setAttribute('aria-hidden', 'true');
    } else {
      try { sessionStorage.setItem(LOADER_SEEN_KEY, '1'); } catch (_) { /* ignore */ }
      // After the CSS fadeOut completes (~3s total), mark hidden for a11y
      setTimeout(() => loadingScreen.setAttribute('aria-hidden', 'true'), 3000);
    }
  }

  /* ----------------------------------------------------------------
     Lazy load — set --gif and <img src> only when a panel opens
     ---------------------------------------------------------------- */
  const lazyHydrated = new WeakSet();

  function hydratePanel(panel) {
    if (!panel || lazyHydrated.has(panel)) return;
    lazyHydrated.add(panel);

    const isMobile = window.matchMedia('(max-width: 768px)').matches;

    // Set background-image on .creative-img-wrap and .photo-img-wrap
    panel.querySelectorAll('[data-gif]').forEach((wrap) => {
      const url = wrap.getAttribute('data-gif');
      if (url) wrap.style.setProperty('--gif', `url('${url}')`);
    });

    // Set src on <img data-src="..."> (mobile creative grid + all photo tiles).
    // On mobile photography tiles the GIF IS the visible background, so
    // we skip loading the static cover image to save bandwidth.
    panel.querySelectorAll('img[data-src]').forEach((img) => {
      if (isMobile && img.closest('.photo-img-wrap')) return;
      const url = img.getAttribute('data-src');
      if (url && !img.src) {
        img.src = url;
        img.loading = 'lazy';
        img.decoding = 'async';
      }
    });
  }

  /* ----------------------------------------------------------------
     "who am i?": every time the note comes back it is in another place
     ---------------------------------------------------------------- */
  const note = document.querySelector('.whoami');
  if (note) {
    const spots = ['below-right', 'above-left', 'below-left', 'above-right'];
    let spot = 0;
    note.addEventListener('animationiteration', (e) => {
      if (e.target !== note) return;
      spot = (spot + 1) % spots.length;
      note.dataset.spot = spots[spot];
    });
  }

  /* ----------------------------------------------------------------
     State management
     ---------------------------------------------------------------- */
  function setState(next) {
    if (!VALID_STATES.includes(next)) next = 'home';

    body.setAttribute('data-state', next);

    if (creativePanel) {
      creativePanel.setAttribute('aria-hidden', next === 'creative' ? 'false' : 'true');
    }
    if (photographyPanel) {
      photographyPanel.setAttribute('aria-hidden', next === 'photography' ? 'false' : 'true');
    }

    if (next === 'creative') hydratePanel(creativePanel);
    if (next === 'photography') hydratePanel(photographyPanel);
  }

  /* ----------------------------------------------------------------
     Click delegation — any element with [data-action]
     ---------------------------------------------------------------- */
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-action]');
    if (!trigger) return;

    const action = trigger.getAttribute('data-action');

    if (action === 'home') {
      e.preventDefault();
      setState('home');
      return;
    }

    if (action === 'open') {
      e.preventDefault();
      const target = trigger.getAttribute('data-target');
      // The arrow of the open section closes it again
      setState(body.getAttribute('data-state') === target ? 'home' : target);
    }
  });

  /* ----------------------------------------------------------------
     Keyboard navigation
       ←  open Creative
       →  open Photography
       Esc / ↑ / ↓ (mobile)  go home
       Space                  open the logo link (Who Am I)
     Ignored when focus is inside a link/button inside an open panel,
     so the user can still tab through tiles normally.
     ---------------------------------------------------------------- */
  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  }

  function isInteractiveFocus(el) {
    if (!el || el === document.body) return false;
    return el.tagName === 'BUTTON' || el.tagName === 'A';
  }

  document.addEventListener('keydown', (e) => {
    if (isTypingTarget(e.target)) return;

    const state = body.getAttribute('data-state') || 'home';
    const isMobile = window.matchMedia('(max-width: 768px)').matches;

    // Spacebar → open the logo link (Who Am I).
    // Skip when focus is on a button/anchor so Space still activates that
    // element as the user expects (keyboard a11y).
    if (e.key === ' ' || e.key === 'Spacebar') {
      if (!isInteractiveFocus(document.activeElement)) {
        e.preventDefault();
        const logo = document.querySelector('.menu-logo-link');
        if (logo) logo.click();
      }
      return;
    }

    switch (e.key) {
      case 'Escape':
        if (state !== 'home') {
          e.preventDefault();
          setState('home');
        }
        break;

      case 'ArrowLeft':
        if (!isMobile && state === 'home') {
          e.preventDefault();
          setState('creative');
        } else if (!isMobile && state === 'photography') {
          e.preventDefault();
          setState('home');
        }
        break;

      case 'ArrowRight':
        if (!isMobile && state === 'home') {
          e.preventDefault();
          setState('photography');
        } else if (!isMobile && state === 'creative') {
          e.preventDefault();
          setState('home');
        }
        break;

      case 'ArrowUp':
        if (isMobile && state === 'home') {
          e.preventDefault();
          setState('creative');
        } else if (isMobile && state === 'photography') {
          e.preventDefault();
          setState('home');
        }
        break;

      case 'ArrowDown':
        if (isMobile && state === 'home') {
          e.preventDefault();
          setState('photography');
        } else if (isMobile && state === 'creative') {
          e.preventDefault();
          setState('home');
        }
        break;

      case 'PageDown':
        e.preventDefault();
        stepFromScroll(1);
        break;

      case 'PageUp':
        e.preventDefault();
        stepFromScroll(-1);
        break;

      default:
        break;
    }
  });


  /* ----------------------------------------------------------------
     Scroll / swipe to open
       scroll down (wheel, trackpad, swipe up, PageDown)  → Creative
       scroll up   (wheel, trackpad, swipe down, PageUp)  → Photography
     With a panel open, the opposite direction goes back home.
     One gesture = one step: a trackpad's inertia tail is ignored
     until the wheel has been quiet for GESTURE_QUIET_MS.
     Scrolling inside an open panel that can still scroll is left
     alone (normal scrolling).
     ---------------------------------------------------------------- */
  const SCROLL_DOWN_OPENS = 'creative';
  const SCROLL_UP_OPENS = 'photography';
  const WHEEL_THRESHOLD = 30;      // px of wheel travel before a gesture counts
  const SWIPE_THRESHOLD = 50;      // px of finger travel before a swipe counts
  const GESTURE_QUIET_MS = 220;    // wheel silence that ends a gesture

  function openPanelEl() {
    const s = body.getAttribute('data-state');
    if (s === 'creative') return creativePanel;
    if (s === 'photography') return photographyPanel;
    return null;
  }

  // Can this element scroll further in direction dir (+1 down, -1 up)?
  function canScroll(el, dir) {
    if (!el || el.scrollHeight <= el.clientHeight + 1) return false;
    return dir > 0
      ? el.scrollTop + el.clientHeight < el.scrollHeight - 1
      : el.scrollTop > 0;
  }

  // dir: +1 = scroll down, -1 = scroll up
  function stepFromScroll(dir) {
    const state = body.getAttribute('data-state') || 'home';
    const opens = dir > 0 ? SCROLL_DOWN_OPENS : SCROLL_UP_OPENS;
    const closes = dir > 0 ? SCROLL_UP_OPENS : SCROLL_DOWN_OPENS;
    if (state === 'home') setState(opens);
    else if (state === closes) setState('home');
  }

  let wheelAcc = 0;
  let wheelUsed = false;     // this gesture already did something (or scrolled a panel)
  let wheelTimer = null;

  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;  // pinch-zoom on trackpads
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelAcc = 0; wheelUsed = false; }, GESTURE_QUIET_MS);
    if (wheelUsed) return;

    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (!dy || Math.abs(dy) < Math.abs(e.deltaX)) return;
    const dir = dy > 0 ? 1 : -1;

    const panel = openPanelEl();
    if (panel && panel.contains(e.target) && canScroll(panel, dir)) {
      wheelUsed = true;      // let the panel scroll; don't switch on this gesture's tail
      return;
    }

    wheelAcc += dy;
    if (Math.abs(wheelAcc) >= WHEEL_THRESHOLD) {
      wheelUsed = true;
      stepFromScroll(wheelAcc > 0 ? 1 : -1);
    }
  }, { passive: true });

  let touchY = null, touchX = null, touchPanelTop = 0, touchInPanel = null;

  window.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { touchY = null; return; }
    touchY = e.touches[0].clientY;
    touchX = e.touches[0].clientX;
    const panel = openPanelEl();
    touchInPanel = panel && panel.contains(e.target) ? panel : null;
    touchPanelTop = touchInPanel ? touchInPanel.scrollTop : 0;
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    if (touchY === null) return;
    const t = e.changedTouches[0];
    const dy = touchY - t.clientY;   // finger moved up → positive → "scroll down"
    const dx = touchX - t.clientX;
    touchY = null;
    if (Math.abs(dy) < SWIPE_THRESHOLD || Math.abs(dy) < Math.abs(dx) * 1.5) return;
    // The swipe scrolled the panel's own list → it was normal scrolling
    if (touchInPanel && touchInPanel.scrollTop !== touchPanelTop) return;
    if (touchInPanel && canScroll(touchInPanel, dy > 0 ? 1 : -1)) return;
    stepFromScroll(dy > 0 ? 1 : -1);
  }, { passive: true });

  /* ----------------------------------------------------------------
     Phone only: the centre logo plays its animation by itself
     AUTO_LOGO_DELAY_MS after the loading screen has gone.
     ---------------------------------------------------------------- */
  const AUTO_LOGO_DELAY_MS = 2000;
  const LOADER_MS = 3000;          // matches the CSS: fadeOut 1s after 2s

  const logoLink = document.querySelector('.menu-logo-link');
  if (logoLink && window.matchMedia('(max-width: 768px)').matches) {
    const skipped = loadingScreen && loadingScreen.classList.contains('is-skipped');
    setTimeout(() => logoLink.classList.add('is-auto-playing'),
      (skipped ? 0 : LOADER_MS) + AUTO_LOGO_DELAY_MS);
  }

  /* ----------------------------------------------------------------
     Init
     ---------------------------------------------------------------- */
  // Coming back from a project (index.html#creative) opens the section
  // again, at the same place in the list.
  const SCROLL_KEY = 'v-creative-scroll';
  const wanted = location.hash.slice(1);
  if (wanted === 'creative' || wanted === 'photography') {
    if (loadingScreen) loadingScreen.classList.add('is-skipped');
    body.classList.add('no-slide');
    setState(wanted);
    if (wanted === 'creative' && creativePanel) {
      try { creativePanel.scrollTop = Number(sessionStorage.getItem(SCROLL_KEY)) || 0; } catch (_) { /* ignore */ }
    }
    requestAnimationFrame(() => requestAnimationFrame(() => body.classList.remove('no-slide')));
  } else {
    setState('home');
  }
  if (creativePanel) {
    creativePanel.addEventListener('click', () => {
      try { sessionStorage.setItem(SCROLL_KEY, String(creativePanel.scrollTop)); } catch (_) { /* ignore */ }
    });
  }
})();