(function () {
  'use strict';

  const baseUrl = (typeof BASE_URL !== 'undefined' ? BASE_URL : (window.BASE_URL || '')) || '';

  function getInitialCharacterName() {
    return new URLSearchParams(window.location.search).get('name') || window.__CHARACTER_DEFAULT;
  }

  // 1. Preload initial character data scripts (setting, base_stats, review)
  (function preloadInitialCharacterData() {
    const name = getInitialCharacterName();
    const hashes = window.__CHARACTER_INITIAL_RESOURCE_HASHES?.[name];
    if (!hashes) return;
    for (const file of ['setting', 'base_stats', 'review']) {
      const hash = hashes[file];
      if (!hash) continue;
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'script';
      link.fetchPriority = file === 'setting' ? 'auto' : 'low';
      link.href = `${baseUrl}/data/characters/${encodeURIComponent(name)}/${file}.js?h=${hash}`;
      document.head.appendChild(link);
    }
  })();

  // 2. Character-specific theme CSS injection (J&C, Kotone, Persona 3 Reload, Elizabeth)
  (function injectCharacterThemeStyles() {
    const characterName = getInitialCharacterName();
    if (characterName === 'J&C' || characterName === '쥐스틴 & 카롤린' || characterName === '쥐스틴&카롤린') {
      document.documentElement.classList.add('character-jc');
    }
    const anchor = document.currentScript;
    const insertBeforeAnchor = (...nodes) => {
      if (anchor && anchor.parentNode) {
        anchor.before(...nodes);
      } else {
        document.head.append(...nodes);
      }
    };

    if (characterName === '코토네') {
      const transition = document.createElement('style');
      transition.id = 'kotone-theme-transition';
      transition.textContent = `
      body::before { content: ""; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
        background: #000; opacity: 1; transition: opacity 520ms cubic-bezier(.22,1,.36,1); }
      body.kotone-theme-ready::before { opacity: 0; }
      @media (prefers-reduced-motion: reduce) { body::before { transition: none; } }
    `;

      const theme = document.createElement('link');
      theme.id = 'kotone-character-css';
      theme.rel = 'stylesheet';
      const hash = window.__CHARACTER_STYLE_HASHES?.kotone;
      theme.href = `${baseUrl}/data/characters/${encodeURIComponent(characterName)}/kotone.css?h=${encodeURIComponent(hash || '')}`;
      const reveal = () => document.body.classList.add('kotone-theme-ready');
      theme.addEventListener('load', reveal, { once: true });
      theme.addEventListener('error', reveal, { once: true });
      insertBeforeAnchor(transition, theme);
    }

    const p3Characters = new Set([
      '엘리자베스', '아라가키', '아마다', '아이기스', '코로마루',
      '준페이', '후카', '미츠루', '사나다', '유카리', '유키 마코토'
    ]);
    if (p3Characters.has(characterName)) {
      const link = document.createElement('link');
      link.id = 'persona3r-css';
      link.rel = 'stylesheet';
      const hash = window.__CHARACTER_STYLE_HASHES?.persona3r;
      link.href = `${baseUrl}/assets/css/persona3r.css${hash ? `?h=${encodeURIComponent(hash)}` : ''}`;
      insertBeforeAnchor(link);
    }

    if (characterName === '엘리자베스') {
      const link = document.createElement('link');
      link.id = 'elizabeth-character-css';
      link.rel = 'stylesheet';
      const hash = window.__CHARACTER_STYLE_HASHES?.elizabeth;
      link.href = `${baseUrl}/data/characters/${encodeURIComponent(characterName)}/elizabeth.css${hash ? `?h=${encodeURIComponent(hash)}` : ''}`;
      insertBeforeAnchor(link);
    }
  })();

  // 3. URL rewrite: /character.html?name=X&lang=Y -> /{lang}/character/{slug}/
  (function rewriteCharacterUrl() {
    const map = window.__CHARACTER_SLUG_MAP;
    if (!map || typeof map !== 'object') return;
    const params = new URLSearchParams(window.location.search);
    const name = params.get('name');
    if (!name) return;

    let canonicalName = name;
    let entry = map[name];
    if (!entry || !entry.slug) {
      const keys = Object.keys(map);
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        const candidate = map[key];
        if (!candidate || !Array.isArray(candidate.aliases)) continue;
        if (candidate.aliases.indexOf(name) !== -1) {
          canonicalName = key;
          entry = candidate;
          break;
        }
      }
    }
    if (!entry || !entry.slug) return;

    let lang = params.get('lang') || (window.location.pathname.split('/')[1] || 'kr');
    if (lang === 'es' && window.__CHARACTER_ES_SLUGS && !window.__CHARACTER_ES_SLUGS.has(entry.slug)) lang = 'en';
    if (['kr', 'en', 'jp', 'cn', 'es'].indexOf(lang) === -1) lang = 'kr';

    // Set __CHARACTER_DEFAULT so get('name') fallbacks work after replaceState
    window.__CHARACTER_DEFAULT = canonicalName;
    // Set SEO flag so LanguageRouter skips redirect logic after replaceState
    window.__SEO_PATH_LANG__ = lang;

    const newPath = '/' + lang + '/character/' + entry.slug + '/';
    params.delete('name');
    params.delete('lang');
    params.delete('v');
    const remaining = params.toString();
    const target = newPath + (remaining ? '?' + remaining : '') + location.hash;
    if (newPath !== location.pathname && (lang === 'es' || window.__CHARACTER_ES_TEXT)) {
      location.replace(target);
    } else {
      history.replaceState(null, '', target);
    }
  })();

  // 4. lang query cleanup for path-based SEO pages
  (function cleanupLangQuery() {
    const path = window.location.pathname;
    if (!/^\/(kr|en|jp|cn|es)\//.test(path)) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('lang')) return;
    params.delete('lang');
    const remaining = params.toString();
    history.replaceState(null, '', path + (remaining ? '?' + remaining : '') + location.hash);
  })();

  // 5. Skeleton & header name entrance (runs before first paint)
  (function initCharacterHeaderSkeleton() {
    const root = document.documentElement;
    const headerParts = { detail: false, settings: false };
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const nameSelector = '.character-header .character-name-text';
    let nameEntrance;

    window.setCharacterHeaderName = function (value) {
      const name = document.querySelector(nameSelector);
      const identity = window.LufelSpanishNames?.identity(window.__CHARACTER_DEFAULT);
      const text = String(identity?.name ?? value ?? '');
      if (!name || name.textContent === text) return;
      nameEntrance?.progress(1);
      name.textContent = text;
    };

    document.addEventListener('DOMContentLoaded', () => {
      if (!motionPreference.matches) window.loadLufelGSAP?.();
    }, { once: true });

    function animateCharacterName(header) {
      const name = header.querySelector('.name-row > h1.character-name:not(.skeleton) > .character-name-text');
      const original = name?.firstChild;
      const { gsap, SplitText } = window;
      if (original?.nodeType !== Node.TEXT_NODE || !original.data.trim() || motionPreference.matches || !gsap || !SplitText) return;

      gsap.registerPlugin(SplitText);
      const heading = name.parentElement;
      const layer = document.createElement('span');
      layer.className = 'character-name-animation';
      layer.setAttribute('aria-hidden', 'true');
      layer.textContent = original.data;
      heading.appendChild(layer);

      const usesCjk = /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(original.data);
      const split = SplitText.create(layer, {
        type: usesCjk ? 'chars' : 'words,chars',
        mask: 'chars',
        tag: 'span',
        aria: 'none',
        charsClass: 'character-name-letter',
        wordsClass: 'character-name-word'
      });
      if (!split.chars.length) {
        layer.remove();
        return;
      }

      header.classList.add('has-name-entrance');
      // Splitting breaks font kerning. Match each mask to the original text run before moving its letter vertically.
      const range = document.createRange();
      const offsets = [];
      let from = 0;
      for (const letter of split.chars) {
        const index = original.data.indexOf(letter.textContent, from);
        if (index < 0) {
          layer.remove();
          header.classList.remove('has-name-entrance');
          return;
        }
        from = index + letter.textContent.length;
        range.setStart(original, index);
        range.setEnd(original, from);
        const target = range.getBoundingClientRect();
        range.selectNodeContents(letter);
        const initial = range.getBoundingClientRect();
        offsets.push({ x: target.left - initial.left, y: target.top - initial.top });
      }
      split.masks.forEach((mask, index) => gsap.set(mask, offsets[index]));
      gsap.set(split.chars, { yPercent: 110, opacity: 0 });

      const finish = () => nameEntrance?.progress(1);
      const finishOnReducedMotion = (event) => {
        if (event.matches) finish();
      };
      nameEntrance = gsap.to(split.chars, {
        yPercent: 0,
        opacity: 1,
        duration: 0.31,
        ease: 'power2.out',
        stagger: { amount: 0.21 },
        onComplete() {
          layer.remove();
          nameEntrance = null;
          window.removeEventListener('resize', finish);
          motionPreference.removeEventListener('change', finishOnReducedMotion);
        }
      });
      window.addEventListener('resize', finish);
      motionPreference.addEventListener('change', finishOnReducedMotion);
    }

    root.classList.add('character-header-loading');
    window.markCharacterHeaderReady = function (part) {
      headerParts[part] = true;
      if (!headerParts.detail || !headerParts.settings) return;
      const header = document.querySelector('.character-header');
      const firstReveal = header && !header.classList.contains('is-ready') && root.classList.contains('character-header-loading');
      root.classList.remove('character-header-loading');
      header?.classList.add('is-ready');
      if (firstReveal) animateCharacterName(header);
    };
    setTimeout(() => { root.classList.remove('character-header-loading'); }, 3500);

    const p = new URLSearchParams(window.location.search).get('lang');
    const path = window.location.pathname || '';
    const pathLang = (/^\/(kr|en|jp|cn|es)\//.exec(path) || [])[1];
    const lang = p || pathLang || 'kr';
    if (lang !== 'kr') {
      document.documentElement.classList.add('skel');
      setTimeout(() => { document.documentElement.classList.remove('skel'); }, 3000);
    }
  })();

  // 6. Language & i18n helpers used by character detail modules
  window.getCharacterDataLanguage = function getCharacterDataLanguage() {
    if (location.pathname.startsWith('/es/')) return 'en';
    const urlParams = new URLSearchParams(window.location.search);
    const langParam = urlParams.get('lang');
    if (langParam) return langParam;

    const path = window.location.pathname;
    if (path.includes('/kr/')) return 'kr';
    if (path.includes('/en/')) return 'en';
    if (path.includes('/jp/')) return 'jp';
    if (path.includes('/cn/')) return 'cn';
    return 'kr';
  };

  window.getCharacterI18nText = function getCharacterI18nText(key, fallback) {
    if (typeof window.t === 'function') {
      try {
        return window.t(key, fallback);
      } catch (_) { }
    }
    if (window.I18nService && typeof window.I18nService.t === 'function') {
      const result = window.I18nService.t(key, fallback);
      if (result && result !== key) return result;
    }
    return fallback;
  };

  // 7. Portrait & 2.5D loader (invoked right after header image DOM is parsed, or after deferred data loads)
  let portraitsStarted = false;
  let portraitsDeferred = false;
  window.loadCharacterPortraits = async function loadCharacterPortraits() {
    if (portraitsStarted) return;
    const characterName = getInitialCharacterName();
    const character = window.characterData?.[characterName];
    if (!character) {
      if (!portraitsDeferred && document.readyState === 'loading') {
        portraitsDeferred = true;
        document.addEventListener('DOMContentLoaded', () => {
          window.loadCharacterPortraits?.();
        }, { once: true });
      }
      return;
    }
    portraitsStarted = true;

    const imagePath = `${baseUrl}/assets/img/character-detail/`;
    const fallbackSrc = `${imagePath}character_bg.png`;
    const thiefWrapper = document.querySelector('.thief-anim-wrapper');
    const thiefImage = document.querySelector('.thief-image');
    const personaImage = document.querySelector('.persona-image');

    function loadPortrait(image, file, wrapper) {
      image.dataset.character = characterName;
      if (file) image.dataset.imageFile = file;

      return new Promise((resolve) => {
        image.addEventListener('load', () => {
          image.dataset.loaded = 'true';
          if (wrapper) wrapper.dataset.loaded = 'true';
          resolve();
        }, { once: true });
        image.addEventListener('error', () => {
          if (!file) {
            resolve();
            return;
          }
          image.addEventListener('error', resolve, { once: true });
          image.src = fallbackSrc;
        }, { once: true });
        image.src = file ? `${imagePath}${encodeURIComponent(file)}` : fallbackSrc;
      });
    }

    const personaName = character.persona;
    if (personaName && personaImage) personaImage.dataset.persona = personaName;

    if (window.Lufel25DController?.has(characterName) && thiefWrapper) {
      if (personaImage) loadPortrait(personaImage, personaName ? `${characterName} - ${personaName}.webp` : '');
      await window.Lufel25DController.mount(characterName, thiefWrapper);
    } else if (thiefImage) {
      await loadPortrait(thiefImage, character.detailImage || `${characterName}.webp`, thiefImage.parentElement);
      if (personaImage) loadPortrait(personaImage, personaName ? `${characterName} - ${personaName}.webp` : '');
    }
  };

  // 8. Persona preload hook
  document.addEventListener('DOMContentLoaded', () => window.ensurePersonaFilesLoaded?.(), { once: true });
})();
