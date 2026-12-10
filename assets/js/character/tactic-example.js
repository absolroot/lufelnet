(() => {
  const anchor = document.getElementById('character-tactic-parties');
  if (!anchor) return;

  const section = anchor.querySelector('section');
  const params = new URLSearchParams(location.search);
  const name = window.__CHARACTER_DEFAULT || params.get('name');
  if (!name) return;

  const dataLanguage = window.LanguageRouter?.getCurrentLanguage?.() || anchor.dataset.language;
  const lang = window.__LUFEL_SPANISH_PAGE__ ? 'es' : dataLanguage;
  const libraryPath = '/' + lang + '/tactic/library/';
  section.querySelector('[data-tactic-library-link]').href = libraryPath;
  const defaultGroup = ['kr', 'cn', 'tw'].includes(dataLanguage) ? 'kr-cn-tw' : 'global';
  const spoilerState = window.SpoilerState;
  const groupButtons = [...section.querySelectorAll('[data-tactic-group]')];
  const ritualButtons = [...section.querySelectorAll('[data-tactic-ritual]')];
  const frequencyFilter = section.querySelector('[data-tactic-frequency-filter]');
  const frequencyButtons = [...frequencyFilter.querySelectorAll('[data-tactic-frequency]')];
  const sample = section.querySelector('[data-tactic-party-sample]');
  const status = section.querySelector('[data-tactic-party-status]');
  const results = section.querySelector('[data-tactic-party-results]');
  const examples = section.querySelector('[data-tactic-party-examples]');
  const teammateRows = [...section.querySelectorAll('[data-tactic-party-row]')].map(row => ({
    row, list: row.querySelector('ul')
  }));
  const assets = new Map();
  let activeGroup;
  let selection;
  let selectedRitual = 'all';
  let selectedFrequency = 'all';
  let activeEntry;
  let activeGroupUnavailable = false;
  let releasedNames;
  let releaseRosterRequest;
  const locale = { kr: 'ko', cn: 'zh-CN', en: 'en', jp: 'ja', es: 'es' }[lang];
  const numberFormat = new Intl.NumberFormat(locale);
  const percentFormat = new Intl.NumberFormat(locale, { style: 'percent' });
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });

  function labelFor(key) {
    return window.getLocalizedCharacterName?.(key) || key;
  }

  function libraryUrl(teammate) {
    const query = new URLSearchParams({ char: teammate ? [name, teammate].join(',') : name, region: activeGroup });
    if (selectedRitual !== 'all') {
      query.set('ritual', selectedRitual);
      query.set('ritualChar', name);
    }
    return libraryPath + '?' + query;
  }

  function element(tag, className, content) {
    const node = document.createElement(tag);
    node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function appendSpoilerBadge(node) {
    const badge = element('span', 'tactic-party-spoiler-badge', 'SPOILER');
    badge.setAttribute('aria-hidden', 'true');
    node.append(badge);
  }

  function isSpoiler(member) {
    return defaultGroup === 'global' && activeGroup === 'kr-cn-tw' &&
      !spoilerState?.get() && member.name !== name &&
      !releasedNames?.has(member.name);
  }

  function loadReleaseRoster() {
    if (!releaseRosterRequest) {
      releaseRosterRequest = Promise.resolve(window.CharacterDataUtils?.prepareCharacterData({ lang: dataLanguage }))
        .then(roster => {
          releasedNames = new Set(roster?.originalLangCharacterList || []);
          if (!releasedNames.size) releaseRosterRequest = null;
        }).catch(() => { releaseRosterRequest = null; });
    }
    return releaseRosterRequest;
  }

  function portrait(member, { decorative = false, lazy = false } = {}) {
    const span = element('span', 'tactic-party-portrait');
    const image = document.createElement('img');
    if (lazy) image.loading = 'lazy';
    image.src = (window.BASE_URL || '') + '/assets/img/tier/' + encodeURIComponent(member.name) + '.webp';
    image.alt = '';
    image.width = 40;
    image.height = 40;
    image.decoding = 'async';
    if (!decorative && member.name === name) {
      span.classList.add('is-current');
    }
    span.append(image);
    if (member.ritual > 0) {
      const ritual = document.createElement('img');
      ritual.className = 'tactic-party-ritual';
      if (lazy) ritual.loading = 'lazy';
      ritual.src = (window.BASE_URL || '') + '/assets/img/ritual/num' + member.ritual + '.png';
      ritual.alt = anchor.dataset.ritual.replace('{count}', member.ritual);
      span.append(ritual);
    }
    return span;
  }

  function renderTeammate(member, sampleSize) {
    const item = document.createElement('li');
    const link = element('a', 'tactic-party-teammate');
    const share = member.count / sampleSize;
    const count = anchor.dataset.count.replace('{count}', numberFormat.format(member.count));
    const label = labelFor(member.name);
    const percent = percentFormat.format(share);
    const showLabel = () => {
      link.title = count;
      link.setAttribute('aria-label', [label, percent, count].join(', '));
      nameLabel.removeAttribute('aria-hidden');
    };
    const nameLabel = element('strong', 'tactic-party-teammate-name', label);
    link.href = libraryUrl(member.name);
    if (isSpoiler(member)) {
      link.classList.add('spoiler');
      link.setAttribute('aria-label', anchor.dataset.revealLabel);
      nameLabel.setAttribute('aria-hidden', 'true');
      const reveal = () => {
        link.classList.remove('spoiler');
        showLabel();
      };
      appendSpoilerBadge(link);
      link.addEventListener('click', event => {
        if (!link.classList.contains('spoiler')) return;
        event.preventDefault();
        event.stopPropagation();
        reveal();
      });
    } else showLabel();
    const track = element('span', 'tactic-party-bar');
    track.setAttribute('aria-hidden', 'true');
    track.style.setProperty('--tactic-party-share', (share * 100) + '%');
    track.append(element('span', 'tactic-party-bar-fill'));
    link.append(portrait(member, { decorative: true }), nameLabel, track,
      element('span', 'tactic-party-percent', percent));
    item.append(link);
    return item;
  }

  function renderExample(example, index) {
    const item = document.createElement('li');
    const card = element('div', 'tactic-party-example');
    const link = element('a', 'tactic-party-example-link');
    link.href = libraryUrl();
    const dateValue = new Date(example.date);
    const date = element('time', 'tactic-party-example-date');
    if (!Number.isNaN(dateValue.getTime())) {
      date.textContent = dateFormat.format(dateValue);
      date.dateTime = example.date;
    }
    link.append(date);
    const lineup = element('span', 'tactic-party-lineup');
    lineup.append(...example.party.map(member => {
      const label = labelFor(member.name);
      const slot = element('a', 'tactic-party-lineup-member');
      slot.href = link.href;
      slot.tabIndex = -1;
      slot.append(portrait(member, { lazy: index >= 3 }), element('span', 'tactic-party-lineup-name', label));
      const reveal = () => {
        slot.classList.remove('spoiler');
        slot.removeAttribute('aria-label');
        slot.title = label;
        for (const child of slot.children) {
          if (!child.classList.contains('tactic-party-spoiler-badge')) child.removeAttribute('aria-hidden');
        }
        if (member.name === name) slot.setAttribute('aria-current', 'true');
      };
      if (isSpoiler(member)) {
        slot.classList.add('spoiler');
        slot.tabIndex = 0;
        slot.setAttribute('aria-label', anchor.dataset.revealLabel);
        for (const child of slot.children) child.setAttribute('aria-hidden', 'true');
        appendSpoilerBadge(slot);
        slot.addEventListener('click', event => {
          if (!slot.classList.contains('spoiler')) return;
          event.preventDefault();
          event.stopPropagation();
          reveal();
        });
      } else reveal();
      return slot;
    }));
    card.append(link, lineup);
    item.append(card);
    return item;
  }

  function fetchGroup(group) {
    const asset = group;
    if (!assets.has(asset)) {
      const load = url => fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(5000) })
        .then(response => {
          if (!response.ok) throw new Error('Tactic party assets unavailable');
          return response.json();
        });
      const fallback = () => load(anchor.getAttribute('data-fallback-' + asset));
      const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
      // A release snapshot preserves the feature if the separate static host is not yet deployed.
      const request = (local ? fallback() : load(anchor.dataset.source + asset + '.json').catch(fallback)).catch(error => {
        assets.delete(asset);
        throw error;
      });
      assets.set(asset, request);
    }
    return assets.get(asset);
  }

  async function readGroupEntry(group) {
    const [{ characters }] = await Promise.all([fetchGroup(group),
      group === 'kr-cn-tw' && defaultGroup === 'global' ? loadReleaseRoster() : null]);
    return Object.hasOwn(characters || {}, name) ? characters[name] : null;
  }

  function showGroup(group, entry, unavailable = false) {
    activeGroup = group;
    activeGroupUnavailable = unavailable;
    for (const button of groupButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.tacticGroup === group));
    }

    activeEntry = entry;
    renderSelection();
  }

  function emptyMessage() {
    if (activeGroupUnavailable) return anchor.dataset.unavailable;
    if (activeEntry?.posts) return anchor.dataset.emptyRitual;
    const group = groupButtons.find(button => button.dataset.tacticGroup === activeGroup);
    return anchor.dataset.empty.replace('{group}', group.textContent.trim());
  }

  function renderTeammates(entry) {
    for (const { row, list } of teammateRows) {
      const role = row.dataset.tacticPartyRow;
      const byRole = entry?.teammatesByRole;
      const members = (byRole ? byRole[role] : !role && entry?.teammates) || [];
      row.hidden = !members.length;
      list.replaceChildren(...members.map(member => renderTeammate(member, entry.posts)));
      if (members.length) window.stageCharacterPartyMembers?.(list, '.tactic-party-teammate');
    }
  }

  function selectedEntry() {
    return selectedRitual === 'all' ? activeEntry : activeEntry?.byRitual?.[selectedRitual];
  }

  function renderFrequency(entry) {
    const canSelect = Boolean(entry?.posts && (entry.recent || entry.posts <= 10));
    const useRecent = canSelect && selectedFrequency === 'recent';
    const summary = useRecent ? entry.recent || entry : entry;
    frequencyFilter.hidden = !canSelect;
    for (const button of frequencyButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.tacticFrequency === (useRecent ? 'recent' : 'all')));
    }
    if (summary?.posts) {
      const total = numberFormat.format(summary.posts);
      sample.textContent = anchor.dataset.count.replace('{count}', total);
      sample.title = anchor.dataset.sample.replace('{count}', total);
    }
    renderTeammates(summary);
  }

  function renderSelection() {
    for (const button of ritualButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.tacticRitual === selectedRitual));
    }
    const entry = selectedEntry();
    const hasPosts = Boolean(entry?.posts);
    results.hidden = !hasPosts;
    status.hidden = hasPosts;
    status.textContent = hasPosts ? '' : emptyMessage();
    renderFrequency(hasPosts ? entry : null);
    if (!hasPosts) {
      examples.replaceChildren();
      return;
    }
    examples.replaceChildren(...entry.examples.map(renderExample));
    examples.hidden = !entry.examples.length;
    examples.querySelectorAll('.tactic-party-lineup').forEach(lineup =>
      window.stageCharacterPartyMembers?.(lineup, '.tactic-party-lineup-member'));
  }

  async function selectGroup(group, { allowFallback = false } = {}) {
    const request = { group, allowFallback };
    selection = request;
    section.setAttribute('aria-busy', 'true');
    if (!section.hidden) {
      if (results.hidden) {
        status.textContent = anchor.dataset.loading;
      } else {
        sample.textContent = anchor.dataset.loading;
        sample.removeAttribute('title');
      }
    }
    try {
      let unavailable = false;
      const entry = await readGroupEntry(group).catch(() => {
        unavailable = true;
        return null;
      });
      if (selection !== request) return;
      if (allowFallback && !entry?.posts) {
        const otherGroup = group === 'global' ? 'kr-cn-tw' : 'global';
        const otherEntry = await readGroupEntry(otherGroup).catch(() => null);
        if (selection !== request) return;
        if (otherEntry?.posts) {
          request.group = otherGroup;
          showGroup(otherGroup, otherEntry);
          return;
        }
      }
      showGroup(group, entry, unavailable);
    } catch {
      if (selection === request) showGroup(request.group, null, true);
    } finally {
      if (selection === request) {
        section.removeAttribute('aria-busy');
        const isFirstRender = section.hidden;
        section.hidden = false;
        if (isFirstRender && location.hash === '#character-tactic-parties') {
          requestAnimationFrame(() => anchor.scrollIntoView());
        }
      }
    }
  }

  function observeTeammateEntrance() {
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    if (!motion.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;
    const threshold = 0.25;
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting, boundingClientRect, intersectionRatio } of entries) {
        if (!isIntersecting || !boundingClientRect.height || intersectionRatio < threshold) continue;
        observer.unobserve(target);
        target.classList.remove('tactic-party-bars-pending');
        if (!motion.matches) continue;

        target.querySelectorAll('.tactic-party-bar-fill').forEach((bar, index) => {
          bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
            duration: 360,
            delay: index * 35,
            easing: 'cubic-bezier(0.333333, 0.666667, 0.666667, 1)',
            fill: 'backwards'
          });
        });
      }
    }, { threshold });
    for (const { list } of teammateRows) {
      list.classList.add('tactic-party-bars-pending');
      observer.observe(list);
    }
  }

  observeTeammateEntrance();

  if (defaultGroup === 'global') {
    spoilerState?.subscribe(({ enabled }) => {
      if (!enabled && activeGroup === 'kr-cn-tw') {
        activeEntry = null;
        results.hidden = true;
        status.hidden = false;
        status.textContent = anchor.dataset.loading;
        examples.replaceChildren();
        renderTeammates(null);
      }
      if (selection && (selection.group === 'kr-cn-tw' || section.hidden)) {
        selectGroup(selection.group, { allowFallback: !activeGroup && selection.allowFallback });
      }
    });
  }

  for (const button of groupButtons) {
    button.addEventListener('click', () => selectGroup(button.dataset.tacticGroup));
  }

  for (const button of ritualButtons) {
    button.addEventListener('click', () => {
      selectedRitual = button.dataset.tacticRitual;
      if (activeEntry || !section.hasAttribute('aria-busy')) renderSelection();
    });
  }

  for (const button of frequencyButtons) {
    button.addEventListener('click', () => {
      if (section.hasAttribute('aria-busy')) return;
      selectedFrequency = button.dataset.tacticFrequency;
      renderFrequency(selectedEntry());
    });
  }

  if (!('IntersectionObserver' in window) || location.hash === '#character-tactic-parties') {
    selectGroup(defaultGroup, { allowFallback: true });
    return;
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    selectGroup(defaultGroup, { allowFallback: true });
  }, { rootMargin: '240px 0px' });
  observer.observe(document.getElementById('character-party-area') || anchor);
})();

