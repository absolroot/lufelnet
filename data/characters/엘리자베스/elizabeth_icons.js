;(function () {
  if (typeof window === 'undefined') return;

  window.ElizabethIcons = window.ElizabethIcons || {};
  window.ElizabethIcons['엘리자베스'] = true;

  const ELEMENT_ICON_MAP = {
    // Dual & Combined
    '화염빙결': '화염빙결.png',
    '전격질풍': '전격질풍.png',
    '축복주원': '축복주원.png',
    // KR
    '화염': '화염.png',
    '빙결': '빙결.png',
    '전격': '전격.png',
    '질풍': '질풍.png',
    '축복': '축복.png',
    '주원': '주원.png',
    '만능': '만능.png',
    // EN
    'Fire': '화염.png',
    'Ice': '빙결.png',
    'Electric': '전격.png',
    'Wind': '질풍.png',
    'Bless': '축복.png',
    'Curse': '주원.png',
    'Almighty': '만능.png',
    // ES
    'Fuego': '화염.png',
    'Hielo': '빙결.png',
    'Rayo': '전격.png',
    'Viento': '질풍.png',
    'Bendición': '축복.png',
    'Maldición': '주원.png',
    'Omnipotente': '만능.png',
    // JP
    '火炎': '화염.png',
    '氷結': '빙결.png',
    '電撃': '전격.png',
    '疾風': '질풍.png',
    '祝福': '축복.png',
    '呪怨': '주원.png',
    '万能': '만능.png',
    // CN (火炎/祝福/万能 shared with JP)
    '火焰': '화염.png',
    '冰冻': '빙결.png',
    '冰结': '빙결.png',
    '电击': '전격.png',
    '疾风': '질풍.png',
    '诅咒': '주원.png'
  };

  const MATCH_RE = /\b(?:Fire|Ice|Electric|Wind|Bless|Curse|Almighty|Fuego|Hielo|Rayo|Viento|Bendición|Maldición|Omnipotente)\b|(?:화염|빙결|전격|질풍|축복|주원|만능|火炎|火焰|氷結|電撃|疾風|祝福|呪怨|万能|冰冻|冰结|电击|疾风|诅咒)/g;

  function getCharacterName() {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('name') || window.__CHARACTER_DEFAULT || '';
    } catch (_) {
      return window.__CHARACTER_DEFAULT || '';
    }
  }

  function decorateTextNode(textNode, baseUrl) {
    const text = textNode.nodeValue;
    if (!text) return;

    MATCH_RE.lastIndex = 0;
    let match = MATCH_RE.exec(text);
    if (!match) return;

    const frag = document.createDocumentFragment();
    let lastIndex = 0;

    while (match) {
      const label = match[0];
      const iconFile = ELEMENT_ICON_MAP[label];

      if (match.index > lastIndex) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      if (iconFile) {
        const span = document.createElement('span');
        span.className = 'elizabeth-element-label';
        span.style.whiteSpace = 'nowrap';

        const img = document.createElement('img');
        const isCurse = iconFile === '주원.png';
        img.src = `${baseUrl}/assets/img/skill-element/${iconFile}`;
        img.alt = label;
        img.className = 'elizabeth-element-icon';
        img.style.width = isCurse ? '12px' : '14px';
        img.style.height = isCurse ? '12px' : '14px';
        img.style.objectFit = 'contain';
        img.style.verticalAlign = isCurse ? '-1px' : '-2px';
        img.style.marginRight = isCurse ? '3px' : '2px';

        span.appendChild(img);
        span.appendChild(document.createTextNode(label));
        frag.appendChild(span);
      } else {
        frag.appendChild(document.createTextNode(label));
      }

      lastIndex = match.index + label.length;
      match = MATCH_RE.exec(text);
    }

    if (lastIndex < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    if (textNode.parentNode) {
      textNode.parentNode.replaceChild(frag, textNode);
    }
  }

  function applySkillPersonaBadges(baseUrl) {
    const charEncoded = encodeURIComponent('엘리자베스');
    const targets = [
      { type: 'skill2', file: 'heroic_persona.png', alt: 'Heroic Finale Persona' },
      { type: 'skill3', file: 'fae_persona.png', alt: 'Fae Finale Persona' }
    ];

    targets.forEach(({ type, file, alt }) => {
      const card = document.querySelector(`.skills-grid .skill-card[data-skill-type="${type}"]`);
      if (!card) return;
      if (card.querySelector('.elizabeth-skill-persona-badge')) return;

      const iconImg = card.querySelector('.skill-icon');
      if (!iconImg || !iconImg.parentNode) return;

      let wrap = iconImg.closest('.elizabeth-skill-icon-wrap');
      if (!wrap) {
        wrap = document.createElement('span');
        wrap.className = 'elizabeth-skill-icon-wrap';
        iconImg.parentNode.insertBefore(wrap, iconImg);
        wrap.appendChild(iconImg);
      }

      const badge = document.createElement('img');
      badge.src = `${baseUrl}/data/characters/${charEncoded}/${file}`;
      badge.alt = alt;
      badge.className = 'elizabeth-skill-persona-badge';
      wrap.appendChild(badge);
    });
  }

  const OP_FINALE_MAP = {
    '영웅': 'heroic_persona.png',
    'Heroic': 'heroic_persona.png',
    '英雄': 'heroic_persona.png',
    '요정': 'fae_persona.png',
    'Fae': 'fae_persona.png',
    '妖精': 'fae_persona.png'
  };

  const OP_TOKEN_RE = /\b(?:Fire|Ice|Electric|Wind|Bless|Curse|Almighty|Fuego|Hielo|Rayo|Viento|Bendición|Maldición|Omnipotente|Heroic|Fae)\b|(?:화염빙결|전격질풍|축복주원|화염|빙결|전격|질풍|축복|주원|만능|영웅|요정|火炎|火焰|氷結|電撃|疾風|祝福|呪怨|万能|英雄|妖精|冰冻|冰结|电击|疾风|诅咒)/g;

  function decorateOperationTextNode(textNode, baseUrl) {
    const text = textNode.nodeValue;
    if (!text) return;

    OP_TOKEN_RE.lastIndex = 0;
    let match = OP_TOKEN_RE.exec(text);
    if (!match) return;

    const charEncoded = encodeURIComponent('엘리자베스');
    const frag = document.createDocumentFragment();
    let lastIndex = 0;

    while (match) {
      const label = match[0];
      if (match.index > lastIndex) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      const finaleFile = OP_FINALE_MAP[label];
      const iconFile = ELEMENT_ICON_MAP[label];

      if (finaleFile) {
        const wrap = document.createElement('span');
        wrap.className = 'elizabeth-op-finale-wrap';
        wrap.title = label;

        const almightyImg = document.createElement('img');
        almightyImg.src = `${baseUrl}/assets/img/skill-element/${encodeURIComponent('만능.png')}`;
        almightyImg.alt = label;
        almightyImg.className = 'elizabeth-op-icon';

        const personaImg = document.createElement('img');
        personaImg.src = `${baseUrl}/data/characters/${charEncoded}/${finaleFile}`;
        personaImg.alt = '';
        personaImg.className = 'elizabeth-op-persona-badge';

        wrap.appendChild(almightyImg);
        wrap.appendChild(personaImg);
        frag.appendChild(wrap);
      } else if (iconFile) {
        const img = document.createElement('img');
        img.src = `${baseUrl}/assets/img/skill-element/${iconFile}`;
        img.alt = label;
        img.title = label;
        img.className = 'elizabeth-op-icon';
        frag.appendChild(img);
      } else {
        frag.appendChild(document.createTextNode(label));
      }

      lastIndex = match.index + label.length;
      match = OP_TOKEN_RE.exec(text);
    }

    if (lastIndex < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    if (textNode.parentNode) {
      textNode.parentNode.replaceChild(frag, textNode);
    }
  }

  const SKILL1_LINE_RE = /^(?:获得)?(?:「?『)?(화염|빙결|전격|질풍|축복|주원|Fire|Ice|Electric|Wind|Bless|Curse|Fuego|Hielo|Rayo|Viento|Bendición|Maldición|火炎|火焰|氷結|電撃|疾風|祝福|呪怨|冰冻|冰结|电击|疾风|诅咒)(?:\s*원소|元素)?(?:』)?(?:\s*획득)?\s*[:：]\s*/;

  function trimLeadingPrefixInNodes(nodes, prefixLen) {
    let remaining = prefixLen;
    const out = [];
    for (const node of nodes) {
      if (remaining <= 0) {
        out.push(node);
        continue;
      }
      if (node.nodeType === Node.TEXT_NODE) {
        const len = node.nodeValue.length;
        if (len <= remaining) {
          remaining -= len;
        } else {
          node.nodeValue = node.nodeValue.slice(remaining);
          remaining = 0;
          out.push(node);
        }
      } else {
        const textLen = (node.textContent || '').length;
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

  function trimTrailingBracketInNodes(nodes) {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.nodeValue.trimEnd().endsWith('」')) {
          node.nodeValue = node.nodeValue.replace(/」\s*$/, '');
        }
        break;
      }
      if ((node.textContent || '').trim()) break;
    }
  }

  function formatSkill1ElementTable(baseUrl) {
    const descEl = document.querySelector('.skills-grid .skill-card[data-skill-type="skill1"] .skill-description');
    if (!descEl || descEl.querySelector('.elizabeth-skill1-table')) return;

    const lines = [];
    let current = [];
    Array.from(descEl.childNodes).forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE && child.tagName === 'BR') {
        lines.push(current);
        current = [];
      } else if (child.nodeType === Node.TEXT_NODE && child.nodeValue.includes('\n')) {
        const parts = child.nodeValue.split('\n');
        parts.forEach((part, idx) => {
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

    const parsed = lines.map((nodes) => {
      const fullText = nodes.map((n) => n.textContent || '').join('');
      const trimmed = fullText.trimStart();
      const leadingWs = fullText.length - trimmed.length;
      const m = trimmed.match(SKILL1_LINE_RE);
      if (!m) return { isElement: false, nodes };
      const label = m[1];
      const iconFile = ELEMENT_ICON_MAP[label];
      if (!iconFile) return { isElement: false, nodes };
      const wasJpQuoted = trimmed.startsWith('「『');
      const valNodes = trimLeadingPrefixInNodes(nodes, leadingWs + m[0].length);
      if (wasJpQuoted) trimTrailingBracketInNodes(valNodes);
      return { isElement: true, label, iconFile, valNodes };
    });

    if (!parsed.some((p) => p.isElement)) return;

    const frag = document.createDocumentFragment();
    let idx = 0;
    while (idx < parsed.length) {
      if (parsed[idx].isElement) {
        const table = document.createElement('div');
        table.className = 'elizabeth-skill1-table';
        while (idx < parsed.length && parsed[idx].isElement) {
          const item = parsed[idx];
          const row = document.createElement('div');
          row.className = 'elizabeth-skill1-row';

          const keyEl = document.createElement('div');
          keyEl.className = 'elizabeth-skill1-key';
          const img = document.createElement('img');
          const isCurse = item.iconFile === '주원.png';
          img.src = `${baseUrl}/assets/img/skill-element/${item.iconFile}`;
          img.alt = item.label;
          img.className = 'elizabeth-element-icon';
          img.style.width = isCurse ? '12px' : '14px';
          img.style.height = isCurse ? '12px' : '14px';
          img.style.objectFit = 'contain';
          img.style.verticalAlign = isCurse ? '-1px' : '-2px';
          img.style.marginRight = isCurse ? '4px' : '3px';
          keyEl.appendChild(img);
          keyEl.appendChild(document.createTextNode(item.label));

          const valEl = document.createElement('div');
          valEl.className = 'elizabeth-skill1-val';
          item.valNodes.forEach((n) => valEl.appendChild(n));

          row.appendChild(keyEl);
          row.appendChild(valEl);
          table.appendChild(row);
          idx += 1;
        }
        frag.appendChild(table);
      } else {
        parsed[idx].nodes.forEach((n) => frag.appendChild(n));
        if (idx + 1 < parsed.length && !parsed[idx + 1].isElement) {
          frag.appendChild(document.createTextNode('\n'));
        }
        idx += 1;
      }
    }

    descEl.innerHTML = '';
    descEl.appendChild(frag);
  }

  function applyElizabethIcons() {
    try {
      if (getCharacterName() !== '엘리자베스') return;

      const baseUrl = (typeof window.BASE_URL !== 'undefined') ? window.BASE_URL : '';
      applySkillPersonaBadges(baseUrl);
      formatSkill1ElementTable(baseUrl);
      const descElements = document.querySelectorAll('.skills-grid .skill-description, .ritual-description, .operation-notes');
      if (descElements && descElements.length) {
        descElements.forEach((descEl) => {
          const walker = document.createTreeWalker(
            descEl,
            NodeFilter.SHOW_TEXT,
            {
              acceptNode(node) {
                const parent = node.parentElement;
                if (!parent) return NodeFilter.FILTER_REJECT;
                if (parent.closest('.elizabeth-element-label, .elizabeth-skill1-key, .tooltip-content')) {
                  return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
              }
            }
          );

          const nodes = [];
          let current;
          while ((current = walker.nextNode())) {
            nodes.push(current);
          }

          nodes.forEach((node) => decorateTextNode(node, baseUrl));
        });
      }

      const opSequences = document.querySelectorAll('.operation-levels .skill-sequence');
      if (opSequences && opSequences.length) {
        opSequences.forEach((seqEl) => {
          seqEl.classList.add('elizabeth-op-grid');

          const row = seqEl.closest('.operation-row');
          if (row) row.classList.add('elizabeth-op-row');

          const steps = Array.from(seqEl.querySelectorAll('.skill-step'));

          if (!seqEl.dataset.elizabethCellsWrapped) {
            seqEl.dataset.elizabethCellsWrapped = 'true';
            const children = Array.from(seqEl.children);
            const frag = document.createDocumentFragment();
            let i = 0;
            while (i < children.length) {
              const node = children[i];
              if (node.classList && node.classList.contains('skill-step')) {
                const cell = document.createElement('div');
                cell.className = 'elizabeth-op-cell';
                cell.appendChild(node);
                const next = children[i + 1];
                if (next && next.classList && next.classList.contains('skill-arrow')) {
                  cell.appendChild(next);
                  i += 2;
                } else {
                  i += 1;
                }
                frag.appendChild(cell);
              } else {
                i += 1;
              }
            }
            seqEl.innerHTML = '';
            seqEl.appendChild(frag);
          }

          steps.forEach((stepEl) => {
            const walker = document.createTreeWalker(
              stepEl,
              NodeFilter.SHOW_TEXT,
              {
                acceptNode(node) {
                  const parent = node.parentElement;
                  if (!parent) return NodeFilter.FILTER_REJECT;
                  if (parent.closest('.elizabeth-op-finale-wrap, .elizabeth-element-label')) {
                    return NodeFilter.FILTER_REJECT;
                  }
                  return NodeFilter.FILTER_ACCEPT;
                }
              }
            );

            const nodes = [];
            let current;
            while ((current = walker.nextNode())) {
              nodes.push(current);
            }

            nodes.forEach((node) => decorateOperationTextNode(node, baseUrl));
          });
        });
      }
    } catch (e) {
      console.warn('[elizabeth_icons] applyElizabethIcons error', e);
    }
  }

  function initElizabethBGM() {
    if (getCharacterName() !== '엘리자베스') return;
    if (document.querySelector('.elizabeth-music-btn-container')) return;

    const BASE = (typeof window.BASE_URL !== 'undefined') ? window.BASE_URL : '';

    const BGM_PLAYLIST = [
      `${BASE}/assets/music/Elizabeth_login.m4a`,
    ];

    const ICON_ON = `${BASE}/assets/img/music/btn_music_on.png`;
    const ICON_OFF = `${BASE}/assets/img/music/btn_music_off.png`;

    const nameRow2 = document.querySelector('.name-row2');
    if (!nameRow2 || BGM_PLAYLIST.length === 0) return;

    const audio = new Audio();
    audio.volume = 1;
    let currentTrackIndex = 0;
    let isPlaying = false;

    // 초기 음원 설정 (자동 재생하지 않음)
    audio.src = BGM_PLAYLIST[0];

    const musicBtnContainer = document.createElement('div');
    musicBtnContainer.className = 'elizabeth-music-btn-container';
    musicBtnContainer.style.cssText = `
      display: inline-flex;
      align-items: center;
      margin-left: 0px;
      cursor: pointer;
      vertical-align: middle;
    `;

    const musicIcon = document.createElement('img');
    musicIcon.src = ICON_OFF;
    musicIcon.alt = 'BGM Toggle';
    musicIcon.style.cssText = `
      width: 24px;
      height: 24px;
      object-fit: contain;
      transition: transform 0.1s ease;
    `;

    musicBtnContainer.onmouseenter = () => { musicIcon.style.transform = 'scale(1.1)'; };
    musicBtnContainer.onmouseleave = () => { musicIcon.style.transform = 'scale(1.0)'; };

    musicBtnContainer.appendChild(musicIcon);
    nameRow2.appendChild(musicBtnContainer);

    function updateIconState() {
      musicIcon.src = isPlaying ? ICON_ON : ICON_OFF;
    }

    function loadAndPlayTrack(index) {
      if (index >= BGM_PLAYLIST.length) index = 0;
      currentTrackIndex = index;

      audio.src = BGM_PLAYLIST[currentTrackIndex];
      audio.load();

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.then(() => {
          isPlaying = true;
          updateIconState();
        }).catch((error) => {
          console.warn('Playback failed or blocked:', error);
          isPlaying = false;
          updateIconState();
        });
      }
    }

    audio.addEventListener('ended', () => {
      loadAndPlayTrack(currentTrackIndex + 1);
    });

    musicBtnContainer.addEventListener('click', (e) => {
      e.stopPropagation();

      if (isPlaying) {
        audio.pause();
        isPlaying = false;
      } else {
        if (!audio.src || audio.src === '') {
          loadAndPlayTrack(currentTrackIndex);
        } else {
          const playPromise = audio.play();
          if (playPromise !== undefined) {
            playPromise.then(() => {
              isPlaying = true;
              updateIconState();
            }).catch(() => {
              loadAndPlayTrack(currentTrackIndex);
            });
          }
        }
      }
      updateIconState();
    });
  }

  window.applyElizabethIcons = applyElizabethIcons;

  function initElizabethPageExtras() {
    applyElizabethIcons();
    initElizabethBGM();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initElizabethPageExtras, { once: true });
  } else {
    initElizabethPageExtras();
  }
})();
