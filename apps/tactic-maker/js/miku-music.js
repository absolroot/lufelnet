export const MIKU_CHARACTER = '미쿠';

export const MIKU_MUSIC_KEYS = {
    HEAVEN: 'H',
    GHOST_RULE: '고',
    PLAY_WITH_FIRE: '불',
    SPRING_STORM: '춘'
};

const MUSIC_ICON_MAP = {
    H: 'music_HEAVEN.png',
    '고': 'music_고스트룰.png',
    '불': 'music_불장난.png',
    '춘': 'music_춘람.png'
};

export const MIKU_MELODY_KEYS = ['H', '춘', '불'];

const MELODY_ICON_MAP = {
    default: 'icon_default.png',
    H: 'icon_heaven.png',
    '불': 'icon_불장난.png',
    '춘': 'icon_춘람.png'
};

const MUSIC_NAME_MAP = {
    kr: {
        H: 'Heaven',
        '고': '고스트 룰(ゴーストルール)',
        '불': '불장난(ヒアソビ)',
        '춘': '춘람(春嵐)'
    },
    en: {
        H: 'Heaven',
        '고': 'Ghost Rule',
        '불': 'Play-With-Fire',
        '춘': 'Spring Storm'
    },
    jp: {
        H: 'Ｈｅａｖｅｎ',
        '고': 'ゴーストルール',
        '불': 'ヒアソビ',
        '춘': '春嵐'
    },
    cn: {
        H: 'Heaven',
        '고': '幽灵法则',
        '불': '玩火',
        '춘': '春岚'
    }
};

const UI_LABELS = {
    es: { music: 'Canción', card: 'Carta de Persona', notSelected: 'Sin seleccionar' },
    kr: {
        music: '음악',
        card: '페르소나 카드',
        notSelected: '선택 안함'
    },
    en: {
        music: 'Music',
        card: 'Persona Card',
        notSelected: 'Not selected'
    },
    jp: {
        music: '楽曲',
        card: 'ペルソナカード',
        notSelected: '選択なし'
    },
    cn: {
        music: '音乐',
        card: '人格面具卡',
        notSelected: '未选择'
    }
};

function getCurrentLang() {
    if (typeof window !== 'undefined') {
        if (window.__LUFEL_SPANISH_PAGE__) return 'es';
        if (window.I18nService && typeof window.I18nService.getCurrentLanguage === 'function') {
            return window.I18nService.getCurrentLanguage();
        }
        if (window.DataLoader && typeof window.DataLoader.getCurrentLang === 'function') {
            return window.DataLoader.getCurrentLang();
        }
    }
    return 'kr';
}

export function getMikuMusicUILabel(key, fallback = '') {
    const lang = getCurrentLang();
    return (UI_LABELS[lang] && UI_LABELS[lang][key]) || (UI_LABELS.kr && UI_LABELS.kr[key]) || fallback || key;
}

export function getMikuMusicName(musicKey, lang = getCurrentLang()) {
    const names = MUSIC_NAME_MAP[lang === 'es' ? 'en' : lang] || MUSIC_NAME_MAP.kr;
    return names[musicKey] || (MUSIC_NAME_MAP.kr && MUSIC_NAME_MAP.kr[musicKey]) || musicKey;
}

export function getMikuMusicIconUrl(musicKey, baseUrl = '') {
    const fileName = MUSIC_ICON_MAP[musicKey];
    if (!fileName) return '';
    return `${baseUrl}/data/characters/${encodeURIComponent(MIKU_CHARACTER)}/${encodeURIComponent(fileName)}`;
}

export function getMikuMelodyIconUrl(musicKey, active = false, baseUrl = '') {
    const fileName = active ? MELODY_ICON_MAP[musicKey] : MELODY_ICON_MAP.default;
    if (!fileName) return '';
    return `${baseUrl}/data/characters/${encodeURIComponent(MIKU_CHARACTER)}/${encodeURIComponent(fileName)}`;
}

export function getMikuMelodyItems(activeKeys = [], baseUrl = '') {
    const activeSet = new Set(Array.isArray(activeKeys) ? activeKeys : []);

    return MIKU_MELODY_KEYS.map(key => {
        const active = activeSet.has(key);
        return {
            key,
            active,
            label: getMikuMusicName(key),
            image: getMikuMelodyIconUrl(key, active, baseUrl)
        };
    });
}

export function getMikuMusicKeyFromLegacyValue(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (MUSIC_ICON_MAP[raw]) return raw;
    const lower = raw.toLowerCase();
    if (lower === 'heaven') return 'H';
    if (lower === 'ghost rule' || lower === '고스트 룰' || lower === '고스트룰') return '고';
    if (lower === 'play-with-fire' || lower === 'play with fire' || lower === '불장난') return '불';
    if (lower === 'spring storm' || lower === '춘람') return '춘';
    return '';
}

