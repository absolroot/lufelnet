/**
 * Tactic Maker V2 - Data Loader
 * Ensures all required data is loaded before the app initializes
 */

export class DataLoader {
    static _dataReady = false;
    static _loadPromise = null;
    static _characterSettingPromises = new Map();
    static _natureSkillPromises = new Map();

    static TYPE_NATURE_SYNERGY = 501;
    static TYPE_NATURE_COMBAT = 502;

    static ELEMENT_TO_NATURE = {
        '물리': 'Phys',
        '총격': 'Gun',
        '화염': 'Fire',
        '빙결': 'Ice',
        '전격': 'Electric',
        '질풍': 'Wind',
        '염동': 'Psychokinesis',
        '핵열': 'Nuclear',
        '축복': 'Bless',
        '주원': 'Curse',
        '만능': 'Almighty',
        '버프': 'Support'
    };

    static NATURE_TO_ICON = {
        Phys: '물리',
        Gun: '총격',
        Fire: '화염',
        Ice: '빙결',
        Electric: '전격',
        Wind: '질풍',
        Psychokinesis: '염동',
        Nuclear: '핵열',
        Bless: '축복',
        Curse: '주원',
        Almighty: '만능',
        Support: '버프'
    };

    static NATURE_LABELS = {
        Phys: '물리',
        Gun: '총격',
        Fire: '화염',
        Ice: '빙결',
        Electric: '전격',
        Wind: '질풍',
        Psychokinesis: '염동',
        Nuclear: '핵열',
        Bless: '축복',
        Curse: '주원',
        Almighty: '만능',
        Support: '보조'
    };

    static NATURE_LABELS_BY_LANG = {
        en: {
            Phys: 'Physical',
            Gun: 'Gun',
            Fire: 'Fire',
            Ice: 'Ice',
            Electric: 'Electric',
            Wind: 'Wind',
            Psychokinesis: 'Psy',
            Nuclear: 'Nuclear',
            Bless: 'Bless',
            Curse: 'Curse',
            Almighty: 'Almighty',
            Support: 'Support'
        },
        jp: {
            Phys: '物理',
            Gun: '銃撃',
            Fire: '火炎',
            Ice: '氷結',
            Electric: '電撃',
            Wind: '疾風',
            Psychokinesis: '念動',
            Nuclear: '核熱',
            Bless: '祝福',
            Curse: '呪怨',
            Almighty: '万能',
            Support: '支援'
        },
        cn: {
            Phys: '物理',
            Gun: '枪击',
            Fire: '火焰',
            Ice: '冰冻',
            Electric: '电击',
            Wind: '疾风',
            Psychokinesis: '念动',
            Nuclear: '核热',
            Bless: '祝福',
            Curse: '咒怨',
            Almighty: '万能',
            Support: '辅助'
        }
    };

    /**
     * Ensure all required data is loaded
     * @param {Function} onProgress - Optional callback for progress updates (receives percent 15-40)
     * @returns {Promise<void>}
     */
    static async ensureData(onProgress) {
        if (this._dataReady) return;
        if (this._loadPromise) return this._loadPromise;

        this._loadPromise = new Promise((resolve) => {
            const maxAttempts = 100; // 10 seconds max
            let attempts = 0;

            const start = () => {
                const check = () => {
                    attempts++;

                    // Check required data
                    const hasCharacterData = window.characterData && Object.keys(window.characterData).length > 0;
                    const hasCharacterList = window.characterList && (
                        (window.characterList.mainParty && window.characterList.mainParty.length > 0) ||
                        (window.characterList.supportParty && window.characterList.supportParty.length > 0)
                    );

                    // Optional data (nice to have but not blocking)
                    const hasWeapons = window.matchWeapons && Object.keys(window.matchWeapons).length > 0;
                    // Persona cards now use the lightweight index. Detailed persona
                    // files are fetched only after a card is selected.
                    const hasPersonaIndex = window.personaIndex && Object.keys(window.personaIndex).length > 0;
                    const hasSkills = window.personaSkillList && Object.keys(window.personaSkillList).length > 0;
                    const hasRevelations = window.revelationData && window.revelationData.main;

                    // Calculate progress based on loaded data (15% to 40%)
                    let loadedCount = 0;
                    if (hasCharacterData) loadedCount++;
                    if (hasCharacterList) loadedCount++;
                    if (hasWeapons) loadedCount++;
                    if (hasPersonaIndex) loadedCount++;
                    if (hasSkills) loadedCount++;
                    if (hasRevelations) loadedCount++;
                    const progress = 15 + Math.floor((loadedCount / 6) * 25); // 15% to 40%
                    if (typeof onProgress === 'function') {
                        onProgress(progress);
                    }

                    // Minimum required: characterData
                    // Detailed Persona data is loaded on demand by the selector.
                    // Waiting for personaFiles here would otherwise always hit the
                    // timeout after the persona page switched to index-first loading.
                    const minimalReady = hasCharacterData;
                    const fullReady = minimalReady && hasWeapons && hasPersonaIndex && hasSkills;

                    if ((fullReady) || attempts >= maxAttempts) {
                        this._dataReady = true;

                        // Log data status
                        /* console.log('[DataLoader] Data status:', {
                            characterData: hasCharacterData,
                            characterList: hasCharacterList,
                            weapons: hasWeapons,
                            personaIndex: hasPersonaIndex,
                            skills: hasSkills,
                            revelations: hasRevelations,
                            attempts
                        });*/

                        resolve();
                        return;
                    }

                    // Retry
                    setTimeout(check, 100);
                };
                check();
            };

            if (typeof window.ensurePersonaFilesLoaded === 'function') {
                window.ensurePersonaFilesLoaded(start);
            } else {
                start();
            }
        });

        return this._loadPromise;
    }

