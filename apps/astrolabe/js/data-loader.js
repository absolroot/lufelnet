// Astrolabe Data Loader
const AstrolabeDataLoader = (function() {
  const regions = new Map();
  const imageRequests = new Map();

  function loadData(region, priority = 'auto') {
    const existing = regions.get(region);
    if (existing && Date.now() < existing.expires) return existing.request;
    const entry = { expires: Infinity };
    entry.request = fetch(AstrolabeConfig.getDataUrl(region), { cache: 'no-cache', priority })
      .then(response => {
        if (!response.ok) throw new Error(`Failed to load data: ${response.status}`);
        return response.json();
      }).then(data => {
        entry.expires = Date.now() + 60000;
        return data;
      }).catch(error => {
        regions.delete(region);
        throw error;
      });
    regions.set(region, entry);
    return entry.request;
  }

  function parseRegionLocalToUTC(tsStr, region) {
    const base = AstrolabeConfig.REGION_BASE_UTC[region] ?? 9;
    const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})\s+([0-9]{2}):([0-9]{2}):([0-9]{2})$/.exec(tsStr.trim());
    if (!m) return null;
    const y = parseInt(m[1], 10), mo = parseInt(m[2], 10) - 1, d = parseInt(m[3], 10);
    const hh = parseInt(m[4], 10), mm = parseInt(m[5], 10), ss = parseInt(m[6], 10);
    const millis = Date.UTC(y, mo, d, hh - base, mm, ss);
    return new Date(millis);
  }

  function getNodes(data, region) {
    const nodes = data?.data?.nodes || {};
    if (AstrolabeI18n.getLang() !== 'es') return nodes;
    const dictionary = window.I18N_PAGE_ASTROLABE_ES.nodeText;
    const source = { kr: 'KO', jp: 'JA', en: 'EN', sea: 'EN', cn: 'ZH', tw: 'ZH' }[region];
    const translate = text => text && (dictionary[text] || (source ? text + ' (' + source + ')' : text));
    const translateNames = items => (items || []).map(item => ({ ...item, name: translate(item.name) }));
    return Object.fromEntries(Object.entries(nodes).map(([id, node]) => [id, {
      ...node,
      name: translate(node.name),
      enemy: translateNames(node.enemy),
      award: translateNames(node.award),
      affix: (node.affix || []).map(item => ({ ...item, name: translate(item.name), desc: translate(item.desc) }))
    }]));
  }

  function getEndTime(data, region) {
    const endStr = data?.data?.endTime;
    return endStr ? parseRegionLocalToUTC(endStr, region) : null;
  }

  function getStartTime(data, region) {
    const startStr = data?.data?.startTime;
    return startStr ? parseRegionLocalToUTC(startStr, region) : null;
  }

  function loadImage(name, priority) {
    let pending = imageRequests.get(name);
    if (pending) {
      if (priority === 'high') pending.image.fetchPriority = 'high';
      return pending.request;
    }
    const image = new Image();
    image.fetchPriority = priority;
    const request = new Promise(resolve => {
      image.onload = () => resolve(image);
      image.onerror = () => { imageRequests.delete(name); resolve(null); };
      image.src = AstrolabeConfig.getImgUrl(name);
    });
    imageRequests.set(name, { image, request });
    return request;
  }

  async function preloadImages(nodes, onProgress, priority = 'auto') {
    const names = new Set(Object.values(nodes).map(node => node.img).filter(Boolean));
    names.add('tianerong-xingpan-now.png');
    let completed = 0;
    const images = {};
    onProgress?.(0, names.size);
    await Promise.all(Array.from(names, async name => {
      const image = await loadImage(name, priority);
      if (image) images[name] = image;
      onProgress?.(++completed, names.size);
    }));
    return images;
  }

  return {
    loadData,
    getNodes,
    getEndTime,
    getStartTime,
    preloadImages,
    loadImage,
    parseRegionLocalToUTC
  };
})();
