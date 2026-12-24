;(function () {
  if (typeof window === 'undefined') return;

  var CHARACTER_NAME = '미쿠';
  var MUSIC_ICON_MAP = {
    H: 'music_HEAVEN.png',
    '고': 'music_고스트룰.png',
    '불': 'music_불장난.png',
    '춘': 'music_춘람.png'
  };
  var MUSIC_NAME_MAP = {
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

  window.MikuCalc = window.MikuCalc || {};
  window.MikuCalc[CHARACTER_NAME] = true;

  function isMikuPage() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      return params.get('name') === CHARACTER_NAME || window.__CHARACTER_DEFAULT === CHARACTER_NAME;
    } catch (_) {
      return window.__CHARACTER_DEFAULT === CHARACTER_NAME;
    }
  }

  function markCharacterData() {
    if (!window.characterData || !window.characterData[CHARACTER_NAME]) return;
    var character = window.characterData[CHARACTER_NAME];
    character.hidePersonaName = true;
  }

  function hidePersonaUi() {
    if (!isMikuPage()) return;
    markCharacterData();

    var personaName = document.querySelector('.persona-name');
    if (personaName) {
      personaName.innerHTML = '';
      personaName.style.display = 'none';
    }

  }

  function getMusicIconUrl(fileName) {
    var base = (typeof BASE_URL !== 'undefined') ? BASE_URL : '';
    return base + '/data/characters/' + CHARACTER_NAME + '/' + fileName;
  }

  function getCurrentLanguage() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var langParam = params.get('lang');
      if (langParam === 'es' || window.location.pathname.startsWith('/es/')) return 'en';
      if (langParam === 'en' || langParam === 'jp' || langParam === 'cn' || langParam === 'kr') return langParam;

      var path = window.location.pathname || '';
      if (path.indexOf('/en/') !== -1) return 'en';
      if (path.indexOf('/jp/') !== -1) return 'jp';
      if (path.indexOf('/cn/') !== -1) return 'cn';
      return 'kr';
    } catch (_) {
      return 'kr';
    }
  }

  function getMusicName(musicKey) {
    var lang = getCurrentLanguage();
    var names = MUSIC_NAME_MAP[lang] || MUSIC_NAME_MAP.kr;
    return names[musicKey] || (MUSIC_NAME_MAP.kr && MUSIC_NAME_MAP.kr[musicKey]) || musicKey;
  }

  function ensureMusicIconStyles() {
    if (document.getElementById('miku-music-operation-style')) return;

    var style = document.createElement('style');
    style.id = 'miku-music-operation-style';
    style.textContent = [
      '.skill-step.miku-music-step {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 3px;',
      '  min-width: 36px;',
      '}',
      '.miku-music-icon {',
      '  width: 18px;',
      '  height: 18px;',
      '  object-fit: contain;',
      '  flex: 0 0 18px;',
      '  vertical-align: middle;',
      '}',
      '.miku-skill-music-table {',
      '  margin: 8px 0;',
      '  border: none;',
      '  border-radius: 0;',
      '  background: rgba(255, 255, 255, 0.025);',
      '  overflow: hidden;',
      '}',
      '.miku-skill-music-row {',
      '  display: grid;',
      '  grid-template-columns: 1fr;',
      '  gap: 4px;',
      '  padding: 7px 10px;',
      '  align-items: start;',
      '}',
      '.miku-skill-music-key {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 5px;',
      '  font-weight: 600;',
      '  color: rgba(255, 255, 255, 0.92);',
      '  white-space: nowrap;',
      '}',
      '.miku-skill-music-val {',
      '  min-width: 0;',
      '  padding-left: 23px;',
      '  line-height: 1.55;',
      '  word-break: keep-all;',
      '}',
      '@media (max-width: 600px) {',
      '  .miku-skill-music-row {',
      '    padding: 7px 8px;',
      '  }',
      '  .miku-skill-music-val {',
      '    padding-left: 23px;',
      '  }',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function renderMusicStep(step, skillNumber, musicKey) {
    var fileName = MUSIC_ICON_MAP[musicKey];
    if (!fileName) return;
    var musicName = getMusicName(musicKey);

    step.textContent = '';
    step.classList.add('miku-music-step', 'tooltip-text');
    step.setAttribute('data-miku-music', musicKey);
    step.setAttribute('data-tooltip', musicName);
    step.setAttribute('aria-label', musicName);
    step.setAttribute('tabindex', '0');
    step.removeAttribute('title');

    var number = document.createElement('span');
    number.className = 'miku-skill-number';
    number.textContent = skillNumber;

    var icon = document.createElement('img');
    icon.className = 'miku-music-icon';
    icon.src = getMusicIconUrl(fileName);
    icon.alt = musicName;
    icon.loading = 'lazy';
    icon.decoding = 'async';

    step.appendChild(number);
    step.appendChild(icon);

    if (typeof window.bindTooltipElement === 'function') {
      window.bindTooltipElement(step);
    } else if (typeof bindTooltipElement === 'function') {
      bindTooltipElement(step);
    }
  }

  var SKILL_MUSIC_FILE_MAP = {
    'Heaven': 'music_HEAVEN.png',
    'Ｈｅａｖｅｎ': 'music_HEAVEN.png',
    '춘람(春嵐)': 'music_춘람.png',
    'Spring Storm': 'music_춘람.png',
    '春嵐': 'music_춘람.png',
    '春岚': 'music_춘람.png',
    '불장난(ヒアソビ)': 'music_불장난.png',
    'Play-With-Fire': 'music_불장난.png',
    'ヒアソビ': 'music_불장난.png',
    '玩火': 'music_불장난.png'
  };

  var SKILL_MUSIC_LINE_RE = /^(?:(?:播放)?『(Heaven|Ｈｅａｖｅｎ|춘람\(春嵐\)|春嵐|春岚|불장난\(ヒアソビ\)|ヒアソビ|玩火)』(?:\s*재생\s*시\s*,\s*|\s*时\s*，\s*|\s*：\s*)|(Heaven|Spring Storm|Play-With-Fire)\s*:\s*)/;

  function splitSkillLines(el) {
    var lines = [];
    var current = [];
    Array.prototype.slice.call(el.childNodes).forEach(function (child) {
      if (child.nodeType === 1 && child.tagName === 'BR') {
        lines.push(current);
        current = [];
      } else if (child.nodeType === 3 && child.nodeValue.indexOf('\n') !== -1) {
        var parts = child.nodeValue.split('\n');
        parts.forEach(function (part, idx) {
          if (part.length > 0) {
            current.push(document.createTextNode(part));
          }
          if (idx < parts.length - 1) {
            lines.push(current);
            current = [];
          }
        });
      } else {
        current.push(child);
      }
    });
    if (current.length) lines.push(current);
    return lines;
  }

  function trimLeadingPrefix(nodes, prefixLen) {
    var remaining = prefixLen;
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (remaining <= 0) {
        out.push(node);
        continue;
      }
      if (node.nodeType === 3) {
        var len = node.nodeValue.length;
        if (len <= remaining) {
          remaining -= len;
        } else {
          node.nodeValue = node.nodeValue.slice(remaining);
          remaining = 0;
          out.push(node);
        }
      } else {
        var textLen = (node.textContent || '').length;
        if (textLen <= remaining) {
          remaining -= textLen;
        } else {
          remaining = 0;
          out.push(node);
        }
      }
    }
    return out;
  }

  function formatSkillMusicTables() {
    if (!isMikuPage()) return;
    ensureMusicIconStyles();

    var targets = [
      document.querySelector('.skills-grid .skill-card[data-skill-type="skill1"] .skill-description'),
      document.querySelector('.skills-grid .skill-card[data-skill-type="skill2"] .skill-description')
    ];

    targets.forEach(function (descEl) {
      if (!descEl || descEl.querySelector('.miku-skill-music-table')) return;

      var lines = splitSkillLines(descEl);
      var parsed = lines.map(function (nodes) {
        var fullText = nodes.map(function (n) { return n.textContent || ''; }).join('');
        var trimmed = fullText.replace(/^\s+/, '');
        var leadingWs = fullText.length - trimmed.length;
        var m = trimmed.match(SKILL_MUSIC_LINE_RE);
        if (!m) return { isMusic: false, nodes: nodes };
        var songName = m[1] || m[2];
        var fileName = SKILL_MUSIC_FILE_MAP[songName];
        if (!fileName) return { isMusic: false, nodes: nodes };
        var valNodes = trimLeadingPrefix(nodes, leadingWs + m[0].length);
        return { isMusic: true, songName: songName, fileName: fileName, valNodes: valNodes };
      });

      if (!parsed.some(function (p) { return p.isMusic; })) return;

      var frag = document.createDocumentFragment();
      var idx = 0;
      while (idx < parsed.length) {
        if (parsed[idx].isMusic) {
          var table = document.createElement('div');
          table.className = 'miku-skill-music-table';
          while (idx < parsed.length && parsed[idx].isMusic) {
            var item = parsed[idx];
            var row = document.createElement('div');
            row.className = 'miku-skill-music-row';

            var keyEl = document.createElement('div');
            keyEl.className = 'miku-skill-music-key';

            var icon = document.createElement('img');
            icon.className = 'miku-music-icon';
            icon.src = getMusicIconUrl(item.fileName);
            icon.alt = item.songName;

            keyEl.appendChild(icon);
            keyEl.appendChild(document.createTextNode(item.songName));

            var valEl = document.createElement('div');
            valEl.className = 'miku-skill-music-val';
            item.valNodes.forEach(function (n) { valEl.appendChild(n); });

            row.appendChild(keyEl);
            row.appendChild(valEl);
            table.appendChild(row);
            idx += 1;
          }
          frag.appendChild(table);
        } else {
          parsed[idx].nodes.forEach(function (n) { frag.appendChild(n); });
          if (idx + 1 < parsed.length && !parsed[idx + 1].isMusic) {
            frag.appendChild(document.createTextNode('\n'));
          }
          idx += 1;
        }
      }

      descEl.innerHTML = '';
      descEl.appendChild(frag);
    });
  }

  function applyMusicIcons() {
    if (!isMikuPage()) return;

    ensureMusicIconStyles();
    formatSkillMusicTables();

    document.querySelectorAll('.operation-settings .skill-step').forEach(function (step) {
      var raw = (step.textContent || '').trim();
      var match = raw.match(/^([1-3])\s*(H|고|불|춘)$/);
      if (!match) return;

      renderMusicStep(step, match[1], match[2]);
    });
  }

  var observerStarted = false;
  var skillsObserverStarted = false;
  function observeOperationRerenders() {
    if (!isMikuPage() || typeof MutationObserver === 'undefined') return;

    if (!observerStarted) {
      var target = document.querySelector('.operation-levels');
      if (target) {
        observerStarted = true;
        var pending = false;
        var observer = new MutationObserver(function () {
          if (pending) return;
          pending = true;
          setTimeout(function () {
            pending = false;
            applyMusicIcons();
          }, 0);
        });
        observer.observe(target, { childList: true, subtree: true });
      } else {
        setTimeout(observeOperationRerenders, 100);
      }
    }

    if (!skillsObserverStarted) {
      var skillsTarget = document.querySelector('.skills-grid');
      if (skillsTarget) {
        skillsObserverStarted = true;
        var skillsPending = false;
        var skillsObserver = new MutationObserver(function () {
          if (skillsPending) return;
          skillsPending = true;
          setTimeout(function () {
            skillsPending = false;
            formatSkillMusicTables();
          }, 0);
        });
        skillsObserver.observe(skillsTarget, { childList: true, subtree: true });
      } else {
        setTimeout(observeOperationRerenders, 100);
      }
    }
  }

  function apply() {
    hidePersonaUi();
    applyMusicIcons();
    observeOperationRerenders();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        hidePersonaUi();
        applyMusicIcons();
      });
    }
    setTimeout(function () {
      hidePersonaUi();
      applyMusicIcons();
      observeOperationRerenders();
    }, 100);
    setTimeout(function () {
      hidePersonaUi();
      applyMusicIcons();
      observeOperationRerenders();
    }, 500);
  }

  markCharacterData();
  window.MikuCalc.apply = apply;
  window.MikuCalc.hidePersonaUi = hidePersonaUi;
  window.MikuCalc.applyMusicIcons = applyMusicIcons;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();
