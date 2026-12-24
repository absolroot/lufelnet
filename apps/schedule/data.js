/**
 * P5X Release Schedule Data
 * EN/JP Server Character Release Timeline
 * 
 * - manualReleases: 확정된 날짜의 출시 일정
 * - autoGenerateCharacters: 순서를 지정하고 싶은 캐릭터 (날짜 자동 계산)
 * - 이후 캐릭터들은 characterData의 release_order 기반으로 자동 추가됨
 * 
 * - 4.0 이전: 2주(14일) 간격
 * - 4.0 이후: 3주(21일) 간격 (마나카부터)
 */

window.ReleaseScheduleData = {
    // Release Interval Info
    intervalRules: {
        beforeV4: 14,   // 4.0 이전: 2주(14일) 간격
        afterV4: 21     // 4.0 이후: 3주(21일) 간격 (마나카부터)
    },

    // Anniversary Events (자동 생성됨)
    anniversaryEvents: [
        // Global Server Events (UTC)
        { type: "debut", date: "2025-06-26", name: "Global Debut", server: "global" },
        { type: "half", date: "2025-12-26", name: "Global Half-Anniversary", server: "global" },
        { type: "first", date: "2026-06-25", name: "Global 1st Anniversary", server: "global" },
        { type: "onehalf", date: "2026-12-26", name: "Global 1.5 Anniversary", server: "global" },
        { type: "second", date: "2027-06-26", name: "Global 2nd Anniversary", server: "global" },

        // CN Server Events (UTC)
        { type: "debut", date: "2024-04-12", name: "CN Debut", server: "cn" },
        { type: "half", date: "2024-10-12", name: "CN Half-Anniversary", server: "cn" },
        { type: "first", date: "2025-04-12", name: "CN 1st Anniversary", server: "cn" },
        { type: "onehalf", date: "2025-10-12", name: "CN 1.5 Anniversary", server: "cn" },
        { type: "second", date: "2026-04-12", name: "CN 2nd Anniversary", server: "cn" },
        { type: "persona30th", date: "2026-09-20", name: "Persona 30th Anniversary", server: "persona", dateSeaShift: false },
        { type: "twohalf", date: "2026-10-12", name: "CN 2.5 Anniversary", server: "cn" },
        { type: "third", date: "2027-04-12", name: "CN 3rd Anniversary", server: "cn" }
    ],

    // 수동 입력된 출시 일정 (확정된 날짜)
    manualReleases: [
        // ===== 2025년 =====
        { version: "0.0", date: "2025-06-25", characters: ["안", "류지", "모르가나", "야오링", "하루나", "루페르", "레오", "모토하", "몽타뉴", "슌", "세이지", "유키미", "키요시", "토모코", "토시야", "미유", "카요"], note: "Global Launch" },
        { version: "1.0", date: "2025-06-25", characters: ["렌"], "main-story": "1&2", persona: ["킹 프로스트", "비사문천", "멜키세덱"], weapon: ["7일의 불꽃", "메아리의 절규"] },
        { version: "1.1", date: "2025-07-10", characters: ["YUI", "미나미"] },
        { version: "1.2", date: "2025-07-24", characters: ["유스케"] },
        { version: "1.3", date: "2025-08-07", characters: ["마코토", "치즈코"] },
        { version: "1.4", date: "2025-08-21", characters: ["유우미"], weapon: ["태고의 역장", "크리스탈 트레저"] },
        { version: "2.0", date: "2025-09-04", characters: ["아야카", "리코"], "main-story": "3-1", weapon: ["메커니컬 심판자"], revelation: ["지혜", "결심", "진정성", "환희", "억압", "직책", "미덕"] },
        { version: "2.1", date: "2025-09-22", characters: ["모토하·여름"], "summer": true, persona: ["요시츠네", "릴리스", "체르노보그"] },
        { version: "2.2", date: "2025-10-09", characters: ["토모코·여름"], "summer": true },
        { version: "2.3", date: "2025-10-23", characters: ["키라"], "main-story": "3-2", persona: ["쿠 훌린"], weapon: ["망자의 눈"] },
        { version: "2.4", date: "2025-11-06", characters: ["후타바"] },
        { version: "2.5", date: "2025-11-25", characters: ["마사키"], persona: ["비슈누", "시바", "산달폰"], weapon: ["천상의 별"] },
        { version: "2.6", date: "2025-12-06", characters: ["하루"] },
        { version: "2.7", date: "2025-12-25", characters: ["J&C"], dateSeaShift: false, note: "Worldwide Simultaneous Release", goldTicketUnlocks: ["MARIAN"], revelation: ["탄생"] },
        // ===== 2026년 =====
        { version: "3.0", date: "2026-01-08", characters: ["몽타뉴·백조"], "main-story": "3-3", persona: ["사악한 프로스트"], weapon: ["야수의 이빨"], revelation: ["창조", "자유", "개선", "좌절", "우려", "화해"] },
        { version: "3.1", date: "2026-01-22", characters: ["루우나"], days: 14 },
        { version: "3.2.1", date: "2026-02-05", characters: ["리코·매화"], "main-story": "3-4", persona: ["지크프리트"], revelation: ["헛수고", "실망"], days: 8 },
    ],

    // 순서를 지정하고 싶은 캐릭터들 (날짜만 자동 계산)
    // 이후 캐릭터들은 characterData의 release_order 기반으로 자동 추가됨
    // 
    // [TIP] 특정 캐릭터의 잠금 해제(Gold Ticket) 시점을 수동으로 지정하는 방법:
    // 1. 해당 캐릭터의 'codename'을 알아야 합니다. (예: 유우미 -> PHOEBE, 미오 -> MATOI)
    // 2. 원하는 버전의 데이터에 goldTicketUnlocks: ["CODENAME"] 을 추가합니다.
    // 3. 이렇게 하면 자동으로 계산되던 6개월 뒤 일정은 사라지고, 여기 작성한 위치에만 배지가 표시됩니다.
    // 
    // 예시: 유우미(PHOEBE)의 잠금 해제를 3.3버전으로 옮기고 싶을 때:
    // { version: "3.3", characters: ["야오링·사자무"], ..., goldTicketUnlocks: ["PHOEBE"] },
    // Keep plannerBannerId (or placeholderId) with the lineup when its version or date changes.
    autoGenerateCharacters: [
        // 3.x (2주 간격)
        { version: "3.2.2", date: "2026-02-13", characters: ["미오"], persona: ["트론"], weapon: ["작열의 연옥"], days: 19 },
        { version: "3.3", date: "2026-03-04", characters: ["야오링·사자무"], persona: ["년수"], goldTicketUnlocks: ["PHOEBE"], note: "", days: 15 },
        { version: "3.4", characters: ["카스미"], persona: ["스라오샤"], days: 14 },
        { version: "3.5", characters: ["마유미"], days: 14 },
        { version: "3.6", characters: ["아케치"],  weapon: ["플라스마 섬멸자"], days: 14 },
        // 4.0 이후 (3주 간격) - isThreeWeekStart 표시
        { version: "4.0", characters: ["마나카", "쇼키"], "main-story": "4-1", weapon: ["하이브 가드"], revelation: ["희망", "신중", "고집"], days: 21 },
        { version: "4.1", date: "2026-05-21", characters: ["유키 마코토"], persona: ["자오우곤겐"], days: 14 },
        { version: "4.2", date: "2026-06-04" , characters: ["유카리"], weapon: ["마그네틱 스톰"], days: 7 },
        { version: "4.3", date: "2026-06-11", characters: ["사나다"], revelation: ["돌파", "슬픔", "변화"], days: 14 },
        
        { version: "4.4(5.2.1)", date: "2026-06-25", characters: ["미쿠"], goldTicketUnlocks: ["CHERISH"], dateSeaShift: false, note: "Worldwide Simultaneous Release", days: 21 },
        // { version: "???", incomeVersion: "4.1", date: "2026-06-25", dateSeaShift: false, characters: ["???"], days: 14, , plannerPlaceholder: true, placeholderId: "global-first-anniversary-unit", placeholderLabelKey: "plannerPlaceholderGlobalFirstAnniversaryUnit", placeholderNoteKey: "plannerPlaceholderUnconfirmed" },
        { version: "4.5",  date: "2026-07-16", characters: ["미나미·여름"], "summer": true, days: 21 },
        { version: "4.6", date: "2026-07-30", characters: ["미유·여름"], "summer": true, persona: ["사히모치노카미"], weapon: ["설원의 침묵"], days: 14 },
        { version: "4.7(4.2)", date: "2026-08-13", characters: ["이치고"], "main-story": "4-2",  goldTicketUnlocks: ["HOWLER"], persona: ["트럼페터", "바스키"], weapon: ["망령의 저주"], days:14 },
        { version: "4.8(4.4)", date: "2026-08-27", characters: ["카타야마"],  rev_set:["희망","변화"], days: 14 },
        { version: "4.9(4.5)", date: "2026-09-09",characters: ["YUI·스텔라"], "main-story": "4-3", weapon: ["엔트로피·제로"], revelation: ["예리", "풍족", "획득"], days: 14 },
        { version: "4.10(5.4.1)", date: "2026-09-24", characters: ["코토네"], collaboration: "p3p",  rev_set:["탄생","분쟁"], dateSeaShift: false, note: "Worldwide Simultaneous Release", days: 21 },
        { version: "4.11(4.6.1)", date: "2026-10-15",characters: ["미츠루"], days: 14 },
        { version: "4.12(4.6.2)", date: "2026-10-29", characters: ["후카"], days: 14 },
        { version: "4.13(4.7.1)", plannerBannerId: "dark-night-shoki", date: "2026-11-12", characters: ["쇼키·암야"], "main-story": "4-4", persona: ["마카브르"], weapon_stamp: ["크리스탈 트레저"], note: "Janosik IV", days: 0 },
        { version: "4.13(4.7.1)", plannerBannerId: "frontier-shun", date: "2026-11-12", characters: ["슌·프론티어"], days: 14 },
        // Nov 11 stream recap: next-patch expectations, not confirmed v4.13 additions.
        // https://www.resetera.com/threads/persona-5-the-phantom-x-ot2-reload-your-desire-p3p-crossover-with-femc-on-24th.1502644/page-91#post-162846662
        { version: "4.14(4.7.2)", date: "2026-11-26", seaDate: "2026-12-04", characters: ["준페이"], mindscape_core: ["토모코·여름", "유우미", "유스케", "J&C"], days: 14 },
        { version: "5.0(5.0.1)", plannerBannerId: "motoha-and-aran", characters: ["모토하·청광","아란"],  "main-story": "5", mindscape_core: ["아야카"], weapon_stamp: ["마그네틱 스톰"], weapon: ["혼돈의 해커스"], goldTicketUnlocks: ["TURBO"], days: 14 },
        { version: "5.1", plannerBannerId: "elizabeth", date: "2026-12-24", dateSeaShift: false, characters: ["엘리자베스"], rev_set: ["탄생", "실망"], note: "Worldwide Simultaneous Release", days: 14 },
        { version: "5.2(4.8.2)", plannerBannerId: "koromaru", characters: ["코로마루"], mindscape_core: ["YUI"], rev_set: ["예리", "방해"], days: 14 },
        { version: "5.3(5.0.2)", plannerBannerId: "aigis", characters: ["아이기스"], mindscape_core: ["렌", "야오링·사자무"], rev_set: ["창조", "강인"], limitTransitions: [{ from: true, to: false, characters: ["렌", "유스케", "YUI"] }], days: 14 },
        { version: "5.4(4.8.1)", plannerBannerId: "narumi", characters: ["나루미"], revelation: ["순수", "타락", "강인"], weapon_stamp: ["천상의 별"], days: 14 },
        { version: "5.5(5.1.1)", plannerBannerId: "dancing-star-ren", characters: ["렌·댄싱 스타"], mindscape_core: ["몽타뉴·백조", "유카리"], weapon_stamp: ["태고의 역장"], revelation: ["번영", "결단"],  rev_set:["순수","번영"], persona: ["라파엘"], days: 14},
        { version: "5.6(5.1.2)", plannerBannerId: "dancing-star-morgana", characters: ["모르가나·댄싱 스타"], mindscape_core: ["키라", "마코토"], mindscape_sync: ["미쿠"], days: 14},
        { version: "5.7(5.2.2)", plannerBannerId: "dancing-star-ann", characters: ["안·댄싱 스타"], "main-story": "6-1", mindscape_core: ["리코·매화"], mindscape_nature: true, weapon_stamp: ["메아리의 절규"], persona: ["가브리엘"],  revelation: ["자아"], days: 14},
        { version: "5.8(5.3.1)", plannerBannerId: "summer-ayaka", characters: ["아야카·여름"], days: 14, "summer": true, mindscape_core: ["모토하·여름"], revelation: ["반성", "기쁨"],  rev_set:["자아","반성"], weapon:["속삭이는 자의 가시"]},
        { version: "5.9(5.3.2)", plannerBannerId: "summer-ichigo", characters: ["이치고·여름"], days: 14, "summer": true, mindscape_core: ["하루"], rev_set:["돌파","기쁨"]},
        { version: "5.10(5.5.1)", plannerBannerId: "frost-aran", characters: ["아란·서리꽃"], "main-story": "6-2", mainStoryNames: { kr: "은둔자들에게 바치는 진혼곡", cn: "献给隐者们的镇魂歌" }, mindscape_core: ["후타바"], weapon_stamp: ["메커니컬 심판자"], persona: ["바알"], rev_set: ["희망", "실망"], revelation_rework: ["실망"],limitTransitions: [{ from: true, to: false, characters: ["아야카", "마코토"] }], days: 14 },
        // --- 예정이지만 언제 나올지 모르는 것들 ---
        { version: "???", characters: ["아마다"], schedulePending: true, click_disable: true },
        { version: "???", characters: ["아라가키"], schedulePending: true, click_disable: true },
        { version: "???", characters: ["류지·댄싱 스타"], schedulePending: true, click_disable: true },

        // 이후 캐릭터들은 release_order 기반으로 자동 추가됨
    ]
};
