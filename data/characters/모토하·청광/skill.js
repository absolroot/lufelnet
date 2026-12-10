window.characterSkillsData = window.characterSkillsData || {};
window.enCharacterSkillsData = window.enCharacterSkillsData || {};
window.jpCharacterSkillsData = window.jpCharacterSkillsData || {};
window.cnCharacterSkillsData = window.cnCharacterSkillsData || {};

window.characterSkillsData["모토하·청광"] = {
  "name": "아라이 모토하·청광",
  "skill1": {
    "name": "순뢰의 창격",
    "element": "전격광역",
    "type": "광역피해",
    "sp": 20,
    "cool": 0,
    "description": "2턴 동안 적 전체에 공격력 282.8%/311.8%/300.2%/329.2%의 전격 속성 대미지를 준다. 이 대미지는 적 전체가 균등하게 분담하며, 목표를 감전과 『플래시 오버』 상태에 빠트린다. 자신은 『빛』을 획득한다.\n『플래시 오버』: 받는 대미지가 39.0%/43.0%/41.4%/45.4% 증가한다."
  },
  "skill2": {
    "name": "지지 않는 태양",
    "element": "버프",
    "type": "버프",
    "sp": 22,
    "cool": 0,
    "description": "아군 전체가 다운 수치 1포인트와 1561/1721/1657/1817의 실드를 획득하고, 적 전체를 조롱한다. 자신이 받는 대미지가 39.0%/43.0%/41.4%/45.4% 감소한다. 효과는 자신의 다음 턴 시작 시까지 지속된다.\n다음 턴 시작 시, 자동으로 적 전체에 『순뢰의 창격』의 대미지 효과를 주며, 그동안 적의 스킬 대미지를 1회 받을 때마다 해당 『순뢰의 창격』의 스킬 대미지가 5% 증가한다. 자신은 『그림자』를 획득한다."
  },
  "skill3": {
    "name": "능공의 뇌광",
    "element": "전격광역",
    "type": "단일피해",
    "sp": 24,
    "cool": 0,
    "description": "즉시 2턴 동안 『결의의 소녀』 상태에 진입한다. 적 목표 2명(동일 목표 중복 선택 가능)에게 공격력 162.9%/179.6%/172.9%/189.6%의 전격 속성 대미지를 준다. 스킬 목표가 『플래시 오버』 상태라면 스킬 대미지가 기존의 120%로 증가한다.\n『결의의 소녀』: HIGHLIGHT 시전 시, 스킬 배율이 55.8%/61.5%/59.3%/65.0% 증가한다."
  },
  "skill_highlight": {
    "name": "황혼의 잔영",
    "element": "전격광역",
    "type": "단일피해",
    "description": "『황혼의 잔영』\n발동 조건: 최소 3중첩의 『빛』/『그림자』를 보유해야 한다.\n적 목표 2명(동일 목표 중복 선택 가능)을 선택하여 각각 『빛의 창』과 『그림자의 창』을 시전한다.\n『빛의 창』: 공격력 223.3%/246.2%/237.0%/259.9%의 전격 속성 대미지를 준다.\n『그림자의 창』: 『빛의 창』 대미지 100%에 해당하는 고정 대미지를 주고, 적합성을 무시하고 목표의 다운 수치 1포인트를 차감한다.\n『빛의 창』과 『그림자의 창』이 동시에 2명의 적에 명중하면 스킬 대미지가 기존의 115%만큼 증가한다. 같은 적에게 명중 시 해당 스킬 시전 시 크리티컬 효과가 30% 증가한다.\n총 3중첩의 『빛』/『그림자』를 소모한다(『빛』 우선 소모). 『빛』 1중첩을 소모할 때마다 『빛의 창』 시전 시 공격력이 29.3%/32.3%/31.1%/34.1% 증가한다. 『그림자』 1중첩을 소모할 때마다 아군 전체가 2턴 동안 488/538/518/568 실드를 획득한다.",
    "cool": 0
  },
  "passive1": {
    "name": "골드",
    "element": "패시브",
    "description": "전투 시작 시, 아라이 모토하·청광은 2턴 동안 『결의의 소녀』 상태에 진입한다. 『결의의 소녀』 상태일 때, 관통이 15.0% 증가한다.",
    "cool": 0
  },
  "passive2": {
    "name": "불굴",
    "element": "패시브",
    "description": "『플래시 오버』 상태인 적에게 대미지를 줄 때 공격력이 42.0% 증가한다.",
    "cool": 0
  }
};

