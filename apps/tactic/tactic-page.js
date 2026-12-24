      /* ========== Global data ========== */
      // Wonder persona 3 slots
      let wonderPersonas = ["","",""];
      
      // Party member info (5 members)
      let partyMembers = [
        { index: 0, name: "원더", order: "1", ritual: "" },
        { index: 1, name: "", order: "2", ritual: "" },
        { index: 2, name: "", order: "3", ritual: "" },
        { index: 3, name: "", order: "4", ritual: "" },
        { index: 4, name: "", order: "-", ritual: "" }
      ];
      
      // Turn data (6 turns). Each turn contains an actions array (auto+manual actions).
      let turns = [];
      for (let i = 0; i < 6; i++) {
        turns.push({
          turn: i + 1,
          actions: [
            /* Example: { type: 'auto', character: 'Wonder', action: '', wonderPersona: '' } */
          ]
        });
      }

      // 현재 언어 감지 함수
      function getTacticDataLanguage() {
        if (window.__LUFEL_SPANISH_PAGE__) return 'en';
        if (typeof LanguageRouter !== 'undefined' && typeof LanguageRouter.getCurrentLanguage === 'function') {
          const routedLang = LanguageRouter.getCurrentLanguage();
          if (routedLang && ['kr', 'en', 'jp', 'cn'].includes(routedLang)) {
            return routedLang;
          }
        }

        // URL 파라미터 체크
        const urlParams = new URLSearchParams(window.location.search);
        const urlLang = urlParams.get('lang');
        if (urlLang && ['kr', 'en', 'jp', 'cn'].includes(urlLang)) {
          return urlLang;
        }
        
        // localStorage 체크
        const savedLang = localStorage.getItem('preferredLanguage');
        if (savedLang && ['kr', 'en', 'jp', 'cn'].includes(savedLang)) {
          return savedLang;
        }
        
        // 기본값
        return 'kr';
      }

      function getI18nValue(key, fallback = '') {
        if (typeof window.t === 'function') {
          return window.t(key, fallback);
        }
        if (window.I18nService && typeof window.I18nService.t === 'function') {
          return window.I18nService.t(key, fallback);
        }
        return fallback;
      }

      function getTacticToggleLabels() {
        return {
          off: getI18nValue('toggleUiHide', '🕶️ 편집 UI 숨김'),
          on: getI18nValue('toggleUiShow', '🔍 편집 UI 표시'),
          title: getI18nValue('toggleUiTitle', '편집 UI 토글')
        };
      }

      window.getTacticToggleLabels = getTacticToggleLabels;

      // 언어별 characters.js를 샌드박스에서 평가해 순수 데이터만 추출
      async function fetchCharactersData(url) {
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

      // KR 데이터를 기본으로, 언어 데이터가 제공하는 표시용 필드만 덮어씀
      function mergeCharacterData(krData, langData) {
        const currentLang = getTacticDataLanguage();

        if (window.CharacterDataUtils && typeof window.CharacterDataUtils.mergeCharacterData === 'function') {
          return window.CharacterDataUtils.mergeCharacterData({
            krData,
            langData,
            lang: currentLang
          });
        }

        return { ...(krData || {}) };
      }

      // 전역 window.characterData/window.characterList를 언어/토글에 맞게 준비
      // setparty.js에서 접근 가능하도록 전역 노출
      let __ensureCharacterDataLoadedPromise = null;
      window.ensureCharacterDataLoaded = async function ensureCharacterDataLoaded() {
        // 이미 실행 중이면 기다림
        if (__ensureCharacterDataLoadedPromise) {
          return await __ensureCharacterDataLoadedPromise;
        }
        
        __ensureCharacterDataLoadedPromise = (async () => {
          const lang = getTacticDataLanguage();
          let forceKR = false;
          try { forceKR = localStorage.getItem('forceKRList') === 'true'; } catch (_) {}
          const isKrLike = (typeof window.isKrLikeLanguage === 'function')
            ? window.isKrLikeLanguage(lang)
            : (lang === 'kr' || lang === 'cn');
          const krUrl = `/data/character_info.js?h=${window.__TACTIC_CHARACTER_INFO_HASH__ || ''}`;
          if (isKrLike) {
            const kr = await fetchCharactersData(krUrl);
            if (!kr) {
              __ensureCharacterDataLoadedPromise = null;
              return false;
            }
            window.characterData = kr.characterData || {};
            window.characterList = kr.characterList || { mainParty: [], supportParty: [] };
            __ensureCharacterDataLoadedPromise = null;
            return true;
          }
          const langDataPath = (lang === 'en' || lang === 'jp')
            ? '/data/character_info_glb.js'
            : `/data/${lang}/characters/characters.js`;
          const [kr, lg] = await Promise.all([
            fetchCharactersData(krUrl),
            fetchCharactersData(`${langDataPath}?v=${APP_VERSION}`)
          ]);
          if (!kr) {
            __ensureCharacterDataLoadedPromise = null;
            return false;
          }
          if (!lg) {
            window.characterData = kr.characterData || {};
            window.characterList = kr.characterList || { mainParty: [], supportParty: [] };
            __ensureCharacterDataLoadedPromise = null;
            return true;
          }
          const merged = mergeCharacterData(kr.characterData || {}, lg.characterData || {});
          if (window.__LUFEL_SPANISH_PAGE__ && window.LufelSpanishNames) {
            Object.values(merged).forEach(char => {
              if (char.name) char.name = window.LufelSpanishNames.character(char.name);
              if (char.codename_en) char.codename_en = window.LufelSpanishNames.codename(char.codename_en);
            });
          }
          window.characterData = merged;
          window.characterList = forceKR ? (kr.characterList || { mainParty: [], supportParty: [] })
                                         : (lg.characterList || { mainParty: [], supportParty: [] });
          __ensureCharacterDataLoadedPromise = null;
          return true;
        })();
        
        return await __ensureCharacterDataLoadedPromise;
      };

      function setTextNodePreserveChildren(element, text) {
        if (!element || text == null) return;
        const textNode = Array.from(element.childNodes).find(node => node.nodeType === Node.TEXT_NODE);
        if (textNode) {
          textNode.nodeValue = text;
        } else {
          element.insertBefore(document.createTextNode(text), element.firstChild);
        }
      }

      function setLabelText(selector, key, fallback) {
        const label = document.querySelector(selector);
        if (!label) return;
        setTextNodePreserveChildren(label, getI18nValue(key, fallback));
      }

      function setInputPlaceholder(selector, key, fallback) {
        const input = document.querySelector(selector);
        if (!input) return;
        input.placeholder = getI18nValue(key, fallback);
      }

      function applyPartyRowLabels(index, firstLabelKey, firstLabelFallback) {
        const row = document.querySelector(`.party-member[data-index="${index}"]`);
        if (!row) return;
        const labels = row.querySelectorAll('.input-group > label');
        if (labels[0]) setTextNodePreserveChildren(labels[0], getI18nValue(firstLabelKey, firstLabelFallback));
        if (labels[1]) setTextNodePreserveChildren(labels[1], getI18nValue('labelRitual', '의식'));
        if (labels[2]) setTextNodePreserveChildren(labels[2], getI18nValue('labelOrder', '순서'));
        if (labels[3]) setTextNodePreserveChildren(labels[3], getI18nValue('labelMain', '주'));
        if (labels[4]) setTextNodePreserveChildren(labels[4], getI18nValue('labelSub', '일월성진'));
      }

      function applyStaticI18nTexts() {
        const navHome = document.querySelector('.navigation-path a');
        if (navHome) navHome.textContent = getI18nValue('nav.home', '홈');

        const navCurrent = document.querySelector('.navigation-path .current-page');
        if (navCurrent) navCurrent.textContent = getI18nValue('navCurrent', '택틱 / 택틱 메이커');

        const titleInput = document.querySelector('.title-input');
        if (titleInput) {
          const defaults = new Set([
            '페르소나5X 택틱 메이커',
            'P5X Tactic Maker',
            'P5X タクティックメーカー'
          ]);
          if (!titleInput.value || defaults.has(titleInput.value.trim())) {
            titleInput.value = getI18nValue('pageTitle', '페르소나5X 택틱 메이커');
          }
        }

        document.querySelectorAll('button[onclick="exportData()"]').forEach(btn => btn.textContent = getI18nValue('buttonExport', '내보내기'));
        document.querySelectorAll('button[onclick="importData()"]').forEach(btn => btn.textContent = getI18nValue('buttonImport', '가져오기'));
        document.querySelectorAll('button.capture-btn').forEach(btn => btn.textContent = getI18nValue('buttonCapture', '화면 캡처'));
        const mobileLockBtn = document.querySelector('.mobile-lock-btn');
        if (mobileLockBtn) mobileLockBtn.textContent = getI18nValue('buttonLockOrder', '순서 이동 잠금');

        const krDesktopLabel = document.querySelector('.kr-toggle-label');
        const krMobileLabel = document.querySelector('.kr-toggle-mobile-label');
        const krDesktopWrap = document.querySelector('.kr-toggle-container');
        const krLabel = getI18nValue('krListLabel', 'KR character list');
        if (krDesktopLabel) krDesktopLabel.textContent = krLabel;
        if (krMobileLabel) krMobileLabel.textContent = krLabel;
        if (krDesktopWrap) krDesktopWrap.setAttribute('title', krLabel);

        setTextNodePreserveChildren(document.querySelector('#wonder-config h2'), getI18nValue('sectionWonder', '원더 설정'));
        setTextNodePreserveChildren(document.querySelector('#party-selection h2'), getI18nValue('sectionParty', '괴도단'));

        setLabelText('#wonder-config .weapon-container > label', 'labelWeapon', '무기');
        setInputPlaceholder('#wonder-config .wonder-weapon-input', 'placeholderSelectOrInput', '선택 또는 입력');

        setLabelText('#wonder-config .persona-container:nth-of-type(2) > label', 'labelPersona1', '페르소나1');
        setLabelText('#wonder-config .persona-container:nth-of-type(3) > label', 'labelPersona2', '페르소나2');
        setLabelText('#wonder-config .persona-container:nth-of-type(4) > label', 'labelPersona3', '페르소나3');

        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="0"][data-skill-slot="0"]', 'placeholderUniqueSkill', '고유스킬');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="0"][data-skill-slot="1"]', 'placeholderSkill2', '스킬 2');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="0"][data-skill-slot="2"]', 'placeholderSkill3', '스킬 3');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="1"][data-skill-slot="0"]', 'placeholderUniqueSkill', '고유스킬');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="1"][data-skill-slot="1"]', 'placeholderSkill2', '스킬 2');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="1"][data-skill-slot="2"]', 'placeholderSkill3', '스킬 3');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="2"][data-skill-slot="0"]', 'placeholderUniqueSkill', '고유스킬');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="2"][data-skill-slot="1"]', 'placeholderSkill2', '스킬 2');
        setInputPlaceholder('#wonder-config .persona-skill-input[data-persona-index="2"][data-skill-slot="2"]', 'placeholderSkill3', '스킬 3');

        applyPartyRowLabels(0, 'labelThief1', '괴도 1');
        applyPartyRowLabels(1, 'labelThief2', '괴도 2');
        applyPartyRowLabels(2, 'labelThief3', '괴도 3');
        applyPartyRowLabels(3, 'labelThief4', '괴도 4');
        applyPartyRowLabels(4, 'labelSupport', '해명 -');
        applyPartyRowLabels(5, 'labelThief5', '괴도 5');
      }

      

      // 언어별 SEO 설정 함수
      function updateSEOContent() {
          if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
              window.SeoEngine.setContextHint({
                  domain: 'tactic',
                  mode: 'maker'
              }, { rerun: true });
              return;
          }
          if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
              window.SeoEngine.run();
          }
      }




      // 모바일 토글 버튼 라벨 설정 (다국어)
      function updateToggleUILabels() {
        const labels = getTacticToggleLabels();
        const mobileToggleBtn = document.querySelector('.mobile-buttons .toggle-ui-btn');
        if (mobileToggleBtn) {
          mobileToggleBtn.setAttribute('data-label', labels.off);
          mobileToggleBtn.setAttribute('data-label-active', labels.on);
        }

        // 데스크톱 토글 버튼은 스위치형(텍스트 없음)이지만 접근성/힌트를 위해 title 제공
        const desktopToggleBtn = document.querySelector('.header-container .toggle-ui-btn');
        if (desktopToggleBtn) {
          desktopToggleBtn.setAttribute('title', labels.title);
        }
      }

      // DOM is loaded, initialize initial settings
      document.addEventListener("DOMContentLoaded", async () => {
        const currentLang = window.__LUFEL_SPANISH_PAGE__ ? 'es' : getTacticDataLanguage();
        // i18n 초기화와 병렬로 캐릭터 데이터 프리로드 시작
        const characterDataPromise = ensureCharacterDataLoaded();
        if (typeof initPageI18n === 'function') {
          await initPageI18n('tactic');
          if (typeof setLang === 'function') {
            await setLang(currentLang);
          }
        } else if (window.I18nService && typeof window.I18nService.init === 'function') {
          await window.I18nService.init('tactic', currentLang);
        }

        // 먼저 UI 텍스트/레이블을 현재 언어에 맞게 번역 (데이터 로딩과 분리)
        applyStaticI18nTexts();
        updateToggleUILabels();
        // CSS에서 언어별 스타일 분기를 위해 <html>에 data-lang 설정
        try { document.documentElement.setAttribute('data-lang', currentLang); } catch(_) {}

        // 언어별 캐릭터 데이터 준비 완료 대기
        await characterDataPromise;

        // Initialize KR list toggle UI (desktop + mobile)
        (function initKRListToggle(){
          const currentLang = getTacticDataLanguage();
          const desktopWrap = document.querySelector('.kr-toggle-container');
          const mobileWrap = document.querySelector('.kr-toggle-mobile');
          const desktopChk = document.getElementById('forceKRListToggleDesktop');
          const mobileChk = document.getElementById('forceKRListToggleMobile');

          // Hide entirely when KR
          const hideForKR = (typeof window.isKrLikeLanguage === 'function')
            ? window.isKrLikeLanguage(currentLang)
            : (currentLang === 'kr' || currentLang === 'cn');
          if (desktopWrap) desktopWrap.style.display = hideForKR ? 'none' : '';
          if (mobileWrap) mobileWrap.style.display = hideForKR ? 'none' : '';

          // Show only one depending on viewport
          function applyViewportVisibility() {
            if (hideForKR) return; // already hidden
            const isMob = (window.innerWidth < 1200);
            if (desktopWrap) desktopWrap.style.display = isMob ? 'none' : '';
            if (mobileWrap) mobileWrap.style.display = isMob ? '' : 'none';
          }
          applyViewportVisibility();
          window.addEventListener('resize', applyViewportVisibility);

          // Load state
          let saved = false;
          try { saved = localStorage.getItem('forceKRList') === 'true'; } catch(_) {}
          if (desktopChk) desktopChk.checked = saved;
          if (mobileChk) mobileChk.checked = saved;

          async function applyChange(val){
            try { localStorage.setItem('forceKRList', String(val)); } catch(_) {}
            // Close any open dropdowns by blurring focused input to refresh on next open
            if (document.activeElement && document.activeElement.blur) {
              document.activeElement.blur();
            }
            // Live refresh party dropdowns: ensure translations ready first
            try {
              // 전역 characterList를 토글 상태에 맞춰 갱신
              await ensureCharacterDataLoaded();
              // characterData 준비 완료 알림
              if (typeof window.notifyCharacterDataReady === 'function') {
                window.notifyCharacterDataReady();
              }
              if (typeof setupTranslations === 'function') {
                setupTranslations()
                  .then(() => { try { if (typeof setupPartySelection === 'function') setupPartySelection(); } catch(_) {} })
                  .catch(() => { try { if (typeof setupPartySelection === 'function') setupPartySelection(); } catch(_) {} });
              } else {
                if (typeof setupPartySelection === 'function') { setupPartySelection(); }
              }
            } catch(_) {}
          }

          // Sync handlers
          if (desktopChk) desktopChk.addEventListener('change', (e)=>{
            const v = e.target.checked;
            if (mobileChk) mobileChk.checked = v;
            applyChange(v);
          });
          if (mobileChk) mobileChk.addEventListener('change', (e)=>{
            const v = e.target.checked;
            if (desktopChk) desktopChk.checked = v;
            applyChange(v);
          });
        })();

        // Initialize navigation (guarded)
        try { if (typeof Navigation !== 'undefined' && Navigation.load) { Navigation.load('tactic'); } } catch(_) {}
        try { if (typeof VersionChecker !== 'undefined' && VersionChecker.check) { VersionChecker.check(); } } catch(_) {}
        updateSEOContent();

        function isMobile() {
          return window.innerWidth < 1200;
        }

        const urlParams = new URLSearchParams(window.location.search);
        const sharedData = urlParams.get('data');
        const libraryParam = urlParams.get('library');
        
        // 번역 데이터를 먼저 로드하는 함수
        async function loadTranslationData() {
          const currentLang = getTacticDataLanguage();
          if (currentLang !== 'kr') {
            // setparty.js의 setupTranslations 함수가 있으면 호출
            if (typeof setupTranslations === 'function') {
              await setupTranslations();
            }
          }
        }
        
        if (sharedData) {
          // 번역 데이터를 먼저 로드한 후 공유 데이터 처리
          loadTranslationData().then(async () => {
            const decodedData = processSharedData(sharedData);

            if (isMobile()) {
              const lockBtn = document.querySelector('.mobile-lock-btn');
              const turnsContainer = document.getElementById('turns');
              if (lockBtn && turnsContainer) {
                lockBtn.classList.add('active');
                turnsContainer.classList.add('turns-locked');
                localStorage.setItem('turnsLocked', true);
              }
            }
            
            // If shared data, set UI to hidden state by default (guarded)
            const containerEl = document.querySelector('.container');
            if (containerEl) { containerEl.classList.add('hide-ui'); }
            const desktopToggleBtn = document.querySelector('.header-container .toggle-ui-btn');
            const mobileToggleBtn = document.querySelector('.mobile-buttons .toggle-ui-btn');
            if (desktopToggleBtn) desktopToggleBtn.classList.add('active');
            if (mobileToggleBtn) mobileToggleBtn.classList.add('active');

            //console.log(decodedData);

            if (decodedData) {
              const personas = decodedData.w;
              await window.preloadPersonaFiles?.(personas.filter(Boolean), true);
              const personaSkills = Array.from({ length: 9 }, (_, index) => {
                const slot = index % 3;
                const persona = Math.floor(index / 3);
                return slot === 0 ? window.personaFiles?.[personas[persona]]?.uniqueSkill?.name || ''
                  : decodedData.personaSkills[persona * 2 + slot - 1] || '';
              });
              setupWonderConfig();
              await setupPartySelection();
              window.applyImportedData({
                title: decodedData.title,
                party: decodedData.p,
                wonderPersonas: personas,
                weapon: decodedData.weapon,
                personaSkills,
                turns: decodedData.t
              }, { keepUrl: true });
            }
          }).finally(() => window.LufelPageEntrance?.finish());
        } else {
          setupWonderConfig();
          try {
            if (typeof setupTranslations === 'function') {
              setupTranslations()
                .then(async () => {
                  try {
                    if (typeof setupPartySelection === 'function') setupPartySelection();
                  } catch(_) {}
                  // 캐릭터/계시 번역 데이터가 준비된 이후 파티 이름 번역을 한 번 더 적용
                  try {
                    if (typeof initializePartyTranslations === 'function') await initializePartyTranslations();
                  } catch(_) {}
                })
                .catch(async () => {
                  try {
                    if (typeof setupPartySelection === 'function') setupPartySelection();
                  } catch(_) {}
                  try {
                    if (typeof initializePartyTranslations === 'function') await initializePartyTranslations();
                  } catch(_) {}
                });
            } else {
              if (typeof setupPartySelection === 'function') { setupPartySelection(); }
              try {
                if (typeof initializePartyTranslations === 'function') await initializePartyTranslations();
              } catch(_) {}
            }
          } catch(_) {
            if (typeof setupPartySelection === 'function') { setupPartySelection(); }
            try {
              if (typeof initializePartyTranslations === 'function') await initializePartyTranslations();
            } catch(_) {}
          }
          updateAutoActions();
          // characterData 준비 후 렌더링
          const renderAfterDataReady = () => {
            const charData = window.characterData || (typeof characterData !== 'undefined' ? characterData : null);
            const currentLang = (typeof getTacticDataLanguage === 'function') ? getTacticDataLanguage() : 'kr';
            const isKrLike = (typeof window.isKrLikeLanguage === 'function')
              ? window.isKrLikeLanguage(currentLang)
              : (currentLang === 'kr' || currentLang === 'cn');
            if (isKrLike || (charData && (charData['원더'] || charData['렌'] || charData['레오']))) {
              updatePartyImages();
              renderTurns();
            } else {
              // characterData 대기 후 재시도
              setTimeout(renderAfterDataReady, 200);
            }
          };
          renderAfterDataReady();

          // 데이터도 라이브러리도 없는 순수 진입 시, 편집 UI를 기본으로 보이고 토글 버튼 비활성화
          if (!libraryParam) {
            const containerEl = document.querySelector('.container');
            if (containerEl) containerEl.classList.remove('hide-ui');
            const desktopToggleBtn = document.querySelector('.header-container .toggle-ui-btn');
            const mobileToggleBtn = document.querySelector('.mobile-buttons .toggle-ui-btn');
            if (desktopToggleBtn) desktopToggleBtn.classList.remove('active');
            if (mobileToggleBtn) mobileToggleBtn.classList.remove('active');
            try { localStorage.setItem('uiHidden', false); } catch(_) {}
            window.LufelPageEntrance?.finish();
          }
        }

        // Add skill list to datalist
        const skillsList = document.getElementById('persona-skills-list');
        
        // Add all skills from personaSkillList to datalist
        Object.keys(personaSkillList).forEach(skillName => {
          const option = document.createElement('option');
          option.value = skillName;
          skillsList.appendChild(option);
        });

        // Select searchable dropdown elements
        const searchableInputs = document.querySelectorAll('input[list]');
        
        searchableInputs.forEach(input => {
          // Handle dropdown arrow click with mousedown event
          input.addEventListener('mousedown', function(e) {
            // Detect dropdown arrow click (right 20px area of input field)
            if (e.offsetX > this.offsetWidth - 20) {
              // Clear value and keep focus
              this.value = '';
            }
          });
        });

        const inputFields = document.querySelectorAll('input[type="text"], textarea');
        let lastScrollPosition = 0;

        inputFields.forEach(field => {
            // Use only focus event
            field.addEventListener('focus', function() {
                // Allow natural keyboard display without interfering with default behavior
                setTimeout(() => {
                    const fieldRect = this.getBoundingClientRect();
                    const offset = fieldRect.top - 150;
                    
                    window.scrollTo({
                        top: window.scrollY + offset,
                        behavior: 'auto'
                    });
                }, 300);
            });
        });

        // Initialize keyboard detection on page load
        document.addEventListener('DOMContentLoaded', () => {
            // Update viewport meta tag
            const meta = document.querySelector('meta[name="viewport"]');
            if (meta) {
                meta.setAttribute(
                    'content',
                    'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
                );
            }
        });

        // 화면 크기에 따라 캡처 버튼 표시 여부 설정
        function updateCaptureButtonVisibility() {
          const captureBtn = document.querySelector('.capture-btn');
          if (captureBtn) {
            if (window.innerWidth <= 1440) {
              captureBtn.style.display = 'none';
            } else {
              captureBtn.style.display = '';
            }
          }
        }
        
        // 초기 로드 시 실행
        updateCaptureButtonVisibility();
        
        // 화면 크기가 변경될 때마다 실행
        window.addEventListener('resize', updateCaptureButtonVisibility);

      });


      // Basic URL function
      function getBaseUrl() {
        // Return the base URL of the current page (excluding query parameters)
        return window.location.href.split('?')[0];
      }


      // UI toggle
      function toggleUI() {
        const container = document.querySelector('.container');
        const desktopToggleBtn = document.querySelector('.header-container .toggle-ui-btn');
        const mobileToggleBtn = document.querySelector('.mobile-buttons .toggle-ui-btn');
        
        container.classList.toggle('hide-ui');
        
        // Handle both desktop and mobile buttons
        if (desktopToggleBtn) desktopToggleBtn.classList.toggle('active');
        if (mobileToggleBtn) mobileToggleBtn.classList.toggle('active');
        
        // Save toggle state
        localStorage.setItem('uiHidden', container.classList.contains('hide-ui'));
      }

      // Restore previous state on page load
      document.addEventListener('DOMContentLoaded', () => {
        const uiHidden = localStorage.getItem('uiHidden') === 'true';
        const desktopToggleBtn = document.querySelector('.header-container .toggle-ui-btn');
        const mobileToggleBtn = document.querySelector('.mobile-buttons .toggle-ui-btn');
        
        if (uiHidden) {
          document.querySelector('.container').classList.add('hide-ui');
          if (desktopToggleBtn) desktopToggleBtn.classList.add('active');
          if (mobileToggleBtn) mobileToggleBtn.classList.add('active');
        }

        /* ========================
           계시 커스텀 드롭다운 초기화
           - 원본 select(.main-revelation, .sub-revelation)는 그대로 유지(클래스명 불변)
           - UI만 커스텀, 이미지 표시 및 다국어 표시 유지(getRevelationDisplayName 사용)
        =========================*/
        (function initRevelationCustomDropdowns(){
          // 스타일은 assets/css/tactic.css에 정의됨

          const BASE = (typeof BASE_URL !== 'undefined' && BASE_URL) ? BASE_URL : '';

          function getRevDisplayText(value){
            try { return (typeof getRevelationDisplayName === 'function') ? getRevelationDisplayName(value) : value; } catch(_) { return value; }
          }

          function buildOptions(select, listEl){
            listEl.innerHTML = '';
            for (const opt of select.options) {
              const val = opt.value;
              const text = val ? getRevDisplayText(val) : '-';
              const item = document.createElement('div');
              item.className = 'rev-option';
              if (val) {
                const img = document.createElement('img');
                ResponsiveImages.set(img, `${BASE}/assets/img/revelation/${val}.webp`, '20px');
                img.alt = '';
                img.onerror = function(){ this.style.display = 'none'; };
                item.appendChild(img);
              }
              const span = document.createElement('span');
              span.textContent = text;
              item.appendChild(span);
              item.addEventListener('click', () => {
                select.value = val;
                // change 이벤트 전파 (기존 로직 유지)
                select.dispatchEvent(new Event('change', { bubbles: true }));
                updateDisplay(select);
                listEl.classList.remove('active');
              });
              listEl.appendChild(item);
            }
          }

          function updateDisplay(select){
            const wrap = select.closest('.rev-select-wrap');
            if (!wrap) return;
            const disp = wrap.querySelector('.rev-display');
            if (!disp) return;
            const current = select.value;
            const text = current ? getRevDisplayText(current) : '-';
            disp.innerHTML = '';
            if (current) {
              const img = document.createElement('img');
              ResponsiveImages.set(img, `${BASE}/assets/img/revelation/${current}.webp`, '20px');
              img.alt = '';
              img.onerror = function(){ this.style.display = 'none'; };
              disp.appendChild(img);
            }
            const span = document.createElement('span');
            span.textContent = text;
            disp.appendChild(span);

            // disabled 상태 반영
            disp.style.opacity = select.disabled ? '0.6' : '1';
            disp.style.pointerEvents = select.disabled ? 'none' : 'auto';
          }

          function enhanceSelect(select){
            if (!select || select.closest('.rev-select-wrap')) return; // 중복 방지
            select.setAttribute('data-native-select', '');
            const group = select.closest('.input-group') || select.parentElement;
            if (!group) return;

            const wrap = document.createElement('div');
            wrap.className = 'rev-select-wrap';

            const display = document.createElement('div');
            display.className = 'rev-display';

            const list = document.createElement('div');
            list.className = 'rev-options';

            // 클릭 토글
            display.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (select.disabled) return;
              // 우선 전역 포탈 사용 (일관된 UI)
              if (typeof openPortal === 'function') {
                try { select.blur(); } catch(_) {}
                const type = select.classList.contains('main-revelation') ? 'rev-main' : 'rev-sub';
                const ctx = type === 'rev-sub' ? { mainForSub: (group.querySelector('select.main-revelation') || {}).value } : {};
                openPortal(type, select, {
                  ...ctx,
                  onSelect: (value /* KR */) => {
                    select.value = value;
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    // 포탈 내부에서 닫힘 처리됨
                  }
                });
                return;
              }
              // 포탈이 없다면 기존 로컬 목록 토글로 폴백
              const isActive = list.classList.contains('active');
              document.querySelectorAll('.rev-options.active').forEach(el => el.classList.remove('active'));
              if (!isActive) list.classList.add('active');
            });
            document.addEventListener('click', () => list.classList.remove('active'));

            // 구성 삽입: label 다음에 wrap을 넣고 select 이동
            const label = group.querySelector('label');
            if (label && label.nextSibling) group.insertBefore(wrap, label.nextSibling); else group.appendChild(wrap);
            wrap.appendChild(display);
            wrap.appendChild(list);
            wrap.appendChild(select); // 원본 select 유지(클래스/이벤트 그대로)

            // 초기 표시/옵션 구성
            updateDisplay(select);
            buildOptions(select, list);

            // select 변경 시 표시 갱신
            select.addEventListener('change', () => updateDisplay(select));

            // 옵션 변화 감지 (주 변경 후 일월성진 옵션 갱신 대응)
            const mo = new MutationObserver(() => {
              buildOptions(select, list);
              updateDisplay(select);
            });
            mo.observe(select, { childList: true });

            // disabled/값 변화도 주기적으로 동기화 (저빈도 폴링)
            let lastDisabled = select.disabled;
            let lastValue = select.value;
            setInterval(() => {
              let need = false;
              if (select.disabled !== lastDisabled) {
                lastDisabled = select.disabled;
                need = true;
              }
              if (select.value !== lastValue) {
                lastValue = select.value;
                need = true;
              }
              if (need) updateDisplay(select);
            }, 300);
          }

          function initAll(){
            document.querySelectorAll('select.main-revelation, select.sub-revelation').forEach(enhanceSelect);
          }

          // 초기 시도: DOMContentLoaded 직후 + 약간 지연 후 재시도(동적 옵션 채움 대비)
          initAll();
          setTimeout(initAll, 400);
          setTimeout(initAll, 1000);
        })();

      });

      function toggleTurnsLock() {
        const lockBtn = document.querySelector('.mobile-lock-btn');
        const turnsContainer = document.getElementById('turns');
        
        lockBtn.classList.toggle('active');
        turnsContainer.classList.toggle('turns-locked');
        
        // Save lock state
        localStorage.setItem('turnsLocked', turnsContainer.classList.contains('turns-locked'));

        renderTurns();
      }

      // Restore previous lock state on page load
      document.addEventListener('DOMContentLoaded', () => {
        const turnsLocked = localStorage.getItem('turnsLocked') === 'true';
        const lockBtn = document.querySelector('.mobile-lock-btn');
        const turnsContainer = document.getElementById('turns');
        
        // PC 환경(1200px 이상)에서는 잠금 해제
        if (window.innerWidth >= 1200) {
          if (turnsLocked) {
            localStorage.setItem('turnsLocked', false);
          }
          if (lockBtn) lockBtn.classList.remove('active');
          if (turnsContainer) turnsContainer.classList.remove('turns-locked');
        } else if (turnsLocked) {
          // 모바일에서는 이전 잠금 상태 유지
          if (lockBtn) lockBtn.classList.add('active');
          if (turnsContainer) turnsContainer.classList.add('turns-locked');
        }

        // 화면 크기 변경 시에도 적용
        window.addEventListener('resize', () => {
          if (window.innerWidth >= 1200) {
            if (lockBtn) lockBtn.classList.remove('active');
            if (turnsContainer) turnsContainer.classList.remove('turns-locked');
            localStorage.setItem('turnsLocked', false);
          }
        });
      });

    
