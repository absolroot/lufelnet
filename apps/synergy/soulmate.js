// Soulmate/Friend Choice Indicator for RANK 14→15
(function() {
    'use strict';

    function getI18nServiceInstance() {
        if (window.__I18nService__) return window.__I18nService__;
        if (window.I18nService) return window.I18nService;
        return null;
    }

    function getNestedValue(obj, key) {
        if (!obj || !key) return undefined;

        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            return obj[key];
        }

        if (typeof key !== 'string' || !key.includes('.')) {
            return undefined;
        }

        return key.split('.').reduce((current, part) => {
            if (current && Object.prototype.hasOwnProperty.call(current, part)) {
                return current[part];
            }
            return undefined;
        }, obj);
    }

    function getTranslationByLang(lang, key) {
        const service = getI18nServiceInstance();
        if (!service || !service.cache || !lang) return undefined;

        const pageValue = getNestedValue(service.cache[lang]?.pages?.synergy, key);
        if (pageValue !== undefined) return pageValue;

        const commonValue = getNestedValue(service.cache[lang]?.common, key);
        if (commonValue !== undefined) return commonValue;

        return undefined;
    }

    function t(key, fallback) {
        if (window.t && typeof window.t === 'function') {
            const translated = window.t(key, key);
            if (translated !== key) {
                return translated;
            }
        }

        const service = getI18nServiceInstance();
        if (service && typeof service.t === 'function') {
            const translated = service.t(key, key);
            if (translated !== key) {
                return translated;
            }
        }

        const fallbackKr = getTranslationByLang('kr', key);
        if (fallbackKr !== undefined) return fallbackKr;
        return fallback !== undefined ? fallback : key;
    }

    // RANK 14→15 선택지 하단에 소울 메이트/절친 표시 추가
    async function addSoulmateIndicator() {
        // 모든 soulmate-indicator-placeholder를 찾아서 실제 표시로 교체
        const placeholders = document.querySelectorAll('.soulmate-indicator-placeholder[data-rank="14-15"]');
        
        for (const placeholder of placeholders) {
            // 이미 교체되었는지 확인
            if (placeholder.classList.contains('replaced')) continue;
            
            const characterName = placeholder.getAttribute('data-character');
            if (!characterName) continue;
            
            // friend_lover_dialog 데이터 확인
            const friendLoverDialog = await getFriendLoverDialog(characterName);
            
            let html;
            if (friendLoverDialog && friendLoverDialog.length === 2) {
                // friend_lover_dialog가 있으면 dialog-choice 2개 추가
                html = createDialogChoices(friendLoverDialog);
            } else {
                // 없으면 기존 soulmate-indicator 표시
                html = createSoulmateIndicator();
            }
            
            if (!placeholder.isConnected || !placeholder.parentNode) continue;
            placeholder.outerHTML = html;
        }
    }
    
    // friend_lover_dialog 데이터 가져오기
    async function getFriendLoverDialog(characterName) {
        try {
            const currentLanguage = getCurrentLanguage();
            const local = await window.readSynergyFile(characterName, currentLanguage);
            if (local?.friend_lover_dialog?.length === 2) return local.friend_lover_dialog;
            if (currentLanguage !== 'kr') {
                const fallback = await window.readSynergyFile(characterName, 'kr');
                if (fallback?.friend_lover_dialog?.length === 2) return fallback.friend_lover_dialog;
            }
            return null;
        } catch (e) {
            console.error('Failed to load friend_lover_dialog:', e);
            return null;
        }
    }
    
    // dialog-choice HTML 생성
    function createDialogChoices(friendLoverDialog) {
        const BASE_URL = window.BASE_URL || '';
        const text = {
            soulmate: t('soulmateLabelRomantic'),
            friend: t('soulmateLabelFriend'),
            notice: t('soulmateNotice')
        };
        
        // is_romance: false가 먼저, true가 나중에 오도록 정렬
        const sortedDialog = [...friendLoverDialog].sort((a, b) => {
            if (a.is_romance === false && b.is_romance === true) return -1;
            if (a.is_romance === true && b.is_romance === false) return 1;
            return 0;
        });
        
        let html = `<div class="soulmate-notice">${text.notice}</div>`;
        html += '<div class="dialog-choices">';
        
        sortedDialog.forEach((dialog, index) => {
            const isRomance = dialog.is_romance === true;
            const label = isRomance ? text.soulmate : text.friend;
            const choiceNumber = index + 1;
            // 아이콘: 소울 메이트는 GF, 절친은 BF
            const iconPath = isRomance 
                ? `${BASE_URL}/assets/img/synergy/dushi-jiangli-coop-GF.png`
                : `${BASE_URL}/assets/img/synergy/dushi-jiangli-coop-BF.png`;
            // gradient 클래스: 소울 메이트는 left, 절친은 right
            const gradientClass = isRomance ? 'soulmate-dialog-left' : 'soulmate-dialog-right';
            
            html += `
                <div class="dialog-choice ${gradientClass}">
                    <div class="dialog-choice-number">${choiceNumber}.</div>
                    <div class="dialog-choice-content">${dialog.content.replace(/\n/g, '<br>')}</div>
                    <div class="dialog-choice-reward soulmate-reward">
                        <img ${SynergyImages.attributes(iconPath, '20px')} alt="${label}" class="soulmate-icon" onerror="this.onerror=null; this.style.display='none';">
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        return html;
    }

    // 소울 메이트/절친 표시 HTML 생성
    function createSoulmateIndicator() {
        const BASE_URL = window.BASE_URL || '';
        const text = {
            soulmate: t('soulmateLabelRomantic'),
            friend: t('soulmateLabelFriend'),
            notice: t('soulmateNotice')
        };
        
        return `
            <div class="soulmate-notice">${text.notice}</div>
            <div class="soulmate-indicator">
                <div class="soulmate-block soulmate-block-left">
                    <img ${SynergyImages.attributes(`${BASE_URL}/assets/img/synergy/dushi-jiangli-coop-GF.png`, '20px')} alt="${text.soulmate}" class="soulmate-icon" onerror="this.onerror=null; this.style.display='none';">
                    <span class="soulmate-text">${text.soulmate}</span>
                </div>
                <div class="soulmate-block soulmate-block-right">
                    <img ${SynergyImages.attributes(`${BASE_URL}/assets/img/synergy/dushi-jiangli-coop-BF.png`, '20px')} alt="${text.friend}" class="soulmate-icon" onerror="this.onerror=null; this.style.display='none';">
                    <span class="soulmate-text">${text.friend}</span>
                </div>
            </div>
        `;
    }

    // 현재 언어 감지
    function getCurrentLanguage() {
        const urlParams = new URLSearchParams(window.location.search);
        const urlLang = urlParams.get('lang');
        if (urlLang && ['kr', 'en', 'jp', 'cn', 'es'].includes(urlLang)) {
            return urlLang;
        }
        try {
            const htmlLang = document.documentElement.lang || document.querySelector('html')?.getAttribute('lang');
            if (htmlLang) {
                if (htmlLang.startsWith('ko') || htmlLang.startsWith('kr')) return 'kr';
                if (htmlLang.startsWith('es')) return 'es';
                if (htmlLang.startsWith('en')) return 'en';
                if (htmlLang.startsWith('ja') || htmlLang.startsWith('jp')) return 'jp';
                if (htmlLang.startsWith('zh') || htmlLang.startsWith('cn')) return 'cn';
            }
        } catch (e) {}
        return 'kr';
    }

    // 캐릭터 상세 정보가 렌더링된 후 실행
    function initSoulmateIndicator() {
        // MutationObserver를 사용하여 DOM 변경 감지
        const observer = new MutationObserver(() => {
            addSoulmateIndicator();
        });

        const characterDetail = document.querySelector('.character-detail');
        if (characterDetail) {
            observer.observe(characterDetail, {
                childList: true,
                subtree: true
            });
            
            // 초기 실행
            setTimeout(() => {
                addSoulmateIndicator();
            }, 100);
        }
    }

    // 페이지 로드 시 초기화
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSoulmateIndicator);
    } else {
        initSoulmateIndicator();
    }

    // 전역 함수로도 노출 (synergy.js에서 호출 가능하도록)
    window.addSoulmateIndicator = addSoulmateIndicator;
})();