    /**
     * Load critical data (criticalBuffData, criticalSelfData) and boss data
     */
    static loadCriticalData() {
        if (this._criticalDataLoaded) return Promise.resolve(true);
        if (this._criticalDataPromise) return this._criticalDataPromise;

        const baseUrl = window.BASE_URL || '';
        const loadScript = (file) => new Promise((resolve) => {
            const hash = window.__TACTIC_CALC_ASSET_HASHES__?.[file];
            const src = `${baseUrl}/data/kr/calc/${file}${hash ? `?h=${encodeURIComponent(hash)}` : ''}`;
            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            script.onload = () => resolve(true);
            script.onerror = () => {
                console.error('[DataLoader] Failed to load:', src);
                resolve(false);
            };
            document.head.appendChild(script);
        });

        this._criticalDataPromise = Promise.all([
            // Check if already loaded, otherwise load
            (window.criticalBuffData && window.criticalSelfData) ? Promise.resolve(true) : loadScript('critical-data.js'),
            window.bossData ? Promise.resolve(true) : loadScript('boss.js'),
            (window.penetrateData && window.defenseCalcData) ? Promise.resolve(true) : loadScript('defense-data.js'),
            (window.defenseMutuallyExclusiveRules || typeof defenseMutuallyExclusiveRules !== 'undefined')
                ? Promise.resolve(true)
                : loadScript('defense-mutually-exclusive-rules.js')
        ]).then(() => {
            // bossData is declared as const in boss.js, so we need to assign it to window
            if (typeof bossData !== 'undefined' && !window.bossData) {
                window.bossData = bossData;
            }
            // penetrateData and defenseCalcData are declared as const in defense-data.js
            if (typeof penetrateData !== 'undefined' && !window.penetrateData) {
                window.penetrateData = penetrateData;
            }
            if (typeof defenseCalcData !== 'undefined' && !window.defenseCalcData) {
                window.defenseCalcData = defenseCalcData;
            }
            if (typeof defenseMutuallyExclusiveRules !== 'undefined' && !window.defenseMutuallyExclusiveRules) {
                window.defenseMutuallyExclusiveRules = defenseMutuallyExclusiveRules;
            }
            this._criticalDataLoaded = true;
            console.log('[DataLoader] Critical/Boss/Defense data loaded:', {
                buffGroups: Object.keys(window.criticalBuffData || {}).length,
                selfGroups: Object.keys(window.criticalSelfData || {}).length,
                bosses: (window.bossData || []).length,
                penetrateGroups: Object.keys(window.penetrateData || {}).length,
                defenseGroups: Object.keys(window.defenseCalcData || {}).length,
                defenseMutualRules: (window.defenseMutuallyExclusiveRules || []).length
            });
            return true;
        });

        return this._criticalDataPromise;
    }

    /**
     * Get character data
     */
    static getCharacterData() {
        return window.characterData || {};
    }

    /**
     * Get character list
     */
    static getCharacterList() {
        return window.characterList || { mainParty: [], supportParty: [] };
    }

    /**
     * Get weapon data
     */
    static getWeaponList() {
        return window.matchWeapons || {};
    }

    /**
     * Get persona data
     */
    static getPersonaList() {
        return window.personaFiles || {};
    }

    /**
     * Load the detailed records required to render Wonder Persona cards.
     * The selector itself uses personaIndex, while shared tactics need these
     * records before their imported configuration is shown.
     */
    static async ensurePersonaDetails(personaNames) {
        const names = [...new Set((personaNames || []).filter(Boolean))];
        if (!names.length || typeof window.loadPersonaFile !== 'function') return;

        const results = await Promise.allSettled(names.map((name) => window.loadPersonaFile(name)));
        results.forEach((result, index) => {
            if (result.status === 'rejected') {
                console.error('[TacticMaker] Failed to load persona:', names[index], result.reason);
            }
        });
    }

    /**
     * Get skill data
     */
    static getSkillList() {
        return window.personaSkillList || {};
    }

    /**
     * Get revelation data
     */
    static getRevelationData() {
        return window.revelationData || { main: {}, sub: {}, sub_effects: {} };
    }

    static getNatureDisplayLang() {
        return window.__LUFEL_SPANISH_PAGE__ ? 'es' : this.getCurrentLang();
    }

    static getNatureDataLang(lang = this.getNatureDisplayLang()) {
        return ['kr', 'en', 'jp', 'cn', 'es'].includes(lang) ? lang : 'kr';
    }

