    function loadLanguageData(lang) {
        const files = window.__REVELATIONS_PAGE_CONFIG__?.languageFiles || {};
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = files[lang] || files.kr;
            script.onload = () => {
                if (lang === 'en') window.enRevelationData = enRevelationData;
                if (lang === 'jp') window.jpRevelationData = jpRevelationData;
                if (lang === 'cn') window.cnRevelationData = cnRevelationData;
                resolve();
            };
            script.onerror = () => reject(new Error('Failed to load Revelation cards: ' + script.src));
            document.head.appendChild(script);
        });
    }

    function revelationLabel(name) {
        return window.esRevelationText?.names[name] || name;
    }

    // 캐릭터 데이터 로더 (KR 데이터 사용)
    async function loadCharacterData() {
        return new Promise((resolve, reject) => {
            // 중복 로딩 방지
            document.querySelectorAll('script[src*="/data/character_info.js"]').forEach(s => s.remove());
            const s = document.createElement('script');
            s.src = window.__REVELATIONS_PAGE_CONFIG__?.characterInfoUrl || `${BASE_URL}/data/character_info.js`;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Failed to load /data/character_info.js'));
            document.head.appendChild(s);
        });
    }

    // 다국어 지원 함수
    async function updateLanguageContent() {
        const currentLang = I18nService.getCurrentLanguage();
        I18nService.updateDOM();

        // 필터 카운트 텍스트 업데이트를 위한 전역 변수 설정
        if (window.esRevelationText) {
            document.querySelectorAll('input[name="element"]').forEach(input => {
                const icon = input.parentElement.querySelector('img');
                const label = I18nService.translateTerm(input.value);
                icon.alt = label;
                icon.title = label;
            });
            const keys = ['tab_uni', 'tab_sun', 'tab_moon', 'tab_star', 'tab_sky'];
            document.querySelectorAll('input[name="type"] ~ img, input[name="type"] ~ .sub-icons img').forEach((icon, i) => {
                icon.alt = I18nService.t(keys[i]);
            });
            document.querySelectorAll('.rev-tab img').forEach(icon => { icon.alt = ''; });
        }
        window.i18nFilteredCount = I18nService.t('filtered_count');
        window.i18nCountUnit = I18nService.t('count_unit');
        window.i18nSetEffect2 = I18nService.t('set_effect_2');
        window.i18nSetEffect4 = I18nService.t('set_effect_4');
    }

    function getI18nText(key, fallback) {
        if (typeof I18nService !== 'undefined' && I18nService && typeof I18nService.t === 'function') {
            return I18nService.t(key, fallback);
        }
        return fallback || key;
    }

    // 언어별 SEO 설정 함수
    function updateSEOContent() {
        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
            window.SeoEngine.setContextHint({
                domain: 'revelation',
                mode: 'list'
            }, { rerun: true });
            return;
        }
        if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
            window.SeoEngine.run();
        }
    }


    // 계시 스탯 i18n 및 데이터 - Removed local revI18n, using I18nService now.

    // Sub stats values sourced from the article (KR/EN/JP identical numerically)
    // Sub stats values sourced from the article (KR/EN/JP identical numerically)
    // Data is now loaded from revelation_stats.json to avoid duplication
    let subStatsData = {};

    // Map English sub stat keys to I18n keys
    const subStatKeyMap = {
        'Crit Rate': 'sub_crit_rate',
        'Crit Mult.': 'sub_crit_mult',
        'Pierce Rate': 'sub_pierce_rate',
        'Attack Mult.': 'sub_attack_mult',
        'Attack Mult': 'sub_attack_mult',
        'Damage Mult.': 'sub_attack_mult',
        'Damage Mult': 'sub_attack_mult',
        'Attack %': 'sub_attack_percent',
        'Attack': 'sub_attack',
        'HP %': 'sub_hp_percent',
        'HP': 'sub_hp',
        'Defense %': 'sub_defense_percent',
        'Defense': 'sub_defense',
        'Ailment Accuracy': 'sub_ailment_accuracy',
        'SP Recovery': 'sub_sp_recovery',
        'Speed': 'sub_speed',
        'Healing Effect': 'sub_healing_effect',
        '치료효과': 'sub_healing_effect',
        '치료 효과': 'sub_healing_effect',
        'HP回復量': 'sub_healing_effect',
        '治疗效果': 'sub_healing_effect'
    };

    const statIconFileMap = {
        sub_crit_rate: '크리티컬 확률',
        sub_crit_mult: '크리티컬 효과',
        sub_pierce_rate: '관통',
        sub_attack_mult: '대미지 보너스',
        sub_attack_percent: '공격력',
        sub_attack: '공격력',
        sub_hp_percent: '생명',
        sub_hp: '생명',
        sub_defense_percent: '방어력',
        sub_defense: '방어력',
        sub_ailment_accuracy: '효과 명중',
        sub_sp_recovery: 'SP회복',
        sub_speed: '속도',
        sub_healing_effect: '치료 효과'
    };

    const statIconAliasMap = {
        sub_healing_effect: '치료효과'
    };

    function normalizeRevStatLabel(label) {
        return String(label || '')
            .replace(/\s+/g, '')
            .replace(/[.。]/g, '')
            .replace(/[+＋]/g, '')
            .toLowerCase();
    }

    function resolveSubStatI18nKey(label) {
        const rawLabel = String(label || '').trim();
        const direct = subStatKeyMap[rawLabel];
        if (direct) return direct;

        const normalizedLabel = normalizeRevStatLabel(rawLabel);
        return Object.keys(statIconFileMap).find(key => {
            return normalizeRevStatLabel(I18nService.t(key)) === normalizedLabel;
        }) || '';
    }

    function renderRevStatLabel(label, i18nKey, pink) {
        const textClass = pink ? 'rev-label-text rev-label-pink' : 'rev-label-text';
        const iconFile = statIconFileMap[i18nKey];
        if (!iconFile) {
            return `<span class="${textClass}">${label}</span>`;
        }

        const aliasFile = statIconAliasMap[i18nKey] || '';
        const fallbackAttr = aliasFile ? ` data-icon-fallback="${BASE_URL}/assets/img/stat-icon/${aliasFile}.png" onerror="if(this.dataset.iconFallback&&!this.dataset.iconFallbackTried){this.dataset.iconFallbackTried='1';ResponsiveImages.set(this,this.dataset.iconFallback,'16px');}else{this.style.display='none';}"` : ` onerror="this.style.display='none';"`;
        return `<span class="rev-stat-label"><img class="rev-stat-icon" ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/stat-icon/${iconFile}.png`, '16px')} alt="" loading="lazy" decoding="async"${fallbackAttr}><span class="${textClass}">${label}</span></span>`;
    }

    // Placeholder main stats ranges (fill exact values later from image)
    // Placeholder main stats ranges (fill exact values later from image)
    // Data is now loaded from revelation_stats.json to avoid duplication
    let mainStatsData = {};

    // Helper: determine if a main stat label should be pink-highlighted for a given tab and language
    // Helper: determine if a main stat label should be pink-highlighted for a given tab
    // Now uses I18nService keys to avoid hardcoded strings per language
    function isRevPinkLabel(lang, slotKey, label, i18nKey) {
        // Define which stats (by i18n key) should be pink for each slot
        const pinkKeys = {
            moon: ['sub_attack_mult', 'sub_healing_effect'],
            star: ['sub_crit_rate', 'sub_crit_mult', 'sub_ailment_accuracy'],
            sky: ['sub_sp_recovery', 'sub_speed']
        };

        const keys = pinkKeys[slotKey];
        if (!keys) return false;

        if (i18nKey) {
            return keys.indexOf(i18nKey) !== -1;
        }

        return keys.some(key => I18nService.t(key) === label);
    }

    function displayStatValue(value) {
        return window.esRevelationText ? window.esRevelationText.formatValue(value) : value;
    }

    function renderMainTable(lang, slotKey) {
        // lang is kept for mainStatsData lookup logic if needed, but headers use I18nService
        const langData = mainStatsData[lang] || mainStatsData.kr || {};
        const rows = langData[slotKey] || [];
        const title = I18nService.t('main_title');
        const header = `<div class="rev-subsection-title">${title}</div>`;

        const colOption = I18nService.t('col_option');
        const colMax = I18nService.t('col_max');
        const colMin = I18nService.t('col_min');

        // Show bigger values first (Max -> Min)
        const table = [`<div class="rev-table-wrap"><table class="rev-table rev-table-main"><thead><tr><th>${colOption}</th><th>${colMax}</th><th>${colMin}</th></tr></thead><tbody>`,
        ...rows.map(r => {
            const i18nKey = resolveSubStatI18nKey(r[0]);
            const translatedLabel = i18nKey ? I18nService.t(i18nKey) : r[0];
            const pink = isRevPinkLabel(lang, slotKey, r[0], i18nKey);
            const label = renderRevStatLabel(translatedLabel, i18nKey, pink);
            return `<tr><td>${label}</td><td>${displayStatValue(r[2])}</td><td>${displayStatValue(r[1])}</td></tr>`;
        }),
            `</tbody></table></div>`].join('');
        return header + table;
    }

    // Load stats JSON from same app folder
    async function loadRevStatsData() {
        const url = '/apps/revelations/revelation_stats.json';
        try {
            const res = await fetch(url, { cache: 'no-cache' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const json = await res.json();
            if (json && json.sub_stats) subStatsData = json.sub_stats;
            if (json && json.main_stats) mainStatsData = json.main_stats;
        } catch (err) {
            console.warn('Revelation stats JSON load failed, using fallback:', err);
        }
    }

    function renderSubTable(lang, group) {
        const data = (group === 'universal' ? subStatsData.universal : subStatsData.universe) || [];

        const title = I18nService.t('sub_title');
        const colOption = I18nService.t('col_option');
        const col1st = I18nService.t('col_1st');
        const col2nd = I18nService.t('col_2nd');
        const col3rd = I18nService.t('col_3rd');
        const col4th = I18nService.t('col_4th');
        const col5th = I18nService.t('col_5th');

        const header = `<div class="rev-subsection-title">${title}</div>`;
        const head = `<thead><tr><th>${colOption}</th><th>${col1st}</th><th>${col2nd}</th><th>${col3rd}</th><th>${col4th}</th><th>${col5th}</th></tr></thead>`;
        const body = data.map(row => {
            // Map English key to I18n key, then translate
            const i18nKey = resolveSubStatI18nKey(row[0]);
            const translatedLabel = i18nKey ? I18nService.t(i18nKey) : row[0];
            const label = renderRevStatLabel(translatedLabel, i18nKey, false);

            return `<tr><td>${label}</td><td>${displayStatValue(row[1])}</td><td>${displayStatValue(row[2])}</td><td>${displayStatValue(row[3])}</td><td>${displayStatValue(row[4])}</td><td>${displayStatValue(row[5])}</td></tr>`;
        }).join('');
        return header + `<div class="rev-table-wrap"><table class="rev-table rev-table-sub">${head}<tbody>${body}</tbody></table></div>`;
    }

    let statsRequest;
    function buildRevStatsUI(currentLang) {
        // Headers and tabs are now handled by data-i18n in HTML and I18nService.updateDOM()
        // We just need to re-render the tables here.

        const lang = currentLang || I18nService.getCurrentLanguage();

        // Fill panels
        const panels = {
            uni: document.querySelector('.rev-tab-panel[data-panel="uni"]'),
            sun: document.querySelector('.rev-tab-panel[data-panel="sun"]'),
            moon: document.querySelector('.rev-tab-panel[data-panel="moon"]'),
            star: document.querySelector('.rev-tab-panel[data-panel="star"]'),
            sky: document.querySelector('.rev-tab-panel[data-panel="sky"]'),
        };

        const renderedTabs = window.__revelationStatsRenderedTabs || (window.__revelationStatsRenderedTabs = new Set());
        const renderTab = async (key) => {
            await (statsRequest ||= loadRevStatsData());
            const panel = panels[key];
            if (!panel || renderedTabs.has(key)) return;
            const group = key === 'uni' ? 'universe' : 'universal';
            panel.innerHTML = renderMainTable(lang, key) + renderSubTable(lang, group);
            renderedTabs.add(key);
        };
        const prepare = () => renderTab('uni');
        requestAnimationFrame(() => requestAnimationFrame(prepare));

        // Events
        const accBtn = document.getElementById('rev-accordion-btn');
        const panel = document.getElementById('rev-panel');
        if (accBtn && panel) {
            const action = accBtn.querySelector('.rev-accordion-action');
            const syncAccordionState = (isOpen, animate = false) => {
                window.disclosureMotion?.cancel(panel);
                if (isOpen) {
                    renderTab(document.querySelector('.rev-tab.active')?.dataset.tab || 'uni');
                    panel.style.display = 'block';
                    if (animate) window.disclosureMotion?.reveal(panel);
                } else if (animate && window.disclosureMotion) {
                    window.disclosureMotion.collapse(panel, () => { panel.style.display = 'none'; });
                } else {
                    panel.style.display = 'none';
                }
                accBtn.classList.toggle('open', isOpen);
                accBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
                if (action) {
                    const key = isOpen ? 'stats_action_close' : 'stats_action_open';
                    action.setAttribute('data-i18n', key);
                    action.textContent = I18nService.t(key);
                }
            };
            syncAccordionState(panel.style.display !== 'none');
            if (!accBtn.dataset.bound) {
                accBtn.addEventListener('click', () => {
                    syncAccordionState(accBtn.getAttribute('aria-expanded') !== 'true', true);
                });
                accBtn.dataset.bound = '1';
            }
        }
        document.querySelectorAll('.rev-tab').forEach(btn => {
            if (btn.dataset.bound) return;
            btn.addEventListener('click', () => {
                document.querySelectorAll('.rev-tab').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const key = btn.getAttribute('data-tab');
                renderTab(key);
                document.querySelectorAll('.rev-tab-panel').forEach(p => p.style.display = 'none');
                const target = document.querySelector(`.rev-tab-panel[data-panel="${key}"]`);
                if (target) target.style.display = 'block';
            });
            btn.dataset.bound = '1';
        });
    }

    // Initialize navigation on page load
    document.addEventListener('DOMContentLoaded', async () => {
        try {
            // 현재 언어 확인
            const currentLang = (typeof LanguageRouter !== 'undefined' && LanguageRouter) ? LanguageRouter.getCurrentLanguage() : 'kr';

            // 네비게이션 초기화
            if (typeof Navigation !== 'undefined') {
                Navigation.load('revelations-info', 1);
            }

            if (typeof VersionChecker !== 'undefined') {
                VersionChecker.check();
            }

            // I18nService 초기화
            if (typeof window.I18nService !== 'undefined') {
                await window.I18nService.init('revelation');
            } else {
                console.error('I18nService is not defined!');
            }

            // 언어 콘텐츠 업데이트 (데이터 로드 전 UI 먼저 적용)
            await updateLanguageContent();

            // SEO 설정 업데이트 (Excluded from i18n update per user request)
            if (typeof updateSEOContent === 'function') {
                updateSEOContent();
            }

            // 데이터 로드
            if (window.__LUFEL_SPANISH_PAGE__) {
                if (!window.esRevelationText) throw new Error('Missing Spanish Revelation catalog');
            } else {
                await loadLanguageData(currentLang);
            }

            // 페이지 초기화
            await initializePageContent();
            // Build Revelation Stats UI (after language is ready)
            buildRevStatsUI(currentLang);

        } catch (error) {
            console.error('Failed to load language data:', error);
            // 에러 메시지 표시
            const errorDiv = document.createElement('div');
            errorDiv.className = 'error-message';
            errorDiv.textContent = getI18nText('msg_load_error_general', '데이터를 불러오는 중 오류가 발생했습니다. 페이지를 새로고침해주세요.');
            document.querySelector('.main-wrapper').prepend(errorDiv);
        }
    });

    // 현재 언어에 맞는 revelation 데이터 가져오기
    function getCurrentRevelationData() {
        if (window.esRevelationText) return window.esRevelationText.catalog;
        const currentLang = (typeof LanguageRouter !== 'undefined' && LanguageRouter) ? LanguageRouter.getCurrentLanguage() : 'kr';

        let data = null;
        switch (currentLang) {
            case 'en':
                data = window.enRevelationData || (typeof enRevelationData !== 'undefined' ? enRevelationData : null);
                break;
            case 'jp':
                data = window.jpRevelationData || (typeof jpRevelationData !== 'undefined' ? jpRevelationData : null);
                break;
            case 'cn':
                data = window.cnRevelationData || (typeof cnRevelationData !== 'undefined' ? cnRevelationData : null);
                break;
            default:
                data = window.revelationData || (typeof revelationData !== 'undefined' ? revelationData : null);
        }

        // 데이터가 없으면 기본 revelationData 사용
        return data || window.revelationData || (typeof revelationData !== 'undefined' ? revelationData : { main: {}, sub: {}, sub_effects: {}, set_effects: {} });
    }

    async function initializePageContent() {
        const cardsContainer = document.getElementById('revelationCards');
        const searchCount = document.querySelector('.search-count');

        // 현재 언어 확인
        const currentLang = (typeof LanguageRouter !== 'undefined' && LanguageRouter) ? LanguageRouter.getCurrentLanguage() : 'kr';

        // 현재 언어에 맞는 데이터 가져오기
        const currentRevelationData = getCurrentRevelationData();

        // 데이터 유효성 검사
        if (!currentRevelationData || !currentRevelationData.main || !currentRevelationData.sub) {
            console.error('Revelation data not loaded properly:', currentRevelationData);
            const errorDiv = document.createElement('div');
            errorDiv.className = 'error-message';
            errorDiv.textContent = getI18nText('msg_load_error_revelation_data', '계시 데이터를 불러오는 중 오류가 발생했습니다. 페이지를 새로고침해주세요.');
            cardsContainer.appendChild(errorDiv);
            return;
        }

        // Build stats UI in case language finished after


        function getPageLanguage() {
            if (window.__LUFEL_SPANISH_PAGE__) return window.__LUFEL_SPANISH_PAGE__.dataLanguage;
            try {
                if (typeof getCurrentLanguage === 'function') {
                    const lang = String(getCurrentLanguage() || '').toLowerCase();
                    if (lang) return lang;
                }
            } catch (_) { }
            try {
                if (window.I18nService && typeof window.I18nService.getCurrentLanguage === 'function') {
                    const lang = String(window.I18nService.getCurrentLanguage() || '').toLowerCase();
                    if (lang) return lang;
                }
            } catch (_) { }
            try {
                const savedLang = String(localStorage.getItem('preferredLanguage') || '').toLowerCase();
                if (savedLang) return savedLang;
            } catch (_) { }
            return 'kr';
        }

        async function loadVisibleCharacterNamesForCurrentLanguage() {
            const lang = getPageLanguage();
            if (lang !== 'en' && lang !== 'jp') return null;

            const url = window.__REVELATIONS_PAGE_CONFIG__?.characterInfoGlbUrl || `${BASE_URL}/data/character_info_glb.js`;

            try {
                const response = await fetch(url);
                if (!response.ok) return null;
                const text = await response.text();
                const sandbox = {};
                let parsedList = null;

                try {
                    const win = (new Function('window', `${text}\n; return window;`))(sandbox);
                    parsedList = win && win.characterList ? win.characterList : null;
                } catch (_) { }

                if (!parsedList) {
                    const match = text.match(/(?:window\.)?characterList\s*=\s*(?:window\.characterList\s*\|\|\s*)?({[\s\S]*?});/);
                    if (match && match[1]) {
                        parsedList = new Function(`return (${match[1]});`)();
                    }
                }

                if (!parsedList) return null;

                return new Set([
                    ...(parsedList.mainParty || []),
                    ...(parsedList.supportParty || [])
                ]);
            } catch (_) {
                return null;
            }
        }

        let visibleCharacterNames;
        let rosterRequest;
        function prepareRoster() {
            if (!rosterRequest) {
                rosterRequest = Promise.all([loadCharacterData(), loadVisibleCharacterNamesForCurrentLanguage()])
                    .then(([, names]) => { visibleCharacterNames = names; })
                    .catch(error => { rosterRequest = null; throw error; });
            }
            return rosterRequest;
        }
        const populateAccordions = [];

        function isSpoilerEnabled() {
            try {
                if (window.SpoilerState && typeof window.SpoilerState.get === 'function') {
                    return !!window.SpoilerState.get();
                }
            } catch (_) { }
            try {
                return localStorage.getItem('spoilerToggle') === 'true';
            } catch (_) {
                return false;
            }
        }

        function shouldHideCharacter(koreanCharName) {
            if (isSpoilerEnabled()) return false;
            if (!(visibleCharacterNames instanceof Set)) return false;
            return !visibleCharacterNames.has(koreanCharName);
        }

        function bindSpoilerLink(link) {
            if (!link || link.dataset.spoilerBound === '1') return;
            link.dataset.spoilerBound = '1';
            link.addEventListener('click', (event) => {
                if (!link.classList.contains('spoiler')) return;
                event.preventDefault();
                event.stopPropagation();
                link.classList.remove('spoiler');
            });
        }

        function applyUserListSpoilers(root) {
            const scope = root || document;
            scope.querySelectorAll('.user-list .character-link[data-character-name]').forEach((link) => {
                const koreanCharName = link.dataset.characterName || '';
                const shouldHide = shouldHideCharacter(koreanCharName);
                link.classList.toggle('spoiler', shouldHide);

                if (shouldHide) {
                    bindSpoilerLink(link);
                    return;
                }
            });
        }

        // Separate main revelations and sub revelations
        const mainRevelations = Object.keys(currentRevelationData.main);
        const subRevelations = Object.keys(currentRevelationData.sub);

        // Function to check if a revelation is unreleased
        const isUnreleased = (revelation) => {
            if (currentLang === 'kr') return false;

            if (revelation.type === 'sub') {
                const effects = currentRevelationData.sub_effects && currentRevelationData.sub_effects[revelation.name];
                return effects && effects.type && effects.type.includes('미출시');
            } else {
                const mainEffects = currentRevelationData.set_effects && currentRevelationData.set_effects[revelation.name];
                return mainEffects && mainEffects.type && mainEffects.type.includes('미출시');
            }
        };

        // Create array of all revelations (sub revelations first, then main revelations)
        // and sort to put unreleased items at the end of their respective sections
        const allRevelations = [
            // Sub revelations - unreleased at the end
            ...subRevelations
                .map(name => ({ name, type: 'sub' }))
                .sort((a, b) => {
                    const aUnreleased = isUnreleased(a);
                    const bUnreleased = isUnreleased(b);
                    if (aUnreleased && !bUnreleased) return 1;
                    if (!aUnreleased && bUnreleased) return -1;
                    return 0;
                }),
            // Main revelations - unreleased at the end
            ...mainRevelations
                .map(name => ({ name, type: 'main' }))
                .sort((a, b) => {
                    const aUnreleased = isUnreleased(a);
                    const bUnreleased = isUnreleased(b);
                    if (aUnreleased && !bUnreleased) return 1;
                    if (!aUnreleased && bUnreleased) return -1;
                    return 0;
                })
        ];

        // 초기 검색 결과 수 표시
        const countText = window.i18nFilteredCount || '전체';
        const countUnit = window.i18nCountUnit !== undefined ? window.i18nCountUnit : (currentLang === 'kr' ? '개' : '');
        searchCount.textContent = `${countText} ${allRevelations.length}${countUnit}`;

        function normalizeSearchText(value) {
            return String(value == null ? '' : value)
                .toLowerCase()
                .replace(/\s+/g, ' ')
                .trim();
        }

        function buildSearchText(revelation) {
            const aliases = window.esRevelationText?.cards[revelation.name]?.aliases || {};
            const searchParts = [revelation.name, revelationLabel(revelation.name), ...Object.values(aliases)];

            if (revelation.type === 'sub') {
                const effects = currentRevelationData.sub_effects && currentRevelationData.sub_effects[revelation.name];
                if (effects) {
                    searchParts.push(effects.set2, effects.set4);
                    if (Array.isArray(effects.type)) {
                        searchParts.push(...effects.type);
                    }
                }
            } else {
                const mainEffects = currentRevelationData.set_effects && currentRevelationData.set_effects[revelation.name];
                if (mainEffects) {
                    Object.entries(mainEffects).forEach(([subName, effect]) => {
                        if (subName === 'type') {
                            if (Array.isArray(effect)) {
                                searchParts.push(...effect);
                            }
                            return;
                        }
                        searchParts.push(subName, revelationLabel(subName), effect);
                    });
                }
            }

            return normalizeSearchText(searchParts.join(' '));
        }

        function createCardImage(src, alt, className, sizes, eager) {
            const image = document.createElement('img');
            image.alt = alt;
            image.className = className;
            image.loading = eager ? 'eager' : 'lazy';
            image.decoding = 'async';
            image.addEventListener('load', () => image.classList.add('revelation-image-loaded'), { once: true });
            ResponsiveImages.set(image, src, sizes);
            return image;
        }

        // Create card for each revelation
        allRevelations.forEach((revelation, index) => {
            const card = document.createElement('div');
            card.className = 'card section-card-cut';
            card.dataset.type = revelation.type;
            card.dataset.name = revelation.name;
            card.dataset.searchText = buildSearchText(revelation);

            // Get Korean name for image path (using reverse mapping)
            let koreanName = revelation.name;

            // If not Korean, find Korean name from mapping
            if (currentLang !== 'kr') {
                if (currentLang === 'jp' && currentRevelationData.mapping_jp) {
                    // Find Korean name from Japanese mapping
                    const koreanKey = Object.keys(currentRevelationData.mapping_jp).find(key =>
                        currentRevelationData.mapping_jp[key] === revelation.name
                    );
                    if (koreanKey) koreanName = koreanKey;
                } else if (currentLang === 'en' && currentRevelationData.mapping_en) {
                    // Find Korean name from English mapping
                    const koreanKey = Object.keys(currentRevelationData.mapping_en).find(key =>
                        currentRevelationData.mapping_en[key] === revelation.name
                    );
                    if (koreanKey) koreanName = koreanKey;
                } else if (currentLang === 'cn' && currentRevelationData.mapping_cn) {
                    const koreanKey = Object.keys(currentRevelationData.mapping_cn).find(key =>
                        currentRevelationData.mapping_cn[key] === revelation.name
                    );
                    if (koreanKey) koreanName = koreanKey;
                }
            }
            // If Korean, koreanName is already correct (revelation.name)

            // Image container
            const imgContainer = document.createElement('div');
            imgContainer.className = 'img-container';

            // Revelation image - use Korean name for file path
            const img = createCardImage(`${BASE_URL}/assets/img/revelation/${koreanName}.webp`, revelationLabel(revelation.name), 'revelation-img', '(max-width: 1200px) 60px, 90px', index < 4);
            if (index < 4) img.fetchPriority = 'high';
            imgContainer.appendChild(img);

            if (currentLang === 'kr') {
                imgContainer.appendChild(createCardImage(`${BASE_URL}/assets/img/revelation/${koreanName}.png`, revelation.name, 'name-img', '(max-width: 1200px) 27.2px, 36px', index < 4));
            }

            // Info container
            const infoContainer = document.createElement('div');
            infoContainer.className = 'info-container';

            // Type label
            const typeLabel = document.createElement('div');
            typeLabel.className = 'type-label';

            // Container for text and icons
            const typeLabelContent = document.createElement('div');
            typeLabelContent.className = 'type-label-content';

            // Add text
            const typeText = document.createElement('span');
            typeText.textContent = revelationLabel(revelation.name);

            // Icon container
            const iconContainer = document.createElement('div');
            iconContainer.className = 'type-icons';

            if (revelation.type === 'main') {
                // For main revelations
                const mainIcon = document.createElement('img');
                mainIcon.src = `${BASE_URL}/assets/img/revelation/icon-주.png`;
                mainIcon.alt = I18nService.t('tab_uni');
                mainIcon.className = 'type-icon';
                iconContainer.appendChild(mainIcon);
            } else {
                // For sub revelations
                ['일', '월', '성', '진'].forEach((type, slotIndex) => {
                    const icon = document.createElement('img');
                    icon.src = `${BASE_URL}/assets/img/revelation/icon-${type}.png`;
                    icon.alt = I18nService.t(['tab_sun', 'tab_moon', 'tab_star', 'tab_sky'][slotIndex]);
                    icon.className = 'type-icon';
                    iconContainer.appendChild(icon);
                });
            }

            typeLabelContent.appendChild(typeText);
            typeLabelContent.appendChild(iconContainer);

            // Add "not released" indicator for unreleased revelations in EN/JP
            if (currentLang !== 'kr' && isUnreleased(revelation)) {
                const notReleasedLabel = document.createElement('div');
                notReleasedLabel.className = 'not-released-label';
                notReleasedLabel.textContent = getI18nText('label_not_released', 'Not Released');
                typeLabelContent.appendChild(notReleasedLabel);
            }
            typeLabel.appendChild(typeLabelContent);

            // Effect description
            const effectsContainer = document.createElement('div');
            effectsContainer.className = 'effects-container';

            if (revelation.type === 'sub') {
                // For sub revelations, show 2-set and 4-set effects
                const effects = currentRevelationData.sub_effects && currentRevelationData.sub_effects[revelation.name];
                if (effects) {
                    const setLabel2 = window.i18nSetEffect2 || '2세트';
                    const setLabel4 = window.i18nSetEffect4 || '4세트';

                    effectsContainer.innerHTML = `
                        <div class="effect-set">
                            <div class="set-label">${setLabel2}</div>
                            <div class="set-desc">${effects.set2 || ''}</div>
                        </div>
                        <div class="effect-set">
                            <div class="set-label">${setLabel4}</div>
                            <div class="set-desc">${effects.set4 || ''}</div>
                        </div>
                    `;
                }
            } else {
                // For main revelations, show set_effects
                const mainEffects = currentRevelationData.set_effects && currentRevelationData.set_effects[revelation.name];
                if (mainEffects) {
                    // subName이 type이 아닌 것들만
                    effectsContainer.innerHTML = Object.entries(mainEffects)
                        .filter(([subName]) => subName !== 'type')
                        .map(([subName, effect]) => {
                            return `
                            <div class="effect-set">
                                <div class="set-label">${revelationLabel(subName)}</div>
                                <div class="set-desc">${effect}</div>
                            </div>
                        `;
                        }).join('');
                }
            }

            infoContainer.appendChild(typeLabel);
            infoContainer.appendChild(effectsContainer);

            // ---- Characters Accordion ----
            // i18n label
            const tLabel = I18nService.t('label_characters');

            // Helpers
            function getCharacterLabel(koreanCharName, lang) {
                const c = (typeof characterData !== 'undefined') ? characterData[koreanCharName] : null;
                const spanish = window.LufelSpanishNames?.identity(koreanCharName);
                if (spanish) return spanish.codename || spanish.name;
                if (!c) return koreanCharName;
                if (lang === 'en') {
                    const displayCodename = (window.CharacterDataUtils && typeof window.CharacterDataUtils.getDisplayCodename === 'function')
                        ? window.CharacterDataUtils.getDisplayCodename(c, 'en')
                        : (c.codename_en || c.codename || '');
                    if (displayCodename) return displayCodename;
                }
                if (lang === 'jp' && c.name_jp) return c.name_jp;
                if (lang === 'cn' && c.name_cn) return c.name_cn;
                return koreanCharName;
            }
            function buildCharacterDetailUrl(koreanCharName, lang) {
                const safeName = String(koreanCharName || '').trim();
                if (!safeName) return '#';

                const safeLang = lang || ((typeof LanguageRouter !== 'undefined' && LanguageRouter)
                    ? LanguageRouter.getCurrentLanguage()
                    : 'kr');

                if (typeof LanguageRouter !== 'undefined'
                    && LanguageRouter
                    && typeof LanguageRouter.buildCharacterDetailUrl === 'function') {
                    return LanguageRouter.buildCharacterDetailUrl(safeName, safeLang);
                }

                return `/character.html?name=${encodeURIComponent(safeName)}&lang=${safeLang}`;
            }
            function findUsersOfRevelation(koreanRevName) {
                const index = window.revelationCharacterIndex || {};
                if (Array.isArray(index[koreanRevName])) return index[koreanRevName].slice();
                if (typeof characterData === 'undefined') return [];
                const users = [];

                // characterData의 모든 캐릭터를 순회
                Object.keys(characterData).forEach((charName) => {
                    // characterSetting에서 해당 캐릭터의 설정 가져오기
                    const setting = (window.characterSetting && window.characterSetting[charName]) ? window.characterSetting[charName] : null;

                    if (setting) {
                        const mains = Array.isArray(setting.main_revelation) ? setting.main_revelation : [];
                        const subs = Array.isArray(setting.sub_revelation) ? setting.sub_revelation : [];

                        if (mains.includes(koreanRevName) || subs.includes(koreanRevName)) {
                            users.push(charName);
                        }
                    }
                });

                // sort by name
                users.sort((a, b) => a.localeCompare(b, 'ko'));
                return users;
            }

            const accordion = document.createElement('div');
            accordion.className = 'accordion section-card-tail';
            const header = document.createElement('div');
            header.className = 'accordion-header';
            header.setAttribute('aria-expanded', 'false');
            header.innerHTML = `<span>${tLabel}</span><span>+</span>`;
            const content = document.createElement('div');
            content.className = 'accordion-content';

            let populated = false;
            const populateUsers = async () => {
                if (populated) return;
                await prepareRoster();
                if (populated) return;
                populated = true;
                const users = findUsersOfRevelation(koreanName);
                if (users.length) {
                    const grid = document.createElement('div');
                    grid.className = 'user-list';
                    const lang = (typeof LanguageRouter !== 'undefined' && LanguageRouter) ? LanguageRouter.getCurrentLanguage() : 'kr';
                    users
                        .slice()
                        .sort((a, b) => {
                            const aHidden = shouldHideCharacter(a);
                            const bHidden = shouldHideCharacter(b);
                            if (aHidden !== bHidden) return aHidden ? 1 : -1;
                            return a.localeCompare(b, 'ko');
                        })
                        .forEach(u => {
                        const a = document.createElement('a');
                        a.className = 'character-link';
                        a.href = buildCharacterDetailUrl(u, lang);
                        a.dataset.characterName = u;

                        const cimg = document.createElement('img');
                        cimg.className = 'character-img';
                        TierImages.set(cimg, `${BASE_URL}/assets/img/tier/${u}.webp`, '32px');
                        cimg.alt = getCharacterLabel(u, lang);
                        cimg.loading = 'lazy';
                        cimg.onerror = function () { this.onerror = null; this.src = `${BASE_URL}/assets/img/character-half/${u}.webp`; };

                        const icons = document.createElement('span');
                        icons.className = 'char-icons';
                        const cdata = (typeof characterData !== 'undefined') ? characterData[u] : null;
                        const pos = cdata && cdata.position ? cdata.position : '';
                        const ele = cdata && cdata.element ? cdata.element : '';
                        if (pos) {
                            const pi = document.createElement('img');
                            ResponsiveImages.set(pi, `${BASE_URL}/assets/img/character-cards/직업_${pos}.png`, '16px');
                            pi.alt = I18nService.translateTerm(pos);
                            pi.loading = 'lazy';
                            pi.className = 'char-icon';
                            icons.appendChild(pi);
                        }
                        if (ele) {
                            const ei = document.createElement('img');
                            ResponsiveImages.set(ei, `${BASE_URL}/assets/img/character-cards/속성_${ele}.png`, '16px');
                            ei.alt = I18nService.translateTerm(ele);
                            ei.loading = 'lazy';
                            ei.className = 'char-icon';
                            icons.appendChild(ei);
                        }

                        const label = document.createElement('span');
                        label.className = 'character-name';
                        label.textContent = getCharacterLabel(u, lang);

                        a.appendChild(cimg);
                        a.appendChild(icons);
                        a.appendChild(label);
                        if (shouldHideCharacter(u)) {
                            a.classList.add('spoiler');
                            bindSpoilerLink(a);
                        }
                        grid.appendChild(a);
                    });
                    content.appendChild(grid);
                } else {
                    content.textContent = '-';
                }

            };
            populateAccordions.push(populateUsers);

            // Toggle on card click (ignore interactive elements)
            // Removed: card.addEventListener('click'...) - logic moved to separate handlers

            // Also allow toggling by clicking the accordion header directly
            header.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = header.getAttribute('aria-expanded') !== 'true';
                window.disclosureMotion?.cancel(content);
                if (isOpen) {
                    populateUsers().catch(console.warn);
                    content.classList.add('open');
                    window.disclosureMotion?.reveal(content);
                } else if (window.disclosureMotion) {
                    window.disclosureMotion.collapse(content, () => content.classList.remove('open'));
                } else {
                    content.classList.remove('open');
                }
                header.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
                header.lastElementChild.textContent = isOpen ? '−' : '+';
                // Use 'expanded' class for visual style to not conflict with 'active' (filter)
                card.classList.toggle('expanded', isOpen);
            });

            // Make the header interactive-looking
            header.title = getI18nText('tooltip_view_characters', '사용 캐릭터 보기');

            accordion.appendChild(header);
            accordion.appendChild(content);
            infoContainer.appendChild(accordion);

            card.appendChild(imgContainer);
            card.appendChild(infoContainer);
            cardsContainer.appendChild(card);
        });
        window.LufelPageEntrance?.finish();

        for (const element of document.querySelectorAll('[data-tooltip]')) {
            element.title = element.dataset.tooltip;
        }
        const warmUsers = () => Promise.all(populateAccordions.map(populate => populate()))
            .then(() => applyUserListSpoilers(cardsContainer)).catch(console.warn);
        requestAnimationFrame(() => requestAnimationFrame(warmUsers));

        if (!window.__revelationSpoilerSyncBound && window.SpoilerState && typeof window.SpoilerState.subscribe === 'function') {
            window.__revelationSpoilerSyncBound = true;
            window.SpoilerState.subscribe(async () => {
                try {
                    visibleCharacterNames = await loadVisibleCharacterNamesForCurrentLanguage();
                } catch (_) {
                    visibleCharacterNames = null;
                }
                applyUserListSpoilers(cardsContainer);
            });
        }

        // Add filtering functionality
        const checkboxes = document.querySelectorAll('.filter-options input[type="checkbox"]');
        const searchInput = document.getElementById('revelationSearch');
        const dropdown = document.getElementById('searchDropdown');
        const cards = document.querySelectorAll('.card');

        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                clearActiveCardState();
                applyFilters();
            });
        });

        // Add Reset Filter Button
        const filterSection = document.querySelector('.filter-section');
        const resetBtnContainer = document.createElement('div');
        const resetFilterLabel = getI18nText('reset_filter', '필터 초기화');
        resetBtnContainer.className = 'reset-filter-container';
        resetBtnContainer.style.display = 'none';
        resetBtnContainer.innerHTML = `
            <button id="resetFilterBtn" class="reset-filter-btn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" fill="currentColor"/>
                </svg>
                <span>${resetFilterLabel}</span>
            </button>
        `;

        // Insert after filter options but before separator
        filterSection.appendChild(resetBtnContainer);

        // Setup Reset Button Event
        document.getElementById('resetFilterBtn').addEventListener('click', () => {
            deactivateFilter();
        });

        function setCardVisibility(card, shouldShow) {
            if (shouldShow) {
                card.style.display = 'flex';
                card.style.visibility = 'visible';
                card.style.opacity = '1';
                return;
            }

            card.style.display = 'none';
            card.style.visibility = 'hidden';
            card.style.opacity = '0';
        }

        function updateSearchCount(visibleCount) {
            const countText = window.i18nFilteredCount || '전체';
            const countUnit = window.i18nCountUnit !== undefined ? window.i18nCountUnit : (currentLang === 'kr' ? '개' : '');
            searchCount.textContent = `${countText} ${visibleCount}${countUnit}`;
        }

        function clearActiveCardState() {
            if (!activeCard) {
                resetBtnContainer.style.display = 'none';
                return;
            }

            const content = activeCard.querySelector('.accordion-content');
            const header = activeCard.querySelector('.accordion-header');

            if (content) content.classList.remove('open');
            if (header) {
                header.setAttribute('aria-expanded', 'false');
                if (header.lastElementChild) header.lastElementChild.textContent = '+';
            }

            activeCard.classList.remove('expanded');
            activeCard.classList.remove('active');
            activeCard = null;
            resetBtnContainer.style.display = 'none';
        }

        function getSelectedValues(name) {
            return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map(cb => cb.value);
        }

        function getFilteredSubRevelations(selectedElements, selectedEffects) {
            const hasSubFilters = selectedElements.length > 0 || selectedEffects.length > 0;
            if (!hasSubFilters || !currentRevelationData.sub_effects) {
                return new Set(Object.keys(currentRevelationData.sub || {}));
            }

            return new Set(
                Object.entries(currentRevelationData.sub_effects)
                    .filter(([, effects]) => {
                        const elementMatch = selectedElements.length === 0 ||
                            (effects.type && selectedElements.some(element => effects.type.includes(element)));
                        const effectMatch = selectedEffects.length === 0 ||
                            (effects.type && selectedEffects.some(effect => effects.type.includes(effect)));
                        return elementMatch && effectMatch;
                    })
                    .map(([name]) => name)
            );
        }

        function getRelatedMainRevelations(filteredSubRevelations, selectedEffects) {
            const relatedMainRevelations = new Set();
            if (!currentRevelationData.main) {
                return relatedMainRevelations;
            }

            const excludedMainRevelations = new Set();
            const effectExclusions = currentRevelationData.filter_exclusions && currentRevelationData.filter_exclusions.effect;
            if (effectExclusions && Array.isArray(selectedEffects)) {
                selectedEffects.forEach((effect) => {
                    const excludedNames = effectExclusions[effect];
                    if (Array.isArray(excludedNames)) {
                        excludedNames.forEach((name) => excludedMainRevelations.add(name));
                    }
                });
            }

            Object.entries(currentRevelationData.main).forEach(([mainName, subNames]) => {
                if (!excludedMainRevelations.has(mainName) && Array.isArray(subNames) && subNames.some(subName => filteredSubRevelations.has(subName))) {
                    relatedMainRevelations.add(mainName);
                }
            });

            return relatedMainRevelations;
        }

        function renderSearchDropdown() {
            dropdown.innerHTML = '';
            dropdown.style.display = 'none';
        }

        function applyFilters() {
            // Also hide reset button if no active card (normal filtering)
            if (!activeCard) {
                resetBtnContainer.style.display = 'none';
            }

            const selectedTypes = getSelectedValues('type');
            const selectedElements = getSelectedValues('element');
            const selectedEffects = getSelectedValues('effect');

            const cards = document.querySelectorAll('.card');
            const searchValue = normalizeSearchText(searchInput.value);
            const hasSubFilters = selectedElements.length > 0 || selectedEffects.length > 0;
            let visibleCount = 0;

            // 현재 언어에 맞는 데이터 가져오기
            const currentRevelationData = getCurrentRevelationData();

            // List of filtered sub revelations
            const filteredSubRevelations = getFilteredSubRevelations(selectedElements, selectedEffects);

            // Find main revelations related to filtered sub revelations
            const relatedMainRevelations = getRelatedMainRevelations(filteredSubRevelations, selectedEffects);

            cards.forEach(card => {
                const type = card.dataset.type;
                const name = card.dataset.name;
                const searchText = card.dataset.searchText || '';

                const typeMatch = selectedTypes.length === 0 || selectedTypes.includes(type);
                const filterMatch = type === 'sub'
                    ? (!hasSubFilters || filteredSubRevelations.has(name))
                    : (!hasSubFilters || relatedMainRevelations.has(name));
                const searchMatch = searchValue === '' || searchText.includes(searchValue);
                const shouldShow = typeMatch && filterMatch && searchMatch;

                setCardVisibility(card, shouldShow);
                if (shouldShow) {
                    visibleCount++;
                }
            });

            // Update search count
            const countText = window.i18nFilteredCount || '전체';
            const countUnit = window.i18nCountUnit !== undefined ? window.i18nCountUnit : (currentLang === 'kr' ? '개' : '');
            updateSearchCount(visibleCount);
        }

        // Search functionality implementation
        searchInput.addEventListener('input', () => {
            clearActiveCardState();
            renderSearchDropdown();
            applyFilters();
        });

        // Search filtering function
        function filterBySearch() {
            applyFilters();
        }

        let activeCard = null; // Track currently active card

        // Handle card click events (For Filter/Selection Only)
        cards.forEach(card => {
            card.addEventListener('click', (e) => {
                // Prevent bubbling if clicking inside specific interactive elements
                const target = e.target;
                if (target.closest('.accordion-header') || target.closest('a') || target.closest('button')) {
                    // These interactions are handled separately
                    return;
                }

                const clickedName = card.getAttribute('data-name');
                const cardType = card.getAttribute('data-type');

                // Toggle selection
                if (activeCard === card) {
                    deactivateFilter();
                } else {
                    activateFilter(card, clickedName, cardType);
                }
            });
        });

        function activateFilter(card, name, type) {
            if (activeCard) {
                activeCard.classList.remove('active');
            }

            activeCard = card;
            card.classList.add('active');

            // Show reset button
            resetBtnContainer.style.display = 'flex';

            // Scroll to top of cards container nicely
            const containerTop = document.getElementById('revelationCards').offsetTop - 100;
            window.scrollTo({ top: containerTop, behavior: 'smooth' });

            // 현재 언어에 맞는 데이터 가져오기
            const currentRevelationData = getCurrentRevelationData();

            let relatedRevelations = [];
            if (type === 'main' && currentRevelationData.main) {
                // For main revelations, get all connected sub revelations
                relatedRevelations = currentRevelationData.main[name] || [];
                relatedRevelations.push(name);
            } else if (type === 'sub' && currentRevelationData.main) {
                // For sub revelations, keep the clicked sub visible and show only main revelations that contain it
                Object.entries(currentRevelationData.main).forEach(([mainName, subNames]) => {
                    if (Array.isArray(subNames) && subNames.includes(name)) {
                        relatedRevelations.push(mainName);
                    }
                });
                relatedRevelations.push(name);
            }

            let visibleCount = 0;
            cards.forEach(c => {
                const cardName = c.getAttribute('data-name');
                const shouldShow = relatedRevelations.includes(cardName);

                setCardVisibility(c, shouldShow);
                if (shouldShow) {
                    visibleCount++;
                }
            });

            // Update search count for related revelations
            const countText = window.i18nFilteredCount || '전체';
            const countUnit = window.i18nCountUnit !== undefined ? window.i18nCountUnit : (currentLang === 'kr' ? '개' : '');
            updateSearchCount(visibleCount);
        }

        function deactivateFilter() {
            clearActiveCardState();
            dropdown.style.display = 'none';
            applyFilters();
        }

        applyFilters();
    } // initializePageContent 함수 종료
