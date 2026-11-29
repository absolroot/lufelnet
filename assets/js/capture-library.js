(() => {
  let pending;
  function loadScript(src, priority) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.fetchPriority = priority;
      script.onload = () => window.htmlToImage?.toPng ? resolve(window.htmlToImage) : reject(new Error('Missing html-to-image'));
      script.onerror = () => reject(new Error('Failed to load html-to-image'));
      document.head.appendChild(script);
    });
  }

  function loadCaptureLibrary(priority = 'auto') {
    if (window.htmlToImage?.toPng) return Promise.resolve(window.htmlToImage);
    if (!pending) {
      pending = loadScript('https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.min.js', priority)
        .catch(() => loadScript('https://unpkg.com/html-to-image@1.11.11/dist/html-to-image.js', priority))
        .finally(() => { pending = null; });
    }
    return pending;
  }

  window.loadLufelCaptureLibrary = loadCaptureLibrary;
  window.LufelPageLifecycle?.afterFirstRender(() => loadCaptureLibrary('low').catch(() => {}));
})();
