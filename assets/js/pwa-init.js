(function () {
  'use strict';

  const currentScript = document.currentScript || document.querySelector('script[data-sw-url]');
  const swUrl = currentScript?.dataset?.swUrl || '';

  function runOnLoad(fn) {
    if (document.readyState === 'complete') {
      fn();
    } else {
      window.addEventListener('load', fn, { once: true });
    }
  }

  // Service Worker 등록 (localhost 개발 환경에서는 비활성화)
  const isLocalhost = window.location.hostname === 'localhost'
    || window.location.hostname === '127.0.0.1'
    || window.location.hostname === '0.0.0.0';

  if ('serviceWorker' in navigator && isLocalhost) {
    // Local dev: remove old SW/caches to avoid stale JS during debugging
    runOnLoad(() => {
      navigator.serviceWorker.getRegistrations()
        .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
        .catch(() => { });

      if (window.caches && typeof window.caches.keys === 'function') {
        window.caches.keys()
          .then((keys) => Promise.all(keys.map((key) => window.caches.delete(key))))
          .catch(() => { });
      }
    });
  }

  if ('serviceWorker' in navigator && !isLocalhost && swUrl) {
    let activeController = navigator.serviceWorker.controller;

    runOnLoad(() => {
      navigator.serviceWorker.register(swUrl)
        .then((registration) => {
          console.log('[PWA] Service Worker 등록 성공:', registration.scope);

          // 주기적으로 업데이트 확인 (60분마다)
          setInterval(() => {
            registration.update();
          }, 3600000);

          // 업데이트 확인
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                console.log('[PWA] 새 버전이 사용 가능합니다. 페이지를 새로고침하세요.');
              }
            });
          });
        })
        .catch((error) => {
          console.log('[PWA] Service Worker 등록 실패:', error);
        });
    });

    // Service Worker 업데이트 확인
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const previousController = activeController;
      activeController = navigator.serviceWorker.controller;
      // The first claim enables caching without replacing an active worker.
      if (!previousController || !activeController || previousController === activeController) return;

      const shouldSuppressReload = !!window.__DISABLE_SW_AUTO_RELOAD__
        || !!document.querySelector('.tactic-maker-page');

      if (shouldSuppressReload) {
        console.log('[PWA] controllerchange detected, auto-reload suppressed for active editor page');
        return;
      }

      window.location.reload();
    });
  }

  // PWA 설치 프롬프트
  let deferredPrompt;
  const installPrompt = document.getElementById('pwa-install-prompt');
  const installMessage = document.getElementById('pwa-install-message');
  const installBtn = document.getElementById('pwa-install-btn');
  const dismissBtn = document.getElementById('pwa-dismiss-btn');

  // 현재 언어 감지 함수
  function getPwaDisplayLanguage() {
    if (window.__LUFEL_SPANISH_PAGE__) return 'es';
    const urlParams = new URLSearchParams(window.location.search);
    const urlLang = urlParams.get('lang');

    if (urlLang && ['kr', 'en', 'jp', 'cn'].includes(urlLang)) {
      return urlLang;
    } else if (typeof LanguageRouter !== 'undefined' && LanguageRouter.getCurrentLanguage) {
      return LanguageRouter.getCurrentLanguage();
    } else {
      try {
        const savedLang = localStorage.getItem('preferredLanguage');
        if (savedLang && ['kr', 'en', 'jp', 'cn'].includes(savedLang)) {
          return savedLang;
        }
      } catch (_) { }
    }
    return 'en'; // 기본값은 영어
  }

  if (typeof window.getCurrentLanguage !== 'function') {
    window.getCurrentLanguage = getPwaDisplayLanguage;
  }

  // PWA 설치 프롬프트 다국어 텍스트
  const pwaInstallTexts = {
    es: {
      message: 'Añade LufelNet a la pantalla de inicio.',
      install: 'Instalar',
      later: 'Más tarde',
      alert: 'Para instalar LufelNet, usa el botón de instalación de la barra de direcciones o el menú del navegador.'
    },
    kr: {
      message: '홈 화면에 추가하여 더 빠르게 접속하세요',
      install: '설치',
      later: '나중에',
      alert: '주소창 오른쪽의 설치 아이콘(➕)을 클릭하거나, Chrome 메뉴(⋮) → "앱 설치"를 선택하세요.'
    },
    en: {
      message: 'Add to home screen for faster access!',
      install: 'Install',
      later: 'Later',
      alert: 'Click the install icon (➕) in the address bar, or select Chrome menu (⋮) → "Install app".'
    },
    jp: {
      message: 'ホーム画面に追加して、より速くアクセスしましょう',
      install: 'インストール',
      later: '後で',
      alert: 'アドレスバー右側のインストールアイコン(➕)をクリックするか、Chromeメニュー(⋮) → "アプリをインストール"を選択してください。'
    },
    cn: {
      message: '添加到主屏幕以更快访问',
      install: '安装',
      later: '稍后',
      alert: '点击地址栏右侧的安装图标(➕)，或选择Chrome菜单(⋮) → "安装应用"。'
    }
  };

  let lastLang = null;

  // 프롬프트 텍스트 업데이트
  function updatePWAInstallTexts() {
    const lang = getPwaDisplayLanguage();
    if (lang === lastLang) return;
    lastLang = lang;
    const texts = pwaInstallTexts[lang] || pwaInstallTexts.en;

    if (installMessage) {
      installMessage.textContent = texts.message;
    }
    if (installBtn) {
      installBtn.textContent = texts.install;
    }
    if (dismissBtn) {
      dismissBtn.textContent = texts.later;
    }
  }

  // 초기 텍스트 설정 및 언어 변경 이벤트 대응
  updatePWAInstallTexts();
  window.addEventListener('popstate', updatePWAInstallTexts);
  window.addEventListener('storage', updatePWAInstallTexts);
  window.addEventListener('languagechange', updatePWAInstallTexts);

  // 설치 프롬프트가 표시되었는지 확인
  let installPromptShown = null;
  try {
    installPromptShown = localStorage.getItem('pwa-install-prompt-shown');
  } catch (_) { }
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone
    || document.referrer.includes('android-app://');

  // 이미 설치되어 있으면 프롬프트 숨김
  if (isInstalled && installPrompt) {
    installPrompt.style.display = 'none';
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    // 기본 프롬프트 방지
    e.preventDefault();
    deferredPrompt = e;

    // 이전에 표시한 적이 없고, 설치되지 않은 경우에만 표시
    if (!installPromptShown && !isInstalled && installPrompt) {
      // 텍스트 업데이트
      updatePWAInstallTexts();
      // 데스크톱에서는 약간의 지연 후 표시 (사용자가 페이지를 확인한 후)
      setTimeout(() => {
        if (deferredPrompt && !isInstalled) {
          installPrompt.style.display = 'block';
        }
      }, 3000);
    }
  });

  // 설치 버튼 클릭
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        try {
          deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          console.log('[PWA] 사용자 선택:', outcome);

          if (outcome === 'accepted') {
            console.log('[PWA] 사용자가 설치를 수락했습니다.');
          } else {
            console.log('[PWA] 사용자가 설치를 거부했습니다.');
          }

          deferredPrompt = null;
          if (installPrompt) {
            installPrompt.style.display = 'none';
          }
          try { localStorage.setItem('pwa-install-prompt-shown', 'true'); } catch (_) { }
        } catch (error) {
          console.error('[PWA] 설치 프롬프트 오류:', error);
          const lang = getPwaDisplayLanguage();
          const texts = pwaInstallTexts[lang] || pwaInstallTexts.en;
          alert(texts.alert);
        }
      } else {
        const lang = getPwaDisplayLanguage();
        const texts = pwaInstallTexts[lang] || pwaInstallTexts.en;
        alert(texts.alert);
      }
    });
  }

  // 나중에 버튼 클릭
  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      if (installPrompt) {
        installPrompt.style.display = 'none';
      }
      try { localStorage.setItem('pwa-install-prompt-shown', 'true'); } catch (_) { }
    });
  }

  // 앱이 설치되었는지 확인
  window.addEventListener('appinstalled', () => {
    console.log('[PWA] 앱이 설치되었습니다.');
    if (installPrompt) {
      installPrompt.style.display = 'none';
    }
    deferredPrompt = null;
  });
})();
