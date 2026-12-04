var APP_VERSION = (typeof window !== 'undefined' && typeof window.APP_VERSION === 'string' && window.APP_VERSION.trim())
    ? window.APP_VERSION.trim()
    : '0';

if (typeof window !== 'undefined') {
    window.APP_VERSION = APP_VERSION;
}

class VersionChecker {
    static localizeCnServerLabel(text) {
        if (typeof text !== 'string' || !text) return text;
        return text
            .replace(/\[KR\]/g, '[CN]')
            .replace(/\(KR\)/g, '(CN)')
            .replace(/\bKR\s+v(?=\d)/gi, 'CN v')
            .replace(/\bKR\s+V(?=\d)/g, 'CN V')
            .replace(/\bKR(?=\s+\d)/g, 'CN')
            .replace(/\bKR 서버\b/g, 'CN 服务器')
            .replace(/\bKR version\b/gi, 'CN version')
            .replace(/\bKR Version\b/g, 'CN Version')
            .replace(/\bKR\b/g, 'CN');
    }

    static getUpdatesCsvRawUrl() {
        const base = (typeof BASE_URL !== 'undefined') ? BASE_URL : '';
        const configuredPath = (typeof window !== 'undefined' && typeof window.APP_UPDATES_CSV_PATH === 'string')
            ? window.APP_UPDATES_CSV_PATH.trim()
            : '';
        const path = configuredPath || '/assets/version/updates.csv';

        if (/^https?:\/\//i.test(path)) {
            return path;
        }

        const normalizedPath = path.startsWith('/') ? path : `/${path}`;
        return `${base}${normalizedPath}`;
    }

    static check() {
        // 로컬 스토리지에서 마지막으로 확인한 버전 가져오기
        const lastVersion = localStorage.getItem('appVersion');
        const historyRevisionKey = 'lufelnetVersionHistoryRevision';
        const historyRevision = localStorage.getItem(historyRevisionKey);
        // 5.1.1 reorganizes the historical labels. Stored values without this
        // marker refer to the original numbering, not the new display labels.
        if (historyRevision !== '2' && this.compareVersions(APP_VERSION, '5.1.1') >= 0) {
            if (lastVersion !== null && this.compareVersions(lastVersion, '5.1.4') <= 0) {
                this.showUpdateNotification(lastVersion, APP_VERSION, true);
            } else if (lastVersion === '5.2.0' && this.compareVersions(APP_VERSION, '5.1.1') > 0) {
                this.showUpdateNotification('5.1.1', APP_VERSION);
            } else if (lastVersion !== null && lastVersion !== '5.2.0' && this.compareVersions(lastVersion, APP_VERSION) > 0) {
                console.warn('[VersionChecker] Ignored stale app version:', APP_VERSION, 'stored:', lastVersion);
                return;
            }
            localStorage.setItem('appVersion', APP_VERSION);
            localStorage.setItem(historyRevisionKey, '2');
            return;
        }
        //console.log('Current stored version:', lastVersion);
        //console.log('Current app version:', APP_VERSION);
        if (lastVersion === null) {
            // 최초 실행시
            localStorage.setItem('appVersion', APP_VERSION);
        } else if (lastVersion !== APP_VERSION) {
            const comparison = this.compareVersions(lastVersion, APP_VERSION);
            if (comparison < 0) {
                // 저장된 버전보다 현재 앱 버전이 높을 때만 업데이트 알림 표시
                this.showUpdateNotification(lastVersion, APP_VERSION);
                localStorage.setItem('appVersion', APP_VERSION);
            } else if (comparison > 0) {
                // 오래된 캐시 HTML/manifest가 낮은 APP_VERSION을 로드한 경우 localStorage를 되돌리지 않음
                console.warn('[VersionChecker] Ignored stale app version:', APP_VERSION, 'stored:', lastVersion);
            }
        }
    }


    static async clearCache() {
        try {
            // Each content-hashed URL is immutable. Preserve unchanged CSS,
            // JS and images, update only the worker itself, then reload HTML.
            if ('serviceWorker' in navigator) {
                const registrations = await navigator.serviceWorker.getRegistrations();
                await Promise.all(registrations.map(registration => registration.update()));
            }

            await fetch(window.location.href, {
                cache: 'reload',
                headers: {
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache',
                    'Expires': '0'
                }
            });
        } catch (error) {
            console.error('Update refresh failed:', error);
        }
    }