    static normalizeNatureSkillPayload(payload) {
        const skills = Array.isArray(payload)
            ? (Array.isArray(payload[0]) ? payload[0] : payload)
            : (Array.isArray(payload?.data) ? payload.data : []);
        return skills.filter((entry) => entry && entry.skill && (
            entry.innateType === DataLoader.TYPE_NATURE_SYNERGY ||
            entry.innateType === DataLoader.TYPE_NATURE_COMBAT
        ));
    }

    static async loadNatureSkillData(lang = this.getNatureDisplayLang()) {
        const dataLang = this.getNatureDataLang(lang);
        if (window.natureSkillDataByLang && Array.isArray(window.natureSkillDataByLang[dataLang])) {
            return window.natureSkillDataByLang[dataLang];
        }
        if (this._natureSkillPromises.has(dataLang)) {
            return this._natureSkillPromises.get(dataLang);
        }

        const load = async () => {
            let rows;
            if (dataLang === 'es') {
                const mechanics = this.getCurrentLang() === 'kr' ? 'kr' : 'en';
                const source = await this.loadNatureSkillData(mechanics);
                const region = source === window.natureSkillDataByLang?.kr ? 'kr-cn' : 'global';
                rows = await window.NatureSkillData.localize(source, region);
            } else {
                rows = this.normalizeNatureSkillPayload(await window.NatureSkillData.fetchData(dataLang));
            }
            window.natureSkillDataByLang ||= {};
            window.natureSkillDataByLang[dataLang] = rows;
            window.natureSkillData ||= rows;
            return rows;
        };
        const promise = load().catch(error => {
            console.warn('[DataLoader] Failed to load nature skill data:', error);
            if (dataLang === 'es') return this.loadNatureSkillData(this.getCurrentLang());
            return dataLang === 'kr' ? [] : this.loadNatureSkillData('kr');
        }).finally(() => this._natureSkillPromises.delete(dataLang));

        this._natureSkillPromises.set(dataLang, promise);
        return promise;
    }

    static resolveNatures(elementText) {
        const source = String(elementText || '');
        return Object.keys(DataLoader.ELEMENT_TO_NATURE)
            .filter((element) => source.includes(element))
            .map((element) => DataLoader.ELEMENT_TO_NATURE[element])
            .filter((nature, index, list) => list.indexOf(nature) === index);
    }

    static normalizeNatureId(value) {
        const raw = String(value || '').trim();
        if (!raw) return '';
        if (Object.values(DataLoader.ELEMENT_TO_NATURE).includes(raw)) return raw;
        return DataLoader.ELEMENT_TO_NATURE[raw] || '';
    }

    static applyNatureSkillOrder(natures, settingOrCharName = null) {
        const source = (Array.isArray(natures) ? natures : [natures])
            .map((nature) => String(nature || ''))
            .filter(Boolean)
            .filter((nature, index, list) => list.indexOf(nature) === index);
        const setting = typeof settingOrCharName === 'string'
            ? DataLoader.getCharacterSetting(settingOrCharName)
            : (settingOrCharName || {});
        const order = Array.isArray(setting.nature_skill_order)
            ? setting.nature_skill_order.map((nature) => DataLoader.normalizeNatureId(nature)).filter(Boolean)
            : [];
        if (!order.length) return source;
        const ordered = order.filter((nature, index, list) => source.includes(nature) && list.indexOf(nature) === index);
        return ordered.concat(source.filter((nature) => !ordered.includes(nature)));
    }

    static getNatureLabel(nature, lang = this.getNatureDisplayLang()) {
        if (lang === 'es') {
            const label = window.NatureSkillData.element(nature);
            if (label) return label;
        }
        return (DataLoader.NATURE_LABELS_BY_LANG[lang] && DataLoader.NATURE_LABELS_BY_LANG[lang][nature])
            || DataLoader.NATURE_LABELS[nature]
            || nature
            || '';
    }

    static getNatureIconPath(nature, isAoe = false) {
        const iconName = DataLoader.NATURE_TO_ICON[nature] || DataLoader.NATURE_LABELS[nature] || nature;
        const suffix = isAoe ? '광역' : '';
        return `${window.BASE_URL || ''}/assets/img/skill-element/${iconName}${suffix}.png`;
    }

    static getNatureSkillBySn(sn, lang = this.getNatureDisplayLang()) {
        const numericSn = Number(sn);
        if (!numericSn) return null;
        const dataLang = this.getNatureDataLang(lang);
        const list = (window.natureSkillDataByLang && window.natureSkillDataByLang[dataLang])
            || window.natureSkillData
            || [];
        return list.find((entry) => Number(entry?.skill?.sn) === numericSn) || null;
    }

    static getNatureSkillsFor(nature, innateType, lang = this.getNatureDisplayLang()) {
        return DataLoader.getNatureSkillsForNatures([nature], innateType, lang);
    }

