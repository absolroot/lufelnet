(function (global) {
  'use strict';

  var ROOT_ID = 'home-carousel-root';
  var THREE_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var STYLE_ID = 'lufel-home-carousel-25d-style';
  var READY_ATTR = 'data-lufel-25d-ready';
  var CHAR_IMG_RE = /\/assets\/img\/character-detail\/([^/?#]+)\.webp(?:[?#]|$)/i;

  // Exact per-character framing compensation derived from detail.webp vs 2.5D padded
  // texture dimensions + each module's camera projection so the 2.5D artwork matches
  // the original .char-img position and size 1:1 with zero shift on swap.
  //   scaleW / scaleH : host size multipliers relative to rendered .char-img box
  //   shiftX / shiftY : center offset normalized to rendered .char-img width / height
  var FRAMING_BY_SLUG = {
    'makoto': {
      scaleW: 1.068,
      scaleH: 1.0347,
      shiftX: 0.01417,
      shiftY: -0.00347
    },
    'aegis': {
      scaleW: 1.158,
      scaleH: 1.1064,
      shiftX: 0,
      shiftY: 0
    },
    'chord-summer': {
      scaleW: 1.174,
      scaleH: 1.086,
      shiftX: 0,
      shiftY: 0
    },
    'berry-summer': {
      scaleW: 1.138,
      scaleH: 1.1041,
      shiftX: -0.03157,
      shiftY: 0.01374
    },
    'berry': {
      scaleW: 1.037,
      scaleH: 1.035,
      shiftX: 0,
      shiftY: 0
    },
    'puppet-wavecatcher': {
      scaleW: 1.062,
      scaleH: 1.06,
      shiftX: 0,
      shiftY: 0
    },
    'anri-linhua': {
      scaleW: 1.089,
      scaleH: 1.0753,
      shiftX: 0,
      shiftY: 0,
      extraOpts: { ambientAura: false }
    },
    'kotone': {
      scaleW: 1.089,
      scaleH: 1.0753,
      shiftX: 0,
      shiftY: 0
    },
    'closer-radiance': {
      scaleW: 1.095,
      scaleH: 1.0919,
      scaleHSmall: 1.266,
      smallWidthThreshold: 480,
      shiftX: 0,
      shiftY: -0.0087
    },
    'elizabeth': {
      scaleW: 1.12,
      scaleH: 1.12,
      minAspect: 1.08,
      shiftX: 0,
      shiftY: -0.02,
      hideBg: true
    }
  };

  var scriptPromises = new Map();
  var activeEntries = [];
  var retiringEntries = new Set();
  var activeSlideEl = null;
  var mountEpoch = 0;
  var carouselInView = true;
  var rootObserver = null;
  var slideClassObserver = null;
  var intersectionObserver = null;
  var syncScheduled = false;

  function prefersReducedMotion() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isMobileViewport() {
    return !!(global.matchMedia && global.matchMedia('(max-width: 768px)').matches);
  }

  function getBaseUrl() {
    return String(global.BASE_URL || global.SITE_BASEURL || '').replace(/\/+$/, '');
  }

  function getRegistry() {
    return global.__CHARACTER_25D_REGISTRY__ || {};
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '#home-carousel-root .carousel-viewport {',
      '  overflow: hidden;',
      '}',
      '#home-carousel-root .carousel-viewport:hover .carousel-slide:not(.carousel-slide--active) {',
      '  scale: 1 !important;',
      '}',
      '#home-carousel-root .carousel-slide--active {',
      '  z-index: 2;',
      '}',
      '#home-carousel-root .carousel-25d-host {',
      '  position: absolute;',
      '  pointer-events: none;',
      '  overflow: visible;',
      '  opacity: 0;',
      '}',
      '#home-carousel-root .carousel-25d-host[data-ready="true"] {',
      '  opacity: var(--lufel-25d-opacity, 1);',
      '}',
      '#home-carousel-root .carousel-25d-host > * {',
      '  min-height: 0 !important;',
      '  min-width: 0 !important;',
      '  width: 100% !important;',
      '  height: 100% !important;',
      '  background: transparent !important;',
      '  overflow: visible !important;',
      '}',
      '#home-carousel-root .carousel-25d-host .lufel25d-eliz-bg {',
      '  display: none !important;',
      '}',
      '#home-carousel-root .carousel-slide .char-img[' + READY_ATTR + '="true"],',
      '#home-carousel-root .carousel-slide .char-img[data-char-25d-name]:not([data-lufel-25d-fallback="true"]) {',
      '  opacity: 0 !important;',
      '  visibility: hidden !important;',
      '  transition: none !important;',
      '}',
      '#home-carousel-root .carousel-transition-snapshot:not(.carousel-transition-snapshot--live-25d) .carousel-25d-host {',
      '  display: none !important;',
      '}',
      '#home-carousel-root .carousel-transition-snapshot:not(.carousel-transition-snapshot--live-25d) .char-img[' + READY_ATTR + '="true"] {',
      '  opacity: 1 !important;',
      '  visibility: visible !important;',
      '}',
      '#home-carousel-root .carousel-transition-snapshot.carousel-transition-snapshot--live-25d .char-img[' + READY_ATTR + '="true"] {',
      '  opacity: 0 !important;',
      '  visibility: hidden !important;',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function loadScriptOnce(src) {
    if (scriptPromises.has(src)) return scriptPromises.get(src);
    var existing = document.querySelector('script[src="' + src + '"]');
    var promise = new Promise(function (resolve, reject) {
      if (existing && existing.dataset.lufelLoaded === 'true') {
        resolve();
        return;
      }
      var script = existing || document.createElement('script');
      script.addEventListener('load', function () {
        script.dataset.lufelLoaded = 'true';
        resolve();
      }, { once: true });
      script.addEventListener('error', function (err) {
        scriptPromises.delete(src);
        reject(err);
      }, { once: true });
      if (!existing) {
        script.src = src;
        document.head.appendChild(script);
      }
    });
    scriptPromises.set(src, promise);
    return promise;
  }

  function ensureStylesheet(href) {
    if (document.querySelector('link[rel="stylesheet"][href="' + href + '"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }

  function extractCharacterName(img) {
    if (img && img.dataset && img.dataset.char25dName) {
      return img.dataset.char25dName;
    }
    var raw = img.getAttribute('src') || img.dataset.deferredSrc || '';
    if (!raw) return null;
    var match = CHAR_IMG_RE.exec(raw);
    if (!match || !match[1]) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch (_) {
      return match[1];
    }
  }

  function restoreFallback2D(img) {
    if (!img || !img.dataset || !img.dataset.fallbackSrc) return;
    if (img.getAttribute('data-lufel-25d-fallback') === 'true') return;
    img.setAttribute('data-lufel-25d-fallback', 'true');
    img.src = img.dataset.fallbackSrc;
  }

  function waitForImageReady(img) {
    if (img.complete && img.naturalWidth > 0) {
      return Promise.resolve(true);
    }
    return new Promise(function (resolve) {
      var settled = false;
      var finish = function (ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      var timer = setTimeout(function () {
        finish(img.complete && img.naturalWidth > 0);
      }, 4000);
      img.addEventListener('load', function () { finish(img.naturalWidth > 0); }, { once: true });
      img.addEventListener('error', function () { finish(false); }, { once: true });
    });
  }

  function syncHostGeometry(entry) {
    var img = entry.img;
    var right = entry.right;
    var host = entry.host;
    if (!img || !right || !host || !img.isConnected || !right.isConnected) return false;

    var imgRect = img.getBoundingClientRect();
    var rightRect = right.getBoundingClientRect();
    if (imgRect.width < 2 || imgRect.height < 2) return false;

    // Normalize out any ancestor hover scale (e.g. .carousel-viewport:hover .carousel-slide { scale: 1.012 })
    var parentScaleX = right.offsetWidth > 0 ? (rightRect.width / right.offsetWidth) : 1;
    var parentScaleY = right.offsetHeight > 0 ? (rightRect.height / right.offsetHeight) : 1;
    if (!(parentScaleX > 0.2)) parentScaleX = 1;
    if (!(parentScaleY > 0.2)) parentScaleY = 1;

    var localW = imgRect.width / parentScaleX;
    var localH = imgRect.height / parentScaleY;
    var relLeft = (imgRect.left - rightRect.left) / parentScaleX;
    var relTop = (imgRect.top - rightRect.top) / parentScaleY;

    var framing = entry.framing;
    var scaleW = framing.scaleW || framing.scale || 1.06;
    var scaleH = framing.scaleH || framing.scale || 1.06;
    var hostW = localW * scaleW;
    var hostH = localH * scaleH;

    if (framing.smallWidthThreshold && framing.scaleHSmall && hostW < framing.smallWidthThreshold) {
      hostH = localH * framing.scaleHSmall;
      hostW = Math.max(hostW, localW * framing.scaleHSmall);
    }
    if (framing.minAspect && hostW < hostH * framing.minAspect) {
      hostW = hostH * framing.minAspect;
    }

    var cx = relLeft + localW * 0.5;
    var cy = relTop + localH * 0.5;

    var offsetX = (framing.shiftX || 0) * localW;
    var offsetY = (framing.shiftY || 0) * localH;

    host.style.left = (cx - hostW * 0.5 + offsetX).toFixed(2) + 'px';
    host.style.top = (cy - hostH * 0.5 + offsetY).toFixed(2) + 'px';
    host.style.width = hostW.toFixed(2) + 'px';
    host.style.height = hostH.toFixed(2) + 'px';

    var cs = global.getComputedStyle(img);
    if (cs.zIndex && cs.zIndex !== 'auto') {
      host.style.zIndex = cs.zIndex;
    }
    var targetOpacity = img.classList.contains('back') ? '0.85' : '1';
    host.style.setProperty('--lufel-25d-opacity', targetOpacity);
    return true;
  }

  function destroyEntry(entry) {
    if (!entry) return;
    if (entry.readyTimer) {
      clearTimeout(entry.readyTimer);
      entry.readyTimer = null;
    }
    if (entry.resizeObserver) {
      try { entry.resizeObserver.disconnect(); } catch (_) {}
      entry.resizeObserver = null;
    }
    if (entry.instance && typeof entry.instance.destroy === 'function') {
      try { entry.instance.destroy(); } catch (_) {}
      entry.instance = null;
    }
    if (entry.host && entry.host.parentNode) {
      entry.host.parentNode.removeChild(entry.host);
    }
    if (entry.img) {
      entry.img.removeAttribute(READY_ATTR);
    }
  }

  function destroyAllActive() {
    mountEpoch++;
    for (var i = 0; i < activeEntries.length; i++) {
      destroyEntry(activeEntries[i]);
    }
    activeEntries = [];
    activeSlideEl = null;
  }

  function destroyAllRetiring() {
    retiringEntries.forEach(function (entry) {
      destroyEntry(entry);
    });
    retiringEntries.clear();
  }

  function handoffToSnapshot(outgoingSlide, snapshot) {
    if (!outgoingSlide || !snapshot || !activeEntries.length) return null;
    var snapshotRight = snapshot.querySelector('.slide-right');
    if (!snapshotRight) return null;

    var transferred = [];
    var remaining = [];
    for (var i = 0; i < activeEntries.length; i++) {
      var entry = activeEntries[i];
      if (entry.slide === outgoingSlide && entry.host && entry.host.getAttribute('data-ready') === 'true') {
        transferred.push(entry);
      } else {
        remaining.push(entry);
      }
    }
    if (!transferred.length) return null;

    activeEntries = remaining;
    var clonedHosts = snapshotRight.querySelectorAll('.carousel-25d-host');
    for (var c = 0; c < clonedHosts.length; c++) {
      clonedHosts[c].remove();
    }

    for (var j = 0; j < transferred.length; j++) {
      var item = transferred[j];
      if (item.readyTimer) {
        clearTimeout(item.readyTimer);
        item.readyTimer = null;
      }
      if (item.resizeObserver) {
        try { item.resizeObserver.disconnect(); } catch (_) {}
        item.resizeObserver = null;
      }
      if (item.img) {
        item.img.removeAttribute(READY_ATTR);
        item.img = null;
      }
      snapshotRight.appendChild(item.host);
      retiringEntries.add(item);
    }

    snapshot.classList.add('carousel-transition-snapshot--live-25d');
    var cleaned = false;
    return function cleanupSnapshot25D() {
      if (cleaned) return;
      cleaned = true;
      for (var k = 0; k < transferred.length; k++) {
        var retiring = transferred[k];
        retiringEntries.delete(retiring);
        destroyEntry(retiring);
      }
    };
  }

  global.LufelCarousel25D = {
    handoffToSnapshot: handoffToSnapshot
  };

  function setActivePlayback(playing) {
    for (var i = 0; i < activeEntries.length; i++) {
      var inst = activeEntries[i].instance;
      if (!inst) continue;
      try {
        if (playing) {
          if (typeof inst.resume === 'function') inst.resume();
        } else {
          if (typeof inst.pause === 'function') inst.pause();
        }
      } catch (_) {}
    }
  }

  async function ensureCharacterModule(config) {
    if (global.Lufel25D && typeof global.Lufel25D[config.mountFn] === 'function') {
      return global.Lufel25D[config.mountFn];
    }
    var baseUrl = getBaseUrl();
    var cssHref = baseUrl + config.cssPath + (config.cssHash ? '?h=' + encodeURIComponent(config.cssHash) : '');
    var jsHref = baseUrl + config.jsPath + (config.jsHash ? '?h=' + encodeURIComponent(config.jsHash) : '');
    ensureStylesheet(cssHref);

    if (!global.THREE) {
      await loadScriptOnce(THREE_CDN_URL);
    }
    if (!global.Lufel25D || typeof global.Lufel25D[config.mountFn] !== 'function') {
      await loadScriptOnce(jsHref);
    }
    return (global.Lufel25D && typeof global.Lufel25D[config.mountFn] === 'function')
      ? global.Lufel25D[config.mountFn]
      : null;
  }

  async function mountForImage(slide, right, img, charName, config, epoch) {
    var imgOk = await waitForImageReady(img);
    if (!imgOk || epoch !== mountEpoch || !slide.classList.contains('carousel-slide--active')) return;

    var mountFn;
    try {
      mountFn = await ensureCharacterModule(config);
    } catch (_) {
      restoreFallback2D(img);
      return;
    }
    if (!mountFn || epoch !== mountEpoch || !slide.classList.contains('carousel-slide--active')) {
      if (!mountFn) restoreFallback2D(img);
      return;
    }

    var framing = FRAMING_BY_SLUG[config.slug] || { scaleW: 1.06, scaleH: 1.06, shiftX: 0, shiftY: 0 };
    var host = document.createElement('div');
    host.className = 'carousel-25d-host';
    host.setAttribute('aria-hidden', 'true');

    var entry = {
      slide: slide,
      right: right,
      img: img,
      host: host,
      framing: framing,
      instance: null,
      resizeObserver: null,
      readyTimer: null
    };

    right.appendChild(host);
    if (!syncHostGeometry(entry)) {
      host.remove();
      return;
    }

    var markReady = function () {
      if (epoch !== mountEpoch || !host.isConnected) return;
      syncHostGeometry(entry);
      host.setAttribute('data-ready', 'true');
      img.setAttribute(READY_ATTR, 'true');
    };

    var isMobile = isMobileViewport();
    var mountOpts = Object.assign({}, config.mountOpts || {}, framing.extraOpts || {}, {
      assetBase: getBaseUrl() + config.assetBase,
      maxFps: isMobile ? 30 : 60,
      maxDpr: isMobile ? 1.5 : 1.75,
      onReady: markReady
    });
    if (framing.hideBg) {
      mountOpts.bgMode = 'none';
      mountOpts.bgOpacity = 0;
    }

    var instance;
    try {
      instance = mountFn(host, mountOpts);
    } catch (_) {
      host.remove();
      restoreFallback2D(img);
      return;
    }
    if (!instance) {
      host.remove();
      restoreFallback2D(img);
      return;
    }

    entry.instance = instance;
    activeEntries.push(entry);

    if (typeof ResizeObserver === 'function') {
      entry.resizeObserver = new ResizeObserver(function () {
        if (epoch !== mountEpoch) return;
        syncHostGeometry(entry);
      });
      entry.resizeObserver.observe(right);
      entry.resizeObserver.observe(img);
    }

    if (!carouselInView || document.hidden) {
      if (typeof instance.pause === 'function') {
        try { instance.pause(); } catch (_) {}
      }
    }
  }

  function syncActiveSlide() {
    syncScheduled = false;
    if (prefersReducedMotion()) {
      destroyAllActive();
      var reducedRoot = document.getElementById(ROOT_ID);
      if (reducedRoot) {
        var fallbackImgs = reducedRoot.querySelectorAll('img.char-img[data-fallback-src]');
        for (var f = 0; f < fallbackImgs.length; f++) restoreFallback2D(fallbackImgs[f]);
      }
      return;
    }

    var root = document.getElementById(ROOT_ID);
    if (!root) return;

    var activeSlide = root.querySelector('.carousel-track > .carousel-slide.carousel-slide--active')
      || root.querySelector('.carousel-track > .carousel-slide');
    if (!activeSlide) {
      destroyAllActive();
      return;
    }
    if (activeSlide === activeSlideEl) {
      for (var k = 0; k < activeEntries.length; k++) {
        syncHostGeometry(activeEntries[k]);
      }
      return;
    }

    destroyAllActive();
    activeSlideEl = activeSlide;
    var epoch = mountEpoch;

    var right = activeSlide.querySelector('.slide-right');
    if (!right) return;

    var registry = getRegistry();
    var imgs = right.querySelectorAll('img.char-img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var charName = extractCharacterName(img);
      if (!charName || !registry[charName]) continue;
      mountForImage(activeSlide, right, img, charName, registry[charName], epoch);
    }
  }

  function scheduleSync() {
    if (syncScheduled) return;
    syncScheduled = true;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(syncActiveSlide);
    } else {
      setTimeout(syncActiveSlide, 16);
    }
  }

  function observeTrack(root) {
    if (slideClassObserver) {
      slideClassObserver.disconnect();
      slideClassObserver = null;
    }
    var track = root.querySelector('.carousel-track');
    if (!track) return;

    slideClassObserver = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'attributes' && m.attributeName === 'class' && m.target.classList && m.target.classList.contains('carousel-slide')) {
          scheduleSync();
          return;
        }
        if (m.type === 'childList' && m.target === track) {
          activeSlideEl = null;
          scheduleSync();
          return;
        }
      }
    });
    slideClassObserver.observe(track, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
  }

  function init() {
    var root = document.getElementById(ROOT_ID);
    if (!root) return;
    if (!Object.keys(getRegistry()).length) return;

    injectStyles();

    rootObserver = new MutationObserver(function () {
      observeTrack(root);
      scheduleSync();
    });
    rootObserver.observe(root, { childList: true, subtree: false });

    observeTrack(root);

    if (typeof IntersectionObserver === 'function') {
      intersectionObserver = new IntersectionObserver(function (entries) {
        var entry = entries[0];
        carouselInView = !entry || entry.isIntersecting;
        setActivePlayback(carouselInView && !document.hidden);
      }, { threshold: 0.05 });
      intersectionObserver.observe(root);
    }

    document.addEventListener('visibilitychange', function () {
      setActivePlayback(carouselInView && !document.hidden);
    });

    global.addEventListener('resize', function () {
      for (var i = 0; i < activeEntries.length; i++) {
        syncHostGeometry(activeEntries[i]);
      }
    }, { passive: true });

    global.addEventListener('pagehide', function () {
      destroyAllActive();
      destroyAllRetiring();
    }, { once: true });

    // Defer the very first mount slightly so initial LCP paint completes uncontested.
    if (typeof global.requestIdleCallback === 'function') {
      global.requestIdleCallback(scheduleSync, { timeout: 600 });
    } else {
      setTimeout(scheduleSync, 120);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : this);
