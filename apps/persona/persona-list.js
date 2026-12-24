
const { firstLevel, lastLegacyLevel, lastLevel, readSeries, expandedSeries, skillKey } = window.PersonaSkillRanks;
const personaRankUrls = document.currentScript.dataset;
const personaRankRequests = new Map();
const descriptionsByElement = new WeakMap();

function loadPersonaRanks(lang) {
    const url = personaRankUrls[`ranks${lang[0].toUpperCase()}${lang.slice(1)}`];
    if (!url) return Promise.resolve(null);
    if (!personaRankRequests.has(lang)) {
        const request = fetch(url).then(response => {
            if (!response.ok) throw new Error(`Persona skill ranks: ${response.status}`);
            return response.json();
        }).catch(() => {
            personaRankRequests.delete(lang);
            return null;
        });
        personaRankRequests.set(lang, request);
    }
    return personaRankRequests.get(lang);
}

// i18n Safety Fallback
window.t = window.t || function (key, defaultValue) { return defaultValue || key; };

// 다국어 지원 함수
// 언어별 SEO 설정 함수
function updateSEOContent() {
    if (window.personaSpanishNames) return;
    if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
        window.SeoEngine.setContextHint({
            domain: 'persona',
            mode: 'list',
            entityKey: null,
            entityName: null
        }, { rerun: true });
        return;
    }
    if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
        window.SeoEngine.run();
    }
}

function localizeCnServerLabel(text) {
    if (typeof text !== 'string' || !text) return text;
    return text
        .replace(/\bKR\s+v(?=\d)/gi, 'CN v')
        .replace(/\bKR\s+V(?=\d)/g, 'CN V')
        .replace(/\bKR(?=\s+\d)/g, 'CN')
        .replace(/\[KR\]/g, '[CN]')
        .replace(/\bKR 전용\b/g, 'CN 专用')
        .replace(/\bKR Only\b/gi, 'CN Only')
        .replace(/\bKR 서버\b/g, 'CN 服务器')
        .replace(/\bKR version\b/gi, 'CN version')
        .replace(/\bKR Version\b/g, 'CN Version')
        .replace(/\bKR\b/g, 'CN');
}

// URL에서 검색 파라미터를 가져와서 검색을 실행하는 함수
function handleSearchParam() {
    const urlParams = new URLSearchParams(window.location.search);
    const searchQuery = urlParams.get('search');

    if (searchQuery) {
        const searchInput = document.getElementById('personaSearch');

        if (searchInput) {
            // URL 기반 검색 적용 플래그 설정 (자동 확장 및 드롭다운 숨김은 이 경우에만)
            window.isApplyingUrlSearch = true;
            searchInput.value = searchQuery;
            searchInput.dispatchEvent(new Event('input', { bubbles: true }));
            // 초기 파라미터 적용 시 자동완성 드롭다운은 표시하지 않음
            const dropdown = document.getElementById('searchDropdown');
            if (dropdown) dropdown.style.display = 'none';
            window.isApplyingUrlSearch = false;
        }
    }
}

function triggerPersonaRoutingWhenReady(maxAttempts = 80, delayMs = 100) {
    if (window.__personaRoutingBootstrapTimer) return;

    let attempts = 0;

    const tryRoute = () => {
        if (typeof window.handlePersonaRouting === 'function') {
            if (window.__personaRoutingBootstrapTimer) {
                clearTimeout(window.__personaRoutingBootstrapTimer);
                window.__personaRoutingBootstrapTimer = null;
            }
            window.handlePersonaRouting();
            return;
        }

        attempts += 1;
        if (attempts >= maxAttempts) {
            if (window.__personaRoutingBootstrapTimer) {
                clearTimeout(window.__personaRoutingBootstrapTimer);
                window.__personaRoutingBootstrapTimer = null;
            }
            return;
        }

        window.__personaRoutingBootstrapTimer = setTimeout(tryRoute, delayMs);
    };

    tryRoute();
}

function updatePersonaLoadingProgress(loaded, total) {
    const progressEl = document.getElementById('personaLoadingProgress');
    if (!progressEl) return;

    const safeTotal = Number(total || 0);
    if (!Number.isFinite(safeTotal) || safeTotal <= 0) {
        progressEl.textContent = '';
        progressEl.hidden = true;
        return;
    }

    const safeLoaded = Math.max(0, Math.min(safeTotal, Number(loaded || 0)));
    progressEl.hidden = false;
    progressEl.textContent = `${safeLoaded}/${safeTotal}`;
}

function initializePersonaLoadingProgress() {
    const initialTotal =
        (Array.isArray(window.personaOrder) ? window.personaOrder.length : 0) +
        (Array.isArray(window.personaNonOrder) ? window.personaNonOrder.length : 0);

    updatePersonaLoadingProgress(0, initialTotal);

    window.addEventListener('persona-loader-progress', (event) => {
        const detail = event && event.detail ? event.detail : {};
        updatePersonaLoadingProgress(detail.loaded, detail.total);
    });

    const state = window.__personaLoaderState;
    if (state && Number(state.total || 0) > 0) {
        updatePersonaLoadingProgress(state.loadedCount, state.total);
    }
}

function showPersonaDetailSkeleton(detailPanel) {
    if (!detailPanel) return;

    detailPanel.className = 'sticky-content page-entrance-part';
    detailPanel.setAttribute('aria-busy', 'true');
    detailPanel.innerHTML = `
        <div class="detail-placeholder persona-detail-skeleton" aria-hidden="true">
            <div class="persona-skeleton-header">
                <div class="persona-skeleton-title-group">
                    <span class="persona-skeleton-line persona-skeleton-line--title"></span>
                    <span class="persona-skeleton-line persona-skeleton-line--meta"></span>
                </div>
                <div class="persona-skeleton-toggle">
                    <span class="persona-skeleton-line persona-skeleton-line--toggle-label"></span>
                    <span class="persona-skeleton-select"></span>
                </div>
            </div>
            <div class="persona-skeleton-block persona-skeleton-block--summary">
                <span class="persona-skeleton-line persona-skeleton-line--section"></span>
                <span class="persona-skeleton-line"></span>
                <span class="persona-skeleton-line persona-skeleton-line--short"></span>
                <span class="persona-skeleton-line persona-skeleton-line--short"></span>
            </div>
            <div class="persona-skeleton-block persona-skeleton-block--skill">
                <span class="persona-skeleton-line persona-skeleton-line--section"></span>
                <span class="persona-skeleton-line"></span>
                <span class="persona-skeleton-line"></span>
                <span class="persona-skeleton-line persona-skeleton-line--short"></span>
                <span class="persona-skeleton-line"></span>
                <span class="persona-skeleton-line persona-skeleton-line--short"></span>
            </div>
            <div class="persona-skeleton-block persona-skeleton-block--skills">
                <span class="persona-skeleton-line persona-skeleton-line--section"></span>
                <span class="persona-skeleton-row"></span>
                <span class="persona-skeleton-row"></span>
                <span class="persona-skeleton-row"></span>
            </div>
        </div>
        <div id="personaLoadingProgress" class="loading-progress" aria-live="polite" hidden></div>`;
}

function initializePersonaScrollFog() {
    const cards = document.getElementById('personaCards');
    const panel = cards?.closest('.persona-list-panel');
    if (!panel) return;

    const header = panel.querySelector('.filter-header-sticky');
    const fadeDistance = 24;
    let frame = 0;

    const updateFog = () => {
        frame = 0;
        const maxScroll = Math.max(0, panel.scrollHeight - panel.clientHeight);
        const scrollTop = Math.min(maxScroll, Math.max(0, panel.scrollTop));
        const opacity = (distance) => Math.min(1, Math.max(0, distance - 1) / fadeDistance);

        panel.style.setProperty('--persona-fog-top', opacity(scrollTop));
        panel.style.setProperty('--persona-fog-bottom', opacity(maxScroll - scrollTop));
    };

    const scheduleUpdate = () => {
        if (!frame) frame = requestAnimationFrame(updateFog);
    };

    panel.addEventListener('scroll', scheduleUpdate, { passive: true });
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(panel);
    resizeObserver.observe(cards);
    resizeObserver.observe(header);
    scheduleUpdate();
}

