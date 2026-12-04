(function () {
  'use strict';

  // The carousel may replace the global roster when a different region is selected.
  const rosters = new Map();
  if (window.characterData && window.characterList) {
    rosters.set(window.getHomeStaticAssetUrl('/data/character_info.js'), Promise.resolve({
      characterData: window.characterData,
      characterList: window.characterList
    }));
  }

  window.getHomeCharacterRoster = function (url) {
    if (!rosters.has(url)) {
      const request = fetch(url).then(async response => {
        if (!response.ok) throw new Error('Character roster HTTP ' + response.status);
        const source = await response.text();
        const roster = {};
        new Function('window', source)(roster);
        if (!roster.characterData || !roster.characterList) throw new Error('Invalid character roster');
        return roster;
      }).catch(() => {
        rosters.delete(url);
        return null;
      });
      rosters.set(url, request);
    }
    return rosters.get(url);
  };

  const RETRY_DELAY_MS = 2000;
  const RETRY_LIMIT = 1;
  const staggerSelectors = {
    'quick-grid': '.quick-item'
  };
  const staggeredSections = new WeakSet();

  function getLang() {
    try {
      if (window.HomeI18n && typeof window.HomeI18n.detectRawLang === 'function') return window.HomeI18n.detectRawLang();
    } catch (_) { }
    return 'kr';
  }

  function text(key, fallback) {
    try {
      if (window.HomeI18n && typeof window.HomeI18n.t === 'function') return window.HomeI18n.t(key, fallback, getLang());
    } catch (_) { }
    return fallback;
  }

  function rootFor(id) {
    return document.querySelector(`[data-home-section="${id}"]`);
  }

  const earlySections = {
    bosses: { rootMargin: '800px', idleTimeout: 400 },
    tactics: { rootMargin: '1000px', idleTimeout: 900 }
  };

  function prepareSection(id, task) {
    const early = earlySections[id];
    const root = rootFor(id);
    const lifecycle = window.LufelPageLifecycle;
    if (!root || !lifecycle?.afterFirstRender || !window.IntersectionObserver) {
      task();
      return;
    }
    // Scrolling to a section can start it before the background pass.
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      observer.disconnect();
      task();
    };
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) start();
    }, { rootMargin: early?.rootMargin ?? '120px' });
    observer.observe(root);
    if (early) {
      window.requestAnimationFrame(() => {
        if (started) return;
        if (window.requestIdleCallback) window.requestIdleCallback(start, { timeout: early.idleTimeout });
        else window.setTimeout(start, early.idleTimeout);
      });
    } else lifecycle.afterFirstRender(start);
  }

  function clearStatus(root) {
    root.querySelectorAll('.home-section-status, .home-section-announcement').forEach((node) => node.remove());
  }

  function announce(root, message) {
    const live = document.createElement('p');
    live.className = 'home-section-announcement sr-only';
    live.setAttribute('role', 'status');
    live.textContent = message;
    root.appendChild(live);
  }

  function staggerItems(root, selector) {
    if (staggeredSections.has(root) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    staggeredSections.add(root);

    const reveal = () => {
      root.classList.remove('home-stagger-pending');
      const items = root.querySelectorAll(selector);
      if (!items.length) staggeredSections.delete(root);
      items.forEach((item, index) => {
        item.style.setProperty('--home-item-entrance-delay', `${index * 30}ms`);
        item.classList.add('home-stagger-item');
      });
    };

    if (!('IntersectionObserver' in window)) {
      reveal();
      return;
    }

    root.classList.add('home-stagger-pending');
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      reveal();
    });
    observer.observe(root);
  }

  function setState(id, state, options) {
    const root = rootFor(id);
    if (!root) return;
    const opts = options || {};
    root.dataset.homeState = state;
    root.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    clearStatus(root);

    if (state === 'loading') {
      root.classList.remove('home-section-ready');
      if (!root.children.length) {
        const loading = document.createElement('div');
        loading.className = 'home-section-status home-section-status--loading';
        loading.setAttribute('role', 'status');
        loading.textContent = text('home_section_loading', 'Loading...');
        root.appendChild(loading);
      }
      return;
    }

    if (state === 'ready') {
      root.classList.remove('home-section-ready');
      const selector = staggerSelectors[id];
      if (root.dataset.pageEntranceStagger) window.LufelPageEntrance?.stagger(root);
      else if (selector) staggerItems(root, selector);
      // Boss modes arrive independently and animate as each section is inserted.
      else if (id !== 'bosses') window.requestAnimationFrame(() => root.classList.add('home-section-ready'));
      announce(root, text('home_section_ready', 'Content loaded.'));
      return;
    }

    if (state === 'empty' || state === 'error') {
      const status = document.createElement('div');
      status.className = `home-section-status home-section-status--${state}`;
      status.setAttribute('role', state === 'error' ? 'alert' : 'status');
      const message = state === 'empty'
        ? text('home_section_empty', 'Nothing to show right now.')
        : text('home_section_error', 'Unable to load this section.');
      status.append(document.createTextNode(message));
      if (state === 'error' && typeof opts.retry === 'function') {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'home-section-retry';
        button.textContent = text('home_section_retry', 'Try again');
        button.setAttribute('aria-label', text('home_section_retry_aria', 'Retry loading this section.'));
        button.addEventListener('click', opts.retry, { once: true });
        status.appendChild(button);
      }
      root.replaceChildren(status);
      return;
    }
  }

  async function run(id, task) {
    const execute = async (attempt) => {
      setState(id, 'loading');
      try {
        const result = await task();
        if (result && result.empty) setState(id, 'empty');
        else setState(id, 'ready');
        return result;
      } catch (error) {
        if (attempt < RETRY_LIMIT) {
          await new Promise((resolve) => window.setTimeout(resolve, RETRY_DELAY_MS));
          return execute(attempt + 1);
        }
        setState(id, 'error', { retry: () => run(id, task) });
        try { console.error(`[home-section:${id}]`, error); } catch (_) { }
        return null;
      }
    };
    return execute(0);
  }

  window.HomeSectionState = { run, setState, prepareSection };
})();
