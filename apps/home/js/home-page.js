    // 오버레이 추가 함수
    function addComingSoonOverlay(cardId, text) {
        const card = document.getElementById(cardId);
        if (!card) return;

        // 이미 오버레이가 있으면 제거
        const existingOverlay = card.querySelector('.coming-soon-overlay');
        if (existingOverlay) {
            existingOverlay.remove();
        }

        // 카드를 상대 위치로 설정
        card.style.position = 'relative';

        // 오버레이 생성
        const overlay = document.createElement('div');
        overlay.className = 'coming-soon-overlay';
        overlay.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 1.2rem;
            font-weight: bold;
            z-index: 10;
            border-radius: inherit;
            cursor: not-allowed;
        `;
        overlay.textContent = text;

        // 링크 비활성화
        const link = card.querySelector('a');
        if (link) {
            link.style.pointerEvents = 'none';
        }

        card.appendChild(overlay);
    }

    // 오버레이 제거 함수
    function removeComingSoonOverlay(cardId) {
        const card = document.getElementById(cardId);
        if (!card) return;

        // 오버레이 제거
        const overlay = card.querySelector('.coming-soon-overlay');
        if (overlay) {
            overlay.remove();
        }

        // 링크 활성화
        const link = card.querySelector('a');
        if (link) {
            link.style.pointerEvents = 'auto';
        }
    }

    // 모든 링크에 언어 파라미터 추가 함수
    function updateLinksWithLanguage(currentLang) {
        const toLangPath = (rawPath) => {
            const source = String(rawPath || '/').trim();
            const withoutDot = source.replace(/^\.\/+/, '/');
            const withoutLang = withoutDot.replace(/^\/(kr|en|jp|cn)(?=\/|$)/i, '');
            const normalized = withoutLang || '/';

            if (normalized === '/' || normalized === '') {
                return `/${currentLang}/`;
            }
            return `/${currentLang}${normalized.startsWith('/') ? normalized : `/${normalized}`}`;
        };

        const menuLinks = [
            { selector: '.menu-card a[href*="./character/"]', path: '/character/' },
            { selector: '.menu-card a[href*="./persona/"]', path: '/persona/' },
            { selector: '.menu-card a[href*="./revelations/"]', path: '/revelations/' },
            { selector: '.menu-card a[href*="./tactic"]', path: '/tactic/library/' },
            { selector: '#popular-characters-title', path: '/character/' },
            { selector: '#guides-title', path: '/article/' },
            { selector: '#show-more-guides-btn', path: '/article/' },
            { selector: '#show-more-characters-btn', path: '/character/' }
        ];

        menuLinks.forEach((linkInfo) => {
            const link = document.querySelector(linkInfo.selector);
            if (link) {
                const path = toLangPath(linkInfo.path);
                link.href = window.__LUFEL_SPANISH_PAGE__?.resolveRoute?.(path) || path;
            }
        });

        const characterLinks = document.querySelectorAll('.character-card-img a[href]');
        characterLinks.forEach((link) => {
            const url = new URL(link.href, window.location.origin);
            const pathMatch = url.pathname.match(/^\/(?:(kr|en|jp|cn)\/)?character\/([^/]+)\/?$/i);

            if (pathMatch && pathMatch[2]) {
                const lang = window.__LUFEL_SPANISH_PAGE__?.characterSlugs.has(pathMatch[2]) ? 'es' : currentLang;
                link.href = `/${lang}/character/${pathMatch[2]}/`;
                return;
            }

            const name = url.searchParams.get('name');
            if (name) {
                if (typeof LanguageRouter !== 'undefined'
                    && LanguageRouter
                    && typeof LanguageRouter.buildCharacterDetailUrl === 'function') {
                    link.href = LanguageRouter.buildCharacterDetailUrl(name, currentLang);
                } else {
                    const fallbackUrl = new URL('/character.html', window.location.origin);
                    fallbackUrl.searchParams.set('name', name);
                    fallbackUrl.searchParams.set('lang', currentLang);
                    link.href = fallbackUrl.pathname + fallbackUrl.search;
                }
            }
        });

        const tacticLinks = document.querySelectorAll('a[href*="./tactic/library"], a[href*="/tactic/library"]');
        tacticLinks.forEach((link) => {
            const path = `/${currentLang}/tactic/library/`;
            link.href = window.__LUFEL_SPANISH_PAGE__?.resolveRoute?.(path) || path;
        });

        const payCalcLink = document.querySelector('a[href*="https://lufel.net/pay-calc"]');
        if (payCalcLink) {
            payCalcLink.href = `https://lufel.net/${currentLang}/pay-calc/`;
        }
    }

    async function waitHomeI18nReady() {
        if (!window.__HOME_I18N_READY__) return;
        try {
            await window.__HOME_I18N_READY__;
        } catch (_) { }
    }

    function detectHomeRawLang() {
        if (window.HomeI18n && typeof window.HomeI18n.detectRawLang === 'function') {
            return window.HomeI18n.detectRawLang();
        }
        return 'kr';
    }

    function homeT(key, fallback, rawLang) {
        if (window.HomeI18n && typeof window.HomeI18n.t === 'function') {
            return window.HomeI18n.t(key, fallback, rawLang);
        }
        return fallback;
    }

    function getLanguageLabel(rawLang) {
        const labels = {
            kr: homeT('language_name_kr', '한국어', rawLang),
            en: homeT('language_name_en', 'English', rawLang),
            jp: homeT('language_name_jp', '日本語', rawLang),
            cn: homeT('language_name_cn', '中文(Beta)', rawLang)
        };
        return labels[rawLang] || labels.kr;
    }

    // 다국어 지원 함수
    async function updateLanguageContent() {
        await waitHomeI18nReady();
        const currentLang = detectHomeRawLang();

        const siteTitle = document.getElementById('site-title');
        if (siteTitle) {
            siteTitle.textContent = homeT('site_title', 'P5X 루페르넷', currentLang);
        }

        const sectionTitles = {
            'popular-characters-title': homeT('popular_characters', '인기 괴도', currentLang),
            'guides-title': homeT('guides', '아티클', currentLang),
            'tactic-workshop-title': homeT('tactic_workshop', '택틱 도서관', currentLang)
        };

        Object.keys(sectionTitles).forEach((id) => {
            const element = document.getElementById(id);
            if (element && sectionTitles[id]) {
                element.textContent = sectionTitles[id];
            }
        });

        // 모든 링크에 현재 언어 파라미터 추가
        updateLinksWithLanguage(currentLang);

        // 언어별 메뉴 제한 (기존 동작 유지)
        if (currentLang === 'en' || currentLang === 'jp') {
            removeComingSoonOverlay('menu-persona-card');
            removeComingSoonOverlay('menu-revelations-card');
            removeComingSoonOverlay('menu-tactic-card');

            const middleContainer = document.querySelector('.middle-container');
            if (middleContainer) {
                middleContainer.style.display = 'none';
            }
        } else {
            const tacticCard = document.getElementById('menu-tactic-card');
            if (tacticCard) {
                tacticCard.style.display = 'block';
            }

            removeComingSoonOverlay('menu-persona-card');
            removeComingSoonOverlay('menu-revelations-card');
            removeComingSoonOverlay('menu-tactic-card');

            const postsContainer = document.getElementById('posts-container');
            if (postsContainer) {
                postsContainer.style.display = 'block';
                const overlay = postsContainer.querySelector('.coming-soon-overlay');
                if (overlay) {
                    overlay.remove();
                }
                const links = postsContainer.querySelectorAll('a');
                links.forEach((link) => {
                    link.style.pointerEvents = 'auto';
                });
            }

            const middleContainer = document.querySelector('.middle-container');
            const guidesContainer = document.querySelector('.guides-container');

            if (middleContainer) {
                middleContainer.style.display = 'grid';
            }
            if (guidesContainer) {
                guidesContainer.style.display = currentLang === 'cn' ? 'none' : 'block';
            }
        }
    }

    // 언어별 SEO 설정 함수
    async function updateSEOContent() {
        if (window.__LUFEL_SPANISH_PAGE__) return;
        await waitHomeI18nReady();
        const currentLang = detectHomeRawLang();
        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
            window.SeoEngine.setContextHint({
                domain: 'home',
                mode: 'list',
                lang: currentLang
            }, { rerun: true });
            return;
        }
        if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
            window.SeoEngine.run();
        }
    }

    // 첫 방문자 언어 감지 함수
    async function checkAndDetectLanguage() {
        // path 기반 언어 페이지에서는 IP 감지 스킵
        if (/^\/(kr|en|jp|cn|es)\/$/.test(window.location.pathname)) return;

        if (window.homeSupabaseAuthReady) await window.homeSupabaseAuthReady;
        const hasLanguagePreference = localStorage.getItem('preferredLanguage');
        const hasLanguageDetected = localStorage.getItem('languageDetected');
        const urlParams = new URLSearchParams(window.location.search);
        const hasUrlLang = urlParams.get('lang');

        // 첫 방문자이고 언어 설정이 없는 경우에만 감지
        if (!hasLanguagePreference && !hasLanguageDetected && !hasUrlLang) {
            //console.log('👋 첫 방문자 감지, IP 기반 언어 설정 시작...');

            try {
                let detectedLang = 'kr'; // 기본값

                if (typeof LanguageRouter !== 'undefined' && LanguageRouter && typeof LanguageRouter.detectLanguageByIP === 'function') {
                    detectedLang = await LanguageRouter.detectLanguageByIP();
                } else {
                    const apis = [
                        'https://ipapi.co/json/',
                        'https://ipinfo.io/json'
                    ];

                    for (const api of apis) {
                        try {
                            const controller = new AbortController();
                            const timeoutId = setTimeout(() => controller.abort(), 3000);

                            const response = await fetch(api, { signal: controller.signal });
                            clearTimeout(timeoutId);

                            if (response.ok) {
                                const data = await response.json();
                                const countryCode = String(data.country_code || data.country || '').toUpperCase();

                                if (countryCode === 'KR') {
                                    detectedLang = 'kr';
                                } else if (countryCode === 'JP') {
                                    detectedLang = 'jp';
                                } else if (countryCode === 'CN') {
                                    detectedLang = 'cn';
                                } else {
                                    detectedLang = 'en';
                                }

                                break;
                            }
                        } catch (error) {
                            continue;
                        }
                    }
                }

                // 언어 설정 저장
                localStorage.setItem('preferredLanguage', detectedLang);
                localStorage.setItem('preferred_language', detectedLang);
                localStorage.setItem('languageDetected', 'true');

                //console.log(`✅ 감지된 언어: ${detectedLang}`);

                // 한국어가 아닌 경우 리다이렉트
                if (detectedLang !== 'kr') {
                    //console.log(`🔄 ${detectedLang} 언어로 리다이렉트...`);
                    const params = new URLSearchParams(window.location.search);
                    params.delete('lang');
                    params.delete('v');
                    const query = params.toString();
                    window.location.replace(`/${detectedLang}/${query ? `?${query}` : ''}${location.hash}`);
                    return;
                }

            } catch (error) {
                //console.log('❌ 언어 감지 실패:', error);
                // 폴백: 브라우저 언어 확인
                const browserLang = navigator.language.toLowerCase();
                let fallbackLang = 'kr';

                if (browserLang.startsWith('ja')) {
                    fallbackLang = 'jp';
                } else if (browserLang.startsWith('zh')) {
                    fallbackLang = 'cn';
                } else if (browserLang.startsWith('en')) {
                    fallbackLang = 'en';
                }

                localStorage.setItem('preferredLanguage', fallbackLang);
                localStorage.setItem('preferred_language', fallbackLang);
                localStorage.setItem('languageDetected', 'true');

                if (fallbackLang !== 'kr') {
                    const params = new URLSearchParams(window.location.search);
                    params.delete('lang');
                    params.delete('v');
                    const query = params.toString();
                    window.location.replace(`/${fallbackLang}/${query ? `?${query}` : ''}${location.hash}`);
                }
            }
        }
    }

    document.addEventListener('DOMContentLoaded', async () => {
        if (typeof Navigation !== 'undefined') {
            if (document.querySelector('#nav-container .main-nav')) Navigation.updateFooterTranslation();
            else Navigation.load('home');
        }
        VersionChecker.check();

        // 첫 방문자 언어 감지 (홈페이지에서만)
        await checkAndDetectLanguage();

        // 언어 콘텐츠 업데이트 (우선 실행)
        await updateLanguageContent();

        // SEO 설정 업데이트
        await updateSEOContent();

        // 헤더의 언어 선택기 초기화
        const currentLang = detectHomeRawLang();
        const headerSelectedOption = document.querySelector('.header-container .selected-option');
        if (headerSelectedOption) {
            // 현재 언어로 선택된 옵션 업데이트
            const flagImg = headerSelectedOption.querySelector('.flag-icon');
            const langText = headerSelectedOption.querySelector('span');
            const displayFlagLang = window.__LUFEL_SPANISH_PAGE__ ? 'es' : ['kr', 'en', 'jp', 'cn', 'tw'].includes(currentLang) ? currentLang : 'kr';
            if (flagImg) flagImg.src = `${BASE_URL}/assets/img/flags/${displayFlagLang}.png`;
            if (langText) {
                langText.textContent = window.__LUFEL_SPANISH_PAGE__ ? 'Español (beta)' : getLanguageLabel(currentLang);
            }

            // 클릭 이벤트 추가
            headerSelectedOption.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const optionsContainer = headerSelectedOption.nextElementSibling;
                if (optionsContainer) {
                    const open = optionsContainer.classList.toggle('active');
                    optionsContainer.inert = !open;
                    headerSelectedOption.setAttribute('aria-expanded', String(open));
                }
            });
            headerSelectedOption.parentElement.addEventListener('keydown', e => {
                if (e.key !== 'Escape') return;
                headerSelectedOption.nextElementSibling.classList.remove('active');
                headerSelectedOption.nextElementSibling.inert = true;
                headerSelectedOption.setAttribute('aria-expanded', 'false');
                headerSelectedOption.focus();
            });
        }

        // 헤더의 언어 옵션 이벤트 처리
        document.querySelectorAll('.header-container .option').forEach(option => {
            option.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();

                if (this.classList.contains('disabled')) {
                    return;
                }

                const lang = this.getAttribute('data-value');
                Navigation.selectLanguage(lang, e);
            });
        });

        // 언어 라우터 초기화
        if (typeof LanguageRouter !== 'undefined') {
            LanguageRouter.init().then(async () => {
                // 언어 라우터 초기화 후 다시 한 번 업데이트
                await updateLanguageContent();
                await updateSEOContent();
            });
        }

        // 홈 택틱 미리보기: tactic-posts-home.js의 공용 함수로 일원화
        const loadTactics = () => window.loadHomeTacticsFromSupabase?.(detectHomeRawLang());
        if (window.HomeSectionState) window.HomeSectionState.prepareSection('tactics', loadTactics);
        else loadTactics();

        // 클릭 이벤트 감지하여 언어 선택기 닫기
        document.addEventListener('click', (e) => {
            const optionsContainers = document.querySelectorAll('.header-container .options-container');
            optionsContainers.forEach(container => {
                if (!container.contains(e.target) &&
                    !e.target.closest('.selected-option')) {
                    container.classList.remove('active');
                    container.inert = true;
                    headerSelectedOption.setAttribute('aria-expanded', 'false');
                }
            });
        });
    });

    // 페이지 완전 로드 후 최종 언어 콘텐츠 업데이트
    window.addEventListener('load', async () => {
        // 약간의 지연 후 최종 업데이트 (모든 스크립트 로드 완료 후)
        setTimeout(async () => {
            await updateLanguageContent();
            await updateSEOContent();
            //console.log('🔄 페이지 로드 완료 후 언어 콘텐츠 최종 업데이트');
        }, 100);
    });

    // 유틸
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    function formatDate(date) {
        try {
            if (window.HomeI18n && typeof window.HomeI18n.formatRelativeDate === 'function') {
                return window.HomeI18n.formatRelativeDate(date);
            }
        } catch (_) { }
        try {
            return date.toLocaleDateString('ko-KR');
        } catch (_) {
            return '';
        }
    }
