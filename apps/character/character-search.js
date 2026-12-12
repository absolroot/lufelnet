(function () {
    'use strict';

    const state = window.__characterSearchState || (window.__characterSearchState = {
        initialized: false,
        bound: false,
        sortedCharacters: [],
        selectedSearchKey: null,
        searchIndex: {},
        setDataset: null,
        refresh: null,
        cachedCards: null
    });

    const nicknameMap = {
        'Anri.Lumina': '아란·서리꽃',
        'Anri Lumina': '아란·서리꽃',
        '유이': 'YUI',
        '라멘': '카노 슌',
        'Shun·Pioneer': '슌·프론티어',
        'Shun Pioneer': '슌·프론티어',
        'SOY·Pioneer': '슌·프론티어',
        '駿·生命欲の暴走': '슌·프론티어',
        '加納 駿・フロンティア': '슌·프론티어',
        'Shoki·Notte': '쇼키·암야',
        'Shoki Notte': '쇼키·암야',
        'LUCE·Notte': '쇼키·암야',
        '星輝·生命欲の暴走': '쇼키·암야',
        '池波 星輝·永夜': '쇼키·암야',
        '욧샤': '사카모토 류지',
        '수모코': '노게 토모코·여름',
        '수토하': '아라이 모토하·여름',
        '왕왕루': '도겐자카 루우나',
        '얼탱': '아시야 마사키',
        '조커': '아마미야 렌',
        '의사': '키타자토 키라',
        '와가하이': '모르가나',
        '수나미': '미나미·여름',
        '수미유': '미유·여름',
        '수유': '미유·여름',
        '그새끼': '아케치 고로',
        '선생': '카타야마 쿠미',
        '에우떼르빼': '나가오 마나카',
        '화오링': '리 야오링·사자무',
        '불오링': '리 야오링·사자무',
        '5리코': '타네무라 리코·매화',
        '풍리코': '타네무라 리코·매화',
        '풍타뉴': '코토네 몽타뉴·백조',
        '백타뉴': '코토네 몽타뉴·백조',
        '3주': '유키 마코토',
        '센세': '카타야마 쿠미',
        'fuuka': '야마기시 후카',
        '섹토하': '아라이 모토하·청광',
        '3토하': '아라이 모토하·청광',
        '춤커': '아마미야 렌·댄싱 스타',
        '춤르가나': '모르가나·댄싱 스타',

        '学姐': '키리조 미츠루',
        '美鹤': '키리조 미츠루',
        '女松饼': '키리조 미츠루',
        '学妹': '요시자와 카스미',
        '芳泽': '요시자와 카스미',
        '路人女主': '요시자와 카스미',
        '风琴': '코토네 몽타뉴·백조',
        'sp琴': '코토네 몽타뉴·백조',
        '杏': '타카마키 안',
        '水素': '아라이 모토하·여름',
        'sp素羽': '아라이 모토하·여름',
        '水酥鱼': '아라이 모토하·여름',
        'sp池波': '이케나미 쇼키·암야',
        'sp吃播': '이케나미 쇼키·암야',
        '核YUI': 'YUI·스텔라',
        '电YUI': 'YUI',
        '45姐': 'YUI',
        '初音': 'YUI',
        '冰琴': '코토네 몽타뉴',
        '火010': '리 야오링·사자무',
        '火摇铃': '리 야오링·사자무',
        '燃烧刀': '리 야오링·사자무',
        '水海夕': '사하라 미유·여름',
        'sp海夕': '사하라 미유·여름',
        '真田': '사나다 아키히코',
        '蛋白粉': '사나다 아키히코',
        'C66': '나시모토 나루미',
        '成瑠瑠': '나시모토 나루미',
        '女仆': '나시모토 나루미',
        '牢理': '유키 마코토',
        '月球牢大': '유키 마코토',
        '鬼太郎': '유키 마코토',
        '白鸟': '시라토리 세이지',
        'joker': '아마미야 렌',
        '周可': '아마미야 렌',
        '肘可': '아마미야 렌',
        '汤达人': '아마미야 렌',
        '松饼': '아케치 고로',
        '饼哥': '아케치 고로',
        '电素': '아라이 모토하',
        '酥鱼': '아라이 모토하',
        '皮卡丘': '아라이 모토하',
        '医生': '키타자토 키라',
        '会长': '니지마 마코토',
        '钓鱼佬': '스미 토시야',
        '徐建军': '스미 토시야',
        '穷哥们': '키타가와 유스케',
        '穷哥': '키타가와 유스케',
        'fox': '키타가와 유스케',
        '春': '오쿠무라 하루',
        '大额头': '오쿠무라 하루',
        '莓莓': '시카노 이치고',
        '地雷妹': '시카노 이치고',
        '龙神': '사카모토 류지',

        'xcw': '니시모리 하루나',
        '小学生': '니시모리 하루나',
        '神山': '카미야마 레오',
        '特摄': '카미야마 레오',
        '狗': '코로마루',
        '狗子': '코로마루',
        '鸡哥': '쿠로타니 키요시',
        '中二病': '쿠로타니 키요시',
        '爱哥': '나가오 마나카',
        '轮椅': '나가오 마나카',
        'otto': '나가오 마나카',
        'sp理': '타네무라 리코·매화',
        '风理': '타네무라 리코·매화',
        '风纪委': '타네무라 리코·매화',
        '大理子': '타네무라 리코·매화',
        '绫香': '사카이 아야카',
        '吉他妹': '사카이 아야카',
        '强力英雄': '노게 토모코',
        '朋神': '노게 토모코',
        '打工战士': '노게 토모코',
        '010': '리 야오링',
        '李10': '리 야오링',
        '咒10': '리 야오링',
        '老太': '나가오 치즈코',
        '酒吧舞': '시이나 유우미',
        '985': '시이나 유우미',
        '阿姨': '토미야마 카요',
        '富山阿姨': '토미야마 카요',
        '辣妹': '토미야마 카요',
        '水波': '미야시타 미나미·여름',
        'sp美波': '미야시타 미나미·여름',
        '吃播': '이케나미 쇼키',
        '汪汪喵': '도겐자카 루우나',
        '67': '도겐자카 루우나',
        '琉七': '도겐자카 루우나',
        '双叶': '사쿠라 후타바',
        '老师': '카타야마 쿠미',
        '闪光腿': '카타야마 쿠미',
        '消防员': '나츠카와 미오',
        '夏川': '나츠카와 미오',
        '风花': '야마기시 후카',
        '盾妹': '사하라 미유',
        '妹妹': '사하라 미유',

        'mona': '모르가나',
        '猫': '모르가나',
        '哈基米': '모르가나',
        '美波': '미야시타 미나미',
        '护士': '미야시타 미나미',
        '水朋': '노게 토모코·여름',
        '帽子': '이오리 준페이',
        '帽神': '이오리 준페이',
        '张顺飞': '이오리 준페이',
        'sp骏': '카노 슌·프론티어',
        '芦谷': '아시야 마사키',
        '油咖哩': '타케바 유카리',
        '赛车妹': '하시모토 마유미',
        '鹿菲儿': '루페르',
        '猫头鹰': '루페르',
        '肥鸡': '루페르',
        '拉面哥': '카노 슌',
        '骏神': '카노 슌',
        '真女主': '후지카와 유키미',
        '查无此人': '후지카와 유키미'
    };

    const duplicateNicknameEntries = [
        ['学长', '사나다 아키히코'],
        ['学长', '아시야 마사키'],
        ['学长', '후지카와 유키미'],
        ['双子', 'J&C'],
        ['双胞胎', 'J&C'],
        ['YUI幻彩', 'YUI·스텔라'],
        ['幻彩YUI', 'YUI·스텔라']
    ];

    const nicknameEntries = [
        ...Object.entries(nicknameMap),
        ...duplicateNicknameEntries
    ];

    const searchTranslations = {
        en: {
            elements: {
                '만능': 'Almighty', '물리': 'Physical', '총격': 'Gun', '화염': 'Fire',
                '빙결': 'Ice', '전격': 'Electric', '질풍': 'Wind', '염동': 'Psychokinesis',
                '핵열': 'Nuclear', '축복': 'Bless', '주원': 'Curse',
                '버프': 'Buff', '디버프': 'Debuff', '디버프광역': 'AOE Debuff'
            },
            positions: {
                '구원': 'Medic', '굴복': 'Saboteur', '반항': 'Assassin', '방위': 'Guardian',
                '우월': 'Strategist', '지배': 'Sweeper', '해명': 'Elucidator', '자율': 'Virtuoso'
            }
        },
        jp: {
            elements: {
                '만능': '万能', '물리': '物理', '총격': '銃撃', '화염': '火炎',
                '빙결': '氷結', '전격': '電撃', '질풍': '疾風', '염동': '念動',
                '핵열': '核熱', '축복': '祝福', '주원': '呪怨',
                '버프': 'バフ', '디버프': 'デバフ', '디버프광역': 'デバフ広域'
            },
            positions: {
                '구원': '救済', '굴복': '屈服', '반항': '反抗', '방위': '防衛',
                '우월': '優越', '지배': '支配', '해명': '解明', '자율': '自律'
            }
        }
    };

    function getCachedCards() {
        if (!state.cachedCards || state.cachedCards.length === 0) {
            state.cachedCards = Array.from(document.querySelectorAll('#characterCards > .character-tile--portrait'));
        }
        return state.cachedCards;
    }

    function invalidateCardCache() {
        state.cachedCards = null;
    }

    function getCurrentLang() {
        try {
            if (typeof LanguageRouter !== 'undefined' && LanguageRouter.getCurrentLanguage) {
                return LanguageRouter.getCurrentLanguage();
            }
        } catch (_) { }
        return 'kr';
    }

    function normalizeToken(value) {
        return String(value || '').toLowerCase().replace(/\s+/g, '');
    }

    function buildCharacterSearchQueries(value) {
        const query = String(value || '').trim().toLowerCase();
        const identity = window.CharacterDataUtils.normalizeIdentityName(query);
        return query && identity && identity !== query ? [query, identity] : [query].filter(Boolean);
    }

    function getDisplayCodename(charData, lang) {
        if (!charData) return '';
        if (window.CharacterDataUtils && typeof window.CharacterDataUtils.getDisplayCodename === 'function') {
            return window.CharacterDataUtils.getDisplayCodename(charData, lang);
        }
        if (lang === 'en' && charData.codename_en) return charData.codename_en;
        return charData.codename || '';
    }

    function getDisplayName(characterName) {
        const charData = (window.characterData && window.characterData[characterName]) || {};
        const lang = getCurrentLang();

        if (lang === 'en') {
            const codename = getDisplayCodename(charData, lang);
            return window.LufelSpanishNames?.codename(codename) || codename || window.LufelSpanishNames?.character(charData.name_en) || charData.name_en || charData.name || characterName;
        }
        if (lang === 'jp') {
            return charData.name_jp || charData.name || characterName;
        }
        if (lang === 'cn') {
            return charData.name_cn || charData.name || characterName;
        }
        return charData.name || characterName;
    }

    function isFutabaOracleAliasTarget(characterName, charData) {
        if (characterName === '후타바') return true;
        return String((charData && charData.codename) || '').toLowerCase() === 'navi';
    }

    function buildSearchIndex() {
        const nextIndex = {};
        const data = window.characterData || {};

        state.sortedCharacters.forEach((name) => {
            const char = data[name];
            if (!char) return;

            const identityNames = window.CharacterDataUtils.getIdentityNames(char);
            const terms = [
                name,
                ...identityNames,
                ...identityNames.map(window.CharacterDataUtils.normalizeIdentityName),
                char.persona,
                char.persona_en,
                char.persona_jp,
                char.persona_cn,
                char.tag,
                char.tag_en,
                char.tag_jp,
                char.role_en,
                char.role_jp,
                char.element,
                char.position
            ].filter(Boolean);

            if (window.__LUFEL_SPANISH_PAGE__ && window.I18nService) {
                if (window.LufelSpanishNames) {
                    const identity = window.LufelSpanishNames.identity(name);
                    if (identity) terms.push(identity.name, identity.codename);
                }
                terms.push(window.I18nService.translateTerm(char.element), window.I18nService.translateTerm(char.position));
                Object.entries(window.I18N_PAGE_CHARACTER_ES.filterLabels).forEach(([key, label]) => {
                    if (char.tag && char.tag.replace(/\s/g, '').includes(key.replace(/\s/g, ''))) terms.push(label);
                });
            }
            if (char.element) {
                const enElement = searchTranslations.en.elements[char.element];
                const jpElement = searchTranslations.jp.elements[char.element];
                if (enElement) terms.push(enElement);
                if (jpElement) terms.push(jpElement);
            }

            if (char.position) {
                const enPosition = searchTranslations.en.positions[char.position];
                const jpPosition = searchTranslations.jp.positions[char.position];
                if (enPosition) terms.push(enPosition);
                if (jpPosition) terms.push(jpPosition);
            }

            nicknameEntries.forEach(([nickname, realName]) => {
                if (realName === name || realName === char.name) {
                    terms.push(nickname);
                }
            });

            if (isFutabaOracleAliasTarget(name, char)) {
                terms.push('oracle');
            }

            const indexed = terms.join(' ').toLowerCase();
            nextIndex[name] = window.__LUFEL_SPANISH_PAGE__ ? indexed + ' ' + indexed.normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC') : indexed;
        });

        state.searchIndex = nextIndex;
    }

    function updateSearchCount(count) {
        const searchCount = document.querySelector('.search-count');
        if (!searchCount) return;

        const countText = window.i18nFilteredCount || '전체';
        const countUnit = window.i18nCountUnit ?? '';
        searchCount.textContent = `${countText} ${count}${countUnit}`;
    }

    function hasElementalAilment(tagsRaw) {
        return tagsRaw.includes('원소 이상') && !tagsRaw.includes('원소 이상 제거');
    }

    function hasTag(characterTags, wantedTag, isPersona3, isPersona5, isP5D, isP5X, isLimited, isAsiaLimited, hasMindscapeCore) {
        const wantedNorm = normalizeToken(wantedTag);
        const tagsRaw = String(characterTags || '');

        if (wantedNorm === 'persona5' || wantedNorm === '페르소나5') return isPersona5;
        if (wantedNorm === 'persona3' || wantedNorm === '페르소나3') return isPersona3;
        if (wantedNorm === 'p5d') return isP5D;
        if (wantedNorm === 'p5x') return isP5X;
        if (wantedNorm === '한정' || wantedNorm === 'limited') return isLimited;
        if (wantedNorm === '통상' || wantedNorm === 'normal') return !isLimited;
        if (wantedNorm === 'normalasia') return !isAsiaLimited;
        if (wantedNorm === 'mindscapecore' || wantedNorm === '심상코어') return hasMindscapeCore;

        switch (wantedNorm) {
            case 'technical':
                return tagsRaw.includes('TECHNICAL') || tagsRaw.includes('스킬마스터');
            case '추가효과':
                return tagsRaw.includes('추가 효과') || tagsRaw.includes('추가효과');
            case '지속대미지':
                return tagsRaw.includes('지속 대미지') || tagsRaw.includes('화상') || tagsRaw.includes('주원');
            case '화상':
                return tagsRaw.includes('화상') || hasElementalAilment(tagsRaw);
            case '풍습':
                return tagsRaw.includes('풍습') || hasElementalAilment(tagsRaw);
            case '감전':
                return tagsRaw.includes('감전') || hasElementalAilment(tagsRaw);
            case '동결':
                return tagsRaw.includes('동결') || hasElementalAilment(tagsRaw);
            case 'hp소모':
                return tagsRaw.includes('HP 소모');
            case '적합성저하':
                return tagsRaw.includes('적합성 저하');
            case '실드':
                return tagsRaw.includes('실드');
            case '효과명중':
                return tagsRaw.includes('효과 명중') || tagsRaw.includes('효과명중');
            case '크리티컬확률':
                return tagsRaw.includes('크리티컬 확률') || tagsRaw.includes('크리티컬확률');
            case '방어력감소':
                return tagsRaw.includes('방어력 감소') || tagsRaw.includes('방어력감소');
            case '관통':
                return tagsRaw.includes('관통');
            default:
                return false;
        }
    }

    function applyFilters() {
        const selectedElements = Array.from(document.querySelectorAll('input[name="element"]:checked')).map((cb) => cb.value);
        const selectedPositions = Array.from(document.querySelectorAll('input[name="position"]:checked')).map((cb) => cb.value);
        const selectedRarities = Array.from(document.querySelectorAll('input[name="rarity"]:checked')).map((cb) => Number(cb.value));
        const selectedTags = Array.from(document.querySelectorAll('input[name="tag"]:checked')).map((cb) => cb.value);

        let visibleCount = 0;
        const cards = getCachedCards();

        const noElementFilter = selectedElements.length === 0;
        const noPositionFilter = selectedPositions.length === 0;
        const noRarityFilter = selectedRarities.length === 0;
        const noTagFilter = selectedTags.length === 0;

        for (let i = 0, len = cards.length; i < len; i++) {
            const card = cards[i];
            const element = card.dataset.element;
            const position = card.dataset.position;
            const rarity = Number(card.dataset.rarity);
            const isPersona5 = card.dataset.persona5 === 'true';
            const isPersona3 = card.dataset.persona3 === 'true';
            const isP5D = card.dataset.p5d === 'true';
            const isP5X = card.dataset.p5x === 'true';
            const isLimited = card.dataset.limit === 'true';
            const isAsiaLimited = card.dataset.limitAsia === 'true';
            const hasMindscapeCore = card.dataset.mindscapeCore === 'true';
            const characterTags = card.dataset.tags || '';

            const elementMatch = noElementFilter
                || selectedElements.includes(element)
                || (element === '질풍빙결' && (selectedElements.includes('질풍') || selectedElements.includes('빙결')))
                || (element === '축복주원' && (selectedElements.includes('축복') || selectedElements.includes('주원')));
            const positionMatch = noPositionFilter || selectedPositions.includes(position);
            const rarityMatch = noRarityFilter || selectedRarities.includes(rarity);
            const tagMatch = noTagFilter || selectedTags.every((tag) => hasTag(characterTags, tag, isPersona3, isPersona5, isP5D, isP5X, isLimited, isAsiaLimited, hasMindscapeCore));

            const shouldHide = !(elementMatch && positionMatch && rarityMatch && tagMatch) || card.classList.contains('hidden-by-search');
            card.classList.toggle('hidden-by-filter', shouldHide);
            if (!shouldHide) visibleCount += 1;
        }

        updateSearchCount(visibleCount);
    }

    function filterBySearch(searchValue) {
        const queries = buildCharacterSearchQueries(searchValue);
        const cards = getCachedCards();

        if (queries.length === 0) {
            for (let i = 0, len = cards.length; i < len; i++) {
                cards[i].classList.remove('hidden-by-search');
            }
            applyFilters();
            return;
        }

        const matched = new Set();
        const idx = state.searchIndex;
        const names = state.selectedSearchKey ? [state.selectedSearchKey] : Object.keys(idx);
        for (let i = 0, len = names.length; i < len; i++) {
            const indexed = idx[names[i]];
            if (names[i] === state.selectedSearchKey || queries.some((q) => indexed.includes(q) || window.LufelSpanishNames?.matches?.(names[i], q))) {
                matched.add(names[i]);
            }
        }

        for (let i = 0, len = cards.length; i < len; i++) {
            const card = cards[i];
            const characterName = card.querySelector('[data-character-prefetch]')?.dataset.characterPrefetch;
            card.classList.toggle('hidden-by-search', !matched.has(characterName));
        }

        applyFilters();
    }

    function renderDropdown(searchValue) {
        const dropdown = document.getElementById('searchDropdown');
        if (!dropdown) return;

        const queries = buildCharacterSearchQueries(searchValue);
        dropdown.innerHTML = '';

        if (queries.length === 0) {
            dropdown.style.display = 'none';
            return;
        }

        const matches = state.sortedCharacters.filter((characterName) => {
            const charData = window.characterData && window.characterData[characterName];
            if (!charData) return false;

            const displayName = String(getDisplayName(characterName)).toLowerCase();
            const codename = String(charData.codename || '').toLowerCase();
            const codenameEn = String(charData.codename_en || '').toLowerCase();
            const key = String(characterName || '').toLowerCase();
            const indexed = String(state.searchIndex[characterName] || '');
            const queryMatch = queries.some((q) => {
                return displayName.includes(q) || codename.includes(q) || codenameEn.includes(q) || key.includes(q) || indexed.includes(q) || window.LufelSpanishNames?.matches(characterName, q);
            });
            const nicknameMatch = nicknameEntries.some(([nickname, realName]) => {
                const nick = nickname.toLowerCase();
                return queries.some((q) => nick.includes(q)) && realName === characterName;
            });
            return queryMatch || nicknameMatch;
        });

        if (!matches.length) {
            dropdown.style.display = 'none';
            return;
        }

        dropdown.style.display = 'block';
        matches.slice(0, 25).forEach((name) => {
            const div = document.createElement('div');
            div.className = 'dropdown-item';
            const displayName = getDisplayName(name);
            div.textContent = displayName;
            div.addEventListener('click', () => {
                const searchInput = document.getElementById('characterSearch');
                state.selectedSearchKey = name;
                if (searchInput) searchInput.value = displayName;
                dropdown.style.display = 'none';
                filterBySearch(String(displayName).toLowerCase());
            });
            dropdown.appendChild(div);
        });
    }

    function bindOnce() {
        if (state.bound) return;
        state.bound = true;

        const filterInputs = document.querySelectorAll('input[type="checkbox"]');
        filterInputs.forEach((input) => {
            input.addEventListener('change', () => {
                applyFilters();
            });
        });

        const filterToggleBtn = document.querySelector('.filter-toggle-btn');
        const filterContent = document.querySelector('.filter-content');
        const filterResetBtn = document.querySelector('.filter-reset-btn');
        const checkboxes = document.querySelectorAll('.filter-options input[type="checkbox"]');

        if (filterContent) {
            filterContent.style.display = 'block';
            filterContent.style.visibility = 'visible';
        }

        if (filterToggleBtn && filterContent) {
            filterToggleBtn.addEventListener('click', () => {
                filterContent.style.display = filterContent.style.display === 'none' ? 'block' : 'none';
            });
            filterToggleBtn.style.display = 'none';
        }

        if (filterResetBtn) {
            filterResetBtn.addEventListener('click', () => {
                checkboxes.forEach((cb) => { cb.checked = false; });
                filterResetBtn.style.display = 'none';
                applyFilters();
            });
            filterResetBtn.style.display = 'none';
        }

        const searchInput = document.getElementById('characterSearch');
        const dropdown = document.getElementById('searchDropdown');
        if (searchInput) {
            searchInput.addEventListener('input', (event) => {
                state.selectedSearchKey = null;
                const value = String(event.target.value || '');
                renderDropdown(value);
                filterBySearch(value.toLowerCase());
            });

            searchInput.addEventListener('blur', () => {
                setTimeout(() => {
                    if (dropdown) dropdown.style.display = 'none';
                }, 200);
            });
        }
    }

    function initializeFiltersAndSearch(sortedCharacters) {
        state.sortedCharacters = Array.isArray(sortedCharacters) ? sortedCharacters : [];
        invalidateCardCache();
        buildSearchIndex();
        bindOnce();

        const searchInput = document.getElementById('characterSearch');
        if (!state.initialized && searchInput) {
            const urlParams = new URLSearchParams(window.location.search);
            const searchParam = urlParams.get('q') || urlParams.get('search');
            if (searchParam) {
                searchInput.value = searchParam;
            }
        }

        state.setDataset = function setDataset(nextSortedCharacters) {
            state.sortedCharacters = Array.isArray(nextSortedCharacters) ? nextSortedCharacters : [];
            invalidateCardCache();
            buildSearchIndex();
        };

        state.refresh = function refresh() {
            const input = document.getElementById('characterSearch');
            const value = input ? String(input.value || '').toLowerCase() : '';
            filterBySearch(value);
        };

        state.refresh();
        state.initialized = true;
    }

    window.CharacterSearch = {
        initOnce: initializeFiltersAndSearch,
        setSearchDataset(sortedCharacters) {
            if (typeof state.setDataset === 'function') {
                state.setDataset(sortedCharacters);
            } else {
                state.sortedCharacters = Array.isArray(sortedCharacters) ? sortedCharacters : [];
                buildSearchIndex();
            }
            if (typeof state.refresh === 'function') {
                state.refresh();
            }
        }
    };

    // Backward-compatible API
    window.initCharacterSearch = initializeFiltersAndSearch;
})();
