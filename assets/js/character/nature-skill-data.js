(() => {
    'use strict';
    const urls = document.currentScript.dataset;
    let spanish;

    async function fetchData(lang) {
        const response = await fetch(urls[lang]);
        if (!response.ok) throw new Error('Failed to load elemental Mindscape skills: ' + lang);
        return response.json();
    }

    async function localize(source, region) {
        if (!urls.es) return source;
        spanish ||= fetchData('es').catch(error => {
            spanish = null;
            throw error;
        });
        const [rows, texts] = await Promise.all([source, spanish]);
        return rows.map(entry => {
            const text = texts[entry.skill.sn];
            return { ...entry, skill: { ...entry.skill, ...text, ...text?.regions?.[region] } };
        });
    }

    function element(nature) {
        if (!nature) return undefined;
        const key = { Phys: 'physical', Psychokinesis: 'psy', Support: 'buff' }[nature] || nature.toLowerCase();
        return window.I18N_COMMON_ES?.elements?.[key];
    }

    window.NatureSkillData = { fetchData, localize, element };
})();
