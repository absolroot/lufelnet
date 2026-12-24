// Korean → English mapping
const mapping_en = {
    // Main revelations
    "자아": "Ego",
    "탄생": "Nativity",
    "돌파": "Perseverance",
    "희망": "Hope",
    "창조": "Creation",
    "깨달음": "Awareness",
    "여정": "Departure",
    "성장": "Growth",
    "지혜": "Wisdom",
    "전념": "Meditation",
    "신념": "Faith",
    "신뢰": "Trust",
    "조화": "Harmony",
    "결심": "Resolve",
    "수락": "Acceptance",
    "자유": "Freedom",
    "진정성": "Integrity",
    "예리": "Acuity",
    "순수": "Purity",
    // Sub revelations
    "반성": "Failure",
    "기쁨": "Happiness",
    "슬픔": "Sorrow",
    "변화": "Change",
    "신중": "Prudence",
    "고집": "Ruin",
    "헛수고": "Futility",
    "실망": "Disappointment",
    "우려": "Worry",
    "화해": "Reconcilation",
    "진리": "Truth",
    "주권": "Control",
    "방해": "Hindrance",
    "풍요": "Prosperity",
    "화려": "Opulence",
    "변환": "Renewal",
    "힘": "Power",
    "억압": "Oppression",
    "환희": "Pleasure",
    "미덕": "Virtue",
    "용맹": "Courage",
    "사랑": "Love",
    "평화": "Peace",
    "승리": "Victory",
    "직책": "Labor",
    "분쟁": "Strife",
    "개선": "Triumph",
    "좌절": "Defeat",
    "풍족": "Satiety",
    "번영": "Wealth",
    "결단": "Cruelty",
    "획득": "Gain",
    "타락": "Debauch",
    "강인": "Strength",
};

