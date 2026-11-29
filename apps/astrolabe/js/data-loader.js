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

  function getNodes(data) {
    return data?.data?.nodes || {};
  }

  function getEndTime(data, region) {
    const endStr = data?.data?.endTime;
    return endStr ? parseRegionLocalToUTC(endStr, region) : null;
  }

  function getStartTime(data, region) {
    const startStr = data?.data?.startTime;
    return startStr ? parseRegionLocalToUTC(startStr, region) : null;
  }

  // Preload all node images
  async function preloadImages(nodes, onProgress, priority = 'auto') {
    const imageNames = new Set();

    // Collect unique image names
    Object.values(nodes).forEach(node => {
      if (node.img) imageNames.add(node.img);
    });

    // Add pin image
    imageNames.add('tianerong-xingpan-now.png');

    let completed = 0;
    onProgress?.(0, imageNames.size);
    const promises = Array.from(imageNames).map(name => {
      if (!imageRequests.has(name)) {
        const request = new Promise(resolve => {
          const img = new Image();
          img.fetchPriority = priority;
          img.onload = () => resolve({ name, img, success: true });
          img.onerror = () => {
            imageRequests.delete(name);
            resolve({ name, img: null, success: false });
          };
          img.src = AstrolabeConfig.getImgUrl(name);
        });
        imageRequests.set(name, request);
      }
      return imageRequests.get(name).then(result => {
        onProgress?.(++completed, imageNames.size);
        return result;
      });
    });

    const results = await Promise.all(promises);
    const imageCache = {};
    results.forEach(r => {
      if (r.success) {
        imageCache[r.name] = r.img;
      }
    });
    return imageCache;
  }

  return {
    loadData,
    getNodes,
    getEndTime,
    getStartTime,
    preloadImages,
    parseRegionLocalToUTC
  };
})();
