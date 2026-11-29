(() => {
    const files = /* IMAGE_WIDTHS */ {};

    function candidates(src, registry = files) {
        if (!src) return '';
        const url = new URL(src, document.baseURI);
        if (url.origin !== location.origin) return '';
        const pathname = url.pathname.replaceAll(',', '%2C');
        const marker = pathname.includes('/apps/persona/persona_icon/') ? '/apps/persona/persona_icon/' : '/assets/img/';
        const index = pathname.indexOf(marker);
        if (index < 0) return '';
        const root = pathname.slice(0, index) + '/assets/img/';
        const encoded = pathname.slice(index + (marker === '/assets/img/' ? marker.length : 1));
        let key;
        try {
            key = decodeURIComponent(encoded);
        } catch {
            return '';
        }
        const widths = registry[key];
        if (!Array.isArray(widths) || widths.length < 2) return '';
        return widths.map((width, i) => {
            if (i === widths.length - 1) return pathname + ' ' + width + 'w';
            const variant = encoded + (encoded.endsWith('.webp') ? '' : '.webp');
            const file = encoded.startsWith('tier/')
                ? 'tier/' + width + '/' + encoded.slice(5)
                : 'responsive/' + width + '/' + variant;
            return root + file + ' ' + width + 'w';
        }).join(', ');
    }

    const bannerDimensions = /* BANNER_DIMENSIONS */ {};
    function bannerSources(src, scale) {
        const url = new URL(src, document.baseURI);
        const dimensions = bannerDimensions[url.pathname.split('/assets/img/')[1]];
        if (!dimensions || url.origin !== location.origin) return null;
        const srcset = candidates(src);
        if (!srcset) return null;
        const [width, height] = dimensions;
        // object-fit: cover must fill the 250px-tall mobile viewport.
        const zoom = Math.max(1, scale || 1);
        const minWidth = Math.ceil(250 * width / height * zoom);
        return { srcset, sizes: `(max-width: 768px) max(${minWidth}px, ${zoom * 100}vw), ${width}px` };
    }

    function set(image, src, sizes) {
        const srcset = candidates(src);
        if (srcset) {
            if (sizes.startsWith('auto,')) image.loading = 'lazy';
            image.sizes = sizes;
            image.srcset = srcset;
        } else {
            image.removeAttribute('srcset');
            image.removeAttribute('sizes');
        }
        image.src = src;
    }

    function escapeAttribute(value) {
        return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    }

    function attributes(src, sizes, registry) {
        const srcset = candidates(src, registry);
        const responsive = srcset ? 'sizes="' + escapeAttribute(sizes) + '" srcset="' + escapeAttribute(srcset) + '" ' : '';
        return responsive + 'src="' + escapeAttribute(src) + '"';
    }

    const personaRatios = /* PERSONA_RATIOS */ {};
    function personaCardSizes(name, sizes) {
        const ratio = personaRatios[name + '.webp'] || 1;
        return sizes.replace(/([\d.]+)px(?=\s*(?:,|$))/g, (_, width) => Math.ceil(Number(width) * ratio) + 'px');
    }

    function setRosterPortrait(image, src) {
        image.src = src;
        image.removeAttribute('srcset');
        image.removeAttribute('sizes');
    }

    const variantPath = /\/assets\/img\/(?:responsive|tier)\/\d+\//;
    const imagePath = /\.(?:png|jpe?g|webp|avif|gif|svg|ico)$/i;
    const retryParam = '__lufel_img_retry';
    const retryToken = Date.now().toString(36);
    const retriedUrls = new Set();
    const maxRetryUrls = 6;

    document.addEventListener('error', event => {
        const image = event.target;
        if (!(image instanceof HTMLImageElement) || !image.getAttribute('src')) return;
        const source = new URL(image.currentSrc || image.src, document.baseURI);
        if (source.origin !== location.origin || !imagePath.test(source.pathname) || source.searchParams.has(retryParam)) return;

        // A stale page can select a resized variant that has been removed.
        if (image.srcset && variantPath.test(source.pathname) && source.href !== image.src) {
            event.stopImmediatePropagation();
            image.removeAttribute('srcset');
            image.removeAttribute('sizes');
            return;
        }

        source.hash = '';
        if (!retriedUrls.has(source.href) && retriedUrls.size >= maxRetryUrls) return;
        retriedUrls.add(source.href);
        source.searchParams.set(retryParam, retryToken);
        event.stopImmediatePropagation();
        image.removeAttribute('srcset');
        image.removeAttribute('sizes');
        image.src = source.href;
    }, true);

    window.ResponsiveImages = { set, attributes, bannerSources, personaCardSizes, setRosterPortrait };
    window.TierImages = window.ResponsiveImages;
})();
