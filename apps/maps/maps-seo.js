// Maps SEO bridge: pass only dynamic map path tokens to SeoEngine.
(function () {
    'use strict';

    function applyMapsSeoHint(partialHint) {
        const hint = Object.assign({ domain: 'maps' }, partialHint || {});

        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
            window.SeoEngine.setContextHint(hint, { rerun: true });
            return;
        }

        window.__SEO_CONTEXT_HINT__ = Object.assign({}, window.__SEO_CONTEXT_HINT__ || {}, hint);
        if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
            window.SeoEngine.run({ hint: hint });
        }
    }

    window.MapsSEO = {
        getCurrentLang() {
            if (window.MapsI18n && window.MapsI18n.getCurrentLanguage) {
                return window.MapsI18n.getCurrentLanguage();
            }

            const pathMatch = window.location.pathname.match(/^\/(kr|en|jp|cn|es)(\/|$)/i);
            if (pathMatch) return pathMatch[1].toLowerCase();

            const urlParams = new URLSearchParams(window.location.search);
            const urlLang = String(urlParams.get('lang') || '').toLowerCase();
            if (['kr', 'en', 'jp', 'cn', 'es'].includes(urlLang)) return urlLang;
            return 'kr';
        },

        syncDocumentMeta() {
            const lang = this.getCurrentLang();
            const locale = lang === 'es' ? 'es_ES' : lang === 'jp' ? 'ja_JP' : lang === 'en' ? 'en_US' : lang === 'cn' ? 'zh_CN' : 'ko_KR';
            const htmlLang = lang === 'es' ? 'es' : lang === 'jp' ? 'ja' : lang === 'en' ? 'en' : lang === 'cn' ? 'zh' : 'ko';
            const currentUrl = new URL(window.location.href);
            currentUrl.hash = '';
            window.__SEO_PATH_LANG__ = lang;

            document.documentElement.setAttribute('lang', htmlLang);

            let canonical = document.querySelector('link[rel="canonical"]');
            if (!canonical) {
                canonical = document.createElement('link');
                canonical.setAttribute('rel', 'canonical');
                document.head.appendChild(canonical);
            }
            canonical.setAttribute('href', currentUrl.toString());

            const upsertMeta = (selector, attr, value) => {
                let el = document.querySelector(selector);
                if (!el) {
                    el = document.createElement('meta');
                    el.setAttribute(attr, selector.includes('og:') ? selector.match(/og:[^"'\]]+/)[0] : selector.match(/twitter:[^"'\]]+/)[0]);
                    document.head.appendChild(el);
                }
                el.setAttribute('content', value);
            };

            upsertMeta('meta[property="og:url"]', 'property', currentUrl.toString());
            upsertMeta('meta[property="og:locale"]', 'property', locale);
        },

        scheduleDocumentMetaSync() {
            this.syncDocumentMeta();
            window.setTimeout(() => this.syncDocumentMeta(), 0);
            window.setTimeout(() => this.syncDocumentMeta(), 200);
        },

        getMapIdFromURL() {
            const urlParams = new URLSearchParams(window.location.search);
            return urlParams.get('map') || null;
        },

        updateURL(mapId, categoryId = null, replace = false) {
            const url = new URL(window.location.href);

            if (mapId) {
                url.searchParams.set('map', mapId);
            } else {
                url.searchParams.delete('map');
            }

            if (categoryId) {
                url.searchParams.set('category', categoryId);
            } else {
                url.searchParams.delete('category');
            }

            window.history[replace ? 'replaceState' : 'pushState']({ mapId, categoryId }, '', url.toString());
        },

        findMapById(data, mapId, categoryId = null) {
            if (!data || !data.maps) return null;

            for (const map of data.maps) {
                if (map.id === mapId) return { ...map, parentType: 'map' };

                if (map.categories) {
                    for (const category of map.categories) {
                        if (categoryId && category.id !== categoryId) continue;
                        if (category.id === mapId) {
                            return { ...category, parentMap: map, parentType: 'category' };
                        }

                        const found = this.findInSubmaps(category.submaps, mapId, map, category);
                        if (found) return found;
                    }
                }
            }
            return null;
        },

        findInSubmaps(submaps, mapId, parentMap, parentCategory, parentSubmap = null) {
            if (!submaps) return null;

            for (const submap of submaps) {
                if (submap.id === mapId) {
                    return {
                        ...submap,
                        parentMap,
                        parentCategory,
                        parentSubmap,
                        parentType: 'submap'
                    };
                }

                if (submap.submaps) {
                    const found = this.findInSubmaps(submap.submaps, mapId, parentMap, parentCategory, submap);
                    if (found) return found;
                }
            }
            return null;
        },

        getMapName(mapInfo, lang) {
            if (!mapInfo) return null;
            if (window.MapsI18n) return window.MapsI18n.getMapName(mapInfo, lang);
            const langKey = lang === 'kr' ? 'name' : `name_${lang}`;
            return mapInfo[langKey] || mapInfo.name || null;
        },

        getFullMapPath(mapInfo, lang) {
            if (!mapInfo) return [];

            const parts = [];

            if (mapInfo.parentMap) {
                const mapName = this.getMapName(mapInfo.parentMap, lang);
                if (mapName) parts.push(mapName);
            }

            if (mapInfo.parentCategory) {
                const categoryName = this.getMapName(mapInfo.parentCategory, lang);
                if (categoryName) parts.push(categoryName);
            }

            if (mapInfo.parentSubmap) {
                const parentSubmapName = this.getMapName(mapInfo.parentSubmap, lang);
                if (parentSubmapName) parts.push(parentSubmapName);
            }

            const currentName = this.getMapName(mapInfo, lang);
            if (currentName) parts.push(currentName);

            return parts;
        },

        buildPathString(mapInfo) {
            const lang = this.getCurrentLang();
            const rawParts = this.getFullMapPath(mapInfo, lang);
            const normalized = [];

            rawParts.forEach((part) => {
                const value = String(part || '').trim();
                if (!value) return;
                if (normalized.length > 0 && normalized[normalized.length - 1] === value) return;
                normalized.push(value);
            });

            return normalized.join(' > ');
        },

        syncSeo(mapInfo, mapId) {
            this.scheduleDocumentMetaSync();
            const path = this.buildPathString(mapInfo);
            if (path) {
                applyMapsSeoHint({
                    mode: 'detail',
                    entityKey: String(mapId || ''),
                    templateVars: { path: path }
                });
                this.scheduleDocumentMetaSync();
                return;
            }

            applyMapsSeoHint({
                mode: 'list',
                entityKey: '',
                templateVars: null
            });
            this.scheduleDocumentMetaSync();
        },

        onMapSelected(mapId, categoryId = null, updateHistory = true) {
            if (updateHistory) this.updateURL(mapId, categoryId);

            const mapsListData = window.MapsCore?.getMapsListData();
            if (!mapsListData) {
                this.syncSeo(null, '');
                return;
            }

            const mapInfo = this.findMapById(mapsListData, mapId, categoryId);
            this.syncSeo(mapInfo, mapId);
        },

        async loadMapFromURL() {
            const mapId = this.getMapIdFromURL();
            if (!mapId) {
                this.syncSeo(null, '');
                return false;
            }

            let attempts = 0;
            while (!window.MapsCore?.getMapsListData() && attempts < 50) {
                await new Promise((resolve) => setTimeout(resolve, 100));
                attempts++;
            }

            const mapsListData = window.MapsCore?.getMapsListData();
            if (!mapsListData) {
                this.syncSeo(null, '');
                return false;
            }

            const categoryId = new URLSearchParams(window.location.search).get('category');
            let mapInfo = this.findMapById(mapsListData, mapId, categoryId);
            if (!mapInfo) {
                this.syncSeo(null, '');
                return false;
            }

            // Group links open their first selectable floor, exactly like the map list.
            if ((mapInfo.categories?.length || mapInfo.submaps?.length) && !window.MapSelectPanel.getFileForLang(mapInfo, this.getCurrentLang())?.length) {
                const category = mapInfo.parentCategory || mapInfo.categories?.[0] || mapInfo;
                let floor = mapInfo.categories?.length ? category : mapInfo;
                while (floor?.submaps?.length) floor = floor.submaps[0];
                if (!floor || !window.MapSelectPanel.getFileForLang(floor, this.getCurrentLang())?.length) return false;
                mapInfo = this.findMapById(mapsListData, floor.id, category.id);
                if (!mapInfo) return false;
                this.updateURL(floor.id, category.id, true);
            }
            return window.MapSelectPanel.selectMapFromURL(mapInfo);
        },

        init() {
            window.addEventListener('popstate', () => {
                this.loadMapFromURL();
            });

            this.syncSeo(null, '');
        }
    };

    window.MapsSEO.init();
})();
