// Generated from _data/revelation_es.json.
(function attachCatalog(cards, exclusions) {
  const names = {}, subEffects = {}, setEffects = {};
  const catalog = { main: {}, sub: {}, sub_effects: {}, set_effects: {}, filter_exclusions: exclusions };
  for (const [key, card] of Object.entries(cards)) {
    const labels = [key, ...Object.values(card.aliases)];
    for (const label of labels) names[label] = card.name;
    if (card.combos) {
      catalog.main[key] = Object.keys(card.combos);
      const effects = Object.fromEntries(Object.entries(card.combos).map(([sub, text]) =>
        [sub, card.previewCombos?.includes(sub) ? text + ' (Avance de KR/CN)' : text]));
      catalog.set_effects[key] = { ...effects, type: card.types };
      setEffects[key] = effects;
      for (const [lang, alias] of Object.entries(card.aliases)) {
        const localized = setEffects[alias] ??= {};
        for (const sub of Object.keys(card.combos)) {
          localized[cards[sub].aliases[lang] || sub] = effects[sub];
        }
      }
    } else {
      const pieces = { set2: card.set2, set4: card.set4 };
      catalog.sub_effects[key] = { ...pieces, type: card.types };
      for (const label of labels) subEffects[label] = pieces;
      catalog.sub[key] = [];
    }
  }
  for (const [main, subs] of Object.entries(catalog.main)) {
    for (const sub of subs) catalog.sub[sub].push(main);
  }
  window.esRevelationText = {
    names, subEffects, setEffects, catalog, cards,
    formatValue(value) {
      return String(value ?? '').replace(/(\d)\.(?=\d)/g, '$1,').replace(/\s*%/g, '\u00a0%');
    }
  };
})({
  "자아": {
    "name": "Ego",
    "combos": {
      "반성": "Aumenta un 16 % la amplificación del daño de los ataques de seguimiento.",
      "결단": "Cuando el portador consume PE, aumenta su daño un 10 % durante 2 turnos. Se acumula hasta 4 veces."
    },
    "aliases": {
      "cn": "自我",
      "en": "Ego",
      "jp": "自我"
    },
    "types": [
      "미출시"
    ]
  },
  "탄생": {
    "name": "Natividad",
    "combos": {
      "힘": "Si lo equipan Justine y Caroline, su nivel de deseo aumenta un 5 %.",
      "분쟁": "Al comenzar el combate o al inicio de una acción adicional, aumenta el daño crítico de todo el equipo un 10 %. Este efecto es permanente y se acumula hasta 2 veces.",
      "실망": "Por cada elemento con el que el portador inflija daño, aumenta de forma permanente el daño crítico de todo el equipo un 5 %. Los efectos activados por distintos elementos se acumulan."
    },
    "aliases": {
      "cn": "诞生",
      "en": "Nativity",
      "jp": "誕生"
    },
    "types": []
  },
  "돌파": {
    "name": "Perseverancia",
    "combos": {
      "변화": "Por cada enemigo en el campo, aumenta el daño eléctrico un 8 %, hasta un 32 %.",
      "슬픔": "Aumenta el daño continuo un 16 %.",
      "획득": "El Ataque aumenta en función de los PS que falten. La bonificación alcanza su máximo del 40 % cuando al portador le queda un 40 % de sus PS.",
      "기쁨": "Si todos los aliados tienen menos del 10 % de sus PS, aumenta el daño crítico un 20 %. No se acumula."
    },
    "aliases": {
      "cn": "突破",
      "en": "Perseverance",
      "jp": "突破"
    },
    "types": []
  },
  "희망": {
    "name": "Esperanza",
    "combos": {
      "직책": "Si lo equipa un navegante, al otorgar un efecto positivo a los aliados con una habilidad, aumenta la tasa de perforación del objetivo principal un 5 % durante 1 turno.",
      "고집": "Cada vez que una habilidad inflige daño, aumenta el daño de Fuego del portador un 3 % durante 3 turnos. Se acumula hasta 8 veces. Con 8 cargas, también aumenta su probabilidad de crítico un 6 %.",
      "변화": "Aumenta un 12 % el daño contra enemigos derribados. No se acumula.",
      "실망": "Al infligir daño de dos elementos, aumenta el Ataque un 35 % y el daño crítico un 24 %. El daño de HIGHLIGHT también puede activar el efecto de 4 piezas de Decepción."
    },
    "aliases": {
      "cn": "希望",
      "en": "Hope",
      "jp": "希望"
    },
    "types": [],
    "previewCombos": [
      "실망"
    ]
  },
  "창조": {
    "name": "Creación",
    "combos": {
      "화해": "Al comenzar el combate, aumenta un 12 % el daño del aliado con menor Velocidad. No se acumula.",
      "우려": "Con un 100 %, 150 % o 200 % de recuperación de PE, el daño crítico aumenta un 15 %, 30 % o 45 %, respectivamente.",
      "강인": "Al usar una teúrgia, aumenta el Ataque un 30 % y el daño infligido un 25 %."
    },
    "aliases": {
      "cn": "创造",
      "en": "Creation",
      "jp": "創造"
    },
    "types": []
  },
  "깨달음": {
    "name": "Conciencia",
    "combos": {
      "주권": "Al provocar Quemadura, aumenta el daño de Fuego de todos los aliados un 6 % durante 2 turnos.",
      "방해": "Cada impacto contra un enemigo con efectos negativos aumenta el Ataque un 9 % durante 1 turno. Se acumula hasta 3 veces.",
      "진리": "Al atacar a enemigos que sufren dolencias elementales, aumenta el daño infligido un 12 %. Se acumula hasta 2 veces."
    },
    "aliases": {
      "cn": "觉知",
      "en": "Awareness",
      "jp": "知覚"
    },
    "types": []
  },
  "여정": {
    "name": "Salida",
    "combos": {
      "주권": "Al atacar con una habilidad, reduce la Defensa del objetivo principal un 23 % durante 2 turnos.",
      "풍요": "Al atacar a un enemigo, aumenta el daño de todos los aliados un 8 % durante 1 turno.",
      "방해": "Al derrotar a un enemigo, aumenta el Ataque del portador un 30 % durante 3 turnos."
    },
    "aliases": {
      "cn": "启程",
      "en": "Departure",
      "jp": "旅立"
    },
    "types": []
  },
  "성장": {
    "name": "Crecimiento",
    "combos": {
      "화려": "Al activar un ataque de seguimiento, aumenta el daño de Hielo un 10 % durante 2 turnos. Se acumula hasta 3 veces.",
      "변환": "Aumenta el daño crítico de los ataques de seguimiento un 50 %.",
      "힘": "La bonificación de Ataque se puede acumular hasta 5 veces."
    },
    "aliases": {
      "cn": "成长",
      "en": "Growth",
      "jp": "成長"
    },
    "types": []
  },
  "지혜": {
    "name": "Sabiduría",
    "combos": {
      "억압": "Con al menos 5 cargas de Resentment, aumenta el daño físico y la precisión de dolencias un 20 %.",
      "미덕": "Al usar HIGHLIGHT, aumenta el Ataque un 30 % y el daño infligido un 25 %.",
      "환희": "Otorga una bonificación de daño equivalente al 50 % de la precisión de dolencias del portador, hasta un 30 %."
    },
    "aliases": {
      "cn": "智慧",
      "en": "Wisdom",
      "jp": "知恵"
    },
    "types": []
  },
  "전념": {
    "name": "Meditación",
    "combos": {
      "화려": "Aumenta el daño crítico de los ataques de seguimiento un 50 %.",
      "용맹": "Aumenta el daño físico y eléctrico un 12 %. Si solo hay un enemigo, la bonificación aumenta al 24 %.",
      "사랑": "Al asestar un golpe crítico, aumenta el efecto de curación un 28 % durante 2 turnos."
    },
    "aliases": {
      "cn": "专注",
      "en": "Meditation",
      "jp": "集中"
    },
    "types": []
  },
  "신념": {
    "name": "Fe",
    "combos": {
      "사랑": "Por cada 800 PS del portador, aumenta el efecto de curación un 1 %, hasta un 20 %.",
      "평화": "Al otorgar un escudo, aumenta la Defensa del objetivo un 7 % durante 2 turnos. Se acumula hasta 3 veces.",
      "헛수고": "Los aliados infligen un 10 % más de daño a los enemigos con dolencias técnicas. No se acumula."
    },
    "aliases": {
      "cn": "信念",
      "en": "Faith",
      "jp": "信念"
    },
    "types": []
  },
  "신뢰": {
    "name": "Confianza",
    "combos": {
      "풍요": "Al usar una habilidad sobre un aliado, aumenta el daño de todo el equipo un 8 % durante 2 turnos.",
      "힘": "Al comenzar el combate, aumenta el Ataque de los demás aliados un 10 %. Solo se activa una vez.",
      "변환": "Al alcanzar 3 cargas de la bonificación de daño eléctrico, aumenta el daño eléctrico de todos los aliados un 12 %. Solo se activa una vez."
    },
    "aliases": {
      "cn": "信任",
      "en": "Trust",
      "jp": "信頼"
    },
    "types": []
  },
  "조화": {
    "name": "Armonía",
    "combos": {
      "진리": "Al provocar una dolencia elemental, aumenta el daño nuclear de todos los aliados un 5 % durante 2 turnos. La duración de cada carga se cuenta por separado.",
      "힘": "Los aliados del mismo elemento obtienen una bonificación de daño del 10 %. Solo se activa una vez.",
      "승리": "Al activarse la bonificación de la carta de revelación, el objetivo recibe un 12 % más de daño durante 2 turnos."
    },
    "aliases": {
      "cn": "和谐",
      "en": "Harmony",
      "jp": "調和"
    },
    "types": []
  },
  "결심": {
    "name": "Resolución",
    "combos": {
      "미덕": "Al alcanzar 6000, 9000 o 12 000 PS, otorga una bonificación de daño del 10 %, 20 % o 30 %, respectivamente.",
      "직책": "Si lo equipa un navegante, al aplicar un efecto negativo, reduce la Defensa del objetivo principal un 10 % durante 2 turnos.",
      "신중": "Al comenzar el combate, si el portador actúa en tercer o cuarto lugar por su Velocidad, su Ataque aumenta un 24 % o un 30 %, respectivamente."
    },
    "aliases": {
      "cn": "决心",
      "en": "Resolve",
      "jp": "決心"
    },
    "types": []
  },
  "수락": {
    "name": "Aceptación",
    "combos": {
      "평화": "Al recibir un ataque, aumenta la Defensa del portador un 40 % durante 2 turnos.",
      "분쟁": "Por cada enemigo en el campo, aumenta el Ataque un 8 %, hasta un 40 %.",
      "사랑": "Al usar una habilidad de curación, aumenta el Ataque un 25 %."
    },
    "aliases": {
      "cn": "接纳",
      "en": "Acceptance",
      "jp": "受容"
    },
    "types": []
  },
  "자유": {
    "name": "Libertad",
    "combos": {
      "좌절": "Los aliados infligen un 8 % más de daño a los enemigos con efectos negativos. No se acumula.",
      "개선": "Al usar una habilidad, obtiene 1 carga de Glory, hasta un máximo de 2. Al activar una resonancia, consume todas las cargas y aumenta la tasa de perforación un 8 % por cada una.",
      "실망": "Al infligir daño todopoderoso, aumenta el Ataque un 35 % y la probabilidad de crítico un 12 %."
    },
    "aliases": {
      "cn": "自由",
      "en": "Freedom",
      "jp": "自由"
    },
    "types": []
  },
  "진정성": {
    "name": "Integridad",
    "combos": {
      "직책": "Si lo equipa un navegante, por cada aliado del mismo elemento, los PS, el Ataque y la Defensa de todos los aliados aumentan un 2 % adicional.",
      "환희": "Otorga una bonificación de daño equivalente al 80 % de la bonificación de curación del portador, hasta un 30 %.",
      "고집": "Al usar una teúrgia, aumenta el daño de todo el equipo un 10 % durante 3 turnos."
    },
    "aliases": {
      "cn": "真诚",
      "en": "Integrity",
      "jp": "誠実"
    },
    "types": []
  },
  "예리": {
    "name": "Agudeza",
    "combos": {
      "번영": "Aumenta el daño del Ataque Combinado un 10 %. Tras infligir daño con él, aumenta el Ataque de todo el equipo un 15 %.",
      "풍족": "Aumenta el daño del Ataque Combinado un 16 %.",
      "방해": "Durante el combate, aumenta la precisión de dolencias un 20 %. Todos los aliados reciben una bonificación de daño equivalente al 10 % de la precisión de dolencias del portador, hasta un 10 %."
    },
    "aliases": {
      "cn": "敏锐",
      "en": "Acuity",
      "jp": "鋭敏"
    },
    "types": []
  },
  "순수": {
    "name": "Purity",
    "combos": {
      "타락": "Cada habilidad de Persona distinta que use el portador otorga 1 carga de Devotion, que aumenta el Ataque un 10 % durante 2 turnos. Se acumula hasta 3 veces. Con 3 cargas, también aumenta el daño crítico un 12 %. La duración de las cargas de cada habilidad se cuenta por separado.",
      "변화": "Al usar HIGHLIGHT, aumenta el Ataque un 30 % y el daño infligido un 25 %.",
      "번영": "Durante el combate, aumenta el Ataque un 20 %. Al asestar un golpe crítico, todos los aliados obtienen una bonificación de daño del 12 % durante 1 turno."
    },
    "aliases": {
      "cn": "纯粹",
      "en": "Purity",
      "jp": "純粋"
    },
    "types": [
      "미출시"
    ]
  },
  "반성": {
    "name": "Fracaso",
    "set2": "Aumenta el daño de Viento un 10 %.",
    "set4": "Cada impacto aumenta el daño de los ataques de seguimiento del portador un 15 % durante 2 turnos. Se acumula hasta 3 veces.",
    "aliases": {
      "cn": "反思",
      "en": "Failure",
      "jp": "反省"
    },
    "types": [
      "질풍",
      "추가 효과",
      "미출시"
    ]
  },
  "기쁨": {
    "name": "Happiness",
    "set2": "Aumenta el efecto de curación un 9 %.",
    "set4": "Al curar con una habilidad de Persona, aumenta el daño de todos los aliados un 10 % durante 2 turnos.",
    "aliases": {
      "cn": "喜悦",
      "en": "Happiness",
      "jp": "喜悦"
    },
    "types": [
      "치료",
      "버프",
      "미출시"
    ]
  },
  "슬픔": {
    "name": "Pena",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Aumenta el daño infligido un 20 % durante 3 turnos. Al usar HIGHLIGHT, se vuelve a aplicar el efecto.",
    "aliases": {
      "cn": "忧伤",
      "en": "Sorrow",
      "jp": "悲哀"
    },
    "types": [
      "주원"
    ]
  },
  "변화": {
    "name": "Cambio",
    "set2": "Aumenta el daño eléctrico un 10 %.",
    "set4": "Aumenta el Ataque un 25 % durante 2 turnos. Al asestar un golpe crítico, se vuelve a aplicar el efecto.",
    "aliases": {
      "cn": "改变",
      "en": "Change",
      "jp": "変容"
    },
    "types": [
      "전격"
    ]
  },
  "신중": {
    "name": "Prudencia",
    "set2": "Reduce la Velocidad en 3 y aumenta el Ataque un 18 %.",
    "set4": "Aumenta el daño infligido un 16 %.",
    "aliases": {
      "cn": "谨慎",
      "en": "Prudence",
      "jp": "慎重"
    },
    "types": []
  },
  "고집": {
    "name": "Ruina",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Aumenta el Ataque un 25 % durante 3 turnos. Al usar una Teúrgia, se vuelve a aplicar el efecto.",
    "aliases": {
      "cn": "执着",
      "en": "Ruin",
      "jp": "執着"
    },
    "types": []
  },
  "헛수고": {
    "name": "Futilidad",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Aumenta la precisión de dolencias un 30 % durante 2 turnos. Al infligir daño técnico, se vuelve a aplicar el efecto.",
    "aliases": {
      "cn": "徒劳",
      "en": "Futility",
      "jp": "無益"
    },
    "types": [
      "TECHNICAL"
    ]
  },
  "실망": {
    "name": "Decepción",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Al infligir daño con una habilidad de un elemento distinto al de la última habilidad usada, aumenta su daño un 25 %.",
    "aliases": {
      "cn": "失望",
      "en": "Disappointment",
      "jp": "失望"
    },
    "types": [
      "만능"
    ]
  },
  "우려": {
    "name": "Preocupación",
    "set2": "Aumenta la recuperación de PE un 80 %.",
    "set4": "Al entrar en combate, recupera de inmediato un 25 % de la carga de HIGHLIGHT. No se acumula.",
    "aliases": {
      "cn": "忧思",
      "en": "Worry",
      "jp": "心配"
    },
    "types": [
      "HL 25%"
    ]
  },
  "화해": {
    "name": "Reconciliación",
    "set2": "Aumenta la Velocidad en 6.",
    "set4": "Durante el combate, los PS, el Ataque y la Defensa del portador aumentan un 15 %.",
    "aliases": {
      "cn": "和解",
      "en": "Reconcilation",
      "jp": "和解"
    },
    "types": [
      "버프"
    ]
  },
  "진리": {
    "name": "Verdad",
    "set2": "Aumenta el daño nuclear un 10 %.",
    "set4": "Si el enemigo sufre una dolencia elemental, inflige al objetivo principal daño equivalente al 30 % del Ataque.",
    "aliases": {
      "cn": "真谛",
      "en": "Truth",
      "jp": "真理"
    },
    "types": [
      "핵열"
    ]
  },
  "주권": {
    "name": "Control",
    "set2": "Aumenta los PS un 12 %.",
    "set4": "Al atacar con una habilidad, inflige al objetivo principal daño adicional equivalente al 8 % de los PS del portador.",
    "aliases": {
      "cn": "主权",
      "en": "Control",
      "jp": "支配"
    },
    "types": [
      "화염"
    ]
  },
  "방해": {
    "name": "Obstáculo",
    "set2": "Aumenta el daño de Maldición un 10 %.",
    "set4": "Aumenta un 20 % el daño de las habilidades contra enemigos con efectos negativos.",
    "aliases": {
      "cn": "干扰",
      "en": "Hindrance",
      "jp": "妨害"
    },
    "types": [
      "주원"
    ]
  },
  "풍요": {
    "name": "Prosperidad",
    "set2": "Reduce el daño recibido un 8 %.",
    "set4": "Al entrar en combate, recupera de inmediato un 25 % de la carga de HIGHLIGHT. No se acumula.",
    "aliases": {
      "cn": "富足",
      "en": "Prosperity",
      "jp": "豊穣"
    },
    "types": [
      "HL 25%",
      "버프"
    ]
  },
  "화려": {
    "name": "Opulencia",
    "set2": "Aumenta el daño de Hielo un 10 %.",
    "set4": "Aumenta el daño de los ataques de resonancia un 40 %.",
    "aliases": {
      "cn": "奢华",
      "en": "Opulence",
      "jp": "贅沢"
    },
    "types": [
      "빙결",
      "추가 효과"
    ]
  },
  "변환": {
    "name": "Renovación",
    "set2": "Aumenta el daño eléctrico un 10 %.",
    "set4": "Cuando cualquier miembro del equipo usa una habilidad eléctrica, el daño eléctrico del portador aumenta un 9 %. Se acumula hasta 3 veces.",
    "aliases": {
      "cn": "转变",
      "en": "Renewal",
      "jp": "転換"
    },
    "types": [
      "전격"
    ]
  },
  "힘": {
    "name": "Poder",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Cada 6 turnos, aumenta el Ataque del portador un 10 %. Cuentan los turnos de aliados y enemigos. Se acumula hasta 3 veces.",
    "aliases": {
      "cn": "力量",
      "en": "Power",
      "jp": "動力"
    },
    "types": [
      "버프"
    ]
  },
  "억압": {
    "name": "Opresión",
    "set2": "Aumenta el daño físico un 10 %.",
    "set4": "Cada impacto de una habilidad otorga una carga de Resentment, que aumenta el Ataque un 5 % durante 2 turnos. Se acumula hasta 6 veces.",
    "aliases": {
      "cn": "压抑",
      "en": "Oppression",
      "jp": "抑圧"
    },
    "types": [
      "물리"
    ]
  },
  "환희": {
    "name": "Placer",
    "set2": "Aumenta el daño psíquico un 10 %.",
    "set4": "Al infligir daño psíquico, aumenta el Ataque un 15 %. Si hay más de 3 enemigos en el campo, aumenta otro 15 %.",
    "aliases": {
      "cn": "欢愉",
      "en": "Pleasure",
      "jp": "愉楽"
    },
    "types": [
      "염동"
    ]
  },
  "미덕": {
    "name": "Virtud",
    "set2": "Aumenta el daño de Bendición un 10 %.",
    "set4": "Mientras el portador conserve al menos el 50 % de sus PS, sus habilidades de Bendición tienen un 12 % más de probabilidad de crítico.",
    "aliases": {
      "cn": "美德",
      "en": "Virtue",
      "jp": "美徳"
    },
    "types": [
      "축복"
    ]
  },
  "용맹": {
    "name": "Coraje",
    "set2": "Aumenta el daño físico un 10 %.",
    "set4": "Aumenta el daño crítico un 30 % durante 2 turnos. Al asestar un golpe crítico, se vuelve a aplicar el efecto.",
    "aliases": {
      "cn": "英勇",
      "en": "Courage",
      "jp": "勇気"
    },
    "types": [
      "물리",
      "전격"
    ]
  },
  "사랑": {
    "name": "Amor",
    "set2": "Aumenta el efecto de curación un 9 %.",
    "set4": "Al curar a un aliado al que le quede un 50 % de sus PS o menos, el efecto de curación aumenta un 23 %.",
    "aliases": {
      "cn": "爱",
      "en": "Love",
      "jp": "恵愛"
    },
    "types": [
      "치료"
    ]
  },
  "평화": {
    "name": "Paz",
    "set2": "Aumenta la Defensa un 20 %.",
    "set4": "Aumenta la eficacia de los escudos un 18 %.",
    "aliases": {
      "cn": "和平",
      "en": "Peace",
      "jp": "平和"
    },
    "types": [
      "빙결"
    ]
  },
  "승리": {
    "name": "Victoria",
    "set2": "Aumenta el daño de Viento un 10 %.",
    "set4": "Cada ataque tiene una probabilidad fija del 25 % de infligir daño adicional equivalente al 20 % del Ataque del portador.",
    "aliases": {
      "cn": "告捷",
      "en": "Victory",
      "jp": "勝利"
    },
    "types": [
      "질풍",
      "디버프"
    ]
  },
  "직책": {
    "name": "Trabajo",
    "set2": "Aumenta los PS un 12 %.",
    "set4": "Si lo equipa un navegante, aumenta los PS, el Ataque y la Defensa de todos los aliados un 8 %.",
    "aliases": {
      "cn": "职责",
      "en": "Labor",
      "jp": "作業"
    },
    "types": [
      "버프"
    ]
  },
  "분쟁": {
    "name": "Conflicto",
    "set2": "Aumenta el daño de Fuego un 10 %.",
    "set4": "Aumenta el Ataque un 15 %. Si el enemigo es débil al Fuego, aumenta otro 15 %.",
    "aliases": {
      "cn": "争执",
      "en": "Strife",
      "jp": "闘争"
    },
    "types": [
      "화염"
    ]
  },
  "개선": {
    "name": "Triunfo",
    "set2": "Aumenta la probabilidad de crítico un 7,5 %.",
    "set4": "Aumenta el daño de los ataques de resonancia un 40 %.",
    "aliases": {
      "cn": "凯旋",
      "en": "Triumph",
      "jp": "成功"
    },
    "types": [
      "추가 효과"
    ]
  },
  "좌절": {
    "name": "Derrota",
    "set2": "Aumenta la precisión de dolencias un 15 %.",
    "set4": "Aumenta un 20 % el daño de Fuego contra enemigos afectados por dolencias.",
    "aliases": {
      "cn": "挫败",
      "en": "Defeat",
      "jp": "敗北"
    },
    "types": [
      "화염",
      "디버프"
    ]
  },
  "풍족": {
    "name": "Saciedad",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Aumenta el daño infligido un 20 % durante 2 turnos. Al usar una habilidad de seguimiento, se vuelve a aplicar el efecto.",
    "aliases": {
      "cn": "丰饶",
      "en": "Satiety",
      "jp": "潤沢"
    },
    "types": [
      "추가 효과"
    ]
  },
  "번영": {
    "name": "Riqueza",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Aumenta el daño infligido un 16 %. Cuando el portador obtiene 2 puntos de Pulso rapsódico, los demás aliados reciben la mitad de esta bonificación. Puede activarse una vez por combate y acumularse hasta 2 veces.",
    "aliases": {
      "cn": "繁荣",
      "en": "Wealth",
      "jp": "繁栄"
    },
    "types": [
      "버프",
      "미출시"
    ]
  },
  "결단": {
    "name": "Cruelty",
    "set2": "Aumenta el daño infligido un 10 %.",
    "set4": "Aumenta el Ataque un 15 %. Al gastar Pulso rapsódico, el portador obtiene además un 20 % de daño crítico durante 2 turnos.",
    "aliases": {
      "cn": "决绝",
      "en": "Cruelty",
      "jp": "決断"
    },
    "types": [
      "크리티컬 효과",
      "미출시"
    ]
  },
  "획득": {
    "name": "Ganancia",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Al usar una habilidad que consume PS, aumenta el daño infligido un 12 % durante 2 turnos. Se acumula hasta 2 veces.",
    "aliases": {
      "cn": "获得",
      "en": "Gain",
      "jp": "会得"
    },
    "types": []
  },
  "타락": {
    "name": "Debauch",
    "set2": "Aumenta el Ataque un 12 %.",
    "set4": "Aumenta el daño infligido un 12 %. Durante un turno adicional, la bonificación aumenta al 24 %.",
    "aliases": {
      "cn": "沉沦",
      "en": "Debauch",
      "jp": "堕落"
    },
    "types": [
      "미출시"
    ]
  },
  "강인": {
    "name": "Tenacidad",
    "set2": "Aumenta el daño de arma de fuego un 10 %.",
    "set4": "Aumenta el Ataque un 25 % durante 2 turnos. Al asestar un golpe crítico, se vuelve a aplicar el efecto.",
    "aliases": {
      "cn": "坚韧",
      "en": "Strength",
      "jp": "強靭"
    },
    "types": [
      "총격",
      "미출시"
    ]
  }
}, {"effect":{"버프":["탄생","성장","결심"]}});
