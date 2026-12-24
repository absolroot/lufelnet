    function fetchWithRevalidate(url, options = {}) {
        return fetch(url, { cache: 'no-cache', ...options });
    }

    (function initCharacterPerf() {
        const enabled = new URLSearchParams(window.location.search).get('perf') === '1';
        const store = window.__CHAR_PERF__ || {};
        store.enabled = !!enabled;
        store.marks = Array.isArray(store.marks) ? store.marks : [];
        store.mark = function (label) {
            if (!this.enabled) return;
            const entry = { label, ts: Date.now() };
            this.marks.push(entry);
            try { console.log(`[CHAR_PERF] ${label}`, entry.ts); } catch (_) { }
        };
        window.__CHAR_PERF__ = store;
    })();

    const CHAR_TRANSLATE_DEBOUNCE_MS = 120;
    let charTranslateTimer = null;
    let charTranslateInFlight = false;
    let charTranslateQueuedRoot = null;

    function runTranslateNow(root = document) {
        if (typeof window.translateStatTexts === 'function') {
            window.translateStatTexts(root);
            return;
        }
        if (window.I18NUtils && typeof I18NUtils.translateStatTexts === 'function') {
            I18NUtils.translateStatTexts(root);
        }
    }

    function scheduleTranslate(root = document) {
        const targetRoot = root || document;
        if (charTranslateTimer) clearTimeout(charTranslateTimer);
        charTranslateTimer = setTimeout(() => {
            if (charTranslateInFlight) {
                charTranslateQueuedRoot = targetRoot;
                return;
            }
            charTranslateInFlight = true;
            try {
                runTranslateNow(targetRoot);
            } catch (e) {
                console.warn('[SAFE:scheduleTranslate]', e);
            } finally {
                charTranslateInFlight = false;
                if (charTranslateQueuedRoot) {
                    const queued = charTranslateQueuedRoot;
                    charTranslateQueuedRoot = null;
                    scheduleTranslate(queued);
                }
            }
        }, CHAR_TRANSLATE_DEBOUNCE_MS);
    }

    function runWhenIdle(task, timeout = 300) {
        if (typeof task !== 'function') return;
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(() => {
                try { task(); } catch (e) { console.warn('[SAFE:runWhenIdle]', e); }
            }, { timeout });
            return;
        }
        setTimeout(() => {
            try { task(); } catch (e) { console.warn('[SAFE:runWhenIdle]', e); }
        }, 0);
    }

    window.scheduleTranslate = scheduleTranslate;

    document.addEventListener('DOMContentLoaded', async function () {
      try {
        // 안전 실행 유틸리티: 개별 블록에서 오류가 나도 전체 흐름을 막지 않음
        const safeRun = (name, fn) => { try { return fn && fn(); } catch (e) { console.warn(`[SAFE:${name}]`, e); } };
        const safeAwait = async (name, promise) => { try { return await promise; } catch (e) { console.warn(`[SAFE:${name}]`, e); return undefined; } };
        const safeAddEvent = (el, evt, handler, name = 'event') => {
            try {
                if (el && el.addEventListener) {
                    el.addEventListener(evt, (...args) => { try { handler && handler(...args); } catch (e) { console.warn(`[SAFE:${name}:${evt}]`, e); } });
                }
            } catch (e) { console.warn(`[SAFE:addEvent:${name}]`, e); }
        };

        const pageLang = getCharacterDataLanguage();
        const currentLang = pageLang;
        const characterName = new URLSearchParams(location.search).get('name') || window.__CHARACTER_DEFAULT || '';
        const character = window.characterData?.[characterName];
        if (!character) {
            console.error('Character not found');
            return;
        }

        const settingReady = loadPerCharacterResource(characterName, { fileBase: 'setting', globalVarName: 'characterSetting' });
        const statsReady = window.ensureCharacterBasicStats?.() || loadPerCharacterResource(characterName, { fileBase: 'base_stats', globalVarName: 'basicStatsData' });
        const reviewReady = loadPerCharacterResource(characterName, {
            fileBase: 'review', globalVarName: 'characterReview', scanPrefixes: ['characterReview_']
        });
        const languageReady = safeAwait('loadLanguageData', loadLanguageData());
        const revelationReady = safeAwait('loadRevelationDataByLanguage', loadRevelationDataByLanguage());

        try {
            if (window.I18nService && typeof window.I18nService.init === 'function') {
                await window.I18nService.init('character', window.__CHARACTER_ES_TEXT ? 'es' : pageLang);
            }
        } catch (e) { console.warn('[SAFE:I18nService.init]', e); }
        document.documentElement.classList.remove('i18n-loading');

        try {
            const homeLink = document.getElementById('character-home-link');
            const listLink = document.getElementById('character-list-link');
            const pathLangMatch = (window.location.pathname || '').match(/^\/(kr|en|jp|cn|es)\//);
            const langPrefix = pathLangMatch
                ? `/${pathLangMatch[1]}`
                : (pageLang && pageLang !== 'kr' ? `/${pageLang}` : '');
            if (homeLink) {
                homeLink.href = `${langPrefix || ''}/`;
                homeLink.textContent = getCharacterI18nText('nav.home', '홈');
            }
            if (listLink) {
                listLink.href = `${langPrefix || ''}/character/`;
                listLink.textContent = getCharacterI18nText('navCurrent', '괴도');
            }
        } catch (e) { console.warn('[SAFE:nav-i18n]', e); }

        safeRun('Navigation.load', () => Navigation.load('character', 1));
        safeRun('VersionChecker.check', () => VersionChecker.check());

        // 통합 per-character 로더 (review / base_stats / operation / party)
        async function loadPerCharacterResource(name, opts) {
            const {
                fileBase,          // 'review' | 'base_stats' | 'operation' | 'party'
                globalVarName,     // 'characterReview' | 'basicStatsData' | 'operationData' | 'recommendParty'
                scanPrefixes = []  // e.g., ['characterReview_']
            } = opts || {};
            if (!name || !fileBase || !globalVarName) return false;
            try {
                window[globalVarName] = window[globalVarName] || {};
                const _BASE = (typeof window !== 'undefined' && window.BASE_URL) ? window.BASE_URL : '';
                const resourceHashes = window.__CHARACTER_RESOURCE_HASHES && window.__CHARACTER_RESOURCE_HASHES[name];
                const initialHashes = window.__CHARACTER_INITIAL_RESOURCE_HASHES[name];
                const contentHash = initialHashes?.[fileBase] || resourceHashes?.[fileBase];
                if (initialHashes && !contentHash && (fileBase === 'innate' || fileBase === 'party')) return false;
                const cacheQuery = contentHash ? `h=${encodeURIComponent(contentHash)}` : `v=${encodeURIComponent(APP_VERSION)}`;
                const baseJs = `${_BASE}/data/characters/${encodeURIComponent(name)}/${fileBase}.js?${cacheQuery}`;

                // party.js 는 없는 캐릭터가 많으므로, <script> 삽입 대신 fetch로 조용히 시도
                if (fileBase === 'party' || fileBase === 'innate') {
                    try {
                        const resp = contentHash ? await fetch(baseJs) : await fetchWithRevalidate(baseJs);
                        if (!resp || !resp.ok) {
                            // 파일이 없으면 조용히 실패 처리 (404 등 콘솔 에러 최소화)
                            return false;
                        }
                        const scriptText = await resp.text();
                        // 전역 컨텍스트에서 실행 (window.recommendParty[...] 채움)
                        new Function(scriptText)();
                        return !!(window[globalVarName] && window[globalVarName][name]);
                    } catch (e) {
                        console.warn(`[SAFE:loadPerCharacterResource:${fileBase}:fetch]`, e);
                        return false;
                    }
                }
                const loadJs = () => new Promise((resolve) => {
                    try {
                        const s = document.createElement('script');
                        s.src = baseJs;
                        s.onload = () => {
                            // 표준 경로 체크
                            if (window[globalVarName] && window[globalVarName][name]) {
                                resolve(true);
                                return;
                            }

                            // setting.js의 경우, characterSetting 객체의 모든 키를 확인하여 일치하는 키 찾기
                            if (fileBase === 'setting' && globalVarName === 'characterSetting') {
                                if (window.characterSetting) {
                                    // 정확한 키로 확인
                                    if (window.characterSetting[name]) {
                                        resolve(true);
                                        return;
                                    }
                                    // 모든 키를 확인하여 공백이나 특수문자 차이 무시하고 매칭
                                    const keys = Object.keys(window.characterSetting);
                                    const matchedKey = keys.find(key => {
                                        // 정확히 일치하거나, 공백 정규화 후 일치
                                        return key === name ||
                                            key.trim() === name.trim() ||
                                            key.replace(/\s+/g, ' ') === name.replace(/\s+/g, ' ');
                                    });
                                    if (matchedKey) {
                                        // 매칭된 키로 데이터 복사 (원본 키는 유지)
                                        window.characterSetting[name] = window.characterSetting[matchedKey];
                                        resolve(true);
                                        return;
                                    }
                                }
                            }

                            // 변수명 프리픽스 스캔 (레거시 파일 지원)
                            try {
                                if (Array.isArray(scanPrefixes) && scanPrefixes.length > 0) {
                                    const keys = Object.keys(window).filter(k => scanPrefixes.some(p => k.startsWith(p)));
                                    for (const k of keys) {
                                        const val = window[k];
                                        if (val && typeof val === 'object') {
                                            window[globalVarName][name] = val;
                                            break;
                                        }
                                    }
                                }
                            } catch (_) { }
                            resolve(!!(window[globalVarName] && window[globalVarName][name]));
                        };
                        s.onerror = () => resolve(false);
                        document.head.appendChild(s);
                    } catch (e) {
                        console.warn(`[SAFE:loadPerCharacterResource:${fileBase}:script]`, e);
                        resolve(false);
                    }
                });
                const ok = await loadJs();
                if (ok) return true;

            } catch (e) {
                console.warn('[SAFE:loadPerCharacterResource]', e);
            }
            return false;
        }

        // 전역 스텁 보장(초기 실행 시 참조 오류 방지)
        try {
            window.characterReview = window.characterReview || {};
            window.basicStatsData = window.basicStatsData || {};
            window.operationData = window.operationData || {};
            window.recommendParty = window.recommendParty || {};
            window.characterSkillsData = window.characterSkillsData || {};
            window.ritualData = window.ritualData || {};
            window.WeaponData = window.WeaponData || {};
            // 심상 코어(innate) 데이터 전역 스텁
            window.innateData = window.innateData || {};
            // 캐릭터 세팅 데이터 전역 스텁
            window.characterSetting = window.characterSetting || {};
            // 리코·매화 전용 계산기 전역 스텁
            window.RikoCalc = window.RikoCalc || {};
            // 코로마루 전용 계산기 전역 스텁
            window.KoromaruCalc = window.KoromaruCalc || {};
            // 아란 전용 계산기 전역 스텁
            window.AranCalc = window.AranCalc || {};
            // 마유미 전용 계산기 전역 스텁
            window.MayumiCalc = window.MayumiCalc || {};
            // 카타야마 전용 계산기 전역 스텁
            window.KatayamaCalc = window.KatayamaCalc || {};
            // 이치고·여름 전용 최대 생명력 계산기 전역 스텁
            window.IchigoSummerCalc = window.IchigoSummerCalc || {};
            // 미쿠 전용 페이지 보정 전역 스텁
            window.MikuCalc = window.MikuCalc || {};
        } catch (e) { console.warn('[SAFE:init-globals]', e); }

        async function loadCharacterDataAll(name) {
            const tasks = [
                loadPerCharacterResource(name, { fileBase: 'operation', globalVarName: 'operationData' }),
                loadPerCharacterResource(name, { fileBase: 'party', globalVarName: 'recommendParty' }),
                loadPerCharacterResource(name, { fileBase: 'skill', globalVarName: 'characterSkillsData' }),
                loadPerCharacterResource(name, { fileBase: 'ritual', globalVarName: 'ritualData' }),
                loadPerCharacterResource(name, { fileBase: 'weapon', globalVarName: 'WeaponData' }),
                // 심상 코어(innate) 데이터 로드
                loadPerCharacterResource(name, { fileBase: 'innate', globalVarName: 'innateData' })
            ];

            // J&C 전용 아이콘 스크립트는 해당 캐릭터일 때만 로드
            if (name === 'J&C' || name === '쥐스틴 & 카롤린' || name === '쥐스틴&카롤린') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'JC_icons', globalVarName: 'JCIcons' }));
            }

            // 몽타뉴·백조 전용 모드 선택 스크립트 로드
            if (name === '몽타뉴·백조' || name === '코토네 몽타뉴·백조') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'MONT2_icons', globalVarName: 'MONT2Icons' }));
            }

            // 엘리자베스 전용 속성 아이콘 스크립트 로드
            if (name === '엘리자베스') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'elizabeth_icons', globalVarName: 'ElizabethIcons' }));
            }

            // 리코·매화 전용 스탯 계산기 로드
            if (name === '리코·매화') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'riko_calc', globalVarName: 'RikoCalc' }));
            }

            // 코로마루 전용 효과명중 계산기 로드
            if (name === '코로마루') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'koromaru_calc', globalVarName: 'KoromaruCalc' }));
            }

            // 아란 전용 효과명중 계산기 로드
            if (name === '아란') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'aran_calc', globalVarName: 'AranCalc' }));
            }

            // 마유미 전용 속도 계산기 로드
            if (name === '마유미') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'mayumi_calc', globalVarName: 'MayumiCalc' }));
            }

            // 카타야마 전용 속도 계산기 로드
            if (name === '카타야마') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'katayama_calc', globalVarName: 'KatayamaCalc' }));
            }

            // 이치고·여름 전용 최대 생명력 계산기 로드
            if (name === '이치고·여름') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'ichigo_summer_calc', globalVarName: 'IchigoSummerCalc' }));
            }

            // 미쿠 전용 페이지 보정 로드
            if (name === '미쿠') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'miku_calc', globalVarName: 'MikuCalc' }));
            }

            // 안·댄싱 스타 전용 운영 시뮬레이터 로드
            if (name === '안·댄싱 스타') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'ann_calc', globalVarName: 'AnnCalc' }));
            }

            // 코토네 전용 의식별 운영 선택기 로드
            if (name === '코토네') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'kotone_calc', globalVarName: 'KotoneCalc' }));
                tasks.push(loadPerCharacterResource(name, { fileBase: 'kotone_theme', globalVarName: 'KotoneTheme' }));
            }

            // 아야카·여름 전용 운영 시뮬레이터 로드
            if (name === '아야카·여름') {
                tasks.push(loadPerCharacterResource(name, { fileBase: 'ayaka_summer_calc', globalVarName: 'AyakaSummerCalc' }));
            }

            await Promise.all(tasks.map(t => safeAwait('loadPerCharacterResource', t)));
        }

        // 기본 스탯 렌더러 ('.stats-main .stats-grid' 채움)
        function fillBasicStats(name) {
            try {
                const grid = document.querySelector('.stats-main .stats-grid');
                if (!grid) return;
                const data = (window.basicStatsData && window.basicStatsData[name]) ? window.basicStatsData[name] : null;
                if (!data) return;
                const pick = (obj) => {
                    if (!obj || typeof obj !== 'object') return null;
                    // 우선순위: a0_lv1 -> a0_lv80 -> a1_lv80 -> 최상위
                    const candidate = obj.a0_lv1 || obj.a0_lv80 || obj.a1_lv80 || obj;
                    const floorStat = (value) => {
                        const numeric = Number(value);
                        return Number.isFinite(numeric) ? Math.floor(numeric) : value;
                    };
                    const map = {
                        '생명': floorStat(candidate.HP ?? candidate.hp ?? 0),
                        '공격력': floorStat(candidate.attack ?? 0),
                        '방어력': floorStat(candidate.defense ?? 0),
                        '속도': candidate.speed ?? 0,
                        'SP': candidate.SP ?? candidate.sp ?? 0
                    };
                    return map;
                };
                const values = pick(data);
                if (!values) return;
                // 라벨별 값 주입
                const rows = grid.querySelectorAll('.stat-row');
                rows.forEach((row) => {
                    const labelEl = row.querySelector('.label');
                    const valueEl = row.querySelector('.value');
                    if (!labelEl || !valueEl) return;
                    const key = labelEl.textContent.trim();
                    if (Object.prototype.hasOwnProperty.call(values, key)) {
                        valueEl.textContent = values[key];
                    }
                });
            } catch (e) {
                console.warn('[SAFE:fillBasicStats]', e);
            }
        }

        async function loadLanguageData() {
            const currentLang = getCharacterDataLanguage();
            if (currentLang !== 'en' && currentLang !== 'jp') return;

            try {
                const base = (typeof BASE_URL !== 'undefined') ? BASE_URL : '';
                const langUrl = `${base}/data/character_info_glb.js?h=${window.__CHARACTER_DETAIL_ASSET_HASHES__?.characterInfoGlb || ''}`;
                const response = await fetchWithRevalidate(langUrl);
                if (!response.ok) return;

                const langScriptText = await response.text();
                const { characterData: langCharacterData } = extractDataFromScript(langScriptText);
                if (!langCharacterData || typeof langCharacterData !== 'object') return;

                const applyGlbOverrides = (target, source) => {
                    if (!target || !source) return;
                    if (source.limit !== undefined) target.limit = source.limit;
                    if (source.release_order !== undefined) target.release_order = source.release_order;
                    target.has_innate_glb = source.has_innate === true;
                    if (source.tag) target.tag = source.tag;
                    if (source.role) target.role = source.role;
                };

                window.characterData = window.characterData || {};

                Object.keys(langCharacterData).forEach((characterKey) => {
                    const baseEntry = window.characterData[characterKey];
                    const langEntry = langCharacterData[characterKey];
                    if (!baseEntry || !langEntry) return;

                    applyGlbOverrides(baseEntry, langEntry);

                    if (typeof characterData !== 'undefined' && characterData && characterData[characterKey] && characterData[characterKey] !== baseEntry) {
                        applyGlbOverrides(characterData[characterKey], langEntry);
                    }
                });
            } catch (error) {
                console.warn('[SAFE:loadLanguageData]', error);
            }
        }

        safeRun('set-name', () => {
            const names = { en: character.name_en, jp: character.name_jp, cn: character.name_cn };
            window.setCharacterHeaderName(currentLang === 'cn' ? (names.cn || '') : (names[currentLang] || character.name || characterName));
        });

        try {
            const codeNameLabel = `${getCharacterI18nText('characterDetailCodeName', '코드네임')} `;
            const codeEl = document.querySelector('.code-name');
            if (codeEl) {
                const code = window.CharacterDataUtils?.getDisplayCodename?.(character, currentLang)
                    || (currentLang === 'en' && character.codename_en) || character.codename || '';
                const displayCode = window.LufelSpanishNames?.identity(characterName)?.codename || code;
                codeEl.innerHTML = `
                    <span class="label">${codeNameLabel}</span><span class="value">${displayCode}</span>
                `;
            }
            const personaLabels = { kr: '페르소나', en: 'Persona', jp: 'ペルソナ', cn: '人格面具' };
            const personaFallback = personaLabels[currentLang] || personaLabels.kr;
            const translatedPersonaLabel = getCharacterI18nText('characterDetailPersona', personaFallback);
            const personaLabel = translatedPersonaLabel === personaLabels.kr ? personaFallback : translatedPersonaLabel;
            const personaValue = currentLang === 'en' && character.persona_en ? (window.I18N_PAGE_CHARACTER_ES?.partnerPersonaNames?.[character.persona_en] || character.persona_en) :
                currentLang === 'jp' && character.persona_jp ? character.persona_jp :
                    currentLang === 'cn' ? (character.persona_cn || '') :
                    character.persona || '';
            const personaEl = document.querySelector('.persona-name');
            if (personaEl) {
                if (character.hidePersonaName) {
                    personaEl.innerHTML = '';
                    personaEl.style.display = 'none';
                } else {
                    personaEl.innerHTML = `
                        <span class="label">${personaLabel} </span><span class="value">${personaValue}</span>
                    `;
                    if (currentLang === 'cn' && !personaValue) {
                        personaEl.style.display = 'none';
                    }
                }
            }
        } catch (e) { console.warn('[SAFE:code-persona]', e); }

        // 속성 아이콘 설정
        try {
            if (character.element) {
                const elementIcons = document.querySelector('.element-icons');
                if (elementIcons) elementIcons.innerHTML = `<img ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/character-cards/속성_${character.element}.png`, character.element === '주원' ? '34px' : '40px')} alt="${character.element}">`;
            }
        } catch (e) { console.warn('[SAFE:element-icon]', e); }

        // 직업 아이콘 및 이름 설정
        try {
            if (character.position) {
                const positionIcon = document.querySelector('.position-icon');
                if (positionIcon) positionIcon.innerHTML = `<img ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/character-cards/직업_${character.position}.png`, '40px')} alt="${character.position}">`;
            }
        } catch (e) { console.warn('[SAFE:position-icon]', e); }

        // 약점/내성 설정 (데이터가 있을 경우에만)
        const resistanceIcons = document.querySelector('.resistance-icons');
        try {
            if (character.resistances && Array.isArray(character.resistances)) {
                character.resistances.forEach(res => {
                    const icon = document.createElement('div');
                    icon.className = `resistance-icon ${res.type}`;
                    icon.innerHTML = `<img ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/character-cards/속성_${res.element}.png`, '24px')} alt="${res.element}">`;
                    resistanceIcons.appendChild(icon);
                });
            }
        } catch (e) { console.warn('[SAFE:resistances]', e); }

        // 스탯 설정 (데이터가 있을 경우에만)
        try {
            if (character.stats) {
                const statGrid = document.querySelector('.stat-grid');
                if (!statGrid) throw new Error('statGrid not found');
                statGrid.innerHTML = `
                <div class="stat-item">
                    <span class="stat-label">공격력</span>
                    <span class="stat-value">${character.stats.attack || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">방어력</span>
                    <span class="stat-value">${character.stats.defense || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">생명</span>
                    <span class="stat-value">${character.stats.hp || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">SP</span>
                    <span class="stat-value">${character.stats.sp || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">속도</span>
                    <span class="stat-value">${character.stats.speed || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">크리티컬 확률</span>
                    <span class="stat-value">${character.stats.critRate || 0}%</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">크리티컬 효과</span>
                    <span class="stat-value">${character.stats.critDmg || 0}%</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">효과 명중</span>
                    <span class="stat-value">${character.stats.effectHit || 0}%</span>
                </div>
            `;
            }
        } catch (e) { console.warn('[SAFE:stat-grid]', e); }


        window.markCharacterHeaderReady?.('detail');
        document.documentElement.classList.remove('skel');

        const headerReady = Promise.all([settingReady, languageReady, revelationReady]).then(() => {
            safeRun('fillSettingsInfo-after-load', () => window.fillSettingsInfo?.(character));
            safeRun('fillRoleAndTag', () => window.fillRoleAndTag?.());
            safeRun('applyCharacterVideo', () => window.applyCharacterVideo?.(characterName, character));
        });
        const basicStatsReady = statsReady.then(() => safeRun('fillBasicStats', () => fillBasicStats(characterName)));
        let spanishReview = window.__CHARACTER_ES_TEXT?.review;
        const renderedReview = reviewReady.then(() => {
            const review = window.characterReview?.[characterName];
            const es = window.__CHARACTER_ES_TEXT;
            if (es?.reviewTableHeaders && spanishReview) {
                const reference = es.mechanicsRegion === 'kr-cn' ? review?.review : review?.review_en;
                const table = reference?.match(/<table\b[^>]*>[\s\S]*?<\/table>/i)?.[0] || '';
                const translatedTable = table.replace(/<th>([^<]*)<\/th>/g, (_, title) => `<th>${es.reviewTableHeaders[title] || title}</th>`);
                const reviewText = spanishReview.review.replace('{table}', translatedTable);
                spanishReview = { ...spanishReview, review: window.formatSpanishCharacterNumbers(reviewText) };
            }
            renderCharacterReview();
        });

        await Promise.all([
            headerReady, basicStatsReady, renderedReview,
            safeAwait('loadCharacterDataAll', loadCharacterDataAll(characterName))
        ]);
        safeRun('fillOperationInfo-immediate', () => {
            if (typeof window.fillOperationInfo === 'function') {
                window.fillOperationInfo(characterName);
            }
        });
        // 스킬 정보 렌더는 per-character skill 로드 이후에 호출 (언어별 분기 포함)
        safeRun('fillSkillsInfo', () => { if (typeof fillSkillsInfo === 'function') { fillSkillsInfo(characterName); } });
        // 심상 코어(innate) 정보 렌더
        safeRun('fillInnateInfo', () => { if (typeof fillInnateInfo === 'function') { fillInnateInfo(characterName); } });

        // per-character 의식/스킬/무기(기본 KR) 준비
        const ritual = (window.ritualData && window.ritualData[characterName]) ? window.ritualData[characterName] : {};

        let localizedSkills = null;
        let localizedRitual = null;
        let localizedWeapon = null;

        if (currentLang !== 'kr') {
            // 언어별 데이터 파일 동적 로드
            try {
                if (window.getSpanishCharacterResource && characterName === window.__CHARACTER_DEFAULT) {
                    localizedSkills = window.getSpanishCharacterResource(characterName, 'skill');
                    localizedRitual = window.getSpanishCharacterResource(characterName, 'ritual');
                    localizedWeapon = window.getSpanishCharacterResource(characterName, 'weapon');
                } else if (currentLang === 'en') {
                    // 영어 데이터는 window 객체에서 직접 접근
                    if (window.enCharacterSkillsData && window.enCharacterSkillsData[characterName]) {
                        localizedSkills = window.enCharacterSkillsData[characterName];
                    }
                    if (window.enCharacterRitualData && window.enCharacterRitualData[characterName]) {
                        localizedRitual = window.enCharacterRitualData[characterName];
                    }
                    if (window.enCharacterWeaponData && window.enCharacterWeaponData[characterName]) {
                        localizedWeapon = window.enCharacterWeaponData[characterName];
                    }
                } else if (currentLang === 'jp') {
                    // 일본어 데이터는 window 객체에서 직접 접근
                    if (window.jpCharacterSkillsData && window.jpCharacterSkillsData[characterName]) {
                        localizedSkills = window.jpCharacterSkillsData[characterName];
                    }
                    if (window.jpCharacterRitualData && window.jpCharacterRitualData[characterName]) {
                        localizedRitual = window.jpCharacterRitualData[characterName];
                    }
                    if (window.jpCharacterWeaponData && window.jpCharacterWeaponData[characterName]) {
                        localizedWeapon = window.jpCharacterWeaponData[characterName];
                    }
                } else if (currentLang === 'cn') {
                    if (window.cnCharacterSkillsData && window.cnCharacterSkillsData[characterName]) {
                        localizedSkills = window.cnCharacterSkillsData[characterName];
                    }
                    if (window.cnCharacterRitualData && window.cnCharacterRitualData[characterName]) {
                        localizedRitual = window.cnCharacterRitualData[characterName];
                    }
                    if (window.cnCharacterWeaponData && window.cnCharacterWeaponData[characterName]) {
                        localizedWeapon = window.cnCharacterWeaponData[characterName];
                    }
                }

                /*console.log('언어별 데이터 로드 결과:', {
                    lang: currentLang,
                    skills: !!localizedSkills,
                    ritual: !!localizedRitual,
                    weapon: !!localizedWeapon
                });*/
            } catch (e) {
                console.log('언어별 데이터 로드 실패:', e);
            }
        }

        // 캐릭터 리뷰 렌더링 함수

        // 안전하게 리뷰 + Pros/Cons 렌더링
        function renderCharacterReview() {
            try {
                const reviewContainer = document.getElementById('character-review');
                if (!reviewContainer) throw new Error('reviewContainer not found');
                const ReviewCard = document.querySelector('.review-card');
                const characterReviewData = window.characterReview?.[characterName] || {};
                const getLocalizedField = (baseKey) => {
                    if (window.__CHARACTER_ES_TEXT) return spanishReview?.[baseKey] ?? '';
                    if (currentLang === 'en' && typeof characterReviewData[`${baseKey}_en`] !== 'undefined') {
                        return characterReviewData[`${baseKey}_en`];
                    } else if (currentLang === 'jp' && typeof characterReviewData[`${baseKey}_jp`] !== 'undefined') {
                        return characterReviewData[`${baseKey}_jp`];
                    } else if (currentLang === 'cn') {
                        if (typeof characterReviewData[`${baseKey}_cn`] !== 'undefined') {
                            return characterReviewData[`${baseKey}_cn`];
                        }
                        return '';
                    }
                    return characterReviewData[baseKey];
                };

                // 리뷰 본문 처리
                let currentReview = getLocalizedField('review');
                let hasReview = !!(currentReview && String(currentReview).trim().length > 0);
                if (hasReview) {
                    const normalized = String(currentReview)
                        .replace(/\uFF0A/g, '*')
                        .replace(/\u2217/g, '*')
                        .replace(/[\u200B-\u200D\uFEFF]/g, '')
                        .replace(/[\u200E\u200F]/g, '')
                        .replace(/[\u202A-\u202E]/g, '')
                        .replace(/\u00AD/g, '')
                        .replace(/\u2060/g, '')
                        .replace(/\u00A0/g, ' ');

                    let htmlContent = marked.parse(normalized);
                    if (htmlContent.includes('**')) {
                        htmlContent = htmlContent.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
                    }
                    reviewContainer.innerHTML = htmlContent;
                    reviewContainer.style.display = '';
                } else {
                    reviewContainer.innerHTML = '';
                    reviewContainer.style.display = 'none';
                }

                // Pros/Cons 처리
                const rawPros = getLocalizedField('pros');
                const rawCons = getLocalizedField('cons');
                const normalizeListItems = (val) => {
                    if (!val) return [];
                    if (Array.isArray(val)) {
                        return val.map((s) => String(s).trim()).filter((s) => s.length > 0);
                    }
                    return String(val)
                        .split(/\r?\n/)
                        .map((line) => line.trim().replace(/^[-*•]\s*/, ''))
                        .filter((line) => line.length > 0);
                };
                const prosItems = normalizeListItems(rawPros);
                const consItems = normalizeListItems(rawCons);
                const hasProsOrCons = prosItems.length > 0 || consItems.length > 0;

                // 라벨 (다국어)
                const labelMap = {
                    'kr': { pros: '장점', cons: '단점' },
                    'en': { pros: 'Pros', cons: 'Cons' },
                    'jp': { pros: '長所', cons: '短所' },
                    'cn': { pros: '优点', cons: '缺点' }
                };
                const labels = window.__CHARACTER_ES_TEXT ? { pros: 'Puntos fuertes', cons: 'Puntos débiles' } : (labelMap[currentLang] || labelMap.kr);

                // 기존 Pros/Cons 섹션 제거 후 다시 생성 (중복 방지)
                const existingPC = document.querySelector('.pros-cons-group');
                if (existingPC && existingPC.parentNode) {
                    existingPC.parentNode.removeChild(existingPC);
                }

                if (hasProsOrCons && ReviewCard) {
                    const pcGroup = document.createElement('div');
                    pcGroup.className = 'setting-group pros-cons-group';

                    const makeSection = (title, items, type) => {
                        const sec = document.createElement('div');
                        sec.className = 'setting-section pros-cons-section';

                        const h3 = document.createElement('h3');
                        h3.className = `pros-cons-title ${type === 'pros' ? 'pros-title' : 'cons-title'}`;
                        h3.textContent = title;
                        sec.appendChild(h3);

                        const listWrap = document.createElement('div');
                        listWrap.className = 'pros-cons-list';
                        const ul = document.createElement('ul');
                        items.forEach((it) => {
                            const li = document.createElement('li');
                            li.textContent = it;
                            ul.appendChild(li);
                        });
                        listWrap.appendChild(ul);
                        sec.appendChild(listWrap);
                        return sec;
                    };

                    if (prosItems.length > 0) {
                        pcGroup.appendChild(makeSection(labels.pros, prosItems, 'pros'));
                    }
                    if (consItems.length > 0) {
                        pcGroup.appendChild(makeSection(labels.cons, consItems, 'cons'));
                    }

                    // 리뷰 유무에 따라 pros/cons 상단 여백 조정
                    try {
                        pcGroup.style.marginTop = hasReview ? '24px' : '0px';
                    } catch (_) { }

                    ReviewCard.appendChild(pcGroup);
                    ReviewCard.style.display = '';
                } else {
                    if (!hasReview && ReviewCard) {
                        ReviewCard.style.display = 'none';
                    }
                }

                window.stageCharacterReview?.(reviewContainer, ReviewCard?.querySelector('.pros-cons-group'));

                window.syncCharacterReviewMobileAd = () => {
                    const adId = 'character-review-mobile-rectangle';
                    const existingAdContainer = document.getElementById(adId)?.closest('.character-review-mobile-ad');
                    const shouldShow = window.matchMedia('(max-width: 768px)').matches
                        && !!ReviewCard
                        && (hasReview || hasProsOrCons);

                    if (!shouldShow) {
                        if (existingAdContainer) existingAdContainer.hidden = true;
                        return;
                    }

                    let adContainer = existingAdContainer;
                    if (!adContainer) {
                        adContainer = document.createElement('div');
                        adContainer.className = 'nitro-ad-container nitro-ad-container--rectangle character-review-mobile-ad';

                        const adSlot = document.createElement('div');
                        adSlot.id = adId;
                        adSlot.className = 'nitro-ad-slot';
                        adSlot.dataset.nitroAd = '';
                        adSlot.dataset.nitroFormat = 'rectangle';
                        adSlot.dataset.nitroRenderVisibleOnly = 'true';
                        adSlot.dataset.nitroVisibleMargin = '2400';
                        adSlot.dataset.nitroMediaQuery = '(max-width: 768px)';
                        adContainer.appendChild(adSlot);
                    }

                    adContainer.hidden = false;
                    ReviewCard.parentNode.insertBefore(adContainer, ReviewCard);

                    if (typeof window.LufelNitroAds?.initializePlacements === 'function') {
                        window.LufelNitroAds.initializePlacements();
                    }
                };

                window.syncCharacterReviewMobileAd();
                if (!window.characterReviewMobileAdResizeBound) {
                    window.addEventListener('resize', () => window.syncCharacterReviewMobileAd?.(), { passive: true });
                    window.characterReviewMobileAdResizeBound = true;
                }
            } catch (e) { console.warn('[SAFE:render-review+proscons]', e); }
        }


        function applySkillPriorityBadges() {
            try {
                const baseData = characterData && characterData[characterName];
                if (!baseData) return;
                // characterSetting에서 skill_priority 병합
                const setting = (characterName && window.characterSetting && window.characterSetting[characterName]) ? window.characterSetting[characterName] : {};
                const data = { ...baseData, ...setting };
                if (!data || !data.skill_priority) return;
                // 기존 뱃지 제거(중복 방지)
                document.querySelectorAll('.skill-level .label .priority-badge').forEach(function (el) {
                    if (el && el.parentNode) el.parentNode.removeChild(el);
                });
                // "3>1>2>4" 형태 파싱
                const order = String(data.skill_priority)
                    .split('>')
                    .map(function (s) { return parseInt((s || '').trim(), 10); })
                    .filter(function (n) { return n >= 1 && n <= 4; });
                if (!order.length) return;
                // 역매핑: skillNumber(1~4) -> rank(1~4)
                const skillToRank = {};
                order.forEach(function (skillNum, idx) { skillToRank[skillNum] = idx + 1; });
                // 라벨
                const getBadgeText = function (rank) {
                    var suffix = rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
                    return rank + suffix;
                };
                const labels = document.querySelectorAll('.skill-level .label');
                if (!labels || labels.length === 0) return;
                labels.forEach(function (labelEl, idx) {
                    const skillNum = idx + 1; // 1~4 (4는 하이라이트)
                    const rank = skillToRank[skillNum];
                    if (!rank) return;
                    const badge = document.createElement('span');
                    badge.className = 'priority-badge';
                    badge.classList.add('rank-' + rank);
                    badge.textContent = getBadgeText(rank);
                    labelEl.appendChild(badge);
                });
            } catch (e) {
                console.warn('[SAFE:skill-priority-badges]', e);
            }
        }
        try { applySkillPriorityBadges(); } catch (e) { console.warn('[SAFE:applySkillPriorityBadges:init]', e); }
        // 비동기 데이터 로드/번역 이후도 한번 더 보정
        setTimeout(function () {
            try { applySkillPriorityBadges(); } catch (e) { console.warn('[SAFE:applySkillPriorityBadges:timeout]', e); }
        }, 300);
        // 의식 정보 설정
        const ritualItems = document.querySelectorAll('.ritual-item');

        function getRitualDataForCurrentLanguage() {
            if (currentLang === 'en') {
                return localizedRitual || ritual || {};
            }
            if (currentLang === 'jp') {
                return (window.jpCharacterRitualData && window.jpCharacterRitualData[characterName]) || ritual || {};
            }
            if (currentLang === 'cn') {
                return (window.cnCharacterRitualData && window.cnCharacterRitualData[characterName]) || {};
            }
            return ritual || {};
        }

        function updateAllRitualContent() {
            // 언어별 의식 데이터 우선 사용
            const ritualToUse = getRitualDataForCurrentLanguage();

            ritualItems.forEach(item => {
                const level = item.getAttribute('data-ritual');
                const title = item.querySelector('.ritual-title');
                const description = item.querySelector('.ritual-description');

                title.textContent = ritualToUse[`r${level}`] || '';
                const detail = ritualToUse[`r${level}_detail`] || '';
                description.innerHTML = window.formatSpanishCharacterNumbers?.(detail) ?? detail;
            });

        }

        // 초기 의식 내용 설정
        try {
            updateAllRitualContent();
            window.stageCharacterDetailItems?.(document.querySelector('.ritual-grid'), '.ritual-item');
        } catch (e) { console.warn('[SAFE:updateAllRitualContent]', e); }

        // J&C 의식 설명에도 아이콘 적용
        try {
            if ((characterName === 'J&C' || characterName === '쥐스틴 & 카롤린' || characterName === '쥐스틴&카롤린') &&
                typeof window.applyJCIcons === 'function') {
                window.applyJCIcons();
            }
        } catch (e) { console.warn('[SAFE:applyJCIcons:ritual]', e); }

        // 엘리자베스 의식 설명에도 속성 아이콘 적용
        try {
            if (characterName === '엘리자베스' && typeof window.applyElizabethIcons === 'function') {
                window.applyElizabethIcons();
            }
        } catch (e) { console.warn('[SAFE:applyElizabethIcons:ritual]', e); }

        // 몽타뉴·백조 모드 선택 UI 적용
        try {
            if ((characterName === '몽타뉴·백조' || characterName === '코토네 몽타뉴·백조') &&
                typeof window.applyMONT2Filter === 'function') {
                window.applyMONT2Filter();
            }
        } catch (e) { console.warn('[SAFE:applyMONT2Filter]', e); }

        // 전투 진입 시 요구 스탯 + 처리
        const battlePlusStats = document.querySelector('.battle-plus-stats');
        try {
            if (!battlePlusStats) throw new Error('battlePlusStats not found');
            // characterSetting에서 battle_plus_stats 데이터 병합
            const setting = (characterName && window.characterSetting && window.characterSetting[characterName]) ? window.characterSetting[characterName] : {};
            const mergedCharacter = { ...character, ...setting };
            // 언어 별 battle-plus-stats
            if (window.__CHARACTER_ES_TEXT?.battleEntryStats) {
                battlePlusStats.textContent = window.__CHARACTER_ES_TEXT.battleEntryStats;
            } else if (currentLang === 'en' && mergedCharacter.battle_plus_stats_en) {
                battlePlusStats.textContent = mergedCharacter.battle_plus_stats_en;
            } else if (currentLang === 'jp' && mergedCharacter.battle_plus_stats_jp) {
                battlePlusStats.textContent = mergedCharacter.battle_plus_stats_jp;
            } else if (currentLang === 'cn' && mergedCharacter.battle_plus_stats_cn) {
                battlePlusStats.textContent = mergedCharacter.battle_plus_stats_cn;
            } else if (currentLang === 'cn' && typeof window.localizeCnLooseText === 'function') {
                const localizedBattlePlus = window.localizeCnLooseText(mergedCharacter.battle_plus_stats || '');
                // CN fallback is best-effort; keep partially translated text visible instead of hiding the section.
                battlePlusStats.textContent = localizedBattlePlus || (mergedCharacter.battle_plus_stats || '');
            } else {
                battlePlusStats.textContent = mergedCharacter.battle_plus_stats;
            }
        } catch (e) { console.warn('[SAFE:battlePlus-init]', e); }

        if (battlePlusStats && battlePlusStats.textContent && battlePlusStats.textContent !== 'nan') {
            // console.log('Original battle_plus_stats:', character.battle_plus_stats);

            // <b> 태그의 수 확인
            const ratingTexts = {
                kr: '마이팰리스 평점', en: 'Thieves Den Rating', jp: 'マイパレス評価', cn: '怪盗评分',
                es: window.I18N_PAGE_CHARACTER_ES?.qevelRatingLabel
            };
            const ratingText = ratingTexts[window.__CHARACTER_ES_TEXT ? 'es' : currentLang] || ratingTexts.kr;
            const getBattlePlusTranslationDict = () => {
                if (currentLang === 'kr') return null;
                const fallbackStaticDictByLang = {
                    en: {
                        '계시': 'Revelation',
                        '패시브': 'Passive',
                        '4성 무기': '4★ Weapon',
                        '효과 명중': 'Ailment Accuracy',
                        '의식': 'Awareness ',
                        '(이상)': '(or higher)',
                        '해명의힘': 'Eludi. Stat Buff',
                        '해명의 힘': 'Eludi. Stat Buff',
                        '직책': 'Labor',
                        '마이팰리스 평점': 'Thieves Den Rating',
                        '마이팰리스': 'Thieves Den',
                        '전용무기': 'Exclusive Weapon',
                        '기본 스탯': 'Base Stats',
                        '공격력': 'Attack',
                        '방어력': 'Defense',
                        '생명': 'HP',
                        '속도': 'Speed',
                        '효과명중': 'Ailment Accuracy',
                        '치료효과': 'Healing Effect',
                        '관통': 'Pierce Rate',
                        'SP회복': 'SP Recovery',
                        '크리티컬 확률': 'Crit Rate',
                        '크리티컬 효과': 'Crit Mult',
                        '대미지 보너스': 'Damage Mult',
                        '대미지감면': 'Damage Reduction'
                    },
                    jp: {
                        '계시': '啓示',
                        '패시브': 'パッシブ',
                        '4성 무기': '星4武器',
                        '효과 명중': '状態異常命中',
                        '의식': '意識',
                        '(이상)': '（以上）',
                        '해명의힘': 'ステータス強化',
                        '해명의 힘': 'ステータス強化',
                        '직책': '職責',
                        '마이팰리스 평점': 'マイパレス評価',
                        '마이팰리스': 'マイパレス',
                        '전용무기': '専用武器',
                        '기본 스탯': '基礎ステータス',
                        '공격력': '攻撃力',
                        '방어력': '防御力',
                        '생명': 'HP',
                        '속도': '速度',
                        '효과명중': '状態異常命中',
                        '치료효과': 'HP回復効果',
                        '관통': '貫通',
                        'SP회복': 'SP回復',
                        '크리티컬 확률': 'CRT発生率',
                        '크리티컬 효과': 'CRT効果',
                        '대미지 보너스': 'ダメージボーナス',
                        '대미지감면': '被ダメージ減少'
                    },
                    cn: {
                        '(이상)': '（及以上）',
                        '해명의힘': '解明怪盗属性',
                        '해명의 힘': '解明怪盗属性',
                        '직책': '职责',
                        '마이팰리스 평점': '怪盗评分',
                        '마이팰리스': '我的宫殿',
                        '전용무기': '专属武器',
                        '기본 스탯': '基础属性',
                        '공격력': '攻击力',
                        '방어력': '防御力',
                        '생명': '生命值',
                        '속도': '速度',
                        '효과명중': '效果命中',
                        '치료효과': '治疗效果',
                        '관통': '穿透',
                        'SP회복': 'SP恢复',
                        '크리티컬 확률': '暴击率',
                        '크리티컬 효과': '暴击效果',
                        '대미지 보너스': '伤害加成',
                        '대미지감면': '伤害减免'
                    }
                };
                const fallbackStaticDict = fallbackStaticDictByLang[currentLang] || null;
                if (window.__I18nService__ && typeof window.__I18nService__.getStatTranslations === 'function') {
                    const serviceDict = window.__I18nService__.getStatTranslations();
                    if (serviceDict && typeof serviceDict === 'object' && Object.keys(serviceDict).length > 0) {
                        return { ...fallbackStaticDict, ...serviceDict };
                    }
                }
                const fallbackTerms = window.I18N?.[currentLang]?.gameTerms;
                const fallbackKrTerms = window.I18N?.kr?.gameTerms;
                if (fallbackTerms && fallbackKrTerms && typeof fallbackTerms === 'object' && typeof fallbackKrTerms === 'object') {
                    const dict = {};
                    Object.keys(fallbackKrTerms).forEach((key) => {
                        const krValue = fallbackKrTerms[key];
                        const targetValue = fallbackTerms[key];
                        if (typeof krValue === 'string' && typeof targetValue === 'string' && krValue !== targetValue) {
                            dict[krValue] = targetValue;
                        }
                    });
                    if (Object.keys(dict).length > 0) return { ...fallbackStaticDict, ...dict };
                }
                return fallbackStaticDict;
            };

            const translateBattlePlusText = (text) => {
                if (!text || currentLang === 'kr' || window.__CHARACTER_ES_TEXT?.battleEntryStats) return text;
                const dict = getBattlePlusTranslationDict();
                if (!dict) return text;

                const sortedKeys = Object.keys(dict).sort((a, b) => b.length - a.length);
                let output = window.__CHARACTER_ES_TEXT
                    ? text.replace(/의식\s*(\d+)/g, 'A$1')
                        .replace(/패시브(?=\s*\d)/g, 'Pasiva')
                        .replace(/계시\s*(?=\d)/g, 'Revelación ')
                        .replace(/(\d+)성 무기\s*:\s*효과\s*명중\s*([\d.]+)%/g, 'Arma de $1★: $2 % de precisión de estados alterados')
                    : text;
                for (const source of sortedKeys) {
                    const target = dict[source];
                    if (!source || !target || !output.includes(source)) continue;
                    const escaped = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    output = output.replace(new RegExp(escaped, 'g'), target);
                }
                return output;
            };

            const applyBattlePlusTranslationsToDom = () => {
                if (!battlePlusStats || currentLang === 'kr') return false;
                const dict = getBattlePlusTranslationDict();
                if (!dict || Object.keys(dict).length === 0) return false;

                const walker = document.createTreeWalker(battlePlusStats, NodeFilter.SHOW_TEXT);
                let node;
                let changed = false;
                while ((node = walker.nextNode())) {
                    const original = node.textContent || '';
                    const translated = translateBattlePlusText(original);
                    if (translated !== original) {
                        node.textContent = translated;
                        changed = true;
                    }
                }
                return changed;
            };

            const scheduleBattlePlusTranslationRetry = () => {
                if (currentLang === 'kr' || window.__CHARACTER_ES_TEXT?.battleEntryStats) return;
                let attempts = 0;
                const retry = () => {
                    attempts += 1;
                    const applied = applyBattlePlusTranslationsToDom();
                    if (applied || attempts >= 40) return;
                    setTimeout(retry, 100);
                };
                setTimeout(retry, 0);
            };

            battlePlusStats.textContent = translateBattlePlusText(battlePlusStats.textContent);

            const bTagCount = (battlePlusStats.textContent.match(/<b>/g) || []).length;
            //console.log('bTagCount:', bTagCount);
            //console.log('battlePlusStats.textContent:', battlePlusStats.textContent);
            if (bTagCount >= 2) {
                // 2열 레이아웃으로 변경
                battlePlusStats.style.display = 'grid';
                battlePlusStats.style.gridTemplateColumns = 'repeat(2, 1fr)';
                battlePlusStats.style.gap = '20px';

                // 마이팰리스 평점 버튼 추가를 위한 텍스트 정의

                // <b> 태그로 분할하여 각 섹션을 div로 래핑
                const sections = battlePlusStats.textContent.split(/<b>/).filter(Boolean);
                battlePlusStats.innerHTML = sections.map(section => {
                    const [heading, entries = ''] = section.trim().split('</b>');
                    const finalSection = translateBattlePlusText(heading) + '</b>' + translateBattlePlusText(entries).replace(/\s*\/\s*/g, '<br>·');
                    // 마이팰리스 평점 텍스트가 있으면 버튼 추가 (섹션 스타일은 변경하지 않음)
                    let sectionWithBtn = finalSection;
                    if (finalSection.includes(ratingText)) {
                        const btnHTML = `<button type="button" class="qevel-btn" onclick="if(typeof window.showQEVELModal==='function'){window.showQEVELModal();}else{console.warn('QEVEL.js not loaded');}" style="display: inline-block; width: 18px; height: 18px; padding: 0; margin-left: 6px; background: transparent; border: none; cursor: pointer; vertical-align: middle; line-height: 1; white-space: nowrap;" title="${getCharacterI18nText('qevelOpenCalculatorTooltip', '打开 QEVEL 计算器')}"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="9" cy="9" r="8.5" stroke="currentColor" stroke-opacity="0.1" fill="rgba(255,255,255,0.05)"></circle><path d="M5 9 L13 9 M9 5 L9 13" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.3"></path></svg></button>`;
                        // ·와 텍스트를 함께 찾아서 span으로 감싸기 (뒤의 <br>는 제거)
                        const escapedRatingText = ratingText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        // 패턴: <br>·Thieves Den Rating<br> 또는 <br>·Thieves Den Rating (끝)
                        sectionWithBtn = finalSection.replace(new RegExp(`(<br>)(·${escapedRatingText})(<br>|$)`, 'g'), `$1<span style="display: inline; white-space: nowrap;">$2${btnHTML}</span>`);
                    }
                    return `<div class="battle-stat-section"><b>${sectionWithBtn}</div>`;
                }).join('');

                // 이벤트 위임을 사용하여 버튼 클릭 처리 (2열 레이아웃)
                // 즉시 이벤트 리스너 등록 (QEVEL.js는 나중에 로드될 수 있음)
                // 중복 등록 방지를 위해 한 번만 등록
                if (!battlePlusStats.hasAttribute('data-qevel-listener')) {
                    battlePlusStats.setAttribute('data-qevel-listener', 'true');
                    battlePlusStats.addEventListener('click', function (e) {
                        const btn = e.target.closest('.qevel-btn');
                        if (!btn) return;
                        e.stopPropagation();
                        e.preventDefault();
                        const invokeModal = () => {
                            if (typeof window.showQEVELModal !== 'function') return false;
                            try {
                                window.showQEVELModal();
                            } catch (err) {
                                console.error('showQEVELModal 실행 오류:', err);
                            }
                            return true;
                        };
                        if (!invokeModal()) {
                            window.addEventListener('load', invokeModal, { once: true });
                        }
                    });
                }
                scheduleBattlePlusTranslationRetry();
            } else {
                // 기존 방식대로 한 열로 표시
                let rawContent = battlePlusStats.textContent.trim();
                // console.log('Raw content:', rawContent);

                // / 기준으로 분할
                let items = rawContent.split(/\s*\/\s*/);
                // console.log('Split items:', items);

                // 첫 번째 항목이 ·로 시작하지 않으면 추가
                if (items[0] && !items[0].trim().startsWith('·')) {
                    items[0] = '· ' + items[0].trim();
                }

                // 나머지 항목들 앞에 ·를 추가 (이미 있으면 제거 후 추가)
                for (let i = 1; i < items.length; i++) {
                    items[i] = '· ' + items[i].trim().replace(/^·\s*/, '');
                }

                // DOM 요소 직접 생성
                battlePlusStats.innerHTML = '';

                // 심상 번역 텍스트 정의
                const mindTexts = {
                    'kr': '심상5',
                    'en': 'Mindscape5',
                    'jp': 'イメジャリー5',
                    'cn': '心象5'
                };

                items.forEach((item, index) => {
                    if (item.trim()) {
                        const div = document.createElement('div');
                        let processedItem = item.trim();
                        // 심상 번역 처리
                        processedItem = processedItem.replace(/심상5/g, mindTexts[currentLang] || '심상5');
                        processedItem = processedItem.replace(/심상 5/g, mindTexts[currentLang] || '심상5');
                        processedItem = translateBattlePlusText(processedItem);

                        // 마이팰리스 평점 텍스트 확인 및 버튼 추가

                        // 모든 언어의 텍스트를 확인 (원본 텍스트가 다른 언어일 수 있음)
                        const allRatingTexts = Object.values(ratingTexts).filter(Boolean);
                        let hasRating = false;
                        let displayItem = processedItem;

                        for (const text of allRatingTexts) {
                            if (processedItem.includes(text) || processedItem.includes('· ' + text) || processedItem.includes('·' + text)) {
                                hasRating = true;
                                // 다른 언어의 텍스트를 현재 언어의 텍스트로 교체
                                if (text !== ratingText) {
                                    displayItem = processedItem.replace(text, ratingText);
                                    displayItem = displayItem.replace('· ' + text, '· ' + ratingText);
                                    displayItem = displayItem.replace('·' + text, '·' + ratingText);
                                }
                                break;
                            }
                        }

                        if (hasRating) {
                            // 텍스트와 버튼을 span으로 감싸서 같은 줄에 유지
                            const wrapper = document.createElement('span');
                            wrapper.style.display = 'inline';
                            wrapper.style.whiteSpace = 'nowrap';

                            const textNode = document.createTextNode(displayItem);
                            wrapper.appendChild(textNode);

                            const qevelBtn = document.createElement('button');
                            qevelBtn.type = 'button';
                            qevelBtn.className = 'qevel-btn';
                            qevelBtn.style.cssText = 'display: inline-block; width: 18px; height: 18px; padding: 0; margin-left: 6px; background: transparent; border: none; cursor: pointer; vertical-align: middle; line-height: 1; white-space: nowrap;';
                            qevelBtn.title = getCharacterI18nText('qevelOpenCalculatorTooltip', '打开 QEVEL 计算器');

                            // SVG 생성
                            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                            svg.setAttribute('width', '18'); svg.setAttribute('height', '18'); svg.setAttribute('viewBox', '0 0 18 18'); svg.setAttribute('fill', 'none'); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

                            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                            circle.setAttribute('cx', '9'); circle.setAttribute('cy', '9'); circle.setAttribute('r', '8.5'); circle.setAttribute('stroke', 'currentColor'); circle.setAttribute('stroke-opacity', '0.1'); circle.setAttribute('fill', 'rgba(255,255,255,0.05)');

                            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                            path.setAttribute('d', 'M5 9 L13 9 M9 5 L9 13'); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '1.2'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round'); path.setAttribute('stroke-opacity', '0.3');

                            svg.appendChild(circle); svg.appendChild(path); qevelBtn.appendChild(svg);

                            // 직접 onclick 이벤트도 추가 (이중 보험)
                            qevelBtn.onclick = function (e) {
                                e.stopPropagation();
                                e.preventDefault();
                                if (typeof window.showQEVELModal === 'function') {
                                    window.showQEVELModal();
                                } else {
                                    console.warn('QEVEL.js not loaded yet');
                                }
                            };

                            wrapper.appendChild(qevelBtn);
                            div.appendChild(wrapper);
                        } else {
                            div.textContent = processedItem;
                        }
                        battlePlusStats.appendChild(div);
                    }
                });

                // console.log('Final items:', items);

                // 이벤트 위임을 사용하여 버튼 클릭 처리 (1열 레이아웃)
                // 즉시 이벤트 리스너 등록 (QEVEL.js는 나중에 로드될 수 있음)
                // 중복 등록 방지를 위해 한 번만 등록
                if (!battlePlusStats.hasAttribute('data-qevel-listener')) {
                    battlePlusStats.setAttribute('data-qevel-listener', 'true');
                    battlePlusStats.addEventListener('click', function (e) {
                        const btn = e.target.closest('.qevel-btn');
                        if (!btn) return;
                        e.stopPropagation();
                        e.preventDefault();
                        const invokeModal = () => {
                            if (typeof window.showQEVELModal !== 'function') return false;
                            try {
                                window.showQEVELModal();
                            } catch (err) {
                                console.error('showQEVELModal 실행 오류:', err);
                            }
                            return true;
                        };
                        if (!invokeModal()) {
                            window.addEventListener('load', invokeModal, { once: true });
                        }
                    });
                }
                scheduleBattlePlusTranslationRetry();
            }
        } else if (battlePlusStats) {
            battlePlusStats.textContent = '-';
        }

        // 수치 패턴 변환 함수
        function transformEnhancementValues(description, stage, weaponStars) {
            const index = stage === 'mixed' ? (weaponStars === 5 ? 0 : 6) : Number(stage);
            const wrap = value => `<span class="enhancement-values">${value}</span>`;
            return description.replace(/\d+\.?\d*%?(?:\/\d+\.?\d*%?){6}/g, series => {
                const values = series.split('/');
                if (stage === 'all') return values.map(wrap).join('/');

                const value = values[index];
                const suffix = series.endsWith('%') && !value.endsWith('%') ? '%' : '';
                return wrap(value + suffix);
            });
        }

        const weaponsContainer = document.querySelector('.weapons-container');
        const weaponValueAnimation = window.createSkillValueAnimation?.('.enhancement-values');

        // 무기 설정 함수 수정
        function loadWeapons(characterName, stage = 'mixed', animateStage = false) {
            const animateValues = weaponValueAnimation?.prepare(weaponsContainer.querySelectorAll('.weapon-skill p'), animateStage);
            weaponsContainer.innerHTML = '';

            // 언어별 무기 데이터 우선 사용
            const baseWeaponData = (window.WeaponData && window.WeaponData[characterName]) || {};
            const weaponDataToUse = (() => {
                if (currentLang !== 'cn') {
                    return localizedWeapon || baseWeaponData || {};
                }

                const merged = {};
                ['weapon5-1', 'weapon4-1', 'weapon4-2', 'weapon3-1'].forEach((key) => {
                    const baseEntry = baseWeaponData[key] || null;
                    const localizedEntry = localizedWeapon && localizedWeapon[key] ? localizedWeapon[key] : null;
                    if (!baseEntry && !localizedEntry) return;
                    merged[key] = {
                        ...(baseEntry || {}),
                        ...(localizedEntry || {})
                    };
                    merged[key].name = localizedEntry?.name || '';
                    merged[key].skill_name = localizedEntry?.skill_name || '';
                    merged[key].description = localizedEntry?.description || '';
                });
                return merged;
            })();
            if (!weaponDataToUse) return;

            const characterWeapons = weaponDataToUse;
            const weaponTypes = [
                { key: 'weapon5-1', suffix: '5-01', stars: 5 },
                { key: 'weapon4-1', suffix: '4-01', stars: 4 },
                { key: 'weapon4-2', suffix: '4-02', stars: 4 },
                { key: 'weapon3-1', suffix: '3-01', stars: 3 }
            ];

            for (const weapon of weaponTypes) {
                const imagePath = `${BASE_URL}/assets/img/character-weapon/${characterName}-${weapon.suffix}.png`;

                // 무기 데이터 가져오기 (현재 언어 데이터 우선)
                const weaponData = characterWeapons[weapon.key];
                // 한국어 원본 데이터의 highlight도 병합해서 사용
                const krWeaponData = (window.WeaponData && window.WeaponData[characterName] && window.WeaponData[characterName][weapon.key]) || null;

                // weaponData가 없으면 건너뛰기
                if (!weaponData) continue;

                const weaponItem = document.createElement('div');
                weaponItem.className = 'weapon-item';
                weaponItem.dataset.rarity = String(weapon.stars);
                // highlight: true 이면 언어와 무관하게 하이라이트 스타일 적용
                const isHighlighted = (weaponData && weaponData.highlight === true) || (krWeaponData && krWeaponData.highlight === true);
                if (isHighlighted) weaponItem.classList.add('super-highlight');


                // 무기 이미지
                // img container 안에 img 추가
                const weaponImageContainer = document.createElement('div');
                weaponImageContainer.className = 'weapon-image-container';

                const weaponImage = document.createElement('img');
                weaponImage.src = imagePath;
                weaponImage.alt = weaponData.name || '';
                weaponImage.className = 'weapon-image';
                // 이미지 로드 실패시 기본 이미지로 대체
                /*
                weaponImage.onerror = () => {
                    weaponImage.src = `${BASE_URL}/assets/img/character-weapon/default.png`;
                };*/

                // 무기 정보 컨테이너
                const weaponInfo = document.createElement('div');
                weaponInfo.className = 'weapon-info';

                // 무기 헤더 (이름 + 별)
                const weaponHeader = document.createElement('div');
                weaponHeader.className = 'weapon-header';

                // 무기 이름과 스탯
                const weaponName = document.createElement('span');
                weaponName.className = `weapon-name${weapon.stars === 5 ? ' five-star' : ''}`;
                weaponName.textContent = weaponData.name || '';

                // 스탯 정보
                const weaponStats = document.createElement('div');
                weaponStats.className = 'weapon-stats';
                // 현재 언어 라벨 계산 (I18NUtils 폴백 포함)
                const _lang = (typeof getCharacterDataLanguage === 'function') ? getCharacterDataLanguage() : 'kr';
                const _fallbackStatLabel = {
                    kr: { hp: 'HP', atk: 'ATK', def: 'DEF' },
                    en: { hp: 'HP', atk: 'ATK', def: 'DEF' },
                    jp: { hp: 'HP', atk: 'ATK', def: 'DEF' }
                };
                const _labelSet = _fallbackStatLabel[_lang] || _fallbackStatLabel.kr;
                const _healthLabel = getCharacterI18nText('characterStatsLabelHp', _labelSet.hp);
                const _attackLabel = getCharacterI18nText('characterStatsLabelAtk', _labelSet.atk);
                const _defenseLabel = getCharacterI18nText('characterStatsLabelDef', _labelSet.def);

                // 소숫점 스탯을 모두 정수로 반올림하여 표시
                const _roundStat = (val) => {
                    if (val === null || val === undefined || isNaN(val)) return 0;
                    return Math.round(Number(val));
                };
                const _healthValue = _roundStat(weaponData.health);
                const _attackValue = _roundStat(weaponData.attack);
                const _defenseValue = _roundStat(weaponData.defense);

                weaponStats.innerHTML = `
                    <img src="${BASE_URL}/assets/img/character-detail/weapon-health.png" alt="${_healthLabel}"><p>${_healthLabel} ${_healthValue}</p>
                    <img src="${BASE_URL}/assets/img/character-detail/weapon-attack.png" alt="${_attackLabel}"><p>${_attackLabel} ${_attackValue}</p>
                    <img src="${BASE_URL}/assets/img/character-detail/weapon-defense.png" alt="${_defenseLabel}"><p>${_defenseLabel} ${_defenseValue}</p>
                `;

                // 별 표시
                const weaponStars = document.createElement('div');
                weaponStars.className = 'weapon-stars';
                for (let i = 0; i < weapon.stars; i++) {
                    const star = document.createElement('img');
                    ResponsiveImages.set(star, `${BASE_URL}/assets/img/character-detail/star${weapon.stars}.png`, '12px');
                    star.alt = '★';
                    weaponStars.appendChild(star);
                }
                // weapon.key가 weapon4-2라면 별 옆에 'EVENT' 텍스트를 추가한다.
                //console.log(weapon.key);
                if (weapon.key == "weapon4-2") {
                    const eventText = document.createElement('span');
                    eventText.className = 'event-text';
                    eventText.textContent = 'EVENT';
                    eventText.style.color = '#ecda81';
                    eventText.style.fontSize = '10px';
                    eventText.style.lineHeight = '1';
                    eventText.style.margin = '1px 0 0 4px';
                    weaponStars.appendChild(eventText);
                }

                // 스킬 정보
                const weaponSkill = document.createElement('div');
                weaponSkill.className = 'weapon-skill';
                if (weaponData.skill_name || weaponData.description) {
                    let description = weaponData.description || '';
                    description = transformEnhancementValues(description, stage, weapon.stars);
                    description = description.replace(/(?<!\d)\.(?!\d)(?!\s*<br>)(?!\s*\n)/g, '.\n');
                    if (window.formatSpanishCharacterNumbers) description = window.formatSpanishCharacterNumbers(description);

                    // 스킬명이 있으면 표시, 없으면 설명만 표시
                    if (weaponData.skill_name) {
                        weaponSkill.innerHTML = `
                        <h4>${weaponData.skill_name}</h4>
                        <p>${description}</p>
                    `;
                    } else if (description) {
                        weaponSkill.innerHTML = `
                            <p>${description}</p>
                        `;
                    }
                }

                weaponHeader.appendChild(weaponName);
                weaponHeader.appendChild(weaponStars);

                weaponInfo.appendChild(weaponHeader);
                const spanishName = window.__CHARACTER_ES_TEXT?.weapon?.[weapon.key];
                if (spanishName?.nameSource && spanishName.nameOriginal) {
                    const credit = document.createElement('small');
                    credit.textContent = spanishName.nameSource === 'LufelNet'
                        ? 'Traducción de LufelNet'
                        : `Nombre en ${spanishName.nameSource}`;
                    const reference = window.getSpanishCharacterMechanics(characterName, 'weapon', window.__CHARACTER_ES_TEXT.mechanicsRegion);
                    const originalLang = reference?.locale.toUpperCase();
                    if (originalLang) credit.textContent += ` · ${originalLang}: ${spanishName.nameOriginal}`;
                    if (spanishName.namePatch) credit.textContent += ` · P5XTES: ${spanishName.namePatch}`;
                    weaponInfo.appendChild(credit);
                }
                weaponInfo.appendChild(weaponStats);
                weaponInfo.appendChild(weaponSkill);

                weaponImageContainer.appendChild(weaponImage);
                weaponItem.appendChild(weaponImageContainer);
                weaponItem.appendChild(weaponInfo);

                weaponsContainer.appendChild(weaponItem);

            }

            // 무기 렌더 이후 번역은 디바운스 큐로 합쳐서 실행
            scheduleTranslate(document.querySelector('.weapons-card') || document);

            addTooltips();
            animateValues?.(weaponsContainer.querySelectorAll('.weapon-skill p'));
        }

        // 무기 섹션은 idle 시점에 지연 렌더
        runWhenIdle(() => {
            try {
                if (!weaponsContainer.childElementCount && characterName && characterData[characterName]) loadWeapons(characterName);
            } catch (e) { console.warn('[SAFE:loadWeapons-init]', e); }
        });

        // 글로벌 서버 캐릭터 목록/출시 상태를 먼저 반영
        await safeAwait('loadCharacterList', loadCharacterList());
        try {
            const currentLang = getCharacterDataLanguage();
            if (characterName && currentLang !== 'kr') {
                const selfReleased = await isCharacterReleased(characterName);
                if (!selfReleased) spoilerDisabled = true;
            }
        } catch (e) { console.warn('[SAFE:check-self-released]', e); }

        // 하위 섹션(추천/툴팁)은 idle 시점에 지연 로드
        runWhenIdle(() => {
            try { loadRecommendations(characterName); } catch (e) { console.warn('[SAFE:loadRecommendations]', e); }
            try { addTooltips(); } catch (e) { console.warn('[SAFE:addTooltips]', e); }
        });

        // 버튼 이벤트 리스너 추가
        const enhancementButtons = document.querySelectorAll('.enhancement-btn');

        enhancementButtons.forEach(button => {
            try {
                button.addEventListener('click', () => {
                    try {
                        const previous = document.querySelector('.enhancement-btn.active');
                        enhancementButtons.forEach(btn => {
                            const selected = btn === button;
                            btn.classList.toggle('active', selected);
                            btn.setAttribute('aria-pressed', String(selected));
                        });
                        const urlParams = new URLSearchParams(window.location.search);
                        const characterName = urlParams.get('name') || window.__CHARACTER_DEFAULT || '';
                        const animateStage = previous && previous !== button && previous.dataset.stage !== 'all' && button.dataset.stage !== 'all';
                        loadWeapons(characterName, button.dataset.stage, animateStage);
                        window.animateCharacterSegment?.(previous, button);
                    } catch (e) { console.warn('[SAFE:enhancement-click-inner]', e); }
                });
            } catch (e) { console.warn('[SAFE:enhancement-click]', e); }
        });



        if (!window.__LUFEL_SPANISH_PAGE__) {
        // SEO 메타데이터 동적 업데이트
        const baseUrl = 'https://lufel.net'; // 실제 도메인으로 변경 필요

        // 언어별 캐릭터명 설정
        let characterDisplayName = currentLang === 'cn' ? (character.name_cn || '') : character.name;
        if (currentLang === 'en' && character.name_en) {
            characterDisplayName = character.name_en;
        } else if (currentLang === 'jp' && character.name_jp) {
            characterDisplayName = character.name_jp;
        } else if (currentLang === 'cn') {
            characterDisplayName = character.name_cn || '';
        }

        // 언어별 사이트 정보
        const siteInfo = {
            'kr': {
                siteName: '육성 가이드 - 페르소나5 더 팬텀 X',
                siteTitle: 'P5X 루페르넷',
                description: '추천 세팅, 스킬, 의식, 전용무기 정보'
            },
            'en': {
                siteName: 'Build & Guide - Persona 5: The Phantom X',
                siteTitle: 'P5X LufelNet',
                description: 'Recommended setup, skills, awareness, exclusive weapon info'
            },
            'jp': {
                siteName: '攻略 - ペルソナ5 ザ・ファントム X',
                siteTitle: 'P5X LufelNet',
                description: 'おすすめ設定、スキル、意識、専用武器情報'
            },
            'cn': {
                siteName: '养成攻略 - 女神异闻录5: 夜幕魅影',
                siteTitle: 'P5X 路菲尔网',
                description: '推荐配置、技能、意识与专属武器信息'
            }
        };

        const currentSiteInfo = siteInfo[currentLang] || siteInfo['kr'];

        // 타이틀 업데이트
        try { document.title = `${characterDisplayName} ${currentSiteInfo.siteName}`; } catch (e) { console.warn('[SAFE:seo-title]', e); }

        // Keep SEO registry templates aligned with the localized runtime name.
        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function' && characterDisplayName) {
            window.SeoEngine.setContextHint({
                entityName: characterDisplayName,
                templateVars: { name: characterDisplayName }
            }, { rerun: true }).catch(function (e) {
                console.warn('[SAFE:seo-context-hint]', e);
            });
        }

        // 메타 태그 업데이트 (태그가 존재하는 경우에만)
        const displayCodename = (window.CharacterDataUtils && typeof window.CharacterDataUtils.getDisplayCodename === 'function')
            ? window.CharacterDataUtils.getDisplayCodename(character, currentLang)
            : ((currentLang === 'en' && character.codename_en) ? character.codename_en : (character.codename || ''));
        const description = `${characterDisplayName}(${displayCodename}) - ${currentSiteInfo.siteName} : ${currentSiteInfo.description}`;

        const metaDescription = document.querySelector('meta[name="description"]');
        const ogTitle = document.querySelector('meta[property="og:title"]');
        const ogDescription = document.querySelector('meta[property="og:description"]');
        const ogUrl = document.querySelector('meta[property="og:url"]');
        const canonicalLink = document.getElementById('canonical-link');

        try {
            if (metaDescription) metaDescription.setAttribute('content', description);
            if (ogTitle) ogTitle.setAttribute('content', `${characterDisplayName} - ${currentSiteInfo.siteName}`);
            if (ogDescription) ogDescription.setAttribute('content', description);
            if (ogUrl) ogUrl.setAttribute('content', `${baseUrl}/${currentLang}/character/character.html?name=${characterName}`);
            if (canonicalLink) {
                const canonicalUrl = `https://lufel.net/${currentLang}/character/character.html?name=${characterName}`;
                canonicalLink.setAttribute('href', canonicalUrl);
            }
        } catch (e) { console.warn('[SAFE:seo-meta]', e); }
        }

        // 번역 적용 (캐릭터 데이터 로드 후)
        safeRun('applyTranslations', () => applyTranslations());

        // 번역 적용 후 레이아웃 재계산
        setTimeout(() => {
            try { if (typeof fillOperationInfo === 'function') { fillOperationInfo(characterName); } } catch (e) { console.warn('[SAFE:fillOperationInfo-timeout]', e); }
            try {
                if (window.innerWidth <= 1200) {
                    const operationSettings = document.querySelector('.operation-settings');
                    if (operationSettings) {
                        operationSettings.style.gridTemplateColumns = '1fr';
                        operationSettings.style.display = 'flex';
                        operationSettings.style.flexDirection = 'column';
                        operationSettings.style.gap = '20px';
                    }
                }
            } catch (e) { console.warn('[SAFE:operationSettings-mobile]', e); }
        }, 100);

        // 영어/일본어에서 주의 메시지 표시
        try {
            if (currentLang === 'en' || currentLang === 'jp') {
                const warningMessage = getCharacterI18nText(
                    'characterDetailNoticeMessage',
                    'The recommended settings are based on future content. Some features may not be currently available (Revelations, Mindscape, etc.)'
                );
                const warningDiv = document.createElement('div');
                warningDiv.className = 'warning-message';
                warningDiv.style.cssText = 'background: rgba(17, 17, 17, 0.2); color: #6c757d; padding: 10px; margin: 15px 0; border-radius: 4px; font-size: 13px; opacity: 0.5;';
                warningDiv.innerHTML = `<strong>${getCharacterI18nText('characterDetailNoticeTitle', 'Notice')}</strong><br>${warningMessage}`;
                const settingsCard = document.querySelector('.settings-card');
                if (settingsCard) {
                    settingsCard.insertBefore(warningDiv, settingsCard.firstChild.nextSibling);
                }
            }
        } catch (e) { console.warn('[SAFE:lang-warning]', e); }




        try {
            const tagElements = document.querySelectorAll('.chracter-tag, .chracter-role');
            tagElements.forEach(el => { if (el) el.style.display = ''; });
        } catch (e) { console.warn('[SAFE:tag-display]', e); }

        //role은 kr 아니면 숨기기
        try {
            const roleElement = document.querySelector('.chracter-role');
            if (currentLang !== 'kr' && roleElement) { roleElement.style.display = 'none'; }
        } catch (e) { console.warn('[SAFE:role-hide]', e); }

        try {
            const noteSection = document.querySelector('.operation-settings .setting-section:last-child');
            const notes = noteSection ? noteSection.querySelector('.operation-notes') : null;
            if (!notes || notes.innerHTML.trim() === '') {
                if (noteSection) noteSection.style.display = 'none';
                const operationSettings = document.querySelector('.operation-settings');
                if (operationSettings) {
                    operationSettings.style.gridTemplateColumns = '1fr';
                    operationSettings.style.display = 'flex';
                    operationSettings.style.flexDirection = 'column';
                }
            }
        } catch (e) { console.warn('[SAFE:note-section]', e); }

      } finally {
        // Remove skeleton overlay now that i18n + data is applied (or handler errored/returned early)
        document.documentElement.classList.remove('skel');
        window.markCharacterHeaderReady?.('detail');
      }
    });


    // MutationObserver를 사용해 동적 콘텐츠 변경 감지
    const observer = new MutationObserver((mutations) => {
        const shouldTranslate = mutations.some((mutation) =>
            (mutation.type === 'childList' && mutation.addedNodes.length > 0)
            || mutation.type === 'characterData'
        );
        if (!shouldTranslate) return;
        scheduleTranslate(document.querySelector('.main-wrapper') || document);
    });

    // 관찰 시작
    const observerTarget = document.querySelector('.main-wrapper');
    if (observerTarget) {
        observer.observe(observerTarget, {
            childList: true,
            characterData: true,
            subtree: true
        });
    }

    // 언어별 계시 데이터 로드
    function loadRevelationDataByLanguage() {
        if (window.__CHARACTER_ES_TEXT && window.esRevelationText) return Promise.resolve();
        const currentLang = getCharacterDataLanguage();

        return new Promise((resolve) => {
            if (currentLang === 'en') {
                // 영어 계시 데이터 로드
                fetchWithRevalidate(`${BASE_URL}/data/en/revelations/revelations.js?h=${window.__CHARACTER_DETAIL_ASSET_HASHES__?.revelationsEn || ''}`)
                    .then(response => response.text())
                    .then(scriptContent => {
                        // revelationData를 enRevelationData로 변경해서 실행
                        const modifiedScript = scriptContent.replace('const enRevelationData', 'window.enRevelationData');
                        eval(modifiedScript);
                        // console.log('영어 계시 데이터 로드 완료:', window.enRevelationData);
                        resolve();
                    })
                    .catch(error => {
                        console.error('영어 계시 데이터 로드 실패:', error);
                        resolve(); // 실패해도 계속 진행
                    });
            } else if (currentLang === 'jp') {
                // 일본어 계시 데이터는 영어 데이터와 동일하게 사용
                fetchWithRevalidate(`${BASE_URL}/data/jp/revelations/revelations.js?h=${window.__CHARACTER_DETAIL_ASSET_HASHES__?.revelationsJp || ''}`)
                    .then(response => response.text())
                    .then(scriptContent => {
                        // revelationData를 jpRevelationData로 변경해서 실행
                        const modifiedScript = scriptContent.replace('const jpRevelationData', 'window.jpRevelationData');
                        eval(modifiedScript);
                        // console.log('일본어 계시 데이터 로드 완료:', window.jpRevelationData);
                        resolve();
                    })
                    .catch(error => {
                        console.error('일본어 계시 데이터 로드 실패:', error);
                        resolve(); // 실패해도 계속 진행
                    });
            } else if (currentLang === 'cn') {
                fetchWithRevalidate(`${BASE_URL}/data/cn/revelations/revelations.js?h=${window.__CHARACTER_DETAIL_ASSET_HASHES__?.revelationsCn || ''}`)
                    .then(response => response.text())
                    .then(scriptContent => {
                        const modifiedScript = scriptContent.replace('const cnRevelationData', 'window.cnRevelationData');
                        eval(modifiedScript);
                        resolve();
                    })
                    .catch(error => {
                        console.error('중국어 계시 데이터 로드 실패:', error);
                        resolve(); // 실패해도 계속 진행
                    });
            } else {
                resolve(); // 한국어는 바로 완료
            }
        });
    }


    // 공통 번역 유틸로 적용 함수 위임 (중복 로직 제거)
    try {
        applyTranslations = function () {
            try { if (window.CharI18N && typeof CharI18N.applySectionLabels === 'function') { CharI18N.applySectionLabels(); } } catch (e) { console.warn('[CharI18N:applySectionLabels]', e); }
            try { if (typeof window.localizeCharacterStatsCard === 'function') { window.localizeCharacterStatsCard(); } } catch (e) { console.warn('[cha_stats:localizeCharacterStatsCard]', e); }
            scheduleTranslate(document.querySelector('.main-wrapper') || document);
        };
    } catch (e) { console.warn('[I18N:override-applyTranslations]', e); }
    // 추천 페르소나와 파티 로드 함수
    async function loadRecommendations(characterName) {
        // 추천 파티 이름이 항상 동일한 기준(KR 메타)으로 동작하도록 보장
        await ensureKrNameData();
        const data = window.getSpanishCharacterResource?.(characterName, 'party') || window.recommendParty?.[characterName];
        const editorial = document.getElementById('recommended-party-editorial');
        const personaCardEl = document.querySelector('.recommended-persona-card');
        if (!characterName || !data) {
            editorial.hidden = true;
            personaCardEl.style.display = 'none';
            return;
        }

        // friends 유무 확인 (name이 하나라도 있을 때만 사용)
        const hasFriends = Array.isArray(data.friends) && data.friends.some(function (f) {
            return f && typeof f.name === 'string' && f.name.trim().length > 0;
        });

        // 파티 유무 확인 (멤버가 하나라도 있는 경우만 사용)
        const hasParty = Array.isArray(data.party) && data.party.some(function (p) {
            return p && Array.isArray(p.members) && p.members.some(function (m) {
                return getPartyMember(m).name.trim().length > 0;
            });
        });

        // 추천 페르소나/무기 표시 여부 결정
        const personaContentEl = document.getElementById('recommended-persona-content');

        const hasWeapon = Array.isArray(data.weapon) && data.weapon.some(function (w) { return typeof w === 'string' && w.trim().length > 0; });
        const hasPersona = Array.isArray(data.persona) && data.persona.some(function (category) {
            return Array.isArray(category.list) && category.list.some(function (p) { return typeof p === 'string' && p.trim().length > 0; });
        });

        // 섹션 제목 다국어 지원
        updateSectionTitles();

        // persona 또는 weapon 중 하나라도 있으면 카드 표시
        if (hasWeapon || hasPersona) {
            if (personaCardEl) personaCardEl.style.display = '';

            // 다국어 안내 노트 (비한국어) - 페르소나 카드가 표시될 때만 추가
            const currentLang = getCharacterDataLanguage();
            if (currentLang !== 'kr' && !document.querySelector('.unreleased-note')) {
                const noteContainer = document.createElement('div');
                noteContainer.className = 'unreleased-note';
                noteContainer.style.fontSize = '0.9em';
                noteContainer.style.color = '#888';
                noteContainer.style.marginBottom = '15px';
                noteContainer.style.fontStyle = 'italic';

                const noteText = document.createElement('p');
                noteText.textContent = getCharacterI18nText(
                    'characterDetailUnreleasedNote',
                    'Note: Some recommended personas & weapons may not be released yet in your region.'
                );

                noteContainer.appendChild(noteText);
                if (personaContentEl && personaContentEl.parentNode) {
                    personaContentEl.parentNode.insertBefore(noteContainer, personaContentEl);
                }
            }

            // 추천 페르소나/무기 로드
            loadRecommendedPersona(data.persona);
        } else {
            // 둘 다 없으면 카드 숨김 및 내용 초기화, 기존 안내문도 제거
            if (personaCardEl) personaCardEl.style.display = 'none';
            if (personaContentEl) personaContentEl.innerHTML = '';
            const existingNote = document.querySelector('.unreleased-note');
            if (existingNote && existingNote.parentNode) existingNote.parentNode.removeChild(existingNote);
        }

        // friends 라인업 로드 (있을 때만)
        editorial.hidden = !(hasFriends || hasParty);
        try { loadFriendsLineup(data.friends, editorial, hasFriends); } catch (e) { console.warn('[SAFE:loadFriendsLineup]', e); }

        // 추천 파티 로드 (실제 파티 데이터가 있을 때만)
        const partyNoteEl = document.getElementById('recommended-party-note');
        if (partyNoteEl) partyNoteEl.style.display = hasParty && ['en', 'jp'].includes(getCharacterDataLanguage()) ? '' : 'none';

        if (hasParty) {
            loadRecommendedParty(data.party, hasFriends);
        } else {
            const container = document.getElementById('recommended-party-content');
            if (container) container.innerHTML = '';
        }
    }

    // 섹션 제목 다국어 지원
    function updateSectionTitles() {
        const personaTitle = document.querySelector('.recommended-persona-card h2');
        const partyTitle = document.querySelector('.recommended-party-card h2');
        if (personaTitle) personaTitle.textContent = getCharacterI18nText('characterDetailRecommendedCombination', '추천 조합');
        if (partyTitle) partyTitle.textContent = getCharacterI18nText('characterDetailRecommendedPartyExample', '추천 파티 예시');
        const partyNote = document.getElementById('recommended-party-note');
        if (partyNote) partyNote.textContent = getCharacterI18nText('characterDetailRecommendedPartyNotice', '대부분의 파티 예시는 KR/CN 서버 출시 당시 기준으로 작성되어, 이후 출시된 괴도나 심상 코어가 반영되지 않았을 수 있습니다. 참고용으로만 확인해 주세요.');
    }

    // 페르소나 이름 다국어 지원 (data/persona 기반)
    function getLocalizedPersonaName(personaName) {
        if (window.__CHARACTER_PERSONA_NAMES_ES?.[personaName]) return window.__CHARACTER_PERSONA_NAMES_ES[personaName];
        const currentLang = getCharacterDataLanguage();
        const store = (typeof window !== 'undefined' && window.personaFiles && Object.keys(window.personaFiles).length)
            ? window.personaFiles
            : ((typeof window !== 'undefined' && window.personaIndex && Object.keys(window.personaIndex).length)
                ? window.personaIndex
                : (typeof personaData !== 'undefined' ? personaData : (window.persona && window.persona.personaData) || {}));
        if (!store || !store[personaName]) {
            return currentLang === 'cn' ? '' : personaName;
        }

        const p = store[personaName];
        if (currentLang === 'en' && p.name_en) {
            return p.name_en;
        } else if (currentLang === 'jp' && p.name_jp) {
            return p.name_jp;
        } else if (currentLang === 'cn' && p.name_cn) {
            return p.name_cn;
        }
        return currentLang === 'cn' ? '' : personaName;
    }

    // KR 캐릭터 이름 메타 (추천 파티 이름용) - 비동기 로드 1회
    let krNameData = null;
    let krNameDataLoaded = false;

    async function ensureKrNameData() {
        if (krNameDataLoaded) return krNameData || {};
        krNameDataLoaded = true;

        // custom_data로 이미 로드된 기본 characterData를 우선 사용
        if (window.characterData && Object.keys(window.characterData).length > 0) {
            krNameData = window.characterData;
            window.krNameData = krNameData;
            return krNameData;
        }

        try {
            const base = (typeof BASE_URL !== 'undefined') ? BASE_URL : '';
            const url = `${base}/data/character_info.js?h=${window.__CHARACTER_DETAIL_ASSET_HASHES__?.characterInfo || ''}`;
            const res = await fetchWithRevalidate(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const text = await res.text();
            const parsed = extractDataFromScript(text);
            krNameData = (parsed && parsed.characterData) ? parsed.characterData : {};
        } catch (e) {
            console.warn('[SAFE:ensureKrNameData]', e);
            krNameData = {};
        }
        // 전역에서도 접근 가능하도록 노출 (필요 시 디버그용)
        window.krNameData = krNameData;
        return krNameData;
    }

    // 캐릭터 이름 다국어 지원
    function getLocalizedCharacterName(characterName) {
        const currentLang = getCharacterDataLanguage();
        const base = (krNameData && krNameData[characterName])
            || (characterData && characterData[characterName])
            || null;
        if (!base) return characterName;

        const c = (characterData && characterData[characterName]) || base;

        if (window.__CHARACTER_ES_TEXT && window.LufelSpanishNames) {
            const codename = c.codename_en || c.codename || base.codename_en || base.codename;
            const identity = window.LufelSpanishNames.identity(characterName);
            if (identity?.codename) return identity.codename;
            if (codename) return window.LufelSpanishNames.codename(codename);
            return identity?.name || window.LufelSpanishNames.character(c.name_en || base.name_en || characterName);
        }
        // 영어: 우선 코드네임, 없으면 영어 이름, 그래도 없으면 원본
        if (currentLang === 'en') {
            if (c.codename_en) return c.codename_en;
            if (c.codename) return c.codename;
            if (c.name_en) return c.name_en;
            if (base.codename_en) return base.codename_en;
            if (base.codename) return base.codename;
            if (base.name_en) return base.name_en;
            return characterName;
        }

        // 일본어: 우선 일본어 이름, 없으면 영어 이름, 그래도 없으면 원본
        if (currentLang === 'jp') {
            if (c.name_jp) return c.name_jp;
            if (c.name_en) return c.name_en;
            if (base.name_jp) return base.name_jp;
            if (base.name_en) return base.name_en;
            return characterName;
        }

        if (currentLang === 'cn') {
            if (c.name_cn) return c.name_cn;
            if (base.name_cn) return base.name_cn;
            return '';
        }

        // 한국어: 객체 키(원래 캐릭터 이름)를 그대로 사용
        if (currentLang === 'kr') {
            return characterName;
        }

        // 기타(방어적): KR 이름이 있으면 그걸 사용
        return base.name || characterName;
    }

    function resolveCharacterSlug(characterName) {
        try {
            const map = window.__CHARACTER_SLUG_MAP;
            if (!map || typeof map !== 'object' || !characterName) return null;
            const rawName = String(characterName);
            const name = rawName.trim();

            if (map[name] && map[name].slug) return map[name].slug;

            const keys = Object.keys(map);
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const entry = map[key];
                if (!entry || !entry.slug) continue;
                if (!Array.isArray(entry.aliases)) continue;
                if (entry.aliases.includes(rawName) || entry.aliases.includes(name)) {
                    return entry.slug;
                }
            }
        } catch (e) {
            console.warn('[SAFE:resolveCharacterSlug]', e);
        }
        return null;
    }

    function buildCharacterDetailUrl(characterName) {
        const lang = getCharacterDataLanguage();
        const safeName = characterName ? String(characterName).trim() : '';
        if (!safeName) return '#';

        const slug = resolveCharacterSlug(safeName);
        if (slug && window.__CHARACTER_ES_TEXT && window.__CHARACTER_ES_SLUGS?.has(slug)) return `/es/character/${slug}/`;
        if (slug) return `/${lang}/character/${slug}/`;

        return `/character.html?name=${encodeURIComponent(safeName)}&lang=${lang}`;
    }

    function formatRecommendedWeaponEffect(effect, levelCount) {
        const selected = effect.replace(/\d+(?:\.\d+)?%?(?:[^\S\r\n]*\/[^\S\r\n]*\d+(?:\.\d+)?%?)+/g, values => {
            const levels = values.split('/');
            if (levels.length % levelCount !== 0) return values;
            return levels.filter((_, index) => (index + 1) % levelCount === 0)
                .map(value => value.trim()).join('/');
        });
        return window.formatSpanishCharacterNumbers?.(selected) ?? selected;
    }

    function buildRecommendedWeaponTabs(weapon, lang, weaponItem, spanish) {
        if (!weapon?.lightning_stamp?.length) return;
        const inKrCnGroup = lang === 'kr' || lang === 'cn' || window.__CHARACTER_ES_TEXT?.mechanicsRegion === 'kr-cn';
        const { mainParty, supportParty } = currentLangCharacterList;
        const stamps = weapon.lightning_stamp
            .filter(stamp => stamp && (inKrCnGroup || mainParty.includes(stamp.release) || supportParty.includes(stamp.release)))
            .sort((a, b) => Number(b.order || 0) - Number(a.order || 0));
        if (!stamps.length) return;

        const engravingLabel = getCharacterI18nText('characterRecommendedWeaponEngraving', 'Engraving');
        const badge = document.createElement('img');
        badge.className = 'recommended-weapon-engraving';
        badge.src = '/assets/img/wonder-weapon/lightning_stamp.png';
        badge.alt = engravingLabel;
        weaponItem.append(badge);

        const content = document.createDocumentFragment();
        stamps.forEach(stamp => {
            const entry = document.createElement('div');
            const name = document.createElement('strong');
            const localizedStamp = spanish?.stamps?.[stamp.item_id];
            name.textContent = `${localizedStamp?.name || stamp[`name_${lang}`] || stamp.name} (Ⅳ)`;
            const effect = localizedStamp?.effect || stamp[`effect_${lang}`] || stamp.effect || '';
            entry.append(name, formatRecommendedWeaponEffect(effect, 4));
            content.append(entry);
        });

        return [
            { label: getCharacterI18nText('characterRecommendedWeaponEffect', 'Weapon Effect'), content: weaponItem.dataset.tooltip },
            { label: engravingLabel, content }
        ];
    }

    function loadRecommendedPersona(personaData) {
        const container = document.getElementById('recommended-persona-content');
        container.innerHTML = '';

        // Get character name from URL
        const urlParams = new URLSearchParams(window.location.search);
        const characterName = urlParams.get('name') || window.__CHARACTER_DEFAULT || '';
        const currentLang = getCharacterDataLanguage();

        // Add Wonder Weapons section if character has weapons
        const recommendedWeapons = window.recommendParty?.[characterName]?.weapon?.filter(Boolean) || [];
        if (recommendedWeapons.length > 0) {
            const weaponSection = document.createElement('div');
            weaponSection.className = 'persona-attribute-section';

            const title = document.createElement('h3');
            title.textContent = getCharacterI18nText('characterRecommendedWeaponTitle', 'WONDER WEAPONS');
            weaponSection.appendChild(title);

            const weaponList = document.createElement('div');
            weaponList.className = 'persona-list';

            recommendedWeapons.forEach(recommendation => {
                const weaponId = recommendation.replace(/!+$/, '');
                const weapon = matchWeapons?.[weaponId];
                const spanish = window.__CHARACTER_WONDER_WEAPON_ES?.[weaponId];
                const weaponName = spanish?.name || weapon?.[`name_${currentLang}`] || weaponId;
                const weaponItem = document.createElement('button');
                weaponItem.type = 'button';
                weaponItem.className = 'persona-item recommended-weapon';
                if (recommendation !== weaponId) weaponItem.classList.add('super-highlight');

                const img = document.createElement('img');
                img.src = `/assets/img/wonder-weapon/${weaponId}.webp`;
                img.alt = '';
                img.onerror = function () {
                    this.onerror = null;
                    this.src = '/assets/img/placeholder.png';
                };

                const name = document.createElement('span');
                name.textContent = weaponName;

                const slug = window.__WONDER_WEAPON_SLUG_MAP?.[weaponId]?.slug;
                const rankLabel = getCharacterI18nText('characterRecommendedWeaponRank6', '+6');
                weaponItem.dataset.tooltipTitle = `${weaponName} (${rankLabel})`;
                const effect = spanish?.effect || weapon?.[`effect_${currentLang}`]
                    || (currentLang === 'cn' ? '' : weapon?.effect)
                    || getCharacterI18nText('characterWeaponNoEffect', 'No effect information available.');
                weaponItem.dataset.tooltip = formatRecommendedWeaponEffect(effect, 7);
                weaponItem.dataset.tooltipLink = `/${spanish ? 'es' : currentLang}/wonder-weapon/${slug ? slug + '/' : ''}`;
                weaponItem.dataset.tooltipLinkLabel = getCharacterI18nText('characterDetailLinkLabel', 'Detail →');

                weaponItem.append(img, name);
                const tabs = buildRecommendedWeaponTabs(weapon, currentLang, weaponItem, spanish);
                bindContextTooltip(weaponItem, tabs);
                weaponList.append(weaponItem);
            });

            weaponSection.appendChild(weaponList);
            container.appendChild(weaponSection);
        }

        // 속성 이름 다국어 처리
        const attributeTranslations = {
            'BUFF': { 'en': 'BUFF', 'jp': 'バフ', 'cn': '增益' },
            'DEF': { 'en': 'DEF', 'jp': '防御', 'cn': '防御' },
            'ATK': { 'en': 'ATK', 'jp': '攻撃', 'cn': '输出' },
            'HEAL': { 'en': 'HEAL', 'jp': '回復', 'cn': '治疗' },
            'DEBUFF': { 'en': 'DEBUFF', 'jp': 'デバフ', 'cn': '减益' },
            'SUPPORT': { 'en': 'SUPPORT', 'jp': 'サポート', 'cn': '辅助' },
            'REDUCE DEF': { 'en': 'REDUCE DEF', 'jp': '防御低下', 'cn': '防御力降低' },
            'CRITICAL': { 'en': 'CRITICAL', 'jp': 'クリティカル', 'cn': '暴击' }
        };

        // personaData가 없거나 비어있으면 이후 렌더링 생략
        if (!Array.isArray(personaData) || personaData.length === 0) {
            return;
        }

        personaData.forEach(category => {
            const attributeSection = document.createElement('div');
            attributeSection.className = 'persona-attribute-section';

            const title = document.createElement('h3');
            // 속성 이름 다국어 처리
            const currentLang = getCharacterDataLanguage();
            const attribute = category.type;

            if (window.__CHARACTER_ES_TEXT) {
                title.textContent = { ATK: 'Ataque', DEF: 'Defensa', CRITICAL: 'Crítico', 'REDUCE DEF': 'Reducción de defensa', BUFF: 'Potenciación', HEAL: 'Curación', DEBUFF: 'Debilitación', SUPPORT: 'Apoyo' }[attribute] || attribute;
            } else if (currentLang === 'en' && attributeTranslations[attribute]?.en) {
                title.textContent = attributeTranslations[attribute].en;
            } else if (currentLang === 'jp' && attributeTranslations[attribute]?.jp) {
                title.textContent = attributeTranslations[attribute].jp;
            } else if (currentLang === 'cn' && attributeTranslations[attribute]?.cn) {
                title.textContent = attributeTranslations[attribute].cn;
            } else {
                title.textContent = attribute;
            }
            attributeSection.appendChild(title);

            // 코멘트를 페르소나 리스트 위로 이동
            const commentContainer = document.createElement('div');
            commentContainer.className = 'comment-container';

            if (category.comment || category.comment_en || category.comment_jp || category.comment_cn) {
                const commentEl = document.createElement('p');
                commentEl.className = 'persona-comment';

                if (window.__CHARACTER_ES_TEXT) {
                    commentEl.textContent = category.comment || '';
                } else if (currentLang === 'en' && category.comment_en) {
                    commentEl.textContent = category.comment_en;
                } else if (currentLang === 'jp' && category.comment_jp) {
                    commentEl.textContent = category.comment_jp;
                } else if (currentLang === 'cn' && category.comment_cn) {
                    commentEl.textContent = category.comment_cn;
                } else {
                    commentEl.textContent = category.comment;
                }
                if (commentEl.textContent) {
                    commentContainer.appendChild(commentEl);
                }
            }

            const personaList = document.createElement('div');
            personaList.className = 'persona-list';

            try {
                category.list.filter(Boolean).forEach(personaName => {
                    const personaItem = document.createElement('div');
                    personaItem.className = 'persona-item';
                    // 이름 끝의 ! 표시 여부에 따라 하이라이트 적용
                    const hasHighlight = /!+$/.test(personaName);
                    if (hasHighlight) personaItem.classList.add('super-highlight');

                    personaName = personaName.replace(/!+$/, '');
                    const personaLink = document.createElement('a');
                    personaLink.href = `/${window.__CHARACTER_ES_TEXT ? 'es' : currentLang}/persona/?persona=${encodeURIComponent(personaName)}`;
                    personaLink.target = '_blank';
                    personaLink.rel = 'noopener';

                    const img = document.createElement('img');
                    ResponsiveImages.set(img, `/assets/img/persona/${personaName}.webp`, '(max-width: 1200px) 50px, 60px');
                    img.alt = getLocalizedPersonaName(personaName);
                    img.onerror = function () {
                        this.onerror = null;
                        this.removeAttribute('srcset');
                        this.src = '/assets/img/placeholder.png';
                    };

                    const name = document.createElement('span');
                    // 표시 텍스트에서는 ! 제거 후 출력
                    const localized = getLocalizedPersonaName(personaName);
                    name.textContent = localized.replace(/!+$/, '');

                    personaLink.appendChild(img);
                    personaItem.appendChild(personaLink);
                    personaItem.appendChild(name);
                    personaList.appendChild(personaItem);
                });

                attributeSection.appendChild(personaList);
                // 코멘트 컨테이너를 페르소나 리스트 아래에 추가
                if (commentContainer.hasChildNodes()) {
                    attributeSection.appendChild(commentContainer);
                }
                container.appendChild(attributeSection);
            }
            catch (error) {
                // console.error('Error loading recommended persona:', error);
                console.log('Error loading recommended persona');
            }
        });

        // 레이아웃 보정: 홀수개 시 첫 섹션 전체 너비
        try { adjustRecommendedPersonaLayout(); } catch (e) { console.warn('[SAFE:adjustRecommendedPersonaLayout]', e); }
    }

    // 추천 페르소나 레이아웃 보정 (PC에서 항목 수 홀수면 첫 항목 전체 너비)
    function adjustRecommendedPersonaLayout() {
        try {
            const container = document.getElementById('recommended-persona-content');
            if (!container) return;

            // PC 화면(>1200px)에서만 적용
            const isPC = window.innerWidth > 1200;

            // 직계 자식 중 .persona-attribute-section만 카운트
            const items = Array.from(container.children).filter(function (el) {
                return el && el.classList && el.classList.contains('persona-attribute-section');
            });

            // 기존 상태 초기화
            items.forEach(function (el) { el.classList.remove('span-full'); });

            if (!isPC) return;
            if (items.length === 0) return;

            // 홀수개면 첫 항목을 가로 전체로
            if (items.length % 2 === 1) {
                items[0].classList.add('span-full');
            }
        } catch (e) {
            console.warn('[SAFE:adjustRecommendedPersonaLayout]', e);
        }
    }

    // 리사이즈 시에도 레이아웃 재보정
    try {
        window.addEventListener('resize', function () {
            try { adjustRecommendedPersonaLayout(); } catch (_) { }
        });
    } catch (e) { console.warn('[SAFE:resize-listener]', e); }

    // Extract data from script text (same as index.html)
    function extractDataFromScript(scriptText) {
        // characterData와 characterList를 추출하는 정규식
        const characterDataMatch = scriptText.match(/const characterData = ({[\s\S]*?});/);
        const characterListMatch = scriptText.match(/const characterList = ({[\s\S]*?});/);

        if (characterDataMatch && characterListMatch) {
            // JSON으로 파싱하기 위해 Function 생성자 사용
            const characterData = new Function('return ' + characterDataMatch[1])();
            const characterList = new Function('return ' + characterListMatch[1])();
            return { characterData, characterList };
        }

        // 신규 포맷(window.characterList / window.characterData 병합형) 폴백
        try {
            const sandbox = {};
            const resultWin = (new Function('window', `${scriptText}\n; return window;`))(sandbox);
            const characterList = resultWin.characterList || resultWin.enCharacterList || resultWin.jpCharacterList || { mainParty: [], supportParty: [] };
            const characterData = resultWin.characterData || resultWin.enCharacterData || resultWin.jpCharacterData || {};
            if (!characterList || !characterData) throw new Error('missing keys');
            return { characterData, characterList };
        } catch (e) {
            throw new Error('Failed to extract data from script');
        }
    }

    // Load character list for the current language
    let currentLangCharacterList = { mainParty: [], supportParty: [] };
    let characterListLoaded = false;

    async function loadCharacterList() {
        const currentLang = getCharacterDataLanguage();
        if (currentLang === 'kr' || currentLang === 'cn') {
            characterListLoaded = true;
            return;
        }

        try {
            // console.log(`Loading ${currentLang} character list...`);
            const base = (typeof BASE_URL !== 'undefined') ? BASE_URL : '';
            const langDataPath = (currentLang === 'en' || currentLang === 'jp')
                ? '/data/character_info_glb.js'
                : `/data/${currentLang}/characters/characters.js`;
            const langUrl = `${base}${langDataPath}?v=${APP_VERSION}`;
            // console.log('Character list URL:', langUrl);

            const langResponse = await fetchWithRevalidate(langUrl);
            // console.log('Character list response status:', langResponse.status);

            if (langResponse.ok) {
                const langScriptText = await langResponse.text();

                const { characterData: langCharacterData, characterList: langCharacterList } = extractDataFromScript(langScriptText);


                // Store the character list
                currentLangCharacterList = {
                    mainParty: [...(langCharacterList.mainParty || [])],
                    supportParty: [...(langCharacterList.supportParty || [])]
                };
                characterListLoaded = true;

            } else {
                console.error(`Failed to load ${currentLang} character list:`, langResponse.status);
                characterListLoaded = true; // Mark as loaded to prevent blocking
            }
        } catch (error) {
            console.error(`Error loading ${currentLang} character list:`, error);
            characterListLoaded = true; // Mark as loaded to prevent blocking
        }
    }

    // Check if a character exists in the current language's character list
    let spoilerDisabled = false;

    async function isCharacterReleased(koreanName) {
        const currentLang = getCharacterDataLanguage();
        if (currentLang === 'kr' || currentLang === 'cn') return true;

        // 현재 페이지가 미출시 캐릭터면 스포일러 기능 전체 비활성화
        if (spoilerDisabled) return true;

        // If we haven't loaded the character list yet, assume it's not released
        // The actual check will happen when the list is loaded
        if (!characterListLoaded) {
            return false;
        }

        // Check if the character is in either mainParty or supportParty
        const isReleased = currentLangCharacterList.mainParty.includes(koreanName) ||
            currentLangCharacterList.supportParty.includes(koreanName);

        return isReleased;
    }

    // Check if character has persona5 or persona3 property and update ads visibility
    /*
    function updateAdsForPersona5(characterName) {
        try {
            const character = characterData[characterName];
            if (!character) return;

            // 기본적으로 모든 광고가 표시된 상태에서
            // Persona 5 캐릭터인 경우 일반 광고를 숨기고, 아닌 경우 Persona 5 광고를 숨김
            if (character.persona5) {
                // 일반 광고 숨기기
                const adsToHide = document.querySelectorAll('.ad-unit:not([id^="ad-unit-p5-"])');
                adsToHide.forEach(ad => {
                    if (ad && ad.style) {
                        ad.style.display = 'none';
                    }
                });
                // Persona 5 광고는 이미 표시된 상태 유지
            }
            else if (character.persona3) {
                // 일반 광고 숨기기
                const adsToHide = document.querySelectorAll('.ad-unit:not([id^="ad-unit-p3-"])');
                adsToHide.forEach(ad => {
                    if (ad && ad.style) {
                        ad.style.display = 'none';
                    }
                });
                // Persona 3 광고는 이미 표시된 상태 유지
            }
            else {
                // Persona 3, 5 광고 숨기기
                const p5AdsToHide = document.querySelectorAll('[id^="ad-unit-p5-"]');
                const p3AdsToHide = document.querySelectorAll('[id^="ad-unit-p3-"]');

                p5AdsToHide.forEach(ad => {
                    if (ad && ad.style) {
                        ad.style.display = 'none';
                    }
                });
                p3AdsToHide.forEach(ad => {
                    if (ad && ad.style) {
                        ad.style.display = 'none';
                    }
                });
                // 일반 광고는 이미 표시된 상태 유지
            }
        } catch (error) {
            console.warn('광고 업데이트 중 오류 발생:', error);
            // 오류가 발생해도 다른 기능에 영향을 주지 않도록 함
        }
    }*/


    function loadFriendsLineup(friendsData, partyCardEl, hasFriends) {
        try {
            if (!partyCardEl) return;
            // 기존 라인업 제거
            const existing = partyCardEl.querySelector('.friends-lineup');
            if (existing && existing.parentNode) {
                existing.parentNode.removeChild(existing);
            }
            if (!hasFriends || !Array.isArray(friendsData)) return;

            const lineupSection = document.createElement('div');
            lineupSection.className = 'friends-lineup';

            const title = document.createElement('h3');
            title.className = 'friends-title';
            title.textContent = getCharacterI18nText('characterDetailLineup', '라인업');
            lineupSection.appendChild(title);

            const list = document.createElement('div');
            list.className = 'friends-list';

            const currentLang = getCharacterDataLanguage();

            const currentPageChar = new URLSearchParams(window.location.search).get('name') || window.__CHARACTER_DEFAULT || '';

            friendsData.forEach(function (friend) {
                if (!friend || typeof friend.name !== 'string' || !friend.name.trim()) return;

                const item = document.createElement('div');
                item.className = 'friend-item';

                const imgWrap = document.createElement('div');
                imgWrap.className = 'friend-image-wrapper';

                const img = document.createElement('img');
                TierImages.set(img, `/assets/img/tier/${friend.name}.webp`, '40px');
                img.alt = friend.name;
                img.onerror = function () { this.style.display = 'none'; };
                imgWrap.appendChild(img);

                // A 값(의식 레벨)이 있는 경우 하단에 의식 아이콘 표시
                if (friend.A !== undefined && friend.A !== null && String(friend.A).trim() !== '') {
                    const ritualIndex = String(friend.A).trim();
                    const ritualIcon = document.createElement('img');
                    ritualIcon.className = 'friend-ritual-icon';
                    ritualIcon.src = `${BASE_URL}/assets/img/character-detail/ritual${ritualIndex}.png`;
                    ritualIcon.alt = `A${ritualIndex}`;
                    ritualIcon.loading = 'lazy';
                    imgWrap.appendChild(ritualIcon);
                }

                const textWrap = document.createElement('div');
                textWrap.className = 'friend-text';

                // 이름 + 역할 아이콘 행
                const nameRow = document.createElement('div');
                nameRow.className = 'friend-name-row';

                const nameEl = document.createElement('div');
                nameEl.className = 'friend-name';
                nameEl.textContent = getLocalizedCharacterName(friend.name);
                nameRow.appendChild(nameEl);

                // 속성/역할 아이콘
                try {
                    // KR 기준 메타 데이터 우선 사용 (언어별 characterData가 덮어쓴 경우 대비)
                    const friendChar =
                        (typeof krNameData !== 'undefined' && krNameData && krNameData[friend.name]) ||
                        (typeof characterData !== 'undefined' && characterData && characterData[friend.name]) ||
                        null;
                    if (friendChar) {
                        // 속성 아이콘
                        if (friendChar.element) {
                            const elemIcon = document.createElement('img');
                            elemIcon.className = 'friend-element-icon';
                            ResponsiveImages.set(elemIcon, `${BASE_URL}/assets/img/character-cards/속성_${friendChar.element}.png`, '16px');
                            elemIcon.alt = window.I18nService?.translateTerm(friendChar.element) || friendChar.element;
                            elemIcon.loading = 'lazy';
                            nameRow.appendChild(elemIcon);
                        }
                        // 역할(포지션) 아이콘
                        if (friendChar.position) {
                            const roleIcon = document.createElement('img');
                            roleIcon.className = 'friend-role-icon';
                            ResponsiveImages.set(roleIcon, `${BASE_URL}/assets/img/character-cards/직업_${friendChar.position}.png`, '16px');
                            roleIcon.alt = window.I18nService?.translateTerm(friendChar.position) || friendChar.position;
                            roleIcon.loading = 'lazy';
                            nameRow.appendChild(roleIcon);
                        }
                    }
                } catch (e) { console.warn('[SAFE:friend-role-icon]', e); }

                const commentEl = document.createElement('div');
                commentEl.className = 'friend-comment';
                let commentText = '';
                if (window.__CHARACTER_ES_TEXT) {
                    commentText = friend.comment || '';
                } else if (currentLang === 'en' && friend.comment_en) {
                    commentText = friend.comment_en;
                } else if (currentLang === 'jp' && friend.comment_jp) {
                    commentText = friend.comment_jp;
                } else if (currentLang === 'cn' && friend.comment_cn) {
                    commentText = friend.comment_cn;
                } else if (friend.comment) {
                    commentText = friend.comment;
                }

                textWrap.appendChild(nameRow);
                if (commentText) {
                    commentEl.textContent = commentText;
                    textWrap.appendChild(commentEl);
                }

                // 카드 클릭 시 캐릭터 페이지로 이동 + 스포일러 처리
                // 단, 친구가 '원더'인 경우에는 클릭 링크를 만들지 않음
                try {
                    const isWonderFriend = (friend.name === '원더' || friend.name === 'Wonder');
                    if (!isWonderFriend) {
                        const targetUrl = buildCharacterDetailUrl(friend.name);

                        const handleClick = (e) => {
                            try {
                                // 코멘트 영역 클릭은 아무 동작도 하지 않음
                                if (e && e.target && e.target.closest('.friend-comment')) {
                                    return;
                                }
                                // 스포일러가 걸려 있으면 첫 클릭에서만 해제
                                if (item.classList.contains('spoiler')) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    item.classList.remove('spoiler');
                                    item.dataset.spoilerRevealed = '1';
                                    return;
                                }
                                if (e) { e.preventDefault(); }
                                window.location.href = targetUrl;
                            } catch (_) { window.location.assign(targetUrl); }
                        };

                        item.style.cursor = 'pointer';
                        item.addEventListener('click', handleClick);
                    } else {
                        // 원더는 클릭 불가 표시
                        item.style.cursor = 'default';
                    }
                } catch (e) { console.warn('[SAFE:friend-click]', e); }

                // 라인업 스포일러 처리 (언어별 출시 여부 기준)
                try {
                    if (typeof isCharacterReleased === 'function' && friend.name !== currentPageChar) {
                        isCharacterReleased(friend.name).then((released) => {
                            try {
                                if (!released && !item.dataset.spoilerRevealed) {
                                    item.classList.add('spoiler');
                                }
                            } catch (_) { }
                        }).catch(() => { });
                    }
                } catch (e) { console.warn('[SAFE:friend-spoiler]', e); }

                item.appendChild(imgWrap);
                item.appendChild(textWrap);
                list.appendChild(item);
            });

            if (!list.children.length) return;

            lineupSection.appendChild(list);

            const partyContent = partyCardEl.querySelector('#recommended-party-content');
            if (partyContent && partyContent.parentNode === partyCardEl) {
                partyCardEl.insertBefore(lineupSection, partyContent);
            } else if (partyContent) {
                partyContent.parentNode.insertBefore(lineupSection, partyContent);
            } else {
                partyCardEl.appendChild(lineupSection);
            }
        } catch (e) {
            console.warn('[SAFE:loadFriendsLineup-inner]', e);
        }
    }

    function getPartyMember(member) {
        if (typeof member === 'string') return { name: member };
        return member && typeof member.name === 'string' ? member : { name: '' };
    }

    function appendPartyRoleIcon(container, member) {
        if (member.name !== 'J&C') return;
        const roleKeys = {
            '구원': 'medic', '굴복': 'breaker', '반항': 'assassin', '방위': 'guardian',
            '우월': 'striker', '지배': 'controller', '해명': 'navigator', '자율': 'autonomous'
        };
        const role = Object.prototype.hasOwnProperty.call(roleKeys, member.role) ? member.role : '우월';
        const roleName = getCharacterI18nText(`positions.${roleKeys[role]}`, role);
        const icon = document.createElement('img');
        icon.className = 'party-role-icon';
        ResponsiveImages.set(icon, `${BASE_URL}/assets/img/character-cards/직업_${role}.png`, container.classList.contains('sub-member-badge') ? '12px' : '19px');
        icon.alt = roleName;
        icon.title = roleName;
        container.appendChild(icon);
    }

    function loadRecommendedParty(partyData, hasFriends) {
        const container = document.getElementById('recommended-party-content');
        container.innerHTML = '';

        // 추천 동료 유무와 관계없이 PC에서는 2열로 표시한다.
        container.classList.toggle('party-grid-layout', hasFriends);
        container.classList.add('party-desktop-grid');

        // friends가 있을 경우 파티 리스트 위에 '파티' 라벨 추가 (다국어)
        if (hasFriends) {
            const partyLabel = document.createElement('h3');
            partyLabel.className = 'party-label';
            partyLabel.textContent = getCharacterI18nText('characterDetailParties', '파티');
            container.appendChild(partyLabel);
        }

        partyData.forEach((party, index) => {
            const partySection = document.createElement('div');
            partySection.className = 'party-section';

            // 파티 코멘트 컨테이너 생성 (나중에 추가하기 위해)
            let commentEl = null;
            if (party.comment || party.comment_en || party.comment_jp || party.comment_cn) {
                const currentLang = getCharacterDataLanguage();
                commentEl = document.createElement('p');
                commentEl.className = 'party-comment';

                if (window.__CHARACTER_ES_TEXT) {
                    commentEl.textContent = party.comment || '';
                } else if (currentLang === 'en' && party.comment_en) {
                    commentEl.textContent = party.comment_en;
                } else if (currentLang === 'jp' && party.comment_jp) {
                    commentEl.textContent = party.comment_jp;
                } else if (currentLang === 'cn' && party.comment_cn) {
                    commentEl.textContent = party.comment_cn;
                } else {
                    commentEl.textContent = party.comment;
                }
                if (!commentEl.textContent) commentEl = null;
            }

            const partyList = document.createElement('div');
            partyList.className = 'party-list';
            // 코멘트가 없는 파티는 멤버 카드가 가로 폭을 꽉 채우도록 별도 레이아웃 클래스 부여
            if (!commentEl) {
                partyList.classList.add('no-comment');
            }

            // Process each member asynchronously
            const processMembers = async () => {
                const currentPageChar = new URLSearchParams(window.location.search).get('name') || window.__CHARACTER_DEFAULT || '';
                const members = party.members;
                const totalMembers = members.length;
                const isFiveMemberParty = totalMembers === 5;

                for (let i = 0; i < totalMembers; i++) {
                    const member = getPartyMember(members[i]);
                    const memberName = member.name;
                    if (!memberName) continue;

                    // Case: 4th member in a 5-member party -> Combine with 5th
                    if (isFiveMemberParty && i === 3) {
                        const nextMember = getPartyMember(members[i + 1]);
                        const nextMemberName = nextMember.name;
                        if (nextMemberName) {
                            const memberItem = document.createElement('a');
                            memberItem.className = 'party-member';
                            memberItem.href = buildCharacterDetailUrl(memberName);

                            // Spoiler check for main member
                            const isReleased = await isCharacterReleased(memberName);
                            if (!isReleased && memberName !== currentPageChar) {
                                memberItem.classList.add('spoiler');
                                memberItem.addEventListener('click', function (e) {
                                    if (this.classList.contains('spoiler')) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        this.classList.remove('spoiler');
                                    }
                                });
                            }
                            if (memberName === currentPageChar) {
                                memberItem.classList.remove('spoiler');
                            }

                            const link = document.createElement('a');
                            link.href = buildCharacterDetailUrl(memberName);

                            const img = document.createElement('img');
                            TierImages.set(img, `/assets/img/tier/${memberName}.webp`, '(max-width: 1200px) 45px, 50px');
                            img.alt = memberName;
                            img.onerror = function () { this.style.display = 'none'; };
                            link.className = 'party-portrait';
                            link.appendChild(img);
                            appendPartyRoleIcon(link, member);
                            memberItem.appendChild(link);

                            // Sub Member Badge (5th member)
                            const subBadge = document.createElement('div');
                            subBadge.className = 'sub-member-badge';
                            // Add title/tooltip for 5th member name
                            subBadge.title = getLocalizedCharacterName(nextMemberName);

                            const subImg = document.createElement('img');
                            TierImages.set(subImg, `/assets/img/tier/${nextMemberName}.webp`, '(max-width: 1200px) 22px, 26px');
                            subImg.alt = nextMemberName;
                            subBadge.appendChild(subImg);
                            appendPartyRoleIcon(subBadge, nextMember);
                            memberItem.appendChild(subBadge);

                            const name = document.createElement('span');
                            name.className = 'character-name';
                            name.textContent = getLocalizedCharacterName(memberName);
                            memberItem.appendChild(name);

                            partyList.appendChild(memberItem);

                            // Skip next iteration
                            i++;
                            continue;
                        }
                    }

                    const memberItem = document.createElement('a');
                    memberItem.className = 'party-member';
                    if (memberName !== "") {
                        memberItem.href = buildCharacterDetailUrl(memberName);
                    }

                    const isReleased = await isCharacterReleased(memberName);

                    if (!isReleased && memberName !== currentPageChar && memberName !== "") {
                        memberItem.classList.add('spoiler');
                        memberItem.addEventListener('click', function (e) {
                            if (this.classList.contains('spoiler')) {
                                e.preventDefault();
                                e.stopPropagation();
                                this.classList.remove('spoiler');
                            }
                        });
                    }
                    if (memberName === currentPageChar) {
                        memberItem.classList.remove('spoiler');
                    }

                    const link = document.createElement('a');
                    link.href = buildCharacterDetailUrl(memberName);

                    const img = document.createElement('img');
                    TierImages.set(img, `/assets/img/tier/${memberName}.webp`, '(max-width: 1200px) 45px, 50px');
                    img.alt = memberName;
                    img.onerror = function () { this.style.display = 'none'; };

                    const name = document.createElement('span');
                    name.className = 'character-name';
                    name.textContent = getLocalizedCharacterName(memberName);

                    link.className = 'party-portrait';
                    link.appendChild(img);
                    appendPartyRoleIcon(link, member);
                    memberItem.appendChild(link);
                    memberItem.appendChild(name);
                    partyList.appendChild(memberItem);
                }
            };

            // Start processing members
            processMembers().then(() => window.stageCharacterPartyMembers?.(partyList, '.party-member'));

            partySection.appendChild(partyList);

            // 파티 리스트 아래에 코멘트 추가 (friends가 없는 경우에만 표시)
            if (commentEl && !hasFriends) {
                const commentContainer = document.createElement('div');
                commentContainer.className = 'comment-container';
                commentContainer.appendChild(commentEl);
                partySection.appendChild(commentContainer);
            }

            container.appendChild(partySection);
        });
    }

    // 실수로 포커스가 들어오면 즉시 떼기(드래그는 유지됨)
    document.querySelectorAll('.drag-me').forEach(el => {
        el.addEventListener('focus', () => el.blur());
    });

