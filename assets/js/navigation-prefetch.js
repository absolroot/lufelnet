(function () {
    'use strict';

    const characterSelector = 'a[data-character-prefetch][href]';
    const documentSelector = 'a.nav-section-item[href], #quick-grid a[href], a#popular-characters-title[href], a#show-more-characters-btn[href]';
    const intentSelector = characterSelector + ', ' + documentSelector;
    const basePath = typeof BASE_URL === 'string' ? BASE_URL : '';
    const characterDelay = 140;
    const documentDelay = 600;
    const characterLimit = 4;
    const portraitLimit = 2;
    const documentLimit = 2;
    const automaticPortraitConcurrency = 2;
    const latestCharacterCount = 4;
    const initialCharacterFiles = ['setting', 'base_stats', 'review'];

    const characters = new Set();
    const characterResources = new Set();
    const portraits = new Set();
    const intentPortraits = new Set();
    const documents = new Set();
    let pendingIntent;
    let pendingSelection;
    let portraitQueue = [];
    let activePortraits = 0;
    let homePrefetchScheduled = false;
    let homePrefetch;
    let characterIndexRequest;

    function canPrefetch() {
        const connection = navigator.connection;
        return document.visibilityState === 'visible' && navigator.onLine &&
            !connection?.saveData && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
    }

    function destination(link) {
        const url = new URL(link.href);
        if (url.origin !== location.origin || !url.pathname.startsWith(basePath + '/') ||
            url.hash || url.href === location.href) return null;
        const path = url.pathname.slice(basePath.length);
        if (link.dataset.characterPrefetch) {
            const characterDetail = /^\/(?:kr|en|jp|cn)\/character\/[^/]+\/$/.test(path);
            const legacyDetail = path === '/character.html' && url.searchParams.has('name');
            return characterDetail || legacyDetail ? url : null;
        }
        if (url.search) return null;
        // The main menu points to public localized pages. Warm only the document
        // the visitor has hovered or focused, without executing its scripts.
        if (link.matches('.main-nav a.nav-section-item[data-nav]') &&
            /^\/(?:kr|en|jp|cn|es)\/(?:[\w-]+\/)+$/.test(path)) return url;
        return /^\/(?:kr|en|jp|cn|es)\/(?:character|tier)\/$/.test(path) ? url : null;
    }

    // Automatic downloads share a small queue so a navigation can use the network immediately.
    const resourceQueue = [];
    let activeResources = 0;
    function drainResourceQueue() {
        while (canPrefetch() && activeResources < 2 && resourceQueue.length) {
            const url = resourceQueue.shift();
            activeResources++;
            fetch(url, { priority: 'low' }).then(async response => {
                if (!response.ok) throw new Error('Character resource unavailable');
                // fetch resolves at the headers. Hold the slot until the body reaches the cache.
                await response.arrayBuffer();
            }).catch(() => characterResources.delete(url)).finally(() => {
                activeResources--;
                drainResourceQueue();
            });
        }
    }

    function readCharacterIndex() {
        if (window.__CHARACTER_INITIAL_RESOURCE_HASHES) return window.__CHARACTER_INITIAL_RESOURCE_HASHES;
        const url = window.__CHARACTER_RESOURCE_INDEX_URL;
        if (!url) return null;
        if (!characterIndexRequest) {
            characterIndexRequest = fetch(url, { priority: 'low' }).then(response => {
                if (!response.ok) throw new Error('Character resource index unavailable');
                return response.json();
            }).catch(() => {
                characterIndexRequest = undefined;
                return null;
            });
        }
        return characterIndexRequest;
    }

    function warmCharacterResources(hashes, name, files, intent = false) {
        if (!hashes || !Object.hasOwn(hashes, name)) return;
        const urls = [];
        for (const file of files || Object.keys(hashes[name])) {
            const hash = hashes[name][file];
            if (!hash) continue;
            const url = basePath + '/data/characters/' + encodeURIComponent(name) + '/' + file + '.js?h=' + hash;
            if (characterResources.has(url)) {
                const queued = intent ? resourceQueue.indexOf(url) : -1;
                if (queued < 0) continue;
                resourceQueue.splice(queued, 1);
            }
            characterResources.add(url);
            urls.push(url);
        }
        if (intent) resourceQueue.unshift(...urls);
        else resourceQueue.push(...urls);
        drainResourceQueue();
    }

    async function warmCharacter(name) {
        const index = await readCharacterIndex();
        if (!canPrefetch() || !index || !Object.hasOwn(index, name) || characters.has(name) || characters.size >= characterLimit) return;

        characters.add(name);
        warmCharacterResources(index, name, initialCharacterFiles, true);
    }

    function prefetchCharacters(names, hashes) {
        if (!canPrefetch() || !hashes) return;
        const selection = [...new Set(names)].filter(name => Object.hasOwn(hashes, name));
        selection.forEach(name => warmCharacterResources(hashes, name));
        portraitQueue = selection.filter(name => !portraits.has(name));
        drainPortraitQueue();
    }

    function prepareCharacterPrefetch(readNames) {
        const run = async () => {
            if (pendingSelection !== run || !canPrefetch()) return;
            const hashes = await readCharacterIndex();
            if (pendingSelection !== run || !canPrefetch()) return;
            pendingSelection = undefined;
            prefetchCharacters(readNames(), hashes);
        };
        pendingSelection = run;
        if (document.readyState === 'complete') setTimeout(run, 0);
        else window.addEventListener('load', run, { once: true });
    }

    function drainPortraitQueue() {
        while (canPrefetch() && activePortraits < automaticPortraitConcurrency && portraitQueue.length) {
            const name = portraitQueue.shift();
            if (portraits.has(name)) continue;
            activePortraits++;
            warmPortrait(name, () => {
                activePortraits--;
                drainPortraitQueue();
            });
        }
    }

    function warmPortrait(name, complete) {
        portraits.add(name);
        const image = new Image();
        image.fetchPriority = 'low';
        image.onload = complete;
        image.onerror = () => {
            portraits.delete(name);
            intentPortraits.delete(name);
            complete?.();
        };
        image.src = basePath + '/assets/img/character-detail/' + encodeURIComponent(name) + '.webp';
    }

    function prepareHomePrefetch(readRoster) {
        homePrefetch = readRoster;
        if (homePrefetchScheduled) return;
        homePrefetchScheduled = true;

        async function warmHome() {
            if (!canPrefetch()) return;
            try {
                const names = await homePrefetch();
                if (!canPrefetch()) return;
                const hashes = await readCharacterIndex();
                if (!canPrefetch()) return;
                prefetchCharacters(names.slice(0, latestCharacterCount), hashes);
                for (const name of names.slice(0, latestCharacterCount)) {
                    const image = new Image();
                    image.fetchPriority = 'low';
                    ResponsiveImages.setRosterPortrait(image, basePath + '/assets/img/character-cards/' + name + '.webp');
                }
            } catch (_) {
                // The roster page loads its own images if prefetching fails.
            }
        }

        const schedule = () => {
            const delay = navigator.serviceWorker && !navigator.serviceWorker.controller ? 800 : 400;
            setTimeout(() => {
                if ('requestIdleCallback' in window) requestIdleCallback(warmHome);
                else void warmHome();
            }, delay);
        };
        if (document.readyState === 'complete') schedule();
        else window.addEventListener('load', schedule, { once: true });
    }

    function warmDocument(path) {
        if (documents.has(path) || documents.size >= documentLimit ||
            !HTMLScriptElement.supports?.('speculationrules')) return;

        documents.add(path);
        const rules = document.createElement('script');
        rules.type = 'speculationrules';
        rules.textContent = JSON.stringify({ prefetch: [{ source: 'list', urls: [path] }] });
        document.head.appendChild(rules);
    }

    function cancelIntent(link) {
        if (link && pendingIntent?.link !== link) return;
        clearTimeout(pendingIntent?.timer);
        pendingIntent = undefined;
    }

    function scheduleIntent(link) {
        if (!canPrefetch() || pendingIntent?.link === link) return;
        const url = destination(link);
        if (!url) return;

        const name = link.dataset.characterPrefetch;
        cancelIntent();
        const timer = setTimeout(() => {
            pendingIntent = undefined;
            if (!link.isConnected || link.href !== url.href || !canPrefetch()) return;
            if (name) {
                warmCharacter(name);
                if (link.hasAttribute('data-character-prefetch-portrait') && !portraits.has(name) &&
                    intentPortraits.size < portraitLimit) {
                    intentPortraits.add(name);
                    warmPortrait(name);
                }
            } else {
                warmDocument(url.pathname);
            }
        }, name ? characterDelay : documentDelay);
        pendingIntent = { link, timer };
    }

    document.addEventListener('pointerover', event => {
        if (event.pointerType !== 'mouse') return;
        const link = event.target.closest(intentSelector);
        if (link && !link.contains(event.relatedTarget)) scheduleIntent(link);
    });

    document.addEventListener('pointerout', event => {
        if (event.pointerType !== 'mouse') return;
        const link = event.target.closest(intentSelector);
        if (link && !link.contains(event.relatedTarget) && !link.matches(':focus-visible')) cancelIntent(link);
    });

    document.addEventListener('focusin', event => {
        const link = event.target.closest(intentSelector);
        if (link?.matches(':focus-visible')) scheduleIntent(link);
    });

    document.addEventListener('focusout', event => {
        const link = event.target.closest(intentSelector);
        if (link && !link.matches(':hover')) cancelIntent(link);
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') cancelIntent();
        else {
            drainResourceQueue();
            drainPortraitQueue();
        }
    });

    window.LufelNavigationPrefetch = { prepareHomePrefetch, prepareCharacterPrefetch, latestCharacterCount };
})();