window.enCharacterSkillsData["모토하·청광"] = {
  "name": "Shieldmaiden Motoha",
  "skill1": {
    "name": "Thunderstruck",
    "element": "전격광역",
    "type": "광역피해",
    "description": "Deal Electric damage to all foes equal to 282.8%/311.8%/300.2%/329.2% of Attack (this damage is distributed equally among all foes), and inflict Shock and Flashbind on targets for 2 turns.\nGain Light.\nFlashbind: Increase damage taken by 39.0%/43.0%/41.4%/45.4%.",
    "sp": 20,
    "cool": 0
  },
  "skill2": {
    "name": "Unsetting Sun",
    "element": "버프",
    "type": "버프",
    "description": "Grant 1 Down Point to all allies.\nUntil the start of Shieldmaiden Motoha's next turn, grant a shield to all allies equal to 1873/2065/1989/2181, inflict Taunt on all foes, and increase Shieldmaiden Motoha's damage reduction by 46.8%/51.6%/49.7%/54.5%.\nAt the start of Shieldmaiden Motoha's next turn, automatically activate the damage effect of Thunderstruck on all foes, and for each skill damage taken from foes (between inflicting Taunt and until this skill is activated), increase the skill damage of Thunderstruck by 5%.\nGain Shadow.",
    "sp": 22,
    "cool": 0
  },
  "skill3": {
    "name": "Electrified Skies",
    "element": "전격광역",
    "type": "단일피해",
    "description": "Immediately enter the Go-Getter state for 2 turns.\nDeal Electric damage to 2 foes (the same foe can be selected twice) equal to 162.9%/179.6%/172.9%/189.6% of Attack. If the target is in the Flashbind state, this skill deals 120% of its original damage.\nGo-Getter: When activating a Highlight, increase skill multiplier by 55.8%/61.5%/59.3%/65.0%.",
    "sp": 24,
    "cool": 0
  },
  "skill_highlight": {
    "name": "Twilight Radiance",
    "element": "전격광역",
    "type": "단일피해",
    "description": "Pierce the Dark can be used when Shieldmaiden Motoha has gained 3 or more Light or Shadow stacks, targets 2 foes (the same foe can be selected twice), and activates Spear of Light on the first target and Spear of Shadow against the second.\nSpear of Light: Deal Electric damage equal to 223.3%/246.2%/237.0%/259.9% of Attack.\nSpear of Shadow: Deal fixed damage equal to 100% of the damage dealt by Spear of Light, and reduce the target's Down Points by 1, ignoring affinities.\nWhen Spear of Light and Spear of Shadow hit different foes, they deal 115% of the original damage. When they hit the same foe, increase critical damage by 30%.\nWhen activating Pierce the Dark, spend 3 Light or Shadow stacks (prioritizing Light stacks), and for each Light stack spent, increase Attack by 29.3%/32.3%/31.1%/34.1% when Spear of Light is activated. For each Shadow stack spent, grant all allies a shield equal to 585/645/621/681 for 2 turns.",
    "cool": 0
  },
  "passive1": {
    "name": "Glitter of Gold",
    "element": "패시브",
    "description": "At the start of battle, enter the Go-Getter state for 2 turns. While in the Go-Getter state, increase pierce rate by 15.0%.",
    "cool": 0
  },
  "passive2": {
    "name": "Unyielding",
    "element": "패시브",
    "description": "When dealing damage to foes in the Flashbind state, increase Attack by 42.0%.",
    "cool": 0
  }
};

window.jpCharacterSkillsData["모토하·청광"] = {
  "name": "素羽・生命欲の暴走",
  "skill1": {
    "name": "瞬雷槍撃",
    "element": "전격광역",
    "type": "광역피해",
    "description": "敵全体に攻撃力282.8%/311.8%/300.2%/329.2%の電撃属性ダメージを与え（このダメージはすべての敵に均等に分配される）、２ターンの間、対象に感電と『閃絡』を付与する。\n『雷光』を獲得する。\n『閃絡』状態：被ダメージが39.0%/43.0%/41.4%/45.4%上昇する。",
    "sp": 20,
    "cool": 0
  },
  "skill2": {
    "name": "沈まぬ太陽",
    "element": "버프",
    "type": "버프",
    "description": "味方全体のダウン値が１増加する。\n自身の次のターン開始まで、味方全体に1873/2065/1989/2181のシールドを付与し、敵全体を挑発し、さらに自身のダメージ軽減が46.8%/51.6%/49.7%/54.5%上昇する。\n自身の次のターン開始時、自動で敵全体に『瞬雷槍撃』のダメージ効果が発動し、挑発してから発動するまでに敵からスキルダメージを１回受けるごとに、この『瞬雷槍撃』のスキルダメージが５%上昇する。\n『紫電』を獲得する。",
    "sp": 22,
    "cool": 0
  },
  "skill3": {
    "name": "天翔ける雷",
    "element": "전격광역",
    "type": "단일피해",
    "description": "即座に２ターンの間、『決意の戦乙女』状態になる。\n敵２体（同じ敵を選択可能）に攻撃力162.9%/179.6%/172.9%/189.6%の電撃属性ダメージを与える。対象が『閃絡』状態の場合、スキルダメージが元の１２０%になる。\n『決意の戦乙女』状態：ハイライト発動時、スキル倍率が55.8%/61.5%/59.3%/65.0%上昇する。",
    "sp": 24,
    "cool": 0
  },
  "skill_highlight": {
    "name": "黄昏の余暉",
    "element": "전격광역",
    "type": "단일피해",
    "description": "『闇を裂く稲妻』は『雷光』／『紫電』を３つ以上獲得している時に使用可能となり、敵２体（同じ敵を選択可能）を選択し、１体目に『雷光の槍』、２体目に『紫電の槍』が発動する。\n『雷光の槍』：攻撃力223.3%/246.2%/237.0%/259.9%の電撃属性ダメージを与える。\n『紫電の槍』：『雷光の槍』の１００%分に相当する固定ダメージを与え、さらに対象の属性相性を無視してダウン値を１減少させる。\n『雷光の槍』と『紫電の槍』が異なる敵に命中した場合、ダメージが元の１１５%になり、同じ敵に命中した場合、クリティカルダメージが３０%上昇する。\n『闇を裂く稲妻』を発動する時、『雷光』／『紫電』を合計３つ消費（『雷光』を優先して消費）し、『雷光』を１つ消費するごとに、『雷光の槍』発動時の攻撃力が29.3%/32.3%/31.1%/34.1%上昇する。また『紫電』を１つ消費するごとに、２ターンの間、味方全体に585/645/621/681のシールドを付与する。",
    "cool": 0
  },
  "passive1": {
    "name": "金色の煌めき",
    "element": "패시브",
    "description": "戦闘開始時、２ターンの間、『決意の戦乙女』状態になる。『決意の戦乙女』状態の時、貫通が15.0%上昇する。",
    "cool": 0
  },
  "passive2": {
    "name": "諦め知らず",
    "element": "패시브",
    "description": "『閃絡』状態の敵にダメージを与える時、攻撃力が42.0%上昇する。",
    "cool": 0
  }
};