// English revelation data
const enRevelationData = {
    // Mapping for image paths (Korean -> English)
    "mapping_en": mapping_en,
    // Korean -> English translation mapping
    "mainTranslated": {
        "자아": "Ego",
        "탄생": "Nativity",
        "돌파": "Perseverance",
        "희망": "Hope",
        "창조": "Creation",
        "깨달음": "Awareness",
        "여정": "Departure",
        "성장": "Growth",
        "지혜": "Wisdom",
        "전념": "Meditation",
        "신념": "Faith",
        "신뢰": "Trust",
        "조화": "Harmony",
        "결심": "Resolve",
        "수락": "Acceptance",
        "자유": "Freedom",
        "진정성": "Integrity",
        "예리": "Acuity",
        "순수": "Purity",
    },
    "subTranslated": {
        "반성": "Failure",
        "기쁨": "Happiness",
        "슬픔": "Sorrow",
        "변화": "Change",
        "신중": "Prudence",
        "고집": "Ruin",
        "헛수고": "Futility",
        "실망": "Disappointment",
        "우려": "Worry",
        "화해": "Reconcilation",
        "진리": "Truth",
        "주권": "Control",
        "방해": "Hindrance",
        "풍요": "Prosperity",
        "화려": "Opulence",
        "변환": "Renewal",
        "힘": "Power",
        "억압": "Oppression",
        "환희": "Pleasure",
        "미덕": "Virtue",
        "용맹": "Courage",
        "사랑": "Love",
        "평화": "Peace",
        "승리": "Victory",
        "직책": "Labor",
        "분쟁": "Strife",
        "개선": "Triumph",
        "좌절": "Defeat",
        "풍족": "Satiety",
        "번영": "Wealth",
        "결단": "Cruelty",
        "획득": "Gain",
        "타락": "Debauch",
        "강인": "Strength",
    },
    "main": {
        "Ego": ["Failure", "Cruelty"], // 자아
        "Purity": ["Debauch", "Change", "Wealth"], // 순수
        "Nativity": ["Power", "Strife", "Disappointment"], // 탄생
        "Acuity": ["Wealth", "Satiety", "Hindrance"], // 예리
        "Perseverance": ["Sorrow", "Change", "Gain", "Happiness"], // 돌파
        "Hope": ["Labor", "Ruin", "Change", "Disappointment"], // 희망
        "Creation": ["Worry", "Reconcilation","Strength"], // 창조
        "Integrity": ["Pleasure", "Labor", "Ruin"], // 진정성
        "Resolve": ["Virtue", "Labor", "Prudence"], // 결심
        "Awareness": ["Truth", "Control", "Hindrance"], // 깨달음
        "Departure": ["Control", "Prosperity", "Hindrance"], // 여정
        "Growth": ["Opulence", "Renewal", "Power"], // 성장
        "Wisdom": ["Oppression", "Pleasure", "Virtue"], // 지혜
        "Meditation": ["Opulence", "Courage", "Love"], // 전념
        "Faith": ["Peace", "Love", "Futility"], // 신념
        "Trust": ["Renewal", "Power", "Prosperity"], // 신뢰
        "Harmony": ["Victory", "Power", "Truth"], // 조화
        "Acceptance": ["Peace", "Strife", "Love"], // 수락
        "Freedom": ["Triumph", "Defeat", "Disappointment"], // 자유
    },
    "sub": {
        "Failure": [], // 반성
        "Happiness": ["Perseverance"], // 기쁨
        "Wealth": ["Acuity", "Purity"], // 번영
        "Cruelty": [], // 결단
        "Debauch": ["Purity"], // 타락
        "Strength": ["Creation"], // 강인
        "Satiety": ["Acuity"], // 풍족
        "Gain": ["Perseverance"], // 획득
        "Sorrow": ["Perseverance"], // 슬픔
        "Change": ["Perseverance", "Hope", "Purity"], // 변화
        "Prudence": ["Resolve"], // 신중
        "Ruin": ["Integrity", "Hope"], // 고집
        "Futility": ["Faith"], // 헛수고
        "Disappointment": ["Freedom", "Hope", "Nativity"], // 실망
        "Triumph": ["Freedom"], // 개선
        "Defeat": ["Freedom"], // 좌절
        "Worry": ["Creation"], // 우려
        "Reconcilation": ["Creation"], // 화해
        "Virtue": ["Wisdom", "Resolve"], // 미덕
        "Oppression": ["Wisdom"], // 억압
        "Pleasure": ["Wisdom", "Integrity"], // 환희
        "Labor": ["Resolve", "Integrity", "Hope"], // 직책
        "Peace": ["Faith", "Acceptance"], // 평화
        "Hindrance": ["Awareness", "Departure", "Acuity"], // 방해
        "Control": ["Awareness", "Departure"], // 주권
        "Renewal": ["Growth", "Trust"], // 변환
        "Courage": ["Meditation"], // 용맹
        "Strife": ["Acceptance", "Nativity"], // 분쟁
        "Love": ["Meditation", "Faith", "Acceptance"], // 사랑
        "Opulence": ["Growth", "Meditation"], // 화려
        "Power": ["Growth", "Trust", "Harmony", "Nativity"], // 힘
        "Victory": ["Harmony"], // 승리
        "Truth": ["Awareness", "Harmony"], // 진리
        "Prosperity": ["Departure", "Trust"], // 풍요
    },
    "sub_effects": {
        "Failure": { // 반성
            "set2": "Increase Wind DMG by 10%.",
            "set4": "Each hit increases the user's Follow Up DMG by 15% for 2 turns, stacking up to 3 times.",
            "type": ["질풍", "추가 효과", "미출시"]
        },
        "Happiness": { // 기쁨
            "set2": "Increase Healing Effect by 9%.",
            "set4": "After producing a healing effect with a Persona skill, increase all allies' DMG Dealt by 10% for 2 turns.",
            "type": ["치료", "버프", "미출시"]
        },
        "Wealth": { // 번영
            "set2": "Increase Attack by 12%.",
            "set4": "Increase DMG Dealt by 16%. After the user gains 2 [Rhapsody Beat], grants 50% of this partial buff effect to other allies. This can trigger once per battle and stack up to 2 times.",
            "type": ["버프", "미출시"]
        },
        "Cruelty": { // 결단
            "set2": "Increase DMG Dealt by 10%.",
            "set4": "Increase Attack by 15%. When the user spends [Rhapsody Beat], gain an additional 20% Critical Effect for 2 turns.",
            "type": ["크리티컬 효과", "미출시"]
        },
        "Control": { // 주권
            "set2": "HP increased by 12%.",
            "set4": "When using skills to attack an enemy, it will cause additional damage of 8% of its own health to the main target.",
            "type": ["화염"]
        },
        "Prosperity": { // 풍요
            "set2": "Reduces incoming DMG by 8%.",
            "set4": "When entering battle immediately recovers 25% of HIGHLIGHT charge, doesn't stack.",
            "type": ["HL 25%", "버프"]
        },
        "Power": { // 힘
            "set2": "Own attack increased by 12%.",
            "set4": "Increase own attack by 10% every 6 turns (Enemies and allies turn count for this effect), can be stacked 3 times.",
            "type": ["버프"]
        },
        "Reconcilation": { // 화해
            "set2": "Increases Speed by 6.",
            "set4": "During combat your HP, ATK, DEF increase by 15%.",
            "type": ["버프"]
        },
        "Labor": { // 직책
            "set2": "Increase HP by 12%.",
            "set4": "When equipped by Navigator Thieves: Increase all allies' HP, ATK and DEF by 8%.",
            "type": ["버프"]
        },
        "Peace": { // 평화
            "set2": "Defense increased by 20%.",
            "set4": "Shield effect increased by 18%.",
            "type": ["빙결"]
        },
        "Victory": { // 승리
            "set2": "Wind damage increased by 10%.",
            "set4": "Each attack has a 25% fixed probability of causing additional damage equal to 20% of your own attack.",
            "type": ["질풍", "디버프"]
        },
        "Worry": { // 우려
            "set2": "Increases SP Recovery by 80%.",
            "set4": "When entering battle immediately recovers 25% of HIGHLIGHT charge, doesn't stack.",
            "type": ["HL 25%"]
        },
        "Defeat": { // 좌절
            "set2": "Increases Ailment Accuracy Rate by 15%.",
            "set4": "Increases fire damage to enemies affected by ailments by 20%.",
            "type": ["화염", "디버프"]
        },
        "Opulence": { // 화려
            "set2": "Ice DMG increased by 10%.",
            "set4": "Resonance attack damage is increased by 40%.",
            "type": ["빙결", "추가 효과"]
        },
        "Triumph": { // 개선
            "set2": "Increases Crit Rate by 7.5%.",
            "set4": "Resonance Attack Damage is increased by 40%.",
            "type": ["추가 효과"]
        },
        "Oppression": { // 억압
            "set2": "Increase Physical DMG by 10%.",
            "set4": "Gain [Resentment] after every hit of skill damage: Increase ATK by 5% for 2 turn up to 6 stacks.",
            "type": ["물리"]
        },
        "Courage": { // 용맹
            "set2": "Physical damage increased by 10%.",
            "set4": "Crit DMG is increased by 30%, lasting for 2 rounds; the same effect will be obtained again after causing a critical hit.",
            "type": ["물리", "전격"]
        },
        "Virtue": { // 미덕
            "set2": "Increase Bless DMG by 10%.",
            "set4": "Increase Bless skill CRIT by 12% when your HP% is not less than 50%.",
            "type": ["축복"]
        },
        "Hindrance": { // 방해
            "set2": "Curse damage increased by 10%.",
            "set4": "Increase skill damage to enemies with debuffs by 20%.",
            "type": ["주원"]
        },
        "Renewal": { // 변환
            "set2": "Electric damage increased by 10%.",
            "set4": "After any party member uses electric skills, the user's own electric damage will be increased by 9%, up to 3 stacks.",
            "type": ["전격"]
        },
        "Truth": { // 진리
            "set2": "Increase Nuke DMG by 10%.",
            "set4": "Deal 30% ATK damage to the main target if the enemy is inflicted with Elemental Ailments.",
            "type": ["핵열"]
        },
        "Pleasure": { // 환희
            "set2": "Increase Psy DMG by 10%.",
            "set4": "Increase ATK by 15% when dealing Psy damage. If more than 3 foes are on the field, increase ATK by 15% more.",
            "type": ["염동"]
        },
        "Strife": { // 분쟁
            "set2": "Fire damage increased by 10%.",
            "set4": "Attack increased by 15%. If the enemy is weak to fire, the attack will be increased by an additional 15%.",
            "type": ["화염"]
        },
        "Love": { // 사랑
            "set2": "The healing effect is increased by 9%.",
            "set4": "When treating a party member whose health value is not higher than 50%, the healing effect will be increased by 23%.",
            "type": ["치료"]
        },
        "Futility": { // 헛수고
            "set2": "Increase Attack by 12%.",
            "set4": "Increase ailment accuracy by 30% for 2 turns. Reapply effect after dealing a Technical.",
            "type": ["TECHNICAL"]
        },
        "Disappointment": { // 실망
            "set2": "Increase Attack by 12%.",
            "set4": "When dealing skill damage, if the attribute is different to the damage of the last used skill, increase the skill's damage dealt by 25%.",
            "type": ["만능"]
        },
        "Prudence": { // 신중
            "set2": "Decrease Speed by 3, but increase Attack by 18%.",
            "set4": "Increase damage by 16%.",
            "type": []
        },
        "Ruin": { // 고집
            "set2": "Increase Attack by 12%.",
            "set4": "Increase Attack by 25% for 3 turns. After using a Theurgy, gain the same effect again.",
            "type": []
        },
        "Change": { // 변화
            "set2": "Electric damage increased by 10%.",
            "set4": "Increase ATK by 25% for 2 turns; Gain this effect again when you cause a critical hit.",
            "type": ["전격"]
        },
        "Sorrow": { // 슬픔
            "set2": "Increase ATK by 12%.",
            "set4": "Increase DMG by 20% for 3 turns; Gain this effect again when you use HIGHLIGHT.",
            "type": ["주원"]
        },
        "Satiety": { // 풍족
            "set2": "Increase ATK by 12%.",
            "set4": "Increase DMG by 20% for 2 turns; Gain this effect again when using a Follow Up Skill.",
            "type": ["추가 효과"]
        },
        "Gain": { // 획득
            "set2": "Increase ATK by 12%.",
            "set4": "When cast a skill that reduces health, increase damage by 12% for 2 turns, up to 2 stacks.",
            "type": []
        },
        "Debauch": { //타락
            "set2": "Increase ATK by 12%.",
            "set4": "DMG Dealt increased by 12%. This effect increases to 24% during an Extra Turn.",
            "type": ["미출시"]
        },
        "Strength": { //강인
            "set2": "Gun damage increased by 10%.",
            "set4": "Increase ATK by 25% for 2 turns; Gain this effect again when you cause a critical hit.",
            "type": ["총격","미출시"]
        },
    },
    "preview_combos": { "Hope": ["Disappointment"] }, // KR/CN ConfSkill 5757
    "set_effects": {
        "Ego": {
            "Failure": "Increase Follow Up DMG Amplification by 16%.",
            "Cruelty": "After the user consumes SP, increase DMG Dealt by 10% for 2 turns, stacking up to 4 times.",
            "type": ["미출시"]
        },
        "Perseverance": {
            "Change": "For each foe on the field, increase Electric damage by 8%. Maximum of 32%.",
            "Sorrow": "Increase continuous damage by 16%.",
            "Gain": "Increase Attack based on missing HP. Increase Attack by a maximum of 40% when HP is down to 40%.",
            "Happiness": "When all allies' HP is below 10%, increase Critical Effect by 20%. This effect does not stack."
        },
        "Hope": {
            "Disappointment": "(KR/CN preview, LufelNet translation) When the wearer deals dual-element damage, their Attack increases by 35% and their CRIT DMG increases by 24%. Dealing Highlight damage can also trigger the 4-piece effect of Disappointment.",
            "Labor": "When equipped by an Elucidator Phantom Thief: When granting buffs to allies with a skill, increase the main target's pierce rate by 5% for 1 turn.",
            "Ruin": "Each time damage is dealt with a skill, increase the user's Fire damage by 3%. This effect lasts 3 turns and stacks up to 8 times. When at 8 stacks, also increase user's critical rate by 6%.",
            "Change": "Increase the DMG Dealt to enemies with Down status by 12%, doesn't stack."
        },
        "Departure": {
            "Control": "Decrease main target's DEF by 23% for 2 turns after attacking them with a skill.",
            "Prosperity": "Increase all allies' DMG Dealt by 8% for 1 turn when attacking enemies.",
            "Hindrance": "Increase ATK by 30% for 3 turns after defeating an enemy."
        },
        "Awareness": {
            "Control": "Increase all allies' Fire DMG by 6% for 2 turns when you inflict Burn.",
            "Hindrance": "Increase ATK by 9% after every hit of damage to enemy with debuffs for 1 turn, up to 3 stacks.",
            "Truth": "Increase DMG Dealt by 12% when attacking enemies inflicted with Elemental Ailments, up to 2 stacks."
        },
        "Trust": {
            "Prosperity": "When using skills on allies, the damage of all party members will be increased by 8% for 2 rounds.",
            "Power": "When the battle starts, increase the attack of other party members by 10% and cannot be triggered repeatedly.",
            "Renewal": "Increase all allies' Electric DMG by 12% when the Electric DMG buff effect reached 3 stacks, can't be triggered again."
        },
        "Harmony": {
            "Truth": "Increase all allies' Nuke DMG by 5% for 2 turns when inflicting Elemental Ailments, each stack is counted independently.",
            "Power": "Increase DMG Bonus by 10% for all allies with the same element, can't be triggered again.",
            "Victory": "Increase the target's DMG Taken by 12% for 2 turns when triggering the effect of the Revelation's buff."
        },
        "Growth": {
            "Opulence": "Increase Ice DMG Bonus by 10% for 2 turns when triggering Follow Up, up to 3 stacks.",
            "Renewal": "Increase Follow Up CRIT DMG by 50%.",
            "Power": "Increase the cap of the ATK buff up to 5 stacks."
        },
        "Creation": {
            "Reconcilation": "At the start of battle, increases the DMG Dealt of the ally with the lowest SPD by 12%, doesn't stack.",
            "Worry": "Increases CRIT DMG by 15%/ 30%/ 45% when you have 100%/ 150%/ 200% SP Recovery.",
            "Strength": "When using Theurgy, ATK increases by 30% and DMG Dealt increases by 25%."
            //"type": ["미출시"]
        },
        "Integrity": { // 진정성
            "Labor": "When equipped by Navigator Thieves: Increase all allies' HP, ATK and DEF by an additional 2% with each ally with the same element.",
            "Pleasure": "Increase DMG Bonus up to 30% based on 80% of your Healing Bonus.",
            "Ruin": "After using a Theurgy, increase party's damage by 10% for 3 turns.",
            //"type": ["미출시"]
        },
        "Resolve": { // 결심
            "Virtue": "Increase DMG Bonus by 10%/20%/30% when you reached 6000/9000/12000 HP.",
            "Labor": "When equipped by Navigator Thieves: Decrease the main target's DEF by 10% for 2 turns when inflicting debuffs.",
            "Prudence": "At the start of battle, if your SPD is at the 3rd/4th slot, then additionally increase own ATK by 24%/30%.",
            //"type": ["미출시"]
        },
        "Acceptance": {
            "Peace": "Increase DEF by 40% for 2 turns when attacked.",
            "Strife": "Each enemy on field increases your attack by 8%, up to 40%.",
            "Love": "Increase ATK by 25% when using Healing skills."
        },
        "Faith": {
            "Love": "Increase Healing Effect by 1% for every 800 HP you have, up to 20%.",
            "Peace": "After granting Shield, increase the target's DEF by 7% for 2 turns up to 3 stacks.",
            "Futility": "Increase damage dealt by allies to foes inflicted with technical ailments by 10%. This effect won't activate if stacked."
        },
        "Freedom": { // 자유
            "Defeat": "Increases all allies' DMG Dealt to enemies with debuffs by 8%, doesn't stack.",
            "Triumph": "After using a skill, gain 1 Glory stack. When a Resonance is activated, spend all Glory stacks and increase pierce rate by 8% for each stack. Stacks up to 2 times.",
            "Disappointment": "When dealing Almighty damage, increase Attack by 35% and critical rate by 12%.",
            //"type": ["미출시"]
        },
        "Meditation": {
            "Opulence": "Increase Follow Up CRIT DMG by 50%.",
            "Courage": "Increase Physical and Electric DMG by 12%. Increase the effect to 24% when there's only 1 enemy.",
            "Love": "Increase Healing Effect by 28% for 2 turns after landing a Crit."
        },
        "Wisdom": { // 지혜
            "Oppression": "Increase Physical DMG and Ailment Accuracy Rate by 20% when [Resentment] is not less than 5 stacks.",
            "Virtue": "When using HIGHLIGHT, increases ATK by 30% and DMG Dealt by 25%.",
            "Pleasure": "Increase DMG Bonus up to 30% based on 50% of your Ailment Accuracy Rate.",
            // "type": ["미출시"]
        },
        "Acuity": {
            "Wealth": "Increase All-Out Attack damage by 10%. After dealing All-Out Attack damage, increase the entire party's ATK by 15%.",
            "Satiety": "Increase All-Out Attack damage by 16%.",
            "Hindrance": "During battle, increase Ailment Accuracy Rate by 20% and grant all allies a DMG Bonus equal to 10% of your Ailment Accuracy Rate (up to 10%)."
        },
        "Nativity": { // 탄생
            "Power": "When equipped by Justine & Caroline: Increase Desire Level by  5.0%.",
            "Strife": "At the start of battle or at the start of an extra action, increase party's critical damage by <color=%s>10%</color>. This effect is permanent and stacks up to 2 times.",
            "Disappointment": "For each type of attribute damage dealt by the user, permanently increase all allies' critical damage by 5%. Effects triggered by different attributes can stack."
        },
        "Purity": { // 순수
            "Debauch": "Gain 1 stack of [Devotion] for each different Persona skill cast. ATK increases by 10% for 2 turns, stacking up to 3 times. At 3 stacks, own Critical Effect increases by an additional 12%. The duration of [Devotion] from different Persona skills is calculated independently.",
            "Change": "When using HIGHLIGHT, increases ATK by 30% and DMG Dealt by 25%.",
            "Wealth": "During battle, increase ATK by 20%. After landing a Crit, grant all allies a 12% DMG Bonus for 1 turn.",
            "type": ["미출시"]
        }
    }
,
    "filter_exclusions": {
        "effect": {
            "버프": ["Nativity", "Growth", "Resolve"]
        }
    }
};
