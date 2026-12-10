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
  const slug = window.__CHARACTER_SLUG_MAP?.[name]?.slug;
  const groupButtons = [...section.querySelectorAll('[data-tactic-group]')];
  const ritualButtons = [...section.querySelectorAll('[data-tactic-ritual]')];
  const frequencyFilter = section.querySelector('[data-tactic-frequency-filter]');
  const frequencyButtons = [...frequencyFilter.querySelectorAll('[data-tactic-frequency]')];
  const sample = section.querySelector('[data-tactic-party-sample]');
  const status = section.querySelector('[data-tactic-party-status]');
  const revealButton = section.querySelector('[data-tactic-party-reveal]');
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
  let spoilersRevealed = false;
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

  function portrait(member, { decorative = false, lazy = false } = {}) {
    if (member.spoiler) {
      const masked = element('span', 'tactic-party-portrait tactic-party-portrait-masked');
      if (decorative) masked.setAttribute('aria-hidden', 'true');
      else masked.append(element('span', 'tactic-party-spoiler-badge', 'SPOILER'));
      return masked;
    }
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
    const link = element(member.spoiler ? 'span' : 'a', 'tactic-party-teammate');
    const share = member.count / sampleSize;
    const count = anchor.dataset.count.replace('{count}', numberFormat.format(member.count));
    const label = member.spoiler ? 'SPOILER' : labelFor(member.name);
    const percent = percentFormat.format(share);
    link.title = count;
    if (!member.spoiler) {
      link.href = libraryUrl(member.name);
      link.setAttribute('aria-label', [label, percent, count].join(', '));
    }
    const track = element('span', 'tactic-party-bar');
    track.setAttribute('aria-hidden', 'true');
    track.style.setProperty('--tactic-party-share', (share * 100) + '%');
    track.append(element('span', 'tactic-party-bar-fill'));
    link.append(
      portrait(member, { decorative: true }),
      element('strong', 'tactic-party-teammate-name', label),
      track,
      element('span', 'tactic-party-percent', percent)
    );
    item.append(link);
    return item;
  }

  function renderExample(example, index) {
    const item = document.createElement('li');
    const link = element('a', 'tactic-party-example');
    link.href = libraryUrl();
    const dateValue = new Date(example.date);
    const date = element('time', 'tactic-party-example-date');
    if (!Number.isNaN(dateValue.getTime())) {
      date.textContent = dateFormat.format(dateValue);
      date.dateTime = example.date;
    }
    const lineup = element('span', 'tactic-party-lineup');
    lineup.append(...example.party.map(member => {
      const slot = element('span', 'tactic-party-lineup-member');
      slot.append(portrait(member, { lazy: index >= 3 }));
      if (!member.spoiler) {
        const label = labelFor(member.name);
        slot.title = label;
        if (member.name === name) slot.setAttribute('aria-current', 'true');
        slot.append(element('span', 'tactic-party-lineup-name', label));
      }
      return slot;
    }));
    link.append(date, lineup);
    item.append(link);
    return item;
  }

  function fetchGroup(group) {
    const asset = group === 'kr-cn-tw' && defaultGroup === 'global' && !spoilerState?.get() && !spoilersRevealed
      ? 'kr-cn-tw-spoiler-free' : group;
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
    const { characters, maskedCharacters } = await fetchGroup(group);
    if (Object.hasOwn(maskedCharacters || {}, slug)) return maskedCharacters[slug];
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
    revealButton.hidden = !entry?.posts || !(
      entry.examples.some(example => example.party.some(member => member.spoiler)) ||
      Object.values(summary.teammatesByRole || {}).some(members => members.some(member => member.spoiler))
    );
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
  }

  async function selectGroup(group, { allowFallback = false } = {}) {
    const request = { group, allowFallback };
    selection = request;
    revealButton.hidden = true;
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
      spoilersRevealed = false;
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

  revealButton.addEventListener('click', () => {
    spoilersRevealed = true;
    selectGroup(activeGroup);
  });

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

