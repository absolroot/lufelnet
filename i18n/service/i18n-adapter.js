/**
 * Global i18n Adapter
 * 
 * 기존 코드가 새로운 통합 i18n 서비스를 사용할 수 있도록 전역 어댑터를 제공합니다.
 * 모든 페이지에서 재사용 가능하도록 설계되었습니다.
 */

(function () {
    'use strict';

    // Wait for I18nService to be available
    const waitForI18nService = () => {
        return new Promise((resolve) => {
            if (window.I18nService) {
                resolve(window.I18nService);
            } else {
                const checkInterval = setInterval(() => {
                    if (window.I18nService) {
                        clearInterval(checkInterval);
                        resolve(window.I18nService);
                    }
                }, 50);

                setTimeout(() => {
                    clearInterval(checkInterval);
                    console.error('[i18n-adapter] Failed to load I18nService');
                    resolve(null);
                }, 5000);
            }
        });
    };

    // Build I18N object from i18n service cache
    const buildI18NObject = (i18nService, lang, pageName) => {
        const cache = i18nService.cache[lang];
        if (!cache) return {};

        const result = { ...cache.common };

        // Add page-specific translations
        if (pageName && cache.pages && cache.pages[pageName]) {
            Object.assign(result, cache.pages[pageName]);
        }

        // Flatten nested objects for backward compatibility
        // Example: tooltips.ticket -> tooltipTicket
        const flattened = {};
        for (const [key, value] of Object.entries(result)) {
            if (typeof value === 'object' && value !== null && !Array.isArray(value) && key !== 'mustReadContent') {
                // Remove trailing 's' for plural keys (tooltips -> tooltip)
                const singularKey = key.endsWith('s') ? key.slice(0, -1) : key;

                for (const [nestedKey, nestedValue] of Object.entries(value)) {
                    const flatKey = singularKey + nestedKey.charAt(0).toUpperCase() + nestedKey.slice(1);
                    flattened[flatKey] = nestedValue;
                }
            }
        }

        return { ...result, ...flattened };
    };

    // Build MUST_READ_CONTENT object
    const buildMustReadContent = (i18nService, lang, pageName) => {
        if (!pageName) return '';
        const cache = i18nService.cache[lang];
        return cache?.pages?.[pageName]?.mustReadContent || '';
    };

    // Initialize i18n adapter for a specific page
    window.initPageI18n = async function (pageName = null, options = {}) {
        const i18nService = await waitForI18nService();

        if (!i18nService) {
            console.error('[i18n-adapter] I18nService not available');
            window.I18N = { kr: {}, en: {}, jp: {}, cn: {} };
            window.MUST_READ_CONTENT = { kr: '', en: '', jp: '', cn: '' };
            // Fallback t function
            window.t = (key, defaultValue) => defaultValue || key;
            document.documentElement.classList.remove('i18n-loading');
            return false;
        }

        // init selects the language synchronously, then fetches its dictionaries.
        const initialization = i18nService.init(pageName);
        const activeLanguage = i18nService.getCurrentLanguage();

        // 기존 페이지는 호환성을 위해 전 언어를 미리 로드한다.
        // 선택 적용 페이지는 현재 언어와 KR 폴백만 준비하고 나머지는 전환 시 로드한다.
        const preloadLanguages = options.preloadLanguages === 'active-and-kr'
            ? Array.from(new Set(['kr', activeLanguage]))
            : ['kr', 'en', 'jp', 'cn'];
        const loads = [initialization];
        for (const lang of preloadLanguages) {
            // Keep the existing retry for an active/fallback dictionary that failed during init.
            loads.push(lang === activeLanguage || lang === i18nService.fallbackLanguage
                ? initialization.then(() => i18nService.loadCommonTranslations(lang))
                : i18nService.loadCommonTranslations(lang));
            if (pageName) {
                loads.push(lang === activeLanguage
                    ? initialization.then(() => i18nService.loadPageTranslations(pageName, lang))
                    : i18nService.loadPageTranslations(pageName, lang));
            }
        }
        await Promise.all(loads);

        // Build I18N object compatible with existing code
        window.I18N = {
            kr: buildI18NObject(i18nService, 'kr', pageName),
            en: buildI18NObject(i18nService, 'en', pageName),
            jp: buildI18NObject(i18nService, 'jp', pageName),
            cn: buildI18NObject(i18nService, 'cn', pageName)
        };

        // Build MUST_READ_CONTENT
        window.MUST_READ_CONTENT = {
            kr: buildMustReadContent(i18nService, 'kr', pageName),
            en: buildMustReadContent(i18nService, 'en', pageName),
            jp: buildMustReadContent(i18nService, 'jp', pageName),
            cn: buildMustReadContent(i18nService, 'cn', pageName)
        };

        if (window.__LUFEL_SPANISH_PAGE__) {
            window.I18N.es = buildI18NObject(i18nService, 'es', pageName);
            window.MUST_READ_CONTENT.es = buildMustReadContent(i18nService, 'es', pageName);
        }

        // === 함수형 API (권장) ===
        // 모든 페이지에서 일관되게 사용할 수 있는 전역 함수
        window.t = (key, defaultValue) => {
            const currentLang = i18nService.getCurrentLanguage();

            // 1. 플랫화된 I18N 객체에서 먼저 검색 (하위 호환성)
            if (window.I18N && window.I18N[currentLang] && window.I18N[currentLang][key] !== undefined) {
                return window.I18N[currentLang][key];
            }

            // 2. i18nService에서 검색 (중첩 키 지원)
            return i18nService.t(key, defaultValue);
        };
        window.getCurrentLang = () => i18nService.getCurrentLanguage();
        window.setLang = async (lang) => {
            await i18nService.setLanguage(lang);

            // Rebuild I18N objects for legacy compatibility
            window.I18N.kr = buildI18NObject(i18nService, 'kr', pageName);
            window.I18N.en = buildI18NObject(i18nService, 'en', pageName);
            window.I18N.jp = buildI18NObject(i18nService, 'jp', pageName);
            window.I18N.cn = buildI18NObject(i18nService, 'cn', pageName);

            window.MUST_READ_CONTENT.kr = buildMustReadContent(i18nService, 'kr', pageName);
            window.MUST_READ_CONTENT.en = buildMustReadContent(i18nService, 'en', pageName);
            window.MUST_READ_CONTENT.jp = buildMustReadContent(i18nService, 'jp', pageName);
            window.MUST_READ_CONTENT.cn = buildMustReadContent(i18nService, 'cn', pageName);
        };

        // Legacy helper functions (deprecated, use t() instead)
        window.getCurrentI18nLanguage = () => i18nService.getCurrentLanguage();
        window.translateI18n = (key, defaultValue) => i18nService.t(key, defaultValue);
        window.setI18nLanguage = window.setLang;  // Alias

        window.__I18nService__ = i18nService;

        // Update DOM elements with data-i18n attributes
        if (i18nService.updateDOM) {
            i18nService.updateDOM();
        }

        // Remove loading state to prevent FOUC (Flash of Untranslated Content)
        document.documentElement.classList.remove('i18n-loading');

        if (options.preloadLanguages === 'active-and-kr') {
            window.LufelPageLifecycle?.afterFirstRender(async () => {
                for (const lang of ['en', 'jp', 'cn']) {
                    if (preloadLanguages.includes(lang)) continue;
                    await Promise.all([
                        i18nService.loadCommonTranslations(lang),
                        pageName && i18nService.loadPageTranslations(pageName, lang)
                    ]);
                    window.I18N[lang] = buildI18NObject(i18nService, lang, pageName);
                    window.MUST_READ_CONTENT[lang] = buildMustReadContent(i18nService, lang, pageName);
                }
            });
        }
        return true;
    };

})();