export function getSkillNumberFromAction(actionName) {
    const raw = String(actionName || '').trim();
    const match = raw.match(/^(?:스킬|Skill|スキル)\s?([1-3])$/i);
    return match ? Number.parseInt(match[1], 10) : null;
}

export function isMikuAction(characterName, actionName) {
    return String(characterName || '') === MIKU_CHARACTER && [1, 2, 3].includes(getSkillNumberFromAction(actionName));
}

export function isFixedMikuMusicAction(characterName, actionName) {
    return String(characterName || '') === MIKU_CHARACTER && getSkillNumberFromAction(actionName) === 3;
}

export function getAllowedMikuMusicKeys(characterName, actionName) {
    if (String(characterName || '') !== MIKU_CHARACTER) return [];
    const skillNumber = getSkillNumberFromAction(actionName);
    if (skillNumber === 1 || skillNumber === 2) return ['H', '춘', '불'];
    if (skillNumber === 3) return ['고'];
    return [];
}

export function normalizeMikuMusic(characterName, actionName, value) {
    const allowed = getAllowedMikuMusicKeys(characterName, actionName);
    if (allowed.length === 0) return '';
    if (allowed.length === 1 && allowed[0] === '고') return '고';

    const key = getMikuMusicKeyFromLegacyValue(value);
    return allowed.includes(key) ? key : '';
}

export function getMikuMusicOptions(characterName, actionName, baseUrl = '', options = {}) {
    const allowed = getAllowedMikuMusicKeys(characterName, actionName);
    const includeBlank = options.includeBlank !== false && !(allowed.length === 1 && allowed[0] === '고');
    const items = [];

    if (includeBlank) {
        items.push({
            label: '-',
            title: getMikuMusicUILabel('notSelected', 'Not selected'),
            value: '',
            image: ''
        });
    }

    allowed.forEach(key => {
        items.push({
            label: getMikuMusicName(key),
            title: getMikuMusicName(key),
            value: key,
            image: getMikuMusicIconUrl(key, baseUrl)
        });
    });

    return items;
}

export const ELIZABETH_CHARACTER = '엘리자베스';

export const ELIZABETH_CARD_KEYS = [
    '화염', '빙결', '전격', '질풍', '축복', '주원',
    '화염빙결', '전격질풍', '축복주원'
];

const ELIZABETH_SKILL_LABELS = {
    kr: { 1: '페르소나 카드', 2: '영웅의 피날레', 3: '요정의 피날레' },
    en: { 1: 'Persona Card', 2: 'Heroic Finale', 3: 'Fae Finale' },
    jp: { 1: 'ペルソナカード', 2: '英雄のフィナーレ', 3: '妖精のフィナーレ' },
    cn: { 1: '人格面具卡', 2: '英雄的终幕', 3: '妖精的终幕' },
    es: { 1: 'Carta de Persona', 2: 'Final Heroico', 3: 'Final Feérico' }
};

const ELIZABETH_CARD_NAME_MAP = {
    kr: {
        '화염': '화염 (업화)',
        '빙결': '빙결 (결빙)',
        '전격': '전격 (우레)',
        '질풍': '질풍 (폭풍)',
        '축복': '축복 (서광)',
        '주원': '주원 (원한)',
        '화염빙결': '화염/빙결',
        '전격질풍': '전격/질풍',
        '축복주원': '축복/주원'
    },
    en: {
        '화염': 'Fire (Laevateinn)',
        '빙결': 'Ice (Snowball)',
        '전격': 'Electric (Mjolnir)',
        '질풍': 'Wind (Gae Bolg)',
        '축복': 'Bless (Voice of God)',
        '주원': 'Curse (Tragic Death)',
        '화염빙결': 'Fire/Ice',
        '전격질풍': 'Electric/Wind',
        '축복주원': 'Bless/Curse'
    },
    jp: {
        '화염': '火炎 (獄炎)',
        '빙결': '氷結 (凍氷)',
        '전격': '電撃 (迅雷)',
        '질풍': '疾風 (大嵐)',
        '축복': '祝福 (瑞光)',
        '주원': '呪怨 (怨恨)',
        '화염빙결': '火炎/氷結',
        '전격질풍': '電撃/疾風',
        '축복주원': '祝福/呪怨'
    },
    cn: {
        '화염': '火焰 (狱炎)',
        '빙결': '冰冻 (冻冰)',
        '전격': '电击 (迅雷)',
        '질풍': '疾风 (风暴)',
        '축복': '祝福 (瑞光)',
        '주원': '诅咒 (怨恨)',
        '화염빙결': '火焰/冰冻',
        '전격질풍': '电击/疾风',
        '축복주원': '祝福/诅咒'
    },
    es: {
        '화염': 'Fuego (Laevateinn)',
        '빙결': 'Hielo (Bola de Nieve)',
        '전격': 'Rayo (Mjolnir)',
        '질풍': 'Viento (Gae Bolg)',
        '축복': 'Bendición (Voz de Dios)',
        '주원': 'Maldición (Muerte Trágica)',
        '화염빙결': 'Fuego/Hielo',
        '전격질풍': 'Rayo/Viento',
        '축복주원': 'Bendición/Maldición'
    }
};

