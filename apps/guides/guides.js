/**
 * Guides System
 * Handles loading and displaying guides from JSON data
 */

const Guides = {
    basePath: '/apps/guides/data',
    currentLang: 'kr',
    list: [],
    categories: [],
    activeCategory: 'all',
    searchQuery: '',
    searchText: new Map(),
    searchRequests: new Map(),

    async readData(file) {
        const response = await fetch(this.dataUrl(file));
        if (!response.ok) throw new Error(`Failed to load ${file}: ${response.status}`);
        return response.json();
    },

    fullList() {
        this.fullListRequest ||= this.readData('guides-list.json').catch(error => {
            this.fullListRequest = null;
            throw error;
        });
        return this.fullListRequest;
    },

    loadSearchData(lang = this.currentLang) {
        if (!this.searchRequests.has(lang)) {
            const load = this.readData(`search-${lang}.json`).catch(async () => {
                const rows = await this.fullList();
                return Object.fromEntries(rows.map(row => [row.id, row.searchContent?.[lang] || row.searchContent?.[lang === 'es' ? 'en' : 'kr'] || '']));
            }).then(text => this.searchText.set(lang, text)).catch(error => {
                this.searchRequests.delete(lang);
                throw error;
            });
            this.searchRequests.set(lang, load);
        }
        return this.searchRequests.get(lang);
    },

    dataUrl(file) {
        const hash = window.guideAssetHashes?.[file];
        return `${this.basePath}/${file}${hash ? '?h=' + hash : ''}`;
    },
    isComposing: false,
    currentView: 'list',
    currentGuideId: null,

    // Pagination state
    currentPage: 1,
    itemsPerPage: 10,

    /**
     * Initialize the guides system
     */
    init() {
        this.normalizeLegacyDetailPath();
        this.detectLanguage();
        this.setupLanguageListener();
    },

    /**
     * Resolve text through integrated i18n service
     */
    getI18nText(key, fallback = '') {
        try {
            if (typeof window.t === 'function') {
                return window.t(key, fallback);
            }
        } catch (_) { }

        try {
            if (window.I18nService && typeof window.I18nService.t === 'function') {
                return window.I18nService.t(key, fallback);
            }
        } catch (_) { }

        return fallback || key;
    },

    /**
     * Replace token values in i18n strings
     */
    formatTemplate(template, value) {
        const safeTemplate = String(template || '');
        return safeTemplate.replace(/\{value\}/g, String(value));
    },

    /**
     * Normalize language value to supported set
     */
    normalizeLang(lang) {
        const supported = ['kr', 'en', 'jp', 'cn', 'es'];
        const normalized = String(lang || '').toLowerCase();
        return supported.includes(normalized) ? normalized : 'kr';
    },

    /**
     * Get language from SEO path if present
     */
    getPathLang() {
        const pathMatch = String(window.location.pathname || '').match(/^\/(kr|en|jp|cn|es)(\/|$)/i);
        return pathMatch ? pathMatch[1].toLowerCase() : '';
    },

    /**
     * Normalize legacy detail URLs to canonical path-based URLs
     */
    normalizeLegacyDetailPath() {
        const sanitizeGuideId = (value) => String(value || '').trim().replace(/[^A-Za-z0-9_-]/g, '');
        const params = new URLSearchParams(window.location.search || '');
        const path = String(window.location.pathname || '/');
        const lowerPath = path.toLowerCase();
        const supported = ['kr', 'en', 'jp', 'cn', 'es'];

        const pathLang = this.getPathLang();
        const queryLang = String(params.get('lang') || '').toLowerCase();
        const effectiveLang = pathLang || (supported.includes(queryLang) ? queryLang : '');

        const isLegacyView = /^\/article\/view\/?$/.test(lowerPath);
        const legacyDetailMatch = path.match(/^\/article\/([^\/?#]+)\/?$/i);
        const canonicalDetailMatch = path.match(/^\/(kr|en|jp|cn|es)\/article\/([^\/?#]+)\/?$/i);

        if (isLegacyView && effectiveLang) {
            const queryGuideId = sanitizeGuideId(params.get('id'));
            if (queryGuideId) {
                window.__SEO_PATH_LANG__ = effectiveLang;
                params.delete('id');
                params.delete('lang');
                params.delete('v');
                const query = params.toString();
                window.location.replace(`/${effectiveLang}/article/${queryGuideId}/${query ? `?${query}` : ''}`);
                return;
            }
        }

        if (legacyDetailMatch && effectiveLang) {
            const legacyGuideId = sanitizeGuideId(legacyDetailMatch[1]);
            if (legacyGuideId && legacyGuideId.toLowerCase() !== 'view') {
                window.__SEO_PATH_LANG__ = effectiveLang;
                params.delete('lang');
                params.delete('v');
                const query = params.toString();
                window.location.replace(`/${effectiveLang}/article/${legacyGuideId}/${query ? `?${query}` : ''}`);
                return;
            }
        }

        if (canonicalDetailMatch) {
            window.__SEO_PATH_LANG__ = canonicalDetailMatch[1].toLowerCase();
            const before = params.toString();
            params.delete('lang');
            params.delete('id');
            params.delete('v');
            const after = params.toString();
            if (before !== after) {
                history.replaceState(null, '', `${path}${after ? `?${after}` : ''}`);
            }
        }
    },

    /**
     * Detect current language from i18n service or URL/storage fallback
     */
    detectLanguage() {
        const supported = ['kr', 'en', 'jp', 'cn', 'es'];
        const pathLang = this.getPathLang();
        if (supported.includes(pathLang)) {
            this.currentLang = pathLang;
            return;
        }

        try {
            if (typeof window.getCurrentLang === 'function') {
                const lang = window.getCurrentLang();
                if (supported.includes(lang)) {
                    this.currentLang = lang;
                    return;
                }
            }
        } catch (_) { }

        try {
            if (window.I18nService && typeof window.I18nService.getCurrentLanguage === 'function') {
                const lang = window.I18nService.getCurrentLanguage();
                if (supported.includes(lang)) {
                    this.currentLang = lang;
                    return;
                }
            }
        } catch (_) { }

        const urlParams = new URLSearchParams(window.location.search);
        const urlLang = String(urlParams.get('lang') || '').toLowerCase();
        if (urlLang && supported.includes(urlLang)) {
            this.currentLang = urlLang;
            return;
        }

        const storedLang = localStorage.getItem('preferredLanguage');
        this.currentLang = supported.includes(storedLang) ? storedLang : 'kr';
    },

    /**
     * Handle language change
     */
    handleLanguageChange(newLang) {
        if (!newLang || this.currentLang === newLang) return;
        this.currentLang = newLang;
        this.currentPage = 1; // Reset to page 1 on language change
        this.refresh();
    },

    /**
     * Listen for language changes
     */
    setupLanguageListener() {
        if (window.I18nService && typeof window.I18nService.onLanguageChange === 'function') {
            window.I18nService.onLanguageChange((oldLang, newLang) => {
                this.handleLanguageChange(newLang);
            });
        }

        // Backward compatibility with legacy events
        document.addEventListener('languageChanged', (e) => {
            this.handleLanguageChange(e?.detail?.lang);
        });
    },

    /**
     * Refresh current view
     */
    refresh() {
        if (this.currentView === 'list') {
            this.renderList();
            return;
        }

        if (this.currentView === 'single' && this.currentGuideId) {
            this.loadGuide(this.currentGuideId);
        }
    },

    /**
     * Load categories
     */
    async loadCategories() {
        try {
            const response = await fetch(this.dataUrl('categories.json'));
            if (response.ok) {
                this.categories = await response.json();
            }
        } catch (e) {
            console.warn('Could not load categories:', e);
        }
    },

    /**
     * Get category label by id
     */
    getCategoryLabel(categoryId, lang) {
        const cat = this.categories.find((entry) => entry.id === categoryId);
        if (cat) return cat.labels[lang] || cat.labels.kr || categoryId;
        return categoryId || '';
    },

    /**
     * Load the guides list
     */
    async loadList() {
        this.currentView = 'list';
        const container = document.getElementById('guides-container');
        if (!container) return;

        container.innerHTML = `<div class="guides-loading">${this.getI18nText('loadingGuides', 'Loading guides...')}</div>`;

        try {
            this.searchQuery = new URLSearchParams(location.search).get('q') || this.searchQuery;
            const loadCards = async () => {
                this.list = await this.readData('home-guides.json').catch(() => this.fullList());
            };
            await Promise.all([this.loadCategories(), loadCards(), this.searchQuery ? this.loadSearchData() : null]);
            this.currentPage = 1; // Reset pagination on initial load
            this.renderList();
            requestAnimationFrame(() => requestAnimationFrame(() => this.loadSearchData().catch(() => {})));
        } catch (error) {
            console.error('Error loading guides:', error);
            container.innerHTML = `
                <div class="guides-empty">
                    <div class="guides-empty-icon">📄</div>
                    <div class="guides-empty-text">${this.getI18nText('noGuidesYet', 'No guides available yet')}</div>
                </div>
            `;
        } finally {
            window.LufelPageEntrance?.finish();
        }
    },

    /**
     * Render the guides list with search + category filter
     */
    renderList() {
        const container = document.getElementById('guides-container');
        if (!container) return;

        const lang = this.currentLang;
        this.updateMeta();
        this.updateLanguageTexts();

        const searchPlaceholder = this.getI18nText('searchPlaceholder', 'Search...');
        const allLabel = this.getI18nText('filterAll', 'All');

        let html = `
            <div class="guides-search">
                <input type="text" data-lufel-search class="guides-search-input" id="guides-search-input"
                       placeholder="${searchPlaceholder}"
                       value="">
            </div>
            <div class="guides-category-tabs" id="guides-category-tabs">
                <button class="guides-tab${this.activeCategory === 'all' ? ' active' : ''}" data-cat="all">
                    ${allLabel}
                </button>
                ${this.categories.map((cat) => `
                    <button class="guides-tab${this.activeCategory === cat.id ? ' active' : ''}" data-cat="${cat.id}">
                        ${cat.labels[lang] || cat.labels.kr}
                    </button>
                `).join('')}
            </div>
        `;

        html += '<div class="guides-results"></div>'; // Empty container, populated below

        container.innerHTML = html;

        // Render the grid and pagination elements inside guides-results
        this.updateFilteredList();

        const searchInput = document.getElementById('guides-search-input');
        if (searchInput) {
            searchInput.value = this.searchQuery;
            searchInput.addEventListener('keydown', event => {
                if (event.key === 'Enter' && !event.isComposing && this.searchQuery && !this.searchText.has(this.currentLang)) {
                    this.updateFilteredList();
                }
            });
            searchInput.addEventListener('compositionstart', () => {
                this.isComposing = true;
            });
            searchInput.addEventListener('compositionend', (e) => {
                this.isComposing = false;
                this.searchQuery = e.target.value;
                this.currentPage = 1; // Reset to page 1 on new search
                this.updateFilteredList();
            });
            searchInput.addEventListener('input', (e) => {
                if (this.isComposing) return;
                this.searchQuery = e.target.value;
                this.currentPage = 1; // Reset to page 1 on new search
                this.updateFilteredList();
            });
        }

        container.querySelectorAll('.guides-tab').forEach((btn) => {
            btn.addEventListener('click', () => {
                this.activeCategory = btn.dataset.cat;
                this.currentPage = 1; // Reset to page 1 on category change
                this.renderList();
            });
        });
    },

    /**
     * Update only the grid area (used by search to avoid destroying input)
     */
    updateFilteredList() {
        const container = document.getElementById('guides-container');
        if (!container) return;

        const lang = this.currentLang;
        const gridContainer = container.querySelector('.guides-results');
        if (!gridContainer) return;

        if (this.searchQuery && !this.searchText.has(lang)) {
            if (gridContainer.getAttribute('aria-busy') === 'true') return;
            if (!gridContainer.children.length) gridContainer.textContent = this.getI18nText('loadingGuides', 'Loading guides...');
            gridContainer.setAttribute('aria-busy', 'true');
            this.loadSearchData(lang).then(() => {
                gridContainer.removeAttribute('aria-busy');
                this.updateFilteredList();
            }).catch(error => {
                gridContainer.removeAttribute('aria-busy');
                console.warn('Guide search unavailable:', error);
                if (this.searchQuery && !this.searchText.has(lang)) {
                    const retry = document.createElement('button');
                    retry.type = 'button';
                    retry.className = 'guides-page-btn';
                    retry.textContent = this.getI18nText('searchRetry', 'Search unavailable. Try again');
                    retry.addEventListener('click', () => this.updateFilteredList(), { once: true });
                    gridContainer.replaceChildren(retry);
                }
            });
            return;
        }
        gridContainer.removeAttribute('aria-busy');
        this.renderGridAndPagination(gridContainer, this.getFilteredList(lang), lang);
    },

    /**
     * Renders the items for the current page and the pagination controls
     */
    renderGridAndPagination(gridContainer, filteredList, lang) {
        if (filteredList.length === 0) {
            gridContainer.innerHTML = `
                <div class="guides-empty" style="margin-top:var(--guide-space-lg)">
                    <div class="guides-empty-text">${this.getI18nText('noResults', 'No results found')}</div>
                </div>
            `;
            return;
        }

        const totalPages = Math.ceil(filteredList.length / this.itemsPerPage);

        // Safety check if current page exceeds total pages
        if (this.currentPage > totalPages) {
            this.currentPage = totalPages;
        }

        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        const pagedData = filteredList.slice(startIndex, endIndex);

        let html = `
            <div class="guides-grid">
                ${pagedData.map((guide) => this.renderCard(guide, lang)).join('')}
            </div>
        `;

        if (totalPages > 1) {
            html += this.renderPagination(totalPages);
        }

        gridContainer.innerHTML = html;

        // Card clicks
        gridContainer.querySelectorAll('.guide-card').forEach((card) => {
            card.addEventListener('click', (e) => {
                e.preventDefault();
                window.location.href = card.getAttribute('href');
            });
        });

        // Pagination clicks
        gridContainer.querySelectorAll('.guides-page-btn').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                const page = parseInt(e.currentTarget.dataset.page);
                if (!isNaN(page) && page !== this.currentPage && page >= 1 && page <= totalPages) {
                    this.currentPage = page;
                    this.updateFilteredList();
                    // Scroll to top of list container
                    const container = document.getElementById('guides-container');
                    if (container) {
                        const topPos = container.getBoundingClientRect().top + window.scrollY - 100;
                        window.scrollTo({ top: topPos, behavior: 'smooth' });
                    }
                }
            });
        });

        this.setupGifThumbnails(gridContainer);
    },

    /**
     * Build the pagination HTML
     */
    renderPagination(totalPages) {
        if (totalPages <= 1) return '';

        let buttons = '';

        // Prev Button
        const prevDisabled = this.currentPage === 1 ? 'disabled' : '';
        buttons += `
            <button class="guides-page-btn guides-page-nav" data-page="${this.currentPage - 1}" ${prevDisabled}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M15 18l-6-6 6-6"/>
                </svg>
            </button>
        `;

        // Page Numbers Logic
        const maxPagesToShow = 5;
        let startPage = Math.max(1, this.currentPage - Math.floor(maxPagesToShow / 2));
        let endPage = startPage + maxPagesToShow - 1;

        if (endPage > totalPages) {
            endPage = totalPages;
            startPage = Math.max(1, endPage - maxPagesToShow + 1);
        }

        if (startPage > 1) {
            buttons += `<button class="guides-page-btn" data-page="1">1</button>`;
            if (startPage > 2) {
                buttons += `<span class="guides-page-dots">...</span>`;
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            const activeClass = i === this.currentPage ? ' active' : '';
            buttons += `<button class="guides-page-btn${activeClass}" data-page="${i}">${i}</button>`;
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                buttons += `<span class="guides-page-dots">...</span>`;
            }
            buttons += `<button class="guides-page-btn" data-page="${totalPages}">${totalPages}</button>`;
        }

        // Next Button
        const nextDisabled = this.currentPage === totalPages ? 'disabled' : '';
        buttons += `
            <button class="guides-page-btn guides-page-nav" data-page="${this.currentPage + 1}" ${nextDisabled}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 18l6-6-6-6"/>
                </svg>
            </button>
        `;

        return `
            <div class="guides-pagination">
                ${buttons}
            </div>
        `;
    },

    /**
     * Get filtered and sorted list
     */
    getFilteredList(lang) {
        let filtered = this.list.filter(guide => !guide.published_languages || guide.published_languages.includes(lang));

        if (this.activeCategory !== 'all') {
            filtered = filtered.filter((guide) => guide.category === this.activeCategory);
        }

        if (this.searchQuery) {
            const query = this.searchQuery.toLowerCase();
            filtered = filtered.filter((guide) => {
                const title = (guide.titles?.[lang] || guide.titles?.[lang === 'es' ? 'en' : 'kr'] || '').toLowerCase();
                const searchContent = (this.searchText.get(lang)?.[guide.id] || '').toLowerCase();
                return title.includes(query) || searchContent.includes(query);
            });
        }

        filtered.sort((a, b) => {
            const aNotice = a.category === 'notice' ? 0 : 1;
            const bNotice = b.category === 'notice' ? 0 : 1;
            if (aNotice !== bNotice) return aNotice - bNotice;
            return new Date(b.date) - new Date(a.date);
        });
        return filtered;
    },

    /**
     * Get the URL for a guide
     */
    getGuideUrl(guide, lang) {
        const safeLang = this.normalizeLang(lang);
        const guideId = encodeURIComponent(String(guide?.id || '').trim());

        if (!guideId) {
            return `/${safeLang}/article/`;
        }

        if (guide.hasPage !== false) {
            const spanishBody = guide.published_languages?.includes('es') ?? guide.spanishBody;
            return `/${safeLang === 'es' && !spanishBody ? 'en' : safeLang}/article/${guideId}/`;
        }
        return `/article/view/?id=${guideId}`;
    },

    /**
     * Get optimized thumbnail URL
     */
    getOptimizedThumbnail(url, width) {
        if (!url) return '';
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            return url;
        }

        let fullUrl = url;
        if (url.startsWith('/')) {
            fullUrl = window.location.origin + url;
        }

        return `//wsrv.nl/?url=${encodeURIComponent(fullUrl)}&w=${width}&output=webp`;
    },

    /**
     * Render a single guide card
     */
    renderCard(guide, lang) {
        const untitled = this.getI18nText('untitled', 'Untitled');
        const title = guide.titles?.[lang] || guide.titles?.[lang === 'es' ? 'en' : 'kr'] || guide.title || untitled;
        const excerpt = guide.excerpts?.[lang] || guide.excerpts?.[lang === 'es' ? 'en' : 'kr'] || '';
        const categoryLabel = this.getCategoryLabel(guide.category, lang);
        const catClass = guide.category ? ` cat-${guide.category}` : '';
        const date = this.formatDate(guide.date, lang);
        const thumbnail = guide.thumbnail || '';
        const url = this.getGuideUrl(guide, lang);

        let thumbHtml = '';
        if (thumbnail) {
            const optimizedThumb = this.getOptimizedThumbnail(thumbnail, 300);
            const isGif = thumbnail.toLowerCase().endsWith('.gif');
            const dataAttrs = isGif ? ` data-gif="${thumbnail}" data-static="${optimizedThumb}"` : '';
            thumbHtml = `<img class="guide-card-thumbnail" src="${optimizedThumb}" alt="${title}"${dataAttrs} loading="lazy">`;
        }

        return `
            <a class="guide-card" data-id="${guide.id}" href="${url}">
                ${thumbHtml}
                <div class="guide-card-content">
                    <span class="guide-card-category${catClass}">${categoryLabel}</span>
                    <h3 class="guide-card-title">${title}</h3>
                    ${excerpt ? `<p class="guide-card-excerpt">${excerpt}</p>` : ''}
                    <div class="guide-card-meta">
                        <span class="guide-card-date">${date}</span>
                        ${lang === 'es' && !guide.published_languages && !guide.spanishBody ? '<span>En inglés</span>' : ''}
                        ${guide.author ? `<span class="guide-card-author">${guide.author}</span>` : ''}
                    </div>
                </div>
            </a>
        `;
    },

    /**
     * Setup GIF hover effects using pre-calculated paths
     */
    setupGifThumbnails(container) {
        container.querySelectorAll('.guide-card-thumbnail[data-gif]').forEach((img) => {
            const card = img.closest('.guide-card');
            if (!card) return;

            card.addEventListener('mouseenter', () => {
                img.src = img.getAttribute('data-gif');
            });
            card.addEventListener('mouseleave', () => {
                img.src = img.getAttribute('data-static');
            });
        });
    },

    /**
     * Load a single guide
     */
    async loadGuide(id) {
        this.currentView = 'single';
        this.currentGuideId = id;

        const container = document.getElementById('guide-view-container');
        if (!container) return;

        container.innerHTML = `<div class="guides-loading">${this.getI18nText('loadingGuide', 'Loading guide...')}</div>`;

        try {
            await this.loadCategories();

            const response = await fetch(`${this.basePath}/posts/${id}.json?v=${Date.now()}`);
            if (!response.ok) throw new Error('Failed to load guide');

            const guide = await response.json();
            this.renderGuide(guide);
        } catch (error) {
            console.error('Error loading guide:', error);
            container.innerHTML = `
                <div class="guides-empty">
                    <div class="guides-empty-icon">404</div>
                    <div class="guides-empty-text">${this.getI18nText('guideNotFound', 'Guide not found')}</div>
                </div>
            `;
        } finally {
            window.LufelPageEntrance?.finish();
        }
    },

    /**
     * Render a single guide
     */
    renderGuide(guide) {
        const container = document.getElementById('guide-view-container');
        if (!container) return;

        const lang = this.currentLang;
        const untitled = this.getI18nText('untitled', 'Untitled');
        const title = guide.titles?.[lang] || guide.titles?.[lang === 'es' ? 'en' : 'kr'] || guide.title || untitled;
        const content = guide.contents?.[lang] || guide.contents?.[lang === 'es' ? 'en' : 'kr'] || '';
        const categoryLabel = this.getCategoryLabel(guide.category, lang);
        const date = this.formatDate(guide.date, lang);
        const author = guide.author || '';
        let thumbnail = guide.thumbnail || '';

        if (thumbnail) {
            const tmp = document.createElement('div');
            tmp.innerHTML = content;
            const firstImg = tmp.querySelector('img');
            if (firstImg) {
                const firstSrc = firstImg.getAttribute('src') || '';
                if (firstSrc && (firstSrc === thumbnail || firstSrc.endsWith(thumbnail) || thumbnail.endsWith(firstSrc))) {
                    thumbnail = '';
                }
            }
        }

        this.updateMeta();

        const { tocHtml, contentWithAnchors } = this.buildToc(content);

        const backToList = this.getI18nText('backToList', 'Back to list');
        const listUrl = `/${this.normalizeLang(lang)}/article/`;
        const html = `
            <a class="guide-back" href="${listUrl}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M19 12H5M12 19l-7-7 7-7"/>
                </svg>
                <span>${backToList}</span>
            </a>

            <article class="guide-article section-card-cut">
                <header class="guide-header">
                    <span class="guide-category${guide.category ? ` cat-${guide.category}` : ''}">${categoryLabel}</span>
                    <h1 class="guide-title">${title}</h1>
                    <div class="guide-meta">
                        <span class="guide-meta-item">${date}</span>
                        ${author ? `<span class="guide-meta-item">${author}</span>` : ''}
                    </div>
                    <div class="nitro-ad-container nitro-ad-container--leaderboard nitro-ad-container--guide-meta nitro-ad-container--with-placeholder">
                        <div class="nitro-ad-slot-frame">
                            <div id="guide-meta-banner" class="nitro-ad-slot" data-nitro-ad data-nitro-format="leaderboard"></div>
                            <div class="nitro-ad-placeholder" data-nitro-ad-placeholder aria-hidden="true">
                                <span data-i18n="footer.advertisement">${lang === 'es' ? 'Publicidad' : 'Advertisement'}</span>
                            </div>
                        </div>
                    </div>
                    ${thumbnail ? `<img class="guide-thumbnail" src="${thumbnail}" alt="${title}">` : ''}
                    ${tocHtml}
                </header>

                <div id="guide-article-content" class="guide-content" data-nitro-ad data-nitro-format="article">
                    ${contentWithAnchors}
                </div>
            </article>
        `;

        container.innerHTML = html;
        window.LufelBehavior?.article(container.querySelector('.guide-article'), guide.id);
        window.LufelNitroAds?.initializePlacements?.();
        this.updateLanguageTexts();
    },

    /**
     * Build Table of Contents from h1 elements in content
     */
    buildToc(content) {
        const tmp = document.createElement('div');
        tmp.innerHTML = content;

        const h1s = tmp.querySelectorAll('h1');
        if (h1s.length === 0) return { tocHtml: '', contentWithAnchors: content };

        const items = [];
        h1s.forEach((h1, idx) => {
            const text = h1.textContent.trim();
            const id = `guide-section-${idx}`;
            h1.setAttribute('id', id);
            items.push({ id, text });
        });

        const tocItems = items.map((item) =>
            `<li><a class="guide-toc-link" href="#${item.id}">${item.text}</a></li>`
        ).join('');

        const tocHtml = `
            <nav class="guide-toc">
                <ul class="guide-toc-list">${tocItems}</ul>
            </nav>
        `;

        return { tocHtml, contentWithAnchors: tmp.innerHTML };
    },

    /**
     * Update texts based on current language
     */
    updateLanguageTexts() {
        if (window.I18nService && typeof window.I18nService.updateDOM === 'function') {
            window.I18nService.updateDOM();
        }
    },

    /**
     * Update SEO meta tags dynamically
     */
    updateMeta() {
        const guideId = this.getGuideIdFromUrl();
        const mode = guideId ? 'detail' : 'list';
        const hint = {
            domain: 'guides',
            mode: mode,
            entityKey: guideId || null
        };

        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
            window.SeoEngine.setContextHint(hint, { rerun: true });
            return;
        }

        if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
            window.SeoEngine.run({ hint });
        }
    },

    /**
     * Format date based on language
     */
    formatDate(dateStr, lang) {
        if (!dateStr) return '';

        const date = new Date(dateStr);
        if (Number.isNaN(date.getTime())) return '';

        const now = new Date();
        const diff = Math.max(now - date, 0);
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (days === 0) {
            const hours = Math.floor(diff / (1000 * 60 * 60));
            if (hours === 0) {
                const minutes = Math.floor(diff / (1000 * 60));
                return this.formatTemplate(
                    this.getI18nText('dateMinutesAgo', '{value} min ago'),
                    minutes
                );
            }

            return this.formatTemplate(
                this.getI18nText('dateHoursAgo', '{value} hours ago'),
                hours
            );
        }

        if (days < 7) {
            return this.formatTemplate(
                this.getI18nText('dateDaysAgo', '{value} days ago'),
                days
            );
        }

        if (days < 14) {
            const weeks = Math.floor(days / 7);
            const weekKey = (lang === 'en' || lang === 'es') && weeks > 1 ? 'dateWeeksAgoPlural' : 'dateWeeksAgoSingular';
            return this.formatTemplate(
                this.getI18nText(weekKey, '{value} weeks ago'),
                weeks
            );
        }

        return this.getI18nText('oldGuideLabel', 'Lufelnet Guide');
    },

    /**
     * Get guide ID from URL
     */
    getGuideIdFromUrl() {
        const path = String(window.location.pathname || '');

        const canonicalMatch = path.match(/^\/(?:kr|en|jp|cn|es)\/article\/([^\/?#]+)\/?$/i);
        if (canonicalMatch && canonicalMatch[1]) {
            try {
                return decodeURIComponent(canonicalMatch[1]);
            } catch (_) {
                return canonicalMatch[1];
            }
        }

        const legacyDetailMatch = path.match(/^\/article\/([^\/?#]+)\/?$/i);
        if (legacyDetailMatch && legacyDetailMatch[1] && legacyDetailMatch[1].toLowerCase() !== 'view') {
            try {
                return decodeURIComponent(legacyDetailMatch[1]);
            } catch (_) {
                return legacyDetailMatch[1];
            }
        }

        const urlParams = new URLSearchParams(window.location.search);
        const id = urlParams.get('id');
        if (!id) return null;
        try {
            return decodeURIComponent(id);
        } catch (_) {
            return id;
        }
    }
};

// Auto-initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    Guides.init();
});
