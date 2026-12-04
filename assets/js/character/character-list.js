(function () {
    'use strict';

    const sources = document.currentScript?.dataset || {};
    const requests = new Map();

    async function fetchList(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const text = await response.text();
        try {
            const win = (new Function('window', `${text}\n; return window;`))({});
            if (!win.characterList) throw new Error('Missing character list');
            return win.characterList;
        } catch (error) {
            const match = text.match(/const characterList\s*=\s*({[\s\S]*?});/);
            if (!match) throw error;
            return new Function('return ' + match[1])();
        }
    }

    const CharacterListLoader = {
        getLang() {
            if (window.__LUFEL_SPANISH_PAGE__) return window.__LUFEL_SPANISH_PAGE__.dataLanguage;
            try {
                return (typeof getCurrentLanguage === 'function')
                    ? getCurrentLanguage()
                    : (I18NUtils && I18NUtils.getCurrentLanguageSafe
                        ? I18NUtils.getCurrentLanguageSafe()
                        : 'kr');
            } catch (_) {
                return 'kr';
            }
        },
        // Load language character list in an isolated sandbox.
        async loadFor(lang) {
            const l = lang || this.getLang();
            if (l === 'kr') {
                const globalList =
                    (typeof characterList !== 'undefined' && characterList) ||
                    (typeof window !== 'undefined' && window.characterList) ||
                    { mainParty: [], supportParty: [] };
                return { characterList: globalList };
            }

            const globalRoster = l === 'en' || l === 'jp' || l === 'es';
            const dataPath = globalRoster ? '/data/character_info_glb.js' : '/data/character_info.js';
            const url = (globalRoster ? sources.globalSrc : sources.krSrc) || `${BASE_URL}${dataPath}?v=${APP_VERSION}`;

            try {
                if (!requests.has(url)) {
                    requests.set(url, fetchList(url).catch(error => {
                        requests.delete(url);
                        throw error;
                    }));
                }
                const list = await requests.get(url);
                return {
                    characterList: {
                        ...list,
                        mainParty: [...(list.mainParty || [])],
                        supportParty: [...(list.supportParty || [])]
                    }
                };
            } catch (_) {
                return { characterList: { mainParty: [], supportParty: [] } };
            }
        },
        getSpoilerState(showSpoiler) {
            if (typeof showSpoiler === 'boolean') return showSpoiler;
            try {
                if (typeof window !== 'undefined' && window.SpoilerState && typeof window.SpoilerState.get === 'function') {
                    return !!window.SpoilerState.get();
                }
            } catch (_) { }
            try {
                return localStorage.getItem('spoilerToggle') === 'true';
            } catch (_) {
                return false;
            }
        },
        async getVisibleNames(showSpoiler) {
            const lang = this.getLang();
            const spoilerEnabled = this.getSpoilerState(showSpoiler);

            if (spoilerEnabled) {
                const globalList =
                    (typeof characterList !== 'undefined' && characterList) ||
                    (typeof window !== 'undefined' && window.characterList) ||
                    { mainParty: [], supportParty: [] };
                return [
                    ...(globalList.mainParty || []),
                    ...(globalList.supportParty || [])
                ];
            }

            const { characterList: cl } = await this.loadFor(lang);
            return [...(cl.mainParty || []), ...(cl.supportParty || [])];
        }
    };

    window.CharacterListLoader = CharacterListLoader;
})();
