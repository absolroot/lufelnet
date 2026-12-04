/* Shared portrait, affinity, role and nameplate used by both roster views. */
window.RosterCard = (() => {
    function escape(value) {
        return String(value ?? '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[ch]);
    }

    function face(character, {baseUrl = '', displayName, capture, portrait, status = ''}) {
        const folder = baseUrl + '/assets/img/character-cards/';
        const loading = capture ? 'eager' : 'lazy';
        function icon(prefix, key, label, className, sizes) {
            if (!key) return '';
            const src = folder + encodeURIComponent(prefix + key + '.png');
            const attrs = capture ? `src="${escape(src)}"` : ResponsiveImages.attributes(src, sizes);
            return `<img ${attrs} class="${className}" alt="${escape(label)}" loading="${loading}">`;
        }
        const position = icon('직업_', character.rawPosition, character.position, 'position-icon',
            '(max-width: 720px) 18.4px, (max-width: 1200px) 20.6px, 22.5px');
        const element = icon('속성_', character.rawElement, character.element, 'element-icon',
            '(max-width: 720px) 10.8px, (max-width: 1200px) 12.1px, 13.2px');
        const image = portrait || folder + encodeURIComponent(character.key + '.webp');
        return `<div class="position-container">${position}</div>
            <img src="${escape(image)}" alt="${escape(character.name)}" class="character-img loaded" loading="${loading}"
                 data-fallback="${escape(folder + 'card_skeleton.webp')}" onerror="this.onerror=null;this.src=this.dataset.fallback">
            ${element}${status}
            <span class="name-text" data-persona3="${!!character.persona3}" data-persona4="${!!character.persona4}" data-persona5="${!!character.persona5}">${escape(displayName)}</span>`;
    }
    return {face};
})();
