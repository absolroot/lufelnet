// Object Filter Panel - 오브젝트 필터 및 줌 컨트롤

(function() {
    'use strict';

    let objectFilters = {};
    let objectCounts = {}; // 타입별 { total: n, remaining: n, snList: [] }

    window.ObjectFilterPanel = {
        getCurrentLang() {
            if (window.MapsI18n && typeof window.MapsI18n.getCurrentLanguage === 'function') {
                return window.MapsI18n.getCurrentLanguage();
            }
            return 'kr';
        },

        getMapsText(key, fallback = '') {
            const lang = this.getCurrentLang();
            if (window.MapsI18n && typeof window.MapsI18n.getText === 'function') {
                const translated = window.MapsI18n.getText(lang, key);
                if (translated && translated !== key) return translated;
            }

            if (window.MapsI18n && typeof window.MapsI18n.getPack === 'function') {
                const krPack = window.MapsI18n.getPack('kr') || {};
                if (Object.prototype.hasOwnProperty.call(krPack, key)) {
                    return krPack[key];
                }
            }

            return fallback || key;
        },

        getLanguageLabel(langCode) {
            const keyMap = {
                kr: 'languageNameKr',
                en: 'languageNameEn',
                jp: 'languageNameJp',
                cn: 'languageNameCn'
            };
            if (langCode === 'es') return 'Español (beta)';
            const key = keyMap[langCode] || '';
            if (!key) return langCode || '';
            const fallback = langCode === 'cn' ? '中文(Beta)' : langCode;
            return this.getMapsText(key, fallback);
        },

        // 비대화형 아이콘인지 확인
        isNonInteractiveIcon(imageName) {
            if (window.MapsCore && window.MapsCore.isNonInteractiveIcon) {
                return window.MapsCore.isNonInteractiveIcon(imageName);
            }
            return false;
        },

        // 개수를 세야 할 아이콘인지 확인 (화이트리스트 방식)
        isCountableIcon(imageName) {
            // non-interactive-icons.json에서 have_to_count_icons 배열 가져오기
            if (window.nonInteractiveIconsData && window.nonInteractiveIconsData.have_to_count_icons) {
                return window.nonInteractiveIconsData.have_to_count_icons.includes(imageName);
            }
            return false;
        },

        normalizeObjectType(imageName) {
            if (!imageName) return '';

            let type = imageName;
            if (type.startsWith('yishijie-icon-')) {
                type = type.replace('yishijie-icon-', '');
            }
            if (type.startsWith('yishijie-')) {
                type = type.replace('yishijie-', '');
            }
            if (type.endsWith('.png')) {
                type = type.replace('.png', '');
            }

            // 특수 케이스: jinzhi2를 jinzhi로 통일 (같은 이미지)
            if (type === 'jinzhi2') {
                type = 'jinzhi';
            }

            return type;
        },

        buildFilterIconCandidates(type, imageName, iconPath) {
            const candidates = [];
            const seen = new Set();

            const addCandidate = (fileName) => {
                if (!fileName) return;
                const candidate = window.MapsCore?.getObjectImagePath(fileName) || `${iconPath}${fileName}`;
                if (!seen.has(candidate)) {
                    seen.add(candidate);
                    candidates.push(candidate);
                }
            };

            addCandidate(imageName);
            if (type) {
                addCandidate(`yishijie-icon-${type}.png`);
                addCandidate(`yishijie-${type}.png`);
            }


            return candidates;
        },

        // 필터 UI 업데이트
        updateFilterUI(objects) {
            const container = document.getElementById('filter-container');
            if (!container) return;

            container.innerHTML = '';
            const caption = document.getElementById('map-filter-label');
            if (caption) caption.hidden = true;

            // 영어/일본어 사용자에게 안내 메시지 표시 - language-selector 뒤로 이동

            // 먼저 유효한 오브젝트만 필터링 (null이 아닌 것만)
            const validObjects = objects.filter(obj => obj && obj.image);
            
            // 타입별 오브젝트 수집 (비대화형 아이콘도 포함)
            const objectsByType = {};
            const representativeImages = {};
            const nonInteractiveTypes = new Set(); // 비대화형 타입 추적

            validObjects.forEach(obj => {
                if (!obj || !obj.image) return;

                // 비대화형 아이콘 여부 확인
                const isNonInteractive = this.isNonInteractiveIcon(obj.image);
                const isCountable = this.isCountableIcon(obj.image);

                // 오브젝트 타입 추출
                const type = this.normalizeObjectType(obj.image);

                if (type) {
                    if (!objectsByType[type]) {
                        objectsByType[type] = [];
                    }
                    if (!representativeImages[type]) {
                        representativeImages[type] = obj.image;
                    }
                    // sn이 있고 카운트해야 할 아이콘인 경우에만 저장 (화이트리스트 방식)
                    if (obj.sn && !isNonInteractive && isCountable) {
                        objectsByType[type].push(obj.sn);
                    }
                    // 비대화형 타입 기록
                    if (isNonInteractive) {
                        nonInteractiveTypes.add(type);
                    }
                }
            });

            // 타입별 개수 계산
            objectFilters = {};
            objectCounts = {};

            // 유효한 타입만 순회
            Object.keys(objectsByType).forEach(type => {
                objectFilters[type] = true;
                const snList = objectsByType[type];
                const total = snList.length;
                const isNonInteractive = nonInteractiveTypes.has(type);

                // 카운트해야 할 아이콘인지 확인 (화이트리스트 방식)
                const representativeImage = representativeImages[type] || '';
                const isCountable = representativeImage ? this.isCountableIcon(representativeImage) : false;

                // 비대화형이 아니고 카운트해야 할 아이콘인 경우에만 클릭 상태 계산
                let clicked = 0;
                if (!isNonInteractive && isCountable && window.ObjectClickHandler) {
                    snList.forEach(sn => {
                        if (window.ObjectClickHandler.getObjectClickedState(sn)) {
                            clicked++;
                        }
                    });
                }

                objectCounts[type] = {
                    total: total,
                    remaining: total - clicked,
                    snList: snList,
                    isNonInteractive: isNonInteractive,
                    isCountable: isCountable
                };
            });

            const ICON_PATH = window.MapsCore ? window.MapsCore.getPaths().ICON_PATH : '';

            // 유효한 타입만 순회하여 필터 아이템 생성
            // 숫자가 있는 타입과 없는 타입으로 분리하여 정렬
            const allTypes = Object.keys(objectsByType);
            const typesWithCount = [];
            const typesWithoutCount = [];
            
            allTypes.forEach(type => {
                const countInfo = objectCounts[type];
                const hasCount = !countInfo.isNonInteractive && countInfo.isCountable && countInfo.total > 0;

                if (hasCount) {
                    typesWithCount.push(type);
                } else {
                    typesWithoutCount.push(type);
                }
            });
            
            // 각 그룹 내에서 알파벳 순으로 정렬
            typesWithCount.sort();
            typesWithoutCount.sort();
            
            // 숫자가 있는 타입을 먼저, 그 다음 숫자가 없는 타입
            const sortedTypes = [...typesWithCount, ...typesWithoutCount];
            
            // 오브젝트가 없을 경우 haoyou-none.png 이미지 표시
            if (sortedTypes.length === 0) {
                const BASE_URL = typeof window.BASE_URL !== 'undefined' ? window.BASE_URL : '';
                function normalizePath(base, path) {
                    const cleanBase = base.replace(/\/+$/, '');
                    const cleanPath = path.replace(/^\/+/, '');
                    return cleanBase ? `${cleanBase}/${cleanPath}` : `/${cleanPath}`;
                }
                const noneImagePath = normalizePath(BASE_URL, 'apps/maps/haoyou-none.png');
                
                const filterItem = document.createElement('div');
                filterItem.className = 'filter-item';
                filterItem.style.paddingBottom = '8px';
                filterItem.style.cursor = 'default';
                filterItem.style.pointerEvents = 'none';

                // 아이콘 이미지
                const icon = document.createElement('img');
                icon.className = 'filter-icon';
                icon.src = noneImagePath;
                icon.alt = ({ kr: '오브젝트 없음', en: 'No objects', jp: 'オブジェクトなし', cn: '没有物件', es: 'Sin objetos' })[this.getCurrentLang()] || 'No objects';

                filterItem.appendChild(icon);
                container.appendChild(filterItem);
            } else {
                sortedTypes.forEach(type => {
                    const filterItem = document.createElement('button');
                    filterItem.type = 'button';
                    filterItem.className = 'filter-item';
                    const label = window.mapObjectLabels?.[type] || type;
                    filterItem.title = label;
                    filterItem.setAttribute('aria-label', label);
                    filterItem.setAttribute('aria-pressed', 'true');
                    const showLabel = () => {
                        if (!caption) return;
                        caption.textContent = label;
                        caption.hidden = false;
                    };
                    filterItem.addEventListener('pointerenter', showLabel);
                    filterItem.addEventListener('focus', showLabel);
                    filterItem.dataset.type = type;
                    filterItem.dataset.checked = 'true';

                    const countInfo = objectCounts[type];
                    const isNonInteractive = countInfo.isNonInteractive;
                    const isCountable = countInfo.isCountable;

                    // 비대화형이거나 카운트하지 않는 아이콘은 padding-bottom 없이
                    if (isNonInteractive || !isCountable) {
                        filterItem.style.paddingBottom = '8px';
                    }

                    // 아이콘 이미지 (yishijie-icon- 또는 yishijie- 접두사 시도)
                    const icon = document.createElement('img');
                    icon.className = 'filter-icon';
                    icon.alt = '';
                    const representativeImage = representativeImages[type] || '';
                    const portraitColor = window.MapsCore?.getPortraitColor(representativeImage);
                    if (portraitColor != null) {
                        icon.style.backgroundColor = `#${portraitColor.toString(16).padStart(6, '0')}`;
                        icon.style.borderRadius = '4px';
                    }
                    const iconCandidates = this.buildFilterIconCandidates(type, representativeImage, ICON_PATH);
                    let iconCandidateIndex = 0;

                    const tryNextIcon = () => {
                        if (iconCandidateIndex >= iconCandidates.length) {
                            icon.style.display = 'none';
                            return;
                        }
                        icon.src = iconCandidates[iconCandidateIndex++];
                    };
                    icon.onerror = tryNextIcon;
                    tryNextIcon();

                    // 체크 표시 SVG (우측 상단 라벨 형식)
                    const checkMark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                    checkMark.setAttribute('class', 'filter-checkmark');
                    checkMark.setAttribute('viewBox', '0 0 24 24');
                    checkMark.setAttribute('width', '12');
                    checkMark.setAttribute('height', '12');
                    checkMark.style.display = 'flex';

                    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                    path.setAttribute('d', 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z');
                    path.setAttribute('fill', '#ffffff');
                    checkMark.appendChild(path);

                    // 클릭 이벤트
                    filterItem.addEventListener('click', () => {
                        const isChecked = filterItem.dataset.checked === 'true';
                        filterItem.dataset.checked = String(!isChecked);
                        filterItem.setAttribute('aria-pressed', String(!isChecked));
                        showLabel();
                        checkMark.style.display = isChecked ? 'none' : 'flex';
                        objectFilters[type] = !isChecked;
                        this.updateObjectVisibility();
                    });

                    filterItem.appendChild(icon);
                    filterItem.appendChild(checkMark);

                    // 개수 표시 (비대화형이거나 카운트하지 않는 아이콘은 개수 표시 안 함)
                    if (!isNonInteractive && isCountable && countInfo.total > 0) {
                        const countDiv = document.createElement('div');
                        countDiv.className = 'filter-count';
                        countDiv.dataset.type = type;
                        const collected = countInfo.total - countInfo.remaining;
                        if (collected === countInfo.total) {
                            countDiv.classList.add('all-collected');
                        }
                        countDiv.innerHTML = `<span class="collected">${collected}</span>/${countInfo.total}`;
                        filterItem.appendChild(countDiv);
                    }

                    container.appendChild(filterItem);
                });
            }

            // 맵 진행도 표시 UI 추가
            this.updateProgressBar();
        },

        // 맵 진행도 프로그레스 바 업데이트
        updateProgressBar() {
            // 진행도 계산 (카운트 가능한 아이콘만)
            let totalCountable = 0;
            let collectedCountable = 0;

            Object.keys(objectCounts).forEach(type => {
                const countInfo = objectCounts[type];
                if (!countInfo.isNonInteractive && countInfo.isCountable && countInfo.total > 0) {
                    totalCountable += countInfo.total;
                    collectedCountable += (countInfo.total - countInfo.remaining);
                }
            });

            // 진행도 컨테이너 찾기 또는 생성
            let progressContainer = document.getElementById('map-progress-container');
            const filterContainer = document.getElementById('filter-container');

            if (!filterContainer) return;

            if (!progressContainer) {
                progressContainer = document.createElement('div');
                progressContainer.id = 'map-progress-container';
                progressContainer.className = 'map-progress-container';
                // filter-container 바로 다음에 삽입
                filterContainer.parentNode.insertBefore(progressContainer, filterContainer.nextSibling);
            }

            // 카운트할 아이콘이 없으면 숨김
            if (totalCountable === 0) {
                progressContainer.style.display = 'none';
                return;
            }

            progressContainer.style.display = 'block';

            const percentage = Math.round((collectedCountable / totalCountable) * 100);
            const isComplete = collectedCountable === totalCountable;

            const progressLabel = this.getMapsText('progressLabel', '진행도');

            progressContainer.innerHTML = `
                <div class="progress-label">
                    <span class="progress-title">${progressLabel}</span>
                    <span class="progress-text ${isComplete ? 'complete' : ''}">${collectedCountable}/${totalCountable}</span>
                </div>
                <div class="progress-bar-container">
                    <div class="progress-bar ${isComplete ? 'complete' : ''}" style="width: ${percentage}%"></div>
                </div>
            `;
        },

        // 특정 타입의 개수 업데이트 (오브젝트 클릭 시 호출)
        updateTypeCount(type, sn, isClicked) {
            if (!objectCounts[type]) return;

            // remaining 업데이트
            if (isClicked) {
                objectCounts[type].remaining = Math.max(0, objectCounts[type].remaining - 1);
            } else {
                objectCounts[type].remaining = Math.min(objectCounts[type].total, objectCounts[type].remaining + 1);
            }

            // UI 업데이트
            const countDiv = document.querySelector(`.filter-count[data-type="${type}"]`);
            if (countDiv) {
                const countInfo = objectCounts[type];
                const collected = countInfo.total - countInfo.remaining;
                countDiv.innerHTML = `<span class="collected">${collected}</span>/${countInfo.total}`;

                if (collected === countInfo.total) {
                    countDiv.classList.add('all-collected');
                } else {
                    countDiv.classList.remove('all-collected');
                }
            }

            // 진행도 바 업데이트
            this.updateProgressBar();
        },

        // SN으로 타입 찾기
        getTypeBySnFromSprites(sn) {
            if (!window.MapsCore) return null;
            const sprites = window.MapsCore.getObjectSprites();
            for (const sprite of sprites) {
                if (sprite.objectSn === sn) {
                    return sprite.objectType;
                }
            }
            return null;
        },

        // 오브젝트 가시성 업데이트
        updateObjectVisibility() {
            if (!window.MapsCore) return;
            const objectSprites = window.MapsCore.getObjectSprites();
            objectSprites.forEach(sprite => {
                const type = sprite.objectType;
                sprite.visible = objectFilters[type] !== false;
            });
            window.MapsCore.requestRender();
        },

        // 줌 컨트롤 초기화
        initZoomControls() {
            const zoomIn = document.getElementById('zoom-in');
            const zoomOut = document.getElementById('zoom-out');
            const zoomReset = document.getElementById('zoom-reset');

            if (zoomIn) {
                zoomIn.addEventListener('click', () => {
                    if (window.MapsCore) {
                        window.MapsCore.zoomAtPoint(
                            window.innerWidth / 2,
                            window.innerHeight / 2,
                            1.2
                        );
                    }
                });
            }

            if (zoomOut) {
                zoomOut.addEventListener('click', () => {
                    if (window.MapsCore) {
                        window.MapsCore.zoomAtPoint(
                            window.innerWidth / 2,
                            window.innerHeight / 2,
                            0.8
                        );
                    }
                });
            }

            if (zoomReset) {
                zoomReset.addEventListener('click', () => {
                    if (window.MapsCore) {
                        window.MapsCore.setZoomLevel(1);
                        const mapContainer = window.MapsCore.getMapContainer();
                        if (mapContainer) {
                            mapContainer.scale.set(1);
                        }
                        const currentMapData = window.MapsCore.getCurrentMapData();
                        if (currentMapData) {
                            window.MapsCore.centerMap(currentMapData.map_size);
                        }
                    }
                });
            }
        },

        // UI 번역
        translateUI() {
            const objectFilterTitle = document.getElementById('object-filter-title');
            if (objectFilterTitle) {
                objectFilterTitle.textContent = this.getMapsText('objectFilter', '오브젝트 필터');
            }
            
            const selectAllText = document.getElementById('select-all-text');
            if (selectAllText) {
                selectAllText.textContent = this.getMapsText('selectAll', '전체 선택');
            }
            
            const resetFilterText = document.getElementById('reset-filter-text');
            if (resetFilterText) {
                resetFilterText.textContent = this.getMapsText('resetFilter', '초기화');
            }
            
            const zoomLabel = document.querySelector('#object-filter-panel .control-group label');
            if (zoomLabel) {
                zoomLabel.textContent = this.getMapsText('zoom', '줌');
            }
            
            const resetBtn = document.getElementById('zoom-reset');
            if (resetBtn) {
                resetBtn.textContent = this.getMapsText('reset', '리셋');
            }
            
            const moveText = document.getElementById('move-text');
            if (moveText) {
                moveText.textContent = this.getMapsText('moveControl', '드래그 / WASD / 방향키: 이동');
            }

            const zoomText = document.getElementById('zoom-text');
            if (zoomText) {
                zoomText.textContent = this.getMapsText('zoomControl', '휠 / +/-: 줌');
            }

            // 백업/복원 UI 번역
            const backupRestoreTitle = document.getElementById('backup-restore-title');
            if (backupRestoreTitle) {
                backupRestoreTitle.textContent = this.getMapsText('dataManagement', '데이터 관리');
            }

            const backupBtnText = document.getElementById('backup-btn-text');
            if (backupBtnText) {
                backupBtnText.textContent = this.getMapsText('backup', '백업');
            }

            const restoreBtnText = document.getElementById('restore-btn-text');
            if (restoreBtnText) {
                restoreBtnText.textContent = this.getMapsText('restore', '복원');
            }

            const backupBtn = document.getElementById('backup-btn');
            if (backupBtn) {
                backupBtn.title = this.getMapsText('backupTooltip', '수집 데이터 백업');
            }

            const restoreBtn = document.getElementById('restore-btn');
            if (restoreBtn) {
                restoreBtn.title = this.getMapsText('restoreTooltip', '수집 데이터 복원');
            }
        },

        // 언어 선택기 초기화
        initLanguageSelector() {
            const BASE_URL = typeof window.BASE_URL !== 'undefined' ? window.BASE_URL : '';
            const currentLang = this.getCurrentLang();
            
            const selectedOption = document.querySelector('#object-filter-panel .selected-option');
            const optionsContainer = document.querySelector('#object-filter-panel .options-container');
            const options = document.querySelectorAll('#object-filter-panel .option');
            
            if (!selectedOption || !optionsContainer) return;
            
            // 현재 언어에 맞게 선택된 옵션 업데이트
            const flagImg = selectedOption.querySelector('.flag-icon');
            const flagSpan = selectedOption.querySelector('span');
            
            if (flagImg) {
                flagImg.src = `${BASE_URL}/assets/img/flags/${currentLang}.png`;
                flagImg.alt = '';
            }
            if (flagSpan) {
                flagSpan.textContent = this.getLanguageLabel(currentLang);
            }
            
            // 옵션들의 플래그 이미지 설정
            options.forEach(option => {
                const lang = option.getAttribute('data-value');
                const optionFlagImg = option.querySelector('.flag-icon');
                if (optionFlagImg && lang) {
                    optionFlagImg.src = `${BASE_URL}/assets/img/flags/${lang}.png`;
                    optionFlagImg.alt = '';
                }

                const optionLabel = option.querySelector('span');
                if (optionLabel && lang) {
                    optionLabel.textContent = this.getLanguageLabel(lang);
                }
                
                // 현재 선택된 언어 표시
                if (lang === currentLang) {
                    option.classList.add('selected');
                } else {
                    option.classList.remove('selected');
                }
            });
            
            // 선택된 옵션 클릭 시 드롭다운 토글
            if (!selectedOption.hasAttribute('data-event-bound')) {
                selectedOption.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    selectedOption.setAttribute('aria-expanded', String(optionsContainer.classList.toggle('active')));
                });
                selectedOption.setAttribute('data-event-bound', 'true');
            }
            
            // 옵션 클릭 시 언어 변경
            options.forEach(option => {
                if (!option.hasAttribute('data-event-bound')) {
                    option.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.stopImmediatePropagation();
                        
                        const lang = option.getAttribute('data-value');
                        if (lang) {
                            this.selectLanguage(lang);
                        }
                    });
                    option.setAttribute('data-event-bound', 'true');
                }
            });
            
            // 영어/일본어 사용자에게 안내 메시지 표시 (language-selector 뒤에 추가)
            if (currentLang === 'en' || currentLang === 'jp' || currentLang === 'cn' || currentLang === 'es') {
                const noticeText = this.getMapsText('localizationNotice', '');
                if (noticeText) {
                    const prevNotice = document.querySelector('#object-filter-panel .localization-notice');
                    if (prevNotice) prevNotice.remove();
                    const notice = document.createElement('div');
                    notice.className = 'localization-notice';
                    notice.textContent = noticeText;
                    
                    // language-selector-container 뒤에 공지 추가
                    const langSelectorContainer = document.querySelector('#object-filter-panel .language-selector-container');
                    if (langSelectorContainer) {
                        langSelectorContainer.parentNode.insertBefore(notice, langSelectorContainer.nextSibling);
                    }
                }
            } else {
                const prevNotice = document.querySelector('#object-filter-panel .localization-notice');
                if (prevNotice) prevNotice.remove();
            }
        },
        
        // 언어 선택 함수
        selectLanguage(lang) {
            const optionsContainer = document.querySelector('#object-filter-panel .options-container');
            if (optionsContainer) {
                optionsContainer.classList.remove('active');
            }

            const dataLanguage = lang === 'es' ? 'en' : lang;
            localStorage.setItem('preferredDisplayLanguage', lang);
            localStorage.setItem('preferredLanguage', dataLanguage);
            localStorage.setItem('preferred_language', dataLanguage);

            const currentUrl = new URL(window.location.href);
            const params = new URLSearchParams(currentUrl.search);
            params.delete('lang');
            params.delete('v');

            let nextPath = currentUrl.pathname;
            const langPrefixMatch = nextPath.match(/^\/(kr|en|jp|cn|es)(\/.*)?$/i);
            if (langPrefixMatch) {
                const restPath = langPrefixMatch[2] || '/';
                nextPath = `/${lang}${restPath}`;
            } else if (nextPath === '/') {
                nextPath = `/${lang}/`;
            } else {
                nextPath = `/${lang}${nextPath}`;
            }

            const query = params.toString();
            const hash = currentUrl.hash || '';
            window.location.href = `${nextPath}${query ? `?${query}` : ''}${hash}`;
        },

        // ?꾩껜 ?좏깮
        selectAll() {
            const filterItems = document.querySelectorAll('.filter-item[data-type]');
            filterItems.forEach(item => {
                item.dataset.checked = 'true';
                item.setAttribute('aria-pressed', 'true');
                const checkMark = item.querySelector('.filter-checkmark');
                if (checkMark) {
                    checkMark.style.display = 'flex';
                }
                const type = item.dataset.type;
                objectFilters[type] = true;
            });
            this.updateObjectVisibility();
        },

        // 필터 초기화
        resetFilters() {
            const filterItems = document.querySelectorAll('.filter-item[data-type]');
            filterItems.forEach(item => {
                item.dataset.checked = 'false';
                item.setAttribute('aria-pressed', 'false');
                const checkMark = item.querySelector('.filter-checkmark');
                if (checkMark) {
                    checkMark.style.display = 'none';
                }
                const type = item.dataset.type;
                objectFilters[type] = false;
            });
            this.updateObjectVisibility();
        },

        // 필터 컨트롤 버튼 초기화
        initFilterControls() {
            const selectAllBtn = document.getElementById('select-all-btn');
            const resetBtn = document.getElementById('reset-filter-btn');

            if (selectAllBtn) {
                selectAllBtn.addEventListener('click', () => {
                    this.selectAll();
                });
            }

            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    this.resetFilters();
                });
            }
        },

        // 모바일 감지
        isMobile() {
            return window.innerWidth <= 1200;
        },

        // 모바일 바텀시트 초기화
        initMobileBottomsheet() {
            const panel = document.getElementById('object-filter-panel');
            const filterBtn = document.getElementById('mobile-filter-btn');
            const overlay = document.getElementById('mobile-overlay');

            if (!panel || !filterBtn) return;

            // 바텀시트 헤더 추가 (한 번만)
            if (!panel.querySelector('.bottomsheet-header')) {
                const header = document.createElement('div');
                header.className = 'bottomsheet-header';
                header.innerHTML = `
                    <div class="bottomsheet-handle"></div>
                    <div class="bottomsheet-title" id="filter-panel-title">오브젝트 필터</div>
                `;

                const closeBtn = document.createElement('button');
                closeBtn.className = 'bottomsheet-close';
                closeBtn.setAttribute('aria-label', window.MapsI18n.getCloseLabel());
                closeBtn.innerHTML = '&times;';
                closeBtn.addEventListener('click', () => this.closeMobilePanel());

                panel.insertBefore(header, panel.firstChild);
                panel.appendChild(closeBtn);
            }

            // 모바일 여부에 따라 클래스 토글 (뷰포트 크기만으로 판단 - iPad 등 태블릿 대응)
            const isMobileWidth = window.innerWidth <= 1200;
            if (isMobileWidth) {
                panel.classList.add('mobile-bottomsheet');
            } else {
                panel.classList.remove('mobile-bottomsheet', 'open');
            }

            // 필터 버튼 클릭 이벤트
            if (!filterBtn.dataset.eventBound) {
                filterBtn.addEventListener('click', () => {
                    this.toggleMobilePanel();
                });
                filterBtn.dataset.eventBound = 'true';
            }

            // 리사이즈 이벤트 (뷰포트 크기만 체크 - user agent 무시)
            if (!this._resizeHandler) {
                this._resizeHandler = () => {
                    const panel = document.getElementById('object-filter-panel');
                    if (!panel) return;

                    // 리사이즈 시에는 뷰포트 크기만으로 판단 (device mode에서도 정상 동작)
                    const isMobileWidth = window.innerWidth <= 1200;
                    if (isMobileWidth) {
                        panel.classList.add('mobile-bottomsheet');
                    } else {
                        panel.classList.remove('mobile-bottomsheet', 'open');
                        const overlay = document.getElementById('mobile-overlay');
                        if (overlay) overlay.classList.remove('active');
                        const filterBtn = document.getElementById('mobile-filter-btn');
                        if (filterBtn) filterBtn.classList.remove('active');
                    }
                };
                window.addEventListener('resize', this._resizeHandler);
            }
        },

        // 모바일 패널 토글
        toggleMobilePanel() {
            const panel = document.getElementById('object-filter-panel');
            const filterBtn = document.getElementById('mobile-filter-btn');
            const overlay = document.getElementById('mobile-overlay');

            if (!panel) return;

            const isOpen = panel.classList.contains('open');

            if (isOpen) {
                this.closeMobilePanel();
            } else {
                // 다른 패널 닫기
                if (window.MapSelectPanel) {
                    window.MapSelectPanel.closeMobilePanel();
                }

                panel.classList.add('open');
                if (filterBtn) filterBtn.classList.add('active');
                if (overlay) overlay.classList.add('active');
            }
        },

        // 모바일 패널 닫기
        closeMobilePanel() {
            const panel = document.getElementById('object-filter-panel');
            const filterBtn = document.getElementById('mobile-filter-btn');
            const overlay = document.getElementById('mobile-overlay');

            if (panel) panel.classList.remove('open');
            if (filterBtn) filterBtn.classList.remove('active');

            // 맵 패널도 닫혀있으면 오버레이 숨김
            const mapPanel = document.getElementById('map-select-panel');
            if (mapPanel && !mapPanel.classList.contains('open')) {
                if (overlay) overlay.classList.remove('active');
            }
        },

        // 모바일 UI 번역
        translateMobileUI() {
            const filterPanelTitle = document.getElementById('filter-panel-title');
            if (filterPanelTitle) {
                filterPanelTitle.textContent = this.getMapsText('objectFilter', '오브젝트 필터');
            }

            const filterBtnSpan = document.querySelector('#mobile-filter-btn span');
            if (filterBtnSpan) {
                filterBtnSpan.textContent = this.getMapsText('filter', '필터');
            }

            const mobileFilterBtn = document.getElementById('mobile-filter-btn');
            if (mobileFilterBtn) {
                mobileFilterBtn.setAttribute('aria-label', this.getMapsText('objectFilter', '오브젝트 필터'));
            }
        },

        // 로고 컨테이너 초기화
        initLogoContainer() {
            const BASE_URL = typeof window.BASE_URL !== 'undefined' ? window.BASE_URL : '';
            const currentLang = window.MapsI18n ? window.MapsI18n.getCurrentLanguage() : 'kr';

            // PC 로고 컨테이너 초기화
            const logoContainer = document.querySelector('.maps-logo-container');
            if (logoContainer) {
                // 로고 이미지 설정
                logoContainer.innerHTML = `
                    <img src="${BASE_URL}/assets/img/logo/lufel.webp" alt="logo" />
                    <img src="${BASE_URL}/assets/img/logo/lufelnet.png" alt="logo-text" />
                `;

                // 클릭 이벤트 처리 (한 번만 바인딩)
                if (!logoContainer.hasAttribute('data-event-bound')) {
                    logoContainer.addEventListener('click', () => {
                        window.location.href = `${BASE_URL}/${currentLang}/`;
                    });
                    logoContainer.setAttribute('data-event-bound', 'true');
                }
            }

            // 모바일 브레드크럼 내 로고 초기화
            const mobileBreadcrumbLogo = document.querySelector('.mobile-breadcrumb-logo');
            if (mobileBreadcrumbLogo) {
                // 로고 이미지 설정
                mobileBreadcrumbLogo.innerHTML = `
                    <img src="${BASE_URL}/assets/img/logo/lufel.webp" alt="logo" />
                    <img src="${BASE_URL}/assets/img/logo/lufelnet.png" alt="logo-text" />
                `;

                // 클릭 이벤트 처리 (한 번만 바인딩)
                if (!mobileBreadcrumbLogo.hasAttribute('data-event-bound')) {
                    mobileBreadcrumbLogo.addEventListener('click', () => {
                        window.location.href = `${BASE_URL}/${currentLang}/`;
                    });
                    mobileBreadcrumbLogo.setAttribute('data-event-bound', 'true');
                }
            }
        },

        // 초기화
        init() {
            this.initLogoContainer();
            this.initZoomControls();
            this.initFilterControls();
            this.translateUI();
            this.initLanguageSelector();
            this.initMobileBottomsheet();
            this.translateMobileUI();
            this.initRandomPolygon();
            this.initBackupRestore();
        },

        // 랜덤 폴리곤 초기화
        initRandomPolygon() {
            const panel = document.getElementById('object-filter-panel');
            if (!panel) return;

            // 랜덤 CSS 변수 설정 (-1% ~ +1% 범위)
            const randomValues = {};
            for (let i = 1; i <= 4; i++) {
                randomValues[`--random-x-${i}`] = (Math.random() * 2 - 1) + '%';
                randomValues[`--random-y-${i}`] = (Math.random() * 2 - 1) + '%';
            }

            // CSS 변수 적용
            Object.entries(randomValues).forEach(([key, value]) => {
                panel.style.setProperty(key, value);
            });
        },

        // 모바일 환경 감지
        isMobile() {
            return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
                || window.innerWidth <= 1200;
        },

        // 백업/복원 UI 초기화 (PC 전용)
        initBackupRestore() {
            // 모바일에서는 비활성화
            if (this.isMobile()) return;

            const panel = document.getElementById('object-filter-panel');
            if (!panel) return;

            const dataManagementText = this.getMapsText('dataManagement', '데이터 관리');
            const backupText = this.getMapsText('backup', '백업');
            const restoreText = this.getMapsText('restore', '복원');
            const backupTooltip = this.getMapsText('backupTooltip', '수집 데이터 백업');
            const restoreTooltip = this.getMapsText('restoreTooltip', '수집 데이터 복원');

            // 백업/복원 컨테이너 생성
            const container = document.createElement('div');
            container.className = 'backup-restore-container';
            container.innerHTML = `
                <div class="backup-restore-title" id="backup-restore-title">${dataManagementText}</div>
                <div class="backup-restore-buttons">
                    <button class="backup-btn" id="backup-btn" title="${backupTooltip}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"></path>
                            <polyline points="7 10 12 15 17 10"></polyline>
                            <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                        <span id="backup-btn-text">${backupText}</span>
                    </button>
                    <button class="restore-btn" id="restore-btn" title="${restoreTooltip}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"></path>
                            <polyline points="17 8 12 3 7 8"></polyline>
                            <line x1="12" y1="3" x2="12" y2="15"></line>
                        </svg>
                        <span id="restore-btn-text">${restoreText}</span>
                    </button>
                </div>
                <input type="file" id="restore-file-input" accept=".json" style="display: none;">
            `;

            // 언어 선택기 앞에 삽입
            const langSelector = panel.querySelector('.language-selector-container');
            if (langSelector) {
                panel.insertBefore(container, langSelector);
            } else {
                panel.appendChild(container);
            }

            // 이벤트 리스너 등록
            document.getElementById('backup-btn').addEventListener('click', () => this.exportData());
            document.getElementById('restore-btn').addEventListener('click', () => {
                document.getElementById('restore-file-input').click();
            });
            document.getElementById('restore-file-input').addEventListener('change', (e) => this.importData(e));
        },

        // 데이터 내보내기 (백업)
        exportData() {
            try {
                const exportData = {
                    version: 1,
                    exportDate: new Date().toISOString(),
                    clickedObjects: {},
                    mapPositions: {}
                };

                // 클릭 상태 데이터
                const clickedObjects = localStorage.getItem('clickedObjects');
                if (clickedObjects) {
                    exportData.clickedObjects = JSON.parse(clickedObjects);
                }

                // 맵 위치 데이터
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('map_position_')) {
                        const mapId = key.replace('map_position_', '');
                        try {
                            exportData.mapPositions[mapId] = JSON.parse(localStorage.getItem(key));
                        } catch (e) {}
                    }
                }

                // JSON 파일 다운로드
                const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `p5x-maps-backup-${new Date().toISOString().slice(0, 10)}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);

                // 성공 메시지
                this.showBackupMessage('success');
            } catch (e) {
                console.error('백업 실패:', e);
                this.showBackupMessage('error');
            }
        },

        // 데이터 가져오기 (복원)
        importData(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const importData = JSON.parse(e.target.result);

                    // 버전 확인
                    if (!importData.version || importData.version > 1) {
                        throw new Error('지원하지 않는 백업 파일 버전');
                    }

                    // 클릭 상태 복원
                    if (importData.clickedObjects && typeof importData.clickedObjects === 'object') {
                        localStorage.setItem('clickedObjects', JSON.stringify(importData.clickedObjects));
                    }

                    // 맵 위치 복원
                    if (importData.mapPositions && typeof importData.mapPositions === 'object') {
                        Object.entries(importData.mapPositions).forEach(([mapId, posData]) => {
                            localStorage.setItem(`map_position_${mapId}`, JSON.stringify(posData));
                        });
                    }

                    // 성공 메시지 및 페이지 새로고침
                    this.showBackupMessage('restore-success');
                    setTimeout(() => {
                        window.location.reload();
                    }, 1500);
                } catch (err) {
                    console.error('복원 실패:', err);
                    this.showBackupMessage('restore-error');
                }
            };
            reader.readAsText(file);

            // 파일 입력 초기화
            event.target.value = '';
        },

        // 백업/복원 메시지 표시
        showBackupMessage(type) {
            const messageKeyMap = {
                success: 'backupMessageSuccess',
                error: 'backupMessageError',
                'restore-success': 'backupMessageRestoreSuccess',
                'restore-error': 'backupMessageRestoreError'
            };
            const messageKey = messageKeyMap[type] || 'backupMessageError';
            const message = this.getMapsText(messageKey, messageKey);
            const isError = type.includes('error');

            // 토스트 메시지 생성
            const toast = document.createElement('div');
            toast.className = 'backup-toast';
            toast.style.cssText = `
                position: fixed;
                bottom: 100px;
                left: 50%;
                transform: translateX(-50%);
                background: ${isError ? '#730000' : '#1a1a1a'};
                color: #fff;
                padding: 12px 24px;
                border-radius: 8px;
                border: 1px solid ${isError ? '#a00' : '#333'};
                z-index: 10000;
                font-size: 14px;
                animation: fadeInUp 0.3s ease;
            `;
            toast.textContent = message;
            document.body.appendChild(toast);

            // 3초 후 제거
            setTimeout(() => {
                toast.style.animation = 'fadeOutDown 0.3s ease';
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        }
    };
})();
