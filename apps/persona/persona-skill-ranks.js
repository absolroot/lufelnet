(function () {
    const firstLevel = 6;
    const lastLegacyLevel = 8;
    const lastLevel = 10;

    function readSeries(text) {
        const number = String.raw`\d+(?:\.\d+)?\s*[%％]?`;
        const pattern = new RegExp(`(?:${number}\\s*[/／]\\s*){2,}${number}`, 'g');
        return Array.from(String(text || '').matchAll(pattern), match => {
            const original = match[0].trimEnd();
            const values = original.split(/[/／]/).map(value => value.replace(/\s|[%％]/g, ''));
            const percent = /[%％]/.test(original);
            const key = values.slice(0, 3).map(Number).join('/') + (percent ? '%' : '');
            return { original, index: match.index, values, percent, key };
        });
    }

    function expandedSeries(series, extensions) {
        const extra = Object.hasOwn(extensions || {}, series.key) && extensions[series.key];
        if (series.values.length !== 3 || !extra) return series.values;
        return [...series.values, ...extra];
    }

    function skillKey(name) {
        return String(name || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
    }

    const ranks = { firstLevel, lastLegacyLevel, lastLevel, readSeries, expandedSeries, skillKey };
    if (typeof module === 'object' && module.exports) module.exports = ranks;
    else window.PersonaSkillRanks = ranks;
})();