    static getNatureSkillsForNatures(natures, innateType, lang = this.getNatureDisplayLang()) {
        const dataLang = this.getNatureDataLang(lang);
        const list = (window.natureSkillDataByLang && window.natureSkillDataByLang[dataLang])
            || window.natureSkillData
            || [];
        const orderedNatures = (Array.isArray(natures) ? natures : [natures])
            .map((nature) => String(nature || ''))
            .filter(Boolean)
            .filter((nature, index, source) => source.indexOf(nature) === index);

        return orderedNatures.flatMap((nature) => (
            list.filter((entry) => entry && entry.nature === nature && entry.innateType === innateType)
        ));
    }

    static getCharacterSetting(charName) {
        const name = String(charName || '').trim();
        if (!name || !window.characterSetting) return {};
        if (window.characterSetting[name]) return window.characterSetting[name];

        const matchedKey = Object.keys(window.characterSetting).find((key) => (
            key === name
            || key.trim() === name
            || key.replace(/\s+/g, '') === name.replace(/\s+/g, '')
        ));
        return matchedKey ? window.characterSetting[matchedKey] : {};
    }

    static normalizeNatureSkillRecommendationName(value) {
        return String(value || '').replace(/\s+/g, '').toLowerCase();
    }

    static getNatureSkillRecommendationValue(item) {
        if (!item || typeof item !== 'object') return item;
        return item.skill ?? item.sn ?? item.skillSn ?? item.name ?? item.skillName ?? '';
    }

    static expandNatureSkillRecommendationItem(item) {
        if (Array.isArray(item)) {
            return item.flatMap((entry) => DataLoader.expandNatureSkillRecommendationItem(entry));
        }

        const value = DataLoader.getNatureSkillRecommendationValue(item);
        if (Array.isArray(value)) {
            return value.flatMap((entry) => {
                if (entry === null || typeof entry === 'undefined' || entry === '') return [];
                if (item && typeof item === 'object') {
                    return [{ ...item, skill: entry }];
                }
                return DataLoader.expandNatureSkillRecommendationItem(entry);
            });
        }

        return [item];
    }

    static normalizeNatureSkillRecommendationList(value) {
        if (!value) return [];
        const list = Array.isArray(value) ? value : [value];
        return list.flatMap((item) => DataLoader.expandNatureSkillRecommendationItem(item));
    }

    static getNatureSkillRecommendationSource(recommend, innateType, nature) {
        const key = String(innateType);
        const flat = recommend[key] ?? recommend[innateType];
        const nested = nature && recommend[nature] && typeof recommend[nature] === 'object'
            ? (recommend[nature][key] ?? recommend[nature][innateType])
            : undefined;
        return typeof nested !== 'undefined' ? nested : flat;
    }

    static getNatureSkillRecommendationNote(recommendation, lang = this.getNatureDisplayLang()) {
        const item = recommendation?.raw;
        if (!item || typeof item !== 'object') return '';
        if (item.notes && typeof item.notes === 'object') {
            const nested = lang === 'kr' ? item.notes.kr : item.notes[lang];
            if (nested) return String(nested);
        }
        const key = lang === 'kr' ? 'note' : `note_${lang}`;
        return item[key] ? String(item[key]) : '';
    }

    static resolveNatureSkillRecommendationItem(item, innateType, natures, lang = this.getNatureDisplayLang()) {
        const value = DataLoader.getNatureSkillRecommendationValue(item);
        if (value === null || typeof value === 'undefined' || value === '') return null;

        const allowedNatures = (Array.isArray(natures) ? natures : [natures])
            .map((nature) => String(nature || ''))
            .filter(Boolean);
        if (!allowedNatures.length) return null;

        let matched = null;
        const numericSn = Number(value);
        if (numericSn) {
            matched = DataLoader.getNatureSkillBySn(numericSn, lang);
        } else {
            const normalizedValue = DataLoader.normalizeNatureSkillRecommendationName(value);
            const krList = (window.natureSkillDataByLang && window.natureSkillDataByLang.kr)
                || window.natureSkillData
                || [];
            const krMatch = krList.find((entry) => (
                entry
                && entry.skill
                && entry.innateType === innateType
                && allowedNatures.includes(entry.nature)
                && DataLoader.normalizeNatureSkillRecommendationName(entry.skill.name) === normalizedValue
            ));
            matched = krMatch ? DataLoader.getNatureSkillBySn(krMatch.skill.sn, lang) : null;
        }

        if (!matched || matched.innateType !== innateType || !allowedNatures.includes(matched.nature)) return null;
        return {
            raw: item,
            sn: Number(matched.skill?.sn),
            entry: matched
        };
    }

    static async getNatureSkillRecommendationsForCharacter(charName, natures, innateType, lang = this.getNatureDisplayLang()) {
        await DataLoader.loadNatureSkillData(lang);
        await DataLoader.loadNatureSkillData('kr');

        const setting = DataLoader.getCharacterSetting(charName);
        const recommend = setting.nature_skill_recommend || {};
        const orderedNatures = DataLoader.applyNatureSkillOrder(natures, setting);
        return orderedNatures.flatMap((nature) => (
            DataLoader.normalizeNatureSkillRecommendationList(
                DataLoader.getNatureSkillRecommendationSource(recommend, innateType, nature)
            )
                .map((item) => DataLoader.resolveNatureSkillRecommendationItem(item, innateType, [nature], lang))
                .filter(Boolean)
        ));
    }

