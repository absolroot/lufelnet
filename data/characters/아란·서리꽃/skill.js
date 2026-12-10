// EN and JP names are provisional translations; CN source: character 1242.
window.characterSkillsData = window.characterSkillsData || {};
window.enCharacterSkillsData = window.enCharacterSkillsData || {};
window.jpCharacterSkillsData = window.jpCharacterSkillsData || {};
window.cnCharacterSkillsData = window.cnCharacterSkillsData || {};

window.characterSkillsData["아란·서리꽃"] = {
  "name": "히라노 아란·서리꽃",
  "skill1": {
    "name": "선악의 거울꽃",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 22,
    "cool": 0,
    "description": "적 1명에게 공격력 562.6%/620.2%/597.2%/654.8%의 축복 주원 이중 속성 대미지를 주고, 2턴 동안 자신의 크리티컬 효과가 117.1%/129.1%/124.3%/136.3% 증가하며, 『결단』을 획득한다."
  },
  "skill2": {
    "name": "구원의 거울 영역",
    "element": "버프",
    "type": "보조",
    "sp": 22,
    "cool": 1,
    "description": "아군 전체에 『불멸의 장막』을 부여하고, 자신은 『결단』을 획득한다.\n이후 2턴 동안 아군 전체의 모든 적합성을 “흡수”로 변경하고, 흡수 비율을 20%에서 29.8%/30.8%/30.4%/31.4%로 증가시킨다.\n해당 효과는 스킬 1회의 모든 대미지를 흡수한 후 사라진다.\n『불멸의 장막』: 2928/3228/3108/3408의 대미지를 막아낼 수 있다."
  },
  "skill3": {
    "name": "어두운 하늘의 빛",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 26,
    "cool": 1,
    "description": "적 1명에게 공격력 906.5%/999.4%/962.2%/1055.1%의 축복 주원 이중 속성 대미지를 준다.\n자신이 『결단』 상태일 경우, 이번 스킬 대미지의 관통이 15% 증가하고 스킬 대미지가 150% 증가한다."
  },
  "skill_highlight": {
    "name": "HIGHLIGHT",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "cool": 4,
    "description": "적 1명에게 공격력 1297.7%/1430.6%/1377.5%/1510.4%의 축복 주원 이중 속성 대미지를 주고, 3턴 동안 자신의 공격력이 48.8%/53.8%/51.8%/56.8% 증가한다.\n이후 아군 전체에 『불멸의 장막』을 부여한다."
  },
  "passive1": {
    "name": "구세",
    "element": "패시브",
    "cool": 0,
    "description": "히라노 아란·서리꽃의 축복 속성 대미지가 36.0% 증가하고, 『불멸의 장막』이 막아낼 수 있는 대미지는 축복 속성 대미지 보너스의 영향을 받는다."
  },
  "passive2": {
    "name": "추억",
    "element": "패시브",
    "cool": 0,
    "description": "히라노 아란·서리꽃의 주원 속성 대미지가 36.0% 증가하고, 『구원의 거울 영역』의 흡수 비율 중 20%를 초과하는 부분은 주원 속성 대미지 보너스의 영향을 받는다."
  }
};

window.enCharacterSkillsData["아란·서리꽃"] = {
  "name": "Aran Hirano·Lumina",
  "skill1": {
    "name": "Mirror of Virtue and Sin",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 22,
    "cool": 0,
    "description": "Deal dual attribute Bless/Curse damage to 1 foe equal to 562.6%/620.2%/597.2%/654.8% of Attack. Increase Aran's critical damage by 117.1%/129.1%/124.3%/136.3% for 2 turns, then grant Aran [Resolve].\n[Resolve]: Increase Attack by 60% and Weakness damage by 25% for 2 turns."
  },
  "skill2": {
    "name": "Mirror Dome",
    "element": "버프",
    "type": "보조",
    "sp": 22,
    "cool": 1,
    "description": "Grant all allies [Everlasting Veil] and grant Aran [Resolve].\nChange all allies' affinities to [Drain] and increase the Drain ratio from 20% to 29.8%/30.8%/30.4%/31.4% for 2 turns. This effect ends after draining all damage from 1 skill.\n[Everlasting Veil]: A Shield that blocks 2928/3228/3108/3408 damage. Lasts for 2 turns and can stack."
  },
  "skill3": {
    "name": "Light of Dawn",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 26,
    "cool": 1,
    "description": "Deal dual attribute Bless/Curse damage to 1 foe equal to 906.5%/999.4%/962.2%/1055.1% of Attack.\nWhen [Resolve] is active, increase this skill's Pierce by 15% and Skill Damage by 150%."
  },
  "skill_highlight": {
    "name": "HIGHLIGHT",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "cool": 4,
    "description": "Deal dual attribute Bless/Curse damage to 1 foe equal to 1297.7%/1430.6%/1377.5%/1510.4% of Attack. Increase Aran's Attack by 48.8%/53.8%/51.8%/56.8% for 3 turns, then grant all allies [Everlasting Veil]."
  },
  "passive1": {
    "name": "Salvation",
    "element": "패시브",
    "cool": 0,
    "description": "Increase Aran's Bless damage by 36.0%. Increase [Everlasting Veil]'s Shield based on Bless damage."
  },
  "passive2": {
    "name": "Remembrance",
    "element": "패시브",
    "cool": 0,
    "description": "Increase Aran's Curse damage by 36.0%. Increase [Mirror Dome]'s Drain ratio above 20% based on Curse damage."
  }
};

