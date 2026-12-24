function getTierText(key, fallback = '') {
        if (typeof window.t === 'function') {
            return window.t(key, fallback);
        }
        if (window.I18nService && typeof window.I18nService.t === 'function') {
            return window.I18nService.t(key, fallback);
        }
        return fallback || key;
    }

    function getTierPageMode() {
        const forcedMode = String(window.__TIER_PAGE_MODE__ || '').toLowerCase();
        if (forcedMode === 'list' || forcedMode === 'maker') {
            return forcedMode;
        }

        const path = String(window.location.pathname || '').toLowerCase();
        if (/^\/(kr|en|jp|cn|es)\/tier-maker\/?$/.test(path)) return 'maker';
        if (/^\/(kr|en|jp|cn|es)\/tier\/?$/.test(path)) return 'list';
        if (/^\/tier-maker\/?$/.test(path)) return 'maker';
        if (/^\/tier\/?$/.test(path)) return 'list';

        const urlParams = new URLSearchParams(window.location.search || '');
        return urlParams.get('list') === 'false' ? 'maker' : 'list';
    }

    function isTierListMode() {
        return getTierPageMode() === 'list';
    }

    function getTierPathLanguage() {
        const seoLang = String(window.__SEO_PATH_LANG__ || '').toLowerCase();
        if (['kr', 'en', 'jp', 'cn', 'es'].includes(seoLang)) {
            return seoLang;
        }

        if (typeof LanguageRouter !== 'undefined' && typeof LanguageRouter.getCurrentLanguage === 'function') {
            const routerLang = String(LanguageRouter.getCurrentLanguage() || '').toLowerCase();
            if (['kr', 'en', 'jp', 'cn', 'es'].includes(routerLang)) {
                return routerLang;
            }
        }

        const pathMatch = String(window.location.pathname || '').match(/^\/(kr|en|jp|cn|es)(\/|$)/i);
        if (pathMatch && pathMatch[1]) {
            return String(pathMatch[1]).toLowerCase();
        }

        return 'kr';
    }

    function buildTierModeHref(mode) {
        const lang = getTierPathLanguage();
        const normalizedMode = mode === 'maker' ? 'maker' : 'list';
        const path = normalizedMode === 'maker'
            ? `/${lang}/tier-maker/`
            : `/${lang}/tier/`;

        const params = new URLSearchParams(window.location.search || '');
        params.delete('lang');
        params.delete('list');
        params.delete('v');
        const query = params.toString();
        const hash = window.location.hash || '';
        const base = String(window.BASE_URL || '').replace(/\/+$/, '');

        return `${base}${path}${query ? `?${query}` : ''}${hash}`;
    }

    function updateTierModeTabs() {
        const listTab = document.getElementById('tier-tab-list');
        const makerTab = document.getElementById('tier-tab-maker');
        if (!listTab || !makerTab) return;

        const tierListTitle = getTierText('tierListTitle', '티어 리스트');
        const tierMakerTitle = getTierText('tierMakerTitle', '티어 메이커');
        listTab.textContent = tierListTitle;
        makerTab.textContent = tierMakerTitle;

        listTab.href = buildTierModeHref('list');
        makerTab.href = buildTierModeHref('maker');

        const mode = getTierPageMode();
        const isList = mode === 'list';
        listTab.classList.toggle('active', isList);
        makerTab.classList.toggle('active', !isList);
        listTab.setAttribute('aria-current', isList ? 'page' : 'false');
        makerTab.setAttribute('aria-current', !isList ? 'page' : 'false');
    }

    // 다국어 지원 함수
    async function updateLanguageContent() {
        const currentLang = typeof LanguageRouter !== 'undefined' ? LanguageRouter.getCurrentLanguage() : 'kr';

        // i18n 시스템 로드 대기 (필요시)
        if (typeof window.t !== 'function') {
            console.warn('[Position-Tier] i18n not loaded yet in updateLanguageContent');
        }

        const isListMode = isTierListMode();

        // 네비게이션 및 제목 업데이트 (i18n 시스템이 자동 처리하므로 필요 없음)
        // data-i18n 속성으로 처리됨

        const tierListTitle = getTierText('tierListTitle', '티어 리스트');
        const tierMakerTitle = getTierText('tierMakerTitle', '티어 메이커');

        // list=false일 때 제목 변경 (네비게이션과 페이지 타이틀)
        const navCurrent = document.getElementById('nav-current');
        const pageTitle = document.getElementById('page-title');

        if (isListMode) {
            // 티어 리스트 모드
            if (navCurrent) navCurrent.textContent = tierListTitle;
            if (pageTitle) pageTitle.textContent = tierListTitle;
        } else {
            // 티어 메이커 모드
            if (navCurrent) navCurrent.textContent = tierMakerTitle;
            if (pageTitle) pageTitle.textContent = tierMakerTitle;
        }

        updateTierModeTabs();

        if (window.__LUFEL_SPANISH_PAGE__) {
            const labels = window.I18N_PAGE_TIER_ES?.filterIconLabels || {};
            document.querySelectorAll('.filter-options label input').forEach((input) => {
                const img = input.parentElement.querySelector('img');
                if (img && labels[input.value]) img.alt = labels[input.value];
            });
            document.querySelector('.filter-toggle-btn')?.setAttribute('aria-label', 'Filtrar');
            document.querySelector('.filter-reset-btn')?.setAttribute('aria-label', 'Restablecer filtros');
        }

        // 도움말 메시지 업데이트 (리스트 모드에서는 숨김)
        const helpText = document.querySelector('.help-text');
        if (helpText) {
            helpText.style.display = isListMode ? 'none' : 'block';
        }

        // 티어 기준 섹션 표시/숨김 및 언어 업데이트
        const tierCriteriaSection = document.getElementById('tier-criteria-section');
        if (tierCriteriaSection) {
            if (isListMode) {
                // 티어 리스트 모드일 때 표시
                tierCriteriaSection.style.display = 'block';
                await updateTierCriteriaLanguage(currentLang);
            } else {
                // 티어 메이커 모드일 때는 숨김
                tierCriteriaSection.style.display = 'none';
            }
        }

        // 티어 소스 토글 섹션 노출/라벨 현지화 (en/jp 전용)
        const sourceToggle = document.getElementById('tier-source-toggle');
        const btnGlobal = document.getElementById('btn-global-tier');
        const btnKR = document.getElementById('btn-kr-tier');
        const btnKRSpoiler = document.getElementById('btn-kr-spoiler-tier');
        if (sourceToggle && btnGlobal && btnKR && btnKRSpoiler) {
            // 리스트 모드(보기)에서만 노출, 메이커(list=false)에서는 숨김
            if (isListMode && (['en', 'jp', 'es'].includes(currentLang))) {
                sourceToggle.style.display = 'block';
                btnGlobal.textContent = getTierText('tierSourceGlobal', btnGlobal.textContent || 'Global');
                btnKR.textContent = getTierText('tierSourceGlobalOnKr', btnKR.textContent || 'GLB on KR');
                btnKRSpoiler.textContent = getTierText('tierSourceKrSpoiler', btnKRSpoiler.textContent || '[Spoiler] KR');
            } else {
                sourceToggle.style.display = 'none';
            }
        }


        if (typeof window.renderTierQa === 'function') {
            window.renderTierQa();
        }
    }

    // 티어 기준 언어 업데이트 함수 (i18n 전용)
    async function updateTierCriteriaLanguage(currentLang) {
        console.log('[Tier Criteria] Updating with lang:', currentLang);

        // i18n이 로드될 때까지 대기 (100ms 폴링 대신 이벤트/짧은 주기로 즉시 반응)
        if (typeof window.t !== 'function') {
            if (window.I18nService && typeof window.I18nService.ready === 'object' && typeof window.I18nService.ready.then === 'function') {
                await Promise.race([window.I18nService.ready.catch(() => {}), new Promise(resolve => setTimeout(resolve, 1500))]);
            }
            const deadline = Date.now() + 5000;
            while (typeof window.t !== 'function' && Date.now() < deadline) {
                await new Promise(resolve => setTimeout(resolve, 25));
            }
        }

        if (typeof window.t !== 'function') {
            console.error('[Tier Criteria] i18n failed to load after 5 seconds');
            return;
        }

        console.log('[Tier Criteria] i18n loaded successfully');

        // Disclaimer 업데이트
        const disclaimerText = document.getElementById('tier-disclaimer-text');
        if (disclaimerText) {
            const disclaimer = window.t('tierCriteriaDisclaimer');
            if (disclaimer) {
                disclaimerText.textContent = disclaimer;
            }
        }

        // Tier Criteria List 업데이트
        const criteriaList = document.getElementById('tier-criteria-list');
        if (criteriaList) {
            const items = window.t('tierCriteriaItems');
            if (Array.isArray(items)) {
                criteriaList.innerHTML = '';
                items.forEach(item => {
                    const li = document.createElement('li');
                    li.textContent = item;
                    criteriaList.appendChild(li);
                });
                console.log('[Tier Criteria] Rendered', items.length, 'items');
            }
        }
    }

    // 티어 기준 토글 기능 초기화
    function initTierCriteriaToggle() {
        const tierCriteriaBtn = document.getElementById('tier-criteria-btn');
        const tierCriteriaContent = document.getElementById('tier-criteria-content');
        if (tierCriteriaBtn && tierCriteriaContent) {
            const setTierCriteriaState = (isOpen, animate = false) => {
                window.disclosureMotion?.cancel(tierCriteriaContent);
                if (isOpen) {
                    tierCriteriaContent.style.display = 'block';
                    if (animate) window.disclosureMotion?.reveal(tierCriteriaContent);
                } else if (animate && window.disclosureMotion) {
                    window.disclosureMotion.collapse(tierCriteriaContent, () => { tierCriteriaContent.style.display = 'none'; });
                } else {
                    tierCriteriaContent.style.display = 'none';
                }
                tierCriteriaBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            };

            setTierCriteriaState(tierCriteriaContent.style.display !== 'none');

            tierCriteriaBtn.addEventListener('click', function () {
                const isOpen = tierCriteriaBtn.getAttribute('aria-expanded') === 'true';
                setTierCriteriaState(!isOpen, true);
            });
        }
    }

    // 스크립트에서 데이터 추출하는 함수
    function extractDataFromScript(scriptText) {
        // 더 이상 정규식 파싱을 사용하지 않습니다.
        throw new Error('Failed to extract data from script');
    }

    // 안전한 스크립트 로더
    function loadScriptOnce(src) {
        return new Promise((resolve, reject) => {
            const exists = Array.from(document.scripts).some(s => s.src && s.src.includes(src));
            if (exists) return resolve();
            const s = document.createElement('script');
            s.src = src;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Failed to load ' + src));
            document.head.appendChild(s);
        });
    }

    // 언어별 characters.js를 샌드박스에서 평가해 순수 데이터만 추출
    const characterRequests = new Map();
    // Keep the original roster when a source change replaces the page globals.
    const tierPageConfig = window.__TIER_POSITION_PAGE_CONFIG__ || {};
    const initialKrRoster = tierPageConfig.hasInitialKrRoster && window.characterData && window.characterList
        ? { characterData: window.characterData, characterList: window.characterList }
        : null;
    function fetchCharactersData(url) {
        if (!characterRequests.has(url)) {
            const request = readCharactersData(url).then(data => {
                if (!data) characterRequests.delete(url);
                return data;
            });
            characterRequests.set(url, request);
        }
        return characterRequests.get(url);
    }
    async function readCharactersData(url) {
        try {
            const res = await fetch(url, { cache: url.includes('?h=') ? 'default' : 'no-cache' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const text = await res.text();
            const sandbox = {};
            const win = (new Function('window', `${text}\n; return window;`))(sandbox);
            const list = win.characterList || { mainParty: [], supportParty: [] };
            const data = win.characterData || {};
            return { characterList: list, characterData: data };
        } catch (e) {
            return null;
        }
    }

    // 언어별 캐릭터 데이터 로딩 및 병합
    // listLangOverride: 'kr'를 전달하면 캐릭터 리스트는 KR 기준 사용 (표시 이름은 현재 언어 우선)
    let characterRequestVersion = 0;
    async function loadCharacterData(listLangOverride) {
        const version = ++characterRequestVersion;
        const currentLang = typeof LanguageRouter !== 'undefined' ? LanguageRouter.getCurrentLanguage() : 'kr';

        try {
            // 1) KR 데이터 샌드박스 로드
            const kr = initialKrRoster || await fetchCharactersData((tierPageConfig.krCharacterInfoUrl || '/data/character_info.js'));
            if (version !== characterRequestVersion) return false;
            if (!kr) throw new Error('Failed to load KR character data');
            const krCharacterData = kr.characterData || {};
            const krCharacterList = kr.characterList || { mainParty: [], supportParty: [] };

            // helper: 주어진 characterList 에 포함된 캐릭터만 남기도록 데이터 필터링
            const filterCharacterDataByList = (baseData, list) => {
                if (!baseData || !list) return baseData || {};
                const allowed = new Set([
                    ...(Array.isArray(list.mainParty) ? list.mainParty : []),
                    ...(Array.isArray(list.supportParty) ? list.supportParty : []),
                ]);
                // 리스트가 비어있으면 그대로 반환 (KR 전체 등)
                if (!allowed.size) return baseData;
                const filtered = {};
                Object.keys(baseData).forEach(key => {
                    if (allowed.has(key)) {
                        filtered[key] = baseData[key];
                    }
                });
                return filtered;
            };

            // 2. 언어별 데이터 로딩 (한국어가 아닌 경우)
            if (!((window.isKrLikeLanguage && window.isKrLikeLanguage(currentLang)) || currentLang === 'kr')) {
                try {
                    const langDataPath = (['en', 'jp', 'es'].includes(currentLang))
                        ? '/data/character_info_glb.js'
                        : `/data/${currentLang}/characters/characters.js`;
                    const langUrl = langDataPath === '/data/character_info_glb.js'
                        ? (tierPageConfig.glbCharacterInfoUrl || `${langDataPath}`)
                        : `${langDataPath}?v=${APP_VERSION}`;
                    const lang = await fetchCharactersData(langUrl);
                    if (version !== characterRequestVersion) return false;
                    if (!lang) throw new Error('lang load failed');
                    const langCharacterData = lang.characterData || {};
                    const langCharacterList = lang.characterList || { mainParty: [], supportParty: [] };

                    const mergedData = mergeCharacterData(krCharacterData, langCharacterData);
                    // 기본 머지 데이터
                    window.characterData = mergedData;
                    // GLB on KR 모드 및 티어 메이커 스포일러 설정에 따라 리스트 선택
                    window.characterList = (listLangOverride === 'kr') ? krCharacterList : langCharacterList;

                    // 언어별 리스트만 사용해야 하는 경우(스포일러 OFF)에는 캐릭터 풀을 해당 리스트로 제한
                    if (listLangOverride !== 'kr') {
                        window.characterData = filterCharacterDataByList(window.characterData, window.characterList);
                    }
                } catch (e) {
                    window.characterData = krCharacterData;
                    window.characterList = krCharacterList;
                }
            } else {
                // 한국어인 경우 그대로 사용
                window.characterData = krCharacterData;
                window.characterList = krCharacterList;
            }

            // 4. characterList가 변경되었으므로, 전역 캐시/파생 데이터 초기화 보조
            try {
                window.characterListUpdatedAt = Date.now();
            } catch (_) { }

            return true;

        } catch (error) {
            console.error('Failed to load character data:', error);
            return false;
        }
    }

    // 외부에서 리스트 소스 오버라이드로 재로딩할 수 있도록 전역 노출
    window.loadCharacterDataForTierSource = async function (listLangOverride) {
        return await loadCharacterData(listLangOverride);
    }

    // 캐릭터 데이터 병합 함수
    function mergeCharacterData(krData, langData) {
        const currentLang = typeof LanguageRouter !== 'undefined' ? LanguageRouter.getCurrentLanguage() : 'kr';
        if (window.CharacterDataUtils && typeof window.CharacterDataUtils.mergeCharacterData === 'function') {
            return window.CharacterDataUtils.mergeCharacterData({
                krData,
                langData,
                lang: currentLang
            });
        }

        return { ...(krData || {}) };
    }

    // 언어별 SEO 설정 함수
        function updateSEOContent() {
        const shouldLoadList = isTierListMode();
        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
            window.SeoEngine.setContextHint({
                domain: 'tier',
                mode: shouldLoadList ? 'list' : 'maker'
            }, { rerun: true });
        } else if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
            window.SeoEngine.run();
        }
    }

    // 중복 실행 방지를 위한 플래그
    let isInitializing = false;
    let isInitialized = false;
    let initializePageContentPromise = null;

    // 티어 메이커용 스포일러 토글 초기화
    function initPositionSpoilerToggle() {
        const container = document.getElementById('position-spoiler-container');
        const checkbox = document.getElementById('position-spoiler-toggle');
        const label = document.getElementById('position-spoiler-text');
        if (!container || !checkbox || !label) return;

        const currentLang = typeof LanguageRouter !== 'undefined' ? LanguageRouter.getCurrentLanguage() : 'kr';

        const isListMode = isTierListMode();

        // KR 이거나 리스트 모드면 숨김
        if (((window.isKrLikeLanguage && window.isKrLikeLanguage(currentLang)) || currentLang === 'kr') || isListMode) {
            container.style.display = 'none';
            return;
        }

        // 언어별 라벨
        label.textContent = getTierText('showSpoilers', 'Show Spoilers');

        // 기본 상태: 체크 해제 (현재 페이지 세션에서만 유지)
        container.style.display = 'flex';
        const applySpoiler = (useKR) => {
            if (typeof window.reloadPositionTierCharacterPool === 'function') {
                window.reloadPositionTierCharacterPool(useKR);
            }
        };

        if (window.SpoilerState && typeof window.SpoilerState.bindCheckbox === 'function') {
            window.SpoilerState.bindCheckbox({
                checkbox,
                container,
                displayStyle: 'flex',
                lang: currentLang,
                source: 'position-tier-maker',
                onChange: (enabled) => {
                    applySpoiler(enabled);
                }
            });
        } else {
            checkbox.checked = false;
            checkbox.addEventListener('change', function () {
                applySpoiler(this.checked);
            });
        }
    }

    async function initializePageContent() {
        // 이미 완료되었으면 즉시 반환
        if (isInitialized) return true;

        // 초기화 진행 중이면 같은 Promise를 공유해 완료까지 대기
        if (initializePageContentPromise) return initializePageContentPromise;

        initializePageContentPromise = (async () => {
            isInitializing = true;
            try {
                const currentLang = typeof LanguageRouter !== 'undefined' ? LanguageRouter.getCurrentLanguage() : 'kr';
                const spoilerEnabled = !isTierListMode()
                    && currentLang !== 'kr'
                    && window.SpoilerState
                    && typeof window.SpoilerState.get === 'function'
                    && !!window.SpoilerState.get();

                // 캐릭터 데이터 로딩 (기본은 언어별 리스트 기준; 스포일러 토글은 런타임에 풀만 다시 로드)
                const dataLoaded = await loadCharacterData(spoilerEnabled ? 'kr' : undefined);
                if (!dataLoaded || typeof window.characterData === 'undefined') {
                    console.error('characterData is not loaded');
                    return false;
                }

                // 포지션별 티어 메이커 초기화 (position-tiers.js에서 정의된 함수)
                if (typeof window.initPositionTierMaker === 'function') {
                    await window.initPositionTierMaker();
                } else {
                    console.error('initPositionTierMaker function not found');
                    return false;
                }

                // 초기화 완료
                isInitialized = true;
                return true;
            } finally {
                isInitializing = false;
                initializePageContentPromise = null;
            }
        })();

        return initializePageContentPromise;
    }

    // 페이지 로드 시 초기화
    document.addEventListener('DOMContentLoaded', async () => {
        //console.log('DOMContentLoaded event fired');

        updateTierModeTabs();

        // i18n 초기화 (제일 먼저)
        if (typeof initPageI18n === 'function') {
            await initPageI18n('tier');
        }

        Navigation.load('tier');

        // 티어 기준 토글 기능 초기화
        initTierCriteriaToggle();

        // SEO 설정 업데이트
        updateSEOContent();

        await updateLanguageContent();
        await initializePageContent();
        initPositionSpoilerToggle();

        // 티어 소스 버튼 이벤트 연결 (en/jp 전용)
        const btnGlobal = document.getElementById('btn-global-tier');
        const btnKR = document.getElementById('btn-kr-tier');
        const btnKRSpoiler = document.getElementById('btn-kr-spoiler-tier');
        const setActive = (which) => {
            if (!btnGlobal || !btnKR || !btnKRSpoiler) return;
            const applyActive = (el, active) => {
                el.style.background = active ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)';
                el.style.borderColor = active ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.2)';
            };
            applyActive(btnGlobal, which === 'global');
            applyActive(btnKR, which === 'kr');
            applyActive(btnKRSpoiler, which === 'kr_spoiler');
        };
        if (btnGlobal && btnKR && btnKRSpoiler) {
            // 기본값: Global 활성화
            setActive('global');
            btnGlobal.addEventListener('click', async () => {
                setActive('global');
                if (typeof window.setTierSource === 'function') await window.setTierSource('global');
            });
            btnKR.addEventListener('click', async () => {
                setActive('kr');
                if (typeof window.setTierSource === 'function') await window.setTierSource('kr');
            });
            btnKRSpoiler.addEventListener('click', async () => {
                setActive('kr_spoiler');
                if (typeof window.setTierSource === 'function') await window.setTierSource('kr_spoiler');
            });
        }
        window.LufelPageEntrance?.finish();
    });

    // 추가 안전장치
    window.addEventListener('load', async () => {
        //console.log('Window load event fired');
        if (!isInitialized) {
            //console.log('Page not initialized yet, running initialization...');
            await initializePageContent();
        }
    });