    static async getFirstRecommendedNatureSkill(charName, natures, innateType, lang = this.getNatureDisplayLang()) {
        const recommendations = await DataLoader.getNatureSkillRecommendationsForCharacter(charName, natures, innateType, lang);
        return recommendations.length ? recommendations[0].entry : null;
    }

    /**
     * Load character setting file (recommended revelations etc.) on demand.
     * data/characters/<NAME>/setting.js -> window.characterSetting[NAME]
     */
    static loadCharacterSetting(charName) {
        const name = String(charName || '').trim();
        if (!name) return Promise.resolve(false);

        if (window.characterSetting && window.characterSetting[name]) {
            return Promise.resolve(true);
        }

        if (this._characterSettingPromises.has(name)) {
            return this._characterSettingPromises.get(name);
        }

        const baseUrl = window.BASE_URL || '';
        const version = (typeof window.APP_VERSION !== 'undefined' && window.APP_VERSION)
            ? `?v=${encodeURIComponent(String(window.APP_VERSION))}`
            : '';

        const src = `${baseUrl}/data/characters/${encodeURIComponent(name)}/setting.js${version}`;

        const p = new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            script.onload = () => {
                resolve(!!(window.characterSetting && window.characterSetting[name]));
            };
            script.onerror = () => {
                resolve(false);
            };
            document.head.appendChild(script);
        });

        this._characterSettingPromises.set(name, p);
        this._characterSettingPromises.set(name, p);
        return p;
    }

    /**
     * Load character party file (recommended party/weapons) on demand.
     * data/characters/<NAME>/party.js -> window.recommendParty[NAME]
     */
    static loadCharacterParty(charName) {
        const name = String(charName || '').trim();
        if (!name) return Promise.resolve(false);

        if (window.recommendParty && window.recommendParty[name]) {
            return Promise.resolve(true);
        }

        // We can reuse the promise map if key is distinct, or create a new map
        // Let's create a new static map for party promises
        if (!this._characterPartyPromises) {
            this._characterPartyPromises = new Map();
        }

        if (this._characterPartyPromises.has(name)) {
            return this._characterPartyPromises.get(name);
        }

        const baseUrl = window.BASE_URL || '';
        const version = (typeof window.APP_VERSION !== 'undefined' && window.APP_VERSION)
            ? `?v=${encodeURIComponent(String(window.APP_VERSION))}`
            : '';

        const src = `${baseUrl}/data/characters/${encodeURIComponent(name)}/party.js${version}`;

        const p = new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            script.onload = () => {
                resolve(!!(window.recommendParty && window.recommendParty[name]));
            };
            script.onerror = () => {
                resolve(false);
            };
            document.head.appendChild(script);
        });

        this._characterPartyPromises.set(name, p);
        return p;
    }

    static getCurrentLang() {
        if (window.__LUFEL_SPANISH_PAGE__) return window.__LUFEL_SPANISH_PAGE__.dataLanguage;
        if (window.I18nService && typeof window.I18nService.getCurrentLanguage === 'function') {
            return window.I18nService.getCurrentLanguage();
        }
        return 'kr';
    }

    static isKrLikeLang(lang = this.getCurrentLang()) {
        try {
            if (typeof window.isKrLikeLanguage === 'function') {
                return !!window.isKrLikeLanguage(lang);
            }
        } catch (_) { }
        return lang === 'kr' || lang === 'cn';
    }

    static usesLocalizedRevelationMapping(lang = this.getCurrentLang()) {
        return lang === 'en' || lang === 'jp' || lang === 'cn';
    }

    /**
     * Load language-specific character list for spoiler filtering
     * Sets window.originalLangCharacterList for non-KR languages
     */
    static async loadLangCharacterList() {
        const lang = this.getCurrentLang();
        if (this.isKrLikeLang(lang)) return; // KR-like languages don't need spoiler filtering

        // Use CharacterListLoader if available
        if (typeof window.CharacterListLoader !== 'undefined') {
            try {
                const result = await window.CharacterListLoader.loadFor(lang);
                const list = result.characterList || { mainParty: [], supportParty: [] };
                window.originalLangCharacterList = [
                    ...(list.mainParty || []),
                    ...(list.supportParty || [])
                ];
                console.log('[DataLoader] Loaded lang character list:', lang, window.originalLangCharacterList.length);
                return;
            } catch (e) {
                console.error('[DataLoader] CharacterListLoader failed:', e);
            }
        }

        // Fallback: fetch directly
        const baseUrl = window.BASE_URL || '';
        const version = (typeof window.APP_VERSION !== 'undefined' && window.APP_VERSION)
            ? `?v=${encodeURIComponent(String(window.APP_VERSION))}`
            : '';
        const dataPath = (lang === 'en' || lang === 'jp')
            ? '/data/character_info_glb.js'
            : `/data/${lang}/characters/characters.js`;
        const url = `${baseUrl}${dataPath}${version}`;

        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch');
            const text = await response.text();

            // Parse characterList from the script
            const listMatch = text.match(/(?:window\.)?characterList\s*=\s*({[\s\S]*?});/);
            if (listMatch) {
                const parsed = new Function('return ' + listMatch[1])();
                window.originalLangCharacterList = [
                    ...(parsed.mainParty || []),
                    ...(parsed.supportParty || [])
                ];
                console.log('[DataLoader] Loaded lang character list (fallback):', lang, window.originalLangCharacterList.length);
            }
        } catch (e) {
            console.error('[DataLoader] Failed to load lang character list:', e);
            window.originalLangCharacterList = [];
        }
    }

    /**
     * Get character display name (with translation)
     */
    static getCharacterDisplayName(charName) {
        const charData = this.getCharacterData()[charName];
        if (!charData) return charName;

        const lang = this.getCurrentLang();
        if (lang === 'en') {
            const displayCodename = (window.CharacterDataUtils && typeof window.CharacterDataUtils.getDisplayCodename === 'function')
                ? window.CharacterDataUtils.getDisplayCodename(charData, 'en')
                : (charData.codename_en || charData.codename || '');
            if (window.__LUFEL_SPANISH_PAGE__) {
                return window.LufelSpanishNames.codename(displayCodename) || window.LufelSpanishNames.character(charData.name_en || charData.name || charName);
            }
            return displayCodename || charData.name_en || charData.name || charName;
        } else if (lang === 'jp') {
            return charData.name_en || charData.name || charName;
        } else if (lang === 'cn') {
            return charData.name_cn || charData.name || charName;
        }
        return charData.name || charName;
    }

    /**
     * Get weapon display name (with translation)
     */
    static getWeaponDisplayName(weaponName) {
        if (window.tacticSpanishNames?.weapons[weaponName]) return window.tacticSpanishNames.weapons[weaponName].name;
        const weaponData = this.getWeaponList()[weaponName];
        if (!weaponData) return weaponName;

        const lang = this.getCurrentLang();
        if (lang === 'en') {
            return weaponData.name_en || weaponData.name || weaponName;
        } else if (lang === 'jp') {
            return weaponData.name_jp || weaponData.name_en || weaponData.name || weaponName;
        } else if (lang === 'cn') {
            return weaponData.name_cn || weaponData.name || weaponName;
        }
        return weaponData.name || weaponName;
    }

    /**
     * Get persona display name
     */
    static getPersonaDisplayName(personaName) {
        if (window.tacticSpanishNames?.personas[personaName]) return window.tacticSpanishNames.personas[personaName];
        const personaData = this.getPersonaList()[personaName];
        if (!personaData) return personaName;

        const lang = this.getCurrentLang();
        if (lang === 'en') {
            return personaData.name_en || personaData.name || personaName;
        } else if (lang === 'jp') {
            return personaData.name_jp || personaData.name_en || personaData.name || personaName;
        } else if (lang === 'cn') {
            return personaData.name_cn || personaData.name || personaName;
        }
        return personaData.name || personaName;
    }

    /**
     * Get skill display name
     */
    static getSkillDisplayName(skillName) {
        const skillList = this.getSkillList();
        const skillData = skillList[skillName];
        if (!skillData) return skillName;
        if (window.__LUFEL_SPANISH_PAGE__ && skillData.name_es) return skillData.name_es;

        const lang = this.getCurrentLang();
        if (lang === 'en') {
            return skillData.name_en || skillData.name || skillName;
        } else if (lang === 'jp') {
            return skillData.name_jp || skillData.name_en || skillData.name || skillName;
        } else if (lang === 'cn') {
            return skillData.name_cn || skillData.name || skillName;
        }
        return skillData.name || skillName;
    }

    static KR_TO_I18N_POSITIONS = {
        '구원': 'medic',
        '굴복': 'breaker',
        '반항': 'assassin',
        '방위': 'guardian',
        '우월': 'striker',
        '지배': 'controller',
        '해명': 'navigator',
        '자율': 'autonomous'
    };

    static KR_TO_I18N_ELEMENTS = {
        '만능': 'almighty',
        '물리': 'physical',
        '총격': 'gun',
        '화염': 'fire',
        '빙결': 'ice',
        '전격': 'electric',
        '질풍': 'wind',
        '질풍빙결': 'windIce',
        '염동': 'psy',
        '핵열': 'nuclear',
        '축복': 'bless',
        '주원': 'curse',
        '버프': 'buff',
        '디버프': 'debuff',
        '디버프광역': 'debuffAoe'
    };

    static getJobName(rawJob) {
        if (!rawJob) return '';

        let key = rawJob;
        // Check if rawJob is Korean and needs mapping
        if (this.KR_TO_I18N_POSITIONS[rawJob]) {
            key = this.KR_TO_I18N_POSITIONS[rawJob];
        }

        if (window.I18nService && window.I18nService.t) {
            return window.I18nService.t('positions.' + key, rawJob);
        }
        return rawJob;
    }

    static getElementName(rawElement) {
        if (!rawElement) return '';

        let key = rawElement;
        // Check if rawElement is Korean and needs mapping
        if (this.KR_TO_I18N_ELEMENTS[rawElement]) {
            key = this.KR_TO_I18N_ELEMENTS[rawElement];
        }

        if (window.I18nService && window.I18nService.t) {
            return window.I18nService.t('elements.' + key, rawElement);
        }
        return rawElement;
    }

    /**
     * Load revelation translations for current language
     */
    static async loadRevelationMapping() {
        if (window.esRevelationText) {
            const es = window.esRevelationText;
            DataLoader._revelationMapping = Object.fromEntries(Object.entries(es.cards).map(([key, card]) => [key, card.name]));
            DataLoader._localizedSubEffects = es.catalog.sub_effects;
            DataLoader._localizedSetEffects = es.catalog.set_effects;
            DataLoader._revelationMappingLoaded = true;
            return;
        }
        const lang = DataLoader.getCurrentLang();
        console.log('[DataLoader] loadRevelationMapping called. Lang:', lang);

        if (!DataLoader.usesLocalizedRevelationMapping(lang)) {
            console.log('[DataLoader] Korean language, skipping revelation mapping');
            return;
        }

        if (DataLoader._revelationMappingLoaded) {
            console.log('[DataLoader] Revelation mapping already loaded');
            return;
        }
        if (DataLoader._revelationMappingPromise) {
            console.log('[DataLoader] Revelation mapping already loading, waiting...');
            await DataLoader._revelationMappingPromise;
            return;
        }

        console.log('[DataLoader] Starting to load revelation mapping...');

        DataLoader._revelationMappingPromise = (async () => {
            try {
                const baseUrl = window.BASE_URL || '';
                const version = (typeof window.APP_VERSION !== 'undefined' && window.APP_VERSION)
                    ? `?v=${encodeURIComponent(String(window.APP_VERSION))}`
                    : '';

                const url = `${baseUrl}/data/${lang}/revelations/revelations.js${version}`;
                console.log('[DataLoader] Fetching revelation mapping from:', url);
                const res = await fetch(url);
                console.log('[DataLoader] Fetch response status:', res.status);
                if (!res.ok) throw new Error(`Failed to load revelations for ${lang}`);
                const text = await res.text();
                console.log('[DataLoader] Fetched text length:', text.length);

                // Extract mapping from the file
                // Replace all occurrences (declaration + references)
                let patchedText = text;
                if (lang === 'en') {
                    patchedText = patchedText.replaceAll('enRevelationData', 'window.__tmpEnRevelationData');
                    patchedText = patchedText.replaceAll('mapping_en', 'window.__tmpMappingEn');
                    // Remove const declarations
                    patchedText = patchedText.replace('const window.__tmpEnRevelationData', 'window.__tmpEnRevelationData');
                    patchedText = patchedText.replace('const window.__tmpMappingEn', 'window.__tmpMappingEn');
                } else if (lang === 'jp') {
                    patchedText = patchedText.replaceAll('jpRevelationData', 'window.__tmpJpRevelationData');
                    patchedText = patchedText.replaceAll('mapping_jp', 'window.__tmpMappingJp');
                    // Remove const declarations
                    patchedText = patchedText.replace('const window.__tmpJpRevelationData', 'window.__tmpJpRevelationData');
                    patchedText = patchedText.replace('const window.__tmpMappingJp', 'window.__tmpMappingJp');
                } else if (lang === 'cn') {
                    patchedText = patchedText.replaceAll('cnRevelationData', 'window.__tmpCnRevelationData');
                    patchedText = patchedText.replaceAll('mapping_cn', 'window.__tmpMappingCn');
                    patchedText = patchedText.replace('const window.__tmpCnRevelationData', 'window.__tmpCnRevelationData');
                    patchedText = patchedText.replace('const window.__tmpMappingCn', 'window.__tmpMappingCn');
                }

                console.log('[DataLoader] Executing patched script...');
                // eslint-disable-next-line no-eval
                eval(patchedText);
                console.log('[DataLoader] Script executed');

                // Extract mapping and effects
                if (lang === 'en') {
                    console.log('[DataLoader] EN - __tmpMappingEn exists:', !!window.__tmpMappingEn);
                    console.log('[DataLoader] EN - __tmpEnRevelationData exists:', !!window.__tmpEnRevelationData);
                    if (window.__tmpEnRevelationData) {
                        console.log('[DataLoader] EN - mapping_en in data:', !!window.__tmpEnRevelationData.mapping_en);
                        // 영어 sub_effects와 set_effects 저장
                        DataLoader._localizedSubEffects = window.__tmpEnRevelationData.sub_effects || {};
                        DataLoader._localizedSetEffects = window.__tmpEnRevelationData.set_effects || {};
                    }
                    DataLoader._revelationMapping = window.__tmpMappingEn ||
                        (window.__tmpEnRevelationData && window.__tmpEnRevelationData.mapping_en) || {};
                    try { delete window.__tmpMappingEn; } catch (_) { }
                    try { delete window.__tmpEnRevelationData; } catch (_) { }
                } else if (lang === 'jp') {
                    console.log('[DataLoader] JP - __tmpMappingJp exists:', !!window.__tmpMappingJp);
                    console.log('[DataLoader] JP - __tmpJpRevelationData exists:', !!window.__tmpJpRevelationData);
                    if (window.__tmpJpRevelationData) {
                        console.log('[DataLoader] JP - mapping_jp in data:', !!window.__tmpJpRevelationData.mapping_jp);
                        // 일본어 sub_effects와 set_effects 저장
                        DataLoader._localizedSubEffects = window.__tmpJpRevelationData.sub_effects || {};
                        DataLoader._localizedSetEffects = window.__tmpJpRevelationData.set_effects || {};
                    }
                    DataLoader._revelationMapping = window.__tmpMappingJp ||
                        (window.__tmpJpRevelationData && window.__tmpJpRevelationData.mapping_jp) || {};
                    try { delete window.__tmpMappingJp; } catch (_) { }
                    try { delete window.__tmpJpRevelationData; } catch (_) { }
                } else if (lang === 'cn') {
                    console.log('[DataLoader] CN - __tmpMappingCn exists:', !!window.__tmpMappingCn);
                    console.log('[DataLoader] CN - __tmpCnRevelationData exists:', !!window.__tmpCnRevelationData);
                    if (window.__tmpCnRevelationData) {
                        console.log('[DataLoader] CN - mapping_cn in data:', !!window.__tmpCnRevelationData.mapping_cn);
                        DataLoader._localizedSubEffects = window.__tmpCnRevelationData.sub_effects || {};
                        DataLoader._localizedSetEffects = window.__tmpCnRevelationData.set_effects || {};
                    }
                    DataLoader._revelationMapping = window.__tmpMappingCn ||
                        (window.__tmpCnRevelationData && window.__tmpCnRevelationData.mapping_cn) || {};
                    try { delete window.__tmpMappingCn; } catch (_) { }
                    try { delete window.__tmpCnRevelationData; } catch (_) { }
                }

                DataLoader._revelationMappingLoaded = true;
                const keys = Object.keys(DataLoader._revelationMapping);
                console.log('[DataLoader] Revelation mapping loaded:', keys.length, 'entries');
                if (keys.length > 0) {
                    console.log('[DataLoader] Sample mappings:', keys.slice(0, 5).map(k => `${k} -> ${DataLoader._revelationMapping[k]}`));
                }
            } catch (e) {
                console.error('[DataLoader] Failed to load revelation mapping:', e);
            }
        })();

        await DataLoader._revelationMappingPromise;
        console.log('[DataLoader] loadRevelationMapping completed');
    }

    static getRevelationName(rawRev) {
        if (window.esRevelationText?.names[rawRev]) return window.esRevelationText.names[rawRev];
        if (!rawRev) return '';

        const lang = DataLoader.getCurrentLang();

        // For non-Korean, use loaded mapping
        if (DataLoader.usesLocalizedRevelationMapping(lang)) {
            const mappingKeys = DataLoader._revelationMapping ? Object.keys(DataLoader._revelationMapping).length : 0;
            // console.log('[DataLoader] getRevelationName called. Lang:', lang, 'Rev:', rawRev, 'MappingSize:', mappingKeys, 'Loaded:', DataLoader._revelationMappingLoaded);

            if (DataLoader._revelationMapping && DataLoader._revelationMapping[rawRev]) {
                const translated = DataLoader._revelationMapping[rawRev];
                // console.log('[DataLoader] Found translation:', rawRev, '->', translated);
                return window.esRevelationText?.names?.[translated] || translated;
            } else {
                console.log('[DataLoader] No translation found for:', rawRev);
            }
        }

        // Fallback to i18n translations for common terms
        const map = {
            '일': 'revelation.sun',
            '월': 'revelation.moon',
            '성': 'revelation.star',
            '진': 'revelation.sky',
            '주': 'revelation.space',
            '일월성진': 'revelation.sunMoonStarSky',
            '공통': 'revelation.common',
            '주권': 'revelation.control',
            '여정': 'revelation.departure',
            '직책': 'revelation.labor',
            '결심': 'revelation.resolve',
            '자유': 'revelation.freedom',
            '개선': 'revelation.triumph',
            '희망': 'revelation.hope',
            '황야의 구세주': 'revelation.desperado'
        };
        const key = map[rawRev];
        if (key && window.I18nService && window.I18nService.t) {
            const translated = window.I18nService.t(key);
            if (translated && translated !== key) {
                return translated;
            }
        }
        if (lang === 'cn' && window.I18nService && typeof window.I18nService.translateTerm === 'function') {
            return window.I18nService.translateTerm(rawRev);
        }
        return rawRev;
    }
}

// Static properties initialization
DataLoader._revelationMappingLoaded = false;
DataLoader._revelationMappingPromise = null;
DataLoader._revelationMapping = {};
DataLoader._criticalDataLoaded = false;
DataLoader._criticalDataPromise = null;


// Expose to window for global access
window.DataLoader = DataLoader;
