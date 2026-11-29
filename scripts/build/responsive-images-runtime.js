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

    window.ResponsiveImages = { set, attributes, personaCardSizes, setRosterPortrait };
    window.TierImages = window.ResponsiveImages;
})();