    // v 접두사 제거 후 버전 배열로 변환
    static normalizeVersion(v) {
        try {
            return String(v || '0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
        } catch (_) {
            return [0, 0, 0];
        }
    }

    // a<b:-1, a==b:0, a>b:1
    static compareVersions(a, b) {
        const aa = this.normalizeVersion(a);
        const bb = this.normalizeVersion(b);
        for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
            const x = aa[i] || 0;
            const y = bb[i] || 0;
            if (x < y) return -1;
            if (x > y) return 1;
        }
        return 0;
    }

    static async loadUpdatesCSV() {
        const rawUrl = this.getUpdatesCsvRawUrl();
        const url = (typeof window !== 'undefined' && window.VersionRuntime && typeof window.VersionRuntime.assetUrl === 'function')
            ? window.VersionRuntime.assetUrl(rawUrl)
            : `${rawUrl}?v=${APP_VERSION}`;
        try {
            const res = await fetch(url, { cache: 'no-cache' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const text = await res.text();
            // Historical display versions were reorganized in 5.2.0. Retain the
            // original release numbers when selecting updates for older clients.
            let legacyVersions = {};
            try {
                const legacyPath = (typeof BASE_URL !== 'undefined' ? BASE_URL : '') + '/assets/version/legacy-versions.json';
                const legacyUrl = (typeof window !== 'undefined' && window.VersionRuntime && typeof window.VersionRuntime.assetUrl === 'function')
                    ? window.VersionRuntime.assetUrl(legacyPath)
                    : `${legacyPath}?v=${APP_VERSION}`;
                const legacyResponse = await fetch(legacyUrl, { cache: 'no-cache' });
                if (legacyResponse.ok) legacyVersions = await legacyResponse.json();
            } catch (error) {
                console.warn('[VersionChecker] legacy version mapping unavailable:', error);
            }
            const lines = text.split(/\r?\n/).filter(l => l.trim().length);
            if (!lines.length) return [];
            const body = lines.slice(1);
            let spanishNotes = {};
            if (window.__LUFEL_SPANISH_PAGE__?.releaseNotesUrl) {
                try {
                    const translation = await fetch(window.__LUFEL_SPANISH_PAGE__.releaseNotesUrl);
                    if (translation.ok) spanishNotes = await translation.json();
                } catch (_) { /* The original release notes remain available offline. */ }
            }
            const records = body.map(line => {
                // CSV 안전 분리: 앞의 2개 컬럼 고정 후 나머지는 content로 결합
                const parts = line.split(',');
                const date = parts[0] || '';
                const version = (parts[1] || '').trim();
                const content = parts.slice(2).join(',').trim();
                const contentPatched = content.replace(/\|/g, ', ');
                const hasLegacyVersion = Object.prototype.hasOwnProperty.call(legacyVersions, version);
                const localized = spanishNotes[version];
                const spanishContent = localized?.source === content ? localized.text : '';
                return { date, version, spanishContent, content: contentPatched, legacyVersion: legacyVersions[version] || version, hasLegacyVersion };
            });
            return records;
        } catch (err) {
            console.warn('[VersionChecker] updates.csv load failed:', err);
            return [];
        }
    }

    static filterUpdatesBetween(updates, fromVer, toVer, useLegacyVersions = false) {
        const out = [];
        for (const u of updates) {
            if (useLegacyVersions && !u.hasLegacyVersion && this.compareVersions(u.version, '5.1.1') < 0) continue;
            const v = useLegacyVersions && u.hasLegacyVersion ? u.legacyVersion : (u.version || '');
            // Legacy entries are compared to the last original release; later
            // entries use the new version sequence.
            const cmpFrom = useLegacyVersions && !u.hasLegacyVersion ? -1 : this.compareVersions(fromVer, v);
            const cmpTo = this.compareVersions(v, useLegacyVersions && u.hasLegacyVersion ? '5.1.4' : toVer);
            if (cmpFrom < 0 && cmpTo <= 0) {
                out.push(u);
            }
        }
        // 최신순 정렬 (버전 내림차순)
        out.sort((a, b) => this.compareVersions(b.version, a.version));
        return out;
    }

    static async showUpdateNotification(oldVersion, newVersion, useLegacyVersions = false) {
        // 현재 언어 확인
        const currentLang = window.__LUFEL_SPANISH_PAGE__ ? 'es' : typeof LanguageRouter !== 'undefined' ? LanguageRouter.getCurrentLanguage() : 'kr';

        // 언어별 텍스트 정의
        const i18nTexts = {
            es: {
                title: "Nueva versión de LufelNet",
                message: useLegacyVersions ? `Se ha actualizado LufelNet a la versión ${newVersion}.` : `LufelNet se ha actualizado de la versión ${oldVersion} a la ${newVersion}.`,
                changes: "Cambios",
                reload: "Volver a cargar",
                close: "Cerrar"
            },
            kr: {
                title: "✨ 업데이트 안내",
                message: useLegacyVersions ? `새로운 버전이 적용되었습니다. (v${newVersion})` : `새로운 버전이 적용되었습니다. (v${oldVersion} → v${newVersion})`,
                changes: "변경 사항",
                reload: "새로고침",
                close: "닫기"
            },
            en: {
                title: "✨ Update Notice",
                message: useLegacyVersions ? `A new version has been applied. (v${newVersion})` : `A new version has been applied. (v${oldVersion} → v${newVersion})`,
                changes: "Changes",
                reload: "Refresh",
                close: "Close"
            },
            jp: {
                title: "✨ アップデート案内",
                message: useLegacyVersions ? `新しいバージョンが適用されました。(v${newVersion})` : `新しいバージョンが適用されました。(v${oldVersion} → v${newVersion})`,
                changes: "変更点",
                reload: "更新",
                close: "閉じる"
            }
        };

        // 현재 언어에 맞는 텍스트 선택 (없으면 한국어)
        const texts = i18nTexts[currentLang] || i18nTexts['kr'];

        const notification = document.createElement('div');
        notification.className = 'update-notification';
        notification.innerHTML = `
            <div class="update-content">
                <h3>${texts.title}</h3>
                <p>${texts.message}</p>
                <div id="update-changes" class="update-changes" style="max-height:300px; overflow:auto; margin-top:8px;"></div>
                <div class="update-content-buttons">
                    <button id="update-reload-btn">${texts.reload}</button>
                    <button id="update-close-btn">${texts.close}</button>
                </div>
            </div>
        `;
        document.body.appendChild(notification);

        // 업데이트 내역 렌더링
        (async () => {
            try {
                const all = await this.loadUpdatesCSV();
                const between = this.filterUpdatesBetween(all, oldVersion, newVersion, useLegacyVersions);
                const wrap = notification.querySelector('#update-changes');
                if (wrap && between.length) {
                    const frag = document.createDocumentFragment();
                    const title = document.createElement('div');
                    title.style.fontWeight = '600';
                    title.style.margin = '6px 0';
                    title.textContent = texts.changes;
                    frag.appendChild(title);

                    between.forEach(u => {
                        const el = document.createElement('div');
                        el.className = 'update-item';
                        const displayContent = currentLang === 'cn'
                            ? this.localizeCnServerLabel(u.content || '')
                            : (u.spanishContent || u.content || '');
                        const originalLabel = currentLang === 'es' && !u.spanishContent ? ' · Texto original' : '';
                        el.innerHTML = `
                            <div class="update-item-head" style="font-weight:600; margin-top:6px;">${u.version} <span style="opacity:.7; font-weight:400;">${u.date}${originalLabel}</span></div>
                            <div class="update-item-body" style="margin:2px 0 6px 0; line-height:1.4;"></div>
                        `;
                        const body = el.querySelector('.update-item-body');
                        body.style.whiteSpace = 'pre-line';
                        body.textContent = displayContent.replaceAll('\\n', '\n');
                        frag.appendChild(el);
                    });
                    wrap.appendChild(frag);
                }
            } catch (_) { /* noop */ }
        })();

        // 새로고침 버튼 클릭 시
        document.getElementById('update-reload-btn').addEventListener('click', async () => {
            await this.clearCache();
            window.location.reload(true);
        });

        // 닫기 버튼 클릭 시
        document.getElementById('update-close-btn').addEventListener('click', () => {
            notification.remove();
        });
    }
} 
