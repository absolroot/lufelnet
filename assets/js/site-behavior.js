(() => {
    'use strict';

    if (!['lufel.net', 'www.lufel.net'].includes(location.hostname) ||
        window !== window.top || navigator.globalPrivacyControl === true ||
        navigator.doNotTrack === '1' || typeof window.gtag !== 'function') return;

    const locales = new Set(['kr', 'en', 'jp', 'cn', 'es']);
    const areas = new Set([
        'home', 'character', 'wonder-weapon', 'tier', 'tier-maker', 'tactic', 'tactic-maker',
        'defense-calc', 'critical-calc', 'material-calc', 'pull-calc', 'pay-calc', 'persona',
        'revelations', 'revelation-setting', 'synergy', 'schedule', 'maps', 'astrolabe',
        'article', 'gallery', 'inflation', 'velvet-trial', 'pull-tracker', 'share-character',
        'share-revelation', '2nd-anniversary', '2.5-anniversary', 'about'
    ]);

    function route(url) {
        const parts = url.pathname.split('/').filter(Boolean);
        const locale = locales.has(parts[0]) ? parts.shift() : '';
        const [segment = 'home', detail = ''] = parts;
        let area = segment.replace(/\.html$/, '');
        if (area === 'index') area = 'home';
        if (!areas.has(area)) return null;
        if (area === 'tactic' && /^(library|tactics(?:-legacy)?\.html)$/.test(detail)) area = 'tactic-library';
        if (area === 'tactic' && /^(upload|tactic-upload\.html)$/.test(detail)) area = 'tactic-upload';
        if (area === 'pull-tracker' && detail === 'global-stats') area = 'pull-tracker-global';
        const slug = /^[a-z][a-z0-9-]{0,79}$/i.test(detail) ? detail.toLowerCase() : '';
        return { area: area.replace(/-/g, '_'), locale, slug };
    }

    const page = route(location);
    if (!page) return;

    function token(value) {
        return typeof value === 'string' && /^[a-z][a-z0-9_-]{0,79}$/.test(value) ? value : undefined;
    }

    function publicEntity(value) {
        const id = String(value ?? '');
        if (/^(\d{1,20}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(id)) {
            return 'tactic_' + id.toLowerCase();
        }
    }

    function locale() {
        const current = document.documentElement.dataset.lang ||
            window.LanguageRouter?.getCurrentLanguage?.() || page.locale;
        const html = { ko: 'kr', ja: 'jp', zh: 'cn', 'zh-CN': 'cn', es: 'es', en: 'en' };
        return locales.has(current) ? current : html[document.documentElement.lang] || 'kr';
    }

    function linkRoute(href) {
        try {
            const url = new URL(href, location.href);
            return url.origin === location.origin ? route(url) : null;
        } catch {
            return null;
        }
    }

    let entity = page.area === 'character' ? token(page.slug) : undefined;
    let tacticEntity;
    const once = new Set();

    function send(event, { action, variant, entityId, seconds } = {}) {
        const lang = locale();
        const groupPath = {
            home: '', tactic_library: 'tactic/library/', tactic_upload: 'tactic/upload/',
            pull_tracker_global: 'pull-tracker/global-stats/'
        }[page.area] ?? page.area.replace(/_/g, '-') + '/';
        const params = {
            send_to: 'G-57DTGQ5TR7',
            content_group: page.area,
            ln_locale: lang,
            page_location: location.origin + '/' + lang + '/' + groupPath,
            page_title: 'LufelNet · ' + page.area,
            page_referrer: ''
        };
        if (token(action)) params.ln_action = action;
        if (token(variant)) params.ln_variant = variant;
        if (token(entityId)) params.ln_entity = entityId;
        if (Number.isInteger(seconds)) params.ln_visible_seconds = seconds;
        window.gtag('event', event, params);
    }

    function action(name, variant, entityId = tacticEntity || entity) {
        send('ln_feature_action', { action: name, variant, entityId });
    }

    function markFeatureUsed(name, variant) {
        if (!once.has('use')) {
            once.add('use');
            send('ln_feature_used', { action: name, variant });
        }
    }

    function featureUse(name, variant) {
        markFeatureUsed(name, variant);
        action(name, variant);
    }

    const watched = new Map();
    const intersecting = new Set();
    let clock = performance.now();
    let foreground = document.visibilityState === 'visible' && document.hasFocus();
    let timer;

    function flushView(view) {
        const seconds = Math.floor(view.pending / 1000);
        if (!view.seen || !seconds) return;
        view.pending -= seconds * 1000;
        send('ln_content_time', { ...view, seconds });
    }

    function measure(now, flush = false) {
        const elapsed = Math.min(Math.max(now - clock, 0), 2000);
        clock = now;
        if (foreground) {
            for (const element of intersecting) {
                const view = watched.get(element);
                if (!element.isConnected || !view ||
                    element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;
                view.pending += elapsed;
                if (!view.seen && view.pending >= 2000) {
                    view.seen = true;
                    send('ln_content_view', view);
                }
                if (view.pending >= 15000) flushView(view);
            }
        }
        if (flush) watched.forEach(flushView);
    }

    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
        measure(performance.now());
        for (const entry of entries) {
            const viewport = entry.rootBounds;
            const height = Math.min(entry.boundingClientRect.height, (viewport?.height || innerHeight) * 0.45);
            if (entry.isIntersecting && height > 0 && entry.intersectionRect.height >= height * 0.5) {
                intersecting.add(entry.target);
            } else {
                intersecting.delete(entry.target);
            }
        }
    }, { threshold: [0, 0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1] }) : null;

    function updateForeground() {
        measure(performance.now(), true);
        foreground = document.visibilityState === 'visible' && document.hasFocus();
        clearInterval(timer);
        timer = foreground && watched.size ? setInterval(() => measure(performance.now()), 1000) : undefined;
    }

    function watch(element, name, variant, entityId) {
        if (!observer || !element) return;
        const previous = watched.get(element);
        if (previous?.entityId === entityId && previous?.action === name && previous?.variant === variant) return;
        if (previous) {
            measure(performance.now());
            flushView(previous);
            intersecting.delete(element);
            observer.unobserve(element);
        }
        watched.set(element, { action: name, variant, entityId, seen: false, pending: 0 });
        observer.observe(element);
        if (!timer && foreground) {
            clock = performance.now();
            timer = setInterval(() => measure(performance.now()), 1000);
        }
    }

    document.addEventListener('visibilitychange', updateForeground);
    window.addEventListener('focus', updateForeground);
    window.addEventListener('blur', updateForeground);
    window.addEventListener('pagehide', () => {
        measure(performance.now(), true);
        foreground = false;
        clearInterval(timer);
        timer = undefined;
    });
    window.addEventListener('pageshow', updateForeground);

    window.LufelBehavior = {
        action,
        bossPreset(id) {
            if (page.area === 'defense_calc' && Number.isInteger(id)) featureUse('boss_preset', 'boss_' + id);
        },
        tierCharacter(href) {
            const target = linkRoute(href);
            if (target?.area === 'character') action('open_character', undefined, token(target.slug));
        },
        weapon(element, slug, source) {
            if (!token(slug)) return;
            entity = slug;
            if (source === 'tab') action('select_weapon', source);
            watch(element, 'weapon_detail', source, slug);
        },
        article(element, id) {
            if (page.area === 'article') watch(element, 'article_body', undefined, token(id?.toLowerCase()));
        },
        tacticPost(name, id, version) {
            const entityId = publicEntity(id);
            const variant = version === 'v3' ? 'v3' : 'legacy';
            if (name === 'load_tactic') {
                tacticEntity = entityId;
                watch(document.querySelector(version === 'v3' ? '#tacticTable' : '#turns'),
                    'tactic_turns', variant, entityId);
            }
            action(name, variant, entityId);
        }
    };

    const characterSections = {
        '.review-card': 'review', '.settings-card': 'setup', '.skills-card': 'skills',
        '.ritual-card': 'awareness', '.stats-card': 'stats', '.weapons-card': 'weapons',
        '#nature-skill-card': 'nature_skills', '.innate-card': 'innate',
        '.recommended-persona-card': 'recommended_personas', '.recommended-party-card': 'recommended_party',
        '#character-tactic-examples': 'tactic_examples', '#character-allout': 'all_out'
    };

    const calculator = {
        defense_calc: {
            '.kotone-character-option': 'copy_source',
            'input[data-skill-effect-amp-toggle], input[data-skill-effect-amp-value]': 'skill_amp',
            '#baseDefenseInput, #defenseCoefInput': 'boss_input',
            '#revelationPenetrate, #explanationPower, #otherReduce, #windsweptCheckbox': 'modifier',
            '#penetrateTableBody input, #defenseTableBody input, #penetrateTableBody select, #defenseTableBody select': 'source'
        },
        critical_calc: {
            '.kotone-character-option': 'copy_source',
            '#skillEffectAmpToggle, #skillEffectAmpValue': 'skill_amp',
            '#revelationCritical, #explanationPower': 'modifier',
            '#buffTableBody input, #selfTableBody input, #buffTableBody select, #selfTableBody select': 'source'
        },
        pull_calc: { 'input[type="number"], input[type="checkbox"], select': 'estimate_input' },
        pay_calc: { 'input[type="number"], input[type="checkbox"], select': 'estimate_input' }
    }[page.area];

    const clickActions = {
        character: {
            '.enhancement-btn': ['weapon_refinement', 'stage'], '.qevel-btn': ['open_qevel'],
            '#nature-skill-tabs button': ['choose_nature_element'],
            '#character-allout-prev, #character-allout-next, #character-allout-dots button': ['change_all_out'],
            '.character-video-play': ['play_video'],
            '.filter-toggle-btn': ['open_filter'], '.filter-reset-btn': ['reset_filters']
        },
        wonder_weapon: {
            '.source-filter-btn': ['filter_source', 'source'],
            '#weaponDetail [data-level]': ['change_weapon_level', 'level'],
            '#weaponDetail [data-shard-index]': ['toggle_shard']
        },
        tactic_library: {
            '#regionButtons [data-region]': ['filter_region', 'region'],
            '#typeButtons [data-type]': ['filter_type', 'type'],
            '#rankingSection [data-period], .ranking-tab[data-period]': ['ranking_period', 'period'],
            '.tactic-library-upload': ['open_upload']
        },
        tier: {
            '.filter-toggle-btn': ['open_filter'], '.filter-reset-btn': ['reset_filters']
        },
        tier_maker: {
            '.filter-toggle-btn': ['open_filter'], '.filter-reset-btn': ['reset_filters']
        },
        tactic_maker: {
            '#btnEditMode': ['toggle_edit'], '#btnAddTurn': ['add_turn'], '#btnImport': ['open_import'],
            '#btnExport': ['export'], '#btnShare': ['open_share'], '#btnCapture': ['capture'], '#btnUpload': ['open_upload']
        },
        tactic: {
            '.toggle-ui-btn': ['toggle_edit'], '.mobile-lock-btn': ['toggle_lock'],
            '.tab-button[data-tab]': ['change_tab', 'tab']
        },
        defense_calc: {
            '.boss-type-tab': ['boss_mode', 'type'], '.tab-button[data-tab]': ['change_tab', 'tab'],
            '[data-accordion-bulk-toggle]': ['toggle_sources']
        },
        critical_calc: {
            '.tab-button[data-tab]': ['change_tab', 'tab'], '[data-accordion-bulk-toggle]': ['toggle_sources']
        },
        material_calc: {
            '#addCharacterBtn': ['open_add_character'], '#backupBtn': ['backup'], '#loadBtn': ['open_restore'],
            '#plannerFilterToggle': ['open_filter'], '#collapseSummary': ['toggle_summary']
        },
        maps: {
            '.map-tab[data-map-id]': ['switch_map', 'mapId'], '#zoom-reset': ['reset_zoom'],
            '#mobile-filter-btn': ['open_object_filter'], '#mobile-map-btn': ['open_map_picker']
        },
        schedule: { '.filter-btn[data-filter]': ['filter_schedule', 'filter'] },
        velvet_trial: { '#vt-chapter-tabs button': ['choose_chapter'] },
        persona: {
            '#filterOpenBtn': ['open_filter'], '#filterSaveBtn': ['apply_filters'], '#filterResetBtn': ['reset_filters']
        },
        revelations: { '.rev-tab[data-tab]': ['change_stat_tab', 'tab'], '#resetFilterBtn': ['reset_filters'] },
        synergy: { '.time-filter-btn[data-time]': ['filter_time', 'time'], '.character-tab': ['select_confidant'] },
        gallery: { '.gallery-tab[data-gallery-tab]': ['change_tab', 'galleryTab'] },
        pull_tracker: {
            '#pull-tracker-tab-global': ['open_global_stats'], '#importBtn': ['open_import'], '#exportBtn': ['export']
        },
        pull_tracker_global: { '#pull-tracker-tab-individual': ['open_personal_tracker'] }
    }[page.area] || {};

    const tacticTypes = { '흉몽': 'nightmare', '바다': 'sea', '이벤트': 'event', '기타': 'other' };

    function onClick(event) {
        if (!event.isTrusted || !(event.target instanceof Element)) return;
        const target = event.target;
        const link = target.closest('a[href]');
        const post = link?.closest('.post-item[data-post-id]');
        if (page.area === 'tactic_library' && post && new URL(link.href).searchParams.has('library')) {
            const version = linkRoute(link.href)?.area === 'tactic_maker' ? 'v3' : 'legacy';
            window.LufelBehavior.tacticPost('open_tactic', post.dataset.postId, version);
            return;
        }
        if (event.type === 'auxclick') return;
        if (page.area === 'character') {
            const toc = target.closest('.character-page-toc-link');
            if (toc) {
                const section = document.getElementById(toc.dataset.target);
                const key = Object.keys(characterSections).find(selector => section?.matches(selector));
                action('jump_to_section', characterSections[key]);
                return;
            }
        }
        for (const [selector, [name, field]] of Object.entries(clickActions)) {
            const control = target.closest(selector);
            if (!control) continue;
            const raw = field ? control.dataset[field] : '';
            const variant = /^\d+$/.test(raw) ? 'level_' + raw : tacticTypes[raw] || raw?.toLowerCase().replaceAll(' ', '_');
            action(name, variant);
            break;
        }
        if (calculator) {
            for (const [selector, name] of Object.entries(calculator)) {
                if (!target.closest(selector)?.matches('.kotone-character-option')) continue;
                featureUse(name);
                break;
            }
        }
        const destination = link && linkRoute(link.href);
        if (destination && (destination.area !== page.area || destination.slug !== page.slug) &&
            !(page.area === 'tier' && destination.area === 'character')) {
            send('ln_navigation', {
                action: 'open_feature', variant: destination.area,
                entityId: ['character', 'wonder_weapon'].includes(destination.area) ? token(destination.slug) : undefined
            });
        }
    }

    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', event => {
        if (event.button === 1) onClick(event);
    }, true);
    document.addEventListener('change', event => {
        if (!event.isTrusted || !(event.target instanceof Element)) return;
        if (['character', 'tier', 'tier_maker'].includes(page.area) &&
            event.target.matches('input[name="element"], input[name="position"], input[name="rarity"], input[name="tag"]')) {
            action('change_filter', event.target.name);
        }
        if (page.area === 'revelations' && event.target.matches('.filter-section input[type="checkbox"]')) {
            action('change_filter');
        }
        if (page.area === 'astrolabe' && event.target.matches('#region-selector')) action('change_region');
        for (const [selector, name] of Object.entries(calculator || {})) {
            if (!event.target.matches(selector)) continue;
            if (event.target.type === 'number' && (!event.target.value || !event.target.validity.valid)) return;
            featureUse(name);
            break;
        }
    }, true);
    document.addEventListener('input', event => {
        if (!event.isTrusted || !(event.target instanceof HTMLInputElement)) return;
        const input = event.target;
        if (calculator && input.type === 'number' && input.value && input.validity.valid && !once.has('use')) {
            const matched = Object.entries(calculator).find(([selector]) => input.matches(selector));
            if (matched) markFeatureUsed(matched[1]);
        }
        if (!input.matches('[data-lufel-search]:not([data-lufel-search="submit"])') ||
            !input.value.trim() || once.has('search')) return;
        once.add('search');
        action('search');
    }, true);

    document.addEventListener('DOMContentLoaded', () => {
        if (page.area === 'character') {
            const current = route(location);
            entity = token(current?.slug);
            if (document.querySelector('.skills-card')) {
                for (const [selector, name] of Object.entries(characterSections)) {
                    watch(document.querySelector(selector), 'character_section', name, entity);
                }
            }
        }
        send('ln_page_ready', { entityId: entity });
    }, { once: true });
})();
