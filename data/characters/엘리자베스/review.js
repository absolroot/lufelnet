(function () {
    window.characterReview = window.characterReview || {};
    const IMG_BASE = '/data/characters/엘리자베스/card-diagram';
    const ELEM_BASE = '/assets/img/skill-element';

    function buildDiagram(t) {
        return `<div class="elizabeth-card-diagram" aria-label="${t.ariaLabel}">
    <div class="ez-diagram-scroll">
        <div class="ez-diagram-canvas">
            <div class="ez-orb-lane-bg" aria-hidden="true"></div>
            <div class="ez-col-head ez-head-cards">
                <span>${t.headDmg}</span>
                <span>${t.headFx}</span>
            </div>
            <div class="ez-col-head ez-head-orb">${t.headElem}</div>
            <div class="ez-col-head ez-head-right">${t.headRight}</div>
            <div class="ez-rows-group ez-group-1">
                <div class="ez-row-bar ez-fire">
                    <div class="ez-portrait-wrap">
                        <img class="ez-portrait-img" src="${IMG_BASE}/portrait_surt.webp" width="52" height="52" alt="${t.surt}" loading="lazy">
                    </div>
                    <span class="ez-persona-tag">${t.surt}</span>
                    <div class="ez-bar-track">
                        <div class="ez-seg-dmg"><span>${t.dmgFire}</span></div>
                        <div class="ez-seg-fx">${t.fxFire}</div>
                    </div>
                </div>
                <div class="ez-orb-cell">
                    <div class="ez-elem-badge is-fire">
                        <img class="ez-elem-icon" src="${ELEM_BASE}/화염.png" width="22" height="22" alt="${t.elemFire}" loading="lazy">
                    </div>
                </div>
                <div class="ez-row-bar ez-ice">
                    <div class="ez-portrait-wrap">
                        <img class="ez-portrait-img" src="${IMG_BASE}/portrait_jack_frost.webp" width="52" height="52" alt="${t.jackFrost}" loading="lazy">
                    </div>
                    <span class="ez-persona-tag">${t.jackFrost}</span>
                    <div class="ez-bar-track">
                        <div class="ez-seg-dmg"><span>${t.dmgIce}</span></div>
                        <div class="ez-seg-fx">${t.fxIce}</div>
                    </div>
                </div>
                <div class="ez-orb-cell">
                    <div class="ez-elem-badge is-ice">
                        <img class="ez-elem-icon" src="${ELEM_BASE}/빙결.png" width="22" height="22" alt="${t.elemIce}" loading="lazy">
                    </div>
                </div>
            </div>
            <div class="ez-combo-box ez-combo-1">
                <div class="ez-bracket-wrap" aria-hidden="true">
                    <svg class="ez-bracket-svg" viewBox="0 0 38 86" fill="none">
                        <defs>
                            <linearGradient id="ezBracketG1" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#ff6b4a"/>
                                <stop offset="100%" stop-color="#56c4ff"/>
                            </linearGradient>
                        </defs>
                        <path d="M 4 12 H 22 V 74 H 4" stroke="url(#ezBracketG1)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
                        <path d="M 22 43 H 36" stroke="rgba(220,228,255,0.75)" stroke-width="2" stroke-linecap="round"/>
                        <circle cx="22" cy="43" r="2.6" fill="#ffffff"/>
                    </svg>
                </div>
                <div class="ez-finale-card-wrap">
                    <div class="ez-finale-card">
                        <img src="${IMG_BASE}/card_masakado.webp" width="66" height="103" alt="${t.masakado}" loading="lazy">
                    </div>
                    <span class="ez-finale-label">${t.masakado}</span>
                </div>
            </div>
            <div class="ez-rows-group ez-group-2">
                <div class="ez-row-bar ez-elec">
                    <div class="ez-portrait-wrap">
                        <img class="ez-portrait-img" src="${IMG_BASE}/portrait_thor.webp" width="52" height="52" alt="${t.thor}" loading="lazy">
                    </div>
                    <span class="ez-persona-tag">${t.thor}</span>
                    <div class="ez-bar-track">
                        <div class="ez-seg-dmg"><span>${t.dmgElec}</span></div>
                        <div class="ez-seg-fx">${t.fxElec}</div>
                    </div>
                </div>
                <div class="ez-orb-cell">
                    <div class="ez-elem-badge is-elec">
                        <img class="ez-elem-icon" src="${ELEM_BASE}/전격.png" width="22" height="22" alt="${t.elemElec}" loading="lazy">
                    </div>
                </div>
                <div class="ez-row-bar ez-wind">
                    <div class="ez-portrait-wrap">
                        <img class="ez-portrait-img" src="${IMG_BASE}/portrait_cu_chulainn.webp" width="52" height="52" alt="${t.cuChulainn}" loading="lazy">
                    </div>
                    <span class="ez-persona-tag">${t.cuChulainn}</span>
                    <div class="ez-bar-track">
                        <div class="ez-seg-dmg"><span>${t.dmgWind}</span></div>
                        <div class="ez-seg-fx">${t.fxWind}</div>
                    </div>
                </div>
                <div class="ez-orb-cell">
                    <div class="ez-elem-badge is-wind">
                        <img class="ez-elem-icon" src="${ELEM_BASE}/질풍.png" width="22" height="22" alt="${t.elemWind}" loading="lazy">
                    </div>
                </div>
            </div>
            <div class="ez-combo-box ez-combo-2">
                <div class="ez-bracket-wrap" aria-hidden="true">
                    <svg class="ez-bracket-svg" viewBox="0 0 38 86" fill="none">
                        <defs>
                            <linearGradient id="ezBracketG2" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#ffd54f"/>
                                <stop offset="100%" stop-color="#5ce082"/>
                            </linearGradient>
                        </defs>
                        <path d="M 4 12 H 22 V 74 H 4" stroke="url(#ezBracketG2)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
                        <path d="M 22 43 H 36" stroke="rgba(220,228,255,0.75)" stroke-width="2" stroke-linecap="round"/>
                        <circle cx="22" cy="43" r="2.6" fill="#ffffff"/>
                    </svg>
                </div>
                <div class="ez-finale-card-wrap">
                    <div class="ez-finale-card">
                        <img src="${IMG_BASE}/card_pixie.webp" width="66" height="103" alt="${t.pixie}" loading="lazy">
                    </div>
                    <span class="ez-finale-label">${t.pixie}</span>
                </div>
            </div>
            <div class="ez-rows-group ez-group-3">
                <div class="ez-row-bar ez-bless">
                    <div class="ez-portrait-wrap">
                        <img class="ez-portrait-img" src="${IMG_BASE}/portrait_metatron.webp" width="52" height="52" alt="${t.metatron}" loading="lazy">
                    </div>
                    <span class="ez-persona-tag">${t.metatron}</span>
                    <div class="ez-bar-track">
                        <div class="ez-seg-dmg"><span>${t.dmgBless}</span></div>
                        <div class="ez-seg-fx two-line">${t.fxBless}</div>
                    </div>
                </div>
                <div class="ez-orb-cell">
                    <div class="ez-elem-badge is-bless">
                        <img class="ez-elem-icon" src="${ELEM_BASE}/축복.png" width="22" height="22" alt="${t.elemBless}" loading="lazy">
                    </div>
                </div>
                <div class="ez-row-bar ez-curse">
                    <div class="ez-portrait-wrap">
                        <img class="ez-portrait-img" src="${IMG_BASE}/portrait_alice.webp" width="52" height="52" alt="${t.alice}" loading="lazy">
                    </div>
                    <span class="ez-persona-tag">${t.alice}</span>
                    <div class="ez-bar-track">
                        <div class="ez-seg-dmg"><span>${t.dmgCurse}</span></div>
                        <div class="ez-seg-fx two-line">${t.fxCurse}</div>
                    </div>
                </div>
                <div class="ez-orb-cell">
                    <div class="ez-elem-badge is-curse">
                        <img class="ez-elem-icon" src="${ELEM_BASE}/주원.png" width="19" height="19" alt="${t.elemCurse}" loading="lazy">
                    </div>
                </div>
            </div>
            <div class="ez-bonus-box">
                <div class="ez-bonus-main">${t.bonusMain}</div>
                <div class="ez-bonus-sub">${t.bonusSub}</div>
            </div>
        </div>
    </div>
    <div class="ez-mobile-hint">${t.mobileHint}</div>
</div>`;
    }

    const diagramKr = buildDiagram({
        ariaLabel: "엘리자베스 페르소나 카드 속성 대미지, 특수 효과 및 원소 조합 구조",
        headDmg: "속성 대미지",
        headFx: "특수 효과",
        headElem: "원소",
        headRight: "조합 · 추가 효과",
        surt: "수르트",
        jackFrost: "잭 프로스트",
        thor: "토르",
        cuChulainn: "쿠 훌린",
        metatron: "메타트론",
        alice: "앨리스",
        dmgFire: "단일 <strong>화염</strong> 속성 대미지",
        dmgIce: "단일 <strong>빙결</strong> 속성 대미지",
        dmgElec: "단일 <strong>전격</strong> 속성 대미지",
        dmgWind: "단일 <strong>질풍</strong> 속성 대미지",
        dmgBless: "단일 <strong>축복</strong> 속성 대미지",
        dmgCurse: "단일 <strong>주원</strong> 속성 대미지",
        fxFire: "전체 공격력 증가",
        fxIce: "전체 실드 부여",
        fxElec: "전체 대미지 증가",
        fxWind: "전체 생명 회복",
        fxBless: "전체 크리티컬 효과 증가<br>전체 생명 회복",
        fxCurse: "전체 크리티컬 효과 증가<br>전체 실드 부여",
        elemFire: "화염 원소",
        elemIce: "빙결 원소",
        elemElec: "전격 원소",
        elemWind: "질풍 원소",
        elemBless: "축복 원소",
        elemCurse: "주원 원소",
        masakado: "마사카도 · 영웅의 피날레",
        pixie: "픽시 · 요정의 피날레",
        bonusMain: "추가 행동<br>1회 더",
        bonusSub: "+ 둘 중 한 개만 등장",
        mobileHint: "좌우로 스크롤하여 전체 표를 확인할 수 있습니다."
    });

    const diagramEn = buildDiagram({
        ariaLabel: "Elizabeth Persona Card elemental damage, special effects, and Element combinations",
        headDmg: "Elemental DMG",
        headFx: "Special Effect",
        headElem: "Element",
        headRight: "Combo · Bonus",
        surt: "Surt",
        jackFrost: "Jack Frost",
        thor: "Thor",
        cuChulainn: "Cu Chulainn",
        metatron: "Metatron",
        alice: "Alice",
        dmgFire: "Single <strong>Fire</strong> DMG",
        dmgIce: "Single <strong>Ice</strong> DMG",
        dmgElec: "Single <strong>Electric</strong> DMG",
        dmgWind: "Single <strong>Wind</strong> DMG",
        dmgBless: "Single <strong>Bless</strong> DMG",
        dmgCurse: "Single <strong>Curse</strong> DMG",
        fxFire: "Party ATK Up",
        fxIce: "Party Shield",
        fxElec: "Party DMG Up",
        fxWind: "Party HP Restore",
        fxBless: "Party Crit DMG Up<br>Party HP Restore",
        fxCurse: "Party Crit DMG Up<br>Party Shield",
        elemFire: "Fire Element",
        elemIce: "Ice Element",
        elemElec: "Electric Element",
        elemWind: "Wind Element",
        elemBless: "Bless Element",
        elemCurse: "Curse Element",
        masakado: "Masakado · Heroic Finale",
        pixie: "Pixie · Fae Finale",
        bonusMain: "1 Extra<br>Action",
        bonusSub: "+ Only 1 Appears",
        mobileHint: "Scroll horizontally to view the full diagram."
    });

    const diagramJp = buildDiagram({
        ariaLabel: "エリザベスのペルソナカード属性ダメージ・特殊効果・エレメント組み合わせ一覧",
        headDmg: "属性ダメージ",
        headFx: "特殊効果",
        headElem: "エレメント",
        headRight: "組み合わせ · 追加効果",
        surt: "スルト",
        jackFrost: "ジャックフロスト",
        thor: "トール",
        cuChulainn: "クー・フーリン",
        metatron: "メタトロン",
        alice: "アリス",
        dmgFire: "単体<strong>火炎</strong>属性ダメージ",
        dmgIce: "単体<strong>氷結</strong>属性ダメージ",
        dmgElec: "単体<strong>電撃</strong>属性ダメージ",
        dmgWind: "単体<strong>疾風</strong>属性ダメージ",
        dmgBless: "単体<strong>祝福</strong>属性ダメージ",
        dmgCurse: "単体<strong>呪怨</strong>属性ダメージ",
        fxFire: "全体攻撃力アップ",
        fxIce: "全体シールド付与",
        fxElec: "全体与ダメージアップ",
        fxWind: "全体HP回復",
        fxBless: "全体クリティカルダメージアップ<br>全体HP回復",
        fxCurse: "全体クリティカルダメージアップ<br>全体シールド付与",
        elemFire: "火炎エレメント",
        elemIce: "氷結エレメント",
        elemElec: "電撃エレメント",
        elemWind: "疾風エレメント",
        elemBless: "祝福エレメント",
        elemCurse: "呪怨エレメント",
        masakado: "マサカド · 英雄のフィナーレ",
        pixie: "ピクシー · 妖精のフィナーレ",
        bonusMain: "さらに1回<br>追加行動",
        bonusSub: "+ どちらか1枚のみ出現",
        mobileHint: "横にスクロールして全体を確認できます。"
    });

    const diagramCn = buildDiagram({
        ariaLabel: "伊丽莎白人格面具卡属性伤害、特殊效果与元素组合一览",
        headDmg: "属性伤害",
        headFx: "特殊效果",
        headElem: "元素",
        headRight: "组合 · 追加效果",
        surt: "斯尔特",
        jackFrost: "杰克霜精",
        thor: "托尔",
        cuChulainn: "库夫林",
        metatron: "梅塔特隆",
        alice: "爱丽丝",
        dmgFire: "单体<strong>火焰</strong>属性伤害",
        dmgIce: "单体<strong>冰冻</strong>属性伤害",
        dmgElec: "单体<strong>电击</strong>属性伤害",
        dmgWind: "单体<strong>疾风</strong>属性伤害",
        dmgBless: "单体<strong>祝福</strong>属性伤害",
        dmgCurse: "单体<strong>诅咒</strong>属性伤害",
        fxFire: "全体攻击力提升",
        fxIce: "全体护盾付与",
        fxElec: "全体伤害提升",
        fxWind: "全体生命回复",
        fxBless: "全体暴击效果提升<br>全体生命回复",
        fxCurse: "全体暴击效果提升<br>全体护盾付与",
        elemFire: "火焰元素",
        elemIce: "冰冻元素",
        elemElec: "电击元素",
        elemWind: "疾风元素",
        elemBless: "祝福元素",
        elemCurse: "诅咒元素",
        masakado: "平将门 · 英雄的终幕",
        pixie: "皮克希 · 妖精的终幕",
        bonusMain: "额外行动<br>1次",
        bonusSub: "+ 仅出现其一",
        mobileHint: "左右滑动可查看完整图表。"
    });

    window.characterReview["엘리자베스"] = {
        name_en: "Elizabeth",
        name_jp: "エリザベス",
        codename: "",
        codename_en: "",
        review: `
엘리자베스는 글로벌 서버 1.5주년에 맞춰 전 서버에 동시 출시된 만능(자율) 포지션의 버퍼 겸 서브 딜러다.

매 턴 6종의 페르소나 카드 중 3장을 뽑아 사용하며, 선택한 카드에 따라 파티 버프·실드·회복 효과와 함께 해당 속성의 『원소』를 획득한다. 이 중 축복(서광)과 주원(원한) 카드는 사용 직후 추가 행동을 1회 더 얻어 다른 속성 카드를 이어서 사용할 수 있다.

${diagramKr}

<br>

**피날레 발동과 사이클**

턴 종료 시 화염·빙결 조합으로 **영웅의 피날레**, 전격·질풍 조합으로 **요정의 피날레**를 발동한다. 이때 **축복 또는 주원 원소를 함께 소모한 강화 버전으로 발동하면 효과가 크게 강화**되므로, 축복·주원 카드가 등장하면 먼저 사용해 강화 조건을 맞춰두는 것이 기본이다.

일반적인 운영은 화염·빙결 2턴(영웅의 피날레)과 전격·질풍 2턴(요정의 피날레)을 번갈아 돌리며 패시브 2와 탄생·실망 계시 효과를 유지하는 방식이다. 점수전에서는 3~4턴에 각 속성 페어 중 1종씩만 미리 채워 두고, 파티 버프가 겹치는 **5턴에 강화 영웅의 피날레 → 6턴에 강화 요정의 피날레**를 연달아 발동하는 사이클을 쓴다.

<br>

**의식 단계에 따른 운영 차이**

의식 0에서는 축복·주원 카드가 확정 등장하지 않고 SP도 소모되며, 초기 『다시 뽑기』 횟수도 1회뿐이다. SP가 부족할 때는 천장 외의 축복·주원 카드를 무리해서 쓰기보다, 6회 드로우 천장이 걸리는 4턴에 맞춰 강화 영웅의 피날레를 발동하는 편이 안정적이다.

**의식 1**부터는 매 드로우마다 축복 또는 주원 카드가 1장 확정 등장하고 SP 소모도 사라지며, 초기 다시 뽑기 횟수가 4회 늘어난다. 매 턴 2회 행동과 강화 피날레를 꾸준히 돌릴 수 있어 전용 무기보다 우선해 고려할 만큼 운영 체감 차이가 크다. **의식 6**에서는 두 피날레 중 하나만 발동해도 나머지 하나가 함께 발동해(영웅의 피날레 선발동) 전격·질풍 위주 사이클만으로도 양쪽 효과를 동시에 유지할 수 있다.

---

**서버 차이**

KR/CN/TW 서버는 싱크로 심상 보정이 우선 적용되어 페르소나 카드 버프 수치와 강화 피날레의 계수가 크게 올라간다. 글로벌(EN/JP/SEA) 서버에서는 기본 수치 기준으로 적용되므로, 운영 구조는 동일하게 참고하되 실제 버프·서브딜 체감은 서버 기준 수치로 따로 보는 편이 좋다.`,
        review_en: `
Elizabeth is an Almighty (Autonomist) support and sub-DPS released simultaneously across all servers for the global server's 1.5th anniversary.

Each turn, she draws 3 Persona Cards from a 6-card deck, granting party buffs, shields, or healing along with the matching Element. Using a Bless (Voice of God) or Curse (Tragic Death) card grants 1 extra action immediately, allowing her to follow up with another attribute card on the same turn.

${diagramEn}

<br>

**Finale Activation & Standard vs. Burst Rotation**

At the end of her turn, combining Fire and Ice Elements activates **Heroic Finale**, while Electric and Wind activate **Fae Finale**. **Activating either Finale while also consuming a Bless or Curse Element significantly enhances its effects**, so playing a Bless or Curse card first whenever available is the core of her rotation.

Her standard loop alternates 2 turns of Fire/Ice (Heroic Finale) and 2 turns of Electric/Wind (Fae Finale) to maintain Passive 2 stacks and the Nativity + Disappointment Revelation effect. For high-score burst, pre-load 1 element from each pair on Turns 3–4, then fire an enhanced **Heroic Finale on Turn 5 → enhanced Fae Finale on Turn 6** back-to-back during peak party buffs.

<br>

**Awareness Breakpoints**

At A0, Bless/Curse draws are not guaranteed, consume SP, and start with only 1 Redraw; when SP is tight, holding off on non-pity Bless/Curse plays to align the Turn 4 (6th-draw) pity for an enhanced Heroic Finale keeps the rotation stable.

**A1** is her biggest rotation spike—outweighing her 5★ signature weapon in practical consistency: every draw guarantees 1 Bless or Curse card at 0 SP cost and adds 4 initial Redraws, locking in double actions and enhanced Finales every cycle. At **A6**, triggering either Finale automatically activates the other as well (with Heroic Finale first), allowing an Electric/Wind-focused cycle to sustain both effects simultaneously.

---

**Server Differences**

KR/CN/TW servers receive Sync Mindscape scaling first, substantially raising her Persona Card buff caps and enhanced Finale multipliers. Global (EN/JP/SEA) servers use her baseline values, so while the rotation itself is identical, her buff and sub-DPS output should be evaluated using your server's values.`,
        review_jp: `
エリザベスは、グローバルサーバー1.5周年に合わせて全サーバー同時実装された万能（自律）ポジションのバッファー兼サブアタッカー。

毎ターン6種類のペルソナカードから3枚を引き、選択したカードに応じてパーティバフ・シールド・回復と対応する『エレメント』を獲得する。このうち祝福（瑞光）または呪怨（怨恨）カードは使用直後に追加行動を1回得られるため、続けて別の属性カードを使用できる。

${diagramJp}

<br>

**フィナーレ発動と基本・高火力サイクル**

行動終了時に火炎＋氷結で**英雄のフィナーレ**、電撃＋疾風で**妖精のフィナーレ**を発動する。このとき**祝福または呪怨エレメントを一緒に消費して強化版として発動すると効果が大幅に強化**されるため、祝福・呪怨カードが出た際は先に使って強化条件を整えるのが基本となる。

基本ローテーションは火炎・氷結の2ターン（英雄のフィナーレ）と電撃・疾風の2ターン（妖精のフィナーレ）を交互に回す形。スコア狙いでは3〜4ターン目に各ペアから1属性ずつ仕込んでおき、パーティバフが重なる**5ターン目の強化・英雄のフィナーレ → 6ターン目の強化・妖精のフィナーレ**連続発動を狙う。

<br>

**意識段階による運用の違い**

意識0では祝福・呪怨の出現が確定せずSPも消費し、初期の『引き直し』も1回のみのため、SPが厳しい場合は天井外の祝福・呪怨を温存して4ターン目（6回目ドロー天井）に強化・英雄のフィナーレを合わせる運用が安定する。

**意識1**を解放すると毎ドロー必ず祝福または呪怨カードが0 SPで1枚出現し、初期の引き直し回数が4回増加する。毎ターン2回行動と強化フィナーレの維持が安定するため、モチーフ武器以上に体感回転力が大きく向上する最重要ラインだ。**意識6**では片方のフィナーレを発動するだけでもう一方も同時発動（英雄のフィナーレが先）するようになり、電撃・疾風中心のサイクルだけでも両方の効果を維持できる。

---

**サーバーごとの違い**

KR/CN/TWサーバーではシンクロ心象補正が先行適用され、ペルソナカードのバフ数値や強化フィナーレの倍率が大きく引き上げられている。グローバル（EN/JP/SEA）サーバーは基本数値が基準となるため、運用構造は同様に参考にしつつ、実際のバフ量やサブ火力はサーバー基準の数値で判断するのがよい。`,
        review_cn: `
伊莉莎白是配合国际服1.5周年在全服同步登场的万能（自律）定位辅助兼副输出角色。

每回合她会从6种人格面具卡中抽取3张使用，根据所选卡牌提供全队增益、护盾或治疗，并获得对应属性的『元素』。其中祝福（瑞光）与诅咒（怨恨）卡在使用后可立即获得1次额外行动，从而继续衔接其他属性卡牌。

${diagramCn}

<br>

**终幕发动与常规·高分循环**

回合结束时，集齐火焰+冰冻可发动**英雄的终幕**，集齐电击+疾风可发动**妖精的终幕**。**若在发动时额外消耗祝福或诅咒元素触发强化版本，技能效果会大幅提升**，因此抽到祝福或诅咒卡时优先使用以备好强化条件是核心思路。

常规循环以火焰·冰冻2回合（英雄的终幕）与电击·疾风2回合（妖精的终幕）交替进行。高分爆发则可在3~4回合提前各铺垫1张不同组合的属性卡，在全队增益叠加时于**5回合强化英雄的终幕 → 6回合强化妖精的终幕**连续爆发。

<br>

**意识阶段的运营差异**

0意识下祝福·诅咒卡并非必定出现且消耗SP，开局仅有1次『重新抽取』，SP紧张时可保留非保底的祝福·诅咒卡，留到第4回合（第6次抽卡保底）稳定打出强化英雄的终幕。

解锁**1意识**后，每次抽卡必定出现1张0 SP的祝福或诅咒卡且开局重抽次数增加4次，稳定双动与强化终幕循环带来的周转提升甚至高于专武，是最关键的抽取节点。**6意识**时发动任意一个终幕都会同时触发另一个（英雄的终幕优先），仅靠电击·疾风循环即可同时维持双方效果。

---

**服务器差异**

KR/CN/TW服优先实装了同步心象补正，人格面具卡增益上限与强化终幕倍率均有大幅提升。国际服（EN/JP/SEA）以基础数值为准，循环结构可同样参考，但实际增益与副输出表现建议按对应服务器数值评估。`,
        pros: [
            "공격력·대미지·크리티컬 효과·스킬 효과 증폭부터 실드와 지속 회복까지 폭넓게 지원한다.",
            "보유만으로도 출전 여부와 무관하게 원더의 페르소나 스킬 레벨이 1 증가한다(의식 6 시 추가 +1).",
            "강화된 피날레 스킬로 버퍼이면서 높은 서브딜 기여도를 낸다."
        ],
        pros_en: [
            "Broadly supports the party with ATK, DMG, Crit DMG, Skill Amplification, shields, and sustained healing.",
            "Increases Wonder's Persona skill levels by 1 simply by being owned, even off-field (+1 more at A6).",
            "Delivers strong sub-DPS contribution alongside her buffs through enhanced Finales."
        ],
        pros_jp: [
            "攻撃力・与ダメージ・クリティカルダメージ・スキル成長効果からシールド・継続回復まで幅広くこなせる。",
            "所持しているだけで編成の有無にかかわらず、主人公のペルソナスキルレベルが1上昇する（意識6でさらに+1）。",
            "強化フィナーレにより、バッファーでありながら高いサブ火力を出せる。"
        ],
        pros_cn: [
            "集攻击、增伤、暴击效果、技能效果增幅以及护盾与持续治疗于一身，支援全面。",
            "仅持有即可在不出战的情况下使Wonder的人格面具技能等级+1（6意识再+1）。",
            "凭借强化终幕，在辅助定位下也能提供可观的副输出贡献。"
        ],
        cons: [
            "의식 0에서는 축복·주원 카드 등장과 초기 다시 뽑기 횟수가 제한적이라 강화 피날레 유지가 불안정하며 의식 1 의존도가 높다.",
            "매 턴 드로우되는 카드와 보유 원소를 보고 속성을 조합해야 해 자동 전투나 단순 고정 사이클에는 불리하다."
        ],
        cons_en: [
            "At A0, inconsistent Bless/Curse draws and limited initial Redraws make enhanced Finale uptime unstable, creating a high reliance on A1.",
            "Requires adapting each turn to drawn cards and held Elements, making her poorly suited for auto-battle or rigid fixed rotations."
        ],
        cons_jp: [
            "意識0では祝福・呪怨カードの出現と初期の引き直し回数が限られており、強化フィナーレの維持が不安定で意識1への依存度が高い。",
            "毎ターンのドロー内容と所持エレメントを見ながら属性を組み合わせる必要があり、オート戦闘や単純な固定ローテーションには不向き。"
        ],
        cons_cn: [
            "0意识下祝福·诅咒卡出现不稳定且初始重抽次数有限，强化终幕覆盖率偏低，对1意识依赖较高。",
            "每回合需根据抽卡结果与当前元素灵活组合属性，不适合自动战斗或纯固定循环。"
        ]
    };
})();