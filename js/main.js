(function () {
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Page Loading Screen ---------- */
  var pageLoader = document.getElementById('pageLoader');
  var loaderPercent = document.getElementById('loaderPercent');
  var loaderBar = document.getElementById('loaderBar');
  var loaderStart = performance.now();
  var loaderFinished = false;
  document.body.classList.add('loading');

  function finishPageLoader() {
    if (loaderFinished) return;
    loaderFinished = true;
    if (loaderPercent) loaderPercent.textContent = '100';
    if (loaderBar) loaderBar.style.width = '100%';

    window.setTimeout(function () {
      if (pageLoader) {
        pageLoader.classList.add('is-leaving');
        pageLoader.setAttribute('aria-label', 'Mormon Pioneer Trail page loaded');
      }
      document.body.classList.remove('loading');
      document.body.classList.add('ld');
      window.setTimeout(function () {
        if (pageLoader) pageLoader.remove();
      }, reducedMotion ? 0 : 900);
    }, reducedMotion ? 0 : 220);
  }

  if (pageLoader) {
    var progress = 8;
    var loaderTimer = window.setInterval(function () {
      progress = Math.min(progress + Math.ceil(Math.random() * 8), 92);
      if (loaderPercent) loaderPercent.textContent = String(progress);
      if (loaderBar) loaderBar.style.width = progress + '%';
    }, 120);

    function completeLoaderWhenReady() {
      window.clearInterval(loaderTimer);
      var elapsed = performance.now() - loaderStart;
      var minimumDisplay = reducedMotion ? 0 : 1400;
      window.setTimeout(finishPageLoader, Math.max(0, minimumDisplay - elapsed));
    }

    if (document.readyState === 'complete') {
      completeLoaderWhenReady();
    } else {
      window.addEventListener('load', completeLoaderWhenReady, { once: true });
    }
    window.setTimeout(finishPageLoader, 6000);
  } else {
    document.body.classList.remove('loading');
  }
  /* ---------- END Page Loading Screen ---------- */

  /* ---------- Smooth Scrolling (Lenis) ---------- */
  var lenis = null;
  if (window.Lenis && !reducedMotion) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    (function raf(t) {
      if (!document.hidden) lenis.raf(t);
      requestAnimationFrame(raf);
    })(performance.now());
  }

  /* ---------- Mobile Drawer Navigation ---------- */
  var navBurger = document.getElementById('navBurger');
  var mobileDrawer = document.getElementById('mobileDrawer');
  function closeDrawer() {
    if (!navBurger || !mobileDrawer) return;
    mobileDrawer.hidden = true;
    navBurger.setAttribute('aria-expanded', 'false');
  }
  if (navBurger && mobileDrawer) {
    navBurger.addEventListener('click', function () {
      var willOpen = mobileDrawer.hidden;
      mobileDrawer.hidden = !willOpen;
      navBurger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  }

  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id && id.length > 1 && document.querySelector(id)) {
        e.preventDefault();
        closeDrawer();
        if (lenis) {
          lenis.scrollTo(id, { offset: -56 });
        } else {
          document.querySelector(id).scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        }
      }
    });
  });

  /* ---------- Split 3D Portal Hero ---------- */
  var T = document.getElementById('heroT');
  var ht = document.getElementById('ht');
  var hb = document.getElementById('hb');
  var ms = document.getElementById('mission');
  var sp = document.getElementById('split');
  var nav = document.getElementById('nav');
  if (T && ht && hb) {
    [ht, hb].forEach(function (half, i) {
      half.appendChild(T.content.cloneNode(true));
      if (i) half.setAttribute('aria-hidden', 'true');
    });
  }

  var counted = false;
  var marqueeBand = document.getElementById('marqueeBand');
  var storySection = document.getElementById('story');
  var storyPhoto = storySection && storySection.querySelector('.story-photo');
  var storyCopy = storySection && storySection.querySelector('.story-copy');
  var mapSection = document.getElementById('map');
  var mapWrap = mapSection && mapSection.querySelector('.map-wrap');
  var mapArt = mapWrap && mapWrap.querySelector('.map-art');
  var mapPapers = mapWrap ? [].slice.call(mapWrap.querySelectorAll('.map-paper-piece')) : [];
  var mapTrail = mapWrap && mapWrap.querySelector('#trail');
  var mapTrailLength = mapTrail ? mapTrail.getTotalLength() : 0;
  var mapPins = mapWrap ? [].slice.call(mapWrap.querySelectorAll('[data-route-stop]')) : [];
  var mapReadout = document.getElementById('mapReadout');
  var ancestorSection = document.querySelector('[data-ancestor-section]');
  var ancestorTimeline = ancestorSection && ancestorSection.querySelector('.ancestor-timeline');
  var ancestorStops = ancestorTimeline ? [].slice.call(ancestorTimeline.querySelectorAll('.ancestor-stop')) : [];
  var trailSection = document.getElementById('news');
  var scrollSections = [].slice.call(document.querySelectorAll('[data-scroll-sec]'));

  /* ---------- HUD Waypoints ---------- */
  var hudMiles = document.getElementById('hudMiles');
  var hudState = document.getElementById('hudState');
  var hudRailFill = document.getElementById('hudRailFill');
  var hudDots = [].slice.call(document.querySelectorAll('[data-hud-sec]'));
  var hudStates = [
    { at: 0.0, label: 'Nauvoo, IL' },
    { at: 0.16, label: 'Iowa Prairies' },
    { at: 0.36, label: 'Nebraska Valley' },
    { at: 0.56, label: 'Casper, WY' },
    { at: 0.78, label: 'Wasatch Range, UT' },
    { at: 0.92, label: 'Salt Lake Valley' }
  ];

  /* ---------- Story Character Prep ---------- */
  var storyChars = [];
  var storyVisibleChars = 0;
  if (storyCopy && !reducedMotion) {
    storyCopy.querySelectorAll('[data-story-copy]').forEach(function (el) {
      var text = el.textContent.replace(/\s+/g, ' ').trim();
      var srText = document.createElement('span');
      srText.className = 'story-sr-only';
      srText.textContent = text;
      var typedText = document.createElement('span');
      typedText.className = 'story-typed';
      typedText.setAttribute('aria-hidden', 'true');
      typedText.style.whiteSpace = 'pre-wrap';
      Array.from(text).forEach(function (character) {
        var char = document.createElement('span');
        char.className = 'story-char';
        char.textContent = character;
        typedText.appendChild(char);
        storyChars.push(char);
      });
      el.textContent = '';
      el.appendChild(srText);
      el.appendChild(typedText);
    });
  }

  function easeInOutQuad(x) {
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  function easeOutCubic(x) {
    return 1 - Math.pow(1 - x, 3);
  }

  var imagePanDistance = 0;
  var splitDistance = window.innerHeight;

  function updateScrollRange() {
    if (!sp) return;
    imagePanDistance = Math.max(120, window.innerHeight * 0.38);
    splitDistance = Math.max(480, window.innerHeight * 1.05);
    if (!reducedMotion) {
      sp.style.height = (window.innerHeight + imagePanDistance + splitDistance) + 'px';
    }
  }

  /* ---------- Interactive Map Pin Readout ---------- */
  if (mapPins.length && mapReadout) {
    function selectPin(pin) {
      mapPins.forEach(function (p) { p.classList.toggle('is-active', p === pin); });
      var strong = mapReadout.querySelector('strong');
      var small = mapReadout.querySelector('small');
      if (strong && pin.dataset.name) strong.textContent = pin.dataset.name.toUpperCase();
      if (small && pin.dataset.mile) small.textContent = pin.dataset.mile;
    }
    mapPins.forEach(function (pin) {
      pin.addEventListener('mouseenter', function () { selectPin(pin); });
      pin.addEventListener('click', function () { selectPin(pin); });
    });
  }

  /* ---------- Section-by-Section 3D Scroll Choreography ---------- */
  function updateScrollSections() {
    if (reducedMotion) return;
    var vh = window.innerHeight || 1;
    scrollSections.forEach(function (sec) {
      var r = sec.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 1.5) return;
      // Enter smoothly as top of section climbs from 98% of viewport height to 34%
      var rawEnter = (vh * 0.98 - r.top) / Math.max(1, vh * 0.64);
      var enter = easeOutCubic(Math.max(0, Math.min(1, rawEnter)));
      var rawExit = -r.top / Math.max(1, r.height);
      var exit = Math.max(0, Math.min(1, rawExit));
      sec.style.setProperty('--enter', enter.toFixed(4));
      sec.style.setProperty('--exit', exit.toFixed(4));
    });
  }

  function updateStoryScroll() {
    if (!storySection || reducedMotion) return;
    var vh = window.innerHeight || 1;
    var rect = storySection.getBoundingClientRect();
    if (rect.bottom < -100 || rect.top > vh * 1.2) return;
    var scrollRange = Math.max(1, storySection.offsetHeight - vh);
    var stickyProgress = Math.max(0, Math.min(1, (64 - rect.top) / scrollRange));
    var enterRaw = Math.max(0, Math.min(1, (vh * 0.95 - rect.top) / Math.max(1, vh * 0.72)));
    var enter = easeOutCubic(enterRaw);

    if (storyPhoto) {
      storyPhoto.style.transform =
        'perspective(1200px) translate3d(' + (-14 * (1 - enter)).toFixed(2) + 'vw, 0, ' + (-160 * (1 - enter)).toFixed(1) + 'px) scale(' + (0.72 + 0.28 * enter).toFixed(3) + ') rotateY(' + (20 * (1 - enter)).toFixed(2) + 'deg)';
      storyPhoto.style.opacity = (0.28 + 0.72 * enter).toFixed(3);
    }
    if (storyCopy) {
      storyCopy.style.transform =
        'perspective(1200px) translate3d(' + (44 * (1 - enter)).toFixed(1) + 'px, 0, ' + (-110 * (1 - enter)).toFixed(1) + 'px) rotateY(' + (-12 * (1 - enter)).toFixed(2) + 'deg)';
      storyCopy.style.opacity = (0.35 + 0.65 * enter).toFixed(3);
      var buttonProgress = Math.max(0, Math.min(1, (stickyProgress - 0.52) / 0.24));
      var button = storyCopy.querySelector('.story-cta');
      if (button) {
        button.style.opacity = buttonProgress.toFixed(3);
        button.style.transform = 'translateY(' + (12 * (1 - buttonProgress)).toFixed(1) + 'px)';
        button.style.pointerEvents = buttonProgress > 0.7 ? 'auto' : 'none';
      }
    }

    var typingProgress = Math.max(0, Math.min(1, enter * 0.28 + stickyProgress * 0.88));
    var visibleChars = Math.floor(storyChars.length * typingProgress);
    if (visibleChars > storyVisibleChars) {
      for (var i = storyVisibleChars; i < visibleChars; i++) storyChars[i].classList.add('is-visible');
    } else if (visibleChars < storyVisibleChars) {
      for (var j = visibleChars; j < storyVisibleChars; j++) storyChars[j].classList.remove('is-visible');
    }
    storyVisibleChars = visibleChars;

    var cue = storySection.querySelector('.story-scroll-cue');
    if (cue) cue.style.opacity = Math.max(0, 1 - stickyProgress * 2.2).toFixed(3);
  }

  var mapRunner = document.getElementById('trailRunner');
  var mapReplayBtn = document.getElementById('mapReplayBtn');
  var mapReplayOverride = null;

  function renderMapDraw(eased) {
    mapPapers.forEach(function (paper, i) {
      var direction = i === 0 ? -1 : 1;
      paper.style.transform =
        'translate3d(' + (direction * 14 * eased).toFixed(2) + 'vw, 0, ' + (-90 * eased).toFixed(1) + 'px) rotateY(' + (direction * 76 * eased).toFixed(2) + 'deg)';
      paper.style.opacity = Math.max(0, 1 - eased * 1.15).toFixed(3);
    });

    if (mapTrail && mapTrailLength) {
      mapTrail.style.strokeDasharray = mapTrailLength.toFixed(1);
      mapTrail.style.strokeDashoffset = (mapTrailLength * (1 - eased)).toFixed(1);
      if (mapRunner) {
        var pt = mapTrail.getPointAtLength(mapTrailLength * eased);
        mapRunner.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
        mapRunner.style.opacity = eased > 0.02 ? '1' : '0';
      }
    }

    mapPins.forEach(function (pin) {
      var stopProgress = +pin.dataset.routeStop;
      var op = Math.max(0.15, Math.min(1, (eased - stopProgress + 0.14) / 0.12));
      pin.style.opacity = op.toFixed(2);
    });
  }

  function updateMapScroll() {
    if (!mapSection || !mapArt || reducedMotion) return;
    if (mapReplayOverride !== null) {
      renderMapDraw(mapReplayOverride);
      return;
    }
    var rect = mapArt.getBoundingClientRect();
    if (rect.bottom < -100) { /* fully drawn already */ }
    var progress = Math.max(0, Math.min(1, (window.innerHeight * 0.92 - rect.top) / Math.max(1, window.innerHeight * 0.62)));
    var eased = easeOutCubic(progress);
    renderMapDraw(eased);
  }

  if (mapReplayBtn) {
    mapReplayBtn.addEventListener('click', function () {
      if (reducedMotion) return;
      var t0 = performance.now();
      var duration = 2300;
      (function step(now) {
        var k = Math.min(1, (now - t0) / duration);
        mapReplayOverride = easeInOutQuad(k);
        renderMapDraw(mapReplayOverride);
        if (mapReadout) {
          var activePin = null;
          mapPins.forEach(function (p) {
            if (mapReplayOverride >= +p.dataset.routeStop - 0.04) activePin = p;
          });
          if (activePin) {
            var strong = mapReadout.querySelector('strong');
            var small = mapReadout.querySelector('small');
            if (strong) strong.textContent = activePin.dataset.name.toUpperCase();
            if (small) small.textContent = activePin.dataset.mile;
          }
        }
        if (k < 1) {
          requestAnimationFrame(step);
        } else {
          mapReplayOverride = null;
        }
      })(t0);
    });
  }

  var compactMQ = window.matchMedia('(max-width: 900px)');
  function updateAncestorTimeline() {
    if (!ancestorSection || !ancestorTimeline) return;
    var progress = 1;
    if (!reducedMotion) {
      var rect = ancestorSection.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > window.innerHeight + 200) return;
      var scrollRange = Math.max(1, ancestorSection.offsetHeight - window.innerHeight);
      progress = Math.max(0, Math.min(1, (64 - rect.top) / scrollRange));
    }
    var compact = !reducedMotion && compactMQ.matches;
    var currentIndex = Math.min(ancestorStops.length - 1, Math.floor(progress * Math.max(0, ancestorStops.length - 1)));
    ancestorTimeline.style.setProperty('--timeline-progress', progress.toFixed(3));
    ancestorSection.classList.toggle('ancestor-cta-visible', progress >= 0.95);
    ancestorStops.forEach(function (stop, i) {
      var revealed = progress >= i / Math.max(1, ancestorStops.length - 1);
      var current = compact && i === currentIndex;
      stop.classList.toggle('is-passed', revealed);
      stop.classList.toggle('is-revealed', revealed);
      stop.classList.toggle('is-current', current);
      stop.setAttribute('aria-hidden', (!revealed || (compact && !current)) ? 'true' : 'false');
      stop.querySelectorAll('button').forEach(function (button) {
        button.disabled = !revealed || (compact && !current);
      });
    });
  }

  function updateTrailScroll() {
    if (!trailSection || reducedMotion) return;
    var rect = trailSection.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    var progress = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)));
    trailSection.querySelectorAll('.trail-card-photo img').forEach(function (image) {
      image.style.setProperty('--trail-parallax', ((0.5 - progress) * 16).toFixed(1) + 'px');
    });
  }

  var lastMiles = -1;
  var hudSecEls = hudDots.map(function (d) { return document.getElementById(d.dataset.hudSec); });
  function updateHud() {
    var doc = document.documentElement;
    var maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    var p = Math.max(0, Math.min(1, (window.scrollY || 0) / maxScroll));
    var miles = Math.round(p * 1440);
    if (hudMiles && miles !== lastMiles) {
      lastMiles = miles;
      hudMiles.textContent = String(miles).padStart(4, '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' MI';
    }
    if (hudRailFill) hudRailFill.style.transform = 'scaleY(' + p.toFixed(4) + ')';
    if (hudState) {
      var currentLabel = hudStates[0].label;
      for (var i = 0; i < hudStates.length; i++) {
        if (p >= hudStates[i].at) currentLabel = hudStates[i].label;
      }
      hudState.textContent = currentLabel;
    }
    if (hudDots.length) {
      var activeDot = hudDots[0];
      var midY = window.innerHeight * 0.45;
      hudDots.forEach(function (dot, i) {
        var sec = hudSecEls[i];
        if (sec && sec.getBoundingClientRect().top <= midY) activeDot = dot;
      });
      hudDots.forEach(function (dot) {
        dot.classList.toggle('is-active', dot === activeDot);
      });
    }
  }

  function run() {
    if (sp && ht && hb && ms && !reducedMotion) {
      var scrolled = Math.max(0, -sp.getBoundingClientRect().top);
      var imageTravel = Math.min(imagePanDistance, scrolled);
      var panRatio = imageTravel / Math.max(1, imagePanDistance);
      var reveal = Math.min(1, Math.max(0, (scrolled - imagePanDistance) / splitDistance));
      var q = easeInOutQuad(reveal);

      [ht, hb].forEach(function (half) {
        var photo = half.querySelector('.hero-photo');
        var wm = half.querySelector('.wm');
        if (photo) photo.style.transform = 'scale(' + (1 + panRatio * 0.08).toFixed(3) + ') translateY(' + (-panRatio * 24).toFixed(1) + 'px)';
        if (wm) wm.style.transform = 'translateY(' + (-panRatio * 34).toFixed(1) + 'px)';
      });

      ht.style.transform = 'translateY(' + (-q * 58).toFixed(2) + '%) rotateX(' + (q * 42).toFixed(2) + 'deg) scale(' + (1 - q * 0.08).toFixed(3) + ')';
      hb.style.transform = 'translateY(' + (q * 58).toFixed(2) + '%) rotateX(' + (-q * 42).toFixed(2) + 'deg) scale(' + (1 - q * 0.08).toFixed(3) + ')';
      ht.style.opacity = (1 - Math.max(0, (q - 0.6) / 0.4)).toFixed(3);
      hb.style.opacity = ht.style.opacity;
      ht.style.pointerEvents = q > 0.7 ? 'none' : 'auto';
      hb.style.pointerEvents = q > 0.7 ? 'none' : 'auto';

      ms.style.transform = 'perspective(1400px) translateZ(' + (-240 * (1 - q)).toFixed(1) + 'px) rotateX(' + (14 * (1 - q)).toFixed(2) + 'deg) scale(' + (0.76 + 0.24 * q).toFixed(3) + ')';
      ms.style.opacity = (0.12 + 0.88 * q).toFixed(3);
      ms.style.setProperty('--m-open', q.toFixed(4));
      ms.classList.toggle('is-settled', q >= 0.96);

      if (reveal > 0.14 && !counted) {
        counted = true;
        count();
      } else if (reveal <= 0.02 && counted) {
        counted = false;
        var orbReset = document.getElementById('missionOrbFill');
        if (orbReset) orbReset.style.strokeDashoffset = '477.52';
      }
    } else if (reducedMotion && !counted) {
      counted = true;
      ms && ms.style.setProperty('--m-open', '1');
      count();
    }

    if (nav) nav.classList.toggle('sc', window.scrollY > 40);

    if (marqueeBand && !reducedMotion) {
      var mr = marqueeBand.getBoundingClientRect();
      if (mr.bottom > 0 && mr.top < window.innerHeight) {
        var mp = (mr.top / window.innerHeight - 0.5);
        marqueeBand.style.transform = 'perspective(900px) rotate(-1deg) rotateX(' + (mp * 14).toFixed(2) + 'deg) scale(1.02)';
      }
    }

    updateScrollSections();
    updateStoryScroll();
    updateMapScroll();
    updateAncestorTimeline();
    updateTrailScroll();
    updateHud();

    wmBands.forEach(function (w) {
      var r = w.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) {
        var p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
        w.style.transform = 'translateX(' + (p * -70).toFixed(1) + 'px)';
      }
    });
  }

  var wmBands = [].slice.call(document.querySelectorAll('.wm-band'));

  function count() {
    var orbFill = document.getElementById('missionOrbFill');
    if (orbFill) {
      var circumference = 477.52;
      orbFill.style.strokeDashoffset = (circumference * (1 - 847 / 1440)).toFixed(2);
    }
    document.querySelectorAll('[data-n]').forEach(function (el) {
      var n = +el.dataset.n;
      var u = el.dataset.u || '';
      var dec = +(el.dataset.dec || 0);
      if (reducedMotion) {
        var staticVal = dec ? n.toFixed(dec) : (el.dataset.c ? n.toLocaleString('en-US') : n);
        el.textContent = staticVal + u;
        return;
      }
      var t0 = performance.now();
      (function f(t) {
        var k = Math.min(1, (t - t0) / 1900);
        var eased = 1 - Math.pow(1 - k, 3);
        var raw = n * eased;
        var formatted = dec ? raw.toFixed(dec) : (el.dataset.c ? Math.round(raw).toLocaleString('en-US') : Math.round(raw));
        el.textContent = formatted + u;
        if (k < 1) requestAnimationFrame(f);
      })(t0);
    });
  }

  /* ---------- Live Expedition Countdown Clock ---------- */
  (function initMissionClock() {
    var dEl = document.getElementById('cdDays');
    var hEl = document.getElementById('cdHours');
    var mEl = document.getElementById('cdMins');
    var sEl = document.getElementById('cdSecs');
    if (!dEl || !hEl || !mEl || !sEl) return;

    var targetTime = new Date('2027-07-24T12:00:00Z').getTime();
    var secTile = sEl.closest('.clock-unit');
    var lastSec = -1;

    function pad(v, len) {
      return String(v).padStart(len || 2, '0');
    }

    function tickClock() {
      var diff = Math.max(0, targetTime - Date.now());
      var totalSecs = Math.floor(diff / 1000);
      var days = Math.floor(totalSecs / 86400);
      var hours = Math.floor((totalSecs % 86400) / 3600);
      var mins = Math.floor((totalSecs % 3600) / 60);
      var secs = totalSecs % 60;

      dEl.textContent = pad(days, 3);
      hEl.textContent = pad(hours, 2);
      mEl.textContent = pad(mins, 2);
      sEl.textContent = pad(secs, 2);

      if (!reducedMotion && secTile && secs !== lastSec) {
        lastSec = secs;
        secTile.classList.remove('pulse-flip');
        void secTile.offsetWidth;
        secTile.classList.add('pulse-flip');
      }
    }
    tickClock();
    setInterval(tickClock, 1000);
  })();

  function resize() {
    updateScrollRange();
    run();
    sizeDust();
  }

  var scrollTicking = false;
  function scheduleRun() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () {
      scrollTicking = false;
      run();
    });
  }
  window.addEventListener('scroll', scheduleRun, { passive: true });
  document.addEventListener('visibilitychange', function () {
    document.body.classList.toggle('is-hidden', document.hidden);
  });
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  });
  window.addEventListener('load', function () {
    document.body.classList.add('ld');
    resize();
  });
  document.body.classList.add('ld');
  resize();

  /* ---------- Ancestors 3D Timeline Flip ---------- */
  if (ancestorSection && ancestorTimeline) {
    var ancestorFlips = [].slice.call(ancestorTimeline.querySelectorAll('.ancestor-flip'));
    ancestorSection.classList.add('ancestor-js');
    ancestorFlips.forEach(function (card) {
      card.addEventListener('click', function () {
        var openCard = !card.classList.contains('is-flipped');
        ancestorFlips.forEach(function (other) {
          var isOpen = other === card && openCard;
          other.classList.toggle('is-flipped', isOpen);
          other.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          other.querySelector('.ancestor-front').setAttribute('aria-hidden', isOpen ? 'true' : 'false');
          other.querySelector('.ancestor-back').setAttribute('aria-hidden', isOpen ? 'false' : 'true');
          other.closest('.ancestor-stop').classList.toggle('is-selected', isOpen);
        });
      });
    });
  }

  /* ---------- 3D Journey Post Carousel ---------- */
  var journeySection = document.querySelector('[data-journey-section]');
  if (journeySection) {
    var journeyCards = [].slice.call(journeySection.querySelectorAll('.journey-card'));
    var journeyStatus = journeySection.querySelector('.journey-status');
    var journeyIndex = 0;

    function showJourneyPost(index) {
      journeyIndex = (index + journeyCards.length) % journeyCards.length;
      journeyCards.forEach(function (card, i) {
        var position = (i - journeyIndex + journeyCards.length) % journeyCards.length;
        card.dataset.position = position === 0 ? 'active' : (position === 1 ? 'next' : 'previous');
        card.setAttribute('aria-current', position === 0 ? 'true' : 'false');
      });
      if (journeyStatus) {
        journeyStatus.textContent = 'Post ' + (journeyIndex + 1) + ' of ' + journeyCards.length;
      }
    }
    showJourneyPost(0);

    var prevBtn = journeySection.querySelector('.journey-prev');
    var nextBtn = journeySection.querySelector('.journey-next');
    if (prevBtn) prevBtn.addEventListener('click', function () { showJourneyPost(journeyIndex - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { showJourneyPost(journeyIndex + 1); });
    journeyCards.forEach(function (card, idx) {
      card.addEventListener('click', function () {
        if (card.dataset.position !== 'active') showJourneyPost(idx);
      });
    });
  }

  /* ---------- Mouse 3D Tilt ---------- */
  if (!reducedMotion) {
    var mouseX = 0, mouseY = 0, mouseTick = false;
    var tiltEls = [].slice.call(document.querySelectorAll('.hero .tilt > *'));
    function applyMouse() {
      mouseTick = false;
      if (window.scrollY > window.innerHeight * 1.6) return;
      tiltEls.forEach(function (el, i) {
        el.style.transform = 'rotateY(' + (mouseX * 10).toFixed(2) + 'deg) rotateX(' + (-mouseY * 7).toFixed(2) + 'deg) translateZ(' + (i ? 0 : 22) + 'px)';
      });
      var mShell = document.querySelector('#mission.is-settled .mission-shell');
      if (mShell) {
        mShell.style.transform = 'perspective(1400px) rotateY(' + (mouseX * 5).toFixed(2) + 'deg) rotateX(' + (-mouseY * 4).toFixed(2) + 'deg)';
      }
    }
    window.addEventListener('mousemove', function (e) {
      mouseX = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      mouseY = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      if (!mouseTick) { mouseTick = true; requestAnimationFrame(applyMouse); }
    }, { passive: true });

    document.querySelectorAll('[data-tilt]').forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * -9;
        var ry = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 11;
        card.style.transform = 'perspective(1000px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateZ(14px)';
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  }

  /* ---------- Trail Diary Tabs and 3D Card Flips ---------- */
  if (trailSection) {
    var trailTabs = [].slice.call(trailSection.querySelectorAll('[data-trail-tab]'));
    var trailCardButtons = [].slice.call(trailSection.querySelectorAll('.trail-card-toggle'));

    function setTrailCardState(button, isOpen) {
      button.classList.toggle('is-open', isOpen);
      button.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      button.setAttribute(
        'aria-label',
        (isOpen ? 'Close story: ' : 'Open story: ') + button.dataset.storyTitle
      );
      button.querySelector('.trail-card-front').setAttribute('aria-hidden', isOpen ? 'true' : 'false');
      button.querySelector('.trail-card-back').setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    }

    function activateTrailTab(tab, moveFocus) {
      var activePanel = document.getElementById(tab.getAttribute('aria-controls'));
      trailTabs.forEach(function (item) {
        var isActive = item === tab;
        item.classList.toggle('is-active', isActive);
        item.setAttribute('aria-selected', isActive ? 'true' : 'false');
        item.setAttribute('tabindex', isActive ? '0' : '-1');
      });
      trailSection.querySelectorAll('[role="tabpanel"]').forEach(function (panel) {
        panel.hidden = panel !== activePanel;
      });
      trailCardButtons.forEach(function (button) { setTrailCardState(button, false); });
      if (moveFocus) tab.focus();
    }

    trailTabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { activateTrailTab(tab, false); });
      tab.addEventListener('keydown', function (event) {
        var nextIndex = index;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % trailTabs.length;
        else if (event.key === 'ArrowLeft') nextIndex = (index + trailTabs.length - 1) % trailTabs.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = trailTabs.length - 1;
        else return;
        event.preventDefault();
        activateTrailTab(trailTabs[nextIndex], true);
      });
    });

    trailCardButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var shouldOpen = button.getAttribute('aria-expanded') !== 'true';
        trailCardButtons.forEach(function (other) {
          setTrailCardState(other, other === button && shouldOpen);
        });
      });
      button.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
          setTrailCardState(button, false);
        }
      });
    });
  }

  /* ---------- Atmospheric Dust Overlay ---------- */
  var c = document.getElementById('dust');
  var ctx = c && c.getContext('2d');
  var ps = [];
  function sizeDust() {
    if (!c) return;
    var scale = 1;
    c.width = c.offsetWidth * scale;
    c.height = c.offsetHeight * scale;
    var n = Math.min(24, Math.floor(window.innerWidth / 50));
    ps = [];
    for (var i = 0; i < n; i++) {
      ps.push({
        x: Math.random() * c.width,
        y: Math.random() * c.height,
        r: (Math.random() * 1.8 + 0.6) * scale,
        vx: (Math.random() - 0.5) * 0.24,
        vy: -(Math.random() * 0.32 + 0.1),
        a: Math.random() * 0.35 + 0.08
      });
    }
  }
  var dustLast = 0;
  function dustLoop(now) {
    if (!ctx || !c) return;
    if (document.hidden || now - dustLast < 33) { requestAnimationFrame(dustLoop); return; }
    dustLast = now;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#ffb563';
    ps.forEach(function (p) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -10) { p.y = c.height + 10; p.x = Math.random() * c.width; }
      if (p.x < -10) p.x = c.width + 10;
      if (p.x > c.width + 10) p.x = -10;
      ctx.globalAlpha = p.a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(dustLoop);
  }
  if (c && ctx && !reducedMotion) {
    sizeDust();
    requestAnimationFrame(dustLoop);
  }
})();
