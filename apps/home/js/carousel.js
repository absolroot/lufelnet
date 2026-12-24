// Home Carousel - gacha-based dynamic banner
// Responsibilities:
// - Fetch data/external/gacha/{region}.json (auto-updating every 6h externally)
// - Build slides from data.data.thief, merge same-name banners (types multiline)
// - Show big name, fiveStar names, start/end time (formatted by selected UTC), live countdown
// - Up to 3 fiveStar character images layered (2nd front-center, 1st/3rd slightly behind)
// - Region dropdown (cn, en, jp, kr, tw, sea) and UTC dropdown (-12:00 ~ +14:00, 30-min steps)
// - Default region from localStorage or 'kr'; default UTC from browser timezone; region base offset: cn/tw/sea +8, others +9
// - Character image mapping via characterData reverse index; fallback placeholder if not found

(function () {
  const ROOT_ID = 'home-carousel-root';
  const { regions: REGIONS, loadRegion, getGacha } = window.HomeCarouselData;
  const REGION_BASE_UTC = { cn: 8, tw: 8, sea: 8, kr: 9, en: 9, jp: 9 };
  const FIRST_SLIDE_INTERVAL_MS = 5000;
  const SLIDE_INTERVAL_MS = 6000;
  const COUNTDOWN_INTERVAL_MS = 1000;
  const LCP_PRELOAD_LINK_ID = 'home-carousel-lcp-preload';
  const INITIAL_MEDIA_SLIDE_COUNT = 2;
  const DEFERRED_MEDIA_DELAY_MS = 2500;

  const BASE = (typeof window !== 'undefined' && (window.BASE_URL || window.SITE_BASEURL)) || '';
  const GLB_PRIORITY_LANGS = new Set(['en', 'jp', 'sea']);
  const GLB_RELEASE_ORDER_REGIONS = new Set(['en', 'jp', 'sea']);

  // State
  let state = {
    region: loadRegion(),
    utcOffsetMin: loadUtcOffsetMinutes(),
    slides: [],
    currentIndex: 0,
    hover: false,
    countdownTimer: null,
    slideTimeout: null,
    deferredMediaTimer: null,
  };
  let releaseOrderCharacterData = null;

  // Utilities
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function buildUtcOptions() {
    const opts = [];
    for (let half = -24; half <= 28; half++) { // -12.0 to +14.0 by 0.5
      const hours = Math.floor(half / 2);
      const mins = (half % 2 === 0) ? 0 : 30;
      const sign = hours < 0 || (hours === 0 && half < 0) ? '-' : '+';
      const absH = Math.abs(hours);
      const label = `UTC${sign}${absH}${mins ? ':' + pad2(mins) : ''}`;
      const value = hours * 60 + (sign === '+' ? mins : -mins);
      opts.push({ label, value });
    }
    return opts;
  }

  function t(key, fallback, rawLang) {
    if (window.HomeI18n && typeof window.HomeI18n.t === 'function') {
      return window.HomeI18n.t(key, fallback, rawLang);
    }
    return fallback;
  }

  async function waitHomeI18nReady() {
    if (!window.__HOME_I18N_READY__) return;
    try {
      await Promise.race([
        Promise.resolve(window.__HOME_I18N_READY__).catch(() => false),
        new Promise(resolve => setTimeout(resolve, 2000))
      ]);
    } catch (_) { }
  }

  function readRoster(path) {
    const url = window.getHomeStaticAssetUrl ? window.getHomeStaticAssetUrl(path) : BASE + path;
    if (window.getHomeCharacterRoster) return window.getHomeCharacterRoster(url);
    return window.CharacterDataUtils?.fetchCharacterScriptData(url);
  }

  function saveRegion(region) {
    try { localStorage.setItem('carousel_region', region); } catch (_) { }
  }

  function loadUtcOffsetMinutes() {
    try {
      const saved = localStorage.getItem('carousel_utc_offset_min');
      if (saved != null) return parseInt(saved, 10);
    } catch (_) { }
    // Default to browser timezone
    // getTimezoneOffset: minutes from local time to UTC (e.g., KST -> 540, meaning UTC+9 => -540)
    const tz = new Date().getTimezoneOffset();
    const guess = -tz; // minutes east of UTC
    // Snap to nearest 30 minutes
    return Math.round(guess / 30) * 30;
  }

  function saveUtcOffsetMinutes(mins) {
    try { localStorage.setItem('carousel_utc_offset_min', String(mins)); } catch (_) { }
  }

  function normalizeName(s) {
    if (!s) return '';
    return String(s)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s·・\.\-_'`~!@#$%^&*()\[\]{}|:;"\\/<>?]+/g, '')
      .trim();
  }

  function buildCharacterReverseIndex() {
    const index = new Map();
    let data;
    try { data = (typeof characterData !== 'undefined') ? characterData : (window.characterData || {}); } catch (_) { data = window.characterData || {}; }
    const baseCharacterData = window.__HOME_CAROUSEL_BASE_CHARACTER_DATA__ || {};
    Object.keys(data || {}).forEach(topKey => {
      const item = data[topKey] || {};
      const baseItem = baseCharacterData[topKey] || {};
      const aliases = [
        topKey,
        ...window.CharacterDataUtils.getIdentityNames(item),
        ...window.CharacterDataUtils.getIdentityNames(baseItem)
      ];
      aliases.forEach(alias => {
        if (!alias) return;
        index.set(normalizeName(alias), topKey);
      });
    });
    return index;
  }

  let characterIndex = buildCharacterReverseIndex();

  function getCharacterImageUrl(name) {
    let key = characterIndex.get(normalizeName(name));
    const baseCharacterData = window.__HOME_CAROUSEL_BASE_CHARACTER_DATA__ || {};
    let shortenedName = null;
    if (!key && typeof name === 'string' && name.includes(' ')) {
      shortenedName = name.replace(/^[^\s]+\s+/, '');
      key = characterIndex.get(normalizeName(shortenedName));
    }
    // Fallback: search characterData directly if index lookup fails
    if (!key && (window.characterData || baseCharacterData)) {
      const normalized = normalizeName(name);
      const mergedEntries = new Map();
      Object.entries(baseCharacterData).forEach(([k, v]) => {
        mergedEntries.set(k, { ...(v || {}) });
      });
      Object.entries(window.characterData || {}).forEach(([k, v]) => {
        mergedEntries.set(k, { ...(mergedEntries.get(k) || {}), ...(v || {}) });
      });
      for (const [k, v] of mergedEntries.entries()) {
        const keyName = normalizeName(k);
        const candidateNames = [
          keyName,
          normalizeName(v.name),
          normalizeName(v.name_en),
          normalizeName(v.name_jp),
          normalizeName(v.name_cn),
          normalizeName(v.name_tw),
          normalizeName(v.codename),
        ].filter(Boolean);
        if (candidateNames.includes(normalized) ||
          (keyName && normalized.endsWith(keyName))) {
          key = k;
          break;
        }
      }
    }
    if (key) return `${BASE}/assets/img/character-detail/${encodeURIComponent(key)}.webp`;
    if (shortenedName) return `${BASE}/assets/img/character-detail/${encodeURIComponent(shortenedName)}.webp`;
    // No match: hide by returning null
    return null;
  }

  function setImageLoadingPriority(img, prioritize, warm) {
    if (!img) return;
    img.decoding = 'async';
    if (prioritize) {
      img.loading = 'eager';
      try { img.fetchPriority = 'high'; } catch (_) { img.setAttribute('fetchpriority', 'high'); }
      return;
    }
    if (warm) {
      img.loading = 'eager';
      try { img.fetchPriority = 'auto'; } catch (_) { img.setAttribute('fetchpriority', 'auto'); }
      return;
    }
    img.loading = 'lazy';
    try { img.fetchPriority = 'auto'; } catch (_) { img.setAttribute('fetchpriority', 'auto'); }
  }

  function setDeferredImageSource(img, src, defer) {
    if (!defer) {
      img.src = src;
      return;
    }
    img.dataset.deferredSrc = src;
  }

  function activateDeferredMedia(root, slideIndex) {
    if (!root) return;
    const selector = Number.isInteger(slideIndex)
      ? `.carousel-slide[data-slide-index="${slideIndex}"]`
      : '.carousel-slide';
    root.querySelectorAll(selector).forEach(slideEl => {
      slideEl.querySelectorAll('img[data-deferred-src]').forEach(img => {
        img.src = img.dataset.deferredSrc;
        delete img.dataset.deferredSrc;
      });
      slideEl.querySelectorAll('.slide-bg[data-deferred-custom-background]').forEach(bg => {
        const prioritize = slideEl.dataset.slideIndex === String(state.currentIndex);
        applyCustomSlideBackground(bg, bg.__homeSlide, bg.__homeIsMobileBackground, prioritize);
        delete bg.dataset.deferredCustomBackground;
        delete bg.__homeSlide;
        delete bg.__homeIsMobileBackground;
      });
    });
  }

  function scheduleDeferredMedia(root) {
    if (state.deferredMediaTimer) clearTimeout(state.deferredMediaTimer);
    state.deferredMediaTimer = setTimeout(() => activateDeferredMedia(root), DEFERRED_MEDIA_DELAY_MS);
  }

  function isVideoAssetUrl(url) {
    return /\.(mp4|webm|ogg)([?#].*)?$/i.test(String(url || ''));
  }

  function getCoverOffsets(offsetSource) {
    if (!offsetSource) return { offsetX: 0, offsetY: 0 };
    const right = Number.isFinite(offsetSource.right) ? offsetSource.right : 0;
    const left = Number.isFinite(offsetSource.left) ? offsetSource.left : 0;
    const bottom = Number.isFinite(offsetSource.bottom) ? offsetSource.bottom : 0;
    const top = Number.isFinite(offsetSource.top) ? offsetSource.top : 0;
    return {
      offsetX: right - left,
      offsetY: bottom - top,
    };
  }

  function resolve25dEntry(src, rawName) {
    const reg25d = window.__CHARACTER_25D_REGISTRY__ || null;
    if (!reg25d) return null;
    const reducedMotion25d = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reducedMotion25d) return null;
    let key = null;
    if (src) {
      const m = /\/assets\/img\/character-detail\/([^/?#]+)\.webp(?:[?#]|$)/i.exec(src);
      if (m && m[1]) {
        try { key = decodeURIComponent(m[1]); } catch (_) { key = m[1]; }
      }
    }
    if (key && reg25d[key]) return { key, cfg: reg25d[key] };
    if (rawName && reg25d[rawName]) return { key: rawName, cfg: reg25d[rawName] };
    return null;
  }

  function apply25dPlaceholder(img, entry25d, fallbackSrc) {
    const sz = Array.isArray(entry25d.cfg.detailSize) && entry25d.cfg.detailSize.length === 2
      ? entry25d.cfg.detailSize
      : [1000, 1200];
    img.dataset.char25dName = entry25d.key;
    img.dataset.fallbackSrc = fallbackSrc;
    if (!img.getAttribute('data-char-name')) {
      img.setAttribute('data-char-name', entry25d.key);
    }
    // Preserve the canonical encoded character path in the SVG data-URI fragment so
    // existing `[src*="..."]` / `[src$="..."]` positioning rules in carousel.css still match.
    const srcHint = `/assets/img/character-detail/${encodeURIComponent(entry25d.key)}.webp`;
    img.src = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${sz[0]}' height='${sz[1]}' viewBox='0 0 ${sz[0]} ${sz[1]}'/%3E#${srcHint}`;
  }

  function getLcpCandidateImageUrl(slide) {
    if (!slide) return null;
    if (slide.kind === 'custom') {
      const customBgImage = isVideoAssetUrl(slide.customBgImage) ? null : slide.customBgImage;
      if (slide.customImage && resolve25dEntry(slide.customImage, null)) {
        return customBgImage || null;
      }
      return slide.customImage || customBgImage || null;
    }
    const isMobile = window.matchMedia && window.matchMedia('(max-width: 520px)').matches;
    const visualCandidates = (slide.fiveStar || []).slice(0, isMobile ? 2 : 3);
    if (!visualCandidates.length) return null;
    const firstVisual = (visualCandidates.length === 3) ? visualCandidates[1] : visualCandidates[0];
    if (!firstVisual || !firstVisual.name) return null;
    const url = getCharacterImageUrl(firstVisual.name);
    if (url && resolve25dEntry(url, firstVisual.name)) return null;
    return url;
  }

  function applyCustomSlideVideoBackground(bg, slide, isMobileBg) {
    if (!bg || !slide || !isVideoAssetUrl(slide.customBgImage)) return false;
    const offsetSource = (isMobileBg && slide.customBgOffsetMobile) ? slide.customBgOffsetMobile : slide.customBgOffset;
    const { offsetX, offsetY } = getCoverOffsets(offsetSource);
    const video = document.createElement('video');
    video.className = 'slide-bg-video';
    video.src = slide.customBgImage;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.tabIndex = -1;
    video.setAttribute('aria-hidden', 'true');
    video.setAttribute('disablepictureinpicture', '');
    video.style.objectPosition = `calc(50% + ${offsetX}px) calc(50% + ${offsetY}px)`;
    bg.appendChild(video);
    if (isMobileBg) {
      const overlay = document.createElement('div');
      overlay.className = 'slide-bg-overlay';
      bg.appendChild(overlay);
    }
    return true;
  }

  function applyCustomSlideBackground(bg, slide, isMobileBg, prioritize) {
    if (applyCustomSlideVideoBackground(bg, slide, isMobileBg)) return;
    if (Number.isFinite(slide.customBgScale) && slide.customBgScale !== 1) {
      bg.style.transform = `scale(${slide.customBgScale})`;
    }
    const { offsetX, offsetY } = getCoverOffsets(
      (isMobileBg && slide.customBgOffsetMobile) ? slide.customBgOffsetMobile : slide.customBgOffset
    );
    const img = document.createElement('img');
    img.className = 'slide-bg-image';
    img.alt = '';
    img.style.objectPosition = `calc(50% + ${offsetX}px) calc(50% + ${offsetY}px)`;
    setImageLoadingPriority(img, prioritize && !slide.customImage, true);
    img.addEventListener('error', () => { bg.dataset.mediaState = 'failed'; }, { once: true });
    img.addEventListener('load', async () => {
      if (img.decode) await img.decode().catch(() => {});
      bg.dataset.mediaState = 'ready';
    }, { once: true });
    const sources = window.ResponsiveImages?.bannerSources?.(slide.customBgImage, slide.customBgScale);
    if (sources) {
      img.sizes = sources.sizes;
      img.srcset = sources.srcset;
    }
    img.src = slide.customBgImage;
    bg.appendChild(img);
    if (isMobileBg) {
      const overlay = document.createElement('div');
      overlay.className = 'slide-bg-overlay';
      bg.appendChild(overlay);
    }
  }

  function updateLcpPreload(slide) {
    const url = getLcpCandidateImageUrl(slide);
    if (!document || !document.head) return;
    const existing = document.getElementById(LCP_PRELOAD_LINK_ID);
    if (!url) {
      if (existing) existing.remove();
      return;
    }

    const href = String(url);
    const sources = slide.kind === 'custom' && !slide.customImage
      ? window.ResponsiveImages?.bannerSources?.(url, slide.customBgScale) : null;
    if (existing?.getAttribute('href') === href && existing.imageSizes === (sources?.sizes || '')) return;

    const link = document.createElement('link');
    link.id = LCP_PRELOAD_LINK_ID;
    link.rel = 'preload';
    link.as = 'image';
    link.fetchPriority = 'high';
    if (sources) {
      link.imageSizes = sources.sizes;
      link.imageSrcset = sources.srcset;
    }
    link.href = href;
    if (existing) existing.replaceWith(link);
    else document.head.appendChild(link);
  }

  function getCharacterTopKey(name) {
    let key = characterIndex.get(normalizeName(name));
    // Fallback: search characterData directly if index lookup fails
    if (!key && window.characterData) {
      const normalized = normalizeName(name);
      for (const [k, v] of Object.entries(window.characterData)) {
        if (normalizeName(k) === normalized ||
          normalizeName(v.name) === normalized ||
          normalizeName(v.name_en) === normalized ||
          normalizeName(v.name_jp) === normalized ||
          normalizeName(v.name_cn) === normalized ||
          normalizeName(v.name_tw) === normalized ||
          normalizeName(v.codename) === normalized) {
          key = k;
          break;
        }
      }
    }
    return key || null;
  }

  function getPageLanguage() {
    if (typeof LanguageRouter !== 'undefined'
      && LanguageRouter
      && typeof LanguageRouter.getCurrentLanguage === 'function') {
      return LanguageRouter.getCurrentLanguage();
    }

    const pathMatch = String(window.location.pathname || '').match(/^\/(kr|en|jp|cn)(\/|$)/i);
    if (pathMatch) return String(pathMatch[1]).toLowerCase();

    const queryLang = String(new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
    if (['kr', 'en', 'jp', 'cn'].includes(queryLang)) return queryLang;

    try {
      const savedLang = String(localStorage.getItem('preferredLanguage') || '').toLowerCase();
      if (['kr', 'en', 'jp', 'cn'].includes(savedLang)) return savedLang;
    } catch (_) { }

    return 'kr';
  }

  function buildCharacterDetailUrl(topKey) {
    const safeName = String(topKey || '').trim();
    if (!safeName) return '#';

    const lang = getPageLanguage();
    if (typeof LanguageRouter !== 'undefined'
      && LanguageRouter
      && typeof LanguageRouter.buildCharacterDetailUrl === 'function') {
      return LanguageRouter.buildCharacterDetailUrl(safeName, lang);
    }

    return `${BASE}/character.html?name=${encodeURIComponent(safeName)}&lang=${lang}`;
  }

  function buildCharacterListUrl() {
    const lang = getPageLanguage();
    return `${BASE}/${window.__LUFEL_SPANISH_PAGE__ ? 'es' : lang}/character/`;
  }

  function getDisplayNameByLang(topKey, lang) {
    try {
      const item = (typeof characterData !== 'undefined' ? characterData : window.characterData || {})[topKey];
      if (!item) return topKey;
      if (lang === 'en') return item.name_en || item.name || topKey;
      if (lang === 'jp') return item.name_jp || item.name || topKey;
      if (lang === 'cn') return item.name_cn || item.name || topKey;
      if (lang === 'tw') return item.name_tw || item.name_cn || item.name || topKey;
      return item.name || item.name_en || item.name_jp || item.name_cn || item.name_tw || topKey;
    } catch (_) {
      return topKey;
    }
  }

  function getCharacterReleaseOrderByName(name) {
    const topKey = getCharacterTopKey(name);
    if (!topKey) return Number.NEGATIVE_INFINITY;
    try {
      const data = releaseOrderCharacterData || ((typeof characterData !== 'undefined') ? characterData : (window.characterData || {}));
      const item = (data || {})[topKey];
      const order = Number(item && item.release_order);
      return Number.isFinite(order) ? order : Number.NEGATIVE_INFINITY;
    } catch (_) {
      return Number.NEGATIVE_INFINITY;
    }
  }

  function getSingleBannerReleaseOrder(slide) {
    const list = (slide && Array.isArray(slide.fiveStar)) ? slide.fiveStar : [];
    if (list.length !== 1) return Number.NEGATIVE_INFINITY;
    const firstName = list[0] && list[0].name;
    return getCharacterReleaseOrderByName(firstName);
  }

  // Time helpers
  function parseRegionLocalToUTC(tsStr, region) {
    // tsStr: 'YYYY-MM-DD HH:mm:ss' with no zone, interpret as region-local at REGION_BASE_UTC
    const base = REGION_BASE_UTC[region] ?? 9;
    // Build a Date as if in UTC of that base offset: create in UTC then subtract base offset to get real UTC
    // Example: '2025-09-29 08:00:00' at UTC+9 => UTC is 23:00 prev day
    const m = /^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})\s+([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2})$/.exec(tsStr.trim());
    if (!m) return null;
    const y = parseInt(m[1], 10), mo = parseInt(m[2], 10) - 1, d = parseInt(m[3], 10);
    const hh = parseInt(m[4], 10), mm = parseInt(m[5], 10), ss = parseInt(m[6], 10);
    const millis = Date.UTC(y, mo, d, hh - base, mm, ss); // shift back by base hours to get UTC
    return new Date(millis);
  }

  function formatByUtcOffset(dateUTC, utcOffsetMin) {
    if (!(dateUTC instanceof Date)) return '';
    const t = dateUTC.getTime() + utcOffsetMin * 60 * 1000;
    const d = new Date(t);
    const y = d.getUTCFullYear();
    const mo = pad2(d.getUTCMonth() + 1);
    const da = pad2(d.getUTCDate());
    const hh = pad2(d.getUTCHours());
    const mm = pad2(d.getUTCMinutes());
    const sign = utcOffsetMin < 0 ? '-' : '+';
    const absMin = Math.abs(utcOffsetMin);
    const offH = Math.floor(absMin / 60);
    const offM = absMin % 60;
    const off = `UTC${sign}${offH}${offM ? ':' + pad2(offM) : ''}`;
    return `${y}-${mo}-${da} ${hh}:${mm} ${off}`;
  }

  function formatCountdown(ms, lang) {
    if (ms <= 0) return t('countdown_ended', '종료', lang);
    const totalSec = Math.floor(ms / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (days > 0) {
      const daysUnit = t('countdown_days_unit', '일', lang);
      return `${days}${daysUnit} ${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
    }
    return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
  }

  function detectLang() {
    if (window.HomeI18n && typeof window.HomeI18n.detectRawLang === 'function') {
      const rawLang = window.HomeI18n.detectRawLang();
      if (['kr', 'en', 'jp', 'cn', 'tw', 'sea'].includes(rawLang)) return rawLang;
    }
    try {
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang && ['kr', 'en', 'jp', 'cn', 'tw', 'sea'].includes(urlLang)) return urlLang;
      if (typeof LanguageRouter !== 'undefined' && LanguageRouter.getCurrentLanguage) {
        const l = (LanguageRouter.getCurrentLanguage() || 'kr').toLowerCase();
        if (['kr', 'en', 'jp', 'cn', 'tw', 'sea'].includes(l)) return l;
      }
      const saved = localStorage.getItem('preferredLanguage');
      if (saved && ['kr', 'en', 'jp', 'cn', 'tw', 'sea'].includes(saved)) return saved;
    } catch (_) { }
    return 'kr';
  }

  function remainingLabel(lang) {
    return t('countdown_time_left', '남은 시간', lang);
  }

  // Data
  async function fetchCustomSlides() {
    try {
      const url = window.getHomeStaticAssetUrl
        ? window.getHomeStaticAssetUrl('/apps/home/js/custom-slides.json')
        : `${BASE}/apps/home/js/custom-slides.json`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json().catch(() => []);
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  }

  async function fetchCarouselStudioPreview() {
    try {
      if (new URLSearchParams(window.location.search).get('carousel_preview') !== '1') return null;
      const res = await fetch(`${BASE}/apps/home/js/carousel-preview.local.json?preview=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return null;
      const draft = await res.json();
      if (!draft || !draft.image) return null;
      return {
        kind: 'custom', order: -999, carousel_studio_preview: true,
        title: draft.title || '가챠 배너 미리보기', body: draft.name || '',
        image: `/assets/img/character-detail/${encodeURIComponent(draft.image)}`,
        color: draft.color || '#8b1e2d', visible_langs: ['kr', 'en', 'jp', 'cn', 'tw', 'sea'],
        regions: ['kr', 'cn', 'tw', 'en', 'jp', 'sea']
      };
    } catch (_) { return null; }
  }

  function pickByLang(obj, baseKey, lang) {
    if (window.__LUFEL_SPANISH_PAGE__ && obj[`${baseKey}_es`] !== undefined) return obj[`${baseKey}_es`];
    const v_en = obj[`${baseKey}_en`];
    const v_jp = obj[`${baseKey}_jp`];
    const v_cn = obj[`${baseKey}_cn`];
    const v_kr = obj[baseKey];
    if (lang === 'en') return v_en || v_kr || v_jp || '';
    if (lang === 'jp') return v_jp || v_kr || v_en || '';
    if (lang === 'cn') return v_cn || v_kr || v_en || v_jp || '';
    return v_kr || v_en || v_jp || v_cn || '';
  }

  function pickLinkByLang(item, lang) {
    const l_en = item.link_en;
    const l_jp = item.link_jp;
    const l_cn = item.link_cn;
    const l_kr = item.link;
    if (lang === 'en') return l_en || l_kr || l_jp || '';
    if (lang === 'jp') return l_jp || l_kr || l_en || '';
    if (lang === 'cn') return l_cn || l_kr || l_en || l_jp || '';
    return l_kr || l_en || l_jp || l_cn || '';
  }

  function isVisibleForLang(item, lang) {
    try {
      if (Array.isArray(item.visible_langs)) {
        const arr = item.visible_langs.map(String).map(s => s.toLowerCase());
        if (arr.length === 0) return false; // 빈 배열이면 어디에도 노출하지 않음
        return arr.includes(lang);
      }
      const show_kr = item.show_kr;
      const show_en = item.show_en;
      const show_jp = item.show_jp;
      const show_cn = item.show_cn;
      if (lang === 'en' && typeof show_en === 'boolean') return show_en;
      if (lang === 'jp' && typeof show_jp === 'boolean') return show_jp;
      if (lang === 'cn' && typeof show_cn === 'boolean') return show_cn;
      if (lang === 'kr' && typeof show_kr === 'boolean') return show_kr;
    } catch (_) { }
    return true; // default visible
  }

  function toAbsUrl(path) {
    if (!path) return '';
    const p = String(path);
    if (p.startsWith('#')) return p; // Return hash links as-is
    if (/^https?:\/\//i.test(p)) return p;
    if (p.startsWith('/')) return `${BASE}${p}`;
    return `${BASE}/${p}`;
  }

  function isVisibleForRegion(item, region) {
    try {
      if (Array.isArray(item.regions)) {
        if (item.regions.length === 0) return false;
        return item.regions.map(String).map(s => s.toLowerCase()).includes(String(region).toLowerCase());
      }
      if (typeof item.region === 'string' && item.region.trim()) {
        return String(item.region).toLowerCase() === String(region).toLowerCase();
      }
    } catch (_) { }
    return true;
  }

  function toNumberOrNull(v) {
    if (v == null) return null;
    const n = parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
  }

  function mapCustomSlides(rawList, currentRegion) {
    const lang = detectLang();
    return (rawList || [])
      .filter(item => isVisibleForLang(item, lang) && isVisibleForRegion(item, currentRegion))
      .map(item => {
        const title = pickByLang(item, 'title', lang);
        // support common misspelling 'subtilte'
        const subtitle1 = pickByLang(item, 'subtitle', lang);
        const subtitle2 = pickByLang(item, 'subtilte', lang);
        const subtitle = subtitle1 || subtitle2;
        const body = pickByLang(item, 'body', lang);
        const color = item.color || null;
        const image = item.image ? toAbsUrl(item.image) : null;
        // 언어별 배경 이미지 선택: background_image, background_image_en, background_image_jp 지원
        const bgImagePath = pickByLang(item, 'background_image', lang);
        const bgImage = bgImagePath ? toAbsUrl(bgImagePath) : null;
        // 언어별 링크 선택: link, link_en, link_jp 지원
        const link = pickLinkByLang(item, lang) ? toAbsUrl(pickLinkByLang(item, lang)) : '';
        const linkTarget = item.link_target || '_self';
        const order = Number.isFinite(item.order) ? Number(item.order) : null;
        const bgOffsetCandidate = {
          top: toNumberOrNull(item.background_top),
          right: toNumberOrNull(item.background_right),
          bottom: toNumberOrNull(item.background_bottom),
          left: toNumberOrNull(item.background_left),
        };
        const hasBgOffset = Object.values(bgOffsetCandidate).some(v => Number.isFinite(v));
        // 모바일 전용 배경 오프셋 (존재하면 모바일 뷰에서만 우선 사용)
        const bgOffsetMobileCandidate = {
          top: toNumberOrNull(item.background_top_mobile),
          right: toNumberOrNull(item.background_right_mobile),
          bottom: toNumberOrNull(item.background_bottom_mobile),
          left: toNumberOrNull(item.background_left_mobile),
        };
        const hasBgOffsetMobile = Object.values(bgOffsetMobileCandidate).some(v => Number.isFinite(v));
        const imgOffsetCandidate = {
          top: toNumberOrNull(item.image_top),
          right: toNumberOrNull(item.image_right),
          bottom: toNumberOrNull(item.image_bottom),
          left: toNumberOrNull(item.image_left),
        };
        const hasImgOffset = Object.values(imgOffsetCandidate).some(v => Number.isFinite(v));
        return {
          kind: 'custom',
          name: title || '',
          subtitle: subtitle || '',
          body: body || '',
          customColor: color,
          customImage: image,
          customBgImage: bgImage,
          customBgOffset: hasBgOffset ? bgOffsetCandidate : null,
          customBgOffsetMobile: hasBgOffsetMobile ? bgOffsetMobileCandidate : null,
          customBgScale: toNumberOrNull(item.background_scale),
          customImgOffset: hasImgOffset ? imgOffsetCandidate : null,
          customLink: link,
          customLinkTarget: linkTarget,
          carouselStudioPreview: Boolean(item.carousel_studio_preview),
          order,
        };
      }).filter(x => x.name || x.subtitle || x.body);
  }

  function mergeThiefByName(thiefArr) {
    const map = new Map();
    (thiefArr || []).forEach(entry => {
      const key = entry && entry.name ? entry.name : 'unknown';
      if (!map.has(key)) {
        map.set(key, {
          name: key,
          types: entry.type ? [entry.type] : [],
          startTime: entry.startTime || null,
          endTime: entry.endTime || null,
          fiveStar: Array.isArray(entry.fiveStar) ? [...entry.fiveStar] : [],
        });
      } else {
        const acc = map.get(key);
        if (entry.type && !acc.types.includes(entry.type)) acc.types.push(entry.type);
        // Normalize time window: union range
        const s1 = acc.startTime, s2 = entry.startTime;
        const e1 = acc.endTime, e2 = entry.endTime;
        if (s1 && s2) acc.startTime = s1 < s2 ? s1 : s2; else acc.startTime = s1 || s2;
        if (e1 && e2) acc.endTime = e1 > e2 ? e1 : e2; else acc.endTime = e1 || e2;
        // Merge fiveStar by name uniqueness
        const exist = new Set((acc.fiveStar || []).map(x => x && x.name));
        (entry.fiveStar || []).forEach(x => { if (x && !exist.has(x.name)) acc.fiveStar.push(x); });
      }
    });
    return Array.from(map.values());
  }

  // Consolidate entries where fiveStar sets are identical and names share same prefix before '·'
  function consolidateThiefByPrefixAndFiveStar(thiefArr) {
    const groups = new Map();
    const singles = [];
    (thiefArr || []).forEach((entry, index) => {
      const name = (entry && entry.name) || '';
      const dotIdx = name.indexOf('·');
      if (dotIdx === -1 || !Array.isArray(entry.fiveStar)) {
        singles.push({ index, entry });
        return;
      }
      const prefix = name.slice(0, dotIdx);
      const suffix = name.slice(dotIdx + 1);
      const setKey = (entry.fiveStar || [])
        .map(x => x && x.name)
        .filter(Boolean)
        .sort()
        .join('|');
      const key = prefix + '||' + setKey;
      if (!groups.has(key)) {
        groups.set(key, {
          prefix,
          setKey,
          suffixes: new Set([suffix]),
          startTime: entry.startTime || null,
          endTime: entry.endTime || null,
          fiveStar: entry.fiveStar || [],
          entries: [entry],
          firstIndex: index,
        });
      } else {
        const g = groups.get(key);
        if (suffix) g.suffixes.add(suffix);
        // union time window
        const s1 = g.startTime, s2 = entry.startTime;
        const e1 = g.endTime, e2 = entry.endTime;
        if (s1 && s2) g.startTime = s1 < s2 ? s1 : s2; else g.startTime = s1 || s2;
        if (e1 && e2) g.endTime = e1 > e2 ? e1 : e2; else g.endTime = e1 || e2;
        g.entries.push(entry);
        if (index < g.firstIndex) g.firstIndex = index;
      }
    });

    // Build consolidated entries with original order preserved by earliest index
    const items = [];
    groups.forEach(g => {
      if (g.entries.length <= 1) {
        items.push({ index: g.firstIndex, entry: g.entries[0] });
      } else {
        const suffixList = Array.from(g.suffixes);
        const combinedName = g.prefix + '·' + suffixList.join('/');
        items.push({
          index: g.firstIndex,
          entry: {
            name: combinedName,
            startTime: g.startTime,
            endTime: g.endTime,
            fiveStar: g.fiveStar,
          }
        });
      }
    });
    singles.forEach(s => items.push(s));
    items.sort((a, b) => a.index - b.index);
    return items.map(x => x.entry);
  }

  // Rendering
  function injectStyles(root) {
    if (!root) return;
    if (root.__carouselStylesInjected) return;
    root.__carouselStylesInjected = true;
    const style = document.createElement('style');
    style.textContent = `
      .carousel-container { position: relative; width: 100%; max-width: 1200px; margin: 0px 0 0px 0; overflow: hidden; border-radius: 10px 10px 0 0; background: #0e0e0e; }
      .carousel-toolbar { position: relative; display: flex; gap: 8px; padding: 8px 12px; justify-content: flex-end; align-items: center; background:var(--border-red); }
      /* 1440px 이하일 때는 .carousel-container 최대 가로 1200px, 좌우 margin auto*/
      @media (max-width: 1440px) { .carousel-container { max-width: 1200px; margin: 0 auto; } }

      .carousel-toolbar {
          position: relative;
          display: flex;
          gap: 8px;
          padding: 8px 12px;
          padding-bottom: 24px; 
          justify-content: flex-end;
          align-items: center;
          background: var(--border-red);
          
          clip-path: polygon(
              0 0,       /* 좌측 상단 */
              100% 0,    /* 우측 상단 */
              100% 70%,  /* 우측 하단 (높이의 70% 지점까지만 그림 -> 짧아짐) */
              0 100%     /* 좌측 하단 (높이의 100% 지점까지 그림 -> 길어짐) */
          );
      }

    .carousel-toolbar::before {
        content: ''; 
        position: absolute;
        top: 0;
        left: -26%;
        bottom: 0; 
        width: 50%; 
        background-image: url('/assets/img/character-detail/character_bg.png');
        background-repeat: no-repeat;
        background-position: right center; 
        background-size: cover; 
        opacity: 0.2; 
        z-index: -1; 
        filter: invert(1);
    }

      .carousel-toolbar select { background-color: rgba(31, 18, 20, .58); color: #fff; border: 1px solid rgba(255, 235, 239, .12); border-radius: 8px; height: 34px; padding: 0 10px; font-size: 12px; font-weight: 400; line-height: 16px; }
      .carousel-toolbar select:first-child { inline-size: 58px; }
      .carousel-toolbar select + select { --select-menu-min-width: 128px; inline-size: 98px; font-variant-numeric: tabular-nums; }
      .carousel-viewport { position: relative; width: 100%; height: 300px; }
      @media (min-width: 1200px) { .carousel-viewport { height: 280px; } }
      .carousel-track { position: absolute; top: 0; left: 0; height: 100%; width: 100%; display: flex; transition: transform 450ms ease; }
      .carousel-slide { position: relative; min-width: 100%; height: 100%; display: flex; align-items: stretch; color: #fff; overflow: hidden; }
      .slide-left { flex: 1 1 58%; min-width: 0; padding: 64px; display: flex; flex-direction: column; gap: 10px; z-index: 2; }
      .slide-left.slide-left-center-fivestar { justify-content: center; }
      .slide-name { font-size: 1.4rem; font-weight: 800; text-shadow: 0 2px 2px rgba(0,0,0,1), 0 0 2px rgba(0,0,0,0.8); }
      @media (min-width: 768px) { .slide-name { font-size: 2rem; } }
      .slide-types { line-height: 1.2; opacity: 0.85; white-space: pre-line; }
      .slide-fivestar { font-size: 0.95rem; opacity: 0.95; }
      .slide-subtitle { font-size: 1.0rem; font-weight: 600; opacity: 0.95; text-shadow: 0 2px 3px rgba(0,0,0,1), 0 0 2px rgba(0,0,0,0.8); }
      .slide-body { font-size: 0.9rem; opacity: 0.9; text-shadow: 0 2px 6px rgba(0,0,0,1), 0 0 2px rgba(0,0,0,0.8); }
      .slide-time { font-size: 0.9rem; opacity: 0.6; }
      .slide-countdown { font-size: 1rem; font-weight: 400; color: #ffd166; }
      .slide-right { position: relative; flex: 0 0 42%; min-width: 220px; max-width: 520px; display: block; z-index: 1; justify-content: center;}
      @media (max-width: 768px) { .slide-right { flex-basis: 42%; min-width: 160px; } .slide-left { padding: 16px; } .slide-fivestar { font-size: 0.8rem; } .slide-time { font-size: 0.75rem; } .slide-countdown { font-size: 0.8rem; } .slide-name { font-size: 1.4rem !important; } }
      .char-img { position: absolute; top: 50%; right: 4%; height: auto; width: auto; max-height: 100%; filter: drop-shadow(0 8px 24px rgba(0,0,0,0.6)); transform: translateY(-50%); transition: transform 300ms ease, opacity 300ms ease; }
      .char-img[data-char-25d-name]:not([data-lufel-25d-fallback="true"]) { opacity: 0 !important; visibility: hidden !important; transition: none !important; }
      .char-img.back { opacity: 0.85; transform: translateY(-50%) scale(1.02); z-index: 1; }
      /* 특정 이미지 예외처리 */
      .char-img.back[src*="YUI"] { right: -6% !important; }
      .char-img.front[src*="렌"], .char-img.front[alt*="Ren"], .char-img.middle[src*="렌"], .char-img.middle[alt*="Ren"] { right: 20% !important; }
      img[src*="support.webp"] { scale: 0.9; }

      .char-img.front { z-index: 2; transform: translateY(-40%) scale(1.16); }
      .char-img.middle { z-index: 2; transform: translateX(-8%) translateY(-50%) scale(1.08) }
      .slide-right.three-characters .char-img.middle { right: 16%; }
      .slide-right.three-characters .char-img.trio-left { right: 36%; }
      .slide-right.three-characters .char-img.trio-right { right: 10%; }
      .carousel-nav { position: absolute; top: calc(50% - 4px); transform: translateY(-100%); width: calc(100% - 16px); display: flex; justify-content: space-between; padding: 0 8px; pointer-events: none; }
      .carousel-btn { pointer-events: auto; background: transparent; color: #fff; border: 0; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
      .slide-bg { position: absolute; inset: 0; background: radial-gradient(120% 120% at 80% 100%, rgba(255,255,255,0.08), rgba(255,255,255,0.02) 60%, rgba(0,0,0,0) 100%); }
      .slide-bg-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .slide-bg-overlay { position: absolute; inset: 0; background: linear-gradient(180deg, #1111118c 0%, transparent 50%); pointer-events: none; }
      .slide-bg.slide-bg-diamond::after { content: ''; position: absolute; inset: 0; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='30' height='45'%3E%3Cpolygon points='15,0 30,22.5 15,45 0,22.5' fill='%23ffffff'/%3E%3C/svg%3E"); background-size: 24px 36px; background-repeat: repeat; pointer-events: none; opacity: 0.01; }
      .slide-link { position: absolute; inset: 0; z-index: 6; text-decoration: none; pointer-events: auto; }
      .slide-left, .slide-right { position: relative; z-index: 4; }
      @media (max-width: 768px) {
        .carousel-viewport { height: 250px; }
        .char-img { height: auto; width: auto; max-height: 100%; }
        .char-img.front { transform: translateY(-60%) !important; right: 15% !important; }
        .char-img.middle { transform: translateX(-8%) translateY(-50%) scale(1.12) !important; }
        .char-img.back { transform: translateY(-55%) scale(1.8); }
        .carousel-nav { display: none !important; }
        /* Ensure text above images on mobile */
        .slide-left { z-index: 5; }
        .slide-right { z-index: 4; height: 200px; width: 100%; }
        /* Shift images slightly more to the right to reveal text */
        .char-img { right: -6%; }
        /* Stack layout */
        .carousel-slide { flex-direction: column; }
        .slide-left { order: 1; padding: 16px; }
        .slide-right { order: 2; }
        .slide-time { display: none; }
        

      }
    `;
    document.head.appendChild(style);
  }

  function buildToolbar(region, utcOffsetMin) {
    const wrap = document.createElement('div');
    wrap.className = 'carousel-toolbar';
    const lang = detectLang();

    // Region select
    const regionSelect = document.createElement('select');
    regionSelect.setAttribute('aria-label', t('carousel_region_aria', '서버', lang));
    REGIONS.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r; opt.textContent = r.toUpperCase();
      if (r === region) opt.selected = true;
      regionSelect.appendChild(opt);
    });

    // UTC select
    const utcSelect = document.createElement('select');
    utcSelect.setAttribute('aria-label', t('carousel_timezone_aria', '시간대', lang));
    const utcOptions = buildUtcOptions();
    utcOptions.forEach(o => {
      const opt = document.createElement('option');
      opt.value = String(o.value);
      opt.textContent = o.label;
      if (o.value === utcOffsetMin) opt.selected = true;
      utcSelect.appendChild(opt);
    });

    const controls = document.createElement('div');
    controls.className = 'carousel-toolbar-controls';
    controls.append(regionSelect, utcSelect);
    wrap.appendChild(controls);

    regionSelect.addEventListener('change', () => {
      const newRegion = regionSelect.value;
      saveRegion(newRegion);
      window.location.reload();
    });

    utcSelect.addEventListener('change', () => {
      const val = parseInt(utcSelect.value, 10);
      state.utcOffsetMin = val;
      saveUtcOffsetMinutes(val);
      refreshTimeDisplays();
    });

    return wrap;
  }

  function parseHexColor(hex) {
    if (!hex) return null;
    const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(c, a) { return `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`; }

  function getSlideBaseColor(slide) {
    if (slide && slide.kind === 'custom' && slide.customColor) {
      return parseHexColor(slide.customColor);
    }
    const first = (slide.fiveStar || [])[0];
    if (!first) return null;
    const key = getCharacterTopKey(first.name);
    if (!key) return null;
    try {
      const item = (window.characterData || {})[key];
      if (item && item.color) return parseHexColor(item.color);
    } catch (_) { }
    return null;
  }

  function buildSlideElement(slide, index) {
    const el = document.createElement('div');
    el.className = 'carousel-slide';
    el.dataset.slideIndex = String(index);

    const isMobile = window.matchMedia && window.matchMedia('(max-width: 520px)').matches;
    const isPrioritySlide = index === state.currentIndex;
    const isWarmSlide = index < INITIAL_MEDIA_SLIDE_COUNT;
    const deferSlideMedia = !isWarmSlide;

    const bg = document.createElement('div');
    bg.className = 'slide-bg';
    if (slide.kind !== 'custom' || slide.__aprilFools || slide.carouselStudioPreview) bg.classList.add('slide-bg-diamond');
    // custom background image takes precedence
    if (slide.kind === 'custom' && slide.customBgImage) {
      const isMobileBg = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
      if (!isVideoAssetUrl(slide.customBgImage)) {
        const placeholder = document.createElement('div');
        placeholder.className = 'slide-bg-placeholder';
        placeholder.setAttribute('aria-hidden', 'true');
        const color = parseHexColor(slide.customColor);
        if (color) placeholder.style.setProperty('--carousel-placeholder-accent', rgba(color, 0.36));
        bg.dataset.mediaState = 'loading';
        bg.appendChild(placeholder);
      }
      if (deferSlideMedia) {
        bg.dataset.deferredCustomBackground = 'true';
        bg.__homeSlide = slide;
        bg.__homeIsMobileBackground = isMobileBg;
      } else {
        applyCustomSlideBackground(bg, slide, isMobileBg, isPrioritySlide);
      }
    } else {
      // color-based gradient if available
      const baseColor = getSlideBaseColor(slide);
      if (baseColor) {
        const cStrong = rgba(baseColor, 0.6);
        const cSoft = rgba(baseColor, 0.18);
        bg.style.background = slide.__aprilFools
          ? `radial-gradient(120% 120% at 78% 18%, rgba(255, 214, 153, 0.18), rgba(255, 214, 153, 0) 42%), linear-gradient(135deg, rgba(255, 157, 42, 0.96), rgba(214, 92, 14, 0.94) 56%, rgba(108, 32, 0, 0.95))`
          : `radial-gradient(120% 120% at 80% 100%, ${cStrong}, ${cSoft} 60%)`;
      }
    }
    el.appendChild(bg);

    const left = document.createElement('div');
    left.className = 'slide-left';

    const name = document.createElement('div');
    name.className = 'slide-name';
    name.textContent = window.HomeI18n?.gameText(slide.name) || slide.name || '';
    if (slide.name && name.textContent !== slide.name) name.title = slide.name;

    const types = document.createElement('div');
    types.className = 'slide-types';
    // if (slide.types && slide.types.length) {
    //   types.textContent = slide.types.join('\n');
    // }

    const fivestarText = document.createElement('div');
    fivestarText.className = 'slide-fivestar';
    if (slide.kind === 'custom') {
      if (slide.__aprilFools && slide.customFiveStarText) {
        fivestarText.textContent = slide.customFiveStarText;
      } else if (slide.subtitle) {
        const sub = document.createElement('div');
        sub.className = 'slide-subtitle';
        sub.textContent = slide.subtitle;
        fivestarText.appendChild(sub);
      }
    } else if (slide.fiveStar && slide.fiveStar.length) {
      const rawNames = slide.fiveStar.map(x => x.name);
      const uiLang = detectLang();
      const translated = rawNames.map(n => {
        const key = getCharacterTopKey(n);
        const label = key ? getDisplayNameByLang(key, uiLang) : n;
        return window.HomeI18n?.gameText(label) || label;
      });
      const isMobile = window.matchMedia && window.matchMedia('(max-width: 520px)').matches;
      if (isMobile && translated.length > 8) {
        fivestarText.textContent = translated.slice(0, 5).join(' · ') + ' · ...';
      } else {
        fivestarText.textContent = translated.join(' · ');
      }
    }

    const shouldShowSchedule = slide.kind !== 'custom' || slide.__aprilFools;
    let time, countdown, bodyLine;
    if (slide.kind === 'custom') {
      if (slide.body) {
        bodyLine = document.createElement('div');
        bodyLine.className = 'slide-body';
        bodyLine.textContent = slide.body;
      }
    }
    if (shouldShowSchedule) {
      time = document.createElement('div');
      time.className = 'slide-time';
      time.setAttribute('data-slide-index', String(index));
      countdown = document.createElement('div');
      countdown.className = 'slide-countdown';
      countdown.setAttribute('data-countdown-index', String(index));
    }

    // 제목/텍스트 스택
    left.appendChild(name);
    // if (types.textContent) left.appendChild(types);
    if (fivestarText.textContent) left.appendChild(fivestarText);
    if (bodyLine) left.appendChild(bodyLine);
    if (time) left.appendChild(time);
    if (countdown) left.appendChild(countdown);

    const right = document.createElement('div');
    right.className = 'slide-right';

    // Limit images on mobile to 2
    if (slide.kind === 'custom') {
      if (slide.customImage) {
        const img = document.createElement('img');
        setImageLoadingPriority(img, isPrioritySlide, isWarmSlide);
        img.alt = name.textContent;
        const custom25d = resolve25dEntry(slide.customImage, null);
        if (custom25d) {
          apply25dPlaceholder(img, custom25d, slide.customImage);
        } else {
          setDeferredImageSource(img, slide.customImage, deferSlideMedia);
        }
        img.className = (slide.__aprilFools || slide.carouselStudioPreview) ? 'char-img front single-banner' : 'char-img front middle';
        if (slide.__aprilFools) {
          const isMobileBanner = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
          if (isMobileBanner) {
            img.style.right = '4%';
            img.style.top = '70%';
            img.style.transform = 'translateY(-58%) scale(1.72)';
          } else {
            img.style.right = '16%';
            img.style.top = '66%';
            img.style.transform = 'translateY(-50%) scale(1.12)';
          }
        }
        // Apply JSON-driven image offset if provided (px)
        if (slide.customImgOffset) {
          const o = slide.customImgOffset;
          if (Number.isFinite(o.top)) img.style.top = `${o.top}px`;
          if (Number.isFinite(o.bottom)) { img.style.bottom = `${o.bottom}px`; if (!Number.isFinite(o.top)) img.style.top = 'auto'; }
          if (Number.isFinite(o.right)) img.style.right = `${o.right}px`;
          if (Number.isFinite(o.left)) { img.style.left = `${o.left}px`; if (!Number.isFinite(o.right)) img.style.right = 'auto'; }
        }
        img.onerror = function () { this.style.display = 'none'; };
        right.appendChild(img);
      }
    } else {
      const imgs = (slide.fiveStar || []).slice(0, isMobile ? 2 : 3);
      if (imgs.length === 3) right.classList.add('three-characters');
      // Desired visual order for 3 images: 2(center),1(left),3(right) => indices [1,0,2]
      const order = (imgs.length === 3) ? [1, 0, 2] : imgs.map((_, i) => i);
      order.forEach((origIdx, posIdx) => {
        const c = imgs[origIdx];
        const img = document.createElement('img');
        const shouldPrioritize = isPrioritySlide && posIdx === 0;
        setImageLoadingPriority(img, shouldPrioritize, isWarmSlide);
        img.alt = c.name || 'character';
        const src = getCharacterImageUrl(c.name);
        if (!src) return; // hide if no image match
        if (c.name) img.setAttribute('data-char-name', c.name);
        const entry25d = resolve25dEntry(src, c.name);
        if (entry25d) {
          apply25dPlaceholder(img, entry25d, src);
        } else {
          setDeferredImageSource(img, src, deferSlideMedia);
        }
        img.className = 'char-img';
        if (imgs.length === 1) {
          img.classList.add('front', 'single-banner');
        } else if (imgs.length === 2) {
          if (posIdx === 0) { img.classList.add('back'); img.style.right = '20%'; }
          else { img.classList.add('front'); img.style.right = '4%'; }
        } else if (!isMobile && imgs.length === 3) {
          // 3 images: center(front), left(back), right(back)
          if (posIdx === 0) { img.classList.add('front', 'middle'); }
          else if (posIdx === 1) { img.classList.add('back', 'trio-left'); }
          else { img.classList.add('back', 'trio-right'); }
        } else {
          // mobile 2 images spacing
          if (posIdx === 0) { img.classList.add('back'); img.style.right = '18%'; }
          else { img.classList.add('front'); img.style.right = '-2%'; }
        }
        img.onerror = function () { this.style.display = 'none'; };
        right.appendChild(img);
      });
    }
    if (!right.children.length) { right.style.display = 'none'; }

    // Adjust font-size based on number of characters
    const charCount = (slide.fiveStar || []).length;
    // Adjust five-star text size instead of title size
    const isMobileNow = window.matchMedia && window.matchMedia('(max-width: 520px)').matches;
    if (charCount <= 1) {
      fivestarText.style.fontSize = isMobileNow ? '1.0rem' : '1.2rem';
      fivestarText.style.fontWeight = '700';
    } else if (charCount === 2) {
      fivestarText.style.fontSize = isMobileNow ? '0.95rem' : '1.1rem';
    } else if (charCount <= 3) {
      fivestarText.style.fontSize = isMobileNow ? '0.9rem' : '1.0rem';
    } else {
      fivestarText.style.fontSize = isMobileNow ? '0.85rem' : '0.85rem';
    }

    // link overlay
    let link = null;
    if (slide.kind === 'custom') {
      if (slide.customLink) {
        link = document.createElement('a');
        link.className = 'slide-link';
        link.href = slide.customLink;
        if (slide.customLink.startsWith('#')) {
          const modalId = slide.customLink.substring(1);
          const modal = document.getElementById(modalId);
          if (modal instanceof HTMLDialogElement) {
            link.setAttribute('aria-haspopup', 'dialog');
            link.setAttribute('aria-controls', modalId);
            const title = document.getElementById(modal.getAttribute('aria-labelledby'));
            if (title) link.setAttribute('aria-label', title.textContent.trim());
          }
          link.addEventListener('click', (e) => {
            e.preventDefault();
            if (modal instanceof HTMLDialogElement) {
              if (!modal.open) modal.showModal();
            } else if (modal) {
              modal.style.display = 'block';
            }
          });
        } else {
          link.target = slide.customLinkTarget;
        }
      }
    } else {
      const names = (slide.fiveStar || []).map(x => x.name).filter(Boolean);
      const mappedKeys = names.map(n => getCharacterTopKey(n)).filter(Boolean);
      if (names.length === 1 && mappedKeys.length === 1) {
        link = document.createElement('a');
        link.className = 'slide-link';
        link.href = buildCharacterDetailUrl(mappedKeys[0]);
      } else if (mappedKeys.length >= 1) {
        link = document.createElement('a');
        link.className = 'slide-link';
        link.href = buildCharacterListUrl();
      }
    }

    el.appendChild(left);
    el.appendChild(right);
    if (link) el.appendChild(link);
    return el;
  }

  function buildDots(count) {
    const wrap = document.createElement('div');
    wrap.className = 'carousel-dots';
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel-dot';
      dot.setAttribute('aria-label', `${i + 1}/${count} ${state.slides[i].name || ''}`.trim());
      const fill = document.createElement('span');
      fill.className = 'carousel-dot-fill';
      fill.setAttribute('aria-hidden', 'true');
      dot.appendChild(fill);
      dot.addEventListener('click', () => goTo(i));
      wrap.appendChild(dot);
    }
    return wrap;
  }

  // slide-fivestar가 3줄을 넘는 경우에만 해당 슬라이드의 텍스트를 수직 가운데 정렬
  function adjustSlidesForFiveStarLines() {
    const root = document.getElementById(ROOT_ID);
    if (!root || !window.getComputedStyle) return;
    const slides = root.querySelectorAll('.carousel-slide');
    const alignments = [];
    slides.forEach(slideEl => {
      const left = slideEl.querySelector('.slide-left');
      const fs = slideEl.querySelector('.slide-fivestar');
      if (!left || !fs) return;
      // 자식이 없거나 내용이 없으면 스킵
      if (!fs.textContent.trim()) {
        alignments.push([left, false]);
        return;
      }
      const style = window.getComputedStyle(fs);
      let lineHeight = parseFloat(style.lineHeight);
      if (!Number.isFinite(lineHeight) || lineHeight <= 0) {
        const fontSize = parseFloat(style.fontSize);
        lineHeight = Number.isFinite(fontSize) ? fontSize * 1.2 : 16;
      }
      if (lineHeight <= 0) return;
      const lines = fs.offsetHeight / lineHeight;
      alignments.push([left, lines > 3.1]);
    });
    alignments.forEach(([left, centered]) => left.classList.toggle('slide-left-center-fivestar', centered));
  }

  function enableDrag(track) {
    let isDown = false;
    let startX = 0;
    let deltaX = 0;
    const threshold = 50;
    track.addEventListener('mousedown', (e) => { isDown = true; startX = e.clientX; deltaX = 0; });
    window.addEventListener('mouseup', () => { if (!isDown) return; isDown = false; if (Math.abs(deltaX) > threshold) { if (deltaX > 0) prevSlide(); else nextSlide(); } });
    track.addEventListener('mousemove', (e) => { if (!isDown) return; deltaX = e.clientX - startX; });
    track.addEventListener('touchstart', (e) => { isDown = true; startX = e.touches[0].clientX; deltaX = 0; }, { passive: true });
    track.addEventListener('touchmove', (e) => { if (!isDown) return; deltaX = e.touches[0].clientX - startX; }, { passive: true });
    track.addEventListener('touchend', () => { if (!isDown) return; isDown = false; if (Math.abs(deltaX) > threshold) { if (deltaX > 0) prevSlide(); else nextSlide(); } });
  }

  function mountStage(root) {
    window.LufelCarouselMotion?.cancel();
    injectStyles(root);
    const container = document.createElement('div');
    container.className = 'carousel-container';

    const viewport = document.createElement('div');
    viewport.className = 'carousel-viewport';

    const track = document.createElement('div');
    track.className = 'carousel-track';

    viewport.appendChild(track);
    viewport.addEventListener('mouseenter', () => { state.hover = true; });
    viewport.addEventListener('mouseleave', () => { state.hover = false; });
    container.appendChild(viewport);
    const placeholder = root.querySelector('.home-carousel-skeleton-toolbar')?.cloneNode(true);
    if (placeholder) {
      placeholder.setAttribute('aria-hidden', 'true');
      container.appendChild(placeholder);
    }
    root.replaceChildren(container);
    return { container, track, placeholder };
  }

  function render(root, stage) {
    const { container, track, placeholder } = stage || mountStage(root);
    // Keep the first slide connected so focus, video playback and image decoding survive.
    for (let index = track.childElementCount; index < state.slides.length; index++) {
      track.appendChild(buildSlideElement(state.slides[index], index));
    }
    const nav = document.createElement('div');
    nav.className = 'carousel-nav';
    const rawLang = detectLang();
    const prev = document.createElement('button');
    prev.className = 'carousel-btn';
    prev.setAttribute('aria-label', t('carousel_nav_prev_aria', 'Prev', rawLang));
    prev.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M15 6L9 12L15 18" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    prev.addEventListener('click', prevSlide);
    const next = document.createElement('button');
    next.className = 'carousel-btn';
    next.setAttribute('aria-label', t('carousel_nav_next_aria', 'Next', rawLang));
    next.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 6L15 12L9 18" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    next.addEventListener('click', nextSlide);
    nav.appendChild(prev);
    nav.appendChild(next);

    const dots = buildDots(state.slides.length);

    placeholder?.remove();
    container.appendChild(nav);
    // toolbar at bottom
    const toolbar = buildToolbar(state.region, state.utcOffsetMin);
    container.appendChild(toolbar);
    toolbar.prepend(dots);
    // Toolbar moved to bottom
    activateDeferredMedia(root, state.currentIndex);
    scheduleDeferredMedia(root);

    // Position to current index
    updateTrackPosition(track);
    refreshTimeDisplays();

    // Timers
    startTimers(track);

    // Drag/swipe
    enableDrag(track);

    // slide-fivestar 줄 수 기반 정렬 조정 (DOM에 추가된 뒤 한 번 계산)
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(adjustSlidesForFiveStarLines);
    } else {
      setTimeout(adjustSlidesForFiveStarLines, 0);
    }
  }

  let carouselInView = true;

  function syncSlideVideoPlayback(root) {
    if (!root) return;
    const slides = root.querySelectorAll('.carousel-slide');
    slides.forEach((slideEl, slideIndex) => {
      const video = slideEl.querySelector('.slide-bg-video');
      if (!(video instanceof HTMLVideoElement)) return;
      if (slideIndex === state.currentIndex && carouselInView && !document.hidden) {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => { });
        }
        return;
      }
      video.pause();
    });
  }

  function updateTrackPosition(track) {
    const offsetX = -state.currentIndex * 100;
    track.style.transform = `translateX(${offsetX}%)`;
    Array.from(track.children).forEach((slide, index) => {
      slide.classList.toggle('carousel-slide--active', index === state.currentIndex);
    });
    // Update dots active
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    syncSlideVideoPlayback(root);
    const dots = root.querySelectorAll('.carousel-dot');
    dots.forEach((dot, index) => {
      const active = index === state.currentIndex;
      dot.classList.toggle('active', active);
      dot.setAttribute('aria-current', String(active));
    });
  }

  function goTo(i, direction = i - state.currentIndex) {
    const previous = state.currentIndex;
    state.currentIndex = clamp(i, 0, Math.max(0, state.slides.length - 1));
    updateLcpPreload(state.slides[state.currentIndex]);
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    activateDeferredMedia(root, state.currentIndex);
    const track = root.querySelector('.carousel-track');
    if (!track) return;
    const motion = window.LufelCarouselMotion;
    if (motion) motion.transition(track, previous, state.currentIndex, direction, () => updateTrackPosition(track));
    else updateTrackPosition(track);
  }

  function prevSlide() {
    const i = (state.currentIndex - 1 + state.slides.length) % state.slides.length;
    goTo(i, -1);
    // extend delay to 20s after manual navigation
    scheduleNextSlide(20000);
  }

  function nextSlide() {
    const i = (state.currentIndex + 1) % state.slides.length;
    goTo(i, 1);
    scheduleNextSlide(SLIDE_INTERVAL_MS);
  }

  function scheduleNextSlide(delayMs) {
    if (state.slideTimeout) { clearTimeout(state.slideTimeout); state.slideTimeout = null; }
    state.slideTimeout = setTimeout(() => { if (!state.hover) nextSlide(); }, delayMs);
  }

  function startTimers(track) {
    stopTimers();
    state.countdownTimer = setInterval(refreshTimeDisplays, COUNTDOWN_INTERVAL_MS);
    scheduleNextSlide(FIRST_SLIDE_INTERVAL_MS);
  }

  function stopTimers() {
    if (state.countdownTimer) { clearInterval(state.countdownTimer); state.countdownTimer = null; }
    if (state.slideTimeout) { clearTimeout(state.slideTimeout); state.slideTimeout = null; }
    if (state.deferredMediaTimer) {
      clearTimeout(state.deferredMediaTimer);
      state.deferredMediaTimer = null;
    }
  }

  function refreshTimeDisplays() {
    const nowUTC = Date.now();
    const utcMin = state.utcOffsetMin;
    const lang = detectLang();
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    state.slides.forEach((s, idx) => {
      const timeEl = root.querySelector(`.slide-time[data-slide-index="${idx}"]`);
      const cdEl = root.querySelector(`.slide-countdown[data-countdown-index="${idx}"]`);
      if (timeEl) {
        const sStr = formatByUtcOffset(s.startUTC, utcMin);
        const eStr = formatByUtcOffset(s.endUTC, utcMin);
        timeEl.textContent = `${sStr} ~ ${eStr}`;
      }
      if (cdEl) {
        const remain = (s.endUTC ? s.endUTC.getTime() : nowUTC) - nowUTC;
        cdEl.textContent = `${remainingLabel(lang)}: ${formatCountdown(remain, lang)}`;
      }
    });
  }

  async function prepareSlideCharacters(region, rawLang) {
    const localizeRoster = GLB_PRIORITY_LANGS.has(rawLang);
    const globalOrder = GLB_RELEASE_ORDER_REGIONS.has(region);
    const [base, global] = await Promise.all([
      readRoster('/data/character_info.js'),
      (localizeRoster || globalOrder) ? readRoster('/data/character_info_glb.js') : null,
      waitHomeI18nReady(),
    ]);
    const baseData = base?.characterData || window.characterData || {};
    const globalData = global?.characterData;
    releaseOrderCharacterData = globalOrder && globalData && Object.keys(globalData).length ? globalData : baseData;
    if (!localizeRoster) return;
    window.__HOME_CAROUSEL_BASE_CHARACTER_DATA__ = baseData;
    if (window.CharacterDataUtils) {
      window.characterData = window.CharacterDataUtils.mergeCharacterData({
        krData: baseData, langData: globalData || {}, lang: rawLang,
      });
      window.characterList = global?.characterList || { mainParty: [], supportParty: [] };
    } else if (globalData) {
      const merged = { ...baseData };
      for (const [key, value] of Object.entries(globalData)) {
        merged[key] = { ...baseData[key], ...value };
      }
      window.characterData = merged;
      window.characterList = global.characterList;
    }
  }

  function insertCustomSlides(slides, customSlides, aprilFoolsSlide) {
    const withOrder = customSlides.filter(slide => Number.isFinite(slide.order));
    withOrder.sort((a, b) => a.order - b.order);
    for (const slide of withOrder) {
      slides.splice(Math.max(0, Math.min(slide.order, slides.length)), 0, slide);
    }
    slides.unshift(...customSlides.filter(slide => !Number.isFinite(slide.order)));
    if (aprilFoolsSlide) slides.unshift(aprilFoolsSlide);
  }

  async function prepareCustomSlides(region, rawLang) {
    const [raw, preview] = await Promise.all([fetchCustomSlides(), fetchCarouselStudioPreview()]);
    const customSlides = mapCustomSlides(preview ? [preview, ...raw] : raw, region);
    const aprilFoolsSlide = window.LufelAprilFools?.getHomeCarouselSlide(rawLang, region);
    return { customSlides, aprilFoolsSlide };
  }

  async function loadSlides() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    window.LufelNitroAds?.recordDebugTiming?.('home-carousel-start', { source: state.region });

    const rawLang = detectLang();
    let stage;
    const loadingContent = root.firstElementChild;
    let loadPending = true;
    try {
      const custom = prepareCustomSlides(state.region, rawLang).then(result => {
        if (!loadPending) return result;
        // A sentinel represents the first gacha slide. Only render a slide
        // that precedes it regardless of how many gacha slides arrive later.
        const candidates = [null];
        insertCustomSlides(candidates, result.customSlides, result.aprilFoolsSlide);
        const first = candidates[0];
        if (first) {
          updateLcpPreload(first);
          state.slides = [first];
          state.currentIndex = 0;
          stage = mountStage(root);
          stage.track.appendChild(buildSlideElement(first, 0));
          updateTrackPosition(stage.track);
          refreshTimeDisplays();
        }
        return result;
      });
      const [data, { customSlides, aprilFoolsSlide }] = await Promise.all([
        getGacha(state.region),
        custom,
        prepareSlideCharacters(state.region, rawLang),
      ]);
      characterIndex = buildCharacterReverseIndex();
      const thief = (data && data.data && data.data.thief) ? data.data.thief : [];
      const merged = consolidateThiefByPrefixAndFiveStar(
        mergeThiefByName(thief)
      ).filter(x => Array.isArray(x.fiveStar) && x.fiveStar.length > 0);
      // Attach UTC times
      let slides = merged.map((x, idx) => {
        const startUTC = parseRegionLocalToUTC(x.startTime, state.region);
        const endUTC = parseRegionLocalToUTC(x.endTime, state.region);
        return {
          ...x,
          startUTC,
          endUTC,
          __origIndex: idx,
        };
      }).filter(x => x.startUTC && x.endUTC);

      // For single-character banners, prefer later character release_order first
      // Multiple-character banners always follow single-character banners.
      // Within each group, keep the release/date ordering.
      slides.sort((a, b) => {
        // Compare character counts (used by single/multiple tie rules)
        const aCount = Array.isArray(a.fiveStar) ? a.fiveStar.length : 0;
        const bCount = Array.isArray(b.fiveStar) ? b.fiveStar.length : 0;
        const aIsMultiple = aCount > 1;
        const bIsMultiple = bCount > 1;
        if (aIsMultiple !== bIsMultiple) return aIsMultiple ? 1 : -1;

        // If both are single-character banners, prefer later character release order
        if (!aIsMultiple && !bIsMultiple && aCount === 1 && bCount === 1) {
          const aReleaseOrder = getSingleBannerReleaseOrder(a);
          const bReleaseOrder = getSingleBannerReleaseOrder(b);
          if (bReleaseOrder !== aReleaseOrder) return bReleaseOrder - aReleaseOrder;
        }

        // Compare start times (newer first)
        const ta = a.startUTC.getTime();
        const tb = b.startUTC.getTime();
        if (tb !== ta) return tb - ta;

        // Compare end times (later end time first)
        const ea = a.endUTC ? a.endUTC.getTime() : 0;
        const eb = b.endUTC ? b.endUTC.getTime() : 0;
        if (eb !== ea) return eb - ea;

        // All equal: keep original order
        return a.__origIndex - b.__origIndex;
      });

      insertCustomSlides(slides, customSlides, aprilFoolsSlide);

      // If no slides available, show maintenance slide
      if (slides.length === 0) {
        const maintenanceText = t('carousel_maintenance_title', '배너 점검 중', rawLang);
        slides.push({
          kind: 'custom',
          name: maintenanceText,
          subtitle: '',
          body: t('carousel_maintenance_body', '조치 중입니다.', rawLang),
          customColor: null,
          customImage: `${BASE}/assets/img/home/banner/under2.png`,
          customBgImage: `${BASE}/assets/img/home/banner/under.webp`,
          customBgOffset: null,
          customBgOffsetMobile: null,
          customImgOffset: null,
          customLink: '',
          customLinkTarget: '_self',
          order: null,
        });
      }

      state.slides = slides;
      state.currentIndex = 0;
      updateLcpPreload(state.slides[state.currentIndex]);
      render(root, stage);
      window.LufelNitroAds?.recordDebugTiming?.('home-carousel-ready', { source: state.region });
    } catch (err) {
      loadPending = false;
      if (stage) {
        if (loadingContent) root.replaceChildren(loadingContent);
        else root.replaceChildren();
        state.slides = [];
        state.hover = false;
      }
      updateLcpPreload(null);
      if (window.HomeSectionState) throw err;
      await waitHomeI18nReady();
      root.innerHTML = '';
      const errEl = document.createElement('div');
      errEl.style.cssText = 'padding: 12px 8px; color: #f88;';
      errEl.textContent = t('carousel_error', '캐러셀 데이터를 불러오지 못했습니다.', rawLang);
      root.appendChild(errEl);
      // eslint-disable-next-line no-console
      try { console.error(err); } catch (_) { }
    }
  }

  function init() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    if (window.IntersectionObserver) {
      new IntersectionObserver(([entry]) => {
        carouselInView = entry.isIntersecting;
        syncSlideVideoPlayback(root);
      }, { rootMargin: '120px' }).observe(root);
    }
    document.addEventListener('visibilitychange', () => syncSlideVideoPlayback(root));
    const load = () => loadSlides();
    if (window.HomeSectionState) return window.HomeSectionState.run('carousel', load);
    return load();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
