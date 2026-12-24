// Character and form evidence is recorded in analytics/data/translation-findings.csv.
(() => {
    // Korean lookup key, full Korean name, Spanish display name, Spanish display codename.
    const identities = [
        ["나루미", "나시모토 나루미", "Narumi Nashimoto", "PINKY"],
        ["렌", "아마미야 렌", "Ren Amamiya", "JOKER"],
        ["렌·댄싱 스타", "아마미야 렌·댄싱 스타", "Ren Amamiya·Starlight", "JOKER-Starlight"],
        ["루우나", "도겐자카 루우나", "Runa Dogenzaka", "HOWLER"],
        ["루페르", "루페르", "Lufel", "CATTLE"],
        ["레오", "카미야마 레오", "Leo Kamiyama", "LEON"],
        ["류지", "사카모토 류지", "Ryuji Sakamoto", "SKULL"],
        ["리코·매화", "타네무라 리코·매화", "Riko Tempestad", "WIND-Tempest"],
        ["마사키", "아시야 마사키", "Masaki Ashiya", "CHERISH"],
        ["마유미", "하시모토 마유미", "Mayumi Hashimoto", "TURBO"],
        ["마코토", "니지마 마코토", "Makoto Niijima", "QUEEN"],
        ["미나미", "미야시타 미나미", "Minami Miyashita", "MARIAN"],
        ["미나미·여름", "미야시타 미나미·여름", "Minami Flor Costera", "MARIAN-Summer"],
        ["미유·여름", "사하라 미유·여름", "Miyu Atrapaolas", "PUPPET-Summer"],
        ["모르가나", "모르가나", "Morgana", "MONA"],
        ["모르가나·댄싱 스타", "모르가나·댄싱 스타", "Morgana·Starlight", "MONA·Starlight"],
        ["모토하", "아라이 모토하", "Motoha Arai", "CLOSER"],
        ["모토하·여름", "아라이 모토하·여름", "Motoha Tropical", "CLOSER-Tropical"],
        ["모토하·청광", "아라이 모토하·청광", "Shieldmaiden Motoha", "CLOSER-Radiance"],
        ["아란", "히라노 아란", "Aran Hirano", "ANRI"],
        ["아란·서리꽃", "히라노 아란·서리꽃", "Aran Hirano·Lumina", "ANRI·Lumina"],
        ["몽타뉴", "코토네 몽타뉴", "Kotone Montagne", "MONT"],
        ["몽타뉴·백조", "코토네 몽타뉴·백조", "Kotone Vientogélido", "MONT-Frostgale"],
        ["미오", "나츠카와 미오", "Mio Natsukawa", "MATOI"],
        ["미츠루", "키리조 미츠루", "Mitsuru Kirijo", "KIRIJO"],
        ["사나다", "사나다 아키히코", "Akihiko Sanada", "AKIHIKO"],
        ["쇼키", "이케나미 쇼키", "Shoki Ikenami", "LUCE"],
        ["쇼키·암야", "이케나미 쇼키·암야", "Tenebre Shoki", "LUCE-Notte"],
        ["슌", "카노 슌", "Shun Kano", "SOY"],
        ["슌·프론티어", "카노 슌·프론티어", "Gunslinger Shun", "SOY-Pioneer"],
        ["세이지", "시라토리 세이지", "Seiji Shiratori", "FLEURET"],
        ["안", "타카마키 안", "Ann Takamaki", "PANTHER"],
        ["안·댄싱 스타", "타카마키 안·댄싱 스타", "Ann Takamaki·Starlight", "PANTHER·Starlight"],
        ["아야카", "사카이 아야카", "Ayaka Sakai", "CHORD"],
        ["아야카·여름", "사카이 아야카·여름", "Ayaka·Summer", "CHORD·Summer"],
        ["아이기스", "아이기스", "Aigis", "AIGIS"],
        ["아케치", "아케치 고로", "Goro Akechi", "CROW"],
        ["야오링", "리 야오링", "Yaoling Li", "RIN"],
        ["야오링·사자무", "리 야오링·사자무", "Firecracker Yaoling", "RIN-Firecracker"],
        ["엘리자베스", "엘리자베스", "Elizabeth", "ELIZABETH"],
        ["유스케", "키타가와 유스케", "Yusuke Kitagawa", "FOX"],
        ["YUI", "YUI", "Yui", "BUI"],
        ["YUI·스텔라", "YUI·스텔라", "Yui Cósmica", "BUI-Prism"],
        ["유카리", "타케바 유카리", "Yukari Takeba", "YUKARI"],
        ["유키미", "후지카와 유키미", "Yukimi Fujikawa", "YUKI"],
        ["유키 마코토", "유키 마코토", "Makoto Yuki", "MAKOTO"],
        ["이치고", "시카노 이치고", "Ichigo Shikano", "BERRY"],
        ["이치고·여름", "시카노 이치고·여름", "Ichigo Shikano·Summer", "BERRY·Summer"],
        ["준페이", "이오리 준페이", "Junpei Iori", "JUNPEI"],
        ["코로마루", "코로마루", "Koromaru", "KOROMARU"],
        ["코토네", "시오미 코토네", "Kotone Shiomi", "KOTONE"],
        ["카스미", "요시자와 카스미", "Kasumi Yoshizawa", "VIOLET"],
        ["카타야마", "카타야마 쿠미", "Kumi Katayama", "BLITZ"],
        ["키라", "키타자토 키라", "Kira Kitazato", "MESSA"],
        ["키요시", "쿠로타니 키요시", "Kiyoshi Kurotani", "KEY"],
        ["토모코", "노게 토모코", "Tomoko Noge", "MOKO"],
        ["토모코·여름", "노게 토모코·여름", "Tomoko Veraniega", "MOKO-Seaside"],
        ["토시야", "스미 토시야", "Toshiya Sumi", "SEPIA"],
        ["하루", "오쿠무라 하루", "Haru Okumura", "NOIR"],
        ["하루나", "니시모리 하루나", "Haruna Nishimori", "RIDDLE"],
        ["치즈코", "나가오 치즈코", "Chizuko Nagao", "VINO"],
        ["J&C", "쥐스틴&카롤린", "Justine y Caroline", "J&C"],
        ["리코", "타네무라 리코", "Riko Tanemura", "WIND"],
        ["미유", "사하라 미유", "Miyu Sahara", "PUPPET"],
        ["마나카", "나가오 마나카", "Manaka Nagao", "ANGE"],
        ["유우미", "시이나 유우미", "Yumi Shiina", "PHOEBE"],
        ["카요", "토미야마 카요", "Kayo Tomiyama", "OKYANN"],
        ["후타바", "사쿠라 후타바", "Futaba Sakura", "ORACLE"],
        ["후카", "야마기시 후카", "Fuuka Yamagishi", "FUUKA"],
        ["류지·댄싱 스타", "사카모토 류지·댄싱 스타", "Ryuji Sakamoto·Starlight", "SKULL·Starlight"],
        ["아라가키", "아라가키 신지로", "Shinjiro Aragaki", ""],
        ["아마다", "아마다 켄", "Ken Amada", ""],
        ["원더", "원더", "Wonder", "WONDER"],
        ["미쿠", "하츠네 미쿠", "Hatsune Miku", "MIKU"],
    ];

    // Additional source spellings and older names refer to the same playable form.
    const aliases = {
        "류지·댄싱 스타": { names: ["Starlight Ryuji"] },
        "렌·댄싱 스타": { names: ["Starlight Ren", "Ren Amamiya · Starlight"], codes: ["joker-star-night"] },
        "리코·매화": { names: ["Tempest Riko", "Riko Tanemura·Tempest"] },
        "미나미·여름": { names: ["Beachflower Minami", "Summer Minami", "Minami Miyashita·Summer"], codes: ["MARIAN·Beachflower"] },
        "미유·여름": { names: ["Wavecatcher Miyu", "Summer Miyu", "Miyu Sahara·Summer"], codes: ["PUPPET·Wavecatcher"] },
        "모르가나·댄싱 스타": { names: ["Starlight Morgana"], codes: ["mona-star-night"] },
        "모토하·여름": { names: ["Tropical Motoha", "Motoha Arai·Tropical"] },
        "모토하·청광": { names: ["Motoha Arai·Radiance"], codes: ["closer-sunnyglow", "CLOSER·Shieldmaiden"] },
        "아란·서리꽃": { names: ["Lumina Aran", "Linhua Aran"], codes: ["anrilumina", "anri-linhua"] },
        "몽타뉴": { names: ["Montagne Kotone"] },
        "몽타뉴·백조": { names: ["Frostgale Kotone", "Kotone Montagne·Frostgale"] },
        "쇼키·암야": { names: ["Notte Shoki", "Shoki Ikenami·Notte"], codes: ["LUCE·Tenebre"] },
        "슌·프론티어": { names: ["Pioneer Shun", "Shun Kano·Pioneer"], codes: ["SOY·Gunslinger"] },
        "안·댄싱 스타": { names: ["Starlight Ann"] },
        "아야카·여름": { names: ["Summer Ayaka", "Ayaka Sakai·Summer"] },
        "아이기스": { codes: ["AEGIS"] },
        "야오링·사자무": { names: ["Yaoling Li·Firecracker"], codes: ["rin-lion-dance"] },
        "YUI·스텔라": { names: ["Cosmic Yui", "Prism Yui", "Yui·Prism"], codes: ["BUI·Cosmic"] },
        "이치고·여름": { names: ["Summer Ichigo"] },
        "토모코·여름": { names: ["Seaside Tomoko", "Tomoko Noge·Seaside"] },
        "J&C": { names: ["Justine & Caroline"], codes: ["j-c"] },
        "후타바": { codes: ["NAVI"] },
        "후카": { codes: ["FUKA"] },
        "미쿠": { codes: ["hatsune-miku"] },
    };

    const byKey = new Map();
    const names = new Map();
    const codes = new Map();
    const searchTerms = new Map();
    const vowels = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };

    function normalize(value) {
        return String(value ?? '').normalize('NFC').toLocaleLowerCase('es')
            .replace(/[áéíóúü]/g, letter => vowels[letter])
            .replace(/[·・‐–—-]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    for (const [key, koreanName, name, codename] of identities) {
        byKey.set(key, Object.freeze({ name, codename }));
        const extra = aliases[key] || {};
        const nameKeys = [key, koreanName, name, ...(extra.names || [])].map(normalize);
        const codeKeys = [codename, ...(extra.codes || [])].filter(Boolean).map(normalize);
        for (const token of nameKeys) names.set(token, name);
        for (const token of codeKeys) codes.set(token, codename);
        const terms = [...new Set([...nameKeys, ...codeKeys])];
        for (const token of terms) searchTerms.set(token, terms);
    }

    function matches(meta, query) {
        const needle = normalize(query);
        if (!needle) return true;
        if (!meta) return false;
        const fields = typeof meta === 'string' ? [meta] : [
            meta.key, meta.slug, meta.name, meta.name_kr, meta.name_en, meta.name_es,
            meta.codename, meta.codename_en, meta.codename_es
        ];
        return fields.filter(Boolean).some(value => {
            const term = normalize(value);
            return term.includes(needle) || searchTerms.get(term)?.some(alias => alias.includes(needle));
        });
    }

    window.LufelSpanishNames = Object.freeze({
        identity(key) { return byKey.get(key); },
        character(name) { return names.get(normalize(name)) ?? name; },
        codename(name) { return codes.get(normalize(name)) ?? name; },
        matches
    });
})();
