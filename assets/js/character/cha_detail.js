// Stage party rows and detail cards when they first enter the viewport.
(() => {
    const staged = new WeakSet();
    const stagedItems = new WeakSet();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function animateEntrance(items) {
        if (motion.matches) return;
        const step = Math.min(45, 230 / Math.max(1, items.length - 1));
        items.forEach((item, index) => {
            if (!item.isConnected) return;
            const animation = item.animate([
                { opacity: 0, translate: '0 8px' },
                { opacity: 1, translate: '0 0' }
            ], { duration: 300, delay: index * step, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
            item.addEventListener('focusin', () => animation.finish(), { once: true });
        });
    }

    // Long skill and awareness descriptions must not animate before they reach the viewport.
    window.stageCharacterDetailItems = (grid, selector) => {
        if (!grid || motion.matches || !Element.prototype.animate) return;
        const items = Array.from(grid.querySelectorAll(selector)).filter(item => !stagedItems.has(item));
        if (!items.length) return;
        items.forEach(item => stagedItems.add(item));
        if (!('IntersectionObserver' in window)) return animateEntrance(items);
        const pending = new Set(items);
        const observer = new IntersectionObserver(entries => {
            if (motion.matches) return observer.disconnect();
            const entering = new Set();
            entries.forEach(({ target, isIntersecting }) => {
                if (target.isConnected && !isIntersecting) return;
                observer.unobserve(target);
                pending.delete(target);
                if (target.isConnected) entering.add(target);
            });
            animateEntrance(items.filter(item => entering.has(item)));
            if (!pending.size) observer.disconnect();
        }, { threshold: 0.01 });
        items.forEach(item => observer.observe(item));
    };

    window.stageCharacterPartyMembers = (row, selector) => {
        if (staged.has(row) || motion.matches || !Element.prototype.animate) return;
        const items = Array.from(row.querySelectorAll(selector));
        if (!items.length) return;
        staged.add(row);
        const play = () => {
            if (motion.matches || !row.isConnected) return;
            animateEntrance(Array.from(row.querySelectorAll(selector)));
        };
        if (!('IntersectionObserver' in window)) return play();
        const observer = new IntersectionObserver(entries => {
            if (!row.isConnected || motion.matches) return observer.disconnect();
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            play();
        }, { threshold: 0.1 });
        observer.observe(row);
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Animate each detail card only when it first enters the viewport.
    if ('IntersectionObserver' in window && Element.prototype.animate) {
        const cards = document.querySelectorAll('.main-wrapper > .card-style:not(.review-card, .skills-card, .ritual-card, .innate-card)');
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                observer.unobserve(entry.target);
                if (motionPreference.matches) return;
                entry.target.animate([
                    { opacity: 0, transform: 'translateY(16px)' },
                    { opacity: 1, transform: 'translateY(0)' }
                ], { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' });
            });
        }, { threshold: 0.01 });
        cards.forEach(card => {
            const rect = card.getBoundingClientRect();
            if (card.getClientRects().length && rect.top < window.innerHeight && rect.bottom > 0) return;
            observer.observe(card);
        });
    }

    window.stageCharacterReview = function (review, prosCons) {
        if (motionPreference.matches || !Element.prototype.animate) return;

        // Keep Markdown paragraphs separate while treating lists, tables and diagrams as one block each.
        const blocks = Array.from(review.children).filter(block => !block.matches('br, hr') &&
            (block.textContent.trim() || block.matches('img, video') || block.querySelector('img, video')));
        if (prosCons) blocks.push(prosCons);

        const animateBatch = items => {
            const step = Math.min(48, 216 / Math.max(1, items.length - 1));
            items.forEach((item, index) => {
                item.animate([
                    { opacity: 0, translate: '0 8px' },
                    { opacity: 1, translate: '0 0' }
                ], { duration: 300, delay: index * step, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
            });
        };

        const visible = blocks.filter(block => {
            const { top, bottom, height } = block.getBoundingClientRect();
            return height > 0 && top < window.innerHeight && bottom > 0;
        });
        animateBatch(visible);

        if (!('IntersectionObserver' in window)) return;
        const pending = new Set(blocks.filter(block => !visible.includes(block)));
        if (!pending.size) return;
        const observer = new IntersectionObserver(entries => {
            if (motionPreference.matches) {
                observer.disconnect();
                return;
            }
            const entering = new Set();
            entries.forEach(({ target, isIntersecting }) => {
                if (!isIntersecting) return;
                observer.unobserve(target);
                pending.delete(target);
                entering.add(target);
            });
            animateBatch(blocks.filter(block => entering.has(block)));
            if (!pending.size) observer.disconnect();
        });
        pending.forEach(block => observer.observe(block));
    };

    const segmentTransitions = new WeakMap();

    function getSegmentShape(button, row) {
        const rect = button.getBoundingClientRect();
        const rowRect = row.getBoundingClientRect();
        const background = getComputedStyle(button, '::before');
        // Match the skew and end extensions of the button's resting background.
        const skew = new DOMMatrixReadOnly(background.transform).c * rect.height / 2;
        const left = rect.left - rowRect.left + parseFloat(background.left);
        const right = rect.right - rowRect.left - parseFloat(background.right);
        return `polygon(${left - skew}px 0, ${right - skew}px 0, ${right + skew}px 100%, ${left + skew}px 100%)`;
    }

    window.animateCharacterSegment = function (previous, selected) {
        if (!previous || !selected || previous === selected || motionPreference.matches || !Element.prototype.animate) return;

        const strip = selected.closest('.character-segmented-strip');
        const fromRow = previous.offsetParent;
        const toRow = selected.offsetParent;
        if (!strip || !fromRow || !toRow) return;

        // The strip is one clipping region on desktop and two independent rows on mobile.
        const running = segmentTransitions.get(strip);
        running?.listeners.abort();
        const layers = running?.layers || new Map();
        const listeners = new AbortController();
        segmentTransitions.set(strip, { layers, listeners });

        function addLayer(row, clipPath, opacity) {
            const indicator = document.createElement('span');
            indicator.className = 'character-segmented-indicator';
            indicator.setAttribute('aria-hidden', 'true');
            indicator.style.clipPath = clipPath;
            indicator.style.opacity = opacity;
            row.append(indicator);
            layers.set(row, indicator);
        }

        if (!layers.size) addLayer(fromRow, getSegmentShape(previous, fromRow), 1);
        const destination = getSegmentShape(selected, toRow);
        if (!layers.has(toRow)) addLayer(toRow, destination, 0);
        strip.classList.add('is-transitioning');

        function clearTransition() {
            if (listeners.signal.aborted) return;
            listeners.abort();
            layers.forEach(layer => layer.remove());
            segmentTransitions.delete(strip);
            strip.classList.remove('is-transitioning');
        }

        window.addEventListener('resize', clearTransition, { signal: listeners.signal });
        motionPreference.addEventListener('change', clearTransition, { signal: listeners.signal });

        layers.forEach((layer, row) => {
            const style = getComputedStyle(layer);
            const start = { clipPath: style.clipPath, opacity: style.opacity };
            layer.getAnimations().forEach(animation => animation.cancel());

            const arriving = row === toRow;
            const morphing = arriving && fromRow === toRow;
            const animation = layer.animate([start, {
                clipPath: arriving ? destination : start.clipPath,
                opacity: arriving ? 1 : 0
            }], {
                duration: morphing ? 240 : (arriving ? 170 : 140),
                easing: 'cubic-bezier(.22, 1, .36, 1)',
                fill: 'both'
            });
            if (arriving) animation.onfinish = clearTransition;
        });
    };

    // 안전 실행 유틸리티: 개별 블록에서 에러가 나도 이후 로직이 계속 진행되도록 보장
    const safeRun = (name, fn) => {
        try { return fn && fn(); } catch (e) { console.warn(`[SAFE:${name}]`, e); }
    };
    const safeAddEvent = (el, evt, handler, name = 'event') => {
        try {
            if (el && el.addEventListener) {
                el.addEventListener(evt, (...args) => {
                    try { handler && handler(...args); } catch (e) { console.warn(`[SAFE:${name}:${evt}]`, e); }
                });
            }
        } catch (e) { console.warn(`[SAFE:addEvent:${name}]`, e); }
    };

    // 현재 언어 가져오기 함수
    function getCurrentLanguage() {
        if (typeof LanguageRouter !== 'undefined' && LanguageRouter.getCurrentLanguage) {
            const routedLang = LanguageRouter.getCurrentLanguage();
            if (routedLang) return routedLang;
        }

        // 먼저 쿼리 파라미터 확인
        const urlParams = new URLSearchParams(window.location.search);
        const langParam = urlParams.get('lang');
        if (langParam === 'en') return 'en';
        if (langParam === 'jp') return 'jp';
        if (langParam === 'cn') return 'cn';

        // 쿼리 파라미터가 없으면 경로 확인
        const path = window.location.pathname;
        if (path.includes('/en/')) return 'en';
        if (path.includes('/jp/')) return 'jp';
        if (path.includes('/cn/')) return 'cn';
        return 'kr';
    }

    function isKrLikeLanguage(lang) {
        return String(lang || '').toLowerCase() === 'kr';
    }

    function t(key, fallback) {
        if (typeof window.t === 'function') {
            try {
                return window.t(key, fallback);
            } catch (_) {}
        }
        if (window.I18nService && typeof window.I18nService.t === 'function') {
            const result = window.I18nService.t(key, fallback);
            if (result && result !== key) return result;
        }
        return fallback;
    }

    let syncMindscapeActive = false;
    let syncMindscapeUserToggled = false;

    function hasSyncMindscapeSkills(character) {
        if (!character) return false;
        return ['skill1', 'skill2', 'skill3'].some((skillType) => {
            const skill = character[skillType];
            return skill && skill.sync_description;
        });
    }

    function isSyncMindscapeDefaultLang(lang) {
        return lang === 'kr' || lang === 'cn';
    }

    function createSyncMindscapeHelpIcon() {
        let helpIcon = null;

        if (window.CharI18N && typeof window.CharI18N.createHelpIcon === 'function') {
            const template = document.createElement('template');
            template.innerHTML = window.CharI18N.createHelpIcon('sync-mindscape').trim();
            helpIcon = template.content.firstElementChild;
        }

        if (!helpIcon) {
            helpIcon = document.createElement('span');
            helpIcon.className = 'help-icon tooltip-text';
            helpIcon.setAttribute('data-help-type', 'sync-mindscape');
            helpIcon.setAttribute('tabindex', '0');
            helpIcon.textContent = '?';
        }

        helpIcon.classList.add('sync-mindscape-help');
        return helpIcon;
    }

    function escapeRegExp(value) {
        return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function formatSkillDescription(description, levelIndex, syncHighlightValues) {
        const syncValues = Array.isArray(syncHighlightValues) ? syncHighlightValues : [];
        const syncValueSet = new Set(syncValues);
        let formatted = String(description || '').replace(/(\d+(?:\.\d+)?%?|\[제보\])(\/(\d+(?:\.\d+)?%?|\[제보\])){1,3}/g, match => {
            const values = match.split('/');
            const isSyncValue = syncValueSet.has(match);

            if (levelIndex === '-1') {
                return values.map(value => {
                    if (value === '[제보]') {
                        return `<a href="https://forms.gle/Z5SgtSNpSvnprJxAA" class="report-link" target="_blank">[제보]</a>`;
                    }
                    const className = isSyncValue ? 'skill-level-values sync-mindscape-value' : 'skill-level-values';
                    return `<span class="${className}">${value}</span>`;
                }).join('/');
            }

            const selectedValue = values[levelIndex] || values[values.length - 1];
            if (selectedValue === '[제보]') {
                return `<a href="https://forms.gle/Z5SgtSNpSvnprJxAA" class="report-link" target="_blank">[제보]</a>`;
            }
            const className = isSyncValue ? 'skill-level-values sync-mindscape-value' : 'skill-level-values';
            return `<span class="${className}">${selectedValue}</span>`;
        });

        syncValues
            .filter(value => !String(value).includes('/'))
            .forEach((value) => {
                const pattern = new RegExp(escapeRegExp(value), 'g');
                formatted = formatted.replace(pattern, `<span class="sync-mindscape-value">${value}</span>`);
            });

        return window.formatSpanishCharacterNumbers?.(formatted) ?? formatted;
    }

    const skillValueAnimation = window.createSkillValueAnimation?.('.skill-level-values, .report-link');
    skillValueAnimation?.warmWhenNear(document.querySelector('.skills-card'), document.querySelector('.weapons-card'));

    function containsHangul(text) {
        return /[가-힣]/.test(String(text || ''));
    }

    function getLocalizedRevelationStore(lang) {
        if (window.__CHARACTER_ES_TEXT && window.esRevelationText) return window.esRevelationText.catalog;
        if (lang === 'en') return window.enRevelationData || null;
        if (lang === 'jp') return window.jpRevelationData || null;
        if (lang === 'cn') return window.cnRevelationData || null;
        return null;
    }

    function buildCnSkillDataset(characterName) {
        const base = (typeof window.characterSkillsData !== 'undefined' && window.characterSkillsData)
            ? window.characterSkillsData[characterName]
            : null;
        const localized = (window.cnCharacterSkillsData && window.cnCharacterSkillsData[characterName])
            ? window.cnCharacterSkillsData[characterName]
            : null;

        if (!base && !localized) return null;

        const result = { ...(base || {}), ...(localized || {}) };
        const keys = new Set([
            ...Object.keys(base || {}),
            ...Object.keys(localized || {})
        ]);

        keys.forEach((key) => {
            const baseEntry = base && typeof base[key] === 'object' && base[key] ? base[key] : null;
            const localizedEntry = localized && typeof localized[key] === 'object' && localized[key] ? localized[key] : null;
            if (!baseEntry && !localizedEntry) return;

            result[key] = {
                ...(baseEntry || {}),
                ...(localizedEntry || {})
            };

            // CN 상세에서는 element만 KR 공용 표기를 유지하고,
            // 이름/타입/설명은 CN 소스가 있을 때만 노출한다.
            result[key].name = localizedEntry?.name || '';
            result[key].type = localizedEntry?.type || '';
            result[key].description = localizedEntry?.description || '';
            result[key].element = baseEntry?.element || localizedEntry?.element || '';
        });

        result.name = localized?.name || '';
        return result;
    }

    function getCharacterSkillDatasetByLang(lang, characterName) {
        const spanish = window.getSpanishCharacterResource?.(characterName, 'skill');
        if (spanish) return spanish;
        if (lang === 'en' && window.enCharacterSkillsData && window.enCharacterSkillsData[characterName]) {
            return window.enCharacterSkillsData[characterName];
        }
        if (lang === 'jp' && window.jpCharacterSkillsData && window.jpCharacterSkillsData[characterName]) {
            return window.jpCharacterSkillsData[characterName];
        }
        if (lang === 'cn') {
            return buildCnSkillDataset(characterName);
        }
        return (typeof window.characterSkillsData !== 'undefined' && window.characterSkillsData[characterName])
            ? window.characterSkillsData[characterName]
            : null;
    }

    // 현재 언어별 계시 이름 번역 함수
    function translateRevelationName(koreanName, isMainRevelation = false) {
        if (window.__CHARACTER_ES_TEXT && window.esRevelationText) return koreanName;
        const currentLang = getCurrentLanguage();

        // EN: enRevelationData → main/subTranslated → mapping_en
        if (currentLang === 'en' && typeof window.enRevelationData !== 'undefined') {
            const data = window.enRevelationData;
            if (isMainRevelation && data.mainTranslated && data.mainTranslated[koreanName]) {
                return data.mainTranslated[koreanName];
            }
            if (!isMainRevelation && data.subTranslated && data.subTranslated[koreanName]) {
                return data.subTranslated[koreanName];
            }
            if (data.mapping_en && data.mapping_en[koreanName]) {
                return data.mapping_en[koreanName];
            }
        }

        // JP: jpRevelationData → main/subTranslated → mapping_jp
        if (currentLang === 'jp' && typeof window.jpRevelationData !== 'undefined') {
            const data = window.jpRevelationData;
            if (isMainRevelation && data.mainTranslated && data.mainTranslated[koreanName]) {
                return data.mainTranslated[koreanName];
            }
            if (!isMainRevelation && data.subTranslated && data.subTranslated[koreanName]) {
                return data.subTranslated[koreanName];
            }
            if (data.mapping_jp && data.mapping_jp[koreanName]) {
                return data.mapping_jp[koreanName];
            }
        }

        if (currentLang === 'cn' && typeof window.cnRevelationData !== 'undefined') {
            const data = window.cnRevelationData;
            if (isMainRevelation && data.mainTranslated && data.mainTranslated[koreanName]) {
                return data.mainTranslated[koreanName];
            }
            if (!isMainRevelation && data.subTranslated && data.subTranslated[koreanName]) {
                return data.subTranslated[koreanName];
            }
            if (data.mapping_cn && data.mapping_cn[koreanName]) {
                return data.mapping_cn[koreanName];
            }
        }

        if (currentLang === 'cn' && window.I18nService && typeof window.I18nService.translateTerm === 'function') {
            return window.I18nService.translateTerm(koreanName);
        }

        // 기본: 한국어 그대로
        return koreanName;
    }

    function escapeRegExp(text) {
        return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function replaceOptionTerms(sourceText, dictionary) {
        if (!sourceText || !dictionary) return sourceText;
        let output = String(sourceText);
        const keys = Object.keys(dictionary).sort((a, b) => b.length - a.length);
        keys.forEach((key) => {
            if (!key || !output.includes(key)) return;
            output = output.replace(new RegExp(escapeRegExp(key), 'g'), dictionary[key]);
        });
        return output;
    }

    function getCnLooseTextMap() {
        return {
            '(이상)': '（及以上）',
            '받는 대미지 증가': '受到伤害提升',
            '대미지 축적': '伤害积累',
            '대미지 보너스': '伤害加成',
            '대미지보너스': '伤害加成',
            '크리티컬 확률': '暴击率',
            '크리티컬 효과': '暴击效果',
            '효과 명중': '效果命中',
            '효과명중': '效果命中',
            '최대 생명 증가': '最大生命值提升',
            '최대 생명': '最大生命值',
            '공격받을 확률 증가': '受攻击概率提升',
            '공격받을 확률': '受攻击概率提升',
            '원더 페르소나 강화': 'WONDER人格面具强化',
            '스킬 계수 증가': '技能倍率提升',
            '테우르기아 충전': '神通法充能',
            '추가 효과': '追加效果',
            '추가효과': '追加效果',
            '추가 턴': '额外回合',
            '추가턴': '额外回合',
            '원소 이상': '属性异常',
            '원소이상': '属性异常',
            '약점 변경': '弱点变更',
            '적합성 저하': '弱点强化',
            '직업 선택': '职业选择',
            '아군 교체': '同伴替换',
            'HP 소모': 'HP消耗',
            'SP 회복': '精力回复',
            '스킬마스터': '技巧精通',
            '실드': '护盾',
            '반격': '反击',
            '반사': '反射',
            '도발': '嘲讽',
            '부활': '复活',
            '치료': '治疗',
            '변신': '变身',
            '폼 체인지': '形态切换',
            '차지': '蓄力',
            '총공격': '总攻击',
            '총격': '射击',
            '다운': '倒地',
            '공격력': '攻击力',
            '방어력': '防御力',
            '생명': '生命值',
            '관통': '穿透',
            '공격력 감소': '攻击力降低',
            '방어력 감소': '防御力降低',
            '해명의 힘': '解明怪盗属性',
            '해명의힘': '解明怪盗属性',
            '직책': '职责',
            '의식': '意识',
            '심상': '心象',
            '전용무기': '专属武器',
            '계시': '启示',
            '마이팰리스 평점': '怪盗评分',
            '마이팰리스': '我的宫殿',
            '테우르기아': '神通法',
            '서브 딜러': '副输出',
            '서브딜러': '副输出',
            '서포터': '辅助',
            '디버퍼': '减益辅助',
            '버퍼': '增益辅助',
            '힐러': '治疗',
            '탱커': '防护',
            '딜러': '输出',
            '광역': '群体',
            '단일': '单体',
            '화염': '火焰',
            '빙결': '冰冻',
            '전격': '电击',
            '질풍': '疾风',
            '염동': '念动',
            '핵열': '核热',
            '축복': '祝福',
            '주원': '诅咒',
            '물리': '物理',
            '만능': '万能',
            '풍습': '风袭',
            '화상': '燃烧',
            '감전': '触电',
            '동결': '冻结',
            '수면': '睡眠',
            '망각': '遗忘',
            '해명': '解明'
        };
    }

    function localizeCnLooseText(text) {
        if (text == null) return text;
        let output = String(text);
        try {
            if (window.I18nService && typeof window.I18nService.translateTerm === 'function') {
                const translated = window.I18nService.translateTerm(output);
                if (translated && translated !== output) {
                    return translated;
                }
            }
        } catch (_) {}

        const dictionary = getCnLooseTextMap();
        const keys = Object.keys(dictionary).sort((a, b) => b.length - a.length);
        keys.forEach((key) => {
            if (!output.includes(key)) return;
            output = output.replace(new RegExp(escapeRegExp(key), 'g'), dictionary[key]);
        });

        try {
            if (window.characterData && typeof window.characterData === 'object') {
                Object.keys(window.characterData).forEach((key) => {
                    const entry = window.characterData[key];
                    if (!entry || !entry.name_cn || !output.includes(key)) return;
                    output = output.replace(new RegExp(escapeRegExp(key), 'g'), entry.name_cn);
                });
            }
        } catch (_) {}
        return output;
    }

    window.localizeCnLooseText = localizeCnLooseText;

    function getEnOptionFallbackMap() {
        return {
            '공격력': 'Attack',
            '생명': 'HP',
            '생명력': 'HP',
            '치료효과': 'Healing Effect',
            '치료 효과': 'Healing Effect',
            '크리티컬 확률': 'Crit Rate',
            '크리티컬 효과': 'Crit Mult',
            '대미지 보너스': 'Damage Mult',
            '대미지보너스': 'Damage Mult',
            '관통': 'Pierce Rate',
            '효과 명중': 'Ailment Accuracy',
            '효과명중': 'Ailment Accuracy',
            '방어력': 'Defense',
            '방어': 'Defense',
            '속도': 'Speed',
            'SP 회복': 'SP Recovery',
            'SP회복': 'SP Recovery'
        };
    }

    function getJpOptionFallbackMap() {
        return {
            '공격력': '攻撃力',
            '생명': 'HP',
            '생명력': 'HP',
            '치료효과': 'HP回復効果',
            '치료 효과': 'HP回復効果',
            '크리티컬 확률': 'CRT確率',
            '크리티컬 효과': 'CRT効果',
            '대미지 보너스': 'ダメージボーナス',
            '대미지보너스': 'ダメージボーナス',
            '데미지 보너스': 'ダメージボーナス',
            '데미지보너스': 'ダメージボーナス',
            '관통': '貫通',
            '효과 명중': '状態異常命中',
            '효과명중': '状態異常命中',
            '방어력': '防御力',
            '방어': '防御力',
            '속도': '速度',
            'SP 회복': 'SP回復',
            'SP회복': 'SP回復'
        };
    }

    function getCnOptionFallbackMap() {
        return {
            '공격력': t('characterStatsLabelAtk', '攻击力'),
            '생명': t('characterStatsLabelHp', '生命值'),
            '생명력': t('characterStatsLabelHp', '生命值'),
            '치료효과': t('characterStatsAwakeHealingEffect', '治疗效果'),
            '치료 효과': t('characterStatsAwakeHealingEffect', '治疗效果'),
            '크리티컬 확률': t('characterStatsAwakeCritRate', '暴击率'),
            '크리티컬 효과': t('characterStatsAwakeCritDamage', '暴击效果'),
            '대미지 보너스': '伤害加成',
            '대미지보너스': '伤害加成',
            '데미지 보너스': '伤害加成',
            '데미지보너스': '伤害加成',
            '관통': t('characterStatsAwakePierceRate', '穿透'),
            '효과 명중': t('characterStatsAwakeAilmentAccuracy', '效果命中'),
            '효과명중': t('characterStatsAwakeAilmentAccuracy', '效果命中'),
            '방어력': t('characterStatsLabelDef', '防御力'),
            '방어': t('characterStatsLabelDef', '防御力'),
            '속도': t('gameTerms.speed', '速度'),
            'SP 회복': t('characterStatsAwakeSpRecovery', '精力回复'),
            'SP회복': t('characterStatsAwakeSpRecovery', '精力回复'),
            '기본 스탯': t('characterStatsBaseTitle', '基础属性'),
            '전용무기': t('characterDetailWeapon', '专属武器'),
            '패시브': '被动',
            '해명의힘': '解明怪盗属性',
            '해명의 힘': '解明怪盗属性'
        };
    }

    function localizeOptionValueText(text) {
        const currentLang = getCurrentLanguage();
        if (currentLang === 'kr' || text == null) return text;
        const source = String(text);

        // 1) Prefer shared I18n dictionary when available
        try {
            if (window.I18nService && typeof window.I18nService.getStatTranslations === 'function') {
                const dict = window.I18nService.getStatTranslations();
                if (dict && Object.keys(dict).length > 0) {
                    const replacedByDict = replaceOptionTerms(source, dict);
                    if (replacedByDict !== source) return replacedByDict;
                }
            }
        } catch (_) { }

        // 2) Fallback map (for early race before dictionary is ready)
        if (currentLang === 'en') {
            return replaceOptionTerms(source, getEnOptionFallbackMap());
        }

        if (currentLang === 'jp') {
            return replaceOptionTerms(source, getJpOptionFallbackMap());
        }

        if (currentLang === 'cn') {
            return replaceOptionTerms(source, getCnOptionFallbackMap());
        }

        return source;
    }

    function localizeOptionValueArray(values) {
        if (!Array.isArray(values)) return [];
        return values.map((item) => localizeOptionValueText(item));
    }

    // 세팅 정보 채우기
    function fillSettingsInfo(character) {
        // characterSetting에서 데이터 병합
        const urlParams = new URLSearchParams(window.location.search);
        const characterName = urlParams.get('name') || window.__CHARACTER_DEFAULT || '';

        // characterSetting에서 데이터 찾기 (정확한 키 매칭 시도)
        let setting = {};
        if (characterName && window.characterSetting) {
            // 정확한 키로 먼저 시도
            if (window.characterSetting[characterName]) {
                setting = window.characterSetting[characterName];
            } else {
                // 키를 찾지 못한 경우, 모든 키를 확인하여 유사한 키 찾기
                const keys = Object.keys(window.characterSetting);
                const matchedKey = keys.find(key => key === characterName || key.trim() === characterName.trim());
                if (matchedKey) {
                    setting = window.characterSetting[matchedKey];
                }
            }
        }
        
        // characterSetting의 데이터로 병합 (우선순위: characterSetting > character)
        const mergedCharacter = { ...character, ...setting };
        
        // 요구 스탯
        const statLevels = document.querySelectorAll('.stat-level');
        const levels = mergedCharacter.rarity === 4
            ? ['LV12', 'LV12+5']  // 4성 캐릭터
            : ['LV10', 'LV10+5', 'LV13', 'LV13+5']; // 5성 캐릭터

        const currentLang = getCurrentLanguage();

        // minimum_stats가 있는지 확인 (빈 객체가 아닌지도 확인)
        const hasMinimumStats = mergedCharacter.minimum_stats && 
            typeof mergedCharacter.minimum_stats === 'object' && 
            Object.keys(mergedCharacter.minimum_stats).length > 0;
        const hasMinimumStatsGlb = mergedCharacter.minimum_stats_glb && 
            typeof mergedCharacter.minimum_stats_glb === 'object' && 
            Object.keys(mergedCharacter.minimum_stats_glb).length > 0;
        const hasAnyMinimumStats = hasMinimumStats || hasMinimumStatsGlb;

        const validStats = [
            '공격력', '방어력', '효과 명중', '효과명중', '생명',
            '크리티컬 확률', '크리티컬 확률', '크리티컬 효과', '크리티컬 효과',
            '속도', '대미지보너스', '데미지보너스', '대미지 보너스', '데미지 보너스',
            '관통', '치료효과', '치료 효과', 'SP회복', 'SP 회복'
        ];

        // minimum_stats가 없으면 전체 섹션 숨김 (하지만 함수는 계속 진행)
        const statsReq = document.querySelector('.stats-requirements');
        if (!hasAnyMinimumStats) {
            if (statsReq) statsReq.style.display = 'none';
            // return 제거 - minimum_stats가 없어도 다른 정보는 표시해야 함
        } else {
            // minimum_stats가 있으면 섹션 표시
            if (statsReq) statsReq.style.display = '';
        }

        // 불필요한 레벨 요소 숨기기
        statLevels.forEach((level, index) => {
            if (index < levels.length) {
                level.style.display = '';  // 표시
                level.querySelector('.label').textContent = levels[index];

                // +5 → +5심상 (언어별 번역)
                if (levels[index].endsWith('+5')) {
                    const mindTexts = {
                        'kr': '심상 5',
                        'en': 'Minds 5',
                        'jp': 'イメジャリー 5',
                        'cn': '心象5'
                    };
                    level.querySelector('.label').textContent = levels[index].slice(0, -1) + (mindTexts[currentLang] || '심상 5');
                }
                const valueElement = level.querySelector('.value');
                let statValue = mergedCharacter.minimum_stats && mergedCharacter.minimum_stats[levels[index]] ? mergedCharacter.minimum_stats[levels[index]] : '-';
                if (mergedCharacter.minimum_stats_glb && (currentLang === 'en' || currentLang === 'jp')) {
                    statValue = mergedCharacter.minimum_stats_glb[levels[index]] || '-';
                }

                if (statValue !== '-') {
                    // 콤마로 구분된 여러 스탯을 처리
                    const stats = statValue.split(',').map(stat => stat.trim());
                    const highlightedText = stats.map(stat => {
                        let processed = currentLang === 'cn'
                            ? localizeCnLooseText(stat)
                            : localizeOptionValueText(stat);

                        // 각 스탯 문자열에서 유효한 스탯을 찾아 강조
                        if (currentLang === 'kr') {
                            validStats.forEach(validStat => {
                                const regex = new RegExp(`(${validStat})`, 'g');
                                processed = processed.replace(regex, '<span class="valid-stat">$1</span>');
                            });
                        }
                        return processed;
                    }).join('<br>');

                    valueElement.innerHTML = highlightedText;
                } else {
                    valueElement.textContent = '-';
                }
            } else {
                level.style.display = 'none';  // 숨김
            }
        });

        // 권장 스탯이 전부 '-'인 경우 전체 섹션 숨김
        try {
            const statValueEls = Array.from(document.querySelectorAll('.stat-level .value'))
                .filter(el => {
                    const row = el.closest('.stat-level');
                    if (!row) return false;
                    const style = window.getComputedStyle(row);
                    return style.display !== 'none' && style.visibility !== 'hidden';
                });
            const allDash = statValueEls.length > 0 && statValueEls.every(el => (el.textContent || '').trim() === '-');
            if (allDash) {
                const statsReq = document.querySelector('.stats-requirements');
                if (statsReq) statsReq.style.display = 'none';
            }
        } catch (_) { }

        // battle-plus stats는 character.html에서 처리

        // 계시 세트
        const mainRevelationValue = document.querySelector('.main-revelation .value');
        const subRevelationValue = document.querySelector('.sub-revelation .value');

        // 서브 계시 설정
        if (mergedCharacter.sub_revelation && Array.isArray(mergedCharacter.sub_revelation)) {
            subRevelationValue.textContent = '';
            subRevelationValue.appendChild(createRevelationValue(mergedCharacter.sub_revelation, false));
        } else {
            subRevelationValue.textContent = '-';
        }

        // 메인 계시 효과는 서브 계시가 표시된 뒤에 조합을 찾는다.
        if (mergedCharacter.main_revelation && Array.isArray(mergedCharacter.main_revelation)) {
            mainRevelationValue.textContent = '';
            mainRevelationValue.appendChild(createRevelationValue(mergedCharacter.main_revelation, true));
        } else {
            mainRevelationValue.textContent = '-';
        }

        // 계시 주옵션
        const mainOptions = [
            { label: '일', value: '생명' },
            { label: '월', values: mergedCharacter.sub_revel2 },
            { label: '성', values: mergedCharacter.sub_revel3 },
            { label: '진', values: mergedCharacter.sub_revel4 }
        ];

        document.querySelectorAll('.main-options .option-row').forEach((row, index) => {
            const option = mainOptions[index];
            const valueElement = row.querySelector('.value');
            if (Array.isArray(option.values)) {
                const localizedValues = localizeOptionValueArray(option.values);
                valueElement.textContent = localizedValues.length > 0 ? localizedValues.join(' / ') : '-';
            } else {
                valueElement.textContent = localizeOptionValueText(option.value || '-');
            }
        });

        // 계시 부옵션
        const subOptionRows = document.querySelectorAll('.sub-options .option-row');
        [mergedCharacter.sub_option1, mergedCharacter.sub_option2, mergedCharacter.sub_option3].forEach((option, index) => {
            const valueElement = subOptionRows[index].querySelector('.value');
            const localizedValues = Array.isArray(option) ? localizeOptionValueArray(option) : [];
            valueElement.textContent = localizedValues.length > 0 ? localizedValues.join(' / ') : '-';
        });

        // EN/JP에서는 옵션 값 주입 직후 번역을 다시 스케줄해 레이스를 방지
        try {
            const currentLangForTranslate = getCurrentLanguage();
            if (currentLangForTranslate !== 'kr') {
                const revelationRoot = document.querySelector('.revelation-settings') || document;
                if (typeof window.scheduleTranslate === 'function') {
                    window.scheduleTranslate(revelationRoot);
                } else if (window.I18NUtils && typeof window.I18NUtils.translateStatTexts === 'function') {
                    window.I18NUtils.translateStatTexts(revelationRoot);
                } else if (typeof window.translateStatTexts === 'function') {
                    window.translateStatTexts(revelationRoot);
                }
            }
        } catch (_) { }

        // 스킬 레벨
        const skillLevels = [
            mergedCharacter.skill1_lv,
            mergedCharacter.skill2_lv,
            mergedCharacter.skill3_lv,
            mergedCharacter.skill4_lv
        ];
        document.querySelectorAll('.skill-levels .skill-level .value').forEach((element, index) => {
            let value = skillLevels[index] || '-';
            if (value.endsWith('!')) {
                value = value.slice(0, -1);

                // 컨테이너 생성
                const container = document.createElement('div');
                container.style.display = 'flex';
                container.style.alignItems = 'center';
                container.style.gap = '8px';

                // 텍스트 요소
                const textSpan = document.createElement('span');
                textSpan.textContent = value;
                textSpan.style.color = '#d3bc8e';

                // 마크 이미지
                const markImg = document.createElement('img');
                markImg.src = `${BASE_URL}/assets/img/character-detail/mark.png`;
                markImg.alt = '추천';
                markImg.style.width = '16px';
                markImg.style.height = '16px';

                // 요소들을 컨테이너에 추가
                container.appendChild(textSpan);
                container.appendChild(markImg);

                // 기존 element의 내용을 새 컨테이너로 교체
                element.textContent = '';
                element.appendChild(container);
            }
            else if (value.endsWith('×')) {
                value = value.slice(0, -1);
                element.style.textDecoration = 'line-through';
                element.style.color = '#777';
                element.textContent = value;
            }
            else {
                element.style.color = ''; // 기본 색상으로 복원
                element.textContent = value;
            }
        });

        // Helper function for English ordinals
        function getOrdinalSuffix(i) {
            var j = i % 10,
                k = i % 100;
            if (j == 1 && k != 11) {
                return "st";
            }
            if (j == 2 && k != 12) {
                return "nd";
            }
            if (j == 3 && k != 13) {
                return "rd";
            }
            return "th";
        }

        // 스킬 우선순위 표시 (기존 스킬 목록에 통합)
        if (mergedCharacter.skill_priority) {
            const priorities = mergedCharacter.skill_priority.split('>').map(s => s.trim());

            const skillRows = document.querySelectorAll('.skill-levels .skill-level');
            const currentLang = getCurrentLanguage();

            skillRows.forEach((row, index) => {
                const skillId = (index + 1).toString();
                const priorityIndex = priorities.indexOf(skillId);

                if (priorityIndex !== -1) {
                    const rank = priorityIndex + 1;
                    const label = row.querySelector('.label');

                    const oldBadge = label.querySelector('.priority-badge');
                    if (oldBadge) oldBadge.remove();

                    const badge = document.createElement('span');
                    badge.className = 'priority-badge';

                    if (rank === 1) badge.classList.add('top-priority');

                    const rankText = {
                        'kr': `${rank}순위`,
                        'en': `${rank}${getOrdinalSuffix(rank)}`,
                        'jp': `${rank}位`,
                        'cn': `优先级${rank}`
                    };

                    badge.textContent = rankText[currentLang] || `${rank}`;
                    label.appendChild(badge);
                }
            });

            const skillSection = document.querySelector('.skill-mind-settings .setting-section:first-child');
            if (skillSection) {
                const oldContainer = skillSection.querySelector('.skill-priority-container');
                if (oldContainer) oldContainer.remove();
            }
        }

        // 심상
        const mindFields = [
            { element: '.mind-stats .stat-row:nth-child(1) .value', value: mergedCharacter.mind_stats1, label: '진급강화 1' },
            { element: '.mind-stats .stat-row:nth-child(2) .value', value: mergedCharacter.mind_stats2, label: '진급강화 2' },
            { element: '.mind-skills .skill-row:nth-child(1) .value', value: mergedCharacter.mind_skill1, label: '스킬깨달음 1', isMindSkill: true },
            { element: '.mind-skills .skill-row:nth-child(2) .value', value: mergedCharacter.mind_skill2, label: '스킬깨달음 2', isMindSkill: true }
        ];

        const formatMindSkillValue = (value) => {
            if (!value || value === '-') return value || '-';

            const tokenMapByLang = {
                kr: {
                    S1: '스킬1',
                    S2: '스킬2',
                    S3: '스킬3',
                    HL: 'HIGHLIGHT',
                    TH: '테우르기아',
                    추격: '추격'
                },
                en: {
                    S1: 'Skill1',
                    S2: 'Skill2',
                    S3: 'Skill3',
                    HL: 'HIGHLIGHT',
                    TH: 'Theurgy',
                    추격: 'Follow-Up'
                },
                jp: {
                    S1: 'スキル1',
                    S2: 'スキル2',
                    S3: 'スキル3',
                    HL: 'HIGHLIGHT',
                    TH: 'テウルギア',
                    추격: '追撃'
                },
                cn: {
                    S1: '技能1',
                    S2: '技能2',
                    S3: '技能3',
                    HL: 'HIGHLIGHT',
                    TH: '神通法',
                    추격: '追加效果'
                }
            };

            const langTokenMap = tokenMapByLang[currentLang] || tokenMapByLang.kr;
            let suffix = '';
            let baseValue = String(value);

            if (baseValue.endsWith('!') || baseValue.endsWith('×')) {
                suffix = baseValue.slice(-1);
                baseValue = baseValue.slice(0, -1);
            }

            const expanded = baseValue
                .split('/')
                .map(token => token.trim())
                .filter(Boolean)
                .map(token => langTokenMap[token] || token)
                .join(' / ');

            return expanded + suffix;
        };

        // 값 설정 헬퍼 함수
        const setValueWithFormatting = (element, value, options = {}) => {
            if (!element) return;
            
            let processedValue = options.isMindSkill ? formatMindSkillValue(value) : (value || '-');
            element.style.textDecoration = '';
            element.style.color = '';

            if (processedValue.endsWith('!')) {
                processedValue = processedValue.slice(0, -1);
                element.style.color = '#d3bc8e';

                // 컨테이너 생성
                const container = document.createElement('div');
                container.style.display = 'flex';
                container.style.alignItems = 'center';
                container.style.gap = '8px';

                // 텍스트 요소
                const textSpan = document.createElement('span');
                textSpan.textContent = currentLang === 'cn' ? localizeCnLooseText(processedValue) : processedValue;
                textSpan.style.color = '#d3bc8e';

                // 마크 이미지
                const markImg = document.createElement('img');
                markImg.src = `${BASE_URL}/assets/img/character-detail/mark.png`;
                markImg.alt = '추천';
                markImg.style.width = '16px';
                markImg.style.height = '16px';

                // 요소들을 컨테이너에 추가
                container.appendChild(textSpan);
                container.appendChild(markImg);

                // 기존 element의 내용을 새 컨테이너로 교체
                element.textContent = '';
                element.appendChild(container);
            }
            else if (processedValue.endsWith('×')) {
                processedValue = processedValue.slice(0, -1);
                element.style.textDecoration = 'line-through';
                element.style.color = '#777';
                element.textContent = currentLang === 'cn' ? localizeCnLooseText(processedValue) : processedValue;
            }
            else {
                element.textContent = currentLang === 'cn' ? localizeCnLooseText(processedValue) : processedValue;
            }
        };

        // 기본 필드 처리
        mindFields.forEach(field => {
            const element = document.querySelector(field.element);
            setValueWithFormatting(element, field.value, { isMindSkill: !!field.isMindSkill });
        });

        // GLB 버전 처리 - 기존 GLB 행 제거 후 추가
        const glbFields = [
            { 
                container: '.mind-stats', 
                value: mergedCharacter.mind_stats1_glb, 
                baseIndex: 0, // 진급강화 1
                rowClass: 'stat-row'
            },
            { 
                container: '.mind-stats', 
                value: mergedCharacter.mind_stats2_glb, 
                baseIndex: 1, // 진급강화 2
                rowClass: 'stat-row'
            },
            { 
                container: '.mind-skills', 
                value: mergedCharacter.mind_skill1_glb, 
                baseIndex: 2, // 스킬깨달음 1
                rowClass: 'skill-row',
                isMindSkill: true
            },
            { 
                container: '.mind-skills', 
                value: mergedCharacter.mind_skill2_glb, 
                baseIndex: 3, // 스킬깨달음 2
                rowClass: 'skill-row',
                isMindSkill: true
            }
        ];

        // 기존 GLB 행 제거 (중복 방지)
        document.querySelectorAll('.label[data-glb-index]').forEach(labelEl => {
            const row = labelEl.closest('.stat-row, .skill-row');
            if (row && row.parentNode) {
                row.parentNode.removeChild(row);
            }
        });

        glbFields.forEach(field => {
            if (!field.value) return; // 값이 없으면 건너뛰기

            const container = document.querySelector(field.container);
            if (!container) return;

            // 새 행 생성
            const newRow = document.createElement('div');
            newRow.className = field.rowClass;

            const labelSpan = document.createElement('span');
            labelSpan.className = 'label';
            labelSpan.setAttribute('data-glb-index', field.baseIndex); // 번역 후 GLB 추가를 위한 인덱스 저장

            const valueSpan = document.createElement('span');
            valueSpan.className = 'value';

            const skillItemSpan = document.createElement('span');
            skillItemSpan.className = 'skill-item';

            newRow.appendChild(labelSpan);
            newRow.appendChild(valueSpan);
            newRow.appendChild(skillItemSpan);

            // 컨테이너에 추가
            container.appendChild(newRow);

            // 값 설정
            setValueWithFormatting(valueSpan, field.value, { isMindSkill: !!field.isMindSkill });
        });

        // GLB 행이 동적으로 추가된 뒤 라벨 인덱스를 다시 맞춘다.
        try {
            if (window.CharI18N && typeof window.CharI18N.applySectionLabels === 'function') {
                window.CharI18N.applySectionLabels();
            }
        } catch (_) {}

        // 레어도 섹션 설정
        const raritySection = document.querySelector('.rarity-section');
        if (character.rarity) {
            raritySection.style.display = 'flex';
            raritySection.style.gap = '2px';
            raritySection.style.alignItems = 'center'; // 세로 가운데 정렬

            const starCount = character.rarity;
            const starType = character.rarity === 4 ? 'star4.png' : 'star5.png';

            // 기존 내용 제거
            raritySection.innerHTML = '';

            // 별 이미지 추가
            for (let i = 0; i < starCount; i++) {
                const star = document.createElement('img');
                ResponsiveImages.set(star, `${BASE_URL}/assets/img/character-detail/${starType}`, '20px');
                star.alt = '★';
                star.style.width = '20px';
                star.style.height = '20px';
                raritySection.appendChild(star);
            }

            // 한정 여부 아이콘을 rarity-section 내부(오른쪽)에 추가
            try {
                // 기존 아이콘 제거 (중복 방지)
                const oldIcon = raritySection.querySelector('img.limit-icon');
                if (oldIcon) oldIcon.remove();

                const limitImg = document.createElement('img');
                limitImg.className = 'limit-icon';
                limitImg.src = `${BASE_URL}/assets/img/character-detail/${character.limit ? 'limit.png' : 'limit_non.png'}`;
                limitImg.alt = character.limit ? 'limit' : 'non_limit';
                limitImg.style.width = '26px';
                limitImg.style.margin = '4px 0 0 6px';

                raritySection.appendChild(limitImg);
            } catch (_) { }
        }
        window.markCharacterHeaderReady?.('settings');

        // 속성 위치 계산
        function setElementPositions(elementType) {
            const elementPositions = {
                '물리': 9,
                '총격': 43,
                '화염': 86,
                '빙결': 118,
                '전격': 148,
                '질풍': 180,
                '염동': 213,
                '핵열': 251,
                '축복': 289,
                '주원': 323
            };
            return elementPositions[elementType] || 0;
        }

        // 요소 라벨 스타일 주입 (EN/JP에서 텍스트 배지 사용)
        function ensureCharElementStyles() {
            if (document.getElementById('char-elements-style')) return;
            const s = document.createElement('style');
            s.id = 'char-elements-style';
            s.textContent = `
                .char-el-badge { position:absolute; top:36px; transform: translateX(-50%) skew(0deg); font-style: italic; font-weight:900; font-size:14px; color:#fff; text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 2px #000; pointer-events: none; }
                .char-el-badge.res { color:#bbb; }
                .char-el-badge.weak { color:#fff; }
                @media (max-width: 768px) { .char-el-badge { font-size:12px; top:22px; } }
            `;
            document.head.appendChild(s);
        }

        // 캐릭터 데이터 로드 후 실행되는 부분에 추가
        const resistanceIcon = document.querySelector('.resistance-icon');
        const weaknessIcon = document.querySelector('.weakness-icon');

        // 언어별 표시: KR은 기존 아이콘, EN/JP/CN은 텍스트 배지로 표기
        const langForEl = getCurrentLanguage();
        const useTextBadge = (langForEl === 'en' || langForEl === 'jp' || langForEl === 'cn');
        const parentEl = (resistanceIcon && resistanceIcon.parentElement) || (weaknessIcon && weaknessIcon.parentElement) || null;
        const elementList = value => (Array.isArray(value) ? value : [value]).filter(Boolean);
        if (parentEl) parentEl.querySelectorAll('.char-element-extra-icon').forEach(n => n.remove());
        if (useTextBadge) {
            ensureCharElementStyles();
            // 기존 아이콘 숨기기
            if (resistanceIcon) resistanceIcon.style.display = 'none';
            if (weaknessIcon) weaknessIcon.style.display = 'none';
            if (parentEl) {
                try { parentEl.querySelectorAll('.char-el-badge').forEach(n => n.remove()); } catch (_) { }
                // 기준 top 읽기 (아이콘 top과 정렬 시도)
                let baseTop = '36px';
                try {
                    const ref = (resistanceIcon && window.getComputedStyle(resistanceIcon).top) || (weaknessIcon && window.getComputedStyle(weaknessIcon).top) || '';
                    if (ref && ref !== 'auto') baseTop = ref;
                } catch (_) { }
                // 라벨 텍스트
                const RES_TXT = t('characterElementBadgeRes', '내성');
                const WK_TXT = t('characterElementBadgeWeak', '약점');
                const mergedChar = { ...character, ...(characterName && window.characterSetting && window.characterSetting[characterName] ? window.characterSetting[characterName] : {}) };
                elementList(mergedChar.element_resistance).forEach(element => {
                    const el = document.createElement('span');
                    el.className = 'char-el-badge res';
                    el.textContent = RES_TXT;
                    el.style.left = (setElementPositions(element) + 10) + 'px'; // + 10px
                    el.style.top = baseTop;
                    parentEl.appendChild(el);
                });
                elementList(mergedChar.element_weakness).forEach(element => {
                    const el = document.createElement('span');
                    el.className = 'char-el-badge weak';
                    el.textContent = WK_TXT;
                    el.style.left = (setElementPositions(element) + 10) + 'px'; // + 10px
                    el.style.top = baseTop;
                    parentEl.appendChild(el);
                });
            }
        } else {
            // 한국어: 기존 아이콘 사용, 텍스트 배지 제거
            if (parentEl) { try { parentEl.querySelectorAll('.char-el-badge').forEach(n => n.remove()); } catch (_) { } }
            const urlParams3 = new URLSearchParams(window.location.search);
            const characterName3 = urlParams3.get('name') || window.__CHARACTER_DEFAULT || '';
            const setting3 = (characterName3 && window.characterSetting && window.characterSetting[characterName3]) ? window.characterSetting[characterName3] : {};
            const mergedChar3 = { ...character, ...setting3 };
            const showElementIcons = (icon, value) => {
                if (!icon) return;
                const elements = elementList(value);
                icon.style.display = elements.length ? 'block' : 'none';
                elements.forEach((element, index) => {
                    const target = index === 0 ? icon : icon.cloneNode(true);
                    if (index > 0) {
                        target.classList.add('char-element-extra-icon');
                        icon.parentElement.appendChild(target);
                    }
                    target.style.left = setElementPositions(element) + 'px';
                });
            };
            showElementIcons(resistanceIcon, mergedChar3.element_resistance);
            showElementIcons(weaknessIcon, mergedChar3.element_weakness);
        }

        // 계시 툴팁 적용
        if (typeof addTooltips === 'function') {
            addTooltips();
        } else {
            // addTooltips 함수가 아직 로드되지 않았으면 지연 실행
            setTimeout(() => {
                if (typeof addTooltips === 'function') {
                    addTooltips();
                }
            }, 100);
        }
    }

    const charactersWithoutAllOutImage = new Set([
        ''
    ]);

    const wonderAllOutFiles = [
        '원더.png',
        '원더-슈진교복.png',
        '원더-신년.png',
        '원더-여름.png',
        '원더-벨벳룸.png'
    ];

    function formatAllOutText(template, values) {
        return Object.keys(values).reduce((text, key) => {
            return text.replace(new RegExp(`\\{${key}\\}`, 'g'), values[key]);
        }, String(template || ''));
    }

    function getAllOutDisplayName(characterName, character) {
        const lang = getCurrentLanguage();
        if (lang === 'en') return character.name_en || characterName;
        if (lang === 'jp') return character.name_jp || character.name_en || characterName;
        if (lang === 'cn') return character.name_cn || character.name_en || characterName;
        return character.name || characterName;
    }

    function initCharacterAllOut(characterName, character) {
        const section = document.getElementById('character-allout');
        const track = document.getElementById('character-allout-track');
        const prevButton = document.getElementById('character-allout-prev');
        const nextButton = document.getElementById('character-allout-next');
        const dots = document.getElementById('character-allout-dots');
        if (!section || !track || !prevButton || !nextButton || !dots) return;
        if (charactersWithoutAllOutImage.has(characterName)) return;

        const files = characterName === '원더'
            ? wonderAllOutFiles
            : [`${characterName}.png`];
        let currentIndex = 0;
        const slides = [];
        const observeVisibility = 'IntersectionObserver' in window;

        const updateLabels = () => {
            const displayName = getAllOutDisplayName(characterName, character);
            section.setAttribute('aria-label', t('characterAllOutSectionLabel', '총공격'));
            prevButton.setAttribute('aria-label', t('characterAllOutPrevious', '이전 총공격 이미지'));
            nextButton.setAttribute('aria-label', t('characterAllOutNext', '다음 총공격 이미지'));

            slides.forEach((slide, index) => {
                const image = slide.querySelector('.character-allout__image');
                if (image) {
                    image.alt = formatAllOutText(
                        t('characterAllOutImageAlt', '{name} 총공격 이미지'),
                        { name: displayName, index: String(index + 1) }
                    );
                }
            });

            dots.querySelectorAll('.character-allout__dot').forEach((dot, index) => {
                dot.setAttribute('aria-label', formatAllOutText(
                    t('characterAllOutShowImage', '총공격 이미지 {index} 보기'),
                    { name: displayName, index: String(index + 1) }
                ));
            });
        };

        const updateCarousel = () => {
            track.style.transform = `translateX(-${currentIndex * 100}%)`;
            slides.forEach((slide, index) => {
                slide.setAttribute('aria-hidden', index === currentIndex ? 'false' : 'true');
            });
            dots.querySelectorAll('.character-allout__dot').forEach((dot, index) => {
                const isActive = index === currentIndex;
                dot.classList.toggle('is-active', isActive);
                dot.setAttribute('aria-current', isActive ? 'true' : 'false');
            });
        };

        const loadCurrent = () => {
            const image = slides[currentIndex]?.querySelector('.character-allout__image');
            if (!image?.dataset.src) return;
            image.src = image.dataset.src;
            delete image.dataset.src;
        };

        const showSlide = (index) => {
            if (slides.length < 2) return;
            currentIndex = (index + slides.length) % slides.length;
            updateCarousel();
            loadCurrent();
        };

        const renderControls = () => {
            dots.replaceChildren();
            if (slides.length > 1) {
                slides.forEach((slide, index) => {
                    const dot = document.createElement('button');
                    dot.type = 'button';
                    dot.className = 'character-allout__dot';
                    dot.addEventListener('click', () => showSlide(index));
                    dots.appendChild(dot);
                });
                prevButton.hidden = false;
                nextButton.hidden = false;
                dots.hidden = false;
            } else {
                prevButton.hidden = true;
                nextButton.hidden = true;
                dots.hidden = true;
            }

            updateLabels();
            updateCarousel();
        };

        files.forEach((fileName) => {
            const slide = document.createElement('div');
            slide.className = 'character-allout__slide';

            const image = document.createElement('img');
            image.className = 'character-allout__image';
            image.loading = observeVisibility ? 'eager' : 'lazy';
            image.decoding = 'async';
            image.addEventListener('load', () => section.classList.add('is-ready'), { once: true });
            image.addEventListener('error', () => {
                const index = slides.indexOf(slide);
                slides.splice(index, 1);
                slide.remove();
                if (!slides.length) {
                    section.hidden = true;
                    return;
                }
                if (index < currentIndex) currentIndex -= 1;
                currentIndex = Math.min(currentIndex, slides.length - 1);
                renderControls();
                loadCurrent();
            }, { once: true });

            slide.appendChild(image);
            track.appendChild(slide);
            slides.push(slide);
            image.dataset.src = `${BASE_URL}/assets/img/gallery/allout/${encodeURIComponent(fileName)}`;
        });

        renderControls();
        prevButton.addEventListener('click', () => showSlide(currentIndex - 1));
        nextButton.addEventListener('click', () => showSlide(currentIndex + 1));
        window.addEventListener('languageDetected', updateLabels);
        section.hidden = false;

        if (observeVisibility) {
            const observer = new IntersectionObserver((entries) => {
                if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0)) return;
                observer.disconnect();
                loadCurrent();
            }, { threshold: 0.01 });
            observer.observe(section);
        } else {
            loadCurrent();
        }
    }

    // URL에서 캐릭터 이름을 가져와서 현재 페이지 표시
    const urlParams = new URLSearchParams(window.location.search);
    const characterName = urlParams.get('name') || window.__CHARACTER_DEFAULT || '';

    if (characterName && characterData[characterName]) {
        const character = characterData[characterName];
        safeRun('character-allout', () => initCharacterAllOut(characterName, character));

        // 페르소나3 캐릭터 스타일/텍스트 적용 (안전 실행)
        safeRun('persona3-css-and-text', () => {
            if (character.persona3) {
                if (characterName !== '코토네' && !document.getElementById('persona3r-css')) {
                    const link = document.createElement('link');
                    link.id = 'persona3r-css';
                    link.rel = 'stylesheet';
                    const hash = window.__CHARACTER_STYLE_HASHES?.persona3r;
                    link.href = `${BASE_URL}/assets/css/persona3r.css${hash ? `?h=${encodeURIComponent(hash)}` : ''}`;
                    document.head.appendChild(link);
                }
                const codeNameEl = document.querySelector('.code-name');
                const seesEl = document.querySelector('.sees');
                if (character.persona3Label === 'codename') {
                    if (codeNameEl) codeNameEl.style.display = '';
                    if (seesEl) seesEl.style.display = 'none';
                } else {
                    if (codeNameEl) codeNameEl.style.display = 'none';
                    if (seesEl) {
                        if (character.persona3Label === 'name') {
                            const lang = getCurrentLanguage();
                            seesEl.textContent = character[`name_${lang}`] || character.name;
                        }
                        seesEl.style.display = 'block';
                    }
                }
                const hl = document.querySelector('[data-text="highlight"]');
                if (hl) hl.textContent = character.usesHighlight ? ({ kr: '하이라이트', en: 'HIGHLIGHT', jp: 'ハイライト', cn: 'HIGHLIGHT', es: 'HIGHLIGHT' }[getCurrentLanguage()] || 'HIGHLIGHT') : '테우르기아';
            } else {
                const hl = document.querySelector('[data-text="highlight"]');
                if (hl) hl.textContent = '하이라이트';
            }
        });

        // 페르소나5 콜라보 스타일 적용 (안전 실행)
        safeRun('persona5-css', () => {
            if (character.persona5) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = `${BASE_URL}/assets/css/persona5r.css`;
                document.head.appendChild(link);
            }
        });

        safeRun('fillOperationInfo', () => fillOperationInfo(characterName));
        safeRun('updateSkillLevelItems', updateSkillLevelItems);
        safeRun('updateMindItems', updateMindItems);
        const currentPage = document.querySelector('.current-page');

        const getLocalizedCharacterDisplayName = () => {
            const lang = getCurrentLanguage();
            const c = (typeof characterData !== 'undefined' && characterData && characterData[characterName]) ? characterData[characterName] : null;
            if (!c) return characterName || '';

            if (lang === 'en') {
                return c.name_en || characterName || c.name || '';
            }
            if (lang === 'jp') {
                return c.name_jp || c.name_en || characterName || c.name || '';
            }
            if (lang === 'cn') {
                return c.name_cn || '';
            }
            return c.name || characterName || '';
        };

        const applyHeaderNames = () => {
            const name = getLocalizedCharacterDisplayName();
            try { if (currentPage) currentPage.textContent = name; } catch (_) { }
            try { window.setCharacterHeaderName?.(name); } catch (_) { }
        };

        const waitForLocalizedNameAndApply = () => {
            const lang = getCurrentLanguage();
            if (isKrLikeLanguage(lang)) {
                applyHeaderNames();
                return;
            }

            const isReady = () => {
                const c = (typeof characterData !== 'undefined' && characterData && characterData[characterName]) ? characterData[characterName] : null;
                if (!c) return false;
                if (lang === 'en') return !!c.name_en;
                if (lang === 'jp') return !!c.name_jp;
                return true;
            };

            if (isReady()) {
                applyHeaderNames();
                return;
            }

            applyHeaderNames();

            let attempts = 0;
            const maxAttempts = 120; // 120 * 50ms = 6000ms
            const tick = () => {
                if (isReady() || attempts++ >= maxAttempts) {
                    applyHeaderNames();
                } else {
                    setTimeout(tick, 50);
                }
            };
            tick();
        };

        safeRun('applyHeaderNames:init', waitForLocalizedNameAndApply);
        safeRun('applyHeaderNames:languageDetected', () => {
            window.addEventListener('languageDetected', () => {
                waitForLocalizedNameAndApply();
            });
        });

        // role과 tag 정보 채우기 함수
        function fillRoleAndTag() {
            const roleElement = document.querySelector('.chracter-role');
            const tagElement = document.querySelector('.chracter-tag');
            if (!roleElement || !tagElement) return;

            const currentLang = getCurrentLanguage();
            const urlParams2 = new URLSearchParams(window.location.search);
            const characterName2 = urlParams2.get('name') || window.__CHARACTER_DEFAULT || '';
            if (!characterName2 || !characterData || !characterData[characterName2]) return;
            
            const characterData2 = characterData[characterName2];
            const setting2 = (characterName2 && window.characterSetting && window.characterSetting[characterName2]) ? window.characterSetting[characterName2] : {};
            const mergedCharacter2 = { ...characterData2, ...setting2 };
            
            // role 정보 채우기 (언어별)
            if (window.__CHARACTER_ES_TEXT?.role) {
                roleElement.textContent = window.__CHARACTER_ES_TEXT.role;
            }
            else if (currentLang === 'en' && mergedCharacter2.role_en) {
                roleElement.textContent = mergedCharacter2.role_en;
            }
            else if (currentLang === 'jp' && mergedCharacter2.role_jp) {
                roleElement.textContent = mergedCharacter2.role_jp;
            }
            else if (currentLang === 'cn' && mergedCharacter2.role_cn) {
                roleElement.textContent = mergedCharacter2.role_cn;
            }
            else if (currentLang === 'cn' && mergedCharacter2.role) {
                const translatedRole = localizeCnLooseText(mergedCharacter2.role);
                if (translatedRole && !containsHangul(translatedRole)) {
                    roleElement.textContent = translatedRole;
                } else {
                    roleElement.textContent = '';
                    roleElement.style.display = 'none';
                }
            }
            else if (mergedCharacter2.role && isKrLikeLanguage(currentLang)) {
                roleElement.textContent = mergedCharacter2.role;
            }

            const hasAnyVideoId = (val) => {
                if (!val) return false;
                if (Array.isArray(val)) return val.some(v => typeof v === 'string' && v.trim());
                if (typeof val === 'string') return !!val.trim();
                return false;
            };

            const hasVideoForLang = (() => {
                if (currentLang === 'en') {
                    if (hasAnyVideoId(mergedCharacter2.video_en)) return true;
                    return hasAnyVideoId(mergedCharacter2.video);
                }
                return hasAnyVideoId(mergedCharacter2.video);
            })();

            if (!hasVideoForLang) {
                tagElement.textContent = characterData2.tag;

                if (window.__CHARACTER_ES_TEXT) {
                    const { detailTags = {}, filterLabels = {} } = window.I18N_PAGE_CHARACTER_ES || {};
                    tagElement.textContent = (characterData2.tag || '').split(',').map(raw => {
                        const tag = raw.trim();
                        return detailTags[tag] || filterLabels[tag] || filterLabels[tag.replace(/\s/g, '')];
                    }).filter(Boolean).join(', ');
                }
                else if (currentLang === 'en' || currentLang === 'jp') {
                    const tags = characterData2['tag_' + currentLang] || characterData2.tag || '';
                    tagElement.textContent = tags.split(',').map(raw => {
                        const tag = raw.trim();
                        return window.I18nService?.translateTerm(tag) || tag;
                    }).join(', ');
                }
                else if (currentLang === 'cn' && characterData2.tag_cn) {
                    tagElement.textContent = characterData2.tag_cn;
                }
                else if (currentLang === 'cn' && characterData2.tag) {
                    const translatedTag = localizeCnLooseText(characterData2.tag);
                    if (translatedTag && !containsHangul(translatedTag)) {
                        tagElement.textContent = translatedTag;
                    } else {
                        tagElement.textContent = '';
                    }
                }
                
                // tag 정보 채우기 (콤마로 분리하여 각각의 태그를 생성)
                if (tagElement.textContent) {
                    const tags = tagElement.textContent.split(',').map(tag => tag.trim());
                    tagElement.innerHTML = '';
                    tags.forEach(tag => {
                        if (tag) {
                            const tagDiv = document.createElement('div');
                            tagDiv.className = 'tag-item';
                            tagDiv.textContent = tag;
                            tagElement.appendChild(tagDiv);
                        }
                    });
                }
            } else {
                tagElement.textContent = '';
                tagElement.innerHTML = '';
            }
        }

        // 초기 실행
        fillRoleAndTag();
        
        // 전역 노출: characterSetting 로드 후 재호출 가능하도록
        window.fillRoleAndTag = fillRoleAndTag;

    }


    // 의식 탭 기능
    safeRun('ritual-tab-events', () => {
        document.querySelectorAll('.ritual-tab').forEach(tab => {
            safeAddEvent(tab, 'click', () => {
                const activeTab = document.querySelector('.ritual-tab.active');
                if (activeTab) activeTab.classList.remove('active');
                const activeImg = document.querySelector('.ritual-image.active');
                if (activeImg) activeImg.classList.remove('active');
                tab.classList.add('active');
                const ritualLevel = tab && tab.dataset ? tab.dataset.ritual : undefined;
                const img = ritualLevel ? document.querySelector(`.ritual-image[src*="ritual${ritualLevel}.png"]`) : null;
                if (img) img.classList.add('active');
            }, 'ritualTab');
        });
    });

    // 스킬레벨 아이템 개수 표시
    function updateSkillLevelItems() {
        const skillLevels = document.querySelectorAll('.skill-levels .skill-level .value');

        const maxCount = Array.from(skillLevels).filter(el => {
            // span 요소가 있는지 확인
            const span = el.querySelector('span');
            if (span) {
                const computedStyle = window.getComputedStyle(span);
                return computedStyle.color === 'rgb(211, 142, 142)';
            }
            // 직접적인 텍스트 내용 확인
            return el.textContent !== '-' && el.textContent.includes('!');
        }).length;

        const skillHeader = document.querySelector('.skill-mind-settings .setting-section:first-child h3');

        if (!skillHeader) return;

        const itemContainer = document.createElement('div');
        itemContainer.className = 'item-count';

        // 욕망의 나무 이미지와 개수 추가
        const goldenRoseCount = maxCount * 2;

        if (goldenRoseCount > 0) {
            const itemWithCount = document.createElement('div');
            itemWithCount.className = 'item-with-count';

            const itemImg = document.createElement('img');
            itemImg.src = `${BASE_URL}/assets/img/character-detail/item-goldenrose.png`;
            itemImg.alt = '욕망의 나무';

            const itemCount = document.createElement('span');
            itemCount.textContent = `${goldenRoseCount}`;

            itemWithCount.appendChild(itemImg);
            itemWithCount.appendChild(itemCount);
            itemContainer.appendChild(itemWithCount);
        }

        skillHeader.appendChild(itemContainer);
    }


    // 심상 아이템 개수 표시
    function updateMindItems() {
        const mindSkills = [
            document.querySelector('.mind-skills .skill-row:nth-child(1) .value'),
            document.querySelector('.mind-skills .skill-row:nth-child(2) .value')
        ];

        const mindStats = [
            document.querySelector('.mind-stats .stat-row:nth-child(1) .value'),
            document.querySelector('.mind-stats .stat-row:nth-child(2) .value')
        ];

        const skillCount = mindSkills.filter(el =>
            el &&
            el.textContent !== '-' &&
            (el.textContent.includes('!') || el.style.color === 'rgb(211, 142, 142)')
        ).length;

        const statCount = mindStats.filter(el =>
            el &&
            el.textContent !== '-' &&
            (el.textContent.includes('!') || el.style.color === 'rgb(211, 142, 142)')
        ).length;

        const mindHeader = document.querySelector('.skill-mind-settings .setting-section:last-child h3');

        if (!mindHeader) return;

        const itemContainer = document.createElement('div');
        itemContainer.className = 'item-count';

        // 스킬 아이템 추가
        if (skillCount > 0) {
            const skillItem1 = createItemElement('item-mind_skill1.png', skillCount * 155);
            const skillItem2 = createItemElement('item-mind_skill2.png', skillCount * 5);
            itemContainer.appendChild(skillItem1);
            itemContainer.appendChild(skillItem2);
        }

        // 스탯 아이템 추가
        if (statCount > 0) {
            const statItem1 = createItemElement('item-mind_stat1.png', statCount * 220);
            const statItem2 = createItemElement('item-mind_stat2.png', statCount * 21);
            itemContainer.appendChild(statItem1);
            itemContainer.appendChild(statItem2);
        }

        mindHeader.appendChild(itemContainer);
    }

    // 아이템 요소 생성 헬퍼 함수
    function createItemElement(imageName, count) {
        const container = document.createElement('div');
        container.className = 'item-with-count';

        const img = document.createElement('img');
        img.src = `${BASE_URL}/assets/img/character-detail/${imageName}`;
        img.alt = '아이템';

        const countSpan = document.createElement('span');
        countSpan.textContent = `${count}`;

        container.appendChild(img);
        container.appendChild(countSpan);
        return container;
    }

    // 계시 값을 분리하고 각각에 아이콘을 추가하도록 수정
    function createRevelationValue(revelations, isMainRevelation = false) {
        if (!revelations || revelations.length === 0) return '-';

        const container = document.createElement('div');
        container.className = 'revelation-values';

        revelations.forEach(revelation => {
            const item = document.createElement('div');
            item.className = 'revelation-value-item tooltip-text';

            const text = document.createElement('span');
            // 번역된 이름으로 표시
            let translatedName = translateRevelationName(revelation, isMainRevelation);
            const spanish = window.__CHARACTER_ES_TEXT && window.esRevelationText;
            if (spanish) translatedName = spanish.names[translatedName] || translatedName;
            // 6글자 넘어가면 4글자까지만 보여주고 ".." 붙여서 6글자로 만들기
            if (!spanish && translatedName.length > 6) {
                translatedName = translatedName.substring(0, 4) + '..';
            }
            text.textContent = translatedName;
            item.dataset.revelationName = translateRevelationName(revelation, isMainRevelation);

            const icon = document.createElement('img');
            // 아이콘은 항상 한국어 이름(원본)으로 경로 설정
            icon.src = `${BASE_URL}/assets/img/character-detail/revel/${revelation}.webp`;
            icon.alt = spanish ? translatedName : revelation;
            icon.className = 'revelation-icon';

            if (!isMainRevelation) {
                // 일월성진 효과 데이터
                const currentLang = getCurrentLanguage();
                let effectData, set2Text, set4Text, setTypes;

                // 언어별 효과 데이터 사용
                // 현재 언어에 맞는 번역 데이터 가져오기
                let translationData = getLocalizedRevelationStore(currentLang);

                /* console.log('일월성진 효과 디버깅:', {
                    revelation: revelation,
                    currentLang: currentLang,
                    hasTranslationData: !!translationData,
                    translationDataKeys: translationData ? Object.keys(translationData.sub_effects || {}) : []
                });*/

                if (translationData && translationData.sub_effects) {
                    const localizedKey = translateRevelationName(revelation, false);
                    if (translationData.sub_effects[localizedKey]) {
                        effectData = translationData.sub_effects[localizedKey];
                        set2Text = effectData.set2;
                        set4Text = effectData.set4;
                        setTypes = effectData.type;
                        if (spanish?.subEffects?.[localizedKey]) {
                            set2Text = spanish.subEffects[localizedKey].set2;
                            set4Text = spanish.subEffects[localizedKey].set4;
                        }
                    }
                } else if (isKrLikeLanguage(currentLang)
                    && typeof revelationData !== 'undefined'
                    && revelationData.sub_effects
                    && revelationData.sub_effects[revelation]
                    && currentLang !== 'cn') {
                    // 한국어 페이지에서만 기본 데이터셋 사용
                    effectData = revelationData.sub_effects[revelation];
                    set2Text = effectData.set2;
                    set4Text = effectData.set4;
                    setTypes = effectData.type;
                    // console.log('한국어 효과 데이터 사용:', effectData);
                }

                if (effectData) {
                    const translatedTitle = spanish ? translatedName : translateRevelationName(revelation, false);

                    // 언어별 세트 텍스트
                    const setTexts = {
                        kr: { set2: '2세트', set4: '4세트' },
                        en: { set2: '2-Set', set4: '4-Set' },
                        jp: { set2: '2セット', set4: '4セット' },
                        cn: { set2: '2件套', set4: '4件套' }
                    };
                    const setText = spanish ? { set2: '2 piezas', set4: '4 piezas' } : (setTexts[currentLang] || setTexts.kr);

                    let tooltipText = `[${translatedTitle}]\n${setText.set2}: ${set2Text}\n${setText.set4}: ${set4Text}`;

                    // setTypes 에 '미출시'가 있는 경우
                    if (setTypes && setTypes.includes('미출시')) {
                        if (spanish) {
                            tooltipText += '\n\nPendiente de lanzamiento en la versión global.';
                        } else if (currentLang === 'en') {
                            tooltipText += `\n\n#NOT RELEASED IN GLOBAL SERVER#`;
                        }
                        else if (currentLang === 'jp') {
                            tooltipText += `\n\n#グローバルサーバーで未発表#`;
                        }
                        else if (currentLang === 'cn') {
                            tooltipText += `\n\n#国际服尚未上线#`;
                        }
                    }

                    item.setAttribute('data-tooltip', tooltipText);
                }
            } else {
                // 주 성위 효과 데이터
                const currentLang = getCurrentLanguage();
                let setEffectsData;

                // 현재 언어에 맞는 번역 데이터 가져오기
                let translationData = getLocalizedRevelationStore(currentLang);

                // 언어별 세트 효과 데이터 사용
                if (translationData && translationData.set_effects) {
                    const localizedMainKey = translateRevelationName(revelation, true);
                    if (translationData.set_effects[localizedMainKey]) {
                        setEffectsData = translationData.set_effects[localizedMainKey];
                    }
                } else if (isKrLikeLanguage(currentLang)
                    && typeof revelationData !== 'undefined'
                    && revelationData.set_effects
                    && revelationData.set_effects[revelation]
                    && currentLang !== 'cn') {
                    // 한국어 페이지에서만 기본 데이터셋 사용
                    setEffectsData = revelationData.set_effects[revelation];
                }

                if (setEffectsData) {
                    // 현재 선택된 일월성진 계시들 가져오기
                    const subRevelationContainer = document.querySelector('.sub-revelation .revelation-values');
                    const currentSubRevs = Array.from(subRevelationContainer?.querySelectorAll('.revelation-value-item') || [])
                        .map(el => el.dataset.revelationName)
                        .filter(text => text); // 빈 문자열 제거

                    // console.log(currentSubRevs);

                    // 현재 선택된 일월성진에 대한 세트 효과만 필터링
                    let tooltipText = '';

                    if (currentSubRevs.length > 0) {
                        // 표시된 번역 텍스트를 원본 키로 역매핑해서 매칭
                        let subRevKeys;

                        //console.log(subRevKeys);
                        if ((currentLang === 'en' || currentLang === 'jp' || currentLang === 'cn') && translationData) {
                            subRevKeys = Object.keys(setEffectsData).filter((localizedSubKey) => {
                                return currentSubRevs.includes(localizedSubKey);
                            });
                        } else {
                            // 한국어 데이터 사용 시: 표시된 한국어 이름을 한국어 키로 매칭
                            subRevKeys = Object.keys(setEffectsData).filter(koreanSubKey => {
                                const translatedSubName = translateRevelationName(koreanSubKey, false);
                                return currentSubRevs.includes(translatedSubName);
                            });
                        }
                        tooltipText = subRevKeys.map(subRevKey => {
                            const effect = setEffectsData[subRevKey];
                            const mainTitle = translateRevelationName(revelation, true);

                            let subTitle;
                            if ((currentLang === 'en' || currentLang === 'jp' || currentLang === 'cn') && translationData) {
                                subTitle = subRevKey;
                            } else {
                                // 한국어 키를 번역
                                subTitle = translateRevelationName(subRevKey, false);
                            }
                            if (currentLang === 'en' && subTitle == 'type') {
                                return '#NOT RELEASED IN GLOBAL SERVER#';
                            }
                            else if (currentLang === 'jp' && subTitle == 'type') {
                                return '#グローバルサーバーで未発表#';
                            }
                            else if (currentLang === 'cn' && subTitle == 'type') {
                                return '#国际服尚未上线#';
                            }

                            if (spanish) return `[${spanish.names[mainTitle] || mainTitle} - ${spanish.names[subTitle] || subTitle}]\n${spanish.setEffects[mainTitle]?.[subTitle] || effect}`;
                            return `[${mainTitle} - ${subTitle}]\n${effect}`;
                        }).join('\n\n');
                    }

                    // 툴팁 텍스트가 비어있지 않은 경우에만 설정
                    if (tooltipText) {
                        item.setAttribute('data-tooltip', tooltipText);
                    } else {
                        // 선택된 일월성진이 없는 경우 모든 조합 효과 표시
                        const mainTitle = translateRevelationName(revelation, true);
                        const allEffectsText = Object.entries(setEffectsData)
                            .filter(([key]) => !spanish || key !== 'type')
                            .map(([subRevKey, effect]) => {
                                if (spanish) return `[${translatedName} - ${spanish.names[subRevKey]}]\n${effect}`;
                                let subTitle;
                                if ((currentLang === 'en' || currentLang === 'jp' || currentLang === 'cn') && translationData) {
                                    subTitle = subRevKey;
                                } else {
                                    // 한국어 키를 번역
                                    subTitle = translateRevelationName(subRevKey, false);
                                }
                                if (currentLang === 'en' && subTitle == 'type') {
                                    return '#NOT RELEASED IN GLOBAL SERVER#';
                                }
                                else if (currentLang === 'jp' && subTitle == 'type') {
                                    return '#グローバルサーバーで未発表#';
                                }
                                else if (currentLang === 'cn' && subTitle == 'type') {
                                    return '#国际服尚未上线#';
                                }
                                return `[${mainTitle} - ${subTitle}]\n${effect}`;
                            })
                            .join('\n\n');
                        item.setAttribute('data-tooltip', allEffectsText);
                    }
                }
            }

            item.appendChild(text);
            item.appendChild(icon);
            if (item.hasAttribute('data-tooltip')) {
                item.dataset.tooltipTitle = spanish ? translatedName : item.dataset.revelationName;
                item.setAttribute('aria-label', item.dataset.tooltipTitle);
            }
            container.appendChild(item);
        });

        return container;
    }

    // 전역에서 접근 가능하도록 함수 노출
    window.createRevelationValue = createRevelationValue;
    window.translateRevelationName = translateRevelationName;

    // 스킬 정보 채우기 (전역 함수로 설정)
    window.fillSkillsInfo = function (characterName) {
        // console.log('fillSkillsInfo 호출됨:', characterName);

        const skillsGrid = document.querySelector('.skills-grid');

        // 현재 언어 확인
        const currentLang = getCurrentLanguage();
        // console.log('현재 언어:', currentLang);

        // 언어별 데이터 사용
        const character = getCharacterSkillDatasetByLang(currentLang, characterName);

        if (!character) return;

        // 스킬 1,2,3의 이름이 모두 비어있는지 확인
        const hasActiveSkills = ['skill1', 'skill2', 'skill3'].some(skillType =>
            character[skillType] && character[skillType].name
        );


        // 스킬이 모두 비어있으면 스킬 섹션 전체를 숨김
        const skillSection = skillsGrid.closest('.skills-card');
        if (!hasActiveSkills) {
            skillSection.style.display = 'none';
            return;
        } else {
            skillSection.style.display = ''; // 스킬이 있으면 보이게
        }

        const hasSyncMindscape = hasSyncMindscapeSkills(character);
        if (!hasSyncMindscape) {
            syncMindscapeActive = false;
            syncMindscapeUserToggled = false;
        } else if (!syncMindscapeUserToggled) {
            syncMindscapeActive = isSyncMindscapeDefaultLang(currentLang);
        } else {
            syncMindscapeActive = syncMindscapeActive && hasSyncMindscape;
        }

        const existingToolbar = skillsGrid.parentElement.querySelector('.skill-level-toolbar');
        if (existingToolbar) existingToolbar.remove();

        // 스킬 레벨 버튼 추가
        const toolbar = document.createElement('div');
        toolbar.className = 'skill-level-toolbar';

        const buttonContainer = document.createElement('div');
        buttonContainer.className = 'skill-level-buttons character-segmented-strip';

        // characterData에서 rarity 확인
        const characterInfo = characterData[characterName];
        if (!characterInfo) return;

        //console.log(characterInfo);

        // 언어별 레벨 텍스트
        const levelTexts = {
            kr: characterInfo.rarity === 4
                ? ['전체', '10레벨', '10레벨+심상5', '12레벨', '12레벨+심상5']
                : ['전체', '10레벨', '10레벨+심상5', '13레벨', '13레벨+심상5'],
            en: characterInfo.rarity === 4
                ? ['All', 'LV10', 'LV10+Minds.5', 'LV12', 'LV12+Minds.5']
                : ['All', 'LV10', 'LV10+Minds.5', 'LV13', 'LV13+Minds.5'],
            jp: characterInfo.rarity === 4
                ? ['全体', 'LV10', 'LV10+イメジャリー5', 'LV12', 'LV12+イメジャリー5']
                : ['全体', 'LV10', 'LV10+イメジャリー5', 'LV13', 'LV13+イメジャリー5']
            ,
            cn: characterInfo.rarity === 4
                ? ['全部', 'LV10', 'LV10+心象5', 'LV12', 'LV12+心象5']
                : ['全部', 'LV10', 'LV10+心象5', 'LV13', 'LV13+心象5']
        };

        const levels = levelTexts[currentLang] || levelTexts.kr;
        const levelGroups = [document.createElement('div'), document.createElement('div')];
        for (const group of levelGroups) {
            group.className = 'character-segmented-group';
            buttonContainer.appendChild(group);
        }

        levels.forEach((level, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'skill-level-btn' + (index === 0 ? ' active' : '');
            button.setAttribute('aria-pressed', String(index === 0));
            button.textContent = level;
            button.dataset.level = index - 1; // 전체는 -1, 나머지는 0,1,2
            button.onclick = () => window.updateSkillDescriptions(button.dataset.level, characterName, true);
            levelGroups[index < 3 ? 0 : 1].appendChild(button);
        });

        toolbar.appendChild(buttonContainer);

        if (hasSyncMindscape) {
            const syncControls = document.createElement('div');
            syncControls.className = 'sync-mindscape-controls';

            const syncButton = document.createElement('button');
            syncButton.type = 'button';
            syncButton.className = 'sync-mindscape-btn' + (syncMindscapeActive ? ' active' : '');
            syncButton.textContent = t('gameTerms.syncMindscape', t('characterSyncMindscapeButton', '싱크로 심상'));
            syncButton.setAttribute('aria-pressed', syncMindscapeActive ? 'true' : 'false');
            syncButton.onclick = (event) => {
                event.preventDefault();
                syncMindscapeUserToggled = true;
                syncMindscapeActive = syncButton.getAttribute('aria-pressed') !== 'true';
                syncButton.classList.toggle('active', syncMindscapeActive);
                syncButton.setAttribute('aria-pressed', syncMindscapeActive ? 'true' : 'false');
                const activeLevel = document.querySelector('.skill-level-btn.active')?.dataset.level || '0';
                window.updateSkillDescriptions(activeLevel, characterName);
            };

            const helpIcon = createSyncMindscapeHelpIcon();

            syncControls.appendChild(syncButton);
            syncControls.appendChild(helpIcon);
            toolbar.appendChild(syncControls);
        }

        skillsGrid.parentElement.insertBefore(toolbar, skillsGrid);

        // 스킬 순서 정의
        let skillTypes = ['skill1', 'skill2', 'skill3', 'skill_highlight', 'passive1', 'passive2'];

        if (characterInfo.name === "J&C" || characterInfo.name === "쥐스틴 & 카롤린" || characterInfo.name === "쥐스틴&카롤린") {
            skillTypes = ['skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'skill_highlight', 'passive1', 'passive2'];
        }

        // 페르소나3 캐릭터인 경우 추가 스킬 포함
        if (characterInfo.persona3 && characterInfo.name === "유키 마코토") {
            skillTypes = ['skill1', 'skill2', 'skill3', 'skill_highlight', 'skill_highlight2', 'skill_support', 'passive1', 'passive2'];
        }

        else if (characterInfo.persona3) {
            skillTypes = ['skill1', 'skill2', 'skill3', 'skill_highlight', 'skill_support', 'passive1', 'passive2'];
        }

        // console.log(skillTypes);

        skillsGrid.innerHTML = ''; // 기존 내용 초기화

        skillTypes.forEach(type => {
            const skill = character[type];
            if (!skill) return;

            const skillCard = document.createElement('div');
            skillCard.className = 'skill-card';
            skillCard.dataset.skillType = type;

            const elementIcon = skill.elementIcon || skill.element;
            const iconPath = elementIcon ? `${BASE_URL}/assets/img/skill-element/${elementIcon}.png` : '';

            let costText = '';
            const costParts = [];

            if (skill.sp) {
                costParts.push(`SP ${skill.sp}`);
            }
            if (skill.hp) {
                costParts.push(`HP ${skill.hp}%`);
            }
            // 캐릭터 직업이 해명인 경우 '턴' 대신 '행동'
            const currentLang = getCurrentLanguage();
            const isActionCooldown = characterInfo.position === '해명';
            const cooldownLabel = isActionCooldown
                ? t('characterSkillCooldownAction', '행동')
                : t('characterSkillCooldownTurn', '턴');
            if (skill.cool && skill.cool > 0) {
                const label = ` ${cooldownLabel}`;
                costParts.push(`${skill.cool}${label}`);
            }
            costText = costParts.join(' / ');

            // highlight 스킬의 경우 name이 없을 경우 "HIGHLIGHT"로 이름 표시
            let skillName = type === 'skill_highlight' && !skill.name ? 'HIGHLIGHT' : (skill.name || '');

            // console.log(skill);
            // 각 스킬의 고유한 description 사용
            let description = formatSkillDescription(skill.description || '', '-1', []);


            skillCard.innerHTML = `
                <img src="${iconPath}" alt="${skill.element}" class="skill-icon">
                <div class="skill-info">
                    <div class="skill-header">
                        <span class="skill-name">${skillName}</span>
                        ${costText ? `<span class="skill-cost">${costText}</span>` : ''}
                    </div>
                    <p class="skill-description">${description}</p>
                </div>
            `;

            // (<p.skill-description>) 밖에 있는 테이블만 제거
            skillCard.querySelectorAll('table').forEach(t => {
                if (!t.closest('.skill-description')) t.remove();
            });

            skillsGrid.appendChild(skillCard);
        });

        // 툴팁 적용
        window.updateSkillDescriptions('0', characterName);
        window.stageCharacterDetailItems?.(skillsGrid, '.skill-card');
        if (typeof addTooltips === 'function') {
            addTooltips();
        } else {
            // addTooltips 함수가 아직 로드되지 않았으면 지연 실행
            setTimeout(() => {
                if (typeof addTooltips === 'function') {
                    addTooltips();
                }
            }, 100);
        }
        if (typeof window.setupHelpTooltips === 'function') {
            window.setupHelpTooltips();
        }
    };

    // 심상 코어(innate) 정보 채우기
    window.fillInnateInfo = function (characterName) {
        try {
            const card = document.querySelector('.innate-card');
            if (!card) return;

            const spanish = window.getSpanishCharacterResource?.(characterName, 'innate');
            const data = spanish || window.innateData?.[characterName];
            if (!data) {
                card.style.display = 'none';
                return;
            }

            // 언어별 제목
            const currentLang = getCurrentLanguage();
            const titleEl = card.querySelector('h2');
            if (titleEl) {
                titleEl.textContent = t('characterInnateCoreTitle', '심상 코어');
            }

            const grid = card.querySelector('.innate-grid') || card.querySelector('.skills-grid');
            if (!grid) return;
            grid.innerHTML = '';

            // 공통: 아이콘 경로 계산
            const BASE = (typeof BASE_URL !== 'undefined') ? BASE_URL : '';
            const getIconPath = (type) => {
                const key = type || '패시브';
                return `${BASE}/assets/img/skill-element/${key}.png`;
            };
            // 심상 전용 아이템 아이콘 경로
            const INNATE_ITEM1 = `${BASE}/assets/img/character-detail/innate/inaate_item1.png`;
            const INNATE_ITEM2 = `${BASE}/assets/img/character-detail/innate/inaate_item2.png`;

            // 공통: 언어별 desc/name 선택
            const pickDesc = (entry) => {
                if (!entry) return '';
                if (spanish) return entry.desc || '';
                if (currentLang === 'en' && entry.desc_en) return entry.desc_en;
                if (currentLang === 'jp' && entry.desc_jp) return entry.desc_jp;
                if (currentLang === 'cn' && entry.desc_cn) return entry.desc_cn;
                return entry.desc || '';
            };
            const pickName = (entry) => {
                if (!entry) return '';
                if (spanish) return entry.name || '';
                if (currentLang === 'en' && entry.name_en) return entry.name_en;
                if (currentLang === 'jp' && entry.name_jp) return entry.name_jp;
                if (currentLang === 'cn' && entry.name_cn) return entry.name_cn;
                return entry.name || '';
            };

            // 공통: 값 → 퍼센트 문자열
            const formatPercent = (valueStr) => {
                const num = Number(valueStr);
                if (!isFinite(num) || num === 0) return '0%';
                const pct = num * 100;
                // 한 자리 소수로 고정 (기존 스킬 데이터와 유사한 형태)
                const fixed = Math.round(pct * 10) / 10;
                return `${fixed}%`;
            };

            // 1) final_innate → "심상 강화" 카드들
            const finalInnate = Array.isArray(data.final_innate) ? data.final_innate : [];
            if (finalInnate.length > 0) {
                const boostName = t('characterInnateAmplification', '심상 강화');

                finalInnate.forEach((group) => {
                    if (!Array.isArray(group) || group.length === 0) return;
                    const main = group[0];

                    const cardEl = document.createElement('div');
                    cardEl.className = 'skill-card';

                    const iconPath = getIconPath(main.type);
                    const lines = group.map((entry) => {
                        const descText = pickDesc(entry);
                        const valText = formatPercent(entry.value);
                        return `${descText}: ${valText}`;
                    }).join('<br>');

                    cardEl.innerHTML = `
                        <img src="${iconPath}" alt="${main.type || ''}" class="skill-icon">
                        <div class="skill-info">
                            <div class="skill-header">
                                <span class="skill-name">${boostName}</span>
                                <div class="innate-item inline-item" style="display: flex; align-items: center; gap: 0px;">
                                    <img src="${INNATE_ITEM1}" alt="innate item 1" class="innate-item-icon" style="height: 12px; object-fit: contain;">
                                    <span class="innate-item-count" style="font-size: 12px; color: rgba(255, 255, 255, 0.5);">×100</span>
                                </div>
                            </div>
                            <p class="skill-description">${lines}</p>
                        </div>
                    `;

                    grid.appendChild(cardEl);
                });
            }

            // 2) innate_awake_skill → 각 패시브 스킬 카드
            const awakeSkills = Array.isArray(data.innate_awake_skill) ? data.innate_awake_skill : [];
            if (awakeSkills.length > 0) {
                awakeSkills.forEach((skill) => {
                    if (!skill) return;
                    const name = pickName(skill);
                    let desc = pickDesc(skill);
                    // 줄바꿈 보존
                    desc = (desc || '').replace(/\n/g, '<br>');

                    const iconPath = getIconPath(skill.type);

                    const cardEl = document.createElement('div');
                    cardEl.className = 'skill-card';

                    const isPassive = skill.type === '패시브';
                    const passiveItemHtml = isPassive
                        ? `<div class="innate-item inline-item" style="display: flex; align-items: center; gap: 0px;">
                                <img src="${INNATE_ITEM2}" alt="innate item 2" class="innate-item-icon" style="height: 12px; object-fit: contain;">
                                <span class="innate-item-count" style="font-size: 12px; color: rgba(255, 255, 255, 0.5);">×24</span>
                           </div>`
                        : '';

                    cardEl.innerHTML = `
                        <img src="${iconPath}" alt="${skill.type || ''}" class="skill-icon">
                        <div class="skill-info">
                            <div class="skill-header">
                                <span class="skill-name">${name}</span>
                                ${passiveItemHtml}
                            </div>
                            <p class="skill-description">${desc}</p>
                        </div>
                    `;

                    grid.appendChild(cardEl);
                });
            }

            // 데이터가 하나라도 렌더되었다면 카드 표시, 아니면 숨김
            if (grid.children.length > 0) {
                card.style.display = '';
                window.stageCharacterDetailItems?.(grid, '.skill-card');

                const isGlobalLang = currentLang === 'en' || currentLang === 'jp';
                const isGlobalPreview = isGlobalLang && window.characterData?.[characterName]?.has_innate_glb !== true;
                if (isGlobalLang || currentLang === 'cn') {
                    let note = card.querySelector('.innate-global-note');
                    const noteText = isGlobalPreview
                        ? t('characterInnatePreviewNote', '이 캐릭터의 심상 코어와 LV100 정보는 KR/CN 서버 기준입니다. EN/JP에서는 아직 해금할 수 없습니다.')
                        : t('characterInnateGlobalNote', 'LV100에 도달하려면 심상 코어를 해금해야 합니다.');

                    if (!note) {
                        note = document.createElement('div');
                        note.className = 'innate-global-note';
                        note.style.fontSize = '11px';
                        note.style.opacity = isGlobalPreview ? '0.8' : '0.4';
                        note.style.margin = isGlobalPreview ? '0 0 12px' : '-4px 0 0';
                        note.style.textAlign = 'left';
                        note.textContent = noteText;
                        if (isGlobalPreview) grid.before(note);
                        else card.appendChild(note);
                    } else {
                        note.textContent = noteText;
                    }
                }

                // innate 카드가 정상 렌더된 경우에만 LV100 스탯 카드 생성 시도
                try {
                    if (window.renderLv100BaseStatsFromBasicStats) {
                        window.renderLv100BaseStatsFromBasicStats();
                    }
                } catch (_) { /* noop */ }
            } else {
                card.style.display = 'none';
            }

            // 툴팁/숫자 강조 적용
            if (typeof addTooltips === 'function') {
                try { addTooltips(); } catch (_) { /* noop */ }
            }
        } catch (e) {
            console.warn('[SAFE:fillInnateInfo]', e);
        }
    };

    window.updateSkillDescriptions = function (levelIndex, characterName, animateSelection = false) {
        // 버튼 상태 업데이트
        let previousButton;
        let selectedButton;
        document.querySelectorAll('.skill-level-btn').forEach(btn => {
            const selected = btn.dataset.level === String(levelIndex);
            if (btn.classList.contains('active')) previousButton = btn;
            if (selected) selectedButton = btn;
            btn.classList.toggle('active', selected);
            btn.setAttribute('aria-pressed', String(selected));
        });
        // 현재 언어 확인
        const currentLang = getCurrentLanguage();

        // 언어별 데이터 사용
        const character = getCharacterSkillDatasetByLang(currentLang, characterName);

        if (!character) return;
        syncMindscapeActive = syncMindscapeActive && hasSyncMindscapeSkills(character);
        document.querySelectorAll('.sync-mindscape-btn').forEach(btn => {
            btn.classList.toggle('active', syncMindscapeActive);
            btn.setAttribute('aria-pressed', syncMindscapeActive ? 'true' : 'false');
        });

        // characterData에서 캐릭터 정보 가져오기
        const characterInfo = characterData[characterName];
        if (!characterInfo) return;

        // 스킬 타입 정의
        let skillTypes = ['skill1', 'skill2', 'skill3', 'skill_highlight', 'passive1', 'passive2'];

        // 쥐스틴 & 카롤린 (J&C) 전용: skill4, skill5 포함
        if (characterInfo.name === "J&C" || characterInfo.name === "쥐스틴 & 카롤린" || characterInfo.name === "쥐스틴&카롤린") {
            skillTypes = ['skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'skill_highlight', 'passive1', 'passive2'];
        }

        // 페르소나3 캐릭터인 경우 추가 스킬 포함
        if (characterInfo.persona3 && characterInfo.name === "유키 마코토") {
            skillTypes = ['skill1', 'skill2', 'skill3', 'skill_highlight', 'skill_highlight2', 'skill_support', 'passive1', 'passive2'];
        }
        else if (characterInfo.persona3 && characterInfo.name === "야마기시 후카") {
            skillTypes = ['skill1', 'skill2', 'skill3', 'skill_highlight', 'passive1', 'passive2'];
        }
        else if (characterInfo.persona3) {
            skillTypes = ['skill1', 'skill2', 'skill3', 'skill_highlight', 'skill_support', 'passive1', 'passive2'];
        }

        // 현재 스킬 카드만, 렌더 시 저장한 실제 스킬 키로 설명을 갱신한다.
        // P3 캐릭터 중 skill_support가 없는 경우와 속성 심상 카드의 설명이 섞이는 것을 막는다.
        const skillsGrid = document.querySelector('.skills-card .skills-grid');
        const skillDescriptionElements = skillsGrid
            ? skillsGrid.querySelectorAll('.skill-card[data-skill-type] .skill-description')
            : [];
        const isSingleLevelChange = animateSelection &&
            previousButton && selectedButton && previousButton !== selectedButton &&
            previousButton.dataset.level !== '-1' && selectedButton.dataset.level !== '-1';
        const animateValues = skillValueAnimation?.prepare(skillDescriptionElements, isSingleLevelChange);

        skillDescriptionElements.forEach((descElement) => {
            const skillCard = descElement.closest('.skill-card');
            const skill = skillCard ? character[skillCard.dataset.skillType] : null;

            if (skill && skill.description) {
                const useSync = syncMindscapeActive && skill.sync_description;
                const sourceDescription = useSync ? skill.sync_description : skill.description;
                const syncHighlightValues = useSync ? skill.sync_highlight_values : [];
                const description = formatSkillDescription(sourceDescription, levelIndex, syncHighlightValues);

                descElement.innerHTML = description;
            }
        });
        if (animateSelection) window.animateCharacterSegment(previousButton, selectedButton);

        // 툴팁 다시 적용
        if (typeof addTooltips === 'function') {
            addTooltips();
        } else {
            // addTooltips 함수가 아직 로드되지 않았으면 지연 실행
            setTimeout(() => {
                if (typeof addTooltips === 'function') {
                    addTooltips();
                }
            }, 100);
        }

        // J&C 전용 아이콘 적용
        try {
            if ((characterName === 'J&C' || characterName === '쥐스틴 & 카롤린' || characterName === '쥐스틴&카롤린') &&
                typeof window.applyJCIcons === 'function') {
                window.applyJCIcons();
            }
        } catch (e) {
            console.warn('[SAFE:applyJCIcons]', e);
        }

        // 엘리자베스 전용 속성 아이콘 적용
        try {
            if (characterName === '엘리자베스' && typeof window.applyElizabethIcons === 'function') {
                window.applyElizabethIcons();
            }
        } catch (e) {
            console.warn('[SAFE:applyElizabethIcons]', e);
        }
        animateValues?.();
    };

    // 운영 정보 채우기
    function fillOperationInfo(characterName) {
        const currentLang = getCurrentLanguage();
        const operationSettings = document.querySelector('.operation-settings');
        const opData = (typeof window.operationData !== 'undefined') ? window.operationData : {};
        const spanish = window.getSpanishCharacterResource?.(characterName, 'operation');
        if (!operationSettings || (!spanish && !opData[characterName])) return;

        const basicSection = operationSettings.querySelector('.setting-section:first-child');
        const noteSection = operationSettings.querySelector('.setting-section:last-child');
        const basicContent = operationSettings.querySelector('.operation-levels');
        const noteContent = operationSettings.querySelector('.operation-notes');

        // 현재 언어에 따른 basic 배열 선택
        let basicArray = opData[characterName]?.basic || [];
        if (spanish) {
            basicArray = spanish.basic;
        } else if (currentLang === 'en' && opData[characterName].basic_en) {
            basicArray = opData[characterName].basic_en;
        } else if (currentLang === 'jp' && opData[characterName].basic_jp) {
            basicArray = opData[characterName].basic_jp;
        } else if (currentLang === 'cn') {
            basicArray = opData[characterName].basic_cn || opData[characterName].basic || [];
        }

        // basic 배열이 비어있거나 모든 항목이 빈 값인 경우
        const hasBasicContent = basicArray.some(item => {
            const hasTimeline = Array.isArray(item.turns) && Array.isArray(item.skills) && Array.isArray(item.buffs);
            return item.label && (hasTimeline || (item.value && item.value.trim() !== ''));
        });


        // 현재 언어에 따른 note 배열 선택
        let noteArray = opData[characterName]?.note;

        if (spanish) {
            noteArray = spanish.note;
        } else if (currentLang === 'en' && opData[characterName].note_en) {
            noteArray = opData[characterName].note_en;
        } else if (currentLang === 'jp' && opData[characterName].note_jp) {
            noteArray = opData[characterName].note_jp;
        } else if (currentLang === 'cn') {
            noteArray = opData[characterName].note_cn || [];
        }

        // note 배열이 비어있거나 모든 항목이 빈 값인 경우
        const hasNoteContent = noteArray && noteArray.some(note =>
            note && note.trim() !== ''
        );

        // basic 섹션 처리
        if (hasBasicContent) {
            basicContent.innerHTML = basicArray
                .filter(item => {
                    const hasTimeline = Array.isArray(item.turns) && Array.isArray(item.skills) && Array.isArray(item.buffs);
                    return item.label && (hasTimeline || (item.value && item.value.trim() !== ''));
                })
                .map(item => {
                    const operationGroupAttr = item.group ? ` data-operation-group="${String(item.group).replace(/"/g, '&quot;')}"` : '';
                    const operationVariantAttr = item.variant ? ` data-operation-variant="${String(item.variant).replace(/"/g, '&quot;')}"` : '';
                    // 의식 텍스트 번역
                    let translatedLabel = item.label;
                    const awarenessPrefixEn = t('characterOperationAwarenessPrefixEn', 'A');
                    const awarenessPrefixJp = t('characterOperationAwarenessPrefixJp', '意識');
                    const awarenessPrefixCn = t('characterOperationAwarenessPrefixCn', '意识');
                    if (currentLang === 'en') {
                        translatedLabel = translatedLabel.replace(/의식\s*/g, awarenessPrefixEn);
                    } else if (currentLang === 'jp') {
                        translatedLabel = translatedLabel.replace(/의식\s*/g, awarenessPrefixJp);
                    } else if (currentLang === 'cn') {
                        translatedLabel = translatedLabel.replace(/의식\s*/g, awarenessPrefixCn);
                    }

                    const hasTimeline = Array.isArray(item.turns) && Array.isArray(item.skills) && Array.isArray(item.buffs);
                    if (hasTimeline) {
                        const labels = item.row_labels || {};
                        const lunarBond = Array.isArray(item.lunar_bond) ? item.lunar_bond : null;
                        const powerfulBond = Array.isArray(item.powerful_bond) ? item.powerful_bond : null;
                        const rowIcons = item.row_icons || {};
                        const characterAssetBase = `${typeof window !== 'undefined' && window.BASE_URL ? window.BASE_URL : ''}/data/characters/${encodeURIComponent(characterName)}`;
                        const renderRowLabel = (label, iconFile) => `${iconFile ? `<img class="operation-timeline-row-icon" src="${characterAssetBase}/${encodeURIComponent(iconFile)}" alt="" aria-hidden="true">` : ''}${label}`;
                        const columns = Math.max(8, item.turns.length, item.skills.length, item.buffs.length, lunarBond ? lunarBond.length : 0, powerfulBond ? powerfulBond.length : 0);
                        const visibleTurnCount = item.turns.filter(Boolean).length;
                        const renderCells = (values, getAttributes) => Array.from({ length: columns }, (_, index) => {
                            const isReserved = !item.turns[index];
                            const rawValue = isReserved ? '' : (values[index] == null || values[index] === '' ? '—' : values[index]);
                            const attributes = !isReserved && typeof getAttributes === 'function' ? getAttributes(index) : '';
                            if (item.buff_slots && values === item.buffs) {
                                const slots = Array.isArray(rawValue) ? rawValue : [];
                                const slotLabels = ['S1', 'S2', 'S3', 'P1', 'P2', 'HL'];
                                const s1Stack = Number((slots[0] || '').match(/^S1\s*×\s*(\d+)$/)?.[1] || 0);
                                const p1Stack = Number((slots[3] || '').match(/^P1\s*×\s*(\d+)$/)?.[1] || 0);
                                const isFullStack = s1Stack === 3 && p1Stack === 3;
                                const slotHtml = Array.from({ length: 6 }, (_, slotIndex) => {
                                    const slotValue = slots[slotIndex] || '';
                                    const stackMatch = slotValue.match(/^(S1|P1)\s*×\s*(\d+)$/);
                                    const displayValue = stackMatch
                                        ? `${stackMatch[1]} <span class="operation-stack-dots${isFullStack ? ' operation-stack-dots--full' : ''}" role="img" aria-label="${stackMatch[2]}">${'<i aria-hidden="true"></i>'.repeat(Number(stackMatch[2]))}</span>`
                                        : slotValue;
                                    return `<span class="operation-buff-slot operation-buff-slot--${slotIndex + 1}" data-slot-label="${slotLabels[slotIndex]}">${displayValue}</span>`;
                                }).join('');
                                return `<td class="operation-buff-slots"${isReserved ? ' data-operation-timeline-reserved="true"' : ''}${attributes}><div class="operation-buff-slots-inner">${slotHtml}</div></td>`;
                            }
                            return `<td${isReserved ? ' data-operation-timeline-reserved="true"' : ''}${attributes}>${rawValue}</td>`;
                        }).join('');
                        return `
                            <div class="operation-row operation-row--timeline"${operationGroupAttr}${operationVariantAttr}>
                                ${item.variant ? '' : `<div class="operation-label">${translatedLabel}</div>`}
                                <div class="operation-value">
                                    <div class="operation-timeline-scroll">
                                        <table class="operation-timeline operation-timeline--${visibleTurnCount}-turns${currentLang === 'en' ? ' operation-timeline--english' : ''}">
                                            <tbody>
                                                <tr class="operation-timeline-row--turns"><th scope="row">${labels.turns || 'Turn'}</th>${renderCells(item.turns)}</tr>
                                                <tr class="operation-timeline-row--skills"><th scope="row">${labels.skills || 'Skill'}</th>${renderCells(item.skills, index => `${item.fatigue_turns && item.fatigue_turns[index] ? ' data-operation-fatigue="true"' : ''}${item.full_power_turns && item.full_power_turns[index] ? ' data-operation-full-power="true"' : ''}`)}</tr>
                                                <tr class="operation-timeline-row--buffs"><th scope="row">${labels.buffs || 'Buffs'}</th>${renderCells(item.buffs)}</tr>
                                                ${powerfulBond ? `<tr class="operation-timeline-row--powerful-bond"><th scope="row">${renderRowLabel(labels.powerful_bond || 'Powerful Bond', rowIcons.powerful_bond)}</th>${renderCells(powerfulBond)}</tr>` : ''}
                                                ${lunarBond ? `<tr class="operation-timeline-row--lunar-bond"><th scope="row">${renderRowLabel(labels.lunar_bond || 'Lunar Bond', rowIcons.lunar_bond)}</th>${renderCells(lunarBond)}</tr>` : ''}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        `;
                    }

                    const skills = item.value.split(' › ');
                    const skillSteps = skills.map(skill =>
                        `<div class="skill-step">${skill}</div>`
                    ).join('<div class="skill-arrow">›</div>');

                    return `
                        <div class="operation-row"${operationGroupAttr}>
                            <div class="operation-label">${translatedLabel}</div>
                            <div class="operation-value">
                                <div class="skill-sequence">
                                    ${skillSteps}
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
        } else {
            basicContent.innerHTML = ''; // 내용만 비우기
        }

        // note 섹션 처리
        if (hasNoteContent) {
            const mobileHiddenNotes = (spanish || opData[characterName]).mobile_hidden_notes || [];
            noteContent.innerHTML = noteArray
                .filter(note => note && note.trim() !== '')
                .map((note, index) => {
                    const hiddenClass = mobileHiddenNotes.includes(index) ? ' operation-note--mobile-hidden' : '';
                    const bulletMatch = note.match(/^\s*([·•])\s+([\s\S]*)$/);
                    if (bulletMatch) {
                        return `<div class="operation-note operation-note--bullet${hiddenClass}"><span class="operation-note-marker" aria-hidden="true">${bulletMatch[1]}</span><span class="operation-note-text">${bulletMatch[2]}</span></div>`;
                    }
                    return `<div class="operation-note${hiddenClass}">${note}</div>`;
                })
                .join('');
        } else {
            noteContent.innerHTML = ''; // 내용만 비우기
        }

        // 두 섹션 중 하나라도 내용이 있으면 operation-settings 전체를 표시
        if (hasBasicContent || hasNoteContent) {
            const isCompactSteps = Boolean(opData[characterName]?.compact_steps);
            operationSettings.classList.toggle('operation-settings--compact', isCompactSteps);

            // 스킬 시퀀스의 줄바꿈 여부 체크
            const skillSequences = operationSettings.querySelectorAll('.skill-sequence');
            const hasTimeline = operationSettings.querySelector('.operation-row--timeline');
            let needsSingleColumn = false;

            // 각 스킬 시퀀스의 줄바꿈 여부 확인
            skillSequences.forEach(sequence => {
                // 임시로 flex-wrap: nowrap을 적용하여 한 줄에 표시되는지 확인
                const originalStyle = sequence.style.cssText;
                sequence.style.flexWrap = 'nowrap';

                // 실제 내용의 너비 계산 (자식 요소들의 너비 + 간격)
                const contentWidth = Array.from(sequence.children).reduce((width, child, index) => {
                    const childWidth = child.offsetWidth;
                    const gap = index < sequence.children.length - 1 ? 8 : 0; // gap이 8px로 설정되어 있음
                    return width + childWidth + gap;
                }, 0);

                // 컨테이너의 실제 너비 (operation-value의 너비)
                const containerWidth = sequence.parentElement.offsetWidth;

                // 원래 스타일로 복원
                sequence.style.cssText = originalStyle;

                // 내용이 컨테이너보다 넓으면 줄바꿈이 필요한 것으로 판단
                if (contentWidth > containerWidth) {
                    needsSingleColumn = true;
                }
            });

            // 모바일 환경이거나 줄바꿈이 발생한 경우 1열로 변경
            if (hasTimeline || window.innerWidth <= 1200) {
                operationSettings.style.gridTemplateColumns = '1fr';
                operationSettings.style.display = 'flex';
                operationSettings.style.flexDirection = 'column';
                operationSettings.style.gap = '20px';
            } else if (needsSingleColumn) {
                operationSettings.style.gridTemplateColumns = '1fr';
                operationSettings.style.display = 'flex';
                operationSettings.style.flexDirection = 'column';
                operationSettings.style.gap = '20px';
                // 모든 skill-step 요소에 min-width 적용 (compact_steps 캐릭터는 제외)
                if (!isCompactSteps) {
                    operationSettings.querySelectorAll('.skill-step').forEach(step => {
                        step.style.minWidth = '100px';
                    });
                }
            } else {
                operationSettings.style.display = 'grid';
                operationSettings.style.gridTemplateColumns = 'repeat(2, 1fr)';
                operationSettings.style.gap = '2vw';
                operationSettings.style.alignItems = 'stretch';
            }
        } else {
            operationSettings.style.display = 'none';
        }

        // 엘리자베스 운영법 속성 아이콘 적용
        try {
            if (characterName === '엘리자베스' && typeof window.applyElizabethIcons === 'function') {
                window.applyElizabethIcons();
            }
        } catch (e) {
            console.warn('[SAFE:applyElizabethIcons:operation]', e);
        }

    }
    // 전역 노출: 외부에서 재호출 가능하도록
    window.fillOperationInfo = fillOperationInfo;
    window.fillSettingsInfo = fillSettingsInfo;




});
