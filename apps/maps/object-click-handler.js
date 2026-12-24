// Object Click Handler - 오브젝트 클릭 및 획득 상태 관리

(function() {
    'use strict';

    // 적합성 아이콘 스타일 추가 (bosses.js와 완전히 일치)
    const style = document.createElement('style');
    style.textContent = `
        .elements-line { position: relative; display:inline-block; height: 40px; }
        .elements-line img.elements-sprite { height: 32px; display:block; }
        .el-mark { position:absolute; top: 24px; transform: translateX(-50%) skew(0deg); font-style: italic; font-weight:900; font-size:14px; color:#bbb; text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 2px #000; }
        .el-mark.short { font-size:12px; }
        .el-mark.weak { color:#fff; }
    `;
    document.head.appendChild(style);

    window.ObjectClickHandler = {
        // 개수 세지 않을 아이콘인지 확인
        isNonCountableIcon(imageName) {
            if (window.nonInteractiveIconsData && window.nonInteractiveIconsData.non_countable_icons) {
                return window.nonInteractiveIconsData.non_countable_icons.includes(imageName);
            }
            return false;
        },

        getCurrentLang() {
            if (window.MapsI18n && typeof window.MapsI18n.getCurrentLanguage === 'function') {
                return window.MapsI18n.getCurrentLanguage();
            }
            return 'kr';
        },

        getLocalizedField(record, field) {
            const lang = this.getCurrentLang();
            if (lang === 'es') {
                const original = record?.[`${field}_en`] || record?.[field] || '';
                if (record?.[`${field}_es`]) return record[`${field}_es`];
                const pack = window.MapsI18n.getPack('es');
                const translated = (field === 'name' && pack.enemyNamesById?.[record?.sn]) || pack.enemyText?.[original] || pack.enemyText?.[record?.[field]];
                const source = /[가-힣]/.test(original) ? 'KO' : 'EN';
                return translated || (original ? `${original} (${source})` : '');
            }
            return record?.[`${field}_${lang}`] || record?.[field] || '';
        },

        getTutorial(encounter, mapDataLanguage) {
            const source = encounter.tutorial;
            if (this.getCurrentLang() !== 'es') {
                return source && { title: this.getLocalizedField(source, 'title'), content: this.getLocalizedField(source, 'content') };
            }
            const pack = window.MapsI18n.getPack('es');
            const region = mapDataLanguage === 'kr' ? 'kr-cn' : 'global';
            const encounters = pack.encounters || {};
            const sharedId = encounters.sharedAliases?.[encounter.instSn] || encounter.instSn;
            const authored = encounters[region]?.[encounter.instSn] || encounters.shared?.[sharedId];
            const preview = region === 'kr-cn' && window.MAPS_PREVIEW_TUTORIALS_ES?.[encounter.instSn];
            const content = source?.content_es || authored?.content || preview || this.getLocalizedField(source, 'content');
            const title = source?.title_es || authored?.title || this.getLocalizedField(source, 'title');
            return content || title ? { title: title || pack.enemyAbilityTitle, content } : null;
        },

        getMapsText(key, fallback = '', lang = null) {
            const currentLang = lang || this.getCurrentLang();
            if (window.MapsI18n && typeof window.MapsI18n.getText === 'function') {
                const text = window.MapsI18n.getText(currentLang, key);
                if (text && text !== key) return text;
            }

            if (window.MapsI18n && typeof window.MapsI18n.getPack === 'function') {
                const krPack = window.MapsI18n.getPack('kr') || {};
                if (Object.prototype.hasOwnProperty.call(krPack, key)) {
                    return krPack[key];
                }
            }

            return fallback || key;
        },

        getAdaptLabels(lang = null) {
            const currentLang = lang || this.getCurrentLang();
            let mapPack = null;
            let fallbackPack = null;

            if (window.MapsI18n && typeof window.MapsI18n.getPack === 'function') {
                mapPack = window.MapsI18n.getPack(currentLang);
                fallbackPack = window.MapsI18n.getPack('kr');
            }

            return (mapPack && mapPack.adaptLabels)
                || (fallbackPack && fallbackPack.adaptLabels)
                || {};
        },

        // 오브젝트 클릭 상태 저장/로드
        getObjectClickedState(sn) {
            try {
                const clickedObjects = JSON.parse(localStorage.getItem('clickedObjects') || '{}');
                return clickedObjects[sn] === true;
            } catch (e) {
                return false;
            }
        },

        setObjectClickedState(sn, clicked) {
            try {
                const clickedObjects = JSON.parse(localStorage.getItem('clickedObjects') || '{}');
                if (clicked) {
                    clickedObjects[sn] = true;
                } else {
                    delete clickedObjects[sn];
                }
                localStorage.setItem('clickedObjects', JSON.stringify(clickedObjects));
            } catch (e) {
                console.warn('클릭 상태 저장 실패:', e);
            }
        },

        // 클릭 효과 적용 (채도 0, 어둡게)
        applyClickedEffect(sprite) {
            if (!sprite || sprite.destroyed) {
                console.warn('스프라이트가 없거나 파괴됨');
                return;
            }
            
            try {
                // PixiJS 버전에 따라 필터 경로가 다를 수 있음
                let ColorMatrixFilter;
                if (PIXI.filters && PIXI.filters.ColorMatrixFilter) {
                    ColorMatrixFilter = PIXI.filters.ColorMatrixFilter;
                } else if (PIXI.ColorMatrixFilter) {
                    ColorMatrixFilter = PIXI.ColorMatrixFilter;
                } else {
                    console.error('ColorMatrixFilter를 찾을 수 없습니다. PixiJS 필터가 로드되지 않았을 수 있습니다.');
                    return;
                }
                
                // ColorMatrixFilter를 사용하여 채도 0과 밝기 감소
                const colorMatrix = new ColorMatrixFilter();
                
                // 채도를 0으로 설정 (grayscale)
                colorMatrix.desaturate();
                
                // 밝기를 50%로 감소 (더 어둡게)
                // brightness(value, multiply) - multiply가 false면 덧셈, true면 곱셈
                // 0.5는 50% 밝기로 만들기 위해 곱셈 사용
                colorMatrix.brightness(0.5, true);
                
                // 필터 적용
                sprite.filters = [colorMatrix];
                window.MapsCore.requestRender();
                
                // 필터가 제대로 적용되었는지 확인
                if (!sprite.filters || sprite.filters.length === 0) {
                    console.warn('필터 적용 실패 - filters 배열이 비어있음');
                } else {
                    // 필터 적용 후 렌더링 강제 업데이트
                    if (sprite.parent) {
                        sprite.parent.cacheAsBitmap = false;
                    }
                }
            } catch (e) {
                console.error('클릭 효과 적용 실패:', e);
            }
        },

        // 클릭 효과 제거
        removeClickedEffect(sprite) {
            if (!sprite || sprite.destroyed) return;
            sprite.filters = [];
            window.MapsCore.requestRender();
        },

        // 적합성 아이콘 생성 (bosses.js 완전히 참조)
        buildAdaptSprite(adapt) {
            // 디버그: adapt 데이터 출력
            console.log('Adapt data:', adapt);

            const lang = this.getCurrentLang();
            const ADAPT_LABELS = this.getAdaptLabels(lang);

            const BASE = (typeof window !== 'undefined' && (window.BASE_URL || window.SITE_BASEURL)) || '';
            const wrap = document.createElement('div');
            wrap.className = 'elements-line';
            const img = document.createElement('img');
            img.className = 'elements-sprite';
            img.alt = this.getMapsText('enemyElementFallback', '속성', lang);
            img.src = `${BASE}/assets/img/character-detail/elements.png`;
            const elementFallbackText = this.getMapsText('enemyElementFallback', '속성', lang);
            
            // 이미지 로드 실패 시 대체 처리
            img.onerror = function() {
                this.style.display = 'none';
                const fallback = document.createElement('div');
                fallback.textContent = elementFallbackText;
                fallback.style.cssText = 'height: 32px; display: flex; align-items: center; justify-content: center; background: #333; color: #999; font-size: 12px; border-radius: 4px;';
                this.parentNode.insertBefore(fallback, this);
            };
            
            wrap.appendChild(img);

            Object.keys(ADAPT_LABELS).forEach(key => {
                // 한글 키를 영문 키로 변환
                const keyMap = {
                    '약': 'Weak',
                    '내': 'Resistant', 
                    '무': 'Nullify',
                    '반': 'Reflect',
                    '흡': 'Absorb'
                };
                
                // adapt 데이터에서 한글 키로 찾아보고, 없으면 영문 키로도 찾아보기
                let list = [];
                if (adapt) {
                    // 한글 키로 먼저 시도
                    const krKey = Object.keys(keyMap).find(k => keyMap[k] === key);
                    if (krKey && adapt[krKey]) {
                        list = adapt[krKey];
                    } else if (adapt[key]) {
                        // 영문 키로 시도
                        list = adapt[key];
                    }
                }
                
                const labelInfo = ADAPT_LABELS[key] || { text: key, cls: '' };
                const text = labelInfo.text || key;
                (list || []).forEach(enName => {
                    const kr = ElementSpritePositions.names[enName] || enName;
                    const x = ElementSpritePositions.offset(kr) ?? 0;
                    const mark = document.createElement('span');
                    mark.className = `el-mark ${labelInfo.cls}`;
                    mark.textContent = text;
                    const element = window.MapsI18n.getPack(lang).elements?.[kr] || kr;
                    const affinity = labelInfo.label || (lang === 'en' ? key : text);
                    mark.title = `${affinity}: ${element}`;
                    mark.style.left = `${x}px`;
                    if (text.length <= 3) mark.classList.add('short');
                    wrap.appendChild(mark);
                });
            });
            return wrap;
        },

        // 적 데이터 모달 표시
        showEnemyModal(enemyData, sprite) {
            if (!enemyData) return;

            const lang = this.getCurrentLang();
            const mapKeyMap = {
                title: 'enemyInfoTitle',
                defeated: 'enemyDefeated',
                undo: 'enemyUndo',
                relativeLevel: 'enemyRelativeLevel'
            };
            const getText = (key) => {
                const mapKey = mapKeyMap[key];
                if (!mapKey) return key;
                return this.getMapsText(mapKey, key, lang);
            };

            // 모달 오버레이 생성
            const overlay = document.createElement('dialog');
            overlay.setAttribute('aria-label', getText('title'));
            overlay.style.cssText = `
                position: fixed;
                box-sizing: border-box;
                width: 100%;
                height: 100%;
                max-width: none;
                max-height: none;
                margin: 0;
                border: 0;
                color: inherit;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.8);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
                padding: 20px;
            `;

            // 모달 컨테이너 생성
            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #1a1a1a;
                border: 1px solid #333;
                border-radius: 8px;
                max-width: 600px;
                max-height: 80vh;
                width: 100%;
                display: flex;
                flex-direction: column;
                overflow: hidden;
            `;

            // 모달 헤더
            const header = document.createElement('div');
            header.style.cssText = `
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 16px 20px;
                border-bottom: 1px solid #333;
            `;

            const title = document.createElement('h3');
            title.textContent = getText('title');
            title.style.cssText = `
                margin: 0;
                font-size: 18px;
                font-weight: 600;
                color: #fff;
            `;

            const closeBtn = document.createElement('button');
            closeBtn.textContent = '×';
            closeBtn.setAttribute('aria-label', window.MapsI18n.getCloseLabel());
            closeBtn.style.cssText = `
                background: none;
                border: none;
                color: #999;
                font-size: 24px;
                cursor: pointer;
                padding: 0;
                width: 30px;
                height: 30px;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: color 0.2s;
            `;
            closeBtn.onmouseover = () => closeBtn.style.color = '#fff';
            closeBtn.onmouseout = () => closeBtn.style.color = '#999';

            header.appendChild(title);
            header.appendChild(closeBtn);

            // 모달 컨텐츠
            const content = document.createElement('div');
            content.style.cssText = `
                padding: 20px;
                overflow-y: auto;
                flex: 1;
                display: flex;
                flex-direction: column;
            `;

            // 버튼 영역 생성 (나중에 위치 조정)
            let buttonArea = null;
            if (sprite && sprite.objectSn) {
                buttonArea = document.createElement('div');

                const isClicked = this.getObjectClickedState(sprite.objectSn);

                const actionBtn = document.createElement('button');
                actionBtn.style.cssText = `
                    width: 100%;
                    padding: 12px 16px;
                    border: none;
                    border-radius: 6px;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s;
                    background: ${isClicked ? '#444' : '#730000'};
                    color: #fff;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                `;

                // 오브젝트 아이콘 추가
                if (sprite.objectImage) {
                    const iconImg = document.createElement('img');
                    iconImg.src = window.MapsCore.getObjectImagePath(sprite.objectImage);
                    iconImg.alt = '';
                    iconImg.style.cssText = `
                        width: 24px;
                        height: 24px;
                        object-fit: contain;
                    `;
                    iconImg.onerror = () => { iconImg.style.display = 'none'; };
                    actionBtn.appendChild(iconImg);
                }

                const btnText = document.createElement('span');
                btnText.textContent = isClicked ? getText('undo') : getText('defeated');
                actionBtn.appendChild(btnText);

                actionBtn.onmouseenter = () => {
                    actionBtn.style.background = isClicked ? '#555' : '#8a0000';
                };
                actionBtn.onmouseleave = () => {
                    actionBtn.style.background = isClicked ? '#444' : '#730000';
                };

                actionBtn.onclick = () => {
                    const newState = !isClicked;
                    this.setObjectClickedState(sprite.objectSn, newState);

                    if (newState) {
                        this.applyClickedEffect(sprite);
                    } else {
                        this.removeClickedEffect(sprite);
                    }

                    // 필터 패널 개수 업데이트
                    const isNonCountable = this.isNonCountableIcon(sprite.objectImage || '');
                    if (!isNonCountable && window.ObjectFilterPanel && sprite.objectType) {
                        window.ObjectFilterPanel.updateTypeCount(sprite.objectType, sprite.objectSn, newState);
                    }

                    // 모달 닫기
                    overlay.close();
                };

                buttonArea.appendChild(actionBtn);
            }

            // 1. 튜토리얼 정보 (상단)
            const tutorial = this.getTutorial(enemyData, sprite?.mapDataLanguage);
            if (tutorial) {
                const tutorialDiv = document.createElement('div');
                tutorialDiv.style.cssText = `
                    order: 0;
                    margin-bottom: 16px;
                    padding: 16px;
                    background: rgb(15,15,15);
                    border-radius: 8px;
                    border-bottom: 3px solid #730000;
                `;

                const tutorialTitle = document.createElement('h4');
                tutorialTitle.textContent = tutorial.title;
                tutorialTitle.style.cssText = `
                    margin: 0 0 12px 0;
                    font-size: 16px;
                    font-weight: 600;
                    color: #fff;
                `;
                tutorialDiv.appendChild(tutorialTitle);

                const tutorialContent = document.createElement('div');
                tutorialContent.innerHTML = tutorial.content.replace(/\n/g, '<br>');
                tutorialContent.style.cssText = `
                    font-size: 14px;
                    color: #ccc;
                    line-height: 1.5;
                `;
                tutorialDiv.appendChild(tutorialContent);

                content.appendChild(tutorialDiv);
            }

            // 2. 적 정보 렌더링
            const enemiesWrapper = document.createElement('div');
            enemiesWrapper.style.cssText = `
                order: 1;
            `;
            enemyData.enemies.forEach((enemyGroup, groupIndex) => {
                if (Array.isArray(enemyGroup)) {
                    enemyGroup.forEach(enemy => {
                        const enemyDiv = document.createElement('div');
                        enemyDiv.style.cssText = `
                            margin-bottom: 20px;
                            padding: 16px;
                            background: #0f0f0f;
                            border-radius: 8px;
                        `;

                        // 적 이름, 레벨, HP (PC에서는 같은 행)
                        const infoRow = document.createElement('div');
                        infoRow.style.cssText = `
                            display: flex;
                            flex-wrap: wrap;
                            align-items: baseline;
                            gap: 8px 16px;
                            margin-bottom: 12px;
                        `;

                        const nameSpan = document.createElement('span');
                        nameSpan.style.cssText = `
                            font-size: 16px;
                            font-weight: 600;
                            color: #fff;
                        `;
                        const levelText = enemy.level !== null && enemy.level !== undefined && enemy.level !== ''
                            ? ` (${lang === 'es' ? 'Niv. ' : 'Lv.'}${enemy.level})` : '';
                        nameSpan.textContent = `${this.getLocalizedField(enemy, 'name')}${levelText}`;
                        infoRow.appendChild(nameSpan);

                        const hpSpan = document.createElement('span');
                        hpSpan.style.cssText = `
                            font-size: 14px;
                            color: #ccc;
                        `;
                        if (enemy.stat?.HP !== null && enemy.stat?.HP !== undefined && enemy.stat.HP !== '' && Number.isFinite(Number(enemy.stat.HP))) {
                            hpSpan.textContent = `${lang === 'es' ? 'PS' : 'HP'}: ${Math.round(enemy.stat.HP).toLocaleString(lang === 'es' ? 'es' : undefined)}`;
                            infoRow.appendChild(hpSpan);
                        }

                        enemyDiv.appendChild(infoRow);

                        if (enemy.isDnmLv) {
                            const dmmLVDiv = document.createElement('div');
                            dmmLVDiv.style.cssText = `
                                font-size: 12px;
                                color: #999;
                                margin-top: 0px;
                                margin-bottom: 8px;
                            `;
                            dmmLVDiv.textContent = getText('relativeLevel').replace('{level}', enemy.realLv);
                            enemyDiv.appendChild(dmmLVDiv);
                        }

                        // 적합성
                        if (enemy.adapt) {
                            const adaptDiv = document.createElement('div');
                            adaptDiv.style.cssText = `
                                margin-bottom: 0px;
                            `;
                            const adaptSprite = this.buildAdaptSprite(enemy.adapt);
                            adaptDiv.appendChild(adaptSprite);
                            enemyDiv.appendChild(adaptDiv);
                        }

                        enemiesWrapper.appendChild(enemyDiv);
                    });
                }
            });
            content.appendChild(enemiesWrapper);

            // 3. 버튼 영역 추가 (PC: 맨 아래, 모바일: 맨 위)
            if (buttonArea) {
                // PC (768px 이상): order 2로 맨 아래, 모바일: order -1로 맨 위
                const isMobile = window.innerWidth < 1200;
                buttonArea.style.order = isMobile ? '-1' : '2';
                buttonArea.style.marginBottom = isMobile ? '16px' : '0';
                buttonArea.style.marginTop = isMobile ? '0' : '16px';
                content.appendChild(buttonArea);
            }

            // 조립
            modal.appendChild(header);
            modal.appendChild(content);
            overlay.appendChild(modal);

            // 이벤트 핸들러
            closeBtn.onclick = () => overlay.close();
            overlay.onclick = (e) => {
                if (e.target === overlay) {
                    overlay.close();
                }
            };

            // 모달 표시
            overlay.addEventListener('keydown', event => event.stopPropagation());
            overlay.addEventListener('close', () => overlay.remove(), { once: true });
            document.body.appendChild(overlay);
            overlay.showModal();
        },

        // 모든 적의 레벨이 1인지 확인
        isAllEnemiesLevel1(enemyData) {
            if (!enemyData || !enemyData.enemies || !Array.isArray(enemyData.enemies)) {
                return false;
            }

            // enemies 배열의 모든 웨이브(그룹)를 순회
            for (const wave of enemyData.enemies) {
                if (!Array.isArray(wave)) continue;
                for (const enemy of wave) {
                    // 레벨이 "1"이 아니면 false 반환
                    if (enemy.level !== "1" && enemy.level !== 1) {
                        return false;
                    }
                }
            }
            return true;
        },

        // 오브젝트 클릭 토글 (수정)
        toggleObjectClicked(sprite) {
            if (!sprite || !sprite.objectSn) {
                console.warn('스프라이트 또는 SN이 없음:', { sprite: !!sprite, sn: sprite?.objectSn });
                return;
            }

            // 개수 세지 않는 아이콘인지 확인
            const isNonCountable = this.isNonCountableIcon(sprite.objectImage || '');

            // enemy_data가 있는 경우 처리
            if (sprite.debugInfo && sprite.debugInfo.enemyData) {
                const enemyData = sprite.debugInfo.enemyData;

                // 모든 적의 레벨이 1이면 모달 없이 바로 토글
                if (this.isAllEnemiesLevel1(enemyData)) {
                    const isClicked = this.getObjectClickedState(sprite.objectSn);
                    const newState = !isClicked;

                    this.setObjectClickedState(sprite.objectSn, newState);

                    if (newState) {
                        this.applyClickedEffect(sprite);
                    } else {
                        this.removeClickedEffect(sprite);
                    }

                    // 필터 패널 개수 업데이트
                    if (!isNonCountable && window.ObjectFilterPanel && sprite.objectType) {
                        window.ObjectFilterPanel.updateTypeCount(sprite.objectType, sprite.objectSn, newState);
                    }
                    return;
                }

                // 레벨 1이 아닌 적이 있으면 모달 표시
                this.showEnemyModal(enemyData, sprite);
                return;
            }

            // 기존 로직 (일반 오브젝트 및 non_countable 아이콘)
            const isClicked = this.getObjectClickedState(sprite.objectSn);
            const newState = !isClicked;

            this.setObjectClickedState(sprite.objectSn, newState);

            if (newState) {
                this.applyClickedEffect(sprite);
            } else {
                this.removeClickedEffect(sprite);
            }

            // 필터 패널 개수 업데이트 (non_countable 아이콘은 개수 업데이트 제외)
            if (!isNonCountable && window.ObjectFilterPanel && sprite.objectType) {
                window.ObjectFilterPanel.updateTypeCount(sprite.objectType, sprite.objectSn, newState);
            }
        },

        // 오브젝트 로드 시 저장된 상태 복원
        restoreClickedState(sprite) {
            if (!sprite || !sprite.objectSn) return;
            
            const clickedState = this.getObjectClickedState(sprite.objectSn);
            if (clickedState) {
                this.applyClickedEffect(sprite);
            }
        }
    };
})();