document.addEventListener('DOMContentLoaded', async () => {
    try {
        personaSkillValueAnimation = window.createSkillValueAnimation?.('.skill-level-values');
        personaSkillValueAnimation?.warmWhenNear(document.getElementById('personaDetailContent'));
        initializePersonaScrollFog();
        showPersonaDetailSkeleton(document.getElementById('personaDetailContent'));
        // 1. Initialize i18n
        if (typeof initPageI18n === 'function') {
            await initPageI18n('persona', { preloadLanguages: 'active-and-kr' });
        }

        if (window.personaSpanishNames) {
            document.querySelectorAll('#filterModal .filter-options label').forEach(label => {
                const input = label.querySelector('input');
                if (!input) return;
                const text = ['element', 'position'].includes(input.name) ? I18nService.translateTerm(input.value)
                    : window.t(input.name === 'grade' ? 'filterGrade' : 'filterRarity') + ' ' + input.value;
                input.setAttribute('aria-label', text);
                label.title = text;
                label.querySelectorAll('img').forEach(img => { img.alt = ''; });
            });
        }
        // 2. Load Core Modules
        Navigation.load('persona');
        VersionChecker.check();
        updateSEOContent();
        initializePersonaLoadingProgress();

        // 3. Initialize Page Content
        const runInit = () => {
            initializePageContent().then(() => {
                triggerPersonaRoutingWhenReady();
                setupGlobalSkillLevelSelector();
                if (window.initPersonaSearch) window.initPersonaSearch();
            }).catch((error) => {
                console.error('Persona initialization failed:', error);
                window.LufelPageLifecycle?.release('persona-list');
            });
        };

        if (typeof ensurePersonaFilesLoaded === 'function') {
            ensurePersonaFilesLoaded(runInit);
        } else {
            runInit();
        }
    } catch (error) {
        console.error('Persona initialization failed:', error);
        window.LufelPageLifecycle?.release('persona-list');
    }
});

function formatPersonaNumbers(value) {
    return window.personaSpanishNames
        ? value.replace(/(\d)\.(?=\d)/g, '$1,').replace(/(\d)%/g, '$1\u00a0%')
        : value;
}

function renderPersonaSkillDescription(element, level = globalSkillLevel) {
    const { original, series } = descriptionsByElement.get(element);
    const text = document.createDocumentFragment();
    let end = 0;
    let hasMissingValue = false;
    for (const entry of series) {
        const { values, percent, index } = entry;
        const available = values.length === 3 || values.length === 5;
        const value = available && level !== null ? values[level - firstLevel] : null;
        const unit = percent ? entry.original.match(/[%％]/)[0] : '';
        text.append(formatPersonaNumbers(original.slice(end, index)));
        if (value != null) {
            const span = document.createElement('span');
            span.className = 'skill-level-values';
            span.textContent = formatPersonaNumbers(value + unit);
            text.append(span);
        } else if (level === null && entry.expanded) {
            const shareUnit = percent && (entry.original.match(/[%％]/g)?.length === 1);
            const formatted = values.map(v => v + (shareUnit ? '' : unit)).join('/');
            text.append(formatPersonaNumbers(formatted + (shareUnit ? unit : '')));
        } else {
            hasMissingValue ||= available && level !== null;
            text.append(formatPersonaNumbers(entry.original));
        }
        end = index + entry.original.length;
    }
    text.append(formatPersonaNumbers(original.slice(end)));
    element.replaceChildren(text);
    element.toggleAttribute('data-rank-unavailable', hasMissingValue);
}

function initializePersonaSkillDescription(element, original = element.textContent || '', extensions) {
    element.dataset.originalText = original;
    const series = readSeries(original).map(entry => {
        const values = expandedSeries(entry, extensions);
        return { ...entry, values, expanded: values !== entry.values };
    });
    descriptionsByElement.set(element, { original, series });
    renderPersonaSkillDescription(element);
}

function updatePersonaRankStatus(panel) {
    const status = panel.querySelector('.persona-skill-rank-status');
    status.hidden = !panel.querySelector('[data-rank-unavailable]');
    const select = panel.querySelector('.persona-skill-level-select');
    if (status.hidden) select.removeAttribute('aria-describedby');
    else select.setAttribute('aria-describedby', status.id);
}

function createPersonaRankControl(panel) {
    const descriptions = panel.querySelectorAll('[data-original-text]');
    const hasExtendedSeries = Array.from(descriptions).some(description =>
        descriptionsByElement.get(description).series.some(series => series.values.length === 5));
    const maxLevel = hasExtendedSeries ? lastLevel : lastLegacyLevel;
    const activeLevel = globalSkillLevel === null ? null : Math.min(globalSkillLevel, maxLevel);
    if (activeLevel !== globalSkillLevel) {
        descriptions.forEach(description => renderPersonaSkillDescription(description, activeLevel));
    }

    const control = document.createElement('div');
    control.className = 'persona-skill-level-control';
    const label = document.createElement('label');
    label.htmlFor = 'personaSkillLevel';
    label.textContent = window.t('skillLevelLabel', '스킬 레벨');
    const select = document.createElement('select');
    select.id = label.htmlFor;
    select.className = 'persona-skill-level-select';
    select.title = window.t('tooltipSkillLevel', '');
    for (let level = firstLevel; level <= maxLevel; level++) {
        const text = window.t('skillLevelOption', 'Lv. {level}').replace('{level}', level);
        select.add(new Option(text, String(level)));
    }
    select.add(new Option(window.t('skillLevelAll', '전체 레벨'), 'all'));
    select.value = activeLevel === null ? 'all' : String(activeLevel);
    control.append(label, select);

    const status = document.createElement('p');
    status.className = 'persona-skill-rank-status';
    status.id = 'personaSkillRankStatus';
    status.setAttribute('role', 'status');
    status.textContent = window.t('skillLevelRangeFallback', '일부 스킬에는 Lv. 6–8 수치만 제공됩니다.');
    const header = panel.querySelector('.persona-header-info');
    header.append(control);
    header.after(status);
    updatePersonaRankStatus(panel);
}

function appendTierParagraphs(container, text, className) {
    for (const line of text.split(/\r?\n/)) {
        const paragraph = line.trim();
        if (!paragraph) continue;
        const element = document.createElement('p');
        element.className = className;
        element.textContent = formatPersonaNumbers(paragraph);
        container.appendChild(element);
    }
}

const PERSONA_SKILL_LEVEL_STORAGE_KEY = 'personaSkillLevel';

function loadSavedSkillLevel() {
    try {
        const saved = localStorage.getItem(PERSONA_SKILL_LEVEL_STORAGE_KEY);
        if (saved === 'all') return null;
        if (saved !== null) {
            const parsed = Number(saved);
            if (Number.isInteger(parsed) && parsed >= firstLevel && parsed <= lastLevel) {
                return parsed;
            }
        }
    } catch (_) { /* noop */ }
    return firstLevel;
}

function saveSkillLevel(level) {
    try {
        localStorage.setItem(PERSONA_SKILL_LEVEL_STORAGE_KEY, level === null ? 'all' : String(level));
    } catch (_) { /* noop */ }
}

let personaSkillValueAnimation;
// null shows every rank in the source series.
let globalSkillLevel = loadSavedSkillLevel();

