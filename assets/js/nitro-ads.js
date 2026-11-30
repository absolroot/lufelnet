(function () {
    'use strict';

    const PLACEMENT_PRESETS = {
        banner: {
            sizes: [
                [970, 90],
                [728, 90],
                [320, 50]
            ]
        },
        leaderboard: {
            sizes: [
                [728, 90],
                [320, 50]
            ]
        },
        'multi-size-banner': {
            sizes: [
                [970, 90],
                [728, 90],
                [320, 50]
            ]
        },
        'multi-size-banner-with-rectangle': {
            sizes: [
                [970, 90],
                [728, 90],
                [336, 280],
                [300, 250],
                [320, 50]
            ],
            mobileSizes: [
                [336, 280],
                [300, 250],
                [320, 50]
            ]
        },
        rectangle: {
            sizes: [
                [300, 250]
            ]
        },
        incontent: {
            fitToContainer: true,
            sizes: [
                [300, 250],
                [970, 90],
                [728, 90],
                [320, 100],
                [320, 50]
            ]
        },
        article: {
            format: 'article',
            articleOffsetTop: 0,
            pageInterval: 3,
            report: {
                enabled: true,
                icon: true,
                wording: 'Report Ad',
                position: 'bottom-right'
            }
        }
    };

    const ASTROLABE_PATH = /^\/(?:(?:kr|en|jp|cn)\/)?astrolabe\/?$/i;
    const MAPS_PATH = /^\/(?:(?:kr|en|jp|cn)\/)?maps\/?$/i;
    const GALLERY_PATH = /^\/(?:(?:kr|en|jp|cn)\/)?gallery\/?$/i;

    const RIGHT_RAIL_ID = 'Sticky-1';
    const GLOBAL_PLACEMENTS = [
        {
            id: RIGHT_RAIL_ID,
            excludedPaths: [
                ASTROLABE_PATH,
                MAPS_PATH
            ],
            options: {
                format: 'rail',
                sizes: [
                    [300, 600],
                    [160, 600]
                ],
                rail: 'right',
                railOffsetTop: 0,
                railOffsetBottom: 0,
                railCollisionWhitelist: [
                    '.container',
                    '.carousel-slide',
                    '.slide-bg',
                    '.slide-left',
                    '.page-bottom-container'
                ],
                railCloseColor: '#666666',
                railSpacing: 10,
                railStack: false,
                railStickyTop: 0,
                railVerticalAlign: 'center',
                refreshTime: 30,
                refreshVisibleOnly: true,
                refreshLimit: 0,
                mediaQuery: '(min-width: 1860px)'
            }
        },
        {
            id: 'anchor-map',
            includedPaths: [MAPS_PATH],
            options: {
                format: 'anchor-v2',
                anchor: 'bottom',
                anchorBgColor: 'rgb(0 0 0 / 80%)',
                anchorClose: true,
                anchorPersistClose: false,
                anchorStickyOffset: 0,
                mediaQuery: '(min-width: 0px)'
            }
        },
        {
            id: 'anchor-astrolabe',
            includedPaths: [ASTROLABE_PATH],
            options: {
                format: 'anchor-v2',
                anchor: 'bottom',
                anchorBgColor: 'rgb(0 0 0 / 80%)',
                anchorClose: true,
                anchorPersistClose: false,
                anchorStickyOffset: 0,
                mediaQuery: '(min-width: 0px)'
            }
        }
    ];

    const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
    const RIGHT_RAIL_CONTENT_GAP_MIN = 48;
    const RIGHT_RAIL_CONTENT_GAP_MAX = 88;
    const RIGHT_RAIL_WIDE_VIEWPORT_MIN = 2560;
    const RIGHT_RAIL_WIDE_VIEWPORT_CONTENT_GAP_MAX = 112;
    const GALLERY_RIGHT_RAIL_CONTENT_GAP_MAX = 144;
    const RIGHT_RAIL_VERTICAL_SHIFT = 90;
    const PLACEMENT_VISIBLE_MARGIN = 1200;
    const MAX_PLACEMENT_VISIBLE_MARGIN = 4000;
    const MOBILE_BANNER_MEDIA_QUERY = '(max-width: 768px)';
    const isLocalDemo = LOCAL_HOSTNAMES.has(window.location.hostname);
    const initializedGlobalPlacements = new Set();
    const managedSlotSelector = '[data-nitro-ad].nitro-ad-slot';
    const placementStates = new WeakMap();
    const placementAnimations = new WeakMap();
    const pendingSizeObservers = new WeakMap();
    const RESIZE_DURATION = 560;
    const EMPTY_RESULT_DELAY = 240;
    const TIMEOUT_RESULT_DELAY = 1200;
    const renderedSizeObserver = new ResizeObserver((entries) => {
        for (const { target: slot } of entries) {
            if (slot.hasAttribute('data-nitro-placement-sized')) reserveRenderedHeight(slot);
        }
    });
    let contentReady = Boolean(window.LufelPageLifecycle?.isReady?.());

    function reserveRenderedHeight(slot) {
        // Include creative content that extends below Nitro's inner wrapper.
        const renderedHeight = slot.scrollHeight;
        const reservedHeight = Number.parseFloat(slot.style.getPropertyValue('--nitro-rendered-height'));
        if (renderedHeight > reservedHeight) {
            slot.style.setProperty('--nitro-rendered-height', `${renderedHeight}px`);
        }
    }

    function showPlacement(slot, state, height = 0) {
        window.clearTimeout(state?.emptyResultTimer);
        const target = height + 'px';
        const wasEmpty = slot.hasAttribute('data-nitro-placement-empty');
        if (slot.style.getPropertyValue('--nitro-rendered-height') === target &&
            slot.hasAttribute(height ? 'data-nitro-placement-sized' : 'data-nitro-placement-empty')) {
            if (height > 0) reserveRenderedHeight(slot);
            return;
        }

        const container = slot.closest('.nitro-ad-container');
        const previousHeight = container?.getBoundingClientRect().height;
        const previousSlotHeight = slot.style.getPropertyValue('--nitro-rendered-height');
        const previousAnimation = placementAnimations.get(slot);
        previousAnimation?.cancel();
        slot.style.setProperty('--nitro-rendered-height', target);
        slot.toggleAttribute('data-nitro-placement-sized', height > 0);
        slot.toggleAttribute('data-nitro-placement-empty', height === 0);
        if (height > 0) {
            reserveRenderedHeight(slot);
            renderedSizeObserver.observe(slot);
        } else {
            renderedSizeObserver.unobserve(slot);
        }
        if (!container || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const nextHeight = container.getBoundingClientRect().height;
        const finish = () => {
            container.style.removeProperty('height');
            placementAnimations.delete(slot);
        };
        if (previousHeight === nextHeight || (previousHeight < nextHeight && !wasEmpty)) {
            finish();
            return;
        }
        const restoreReservation = () => {
            slot.removeAttribute('data-nitro-placement-empty');
            slot.style.setProperty('--nitro-rendered-height', previousSlotHeight);
        };
        if (window.gsap) {
            const tween = window.gsap.fromTo(container, { height: previousHeight }, {
                height: nextHeight, duration: RESIZE_DURATION / 1000, ease: 'sine.inOut', onComplete: finish
            });
            placementAnimations.set(slot, { restoreReservation, cancel() { tween.kill(); finish(); } });
        } else {
            const animation = container.animate(
                [{ height: previousHeight + 'px' }, { height: nextHeight + 'px' }],
                { duration: RESIZE_DURATION, easing: 'cubic-bezier(.37,0,.63,1)' }
            );
            animation.onfinish = finish;
            placementAnimations.set(slot, {
                restoreReservation,
                cancel() { animation.onfinish = null; animation.cancel(); finish(); }
            });
        }
    }

    function isBlankCreative(adInfo) {
        return adInfo?.type === 'blank' || adInfo?.bidder === 'blank';
    }

    function getCreativeHeight(adInfo) {
        const height = Number(adInfo?.height);
        return Number.isFinite(height) && height > 0 ? Math.round(height) : 0;
    }

    function trackPlacementRequest(event) {
        const { id, requestId } = event.detail || {};
        const slot = id && document.getElementById(id);
        if (!requestId || !slot?.matches(managedSlotSelector)) return;

        const previous = placementStates.get(slot);
        if (previous?.requestId === requestId) return;
        window.clearTimeout(previous?.emptyResultTimer);
        const animation = placementAnimations.get(slot);
        if (slot.hasAttribute('data-nitro-placement-empty')) {
            if (animation) {
                animation.cancel();
                animation.restoreReservation();
            }
            if (slot.dataset.nitroReserveSpace === 'true') {
                slot.removeAttribute('data-nitro-placement-empty');
                slot.style.removeProperty('--nitro-rendered-height');
            }
        }
        placementStates.set(slot, { requestId });
    }

    document.addEventListener('nitroAds.adRequested', trackPlacementRequest);
    document.addEventListener('nitroAds.adDeferred', trackPlacementRequest);

    document.addEventListener('nitroAds.adResult', (event) => {
        const { id, requestId, status, adInfo, refresh } = event.detail || {};
        const slot = id && document.getElementById(id);
        if (!requestId || !status || !slot?.matches(managedSlotSelector)) return;

        if (!placementStates.has(slot)) trackPlacementRequest(event);
        const state = placementStates.get(slot);
        if (state.requestId !== requestId) return;
        state.status = status;

        if (status !== 'filled' || isBlankCreative(adInfo)) {
            if (state.renderedHeight) {
                showPlacement(slot, state, state.renderedHeight);
                return;
            }
            // Keep the last occupied height between refreshes so content does not jump on each auction.
            if (refresh && slot.hasAttribute('data-nitro-placement-sized')) return;

            // Keep reserved slots measurable after a blank result or a timed-out request.
            if (slot.dataset.nitroReserveSpace === 'true' &&
                (status === 'unfilled' || status === 'timeout' || status === 'filled')) return;

            // A timeout can be followed by a late creative from the same request.
            const delay = status === 'timeout' ? TIMEOUT_RESULT_DELAY : EMPTY_RESULT_DELAY;
            state.emptyResultTimer = window.setTimeout(() => {
                if (slot.isConnected && placementStates.get(slot) === state) {
                    showPlacement(slot, state);
                }
            }, delay);
            return;
        }

        const height = getCreativeHeight(adInfo) || state.renderedHeight;
        if (height) showPlacement(slot, state, height);
    });

    document.addEventListener('nitroAds.rendered', (event) => {
        const { id, requestId, adInfo, type, late } = event.detail || {};
        if (type === 'blank' || isBlankCreative(adInfo)) return;

        const placementId = id || adInfo?.adUnitCode;
        const height = getCreativeHeight(adInfo);
        if (placementId === RIGHT_RAIL_ID) {
            const close = document.getElementById(RIGHT_RAIL_ID + '-close');
            const width = Number(adInfo?.width);
            if (close && height && Number.isFinite(width) && width > 0) {
                close.style.setProperty('--nitro-rail-creative-half-width', `${width / 2}px`);
                close.style.setProperty('--nitro-rail-creative-half-height', `${height / 2}px`);
            }
            return;
        }

        const slot = document.getElementById(placementId || '');
        const state = slot && placementStates.get(slot);
        if (!state || state.requestId !== (requestId || adInfo?.requestId)) return;

        if (!height) return;
        state.renderedHeight = height;
        if (state.status === 'filled' || late === true) {
            showPlacement(slot, state, height);
        }
    });

    document.addEventListener('lufel:nitro-loader-status', (event) => {
        if (event.detail !== 'blocked') return;
        document.querySelectorAll(managedSlotSelector).forEach((slot) => showPlacement(slot, placementStates.get(slot)));
    });

    function resolveGlobalPlacementOptions(placement) {
        const options = { ...placement.options };
        if (options.format !== 'rail' || options.rail !== 'right') return options;

        const mainWrapper = document.querySelector('.main-wrapper');
        const railSizes = options.sizes || [];
        if (!mainWrapper || !railSizes.length) return null;

        const viewportWidth = document.documentElement.clientWidth;
        const mainWrapperStyles = window.getComputedStyle(mainWrapper);
        const contentRight = mainWrapper.getBoundingClientRect().right
            - (Number.parseFloat(mainWrapperStyles.paddingRight) || 0);
        const minimumRailSpacing = Number.isFinite(options.railSpacing) ? options.railSpacing : 10;
        const availableRailWidth = Math.floor(
            viewportWidth - contentRight - RIGHT_RAIL_CONTENT_GAP_MIN - minimumRailSpacing
        );
        const fittingRailSizes = railSizes.filter(([width]) => width <= availableRailWidth);
        if (!fittingRailSizes.length) return null;

        options.sizes = fittingRailSizes;

        const railWidth = Math.max(...fittingRailSizes.map(([width]) => width));
        const railHeight = Math.max(...fittingRailSizes.map(([, height]) => height));
        const maximumContentGap = GALLERY_PATH.test(window.location.pathname)
            ? GALLERY_RIGHT_RAIL_CONTENT_GAP_MAX
            : viewportWidth >= RIGHT_RAIL_WIDE_VIEWPORT_MIN
                ? RIGHT_RAIL_WIDE_VIEWPORT_CONTENT_GAP_MAX
                : RIGHT_RAIL_CONTENT_GAP_MAX;
        const contentGap = Math.min(
            maximumContentGap,
            Math.max(
                RIGHT_RAIL_CONTENT_GAP_MIN,
                Math.floor(viewportWidth - contentRight - railWidth - minimumRailSpacing)
            )
        );
        const contentAlignedSpacing = Math.floor(
            viewportWidth - contentRight - railWidth - contentGap
        );

        options.railSpacing = Math.max(minimumRailSpacing, contentAlignedSpacing);

        if (railHeight) {
            const centeredTop = Math.floor((window.innerHeight - railHeight) / 2);
            const elevatedTop = Math.max(0, centeredTop - RIGHT_RAIL_VERTICAL_SHIFT);

            options.railVerticalAlign = 'top';
            options.railOffsetTop = elevatedTop;
            options.railStickyTop = elevatedTop;
        }

        return options;
    }

    async function createAd(id, options, resetInitializedState) {
        if (typeof window.LufelNitroAds?.recordDebugTiming === 'function') {
            window.LufelNitroAds.recordDebugTiming('request', { id });
        }

        try {
            await window.nitroAds.createAd(id, {
                demo: isLocalDemo,
                report: {
                    enabled: true,
                    icon: true,
                    wording: 'Report Ad',
                    position: 'top-right'
                },
                ...options
            });
        } catch (error) {
            resetInitializedState();
            console.error(`[NitroAds] Failed to create placement: ${id}`, error);
        }
    }

    function waitForPlacementWidth(slot, container) {
        if (pendingSizeObservers.has(slot)) return;
        const observer = new ResizeObserver(() => {
            if (slot.isConnected && window.__lufelNitroLoaderStatus !== 'blocked') {
                createPlacement(slot);
                return;
            }
            observer.disconnect();
            pendingSizeObservers.delete(slot);
        });
        pendingSizeObservers.set(slot, observer);
        observer.observe(slot);
        if (container !== slot) observer.observe(container);
    }

    function createPlacement(slot) {
        if (!slot.id || slot.dataset.nitroInitialized === 'true') return;
        const managed = slot.matches(managedSlotSelector);
        if (managed && window.__lufelNitroLoaderStatus === 'blocked') {
            showPlacement(slot);
            return;
        }
        if (slot.dataset.nitroStartAfter === 'content-ready' && !contentReady) return;

        const format = slot.dataset.nitroFormat || 'banner';
        const mediaQuery = slot.dataset.nitroMediaQuery;
        const basePreset = PLACEMENT_PRESETS[format];
        if (!basePreset) {
            console.warn(`[NitroAds] Unknown placement format: ${format}`);
            return;
        }

        const { fitToContainer = false, mobileSizes, ...baseOptions } = basePreset;
        const isMobile = window.matchMedia(MOBILE_BANNER_MEDIA_QUERY).matches;
        let preset = baseOptions;
        if (
            (format === 'banner' || format === 'leaderboard' || format === 'multi-size-banner')
            && isMobile
        ) {
            preset = {
                ...preset,
                sizes: preset.sizes.filter(([width, height]) => width <= 320 && height <= 50)
            };
        } else if (mobileSizes && isMobile) {
            preset = { ...preset, sizes: mobileSizes };
        }
        if (fitToContainer || managed) {
            const container = slot.closest('.nitro-ad-container') || slot;
            const availableWidth = Math.min(slot.clientWidth, container.clientWidth);
            const fittingSizes = preset.sizes.filter(([width]) => width <= availableWidth);
            if (!fittingSizes.length && isMobile && availableWidth >= 300 &&
                preset.sizes.some(([width, height]) => width === 320 && height === 50)) {
                fittingSizes.push([300, 50]);
            }
            if (!fittingSizes.length) {
                // Sections populated asynchronously can have zero width on the first pass.
                waitForPlacementWidth(slot, container);
                if (managed && availableWidth > 0) showPlacement(slot);
                return;
            }
            const observer = pendingSizeObservers.get(slot);
            if (observer) {
                observer.disconnect();
                pendingSizeObservers.delete(slot);
                slot.removeAttribute('data-nitro-placement-empty');
            }
            preset = { ...preset, sizes: fittingSizes };
        }

        const requestedVisibleMargin = Number.parseInt(slot.dataset.nitroVisibleMargin, 10);
        const visibleMargin = Number.isFinite(requestedVisibleMargin)
            ? Math.max(0, Math.min(MAX_PLACEMENT_VISIBLE_MARGIN, requestedVisibleMargin))
            : PLACEMENT_VISIBLE_MARGIN;

        slot.dataset.nitroInitialized = 'true';

        createAd(slot.id, {
            ...preset,
            ...(mediaQuery ? { mediaQuery } : {}),
            visibleMargin,
            ...(format === 'article' && isMobile ? { pageInterval: 4 } : {}),
            ...(slot.dataset.nitroRenderVisibleOnly === 'true' ? {
                renderVisibleOnly: true
            } : {}),
        }, () => {
            delete slot.dataset.nitroInitialized;
            if (managed) showPlacement(slot, placementStates.get(slot));
        });
    }

    function createGlobalPlacement(placement) {
        if (!placement.id || initializedGlobalPlacements.has(placement.id)) return;
        if (placement.includedPaths && !placement.includedPaths.some((pattern) => pattern.test(window.location.pathname))) return;
        if (placement.excludedPaths?.some((pattern) => pattern.test(window.location.pathname))) return;

        const options = resolveGlobalPlacementOptions(placement);
        if (!options) return;

        initializedGlobalPlacements.add(placement.id);
        createAd(placement.id, options, () => {
            initializedGlobalPlacements.delete(placement.id);
        });
    }

    function initializePlacements() {
        document.querySelectorAll('[data-nitro-ad]').forEach(createPlacement);
        GLOBAL_PLACEMENTS.forEach(createGlobalPlacement);
    }

    function initializeContentReadyPlacements() {
        contentReady = true;
        document.querySelectorAll('[data-nitro-ad][data-nitro-start-after="content-ready"]').forEach(createPlacement);
    }

    window.LufelNitroAds = window.LufelNitroAds || {};
    window.LufelNitroAds.initializePlacements = initializePlacements;

    document.addEventListener('lufel:content-ready', initializeContentReadyPlacements, { once: true });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializePlacements, { once: true });
    } else {
        initializePlacements();
    }
})();