window.jpCharacterSkillsData["아란·서리꽃"] = {
  "name": "平野亜蘭・凛華",
  "skill1": {
    "name": "聖邪の鏡華",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 22,
    "cool": 0,
    "description": "敵単体に攻撃力562.6%/620.2%/597.2%/654.8%の祝福・呪怨複合属性ダメージを与え、2ターンの間、自身のクリティカルダメージが117.1%/129.1%/124.3%/136.3%上昇し、『決断』を獲得する。"
  },
  "skill2": {
    "name": "救済の鏡域",
    "element": "버프",
    "type": "보조",
    "sp": 22,
    "cool": 1,
    "description": "味方全体に『不凋の幕』を付与し、自身は『決断』を獲得する。\n2ターンの間、味方全体のすべての属性相性を吸収に変え、吸収率を20%から29.8%/30.8%/30.4%/31.4%に上昇させる。この効果はスキル1回分のダメージをすべて吸収すると消滅する。\n『不凋の幕』：2928/3228/3108/3408のダメージを防ぐ。"
  },
  "skill3": {
    "name": "冥天の流光",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 26,
    "cool": 1,
    "description": "敵単体に攻撃力906.5%/999.4%/962.2%/1055.1%の祝福・呪怨複合属性ダメージを与える。\n自身が『決断』状態の場合、今回のスキルダメージの貫通が15%、スキルダメージが150%上昇する。"
  },
  "skill_highlight": {
    "name": "HIGHLIGHT",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "cool": 4,
    "description": "敵単体に攻撃力1297.7%/1430.6%/1377.5%/1510.4%の祝福・呪怨複合属性ダメージを与え、3ターンの間、自身の攻撃力が48.8%/53.8%/51.8%/56.8%上昇する。\n味方全体に『不凋の幕』を付与する。"
  },
  "passive1": {
    "name": "救世",
    "element": "패시브",
    "cool": 0,
    "description": "自身の祝福属性ダメージが36.0%上昇する。『不凋の幕』が防ぐダメージは祝福属性ダメージ上昇の影響を受ける。"
  },
  "passive2": {
    "name": "追憶",
    "element": "패시브",
    "cool": 0,
    "description": "自身の呪怨属性ダメージが36.0%上昇する。『救済の鏡域』の吸収率のうち20%を超える分は呪怨属性ダメージ上昇の影響を受ける。"
  }
};

window.cnCharacterSkillsData["아란·서리꽃"] = {
  "name": "平野亚兰·凛华",
  "skill1": {
    "name": "圣邪镜华",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 22,
    "cool": 0,
    "description": "对1名敌人造成562.6%/620.2%/597.2%/654.8%攻击力的祝福诅咒双属性伤害，使自身暴击效果提升117.1%/129.1%/124.3%/136.3%，持续2回合，并使自身获得『决断』。"
  },
  "skill2": {
    "name": "救赎镜域",
    "element": "버프",
    "type": "보조",
    "sp": 22,
    "cool": 1,
    "description": "为所有同伴添加『不凋帷幕』，并使自身获得『决断』。\n随后使所有同伴的全适应性变成“吸收”，并使吸收比例由20%提升至29.8%/30.8%/30.4%/31.4%，持续2回合；\n该效果将在吸收1次技能的全部伤害后消失。\n『不凋帷幕』：能够抵御2928/3228/3108/3408伤害。"
  },
  "skill3": {
    "name": "冥天流光",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "sp": 26,
    "cool": 1,
    "description": "对1名敌人造成906.5%/999.4%/962.2%/1055.1%攻击力的祝福诅咒双属性伤害。\n若自身处于『决断』，本次技能伤害的穿透提升15%，且技能伤害提升150%。"
  },
  "skill_highlight": {
    "name": "HIGHLIGHT",
    "element": "축복주원",
    "elementIcon": "축복주원-루미나",
    "type": "단일피해",
    "cool": 4,
    "description": "对1名敌人造成1297.7%/1430.6%/1377.5%/1510.4%攻击力的祝福诅咒双属性伤害，并使自身攻击力提升48.8%/53.8%/51.8%/56.8%，持续3回合。\n随后为我方所有同伴添加『不凋帷幕』。"
  },
  "passive1": {
    "name": "救世",
    "element": "패시브",
    "cool": 0,
    "description": "平野亚兰·凛华的祝福属性伤害提升36.0%，且『不凋帷幕』能抵御的伤害将受祝福属性伤害加成影响。"
  },
  "passive2": {
    "name": "追忆",
    "element": "패시브",
    "cool": 0,
    "description": "平野亚兰·凛华的诅咒属性伤害提升36.0%，且『救赎镜域』吸收比例超过20%的部分将受诅咒属性伤害加成影响。"
  }
};

