(function (global) {
  'use strict';

  var THREE_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var scriptPromises = new Map();
  var activeInstance = null;
  var activeCleanup = null;

  function loadScriptOnce(src) {
    if (scriptPromises.has(src)) return scriptPromises.get(src);
    var existing = document.querySelector('script[src="' + src + '"]');
    var promise = new Promise(function (resolve, reject) {
      if (existing && existing.dataset.lufelLoaded === 'true') {
        resolve();
        return;
      }
      var script = existing || document.createElement('script');
      var onLoad = function () {
        script.dataset.lufelLoaded = 'true';
        resolve();
      };
      var onError = function (err) {
        scriptPromises.delete(src);
        reject(err);
      };
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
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

  function destroyActive() {
    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }
    if (activeInstance && typeof activeInstance.destroy === 'function') {
      activeInstance.destroy();
    }
    activeInstance = null;
  }

  async function mount(characterName, wrapper) {
    var registry = global.__CHARACTER_25D_REGISTRY__ || {};
    var config = registry[characterName];
    if (!config || !wrapper) return false;

    var baseUrl = String(global.BASE_URL || global.SITE_BASEURL || '').replace(/\/+$/, '');
    wrapper.classList.add(config.wrapperClass);
    if (config.waitForReady) {
      delete wrapper.dataset.loaded;
    } else {
      wrapper.dataset.loaded = 'true';
    }
    wrapper.innerHTML = '';

    if (document.readyState === 'loading') {
      await new Promise(function (resolve) {
        document.addEventListener('DOMContentLoaded', resolve, { once: true });
      });
    }

    if (!global.Lufel25D || typeof global.Lufel25D[config.mountFn] !== 'function') {
      var cssHref = baseUrl + config.cssPath + (config.cssHash ? '?h=' + encodeURIComponent(config.cssHash) : '');
      var jsHref = baseUrl + config.jsPath + (config.jsHash ? '?h=' + encodeURIComponent(config.jsHash) : '');
      ensureStylesheet(cssHref);

      if (!global.THREE) {
        await loadScriptOnce(THREE_CDN_URL);
      }
      if (!global.Lufel25D || typeof global.Lufel25D[config.mountFn] !== 'function') {
        await loadScriptOnce(jsHref);
      }
    }

    var mountFn = global.Lufel25D && global.Lufel25D[config.mountFn];
    if (typeof mountFn !== 'function') return false;

    destroyActive();

    var mountOpts = Object.assign({}, config.mountOpts || {}, {
      assetBase: baseUrl + config.assetBase
    });
    if (config.waitForReady) {
      mountOpts.onReady = function () {
        wrapper.dataset.loaded = 'true';
      };
    }

    activeInstance = mountFn(wrapper, mountOpts);
    global.__activeCharacter25D = activeInstance;

    var onSlideChange = function (e) {
      if (!activeInstance) return;
      var idx = e && e.detail ? e.detail.index : 0;
      if (idx === 0) {
        if (typeof activeInstance.resume === 'function') activeInstance.resume();
      } else {
        if (typeof activeInstance.pause === 'function') activeInstance.pause();
      }
    };
    var onPageHide = function () {
      destroyActive();
      global.__activeCharacter25D = null;
    };

    global.addEventListener('lufel:carousel-slide', onSlideChange);
    global.addEventListener('pagehide', onPageHide, { once: true });
    activeCleanup = function () {
      global.removeEventListener('lufel:carousel-slide', onSlideChange);
      global.removeEventListener('pagehide', onPageHide);
    };

    return true;
  }

  global.Lufel25DController = {
    has: function (characterName) {
      return !!(global.__CHARACTER_25D_REGISTRY__ && global.__CHARACTER_25D_REGISTRY__[characterName]);
    },
    mount: mount,
    destroy: destroyActive
  };
})(typeof window !== 'undefined' ? window : this);