export function getElizabethSkillLabel(skillNumber, lang = getCurrentLang()) {
    const map = ELIZABETH_SKILL_LABELS[lang] || ELIZABETH_SKILL_LABELS.kr;
    return map[skillNumber] || '';
}

export function normalizeElizabethAction(characterName, actionName) {
    const raw = String(actionName || '').trim();
    if (String(characterName || '') === ELIZABETH_CHARACTER && /^(?:Theurgia|Theurgy|테우르기아|テウルギア)$/i.test(raw)) {
        return 'HIGHLIGHT';
    }
    return raw;
}

export function isElizabethCardAction(characterName, actionName) {
    return String(characterName || '') === ELIZABETH_CHARACTER && getSkillNumberFromAction(actionName) === 1;
}

export function normalizeElizabethCard(characterName, actionName, value) {
    if (!isElizabethCardAction(characterName, actionName)) return '';
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (ELIZABETH_CARD_KEYS.includes(raw)) return raw;
    const lower = raw.toLowerCase();
    if (/^(fire[\s/&+_-]*ice|ice[\s/&+_-]*fire|화염[\s/&+_-]*빙결|빙결[\s/&+_-]*화염)$/.test(lower)) return '화염빙결';
    if (/^((?:elec|electric|lightning)[\s/&+_-]*wind|wind[\s/&+_-]*(?:elec|electric|lightning)|전격[\s/&+_-]*질풍|질풍[\s/&+_-]*전격)$/.test(lower)) return '전격질풍';
    if (/^((?:bless|light)[\s/&+_-]*(?:curse|death)|(?:curse|death)[\s/&+_-]*(?:bless|light)|축복[\s/&+_-]*주원|주원[\s/&+_-]*축복)$/.test(lower)) return '축복주원';
    if (/^(fire|laevateinn|업화|火炎|火焰|fuego)$/.test(lower)) return '화염';
    if (/^(ice|snowball|결빙|氷結|冰冻|hielo)$/.test(lower)) return '빙결';
    if (/^(elec|electric|lightning|mjolnir|우레|電撃|电击|rayo)$/.test(lower)) return '전격';
    if (/^(wind|gae\s*bolg|폭풍|疾風|疾风|viento)$/.test(lower)) return '질풍';
    if (/^(bless|light|voice of god|서광|祝福|bendici[oó]n)$/.test(lower)) return '축복';
    if (/^(curse|death|tragic death|원한|呪怨|诅咒|maldici[oó]n)$/.test(lower)) return '주원';
    return '';
}

export function getElizabethCardName(cardKey, lang = getCurrentLang()) {
    const names = ELIZABETH_CARD_NAME_MAP[lang] || ELIZABETH_CARD_NAME_MAP.kr;
    return names[cardKey] || (ELIZABETH_CARD_NAME_MAP.kr && ELIZABETH_CARD_NAME_MAP.kr[cardKey]) || cardKey;
}

export function getElizabethCardIconUrl(cardKey, baseUrl = '') {
    if (!ELIZABETH_CARD_KEYS.includes(cardKey)) return '';
    return `${baseUrl}/assets/img/skill-element/${encodeURIComponent(cardKey)}.png`;
}

export function getElizabethCardOptions(characterName, actionName, baseUrl = '', options = {}) {
    if (!isElizabethCardAction(characterName, actionName)) return [];
    const items = [];
    if (options.includeBlank !== false) {
        items.push({
            label: '-',
            title: getMikuMusicUILabel('notSelected', 'Not selected'),
            value: '',
            image: ''
        });
    }
    ELIZABETH_CARD_KEYS.forEach(key => {
        const name = getElizabethCardName(key);
        items.push({
            label: name,
            title: name,
            value: key,
            image: getElizabethCardIconUrl(key, baseUrl)
        });
    });
    return items;
}

export function hasActionSubOption(characterName, actionName) {
    return isMikuAction(characterName, actionName) || isElizabethCardAction(characterName, actionName);
}

export function getActionSubOptions(characterName, actionName, baseUrl = '', options = {}) {
    if (isMikuAction(characterName, actionName)) return getMikuMusicOptions(characterName, actionName, baseUrl, options);
    if (isElizabethCardAction(characterName, actionName)) return getElizabethCardOptions(characterName, actionName, baseUrl, options);
    return [];
}

export function getActionSubOptionName(characterName, value, lang = getCurrentLang()) {
    if (!value) return '';
    if (String(characterName || '') === ELIZABETH_CHARACTER) return getElizabethCardName(value, lang);
    return getMikuMusicName(value, lang);
}
