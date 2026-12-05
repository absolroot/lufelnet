class Navigation {
    static syncDetailLanguages(family, slug, spanishAvailable) {
        if (!slug) return;
        let spanish;
        for (const link of document.head.querySelectorAll('link[rel="alternate"][hreflang]')) {
            const url = new URL(link.href);
            const parts = url.pathname.split('/');
            if (parts[2] !== family) continue;
            if (link.hreflang === 'es' && !spanishAvailable) {
                link.remove();
                continue;
            }
            url.pathname = '/' + parts[1] + '/' + family + '/' + encodeURIComponent(slug) + '/';
            link.href = url.href;
            if (link.hreflang === 'es') spanish = link;
        }
        if (!spanish && spanishAvailable) {
            spanish = document.createElement('link');
            spanish.rel = 'alternate';
            spanish.hreflang = 'es';
            const otherEdition = document.head.querySelector('link[rel="alternate"][hreflang]');
            spanish.href = new URL('/es/' + family + '/' + encodeURIComponent(slug) + '/', otherEdition?.href || location.href).href;
            document.head.appendChild(spanish);
        }
        const option = document.querySelector('.main-nav .option[data-value="es"]');
        if (option) option.href = spanish?.getAttribute('href') || '/es/';
    }

    static getLanguageSelectorLabel(lang) {
        const safeLang = String(lang || '').toLowerCase();
        if (safeLang === 'kr') return '한국어';
        if (safeLang === 'es') return 'Español (beta)';
        if (safeLang === 'en') return 'English';
        if (safeLang === 'jp') return '日本語';
        if (safeLang === 'cn') return '中文(Beta)';
        return '한국어';
    }

    static async load(activePage) {
        // 현재 언어 감지
        const currentLang = this.getCurrentLanguage();
        const spanish = window.__LUFEL_SPANISH_PAGE__;
        const homeHref = spanish ? '/es/' : `/${currentLang}/`;

        // 모바일 헤더 추가
        const mobileHeader = document.createElement('div');
        mobileHeader.className = 'mobile-header';
        mobileHeader.style.position = 'fixed';
        mobileHeader.style.top = '0';
        mobileHeader.style.left = '0';
        mobileHeader.style.width = '100%';
        document.body.insertBefore(mobileHeader, document.body.firstChild);

        // 로고 컨테이너 추가
        const logoContainer = document.createElement('a');
        logoContainer.className = 'mobile-logo-container';
        logoContainer.href = BASE_URL + homeHref;
        logoContainer.innerHTML = `
            <img src="${BASE_URL}/assets/img/logo/lufel.webp" alt="logo" />
            <img src="${BASE_URL}/assets/img/logo/lufelnet.png" alt="logo-text" />
        `;
        mobileHeader.appendChild(logoContainer);

        // 햄버거 버튼 추가
        const hamburgerBtn = document.createElement('button');
        hamburgerBtn.className = 'hamburger-btn';
        const menuLabel = spanish ? 'Menú' : ({ kr: '메뉴', en: 'Menu', jp: 'メニュー', cn: '菜单' })[currentLang];
        hamburgerBtn.setAttribute('aria-label', menuLabel || 'Menu');
        hamburgerBtn.innerHTML = `
            <span></span>
            <span></span>
            <span></span>
        `;
        mobileHeader.appendChild(hamburgerBtn);

        // 다국어 텍스트 정의
        const i18n = {
            kr: {
                sectionGuide: '가이드',
                sectionTools: '도구',
                sectionMeta: '메타',
                sectionSite: '사이트',
                character: '캐릭터',
                persona: '페르소나',
                revelationsInfo: '계시',
                synergy: '협력자',
                wonderweapon: '원더 무기',
                maps: '지도',
                article: '아티클',
                scheduleRelease: '출시 일정',
                pullPlanner: '계약 플래너',
                pullSimulator: '계약 시뮬레이터',
                materialCalc: '육성 계산기',
                defenseCalc: '방어력 감소 계산기',
                criticalCalc: '크리티컬 계산기',
                revelationSetting: '계시 공유',
                shareHub: '\uD604\uD669 \uACF5\uC720',
                pullTrackerIndividual: '계약 통계',
                pullTrackerGlobal: '계약 통계 (전체)',
                payCalc: '과금 계산기',
                tier: '티어',
                tacticLibrary: '택틱 도서관',
                tacticMaker: '택틱 메이커',
                astrolabe: '성좌의 시련',
                velvetTrial: '벨벳 시련',
                gallery: '갤러리',
                about: '소개'
            },
            en: {
                sectionGuide: 'Guide',
                sectionTools: 'Tools',
                sectionMeta: 'META/TRIAL',
                sectionSite: 'Site',
                character: 'Character',
                persona: 'Persona',
                revelationsInfo: 'Revelations',
                synergy: 'Synergy',
                wonderweapon: 'Wonder Daggers',
                maps: 'Maps',
                article: 'Articles',
                scheduleRelease: 'Release Schedule',
                pullPlanner: 'Pull Planner',
                pullSimulator: 'Pull Simulator',
                materialCalc: 'Progression',
                defenseCalc: 'Defense Reduction',
                criticalCalc: 'Critical Rate',
                revelationSetting: 'Revelation Share',
                shareHub: 'Share',
                pullTrackerIndividual: 'Pull Stats',
                pullTrackerGlobal: 'Pull Stats (Global)',
                payCalc: 'Payment Calculator',
                tier: 'Tier',
                tacticLibrary: 'Tactics Library',
                tacticMaker: 'Tactic Maker',
                astrolabe: 'Astrolabe',
                velvetTrial: 'Velvet Trial',
                gallery: 'Gallery',
                about: 'About'
            },
            jp: {
                sectionGuide: 'ガイド',
                sectionTools: 'ツール',
                sectionMeta: 'メタ/試練',
                sectionSite: 'サイト',
                character: '怪盗',
                persona: 'ペルソナ',
                revelationsInfo: '啓示',
                synergy: 'シナジー',
                wonderweapon: 'ワンダー武器',
                maps: '地図',
                article: '攻略記事',
                scheduleRelease: 'リリース',
                pullPlanner: 'ガチャプランナー',
                pullSimulator: '契約シミュレーター',
                materialCalc: '育成',
                defenseCalc: '防御力減少',
                criticalCalc: 'クリティカル',
                revelationSetting: '啓示共有',
                shareHub: '\u5171\u6709',
                pullTrackerIndividual: '個人統計',
                pullTrackerGlobal: '全体統計',
                payCalc: '課金',
                tier: 'ティア',
                tacticLibrary: 'タクティクスライブラリー',
                tacticMaker: 'タクティクスメーカー',
                astrolabe: 'アストロラーベ',
                velvetTrial: 'ベルベット試練',
                gallery: 'ギャラリー',
                about: '紹介'
            },
            cn: {
                sectionGuide: '攻略',
                sectionTools: '工具',
                sectionMeta: '配队/试炼',
                sectionSite: '网站',
                character: '怪盗',
                persona: '人格面具',
                revelationsInfo: '启示',
                synergy: '协同者',
                wonderweapon: 'WONDER武器',
                maps: '地图',
                article: '攻略',
                scheduleRelease: '上线日程',
                pullPlanner: '抽卡规划器',
                pullSimulator: '契约模拟器',
                materialCalc: '养成计算器',
                defenseCalc: '防御力降低计算器',
                criticalCalc: '暴击率计算器',
                revelationSetting: '启示分享',
                shareHub: '\u5206\u4EAB',
                pullTrackerIndividual: '契约记录',
                pullTrackerGlobal: '全服统计',
                payCalc: '充值计算器',
                tier: '强度榜',
                tacticLibrary: '战术库',
                tacticMaker: '战术编辑器',
                astrolabe: '星盘试炼',
                velvetTrial: '天鹅绒试炼',
                gallery: '画廊',
                about: '关于'
            }
        };

        // 현재 언어의 텍스트 가져오기
        const texts = spanish ? window.I18N_NAV_ES : (i18n[currentLang] || i18n.kr);
        const esAlternate = document.querySelector('link[rel="alternate"][hreflang="es"]');
        const localizedHref = (url) => spanish?.resolveRoute?.(url) || url;

        const krLikeMenus = [
            'character', 'persona', 'revelations-info', 'synergy', 'wonderweapon', 'maps', 'article',
            'pullSimulator', 'material-calc', 'defense-calc', 'critical-calc', 'share', 'pullTracker', 'pay-calc',
            'tier', 'tactic-library', 'tactic-maker', 'astrolabe', 'velvet-trial',
            'gallery', 'about'
        ];

        const cnMenus = krLikeMenus.filter((key) => !['pay-calc'].includes(key));

        const availableMenus = {
            kr: krLikeMenus,
            en: [
                'character', 'persona', 'revelations-info', 'synergy', 'wonderweapon', 'maps', 'article',
                'schedule-release', 'pull-calc', 'pullSimulator', 'material-calc', 'defense-calc', 'critical-calc', 'share', 'pullTracker',
                'tier', 'tactic-library', 'tactic-maker', 'astrolabe', 'velvet-trial',
                'gallery', 'about'
            ],
            jp: [
                'character', 'persona', 'revelations-info', 'synergy', 'wonderweapon', 'maps', 'article',
                'schedule-release', 'pull-calc', 'pullSimulator', 'material-calc', 'defense-calc', 'critical-calc', 'share', 'pullTracker',
                'tier', 'tactic-library', 'tactic-maker', 'astrolabe', 'velvet-trial',
                'gallery', 'about'
            ],
            cn: cnMenus
        };

        const currentMenus = availableMenus[currentLang] || availableMenus.kr;

        // 섹션 정의 (각 아이템에 개별 아이콘)
        const sections = [
            {
                key: 'guide',
                labelKey: 'sectionGuide',
                items: [
                    { key: 'character', textKey: 'character', icon: 'guaidao.png', url: `/${currentLang}/character/` },
                    { key: 'persona', textKey: 'persona', icon: 'persona2.png', url: `/${currentLang}/persona/` },
                    { key: 'revelations-info', textKey: 'revelationsInfo', icon: 'qishi.png', url: `/${currentLang}/revelations/` },
                    { key: 'synergy', textKey: 'synergy', icon: 'synergy.png', url: `/${currentLang}/synergy/` },
                    { key: 'wonderweapon', textKey: 'wonderweapon', icon: 'wonder-weapon.png', url: `/${currentLang}/wonder-weapon/` },
                    { key: 'maps', textKey: 'maps', icon: 'maps.png', url: `/${currentLang}/maps/` },
                    { key: 'article', textKey: 'article', icon: 'article.png', url: `/${currentLang}/article/` }
                ]
            },
            {
                key: 'tools',
                labelKey: 'sectionTools',
                items: [
                    { key: 'schedule-release', textKey: 'scheduleRelease', icon: 'schedule.png', url: `/${currentLang}/schedule/` },
                    { key: 'pull-calc', textKey: 'pullPlanner', icon: 'pull-calc.png', url: `/${currentLang}/pull-calc/` },
                    { key: 'pullSimulator', textKey: 'pullSimulator', icon: 'pull-stat.png', url: `https://sim.lufel.net/${spanish ? 'en' : currentLang}/`, external: true },
                    { key: 'material-calc', textKey: 'materialCalc', icon: 'material.png', url: `/${currentLang}/material-calc/` },
                    { key: 'defense-calc', textKey: 'defenseCalc', icon: 'defense-calc.png', url: `/${currentLang}/defense-calc/` },
                    { key: 'critical-calc', textKey: 'criticalCalc', icon: 'critical.png', url: `/${currentLang}/critical-calc/` },
                    { key: 'share', textKey: 'shareHub', icon: 'shouji-shemei01.png', url: `/${currentLang}/share/` },
                    { key: 'pullTracker', textKey: 'pullTracker', icon: (currentLang === 'en' || currentLang === 'jp') ? 'pull.png' : 'jiaohu-dollMachine.png', url: `/${currentLang}/pull-tracker/` },
                    { key: 'pay-calc', textKey: 'payCalc', icon: 'calculator.png', url: `/${currentLang}/pay-calc/` }
                ]
            },
            {
                key: 'meta',
                labelKey: 'sectionMeta',
                items: [
                    { key: 'tier', textKey: 'tier', icon: 'tier.png', url: `/${currentLang}/tier/` },
                    { key: 'tactic-library', textKey: 'tacticLibrary', icon: 'tactic.png', url: `/${currentLang}/tactic/library/` },
                    { key: 'tactic-maker', textKey: 'tacticMaker', icon: 'tactic-maker.png', url: `/${currentLang}/tactic-maker/` },
                    { key: 'astrolabe', textKey: 'astrolabe', icon: 'astrolabe.png', url: `/${currentLang}/astrolabe/` },
                    { key: 'velvet-trial', textKey: 'velvetTrial', icon: 'velvet-trial.png', url: `/${currentLang}/velvet-trial/` }
                ]
            },
            {
                key: 'site',
                labelKey: 'sectionSite',
                items: [
                    { key: 'about', textKey: 'about', icon: 'about.png', url: `/${currentLang}/about/` },
                    { key: 'gallery', textKey: 'gallery', icon: 'gallery.png', url: `/${currentLang}/gallery/` }
                ]
            }
        ];

        // 섹션 HTML 생성
        const buildSectionsHtml = () => {
            const pullTrackerFallbackText = currentLang === 'kr'
                ? '\uacc4\uc57d \ud2b8\ub798\ucee4'
                : (texts.pullTrackerIndividual || 'Pull Tracker');

            return sections.map(section => {
                const visibleItems = section.items.filter(item => currentMenus.includes(item.key) ||
                    (spanish && !item.external && localizedHref(item.url).startsWith('/es/')));
                if (visibleItems.length === 0) return '';
                return `
                    <div class="nav-section" data-section="${section.key}">
                        <div class="nav-section-header">
                            <span class="nav-section-label">${texts[section.labelKey]}</span>
                            ${visibleItems.length > 1 ? `
                            <svg class="nav-section-chevron" viewBox="0 0 24 24" fill="currentColor"><path d="M7 10l5 5 5-5z"/></svg>
                            ` : '<span class="nav-section-chevron-spacer"></span>'}
                        </div>
                        <div class="nav-section-items">
                            ${visibleItems.map(item => `
                                <a href="${item.external ? item.url : BASE_URL + localizedHref(item.url)}" class="nav-section-item" data-nav="${item.key}">
                                    <img fetchpriority="low" ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/nav/${item.icon}`, '22px')} alt="" class="nav-item-icon" />
                                    <span>${texts[item.textKey] || (item.key === 'pullTracker' ? pullTrackerFallbackText : item.textKey)}</span>
                                </a>
                            `).join('')}
                        </div>
                    </div>
                `;
            }).join('');
        };

        const shouldStartPinned = window.innerWidth > 1440 && localStorage.getItem('navPinned') !== 'false';

        const navTemplate = `
            <nav class="main-nav${shouldStartPinned ? ' nav-pinned' : ''}">
                <a class="logo-container" href="${BASE_URL}${homeHref}">
                    <img src="${BASE_URL}/assets/img/logo/lufel.webp" alt="logo" />
                    <img src="${BASE_URL}/assets/img/logo/lufelnet.png" alt="logo-text" />
                </a>
                ${buildSectionsHtml()}
                <div class="nav-spacer"></div>
                <div class="nav-bg"></div>
                <!-- language selector -->
                <div class="language-selector-container">
                    <div class="custom-select">
                        <button type="button" class="selected-option" aria-expanded="false" aria-controls="nav-language-options">
                            <img src="${BASE_URL}/assets/img/flags/${spanish ? 'es' : currentLang}.png" alt="" class="flag-icon">
                            <span>${this.getLanguageSelectorLabel(spanish ? 'es' : currentLang)}</span>
                        </button>
                        <div class="options-container" id="nav-language-options" inert>
                            <div class="option ${currentLang === 'kr' ? 'selected' : ''}" data-value="kr" role="button" tabindex="0" onclick="return false;">
                                <img src="${BASE_URL}/assets/img/flags/kr.png" alt="kr" class="flag-icon">
                                <span>한국어</span>
                            </div>

                            <div class="option ${!spanish && currentLang === 'en' ? 'selected' : ''}" data-value="en" role="button" tabindex="0" onclick="return false;">
                                <img src="${BASE_URL}/assets/img/flags/en.png" alt="en" class="flag-icon">
                                <span>English</span>
                            </div>
                            <div class="option ${currentLang === 'jp' ? 'selected' : ''}" data-value="jp" role="button" tabindex="0" onclick="return false;">
                                <img src="${BASE_URL}/assets/img/flags/jp.png" alt="jp" class="flag-icon">
                                <span>日本語</span>
                            </div>
                            <div class="option ${currentLang === 'cn' ? 'selected' : ''}" data-value="cn" role="button" tabindex="0" onclick="return false;">
                                <img src="${BASE_URL}/assets/img/flags/cn.png" alt="cn" class="flag-icon">
                                <span>中文(Beta)</span>
                            </div>
                            <a class="option${spanish ? ' selected' : ''}" data-value="es" lang="es" href="${esAlternate?.getAttribute('href') || BASE_URL + '/es/'}"><img src="${BASE_URL}/assets/img/flags/es.png" alt="" class="flag-icon"><span>${this.getLanguageSelectorLabel('es')}</span></a>
                        </div>
                    </div>
                    <!-- PC nav toggle icon -->
                    <div class="nav-toggle-separator"></div>
                    <button class="nav-toggle-btn" aria-label="${menuLabel || 'Menu'}">
                    <div class="nav-toggle-icon-wrapper" aria-hidden="true">
                        <svg class="nav-toggle-icon open" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18 3a3 3 0 0 1 2.995 2.824l.005 .176v12a3 3 0 0 1 -2.824 2.995l-.176 .005h-12a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-12a3 3 0 0 1 2.824 -2.995l.176 -.005h12zm0 2h-9v14h9a1 1 0 0 0 .993 -.883l.007 -.117v-12a1 1 0 0 0 -.883 -.993l-.117 -.007zm-4.387 4.21l.094 .083l2 2a1 1 0 0 1 .083 1.32l-.083 .094l-2 2a1 1 0 0 1 -1.497 -1.32l.083 -.094l1.292 -1.293l-1.292 -1.293a1 1 0 0 1 -.083 -1.32l.083 -.094a1 1 0 0 1 1.32 -.083z" />
                        </svg>
                        <svg class="nav-toggle-icon close" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18 3a3 3 0 0 1 2.995 2.824l.005 .176v12a3 3 0 0 1 -2.824 2.995l-.176 .005h-12a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-12a3 3 0 0 1 2.824 -2.995l.176 -.005h12zm0 2h-9v14h9a1 1 0 0 0 .993 -.883l.007 -.117v-12a1 1 0 0 0 -.883 -.993l-.117 -.007zm-2.293 4.293a1 1 0 0 1 .083 1.32l-.083 .094l-1.292 1.293l1.292 1.293a1 1 0 0 1 .083 1.32l-.083 .094a1 1 0 0 1 -1.32 .083l-.094 -.083l-2 -2a1 1 0 0 1 -.083 -1.32l.083 -.094l2 -2a1 1 0 0 1 1.414 0z" />
                        </svg>
                    </div>
                </button>
                </div>
                <div class="nav-scroll-thumb" aria-hidden="true"></div>
            </nav>
        `;

        document.querySelector('#nav-container').innerHTML = navTemplate;
        const mainNavEl = document.querySelector('#nav-container .main-nav');
        const shareLink = mainNavEl?.querySelector('a[data-nav="share"]');
        if (shareLink) {
            shareLink.dataset.shareLang = spanish ? 'es' : currentLang;
            window.ShareHub?.syncMenuLink();
        }
        if (mainNavEl) {
            // Prevent first-paint layout shift before nav CSS applies.
            mainNavEl.style.position = 'fixed';
            mainNavEl.style.top = '0';
        }
        this.initNavScrollThumb();

        // sword animation 초기화


        // 로고는 기본 링크 동작을 사용 (중간 클릭/우클릭 메뉴 지원)

        // 언어 드롭다운 토글
        const languageButton = mainNavEl.querySelector('.selected-option');
        if (!languageButton.hasAttribute('data-event-bound')) {
            languageButton.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const optionsContainer = mainNavEl.querySelector('.options-container');
                const open = optionsContainer.classList.toggle('active');
                optionsContainer.inert = !open;
                e.currentTarget.setAttribute('aria-expanded', String(open));
            });
            languageButton.setAttribute('data-event-bound', 'true');
        }

        // 언어 선택 옵션 이벤트
        mainNavEl.querySelectorAll('.language-selector-container .option').forEach(option => {
            if (!option.hasAttribute('data-event-bound')) {
                option.addEventListener('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    if (this.classList.contains('disabled')) return;
                    const lang = this.getAttribute('data-value');
                    Navigation.selectLanguage(lang, e);
                });
                if (option.getAttribute('role') === 'button') {
                    option.addEventListener('keydown', event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            option.click();
                        }
                    });
                }
                option.setAttribute('data-event-bound', 'true');
            }
        });

        // PC nav toggle button
        const navToggleBtn = document.querySelector('.nav-toggle-btn');
        if (navToggleBtn && !navToggleBtn.hasAttribute('data-event-bound')) {
            navToggleBtn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                const mainNav = document.querySelector('.main-nav');
                const body = document.body;

                if (mainNav.classList.contains('nav-pinned')) {
                    mainNav.classList.remove('nav-pinned');
                    body.classList.remove('nav-expanded');
                    localStorage.setItem('navPinned', 'false');
                } else {
                    mainNav.classList.add('nav-pinned');
                    body.classList.add('nav-expanded');
                    localStorage.setItem('navPinned', 'true');
                }
            });
            navToggleBtn.setAttribute('data-event-bound', 'true');
        }

        // Restore nav pinned state (PC only)
        if (window.innerWidth > 1440) {
            const navPinned = localStorage.getItem('navPinned');
            if (navPinned !== 'false') {
                document.querySelector('.main-nav')?.classList.add('nav-pinned');
                document.body.classList.add('nav-expanded');
            }
        }

        // 섹션 접기 상태 복원
        const collapsedSections = JSON.parse(localStorage.getItem('navCollapsedSections') || '[]');
        collapsedSections.forEach(sectionKey => {
            const section = document.querySelector(`.nav-section[data-section="${sectionKey}"]`);
            if (section) section.classList.add('collapsed');
        });

        // 섹션 토글 이벤트
        document.querySelectorAll('.nav-section-header').forEach(header => {
            header.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const section = header.closest('.nav-section');
                // 아이템이 1개인 섹션은 토글하지 않음
                const items = section.querySelectorAll('.nav-section-item');
                if (items.length <= 1) return;

                const itemsContainer = section.querySelector('.nav-section-items');
                if (itemsContainer) {
                    const previousTransition = itemsContainer.style.transition;
                    itemsContainer.style.transition = 'none';
                    itemsContainer.style.setProperty('--nav-section-height', `${itemsContainer.scrollHeight}px`);
                    void itemsContainer.offsetHeight;
                    itemsContainer.style.transition = previousTransition;
                    void itemsContainer.offsetHeight;
                }
                section.classList.toggle('collapsed');
                const collapsed = [...document.querySelectorAll('.nav-section.collapsed')].map(el => el.dataset.section);
                localStorage.setItem('navCollapsedSections', JSON.stringify(collapsed));
                requestAnimationFrame(() => Navigation.initNavScrollThumb());
            });
        });

        // 활성 페이지 처리
        const menuLinks = [...mainNavEl.querySelectorAll('a.nav-section-item')];
        const matchingLink = menuLinks.find(link => link.origin === location.origin && link.pathname === location.pathname);
        if (matchingLink || activePage) {
            // 이전 data-nav 값과의 호환성 매핑
            const activePageAliases = {
                'revelations': 'revelations-info',
                'tactic': 'tactic-maker',
                'tactics': 'tactic-library',
                'schedule': 'schedule-release',
                'pullTracker': 'pullTracker',
                'pullTracker_individual': 'pullTracker',
                'pullTracker_global': 'pullTracker',
                'share': 'share',
                'share-character': 'share',
                'revelation-setting': 'share',
                'tier-list': 'tier',
                'tier-maker': 'tier',
                'home': null,
                'gallery': 'gallery'
            };

            const resolved = Object.hasOwn(activePageAliases, activePage)
                ? activePageAliases[activePage]
                : activePage;

            if (matchingLink || resolved) {
                const activeItem = matchingLink || mainNavEl.querySelector(`.nav-section-item[data-nav="${resolved}"]`);
                if (activeItem) {
                    activeItem.classList.add('active');
                    const marker = document.createElement('i');
                    marker.className = 'nav-active-sword';
                    marker.setAttribute('aria-hidden', 'true');
                    activeItem.appendChild(marker);

                    // 부모 섹션이 접혀있으면 펼치기
                    const parentSection = activeItem.closest('.nav-section');
                    if (parentSection) {
                        parentSection.classList.remove('collapsed');
                        parentSection.classList.add('has-active');
                    }
                }
            }
        }

        this.initSwordAnimation();

        // 스크롤 이벤트 처리
        let lastScroll = 0;
        let scrollPosition = 0;

        window.addEventListener('scroll', () => {
            if (window.innerWidth <= 1440) {
                const currentScroll = window.pageYOffset;
                const header = document.querySelector('.mobile-header');

                if (currentScroll > lastScroll && currentScroll > 60) {
                    header.classList.add('hide');
                } else {
                    header.classList.remove('hide');
                }
                lastScroll = currentScroll;
            }
        });

        // 햄버거 메뉴 이벤트
        hamburgerBtn.addEventListener('click', () => {
            const nav = document.querySelector('.main-nav');
            const header = document.querySelector('.mobile-header');

            const willOpen = !hamburgerBtn.classList.contains('active');

            hamburgerBtn.classList.toggle('active');
            nav.classList.toggle('active');
            header.classList.toggle('active');

            if (willOpen) {
                nav.style.webkitOverflowScrolling = 'auto';
                nav.scrollTop = 0;
                void nav.offsetHeight;
                nav.style.webkitOverflowScrolling = 'touch';

                if (window.innerWidth <= 768) {
                    scrollPosition = window.scrollY || window.pageYOffset;
                    document.documentElement.classList.add('nav-locked');
                    document.body.classList.add('nav-locked');
                    document.body.style.top = `-${scrollPosition}px`;
                    document.body.style.position = 'fixed';
                    document.body.style.width = '100%';
                }
            } else {
                if (window.innerWidth <= 768) {
                    document.documentElement.classList.remove('nav-locked');
                    document.body.classList.remove('nav-locked');
                    document.body.style.position = '';
                    document.body.style.top = '';
                    document.body.style.width = '';
                    window.scrollTo(0, scrollPosition || 0);
                }
            }
        });

        // 모바일에서 메뉴 아이템 클릭시 메뉴 닫기
        document.querySelectorAll('.nav-section-item').forEach(item => {
            item.addEventListener('click', () => {
                if (window.innerWidth <= 1440) {
                    const nav = document.querySelector('.main-nav');
                    const hamburgerBtn = document.querySelector('.hamburger-btn');
                    nav.classList.remove('active');
                    hamburgerBtn.classList.remove('active');
                    if (window.innerWidth <= 1200) {
                        document.documentElement.classList.remove('nav-locked');
                        document.body.classList.remove('nav-locked');
                        document.body.style.position = '';
                        document.body.style.top = '';
                        document.body.style.width = '';
                        window.scrollTo(0, scrollPosition || 0);
                    }
                }
            });
        });

        // Footer 번역 적용
        this.updateFooterTranslation();
        requestAnimationFrame(() => this.initNavScrollThumb());
    }

    static initNavScrollThumb() {
        const nav = document.querySelector('.main-nav');
        if (!nav) return;

        let thumb = nav.querySelector('.nav-scroll-thumb');
        if (!thumb) {
            thumb = document.createElement('div');
            thumb.className = 'nav-scroll-thumb';
            thumb.setAttribute('aria-hidden', 'true');
            nav.appendChild(thumb);
        }

        const getThumbMetrics = () => {
            const scrollHeight = nav.scrollHeight;
            const clientHeight = nav.clientHeight;
            const maxScroll = scrollHeight - clientHeight;
            const hasScroll = maxScroll > 0;
            const minThumbHeight = 32;
            const thumbHeight = hasScroll
                ? Math.max(minThumbHeight, Math.round((clientHeight / scrollHeight) * clientHeight))
                : 0;

            return {
                hasScroll,
                maxScroll,
                thumbHeight,
                maxThumbTop: Math.max(clientHeight - thumbHeight, 0)
            };
        };

        let dragState = null;

        const updateThumb = () => {
            if (!nav.isConnected || !thumb.isConnected) return;

            const { hasScroll, maxScroll, thumbHeight, maxThumbTop } = getThumbMetrics();
            nav.classList.toggle('has-scroll', hasScroll);
            const navRect = nav.getBoundingClientRect();
            const thumbLeft = Math.round(navRect.right - 11);

            if (!hasScroll || navRect.width <= 0 || navRect.height <= 0) {
                thumb.style.display = 'none';
                thumb.style.height = '0';
                thumb.style.top = `${Math.round(navRect.top)}px`;
                thumb.style.left = `${thumbLeft}px`;
                return;
            }

            const thumbTop = maxThumbTop > 0 ? Math.round((nav.scrollTop / maxScroll) * maxThumbTop) : 0;

            thumb.style.display = 'block';
            thumb.style.height = `${thumbHeight}px`;
            thumb.style.top = `${Math.round(navRect.top + thumbTop)}px`;
            thumb.style.left = `${thumbLeft}px`;
        };

        const syncScrollToPointer = (clientY) => {
            if (!dragState) return;

            const { hasScroll, maxScroll, maxThumbTop } = getThumbMetrics();
            if (!hasScroll) return;

            const navRect = nav.getBoundingClientRect();
            const thumbTop = Math.min(
                Math.max(clientY - navRect.top - dragState.pointerOffsetY, 0),
                maxThumbTop
            );

            nav.scrollTop = maxThumbTop > 0
                ? (thumbTop / maxThumbTop) * maxScroll
                : 0;
            updateThumb();
        };

        const endThumbDrag = (pointerId) => {
            if (!dragState || (pointerId !== undefined && dragState.pointerId !== pointerId)) {
                return;
            }

            const activePointerId = dragState.pointerId;
            dragState = null;
            nav.classList.remove('is-scroll-dragging');
            thumb.classList.remove('is-dragging');

            if (typeof thumb.hasPointerCapture === 'function' && thumb.hasPointerCapture(activePointerId)) {
                thumb.releasePointerCapture(activePointerId);
            }

            requestAnimationFrame(updateThumb);
        };

        updateThumb();

        if (!nav.hasAttribute('data-scroll-thumb-bound')) {
            nav.addEventListener('scroll', updateThumb, { passive: true });
            nav.addEventListener('click', () => requestAnimationFrame(updateThumb));
            nav.addEventListener('mouseenter', updateThumb);
            if ('ResizeObserver' in window) {
                const observer = new ResizeObserver(updateThumb);
                observer.observe(nav);
                for (const child of nav.children) {
                    if (child !== thumb) observer.observe(child);
                }
            } else {
                nav.addEventListener('mousemove', updateThumb);
            }
            nav.addEventListener('transitionend', (e) => {
                if (e.propertyName === 'width') {
                    updateThumb();
                }
            });

            thumb.addEventListener('pointerdown', (event) => {
                if (event.pointerType === 'mouse' && event.button !== 0) {
                    return;
                }

                updateThumb();
                if (thumb.style.display === 'none') {
                    return;
                }

                const thumbRect = thumb.getBoundingClientRect();
                dragState = {
                    pointerId: event.pointerId,
                    pointerOffsetY: Math.min(
                        Math.max(event.clientY - thumbRect.top, 0),
                        thumbRect.height || 0
                    )
                };

                nav.classList.add('is-scroll-dragging');
                thumb.classList.add('is-dragging');

                if (typeof thumb.setPointerCapture === 'function') {
                    thumb.setPointerCapture(event.pointerId);
                }

                event.preventDefault();
                event.stopPropagation();
                syncScrollToPointer(event.clientY);
            });

            thumb.addEventListener('pointermove', (event) => {
                if (!dragState || dragState.pointerId !== event.pointerId) {
                    return;
                }

                event.preventDefault();
                syncScrollToPointer(event.clientY);
            });

            thumb.addEventListener('pointerup', (event) => {
                endThumbDrag(event.pointerId);
            });
            thumb.addEventListener('pointercancel', (event) => {
                endThumbDrag(event.pointerId);
            });
            thumb.addEventListener('lostpointercapture', () => {
                endThumbDrag();
            });
            window.addEventListener('resize', updateThumb);
            window.addEventListener('load', updateThumb);
            nav.setAttribute('data-scroll-thumb-bound', 'true');
        }
    }

    // 현재 언어 감지 함수
    static getCurrentLanguage() {
        if (window.__LUFEL_SPANISH_PAGE__) return window.__LUFEL_SPANISH_PAGE__.dataLanguage;
        const pathLang = window.location.pathname.split('/')[1];
        if (['kr', 'en', 'jp', 'cn'].includes(pathLang)) {
            return pathLang;
        }

        const urlParams = new URLSearchParams(window.location.search);
        const urlLang = urlParams.get('lang');
        if (urlLang && ['kr', 'en', 'jp', 'cn'].includes(urlLang)) {
            return urlLang;
        }

        const savedLang = localStorage.getItem('preferredLanguage');
        if (savedLang && ['kr', 'en', 'jp', 'cn'].includes(savedLang)) {
            return savedLang;
        }

        const browserLang = navigator.language.toLowerCase();
        if (browserLang.startsWith('ko')) return 'kr';
        if (browserLang.startsWith('ja')) return 'jp';
        if (browserLang.startsWith('zh')) return 'cn';
        if (browserLang.startsWith('en')) return 'en';

        return 'kr';
    }

    static sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // 언어 선택 함수
    static async selectLanguage(lang, event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
        }

        const requestedLanguage = String(lang || '').toLowerCase();
        const safeLang = ['kr', 'en', 'jp', 'cn', 'es'].includes(requestedLanguage) ? requestedLanguage : 'kr';
        try {
            if (safeLang === 'es') localStorage.setItem('preferredDisplayLanguage', 'es');
            else localStorage.removeItem('preferredDisplayLanguage');
            const dataLang = safeLang === 'es' ? 'en' : safeLang;
            localStorage.setItem('preferredLanguage', dataLang);
            localStorage.setItem('preferred_language', dataLang);
        } catch (_) {}
        if (safeLang === 'es' || window.__LUFEL_SPANISH_PAGE__) {
            const code = ({kr:'ko', jp:'ja', cn:'zh-CN', en:'en', es:'es'})[safeLang];
            const link = code && document.querySelector(`link[rel="alternate"][hreflang="${code}"]`);
            if (!link && code) {
                window.location.assign(BASE_URL + '/' + safeLang + '/');
                return;
            }
            if (link) {
                const destination = new URL(link.href);
                const next = new URL(window.location.href);
                next.pathname = destination.pathname;
                next.searchParams.delete('lang');
                next.searchParams.delete('v');
                for (const [key, value] of destination.searchParams) next.searchParams.set(key, value);
                window.location.assign(next.href);
            }
            return;
        }

        const optionsContainer = document.querySelector('.options-container');
        if (optionsContainer) {
            optionsContainer.classList.remove('active');
        }

        const currentUrl = new URL(window.location.href);
        const currentPath = currentUrl.pathname;
        const currentParams = new URLSearchParams(currentUrl.search);
        currentParams.delete('lang');
        currentParams.delete('v');
        currentParams.delete('weapon');

        let nextPath = currentPath;
        const langPrefixMatch = currentPath.match(/^\/(kr|en|jp|cn)(\/.*)?$/i);

        if (langPrefixMatch) {
            const remainingPath = langPrefixMatch[2] || '/';
            nextPath = `/${safeLang}${remainingPath}`;
        } else if (currentPath === '/') {
            nextPath = `/${safeLang}/`;
        } else {
            const isDetailFallback = /^\/character\.html$/i.test(currentPath) || /^\/article\/view\/?$/i.test(currentPath);
            if (!isDetailFallback) {
                nextPath = `/${safeLang}${currentPath}`;
            }
        }

        const query = currentParams.toString();
        const hash = currentUrl.hash || '';
        window.location.href = `${nextPath}${query ? `?${query}` : ''}${hash}`;
    }

    static initSwordAnimation() {
        const nav = document.querySelector('.main-nav');
        const warmMotion = () => {
            if (desktopSword.matches && !window.gsap) window.loadLufelGSAP?.();
        };
        nav.addEventListener('pointerenter', warmMotion, { once: true });
        nav.addEventListener('focusin', warmMotion, { once: true });
        if (menuArrival && desktopSword.matches) {
            const arrival = menuArrival;
            menuArrival = null;
            nav.classList.add('nav-arriving');
            const selected = nav.querySelector('.nav-section-item.active');
            if (selected) {
                selected.classList.add('nav-filling');
                warmMotion();
                const reveal = () => {
                    if (selected.isConnected && selected.classList.contains('nav-filling') && desktopSword.matches) {
                        animateMenuFill(selected);
                    } else {
                        selected.classList.remove('nav-filling');
                    }
                };
                const reset = () => selected.classList.remove('nav-filling');
                window.addEventListener('pagehide', reset, { once: true });
                if (document.documentElement.hasAttribute('data-page-entrance')) {
                    document.addEventListener('lufel:entrance-visible', reveal, { once: true });
                } else requestAnimationFrame(reveal);
            }
            requestAnimationFrame(async () => {
                nav.scrollTop = arrival.scrollTop;
                await menuTransitionFinished;
                nav.classList.remove('nav-arriving');
            });
        }

        let pendingMenuUrl;
        let spinnerTimer;
        let spinner;
        const clearSpinner = () => {
            clearTimeout(spinnerTimer);
            spinner?.remove();
            spinner = null;
        };
        const waitForDocument = () => {
            clearSpinner();
            spinnerTimer = setTimeout(() => {
                spinner = document.createElement('i');
                spinner.className = 'nav-loading-spinner';
                spinner.setAttribute('aria-hidden', 'true');
                document.body.appendChild(spinner);
            }, 120);
        };
        window.addEventListener('pagehide', clearSpinner);
        window.addEventListener('pageshow', clearSpinner);
        window.addEventListener('keydown', event => {
            if (event.key === 'Escape') clearSpinner();
        });
        window.navigation?.addEventListener('navigate', event => {
            clearSpinner();
            const isMenuNavigation = !event.destination.sameDocument && event.destination.url === pendingMenuUrl;
            pendingMenuUrl = null;
            if (isMenuNavigation) {
                event.signal.addEventListener('abort', clearSpinner, { once: true });
                waitForDocument();
            }
        });
        let cancelFlight;
        nav.addEventListener('click', event => {
            const link = event.target.closest('a.nav-section-item[href]');
            if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
                event.shiftKey || event.altKey || link.target || link.origin !== location.origin) return;
            cancelFlight?.();
            if (link.classList.contains('active')) return;
            pendingMenuUrl = link.href;
            if (!desktopSword.matches) {
                if (!window.navigation) waitForDocument();
                return;
            }
            event.preventDefault();
            warmMotion();

            // The target row supplies the exact landing coordinates, even in a scrolled menu.
            const anchor = document.createElement('i');
            anchor.className = 'nav-active-sword';
            anchor.setAttribute('aria-hidden', 'true');
            link.appendChild(anchor);
            nav.classList.add('nav-departing');
            const sword = anchor.cloneNode(false);
            sword.classList.add('nav-sword-flight');
            document.body.appendChild(sword);

            const prefetch = document.createElement('link');
            prefetch.rel = 'prefetch';
            prefetch.as = 'document';
            prefetch.href = link.href;
            document.head.appendChild(prefetch);

            let frame;
            const positionSword = () => {
                const rect = anchor.getBoundingClientRect();
                sword.style.left = rect.left + 'px';
                sword.style.top = rect.top + 'px';
                frame = requestAnimationFrame(positionSword);
            };
            positionSword();
            const flight = sword.animate([
                { transform: 'translate(500px, -500px) rotate(-45deg)' },
                { transform: 'translate(0, 0) rotate(0deg)' }
            ], { duration: 150, easing: 'cubic-bezier(0.05, 0, 0.2, 1)', fill: 'forwards' });
            const cleanup = () => {
                cancelAnimationFrame(frame);
                flight.cancel();
                sword.remove();
                anchor.remove();
                prefetch.remove();
                nav.classList.remove('nav-departing', 'nav-landed');
                window.removeEventListener('pagehide', cleanup);
                window.removeEventListener('keydown', onEscape);
                cancelFlight = null;
                departingMenuUrl = null;
            };
            const onEscape = event => { if (event.key === 'Escape') cleanup(); };
            cancelFlight = cleanup;
            window.addEventListener('keydown', onEscape);
            window.addEventListener('pagehide', cleanup, { once: true });
            flight.finished.then(() => {
                if (cancelFlight !== cleanup) return;
                cancelAnimationFrame(frame);
                nav.classList.add('nav-landed');
                departingMenuUrl = link.href;
                try {
                    sessionStorage.setItem('lufel-nav-arrival', JSON.stringify({ url: link.href, scrollTop: nav.scrollTop }));
                } catch (_) { }
                if (!window.navigation) waitForDocument();
                location.assign(link.href);
            }, () => {});
        });
    }

    // Footer 번역 함수
    static updateFooterTranslation() {
        if (window.__LUFEL_SPANISH_PAGE__) return;
        const currentLang = Navigation.getCurrentLanguage();

        const footerTranslations = {
            kr: {
                disclaimer: "※ 루페르넷은 개인이 만든 비공식 페르소나5X 정보 제공 사이트로 게임의 콘텐츠와 소재의 트레이드마크와 저작권은 SEGA·ATLUS·Perfect World Games에 있습니다.",
                contact: `✉️ contact : superphil722@gmail.com　💬 <a href="https://discord.gg/8S8pnv2MsH" target="_blank" class="discord-link">Discord</a>　@AbsolRoot　<a id="footer-privacy-link" class="privacy-link" href="/privacy.html">개인정보처리방침</a>　<a href="/about/" class="discord-link">사이트 지원</a>`,
                privacy: '개인정보처리방침'
            },
            en: {
                disclaimer: "※ LufelNet is an unofficial Persona 5X information site created by individuals. The trademarks and copyrights of game content and materials belong to SEGA·ATLUS·Perfect World Games.",
                contact: `✉️ contact : superphil722@gmail.com　💬 <a href="https://discord.gg/8S8pnv2MsH" target="_blank" class="discord-link">Discord</a>　@AbsolRoot　<a id="footer-privacy-link" class="privacy-link" href="/privacy.html">Privacy Policy</a>　<a href="/about/" target="_blank" class="discord-link">Support</a>`,
                privacy: 'Privacy Policy'
            },
            jp: {
                disclaimer: "※ ルフェルネットは個人が作成した非公式ペルソナ5X情報提供サイトで、ゲームのコンテンツと素材の商標と著作権はSEGA·ATLUS·Perfect World Gamesに帰属します。",
                contact: `✉️ contact : superphil722@gmail.com　💬 <a href="https://discord.gg/8S8pnv2MsH" target="_blank" class="discord-link">Discord</a>　@AbsolRoot　<a id="footer-privacy-link" class="privacy-link" href="/privacy.html">プライバシーポリシー</a>　<a href="/about/" target="_blank" class="discord-link">Support</a>`,
                privacy: 'プライバシーポリシー'
            },
            cn: {
                disclaimer: "※ 路菲尔网是由个人制作的非官方《女神异闻录5X》信息站。游戏内容与素材的商标及版权归 SEGA·ATLUS·Perfect World Games 所有。",
                contact: `✉️ contact : superphil722@gmail.com　💬 <a href="https://discord.gg/8S8pnv2MsH" target="_blank" class="discord-link">Discord</a>　@AbsolRoot　<a id="footer-privacy-link" class="privacy-link" href="/privacy.html">隐私政策</a>　<a href="/cn/about/" target="_blank" class="discord-link">支持网站</a>`,
                privacy: '隐私政策'
            }
        };

        const translation = footerTranslations[currentLang];
        if (!translation) return;

        const disclaimerElement = document.getElementById('footer-disclaimer');
        const contactElement = document.getElementById('footer-contact');

        if (disclaimerElement) {
            disclaimerElement.innerHTML = translation.disclaimer;
        }
        if (contactElement) {
            contactElement.innerHTML = translation.contact;
        }
        const privacyElement = document.getElementById('footer-privacy-link');
        if (privacyElement) {
            privacyElement.textContent = translation.privacy;
        }
    }
}

// Animate only the selected row's paint; text, sword and hit target stay in place.
function animateMenuFill(link) {
    link.classList.add('nav-filling');
    const fill = document.createElement('i');
    fill.className = 'nav-selection-fill';
    fill.setAttribute('aria-hidden', 'true');
    link.prepend(fill);
    const clear = () => {
        fill.remove();
        link.classList.remove('nav-filling');
    };
    // Run the quadratic ease-out on the compositor while the new page initializes.
    const tween = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: 300, easing: 'cubic-bezier(0.333333, 0.666667, 0.666667, 1)', fill: 'forwards'
    });
    tween.onfinish = tween.oncancel = clear;
}

const desktopSword = matchMedia('(min-width: 1441px) and (prefers-reduced-motion: no-preference)');
let departingMenuUrl;
let menuArrival;
let menuTransitionFinished;
try {
    const arrival = JSON.parse(sessionStorage.getItem('lufel-nav-arrival'));
    sessionStorage.removeItem('lufel-nav-arrival');
    if (arrival?.url === location.href && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
        menuArrival = arrival;
    }
} catch (_) { }

window.addEventListener('pageswap', event => {
    if (event.viewTransition && (!departingMenuUrl || departingMenuUrl !== event.activation?.entry?.url || document.querySelector('.nav-loading-spinner'))) {
        event.viewTransition.skipTransition();
    }
});
window.addEventListener('pagereveal', event => {
    if (!event.viewTransition) return;
    menuTransitionFinished = event.viewTransition.finished;
    const root = document.documentElement;
    if (root.hasAttribute('data-page-entrance')) {
        root.classList.add('nav-transition-waiting');
        const reveal = () => root.classList.remove('nav-transition-waiting');
        document.addEventListener('lufel:entrance-visible', reveal, { once: true });
        setTimeout(reveal, 120);
    }
});