window.cnCharacterSkillsData["모토하·청광"] = {
  "name": "新井素羽·晴光",
  "skill1": {
    "name": "瞬雷枪击",
    "element": "전격광역",
    "type": "群体伤害",
    "sp": 20,
    "cool": 0,
    "description": "对所有敌人造成282.8%/311.8%/300.2%/329.2%攻击力的电击属性伤害，该伤害由所有敌人平均分摊，使目标陷入触电和『闪络』状态，持续2回合。自身获得『光』。\n『闪络』：受到伤害提升39.0%/43.0%/41.4%/45.4%。"
  },
  "skill2": {
    "name": "不落之日",
    "element": "버프",
    "type": "增益",
    "sp": 22,
    "cool": 0,
    "description": "使所有同伴获得1点倒地值与1561/1721/1657/1817的护盾，并嘲讽所有敌人，自身受到伤害降低39.0%/43.0%/41.4%/45.4%，效果持续至自身下回合开始。\n下回合开始时，自动对所有敌人造成『瞬雷枪击』的伤害效果，期间每受到1次敌人的技能伤害，使该次『瞬雷枪击』技能伤害提升5%。自身获得『影』。"
  },
  "skill3": {
    "name": "凌空雷光",
    "element": "전격광역",
    "type": "单体伤害",
    "sp": 24,
    "cool": 0,
    "description": "立刻进入『决意的少女』状态，持续2回合。对2个敌方目标（可重复选择同一目标）造成162.9%/179.6%/172.9%/189.6%攻击力的电击属性伤害，若技能目标处于『闪络』状态，则技能伤害提升至原本的120%。\n『决意的少女』：释放HIGHLIGHT时，技能倍率提升55.8%/61.5%/59.3%/65.0%。"
  },
  "skill_highlight": {
    "name": "黄昏之余晖",
    "element": "전격광역",
    "type": "单体伤害",
    "description": "『黄昏之余晖』\n发动条件：拥有至少3层『光』/『影』。\n选择2个敌方目标（可重复选择同一目标）分别对其释放『光之枪』与『影之枪』。\n『光之枪』：造成223.3%/246.2%/237.0%/259.9%攻击力的电击属性伤害；\n『影之枪』：造成相当于『光之枪』伤害100%的固定伤害，并无视适应性削减目标1点倒地值；\n若『光之枪』与『影之枪』同时命中2名敌人，则技能伤害提升至原本的115%；若命中同一名敌人，则释放本技能时暴击效果提升30%。\n消耗共3层『光』/『影』（优先消耗『光』），每消耗1层『光』使释放『光之枪』时攻击力提升29.3%/32.3%/31.1%/34.1%；每消耗1层『影』使所有同伴获得488/538/518/568的护盾，持续2回合。",
    "cool": 0
  },
  "passive1": {
    "name": "鎏金",
    "element": "패시브",
    "description": "战斗开始时，新井素羽·晴光进入『决意的少女』状态，持续2回合。处于『决意的少女』状态时，穿透提升15.0%",
    "cool": 0
  },
  "passive2": {
    "name": "不屈",
    "element": "패시브",
    "description": "对处于『闪络』状态的敌人造成伤害时，攻击力提升42.0%。",
    "cool": 0
  }
};

