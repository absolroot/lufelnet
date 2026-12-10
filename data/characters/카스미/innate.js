window.innateData = window.innateData || {};

window.innateData["카스미"] = {
  "final_innate": [
    [
      {
        "attr": "Final Damage Mult.",
        "nature": "Bless",
        "value": "0.02",
        "type": "축복",
        "desc": "모든 축복 속성 아군의 최종 대미지 증가",
        "desc_en": "All Bless Attribute Allies' Final Damage Increase",
        "desc_jp": "祝福属性の味方全員の最終ダメージ上昇",
        "desc_cn": "所有祝福属性同伴的最终伤害提升"
      }
    ],
    [
      {
        "attr": "Bless Boost",
        "nature": "Bless",
        "value": "0.08",
        "type": "축복",
        "desc": "모든 축복 속성 아군의 축복 속성 대미지 보너스 증가",
        "desc_en": "All Bless Attribute Allies' Bless Attribute Damage Mult Increase",
        "desc_jp": "祝福属性の味方全員の祝福属性ダメージ倍率上昇",
        "desc_cn": "所有祝福属性同伴的祝福属性伤害倍率提升"
      },
      {
        "attr": "Bless Damage Taken",
        "nature": "Bless",
        "value": "-0.1",
        "type": "축복",
        "desc": "모든 축복 속성 아군의 축복 속성 받는 대미지 감소",
        "desc_en": "All Bless Attribute Allies' Bless Attribute DMG Taken Decrease",
        "desc_jp": "祝福属性の味方全員の祝福属性被ダメージ減少",
        "desc_cn": "所有祝福属性同伴的祝福属性受伤害降低"
      }
    ]
  ],
  "innate_awake_skill": [
    {
      "ascend": "0",
      "autoSelect": "Default",
      "cooldown": 0,
      "level": "3",
      "type": "패시브",
      "name": "함께 빛나다",
      "name_en": "Shared Radiance",
      "name_jp": "共に輝く",
      "desc": "심상 스킬 명칭은 임시 번역입니다.\n『함께 추는 춤』을 사용해 『댄스 파트너』를 선택할 때, 자신은 춤사위 『브레이브 스텝』을 추가로 획득한다. 자신과 『댄스 파트너』가 페르소나 스킬을 시전할 때마다 상대방의 축복 속성 대미지가 17.5%/26.2%/35.0%, 크리티컬 효과가 17.5%/26.2%/35.0% 영구 증가한다(최대 2회 중첩 가능).",
      "desc_en": "Mindscape Core skill names are provisional translations.\nWhen using Invitation to select a Dance Partner, gain an additional Lead Step. Each time Kasumi or her Dance Partner uses a Persona skill, permanently increase the other character’s Bless damage by 17.5%/26.2%/35.0% and critical damage by 17.5%/26.2%/35.0%. Stacks up to 2 times.",
      "desc_jp": "イメジャリーコアのスキル名は仮訳です。\n『インヴィテーション』で『ダンスパートナー』を選択した時、自身は追加で『リード・ステップ』を１つ獲得する。自身または『ダンスパートナー』がペルソナスキルを使用するたびに、もう一方の祝福属性ダメージが17.5%/26.2%/35.0%、クリティカルダメージが17.5%/26.2%/35.0%永続的に上昇する。最大２つまで累積できる。",
      "name_cn": "偕辉",
      "desc_cn": "使用『携手共舞』选择『舞伴』时，自身额外获得舞姿『勇气步伐』。自身及『舞伴』每次释放人格面具技能时，都会使对方的祝福属性伤害永久提升17.5%/26.2%/35.0%、暴击效果永久提升17.5%/26.2%/35.0%，最多可叠加2层。"
    },
    {
      "ascend": "0",
      "autoSelect": "Default",
      "cooldown": 0,
      "level": "3",
      "type": "패시브",
      "name": "찬란한 춤",
      "name_en": "Grand Dance",
      "name_jp": "華麗なる舞",
      "desc": "『가면무도회』 상태로 변신하는 스킬의 쿨타임이 1턴 감소한다.\n춤사위 1중첩마다 자신의 페르소나 스킬 및 HIGHLIGHT의 스킬 대미지가 40% 증가한다.\n『가면무도회』 상태로 변신할 때, 2턴 동안 모든 동료의 공격력이 15.0%/22.5%/30.0%+의식 레벨×10%, 자신의 총대미지 증폭이 3.0%/4.5%/6.0%+의식 레벨×10%, 『댄스 파트너』의 총대미지 증폭이 3.0%/4.5%/6.0%+의식 레벨×3% 증가한다(『댄스 파트너』가 축복 속성이면 해당 효과가 2배로 증가한다).",
      "desc_en": "Reduce the cooldown of transforming into Masquerade mode by 1 turn.\nFor each Step stack Kasumi has, increase Kasumi’s Persona skill and Highlight skill damage by 40%.\nWhen transforming into Masquerade mode, increase all allies’ Attack by 15.0%/22.5%/30.0% + Awareness Level × 10%, Kasumi’s total damage amplification by 3.0%/4.5%/6.0% + Awareness Level × 10%, and her Dance Partner’s total damage amplification by 3.0%/4.5%/6.0% + Awareness Level × 3% (double this last effect if the Dance Partner is a Bless ally). Lasts for 2 turns.",
      "desc_jp": "『マスカレード』状態に変身する際のクールタイムが１ターン短縮される。\n『ステップ』１つごとに、自身のペルソナスキルおよびハイライトのスキルダメージが４０%上昇する。\n『マスカレード』状態に変身した時、２ターンの間、味方全体の攻撃力が15.0%/22.5%/30.0%＋自身の意識レベル×10%、自身の最終ダメージ増幅が3.0%/4.5%/6.0%＋自身の意識レベル×10%、『ダンスパートナー』の最終ダメージ増幅が3.0%/4.5%/6.0%＋自身の意識レベル×3%上昇する（『ダンスパートナー』が祝福属性の場合、この最後の効果が２倍になる）。",
      "name_cn": "盛舞",
      "desc_cn": "变身进入『化装舞会』的冷却时间减少1回合。\n每拥有一层舞姿，自身人格面具技能及HIGHLIGHT的技能伤害提升40%。\n变身进入『化装舞会』状态时，所有同伴的攻击力提升15.0%/22.5%/30.0%+意识等级*10%，\n自身总伤害增幅提升3.0%/4.5%/6.0%+意识等级*10%，『舞伴』总伤害增幅提升3.0%/4.5%/6.0%+意识等级*3%（若『舞伴』为祝福属性则效果翻倍），持续2回合。"
    }
  ]
};
