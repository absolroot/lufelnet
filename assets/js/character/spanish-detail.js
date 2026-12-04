(() => {
  'use strict';

  const sheets = {
    global: {
      en: { skill: 'enCharacterSkillsData', weapon: 'enCharacterWeaponData', ritual: 'enCharacterRitualData' },
      ja: { skill: 'jpCharacterSkillsData', weapon: 'jpCharacterWeaponData', ritual: 'jpCharacterRitualData' }
    },
    'kr-cn': {
      ko: { skill: 'characterSkillsData', weapon: 'WeaponData', ritual: 'ritualData' },
      zh: { skill: 'cnCharacterSkillsData', weapon: 'cnCharacterWeaponData', ritual: 'cnCharacterRitualData' }
    }
  };
  window.getSpanishCharacterMechanics = (name, section, region = 'global') => {
    for (const [locale, fields] of Object.entries(sheets[region] || {})) {
      const data = window[fields[section]]?.[name];
      if (data && Object.keys(data).length) return { locale, data };
    }
    return null;
  };

  window.getSpanishCharacterResource = function (name, section) {
    const text = window.__CHARACTER_ES_TEXT;
    if (name !== window.__CHARACTER_DEFAULT || !text) return null;
    const regional = text.mechanicsRegion === 'kr-cn';
    const sources = {
      innate: window.innateData,
      party: window.recommendParty,
      operation: window.operationData
    };
    const base = sources[section]?.[name] || window.getSpanishCharacterMechanics(name, section, text.mechanicsRegion)?.data || {};
    if (section === 'operation' || section === 'party' || section === 'innate') {
      // Sparse localized rows reuse the selected server's timeline, stats and item IDs.
      function merge(original, translated) {
        if (translated === null || typeof translated !== 'object') return translated;
        let result = { ...original };
        if (Array.isArray(original)) result = [...original];
        else if (Array.isArray(translated)) result = [];
        for (const [key, value] of Object.entries(translated || {})) result[key] = merge(original?.[key], value);
        return result;
      }
      const reference = section === 'operation' ? {
        ...base, basic: (!regional && base.basic_en) || base.basic || [],
        note: (!regional && base.note_en) || base.note || []
      } : base;
      if (!sources[section]?.[name] && !text[section]) return null;
      const result = merge(reference, text[section] || {});
      if (section === 'operation' && Array.isArray(text.operation?.note)) result.note = [...text.operation.note];
      return result;
    }
    if (!text[section]) return null;
    return Object.fromEntries(Object.entries(text[section]).map(([key, value]) => [
      key, typeof value === 'string' ? value : { ...base[key], ...value }
    ]));
  };

  window.formatSpanishCharacterNumbers = function (html) {
    return html.split(/(<[^>]+>)/).map(part => part.startsWith('<') ? part : part.replace(/(\d)\.(?=\d)/g, '$1,').replace(/(\d)\s*%/g, '$1\u00a0%')).join('');
  };
})();