async function initializePageContent() {
    const cardsContainer = document.getElementById('personaCards');

    // 현재 언어 확인
    const currentLang = typeof LanguageRouter !== 'undefined' ? LanguageRouter.getCurrentLanguage() : 'kr';

    // 새 데이터(window.personaFiles)만 사용 (기존 persona.js 는 더 이상 참조하지 않음)
    const personaSource = (typeof window !== 'undefined' && window.personaIndex)
        ? window.personaIndex
        : {};
    window.personaFiles = window.personaFiles || {};

    // order.js 에서 로드된 순서 정보 + nonorder.js 정보 병합
    let sortedPersonas = [];

    // Update initial count (정렬된 목록 길이 기준)
    const countText = window.t('filteredCount', '전체');
    const countUnit = window.t('countUnit', (currentLang === 'kr' ? '개' : ''));
    document.getElementById('filteredCount').textContent = `${countText} ${sortedPersonas.length}${countUnit}`;
    // 대량 렌더링 최적화: 청크 단위로 분할 렌더링하여 메인 스레드 점유를 줄임
    const CHUNK_SIZE = 10;
    let currentIndex = 0;
    let renderGeneration = 0;
    const personaCardCache = new Map();
    function renderChunk(generation = renderGeneration) {
        if (generation !== renderGeneration) return;
        const fragment = document.createDocumentFragment();
        const renderedCards = [];
        let processed = 0;
        const searching = Boolean(document.getElementById('personaSearch')?.value.trim());
        const chunkSize = searching && currentIndex > 0 ? 30 : CHUNK_SIZE;
        while (processed < chunkSize && currentIndex < sortedPersonas.length) {
            const personaName = sortedPersonas[currentIndex];
            const index = currentIndex;
            const cachedContainer = personaCardCache.get(personaName);
            if (cachedContainer) {
                cachedContainer.dataset.order = String(index);
                fragment.appendChild(cachedContainer);
                renderedCards.push(cachedContainer);
                currentIndex++;
                processed++;
                continue;
            }
            const detailContainer = document.createElement('div');
            detailContainer.className = 'persona-detail-container';
            // Add data attributes for filtering
            detailContainer.dataset.element = personaSource[personaName].element;
            detailContainer.dataset.position = personaSource[personaName].position;
            detailContainer.dataset.rarity = personaSource[personaName].star;
            detailContainer.dataset.name = personaName;  // Add data-name attribute for search
            detailContainer.dataset.grade = personaSource[personaName].grade;  // Add data-grade attribute for grade
            detailContainer.dataset.event = personaSource[personaName].event;
            detailContainer.dataset.wild_emblem_rainbow = personaSource[personaName].wild_emblem_rainbow;
            // Preserve original order for restoring after collapse
            detailContainer.dataset.order = String(index);

            // Left card image section
            const cardSection = document.createElement('div');
            cardSection.className = 'persona-card-section';

            // Insert existing card creation code here
            const card = document.createElement('div');
            card.className = 'card';
            card.dataset.element = personaSource[personaName].element;
            card.dataset.position = personaSource[personaName].position;
            card.dataset.rarity = personaSource[personaName].star;

            const imageContainer = document.createElement('div');
            imageContainer.className = 'image-container';

            const cardSizes = '(max-width: 1440px) 80px, 90px';

            // Add card background with optimization
            const cardBg = document.createElement('img');
            ResponsiveImages.set(cardBg, `${window.SITE_BASEURL}/assets/img/persona/persona-card-${personaSource[personaName].element}.webp`, cardSizes);
            cardBg.alt = "";
            cardBg.className = 'card-background';
            cardBg.loading = index < 6 ? 'eager' : 'lazy';
            if (index < 6) cardBg.fetchPriority = 'high';
            cardBg.decoding = 'async';

            // Persona image with optimized lazy loading
            const img = document.createElement('img');
            ResponsiveImages.set(img, `${window.SITE_BASEURL}/assets/img/persona/${personaName}.webp`, ResponsiveImages.personaCardSizes(personaName, cardSizes));
            img.alt = personaName;
            img.className = 'persona-img';
            img.loading = index < 6 ? 'eager' : 'lazy';
            if (index < 6) img.fetchPriority = 'high';
            img.decoding = 'async';  // 비동기 디코딩으로 렌더링 성능 향상

            // Add rarity cover
            const coverStar = document.createElement('img');
            ResponsiveImages.set(coverStar, `${window.SITE_BASEURL}/assets/img/persona/persona-cover-star${personaSource[personaName].star}.webp`, cardSizes);
            coverStar.alt = window.personaSpanishNames ? window.t('filterRarity') + ' ' + personaSource[personaName].star : 'rarity cover';
            coverStar.className = 'cover-star';
            coverStar.loading = index < 6 ? 'eager' : 'lazy';

            // Add remaining elements
            const positionContainer = document.createElement('div');
            positionContainer.className = 'position-container';

            const positionIcon = document.createElement('img');
            positionIcon.src = `${window.SITE_BASEURL}/assets/img/persona/직업_${personaSource[personaName].position}.png`;
            positionIcon.alt = personaSource[personaName].position;
            positionIcon.className = 'position-icon';
            positionIcon.loading = 'lazy';
            positionIcon.decoding = 'async';

            const elementIcon = document.createElement('img');
            elementIcon.src = `${window.SITE_BASEURL}/assets/img/persona/속성_${personaSource[personaName].element}.png`;
            elementIcon.alt = personaSource[personaName].element;
            elementIcon.className = 'element-icon';
            elementIcon.loading = 'lazy';
            elementIcon.decoding = 'async';

            positionContainer.appendChild(positionIcon);

            // 1. Background (Static)
            card.appendChild(cardBg);

            // 2. Persona Image (Scalable Wrapper)
            imageContainer.appendChild(img);
            card.appendChild(imageContainer);

            // 3. Overlays (Static)
            card.appendChild(coverStar);
            card.appendChild(positionContainer);
            card.appendChild(elementIcon);

            // Repression Medal
            if (personaSource[personaName].wild_emblem_rainbow) {
                const wildEmblem = document.createElement('img');
                wildEmblem.src = `${window.SITE_BASEURL}/assets/img/persona/wild-emblem-rainbow.png`;
                wildEmblem.alt = window.t('repressionMedal', 'Repression Medal');
                wildEmblem.className = 'wild-emblem';
                wildEmblem.loading = 'lazy';
                wildEmblem.decoding = 'async';
                // attach to card so it can be absolutely positioned at top-right via CSS
                card.appendChild(wildEmblem);
            }

            // Tier Labels
            // Logic: Use `tier` property ("S", "A", "B", "C") directly
            const pTier = personaSource[personaName].tier;
            if (pTier) {
                const tierLabel = document.createElement('div');
                tierLabel.className = `tier-label tier-${pTier.toLowerCase()}`;
                tierLabel.textContent = pTier;
                card.appendChild(tierLabel);
            }

            cardSection.appendChild(card);

            // 언어별 데이터 가져오기 (이름만 필요)
            const persona = personaSource[personaName];
            let displayName = personaName;
            if (currentLang === 'en') {
                displayName = persona.name_en || personaName;
            } else if (currentLang === 'jp') {
                displayName = persona.name_jp || personaName;
            } else if (currentLang === 'cn') {
                displayName = persona.name_cn || personaName;
            }

            // Collapsed-mode name caption under the card
            const nameCaption = document.createElement('div');
            nameCaption.className = 'persona-name';
            nameCaption.textContent = window.personaSpanishNames?.[personaName] || displayName;
            img.alt = nameCaption.textContent;
            if (window.personaSpanishNames) {
                elementIcon.alt = I18nService.translateTerm(persona.element);
                positionIcon.alt = I18nService.translateTerm(persona.position);
            }

            cardSection.appendChild(nameCaption);

            // Info Section 생략 (detailPanel에서 생성)

            // Add sections to container
            detailContainer.appendChild(cardSection);
            personaCardCache.set(personaName, detailContainer);

            fragment.appendChild(detailContainer);
            renderedCards.push(detailContainer);
            currentIndex++;
            processed++;
        }
        // 청크 단위로 DOM 삽입
        cardsContainer.appendChild(fragment);
        window.LufelPageLifecycle?.release('persona-list');
        containers = document.querySelectorAll('.persona-detail-container');
        // A filter or search may be applied before progressive rendering finishes.
        // Keep newly appended cards in that state and reveal matching results at once.
        if (filterCache.elements.size || filterCache.positions.size || filterCache.rarities.size || filterCache.grades.size) {
            applyFilters();
        }
        const activeSearchValue = document.getElementById('personaSearch')?.value.trim();
        if (activeSearchValue && typeof window.filterBySearch === 'function') {
            window.filterBySearch(activeSearchValue);
        }
        wireCardInteractions();

        if (currentIndex === processed) {
            window.LufelPageEntrance?.finish();
            window.preparePersonaSearchData?.();
            triggerPersonaRoutingWhenReady();
            if (!window.hasInitialAutoSelected && containers.length > 0) {
                const firstCard = containers[0];
                firstCard.classList.add('selected');
                void renderDetailInPanel(firstCard);
                window.hasInitialAutoSelected = true;
            }
        }

        if (currentIndex < sortedPersonas.length) {
            const nextChunk = () => renderChunk(generation);
            if (searching) {
                setTimeout(nextChunk, 0);
            } else if ('requestIdleCallback' in window) {
                requestIdleCallback(nextChunk, { timeout: 100 });
            } else {
                setTimeout(nextChunk, 0);
            }
        } else {
            // 전체 렌더 완료 후 툴팁 1회 지연 실행 및 컨테이너 캐싱
            if (typeof addTooltips === 'function') {
                if ('requestIdleCallback' in window) {
                    requestIdleCallback(() => addTooltips(), { timeout: 1000 });
                } else {
                    setTimeout(() => addTooltips(), 0);
                }
            }

            // Count 업데이트 (Explicitly set at end of render)
            const cText = window.t('filteredCount', '전체');
            const cUnit = window.t('countUnit', (currentLang === 'kr' ? '개' : ''));
            const cEl = document.getElementById('filteredCount');
            if (cEl && !activeSearchValue && !Object.values(filterCache).some(values => values.size)) {
                cEl.textContent = `${cText} ${sortedPersonas.length}${cUnit}`;
            }

            // 컨테이너 목록 캐싱 (필터/검색에서 재사용)
            containers = document.querySelectorAll('.persona-detail-container');
            // 인터랙션 연결
            wireCardInteractions();

            // Always attempt detail routing after cards are rendered and interactions are wired.
            triggerPersonaRoutingWhenReady();

            // Initial Auto Select (Once) - Only if no deep link handled
            if (!window.hasInitialAutoSelected && containers.length > 0) {
                const firstCard = containers[0];
                void renderDetailInPanel(firstCard);
                firstCard.classList.add('selected');
                window.hasInitialAutoSelected = true;
            }
        }
    }
    // 초기 렌더 시작
    // if ('requestIdleCallback' in window) {
    //     requestIdleCallback(renderChunk, { timeout: 50 });
    // } else {
    //     setTimeout(renderChunk, 0);
    // }

    // 컨테이너 목록은 렌더 완료 후 할당됨
    let containers = null;

    // Function to generate detailed info section dynamically
    function generatePersonaDetail(personaName, ranksByLocale) {
        const persona = window.personaFiles[personaName];
        if (!persona) return null;
        const spanishDetail = window.personaSpanishDetails?.has(personaName);
        const rankLocale = spanishDetail
            ? (persona.mechanicsRegion === 'kr-cn' || !ranksByLocale.en?.personas[persona.id] ? 'kr' : 'en')
            : currentLang;
        const localeRanks = ranksByLocale[rankLocale];
        const profileRanks = localeRanks?.personas[persona.id];
        function getSkillRanks(skill, recommended = false) {
            if (!profileRanks) return undefined;
            const source = spanishDetail && recommended
                ? (skill.mechanicsRegion === 'kr-cn' ? 'kr' : 'en')
                : rankLocale;
            const name = source === 'kr' ? skill.name : skill[`name_${source}`];
            return ranksByLocale[source]?.skills[skillKey(name)];
        }
        // Create info section
        const infoSection = document.createElement('div');
        infoSection.className = 'persona-info-section';

        // Localize
        let displayName = personaName;
        let uniqueSkillName = persona.uniqueSkill?.name || '';
        let uniqueSkillEffect = persona.uniqueSkill?.desc || persona.uniqueSkill?.effect || '';
        let highlightEffect = persona.highlight?.desc || persona.highlight?.effect || '';
        let tierDesc = persona.tier_desc;
        let comment = persona.comment;

        if (window.personaSpanishDetails?.has(personaName)) {
            displayName = persona.name_es;
            uniqueSkillName = persona.uniqueSkill?.name_es || '';
            uniqueSkillEffect = persona.uniqueSkill?.desc_es || '';
            highlightEffect = persona.highlight?.desc_es || '';
            tierDesc = persona.tier_desc_es;
            comment = persona.comment_es;
        } else if (currentLang === 'en') {
            displayName = persona.name_en || personaName;
            uniqueSkillName = persona.uniqueSkill?.name_en || persona.uniqueSkill?.name || uniqueSkillName;
            uniqueSkillEffect = persona.uniqueSkill?.desc_en || persona.uniqueSkill?.desc || persona.uniqueSkill?.effect_en || persona.uniqueSkill?.effect || uniqueSkillEffect;
            highlightEffect = persona.highlight?.desc_en || persona.highlight?.desc || persona.highlight?.effect_en || persona.highlight?.effect || highlightEffect;
            tierDesc = persona.tier_desc_en || persona.tier_desc || tierDesc;
            comment = persona.comment_en || persona.comment;
        } else if (currentLang === 'jp') {
            displayName = persona.name_jp || personaName;
            uniqueSkillName = persona.uniqueSkill?.name_jp || persona.uniqueSkill?.name || uniqueSkillName;
            uniqueSkillEffect = persona.uniqueSkill?.desc_jp || persona.uniqueSkill?.desc || persona.uniqueSkill?.effect_jp || persona.uniqueSkill?.effect || uniqueSkillEffect;
            highlightEffect = persona.highlight?.desc_jp || persona.highlight?.desc || persona.highlight?.effect_jp || persona.highlight?.effect || highlightEffect;
            tierDesc = persona.tier_desc_jp || persona.tier_desc || tierDesc;
            comment = persona.comment_jp || persona.comment;
        } else if (currentLang === 'cn') {
            displayName = persona.name_cn || personaName;
            uniqueSkillName = persona.uniqueSkill?.name_cn || persona.uniqueSkill?.name || uniqueSkillName;
            uniqueSkillEffect = persona.uniqueSkill?.desc_cn || persona.uniqueSkill?.desc || persona.uniqueSkill?.effect_cn || persona.uniqueSkill?.effect || uniqueSkillEffect;
            highlightEffect = persona.highlight?.desc_cn || persona.highlight?.desc || persona.highlight?.effect_cn || persona.highlight?.effect || highlightEffect;
            tierDesc = persona.tier_desc_cn || persona.tier_desc || tierDesc;
            comment = persona.comment_cn || persona.comment;
            tierDesc = localizeCnServerLabel(tierDesc);
            comment = localizeCnServerLabel(comment);
        }

        const headerInfo = document.createElement('div');
        headerInfo.className = 'persona-header-info';

        const leftDiv = document.createElement('div');
        leftDiv.className = 'persona-header-identity';

        // Star Logic
        const starCount = parseInt(persona.star) || 0;
        let starHtml = '';
        const baseUrl = window.SITE_BASEURL || '';
        if (starCount >= 5) {
            // 5 stars = 5 gold stars
            starHtml = Array(5).fill(`<img ${ResponsiveImages.attributes(`${baseUrl}/assets/img/character-detail/star5.png`, '14px')} alt="★" style="width:14px;height:14px;object-fit:contain;">`).join('');
        } else {
            // < 5 stars = N silver stars
            starHtml = Array(starCount).fill(`<img ${ResponsiveImages.attributes(`${baseUrl}/assets/img/character-detail/star4.png`, '14px')} alt="★" style="width:14px;height:14px;object-fit:contain;">`).join('');
        }

        leftDiv.innerHTML = `
            <div class="persona-header-title">
                <h2>${displayName}</h2>
                <img class="persona-grade-img" src="${baseUrl}/assets/img/persona/persona-grade${persona.grade}.webp" alt="${window.t('filterGrade', 'Grade')} ${persona.grade}">
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
                <img src="${baseUrl}/assets/img/persona/속성_${persona.element}.png" alt="${persona.element}" style="width:20px; height:20px; object-fit:contain;">
                <img src="${baseUrl}/assets/img/persona/직업_${persona.position}.png" alt="${persona.position}" style="width:20px; height:20px; object-fit:contain;">
                <div style="display:flex; gap:1px;">${starHtml}</div>
            </div>
        `;


        headerInfo.appendChild(leftDiv);
        infoSection.appendChild(headerInfo);

        // Acquisition moved to bottom


        const tier = persona.tier ? String(persona.tier).trim().toUpperCase() : '';
        if (tier) {
            const tierInfo = document.createElement('div');
            tierInfo.className = 'persona-tier-info page-entrance-part';
            tierInfo.dataset.tier = tier.toLowerCase();
            tierInfo.dataset.pageEntranceStagger = '.persona-tier-header, .persona-tier-desc, .persona-tier-tip-label, .persona-tier-tip-text';
            tierInfo.setAttribute('data-page-entrance-stagger-scroll', '');

            const tierHeader = document.createElement('div');
            tierHeader.className = 'persona-tier-header';

            const tierTitle = document.createElement('h3');
            tierTitle.textContent = window.t('tierSectionTitle', 'TIER');

            const tierBadge = document.createElement('span');
            tierBadge.className = 'persona-tier-badge';
            tierBadge.textContent = tier;

            tierHeader.appendChild(tierTitle);
            tierHeader.appendChild(tierBadge);
            tierInfo.appendChild(tierHeader);

            if (tierDesc) appendTierParagraphs(tierInfo, tierDesc, 'persona-tier-desc');

            if (comment && comment.trim() !== '') {
                const tipWrap = document.createElement('div');
                tipWrap.className = 'persona-tier-tip';

                const tipLabel = document.createElement('span');
                tipLabel.className = 'persona-tier-tip-label';
                tipLabel.textContent = window.t('tipLabel', 'TIP');

                tipWrap.appendChild(tipLabel);
                appendTierParagraphs(tipWrap, comment, 'persona-tier-tip-text');
                tierInfo.appendChild(tipWrap);
            }

            infoSection.appendChild(tierInfo);
        }

        // Instinct / Passive
        const instinctInfo = document.createElement('div');
        instinctInfo.className = 'persona-instinct-info';

        // Instinct Variants Logic
        const instinctVariants = [];
        if (Array.isArray(persona.passive_skill) && persona.passive_skill.length > 0) {
            persona.passive_skill.forEach((p) => {
                if (!p) return;
                let name = p.name; let effects = p.desc;
                const priority = typeof persona.passive_priority === 'number' ? persona.passive_priority : 0;
                if (window.personaSpanishDetails?.has(personaName)) { name = p.name_es; effects = p.desc_es; }
                else if (currentLang === 'en') { name = p.name_en || name; effects = p.desc_en || effects; }
                else if (currentLang === 'jp') { name = p.name_jp || name; effects = p.desc_jp || effects; }
                else if (currentLang === 'cn') { name = p.name_cn || name; effects = p.desc_cn || effects; }
                let baseName = name; let roman = '';
                const m = name && name.match(/\s+([IVX]+)$/);
                if (m) { roman = m[1]; baseName = name.slice(0, m.index).trim(); }
                instinctVariants.push({ name, baseName, roman, effects, priority });
            });
        } else {
            function pushLegacy(src) {
                if (!src) return;
                let name = src.name; let effects = src.effects; let priority = src.priority;
                if (currentLang === 'en') { name = src.name_en || name; effects = src.effects_en || effects; }
                else if (currentLang === 'jp') { name = src.name_jp || name; effects = src.effects_jp || effects; }
                else if (currentLang === 'cn') { name = src.name_cn || name; effects = src.effects_cn || src.desc_cn || effects; }
                let baseName = name; let roman = '';
                const m = name && name.match(/\s+([IVX]+)$/);
                if (m) { roman = m[1]; baseName = name.slice(0, m.index).trim(); }
                instinctVariants.push({ name, baseName, roman, effects, priority });
            }
            pushLegacy(persona.instinct);
            if (persona.instinct2) pushLegacy(persona.instinct2);
        }

        // Instinct Header
        const instinctHeader = document.createElement('div');
        instinctHeader.className = 'persona-instinct-header';
        const instinctTitle = document.createElement('h3');
        const baseTitle = instinctVariants[0] ? (instinctVariants[0].baseName || instinctVariants[0].name) : ((persona.instinct && persona.instinct.name) || '');
        instinctTitle.textContent = baseTitle;
        instinctHeader.appendChild(instinctTitle);

        let activeInstinctIndex = instinctVariants.length > 0 ? (instinctVariants.length - 1) : 0;
        let instinctButtonsWrap = null;
        if (instinctVariants.length > 1) {
            instinctButtonsWrap = document.createElement('div');
            instinctButtonsWrap.className = 'instinct-variant-buttons';
            instinctVariants.forEach((variant, idx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'instinct-variant-btn' + (idx === activeInstinctIndex ? ' active' : '');
                if (idx === 0) btn.textContent = '0';
                else if (variant.roman) btn.textContent = variant.roman;
                else btn.textContent = String(idx);

                btn.setAttribute('aria-pressed', idx === activeInstinctIndex ? 'true' : 'false');
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (activeInstinctIndex === idx) return;
                    activeInstinctIndex = idx;
                    instinctButtonsWrap.querySelectorAll('.instinct-variant-btn').forEach((b, i) => {
                        b.classList.toggle('active', i === activeInstinctIndex);
                        b.setAttribute('aria-pressed', i === activeInstinctIndex);
                    });
                    updateInstinctEffect();
                });
                instinctButtonsWrap.appendChild(btn);
            });
            instinctHeader.appendChild(instinctButtonsWrap);
        }
        instinctInfo.appendChild(instinctHeader);

        const instinctEffectP = document.createElement('p');
        instinctEffectP.className = 'instinct-text';

        function updateInstinctEffect() {
            const current = instinctVariants[activeInstinctIndex] || instinctVariants[0];
            if (!current) return;
            const text = Array.isArray(current.effects) ? current.effects.join('\n') : current.effects;
            instinctEffectP.textContent = formatPersonaNumbers(text || '');
            instinctTitle.textContent = current.baseName || current.name || instinctTitle.textContent;
            // Re-highlight if needed (tooltips)
            if (typeof addTooltips === 'function') try { addTooltips(); } catch (_) { }
        }
        updateInstinctEffect();
        instinctInfo.appendChild(instinctEffectP);
        infoSection.appendChild(instinctInfo);

        // Unique & Highlight
        const skillContainer = document.createElement('div');
        skillContainer.className = 'skill-highlight-container';

        // Unique
        const uniqueSkillInfo = document.createElement('div');
        uniqueSkillInfo.className = 'persona-unique-skill-info';

        let uniqueSkillIconName = (currentLang === 'en' || currentLang === 'jp' || currentLang === 'cn')
            ? (persona.uniqueSkill.icon_gl || persona.uniqueSkill.icon) : persona.uniqueSkill.icon;

        // Fallback for Default icon: lookup in skills.js using original Korean name
        if (uniqueSkillIconName === 'Default' || !uniqueSkillIconName) {
            const sList = (typeof personaSkillList !== 'undefined') ? personaSkillList : {};
            // Use original name for lookup
            const originalName = (persona.uniqueSkill.name || '').trim();
            const match = sList[originalName];
            if (match && match.icon) {
                uniqueSkillIconName = match.icon;
            }
        }

        const uniqueHeader = document.createElement('div');
        uniqueHeader.className = 'persona-unique-header';
        const uniqueTitle = document.createElement('h3');
        const uniqueIcon = document.createElement('img');
        uniqueIcon.src = `${window.SITE_BASEURL}/assets/img/persona/속성_${uniqueSkillIconName}.png`;
        uniqueIcon.className = 'skill-type-icon';

        uniqueTitle.appendChild(uniqueIcon);
        uniqueTitle.appendChild(document.createTextNode(` ${uniqueSkillName} `));
        uniqueHeader.appendChild(uniqueTitle);

        const uniqueDescP = document.createElement('p');
        initializePersonaSkillDescription(uniqueDescP, uniqueSkillEffect, profileRanks?.fixed);
        uniqueSkillInfo.appendChild(uniqueHeader);
        uniqueSkillInfo.appendChild(uniqueDescP);
        skillContainer.appendChild(uniqueSkillInfo);

        // Highlight
        const highlightLabel = window.t('highlight', 'HIGHLIGHT');

        const highlightInfo = document.createElement('div');
        highlightInfo.className = 'persona-highlight-info';

        const highlightHeader = document.createElement('div');
        highlightHeader.className = 'persona-highlight-header';
        const highlightTitle = document.createElement('h3');
        highlightTitle.textContent = highlightLabel;
        highlightHeader.appendChild(highlightTitle);

        const highlightDescP = document.createElement('p');
        initializePersonaSkillDescription(highlightDescP, highlightEffect, profileRanks?.highlight);
        highlightInfo.appendChild(highlightHeader);
        highlightInfo.appendChild(highlightDescP);
        skillContainer.appendChild(highlightInfo);

        infoSection.appendChild(skillContainer);

        // Recommended Skills
        if (persona.recommendSkill && persona.recommendSkill.length > 0 && persona.recommendSkill[0].name) {
            const recommendedSkillLabel = window.t('recommendedSkills', '추천 스킬');

            const recommendedSkills = document.createElement('div');
            recommendedSkills.className = 'persona-recommended-skills page-entrance-part';
            recommendedSkills.dataset.pageEntranceStagger = ':scope > h3, :scope > ul > li';
            recommendedSkills.setAttribute('data-page-entrance-stagger-scroll', '');
            recommendedSkills.innerHTML = `<h3>${recommendedSkillLabel}</h3><ul>` +
                persona.recommendSkill.map((skill, rankIndex) => {
                    const skillInfo = personaSkillList[skill.name];
                    if (!skillInfo) return '';
                    let skillName = skill.name; let skillDescription = skillInfo.description;
                    if (window.personaSpanishDetails?.has(personaName)) { skillName = skillInfo.name_es; skillDescription = skillInfo.description_es; }
                    else if (currentLang === 'en') { skillName = skillInfo.name_en || skill.name; skillDescription = skillInfo.description_en || skillInfo.description; }
                    else if (currentLang === 'jp') { skillName = skillInfo.name_jp || skill.name; skillDescription = skillInfo.description_jp || skillInfo.description; }
                    else if (currentLang === 'cn') { skillName = skillInfo.name_cn || skill.name; skillDescription = skillInfo.description_cn || skillInfo.description; }

                    let iconName = (currentLang === 'en' || currentLang === 'jp' || currentLang === 'cn') ? (skillInfo.icon_gl || skillInfo.icon) : skillInfo.icon;
                    if (iconName === 'Default') {
                        if (skillInfo.icon && skillInfo.icon !== 'Default') iconName = skillInfo.icon;
                        // Sometimes skillInfo IS the source, if it says Default we are stuck unless we have another mapping. 
                        // But request says "match @[skills.js]". recommendSkill ALREADY matches skills.js. 
                        // If skills.js says Default, maybe there's a circular logic or it's just Default. 
                        // Assuming request mostly targeted Unique skills where icon is embedded in persona object.
                    }

                    const isPassive = skillInfo.type === "패시브";
                    return `<li data-priority="${skill.priority}">
                                <button type="button" class="skill-info recommended-skill-trigger" aria-haspopup="dialog">
                                    <span class="skill-name-container">
                                        ${(function () {
                            const pMap = { '3': '1st', '2': '2nd', '1': '3rd', '0': '4th' };
                            const cMap = {
                                '3': '#e99292',
                                '2': 'rgba(114, 165, 224, 0.8)',
                                '1': 'rgb(255, 255, 255, 0.8)',
                                '0': 'rgb(255, 255, 255, 0.4)'
                            };
                            const pLabel = window.personaSpanishNames ? `${4 - Number(skill.priority)}.ª` : (pMap[String(skill.priority)] || '');
                            const pColor = cMap[String(skill.priority)] || 'rgba(255, 255, 255, 0.9)';
                            return `<span class="priority-label" style="display:inline-block; font-size: 9px !important; min-width: 24px; margin-right: 0px !important; box-sizing: border-box; background: #222; padding: 1px 3px; border-radius: 4px; text-align: center; color: ${pColor};">${pLabel}</span>`;
                        })()}
                                        <img src="${window.SITE_BASEURL}/assets/img/persona/속성_${iconName}.png" alt="${iconName}" class="skill-icon">
                                        <span class="skill-name-wrap">
                                            <span class="skill-name" data-skill-kor-full="${skill.name}">${skillName}</span>
                                        </span>
                                    </span>
                    <span class="skill-description" data-rank-index="${rankIndex}" ${isPassive ? 'data-passive="true"' : ''}>${skillDescription}</span>
                </button>
            </li>`;
                }).join('') + `</ul>`;

            // Apply skill level filtering to recommended skills
            const recommendedDescSpans = recommendedSkills.querySelectorAll('.skill-description');
            recommendedDescSpans.forEach((span) => {
                // type 이 "패시브" 인 추천 스킬은 스킬 레벨 토글의 영향을 받지 않는다.
                if (span.dataset.passive === 'true') {
                    span.textContent = formatPersonaNumbers(span.textContent);
                    return;
                }
                const skill = persona.recommendSkill[Number(span.dataset.rankIndex)];
                const skillInfo = personaSkillList[skill.name];
                initializePersonaSkillDescription(span, undefined, getSkillRanks({ name: skill.name, ...skillInfo }, true));
            });
            infoSection.appendChild(recommendedSkills);
        }
        // Innate Skills (Acquired)
        if (persona.innate_skill && persona.innate_skill.length > 0) {
            const innateLabel = window.t('innateSkills', '획득 스킬');

            // Filter skills that exist in current language
            const validSkills = persona.innate_skill.filter(skill => {
                if (currentLang === 'en') return !!skill.name_en;
                if (currentLang === 'jp') return !!skill.name_jp;
                if (currentLang === 'cn') return !!skill.name_cn;
                return !!skill.name; // default kr
            });

            if (validSkills.length > 0) {
                const innateSkills = document.createElement('div');
                innateSkills.className = 'persona-innate-skills';
                innateSkills.innerHTML = `<h3>${innateLabel}</h3><ul>` +
                    validSkills.map((skill, rankIndex) => {
                        // EN/JP innate skills can differ from the KR/CN skill in the same slot.
                        const localizedNameKey = ['en', 'jp'].includes(currentLang) ? `name_${currentLang}` : null;
                        const localizedSkillInfo = localizedNameKey && skill[localizedNameKey]
                            ? Object.values(personaSkillList).find(info => info[localizedNameKey] === skill[localizedNameKey])
                            : null;
                        const skillInfo = localizedSkillInfo || personaSkillList[skill.name] || {};
                        let skillName = skill.name;
                        let skillDescription = skill.desc;

                        if (window.personaSpanishDetails?.has(personaName)) {
                            skillName = skill.name_es;
                            skillDescription = skill.desc_es;
                        } else if (currentLang === 'en') {
                            skillName = skill.name_en;
                            skillDescription = skill.desc_en;
                        } else if (currentLang === 'jp') {
                            skillName = skill.name_jp;
                            skillDescription = skill.desc_jp;
                        } else if (currentLang === 'cn') {
                            skillName = skill.name_cn;
                            skillDescription = skill.desc_cn;
                        }

                        const iconName = (currentLang === 'en' || currentLang === 'jp' || currentLang === 'cn') ? (skillInfo.icon_gl || skillInfo.icon) : skillInfo.icon;
                        const safeIcon = iconName || '패시브';

                        return `<li>
                                    <div class="skill-info">
                                        <div class="skill-name-container">
                                            <span class="innate-level">${window.personaSpanishNames ? 'Niv. ' : 'Lv.'}${skill.learn_level}</span>
                                            <img src="${window.SITE_BASEURL}/assets/img/persona/속성_${safeIcon}.png" alt="${safeIcon}" class="skill-icon">
                                            <span class="skill-name">${skillName}</span>
                                        </div>
                                        <span class="skill-description" data-rank-index="${rankIndex}">${skillDescription}</span>
                                    </div>
                                </li>`;
                    }).join('') + `</ul>`;

                innateSkills.querySelectorAll('.skill-description').forEach(span => {
                    const skill = validSkills[Number(span.dataset.rankIndex)];
                    initializePersonaSkillDescription(span, undefined, getSkillRanks(skill));
                });
                infoSection.appendChild(innateSkills);
            }
        }

        createPersonaRankControl(infoSection);

        // Acquisition (Moved here)
        try {
            if (window.Acquisition && typeof window.Acquisition.renderInto === 'function') {
                window.Acquisition.renderInto(infoSection, personaName);
            }
        } catch (e) { }

        // Update Page Title and Meta Data (SEO)
        updatePageSEO(personaName, displayName, tierDesc || comment);

        return infoSection;
    }

    // Update Page Title & Meta Tags
    function updatePageSEO(originalName, localizedName, description) {
        if (window.personaSpanishNames || /\/persona\/?$/.test(location.pathname)) return;
        const slugMap = window.__PERSONA_SLUG_MAP;
        const pathMatch = window.location.pathname.match(/^\/(kr|en|jp|cn)\/persona\//);
        let entityKey = originalName;

        if (slugMap && slugMap[originalName] && pathMatch) {
            entityKey = slugMap[originalName].slug || originalName;
        }

        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
            window.SeoEngine.setContextHint({
                domain: 'persona',
                mode: 'detail',
                entityKey: entityKey,
                entityName: localizedName
            }, { rerun: true });
        } else if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
            window.SeoEngine.run();
        }
    }

    // 카드 클릭 인터랙션 (Selection -> Detail View)
    function scrollToMobilePersonaAd() {
        if (!window.matchMedia('(max-width: 768px)').matches) return;

        const adContainer = document.querySelector('.nitro-ad-container--persona-list');
        if (!adContainer) return;

        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth';

        window.requestAnimationFrame(() => {
            adContainer.scrollIntoView({ behavior, block: 'start' });
        });
    }

    function wireCardInteractions() {
        const grid = document.getElementById('personaCards');
        if (containers) {
            containers.forEach(container => {
                // 클릭 가능한 영역 설정
                const clickTarget = container.querySelector('.persona-card-section') || container;
                clickTarget.style.cursor = 'pointer';

                clickTarget.onclick = (e) => {
                    e.stopPropagation();
                    if (window.personaSpanishDetails) {
                        const name = container.dataset.name;
                        const slug = window.__PERSONA_SLUG_MAP?.[name]?.slug;
                        if (slug) {
                            const lang = window.personaSpanishDetails.has(name) ? 'es' : 'en';
                            const path = `/${lang}/persona/${slug}/`;
                            if (location.pathname !== path) {
                                const target = new URL(location.href);
                                target.pathname = path;
                                target.searchParams.delete('name');
                                target.searchParams.delete('persona');
                                location.assign(target.href);
                                return;
                            }
                        }
                    }

                    // 1. Highlight Selection
                    containers.forEach(c => c.classList.remove('selected'));
                    container.classList.add('selected');

                    // 2. Render Detail
                    void renderDetailInPanel(container);
                    scrollToMobilePersonaAd();

                    // 3. Update URL (SEO / Deep Linking)
                    const targetName = container.dataset.name;
                    const slugMap = window.__PERSONA_SLUG_MAP;
                    const pathMatch = window.location.pathname.match(/^\/(kr|en|jp|cn|es)\/persona\//);
                    if (slugMap && slugMap[targetName] && pathMatch) {
                        var lang = pathMatch[1];
                        var newPath = '/' + lang + '/persona/' + slugMap[targetName].slug + '/';
                        if (window.location.pathname !== newPath) {
                            const destination = new URL(location.href);
                            destination.pathname = newPath;
                            destination.searchParams.delete('name');
                            destination.searchParams.delete('persona');
                            window.history.pushState({ name: targetName }, '', destination);
                        }
                        Navigation.syncDetailLanguages('persona', slugMap[targetName].slug, window.personaPublishedSpanish?.has(targetName));
                    } else {
                        const url = new URL(window.location);
                        if (url.searchParams.get('name') !== targetName) {
                            url.searchParams.set('name', targetName);
                            // Delete legacy param if exists
                            url.searchParams.delete('persona');
                            window.history.pushState({ name: targetName }, '', url);
                        }
                    }
                };
            });
        }
    }

    let detailRequest;

    async function renderDetailInPanel(sourceContainer) {
        const detailPanel = document.getElementById('personaDetailContent');
        const sourceName = sourceContainer.dataset.name;

        if (!detailPanel || detailRequest?.source === sourceContainer) return;
        if (window.personaSpanishDetails && !window.personaSpanishDetails.has(sourceName)) {
            const heading = document.createElement('h2');
            heading.textContent = window.personaSpanishNames[sourceName] || personaSource[sourceName]?.name_en || sourceName;
            const link = document.createElement('a');
            link.href = `/en/persona/${window.__PERSONA_SLUG_MAP[sourceName].slug}/`;
            link.textContent = window.t('englishGuide');
            detailPanel.replaceChildren(heading, link);
            detailPanel.removeAttribute('aria-busy');
            detailRequest = null;
            return;
        }
        const request = { source: sourceContainer };
        detailRequest = request;
        personaSkillValueAnimation?.finish();
        showPersonaDetailSkeleton(detailPanel);
        let ranksByLocale;
        try {
            const rankLocales = window.personaSpanishDetails ? ['en', 'kr'] : [currentLang];
            const [ranks] = await Promise.all([
                Promise.all(rankLocales.map(async lang => [lang, await loadPersonaRanks(lang)])),
                window.loadPersonaFile?.(sourceName)
            ]);
            ranksByLocale = Object.fromEntries(ranks);
        } catch (error) {
            if (detailRequest !== request) return;
            detailRequest = null;
            console.error('Failed to load persona detail:', error);
            detailPanel.removeAttribute('aria-busy');
            detailPanel.textContent = '';
            return;
        }
        if (detailRequest !== request) return;
        if (!sourceContainer.isConnected || !sourceContainer.classList.contains('selected')) {
            detailRequest = null;
            return;
        }

        // Generate content dynamically
        const infoSection = generatePersonaDetail(sourceName, ranksByLocale);
        if (!infoSection) {
            detailRequest = null;
            return;
        }

        // Clear previous content
        detailPanel.innerHTML = '';
        detailPanel.className = 'sticky-content page-entrance-part';
        detailPanel.removeAttribute('aria-busy');

        // Append to panel
        detailPanel.appendChild(infoSection);
        if (window.personaSpanishNames) {
            infoSection.querySelectorAll('img[alt]').forEach(img => {
                img.alt = window.I18nService.translateTerm(img.alt);
            });
        }
        const entrance = window.LufelPageEntrance;
        if (entrance && !entrance.finish()) {
            entrance.stagger(detailPanel);
            infoSection.querySelectorAll('[data-page-entrance-stagger]').forEach(part => entrance.stagger(part));
        }

        // Re-bind tooltips and apply formatting (number highlighting)
        if (typeof addTooltips === 'function') {
            try { addTooltips(); } catch (_) { }
        }

        // Manual binding for new tooltip elements (ensure icons are bound even if addTooltips didn't catch them)
        if (typeof bindTooltipElement === 'function') {
            const newTooltips = detailPanel.querySelectorAll('.tooltip-text, .tooltip-icon, [data-tooltip]');
            newTooltips.forEach(bindTooltipElement);
        }
    }


    // ----------------------------------------------------
    // Filter implementation

    // ----------------------------------------------------
    // Filter Implementation (Modal & Tags)
    // ----------------------------------------------------

    const filterModal = document.getElementById('filterModal');
    const filterOpenBtn = document.getElementById('filterOpenBtn');
    const filterCloseBtn = filterModal ? filterModal.querySelector('.filter-close-btn') : null;
    const filterSaveBtn = document.getElementById('filterSaveBtn');
    const filterResetBtn = document.getElementById('filterResetBtn');
    const activeFiltersContainer = document.getElementById('activeFilters');
    const checkboxes = document.querySelectorAll('.filter-options input[type="checkbox"]');
    const filterBackdrop = filterModal ? filterModal.querySelector('.filter-backdrop') : null;

    // 필터 상태 캐싱을 위한 변수들
    let filterCache = {
        elements: new Set(),
        positions: new Set(),
        rarities: new Set(),
        grades: new Set()
    };

    // Modal Events
    if (filterOpenBtn && filterModal) {
        filterOpenBtn.addEventListener('click', () => {
            // Sync checkboxes from Cache
            checkboxes.forEach(cb => {
                const val = cb.value;
                const name = cb.name;
                if (name === 'element') cb.checked = filterCache.elements.has(val);
                else if (name === 'position') cb.checked = filterCache.positions.has(val);
                else if (name === 'rarity') cb.checked = filterCache.rarities.has(parseInt(val));
                else if (name === 'grade') cb.checked = filterCache.grades.has(val);
            });
            filterModal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
        });

        const closeFilter = () => {
            filterModal.classList.add('hidden');
            document.body.style.overflow = '';
        };

        if (filterCloseBtn) filterCloseBtn.addEventListener('click', closeFilter);
        if (filterBackdrop) filterBackdrop.addEventListener('click', closeFilter);

        // Reset (Clear checkboxes locally)
        if (filterResetBtn) {
            filterResetBtn.addEventListener('click', () => {
                checkboxes.forEach(cb => cb.checked = false);
            });
        }

        // Save
        if (filterSaveBtn) {
            filterSaveBtn.addEventListener('click', () => {
                applyFilters();
                closeFilter();
            });
        }
    }

    // Active Tags Renderer
    function renderActiveTags() {
        if (!activeFiltersContainer) return;
        activeFiltersContainer.innerHTML = '';

        const createTag = (text, type, value, iconSrc) => {
            const tag = document.createElement('div');
            tag.className = 'filter-tag';
            let iconHtml = '';
            if (iconSrc) iconHtml = `<img src="${iconSrc}" alt="" onerror="this.style.display='none'">`;

            const textHtml = text ? `<span>${text}</span>` : '';
            tag.innerHTML = `${iconHtml}${textHtml}<button class="filter-tag-close" aria-label="${window.t('common.remove', '제거')}">×</button>`;

            tag.querySelector('.filter-tag-close').addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent bubbling
                // Update Checkbox
                const cb = document.querySelector(`input[name="${type}"][value="${value}"]`);
                if (cb) cb.checked = false;
                // Re-apply
                applyFilters();
            });
            return tag;
        };

        filterCache.elements.forEach(val => {
            const label = window.personaSpanishNames ? I18nService.translateTerm(val) : (window.t ? window.t(`elements.${val}`, val) : val);
            activeFiltersContainer.appendChild(createTag(label, 'element', val, `${window.SITE_BASEURL}/assets/img/persona/속성_${val}.png`));
        });
        filterCache.positions.forEach(val => {
            const positionKey = {
                '지배': 'controller',
                '반항': 'assassin',
                '우월': 'striker',
                '굴복': 'breaker',
                '방위': 'guardian',
                '구원': 'medic'
            }[val];
            const label = window.personaSpanishNames ? I18nService.translateTerm(val) : (window.t && positionKey ? window.t(`positions.${positionKey}`, val) : val);
            activeFiltersContainer.appendChild(createTag(label, 'position', val, `${window.SITE_BASEURL}/assets/img/persona/직업_${val}.png`));
        });
        filterCache.rarities.forEach(val => {
            // Rarity: Show text (e.g. ★5) to distinguish
            activeFiltersContainer.appendChild(createTag(`★${val}`, 'rarity', val, `${window.SITE_BASEURL}/assets/img/persona/star${val}.webp`));
        });
        filterCache.grades.forEach(val => {
            // Grade: Show only icon
            activeFiltersContainer.appendChild(createTag('', 'grade', val, `${window.SITE_BASEURL}/assets/img/persona/persona-grade${val}.webp`));
        });
    }

    // 성능 최적화된 필터 적용 함수
    function applyFilters() {
        if (!containers) return;

        // Read from checkboxes
        filterCache.elements = new Set(Array.from(document.querySelectorAll('input[name="element"]:checked')).map(cb => cb.value));
        filterCache.positions = new Set(Array.from(document.querySelectorAll('input[name="position"]:checked')).map(cb => cb.value));
        filterCache.rarities = new Set(Array.from(document.querySelectorAll('input[name="rarity"]:checked')).map(cb => parseInt(cb.value)));
        filterCache.grades = new Set(Array.from(document.querySelectorAll('input[name="grade"]:checked')).map(cb => cb.value));

        // Update Tags
        renderActiveTags();

        let visibleCount = 0;

        requestAnimationFrame(() => {
            containers.forEach(container => {
                const element = container.dataset.element;
                const position = container.dataset.position;
                const rarity = parseInt(container.dataset.rarity);
                const grade = container.dataset.grade;
                const personaName = container.dataset.name;

                const elementMatch = filterCache.elements.size === 0 || filterCache.elements.has(element);
                const positionMatch = filterCache.positions.size === 0 || filterCache.positions.has(position);
                const rarityMatch = filterCache.rarities.size === 0 || filterCache.rarities.has(rarity);
                const gradeMatch = filterCache.grades.size === 0 || filterCache.grades.has(grade);

                const isVisible = elementMatch && positionMatch && rarityMatch && gradeMatch;

                if (isVisible) {
                    container.classList.remove('persona-card-pending');
                    container.style.position = 'relative';
                    container.style.visibility = 'visible';
                    container.style.height = 'auto';
                    visibleCount++;
                } else {
                    container.style.position = 'absolute';
                    container.style.visibility = 'hidden';
                    container.style.height = '0';
                }
            });

            // 카운트 업데이트
            const countText = window.t('filteredCount', '전체');
            const countUnit = window.t('countUnit', (currentLang === 'kr' ? '개' : ''));
            const countEl = document.getElementById('filteredCount');
            if (countEl) countEl.textContent = `${countText} ${visibleCount}${countUnit}`;
        });
    }

    // Initial Sort & Render
    updateSort('tier');

    window.addEventListener('pagehide', () => window.cancelPersonaBackgroundPreload?.(), { once: true });

    // Sort Event Listener
    document.getElementById('sortSelect').addEventListener('change', (e) => {
        updateSort(e.target.value);
    });

    function updateSort(mode) {
        let newSorted = [];
        const allIds = Object.keys(personaSource);

        if (mode === 'tier') {
            // Tier Order:
            // 1. Defined Order List (Strictly `window.personaOrder`) split into S/A/B/Others
            // 2. Everything else (Non-Order) -> Sorted by Rarity Desc, then Name

            const strictOrderList = (typeof window !== 'undefined' && window.personaOrder) ? window.personaOrder : [];
            const strictOrderSet = new Set(strictOrderList);

            const orderedS = [];
            const orderedA = [];
            const orderedB = [];
            const orderedC = [];
            const orderedOthers = [];
            const nonOrdered = [];

            const processed = new Set();

            // Process Strict Order List
            strictOrderList.forEach(name => {
                if (personaSource[name]) {
                    const tier = String(personaSource[name].tier || '').trim().toUpperCase();
                    if (tier === 'S') {
                        orderedS.push(name);
                        processed.add(name);
                    } else if (tier === 'A') {
                        orderedA.push(name);
                        processed.add(name);
                    } else if (tier === 'B') {
                        orderedB.push(name);
                        processed.add(name);
                    } else if (tier === 'C') {
                        orderedC.push(name);
                        processed.add(name);
                    } else {
                        // No explicit tier (or not S/A/B/C).
                        // Do NOT add to processed.
                        // Treat as Non-Ordered (will be picked up by next loop and sorted by Rarity).
                    }
                }
            });

            // Gather Non-Ordered (anything in source but NOT processed yet)
            allIds.forEach(name => {
                if (!processed.has(name)) {
                    nonOrdered.push(name);
                }
            });

            // Sort Non-Ordered by Rarity Descending
            nonOrdered.sort((a, b) => {
                const starA = parseInt(personaSource[a].star || 0, 10);
                const starB = parseInt(personaSource[b].star || 0, 10);
                if (starA !== starB) return starB - starA;
                return a.localeCompare(b);
            });

            newSorted = [...orderedS, ...orderedA, ...orderedB, ...orderedC, ...orderedOthers, ...nonOrdered];

        } else if (mode === 'rarity') {
            // Rarity Order: Star Descending, then Name
            newSorted = allIds.sort((a, b) => {
                const starA = parseInt(personaSource[a].star || 0, 10);
                const starB = parseInt(personaSource[b].star || 0, 10);
                if (starA !== starB) return starB - starA;
                return a.localeCompare(b);
            });

        } else if (mode === 'name') {
            // Name Order: By current lang name
            newSorted = allIds.sort((a, b) => {
                let nameA = a;
                let nameB = b;
                if (currentLang === 'en') {
                    nameA = window.personaSpanishNames?.[a] || personaSource[a].name_en || a;
                    nameB = window.personaSpanishNames?.[b] || personaSource[b].name_en || b;
                } else if (currentLang === 'jp') {
                    nameA = personaSource[a].name_jp || a;
                    nameB = personaSource[b].name_jp || b;
                } else if (currentLang === 'cn') {
                    nameA = personaSource[a].name_cn || a;
                    nameB = personaSource[b].name_cn || b;
                }
                return nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
            });
        }

        // Re-render
        sortedPersonas = newSorted;
        if (!window.__personaInitialDetailPreloadStarted && typeof window.loadPersonaFile === 'function') {
            window.__personaInitialDetailPreloadStarted = true;
            const firstNames = sortedPersonas.slice(0, 6);
            if (firstNames.length) void window.loadPersonaFile(firstNames[0]).catch(() => {});
            window.LufelPageLifecycle?.afterFirstRender(async () => {
                try {
                    await window.preloadPersonaFiles?.(firstNames.slice(1), false);
                } catch {
                    // A missing file should not stop the remaining preload queue.
                } finally {
                    window.startPersonaBackgroundPreload?.(firstNames);
                }
            });
        }
        renderGeneration++;
        cardsContainer.innerHTML = ''; // Clear existing
        currentIndex = 0;
        renderChunk(renderGeneration);
    }

    // Initialize filtered count logic moved to end of render or handled within renderChunk updates? 
    // Note: renderChunk is async recursive.
    // We need to ensure filteredCount is updated. 
    // Existing renderChunk code updates `filteredCount`. 
    // 완료 시
    if (typeof addTooltips === 'function') {
        if ('requestIdleCallback' in window) requestIdleCallback(addTooltips, { timeout: 200 });
        else setTimeout(addTooltips, 200);
    }

    // Count 업데이트 (Explicitly set at end of render)
    const cText = window.t('filteredCount', '전체');
    const cUnit = window.t('countUnit', (currentLang === 'kr' ? '개' : ''));
    const cEl = document.getElementById('filteredCount');
    if (cEl) cEl.textContent = `${cText} ${sortedPersonas.length}${cUnit}`;

    // auto-select first if not done
    // Check if we haven't auto-selected yet
    const firstCard = document.querySelector('.persona-detail-container');
    if (firstCard && !window.hasInitialAutoSelected) {
        void renderDetailInPanel(firstCard);
        firstCard.classList.add('selected');
        window.hasInitialAutoSelected = true;
    }


} // initializePageContent 함수 종료

// ----------------------------------------------------
// The detail header is recreated when the selected Persona changes.
function setupGlobalSkillLevelSelector() {
    document.getElementById('personaDetailContent').addEventListener('change', (event) => {
        const select = event.target;
        if (!select.matches('.persona-skill-level-select')) return;

        const level = select.value === 'all' ? null : Number(select.value);
        const panel = select.closest('.persona-info-section');
        const descriptions = panel.querySelectorAll('[data-original-text]');
        const animateValues = personaSkillValueAnimation?.prepare(descriptions,
            globalSkillLevel !== null && level !== null && globalSkillLevel !== level);
        globalSkillLevel = level;
        saveSkillLevel(level);
        descriptions.forEach(description => renderPersonaSkillDescription(description, level));
        updatePersonaRankStatus(panel);

        if (typeof addTooltips === 'function') {
            try { addTooltips(); } catch (_) { /* noop */ }
        }
        animateValues?.();
    });
}
