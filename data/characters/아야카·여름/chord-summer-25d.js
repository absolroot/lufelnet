(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Lufel25D = root.Lufel25D || {};
    root.Lufel25D.mountChordSummer = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var META = {"origW":560,"origH":1116,"pad":48,"paddedW":656,"paddedH":1212,"layers":{"hair_left":{"x0":91,"y0":101,"x1":188,"y1":232,"w":97,"h":131,"u0":0.1625,"u1":0.3357142857142857,"v0":0.7921146953405018,"v1":0.9094982078853047},"hair_right":{"x0":305,"y0":123,"x1":356,"y1":210,"w":51,"h":87,"u0":0.5446428571428571,"u1":0.6357142857142857,"v0":0.8118279569892473,"v1":0.8897849462365591},"hibiscus":{"x0":299,"y0":45,"x1":374,"y1":154,"w":75,"h":109,"u0":0.5339285714285714,"u1":0.6678571428571428,"v0":0.8620071684587813,"v1":0.9596774193548387},"sleeve_left":{"x0":65,"y0":331,"x1":126,"y1":436,"w":61,"h":105,"u0":0.11607142857142858,"u1":0.225,"v0":0.6093189964157706,"v1":0.703405017921147},"sleeve_right":{"x0":299,"y0":283,"x1":421,"y1":442,"w":122,"h":159,"u0":0.5339285714285714,"u1":0.7517857142857143,"v0":0.6039426523297491,"v1":0.7464157706093191},"sarong_tassels":{"x0":347,"y0":543,"x1":522,"y1":764,"w":175,"h":221,"u0":0.6196428571428572,"u1":0.9321428571428572,"v0":0.3154121863799283,"v1":0.5134408602150538},"eye_blink":{"x0":148,"y0":106,"x1":282,"y1":168,"w":134,"h":62,"u0":0.2642857142857143,"u1":0.5035714285714286,"v0":0.8494623655913979,"v1":0.9050179211469535}}};

  var ASSET_MAP = {
    base_body: 'base_body.webp',
    bust_mask: 'bust_mask.png',
    eye_blink: 'eye_blink.webp',
    hair_left: 'hair_left.webp',
    hair_right: 'hair_right.webp',
    hibiscus: 'hibiscus.webp',
    sleeve_left: 'sleeve_left.webp',
    sleeve_right: 'sleeve_right.webp',
    sarong_tassels: 'sarong_tassels.webp'
  };

  var DEFAULTS = {
    assetBase: '/assets/img/character-25d/chord-summer',
    breeze: 1.0,
    breath: 1.0,
    particles: true,
    maxFps: null,
    maxDpr: null,
    onReady: null,
    onStats: null,
    inlineAssets: null
  };

  function mountChordSummer(container, userOpts) {
    if (!container) return null;
    var opts = Object.assign({}, DEFAULTS, userOpts || {});
    var base = String(opts.assetBase || '').replace(/\/+$/, '');

    function resolveUrl(key) {
      if (opts.inlineAssets && opts.inlineAssets[key]) return opts.inlineAssets[key];
      return base + '/' + ASSET_MAP[key];
    }

    var stage = document.createElement('div');
    stage.className = 'lufel25d-chord-summer-stage';
    container.innerHTML = '';
    container.appendChild(stage);

    function mountFallback() {
      var img = document.createElement('img');
      img.className = 'lufel25d-chord-summer-fallback';
      img.alt = '아야카·여름';
      img.src = resolveUrl('base_body');
      img.onload = function () {
        if (typeof opts.onReady === 'function') opts.onReady();
      };
      stage.innerHTML = '';
      stage.appendChild(img);
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        destroy: function () { stage.remove(); }
      };
    }

    var THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    if (!THREE) return mountFallback();

    var canvas = document.createElement('canvas');
    canvas.className = 'lufel25d-chord-summer-canvas';
    stage.appendChild(canvas);

    var isMobile = typeof window !== 'undefined' && (window.innerWidth <= 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || ''));
    var targetFps = opts.maxFps || (isMobile ? 30 : 60);
    var frameIntervalMs = 1000 / targetFps;
    var vsyncTol = targetFps >= 60 ? 4.0 : 2.5;
    var maxDpr = opts.maxDpr || (isMobile ? 1.5 : 1.75);
    var prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: false,
        stencil: false,
        depth: true,
        powerPreference: 'default'
      });
    } catch (e) {
      return mountFallback();
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;

    var W = META.origW;
    var H = META.origH;
    var PAD = META.pad;
    var PW = META.paddedW;
    var PH = META.paddedH;

    // World units: unpadded character height = 2.0, padded canvas height = 2.0 * (PH / H)
    var charH = 2.0;
    var charW = charH * (W / H);
    var padWorldW = charW * (PW / W);
    var padWorldH = charH * (PH / H);

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5, 5);
    camera.position.z = 2.0;

    var rigGroup = new THREE.Group();
    scene.add(rigGroup);

    var state = {
      paused: !!prefersReduced,
      compareOrig: false,
      breezeScale: opts.breeze,
      breathScale: opts.breath,
      t: 0,
      blinkTimer: 2.6,
      blinkPhase: 0,
      blinkActive: false,
      inView: true,
      tabVisible: typeof document === 'undefined' ? true : !document.hidden,
      destroyed: false,
      layerVisible: {
        base_body: true,
        eye_blink: true,
        hair_left: true,
        hair_right: true,
        hibiscus: true,
        sleeve_left: true,
        sleeve_right: true,
        sarong_tassels: true,
        particles: !!opts.particles
      }
    };

    var disposables = { geometries: [], materials: [], textures: [] };
    var pendingLoads = Object.keys(ASSET_MAP).length;
    var readyFired = false;
    var texLoader = new THREE.TextureLoader();

    function resize() {
      var w = stage.clientWidth || container.clientWidth || 350;
      var h = stage.clientHeight || container.clientHeight || 652;
      renderer.setSize(w, h, false);
      var viewAspect = w / h;
      var halfH = padWorldH * 0.5;
      var halfW = halfH * viewAspect;
      if (halfW < padWorldW * 0.5) {
        halfW = padWorldW * 0.5;
        halfH = halfW / viewAspect;
      }
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
    }

    function onTexDone() {
      pendingLoads--;
      if (pendingLoads <= 0 && !readyFired && !state.destroyed) {
        readyFired = true;
        resize();
        renderer.render(scene, camera);
        if (typeof opts.onReady === 'function') opts.onReady();
      }
    }

    function loadTex(key, isMask) {
      var tex = texLoader.load(resolveUrl(key), onTexDone, undefined, onTexDone);
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      if (!isMask) tex.encoding = THREE.sRGBEncoding;
      disposables.textures.push(tex);
      return tex;
    }

    var texBase = loadTex('base_body', false);
    var texBustMask = loadTex('bust_mask', true);
    var texHairL = loadTex('hair_left', false);
    var texHairR = loadTex('hair_right', false);
    var texHibiscus = loadTex('hibiscus', false);
    var texSleeveL = loadTex('sleeve_left', false);
    var texSleeveR = loadTex('sleeve_right', false);
    var texSarong = loadTex('sarong_tassels', false);
    var texBlink = loadTex('eye_blink', false);

    function layerPlacement(m) {
      return {
        w: (m.u1 - m.u0) * charW,
        h: (m.v1 - m.v0) * charH,
        x: ((m.u0 + m.u1) * 0.5 - 0.5) * charW,
        y: ((m.v0 + m.v1) * 0.5 - 0.5) * charH
      };
    }

    // 1. Base body mesh + grounded breathing & symmetric volume-preserving bust shader
    var bodyUniforms = {
      uMap: { value: texBase },
      uBustMask: { value: texBustMask },
      uPadScale: { value: new THREE.Vector2(PW / W, PH / H) },
      uPadOffset: { value: new THREE.Vector2(PAD / PW, PAD / PH) },
      uBreath: { value: 0.0 },
      uBustAsym: { value: 0.0 },
      uBustFull: { value: 0.0 },
      uGlintPhase: { value: 0.0 }
    };

    var bodyMat = new THREE.ShaderMaterial({
      uniforms: bodyUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: [
        'varying vec2 vUv;',
        'void main() {',
        '  vUv = uv;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uMap;',
        'uniform sampler2D uBustMask;',
        'uniform vec2 uPadScale;',
        'uniform vec2 uPadOffset;',
        'uniform float uBreath;',
        'uniform float uBustAsym;',
        'uniform float uBustFull;',
        'uniform float uGlintPhase;',
        'varying vec2 vUv;',
        'void main() {',
        '  vec2 uvOrig = (vUv - uPadOffset) * uPadScale;',
        '  vec2 uvSample = vUv;',
        '  if (uvOrig.x >= 0.0 && uvOrig.x <= 1.0 && uvOrig.y >= 0.44 && uvOrig.y <= 0.86) {',
        '    float torsoEnv = smoothstep(0.47, 0.62, uvOrig.y) * smoothstep(0.85, 0.77, uvOrig.y);',
        '    float dyTorso = -uBreath * 0.0022 * torsoEnv;',
        '    float bm = texture2D(uBustMask, uvOrig).r;',
        '    float dyBust = 0.0;',
        '    vec2 dFull = vec2(0.0);',
        '    if (bm > 0.001) {',
        '      dyBust = -uBustAsym * 0.0026 * bm;',
        '      vec2 cDelta = uvOrig - vec2(0.32, 0.675);',
        '      dFull = -cDelta * (uBustFull * bm * 0.018);',
        '    }',
        '    uvSample.x += dFull.x / uPadScale.x;',
        '    uvSample.y += (dyTorso + dyBust + dFull.y) / uPadScale.y;',
        '  }',
        '  vec4 col = texture2D(uMap, uvSample);',
        '  if (col.a < 0.004) discard;',
        '  float pDist = length((uvOrig - vec2(0.228, 0.706)) * vec2(1.0, 1.99));',
        '  if (pDist < 0.042) {',
        '    float shine = pow(max(0.0, 1.0 - pDist / 0.042), 2.2) * (0.20 + 0.22 * uGlintPhase);',
        '    col.rgb += vec3(0.55, 0.85, 1.0) * shine * col.a;',
        '  }',
        '  gl_FragColor = col;',
        '}'
      ].join('\n')
    });

    var bodyGeo = new THREE.PlaneGeometry(padWorldW, padWorldH, 1, 1);
    var bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.renderOrder = 10;
    rigGroup.add(bodyMesh);
    disposables.geometries.push(bodyGeo);
    disposables.materials.push(bodyMat);

    // 2. Length-preserving 2D pendulum arc rotation layers (hair, hibiscus, sleeves, sarong)
    function createBreezeLayer(tex, metaBox, segX, segY, zBase, renderOrd, modeId) {
      var p = layerPlacement(metaBox);
      var uniforms = {
        uMap: { value: tex },
        uSize: { value: new THREE.Vector2(p.w, p.h) },
        uBreezeA: { value: 0.0 },
        uBreezeB: { value: 0.0 },
        uBreathY: { value: 0.0 },
        uMode: { value: modeId }
      };
      var mat = new THREE.ShaderMaterial({
        uniforms: uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'uniform vec2 uSize;',
          'uniform float uBreezeA;',
          'uniform float uBreezeB;',
          'uniform float uBreathY;',
          'uniform float uMode;',
          'varying vec2 vUv;',
          'vec2 rotateAround(vec2 pt, vec2 pivot, float angle) {',
          '  float c = cos(angle);',
          '  float s = sin(angle);',
          '  vec2 d = pt - pivot;',
          '  return pivot + vec2(d.x * c - d.y * s, d.x * s + d.y * c);',
          '}',
          'void main() {',
          '  vUv = uv;',
          '  vec3 pos = position;',
          '  float u = uv.x;',
          '  float v = uv.y;',
          '  vec2 pivotUv = vec2(0.5, 1.0);',
          '  float theta = 0.0;',
          '  float breathFactor = 0.0;',
          '  if (uMode < 0.5) {',
          '    pivotUv = vec2(0.82, 0.94);',
          '    float d = length((uv - pivotUv) * vec2(0.9, 1.0));',
          '    float w = pow(smoothstep(0.16, 1.0, d), 1.35) * smoothstep(0.95, 0.25, u);',
          '    theta = (uBreezeA * 0.065 + uBreezeB * 0.018 * sin(v * 4.0)) * w;',
          '    breathFactor = 0.35;',
          '  } else if (uMode < 1.5) {',
          '    pivotUv = vec2(0.18, 0.94);',
          '    float d = length(uv - pivotUv);',
          '    float w = pow(smoothstep(0.16, 0.95, d), 1.35);',
          '    theta = (uBreezeA * 0.060 + uBreezeB * 0.016) * w;',
          '    breathFactor = 0.35;',
          '  } else if (uMode < 2.5) {',
          '    pivotUv = vec2(0.14, 0.50);',
          '    float baseLock = smoothstep(0.08, 0.32, u);',
          '    float stamenTip = pow(smoothstep(0.66, 1.0, u) * smoothstep(0.45, 0.95, v), 1.4);',
          '    theta = (uBreezeA * 0.024) * baseLock + (uBreezeB * 0.032) * stamenTip;',
          '    breathFactor = 0.25;',
          '  } else if (uMode < 3.5) {',
          '    pivotUv = vec2(0.56, 0.96);',
          '    float d = clamp(1.0 - v, 0.0, 1.0);',
          '    float w = pow(smoothstep(0.12, 1.0, d), 1.25);',
          '    theta = (uBreezeA * 0.085 + uBreezeB * 0.022 * sin(u * 4.5 - v * 2.0)) * w;',
          '    breathFactor = 0.75;',
          '  } else if (uMode < 4.5) {',
          '    pivotUv = vec2(0.18, 0.86);',
          '    float dist = length(uv - pivotUv);',
          '    float armFree = smoothstep(0.24, 0.64, u + (1.0 - v) * 0.35);',
          '    float w = pow(smoothstep(0.20, 1.05, dist), 1.20) * armFree;',
          '    float tasselWave = sin(u * 5.0 - v * 2.8);',
          '    theta = (uBreezeA * 0.082 + uBreezeB * 0.028 * tasselWave) * w;',
          '    breathFactor = 0.70;',
          '  } else {',
          '    pivotUv = vec2(0.14, 0.76);',
          '    float dist = length(uv - pivotUv);',
          '    float w = pow(smoothstep(0.16, 1.05, dist), 1.20);',
          '    float ripple = sin(dist * 5.2 - u * 2.0);',
          '    theta = (uBreezeA * 0.068 + uBreezeB * 0.025 * ripple) * w;',
          '    breathFactor = 0.0;',
          '  }',
          '  vec2 pivotLocal = (pivotUv - 0.5) * uSize;',
          '  pos.xy = rotateAround(pos.xy, pivotLocal, theta);',
          '  pos.y += uBreathY * breathFactor;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D uMap;',
          'varying vec2 vUv;',
          'void main() {',
          '  vec4 col = texture2D(uMap, vUv);',
          '  if (col.a < 0.004) discard;',
          '  gl_FragColor = col;',
          '}'
        ].join('\n')
      });
      var geo = new THREE.PlaneGeometry(p.w, p.h, segX, segY);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, p.y, zBase);
      mesh.renderOrder = renderOrd;
      rigGroup.add(mesh);
      disposables.geometries.push(geo);
      disposables.materials.push(mat);
      return { mesh: mesh, uniforms: uniforms };
    }

    var lHairL = createBreezeLayer(texHairL, META.layers.hair_left, 10, 12, -0.025, 6, 0.0);
    var lHairR = createBreezeLayer(texHairR, META.layers.hair_right, 8, 10, -0.025, 6, 1.0);
    var lHibiscus = createBreezeLayer(texHibiscus, META.layers.hibiscus, 10, 10, 0.028, 14, 2.0);
    var lSleeveL = createBreezeLayer(texSleeveL, META.layers.sleeve_left, 8, 12, 0.018, 12, 3.0);
    var lSleeveR = createBreezeLayer(texSleeveR, META.layers.sleeve_right, 12, 14, 0.022, 12, 4.0);
    var lSarong = createBreezeLayer(texSarong, META.layers.sarong_tassels, 16, 14, 0.020, 12, 5.0);

    // 3. Tight-cropped eye blink overlay (single blink only, culled when opacity <= 0.004)
    var pBlink = layerPlacement(META.layers.eye_blink);
    var blinkMat = new THREE.MeshBasicMaterial({
      map: texBlink,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    var blinkGeo = new THREE.PlaneGeometry(pBlink.w, pBlink.h, 1, 1);
    var blinkMesh = new THREE.Mesh(blinkGeo, blinkMat);
    blinkMesh.position.set(pBlink.x, pBlink.y, 0.012);
    blinkMesh.renderOrder = 16;
    blinkMesh.visible = false;
    rigGroup.add(blinkMesh);
    disposables.geometries.push(blinkGeo);
    disposables.materials.push(blinkMat);

    // 4. Lightweight summer sunlight sparkle motes
    var P_COUNT = 22;
    var pPositions = new Float32Array(P_COUNT * 3);
    var pSeeds = new Float32Array(P_COUNT * 3);
    for (var i = 0; i < P_COUNT; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 1.35;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 2.15;
      pPositions[i * 3 + 2] = 0.05;
      pSeeds[i * 3] = Math.random() * 6.2831;
      pSeeds[i * 3 + 1] = 0.4 + Math.random() * 0.75;
      pSeeds[i * 3 + 2] = 5.5 + Math.random() * 11.0;
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeeds, 3));
    var pUniforms = {
      uTime: { value: 0.0 },
      uBreeze: { value: 1.0 },
      uDpr: { value: Math.min(window.devicePixelRatio || 1, maxDpr) }
    };
    var pMat = new THREE.ShaderMaterial({
      uniforms: pUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: [
        'attribute vec3 aSeed;',
        'uniform float uTime;',
        'uniform float uBreeze;',
        'uniform float uDpr;',
        'varying float vAlpha;',
        'varying float vWarm;',
        'void main() {',
        '  vec3 p = position;',
        '  float ph = uTime * (0.28 * aSeed.y) + aSeed.x;',
        '  p.x += sin(ph * 1.1) * 0.11 * uBreeze;',
        '  p.y += cos(ph * 0.85) * 0.08 + sin(ph * 0.4) * 0.04;',
        '  vAlpha = 0.22 + 0.52 * pow(0.5 + 0.5 * sin(uTime * 1.8 * aSeed.y + aSeed.x), 2.0);',
        '  vWarm = fract(aSeed.x * 1.7);',
        '  gl_PointSize = aSeed.z * uDpr;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying float vAlpha;',
        'varying float vWarm;',
        'void main() {',
        '  vec2 uv = gl_PointCoord - 0.5;',
        '  float d = length(uv);',
        '  if (d > 0.5) discard;',
        '  float soft = pow(max(0.0, 1.0 - d * 2.0), 2.2);',
        '  float star = max(0.0, 1.0 - abs(uv.x) * 14.0) * max(0.0, 1.0 - abs(uv.y) * 2.8)',
        '             + max(0.0, 1.0 - abs(uv.y) * 14.0) * max(0.0, 1.0 - abs(uv.x) * 2.8);',
        '  vec3 col = mix(vec3(1.0, 0.92, 0.55), vec3(0.62, 0.92, 1.0), vWarm);',
        '  gl_FragColor = vec4(col, (soft * 0.62 + star * 0.42) * vAlpha * 0.68);',
        '}'
      ].join('\n')
    });
    var particles = new THREE.Points(pGeo, pMat);
    particles.renderOrder = 20;
    rigGroup.add(particles);
    disposables.geometries.push(pGeo);
    disposables.materials.push(pMat);

    resize();
    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(stage);
    }
    window.addEventListener('resize', resize);

    var io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (entries) {
        state.inView = entries[0] ? entries[0].isIntersecting : true;
      }, { threshold: 0.05 });
      io.observe(stage);
    }
    function onVisChange() {
      state.tabVisible = !document.hidden;
    }
    document.addEventListener('visibilitychange', onVisChange);

    function onContextLost(e) {
      e.preventDefault();
      state.paused = true;
    }
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    function triggerBlink() {
      state.blinkActive = true;
      state.blinkPhase = 0;
    }

    var lastFrameTs = 0;
    var rafId = 0;
    var fpsFrames = 0;
    var fpsLastTs = performance.now();

    function tick(now) {
      if (state.destroyed) return;
      rafId = requestAnimationFrame(tick);
      if (!state.inView || !state.tabVisible) return;

      var elapsedMs = now - lastFrameTs;
      if (lastFrameTs !== 0 && elapsedMs < frameIntervalMs - vsyncTol) return;
      var dt = lastFrameTs === 0 ? 0.016 : Math.min(0.05, elapsedMs / 1000);
      lastFrameTs = now;

      if (!state.paused && !state.compareOrig) {
        state.t += dt;
      }

      var activeMotion = (state.compareOrig || state.paused) ? 0.0 : 1.0;
      var t = state.t;

      var breathRaw = Math.sin(t * 1.60);
      var breathLag = Math.sin(t * 1.60 - 0.34);
      var bScale = state.breathScale * activeMotion;
      bodyUniforms.uBreath.value = breathRaw * bScale;
      bodyUniforms.uBustAsym.value = (breathLag >= 0 ? breathLag : breathLag * 0.55) * bScale;
      bodyUniforms.uBustFull.value = Math.max(0.0, breathLag) * bScale;
      bodyUniforms.uGlintPhase.value = 0.5 + 0.5 * Math.sin(t * 2.1);

      var wScale = state.breezeScale * activeMotion;
      var breezeMain = (Math.sin(t * 1.18) * 0.65 + Math.sin(t * 2.42 + 0.7) * 0.35) * wScale;
      var breezeSub = (Math.cos(t * 1.85 + 0.4) * 0.7 + Math.sin(t * 3.1) * 0.3) * wScale;
      var breezeHairLag = (Math.sin(t * 1.18 - 0.42) * 0.65 + Math.sin(t * 2.42 + 0.28) * 0.35) * wScale;
      var breezeSarongLag = (Math.sin(t * 1.18 - 0.28) * 0.65 + Math.sin(t * 2.42 + 0.42) * 0.35) * wScale;
      var breathWorldY = breathRaw * 0.0044 * bScale;

      lHairL.uniforms.uBreezeA.value = breezeHairLag;
      lHairL.uniforms.uBreezeB.value = breezeSub;
      lHairL.uniforms.uBreathY.value = breathWorldY;

      lHairR.uniforms.uBreezeA.value = breezeHairLag;
      lHairR.uniforms.uBreezeB.value = breezeSub;
      lHairR.uniforms.uBreathY.value = breathWorldY;

      lHibiscus.uniforms.uBreezeA.value = breezeMain;
      lHibiscus.uniforms.uBreezeB.value = breezeSub;
      lHibiscus.uniforms.uBreathY.value = breathWorldY;

      lSleeveL.uniforms.uBreezeA.value = breezeMain;
      lSleeveL.uniforms.uBreezeB.value = breezeSub;
      lSleeveL.uniforms.uBreathY.value = breathWorldY;

      lSleeveR.uniforms.uBreezeA.value = breezeMain;
      lSleeveR.uniforms.uBreezeB.value = breezeSub;
      lSleeveR.uniforms.uBreathY.value = breathWorldY;

      lSarong.uniforms.uBreezeA.value = breezeSarongLag;
      lSarong.uniforms.uBreezeB.value = breezeSub;
      lSarong.uniforms.uBreathY.value = 0.0;

      // Single blink only (no double blink)
      if (!state.compareOrig && state.layerVisible.eye_blink) {
        if (!state.paused && !state.blinkActive) {
          state.blinkTimer -= dt;
          if (state.blinkTimer <= 0) {
            state.blinkActive = true;
            state.blinkPhase = 0;
          }
        }
        if (state.blinkActive) {
          state.blinkPhase += dt / 0.17;
          if (state.blinkPhase >= 1.0) {
            state.blinkActive = false;
            state.blinkPhase = 0;
            state.blinkTimer = 3.2 + Math.random() * 3.4;
          }
        }
        var blinkOp = state.blinkActive ? Math.pow(Math.max(0, Math.sin(state.blinkPhase * Math.PI)), 0.75) : 0.0;
        blinkMat.opacity = blinkOp;
        blinkMesh.visible = blinkOp > 0.004;
      } else {
        blinkMat.opacity = 0.0;
        blinkMesh.visible = false;
      }

      pUniforms.uTime.value = t;
      pUniforms.uBreeze.value = Math.max(0.15, state.breezeScale);
      particles.visible = state.layerVisible.particles && !state.compareOrig;

      bodyMesh.visible = state.layerVisible.base_body;
      lHairL.mesh.visible = state.layerVisible.hair_left;
      lHairR.mesh.visible = state.layerVisible.hair_right;
      lHibiscus.mesh.visible = state.layerVisible.hibiscus;
      lSleeveL.mesh.visible = state.layerVisible.sleeve_left;
      lSleeveR.mesh.visible = state.layerVisible.sleeve_right;
      lSarong.mesh.visible = state.layerVisible.sarong_tassels;

      renderer.render(scene, camera);

      fpsFrames++;
      if (now - fpsLastTs >= 600) {
        var fps = Math.round((fpsFrames * 1000) / (now - fpsLastTs));
        fpsFrames = 0;
        fpsLastTs = now;
        if (typeof opts.onStats === 'function') {
          opts.onStats({ fps: fps, paused: state.paused, compareOrig: state.compareOrig });
        }
      }
    }

    rafId = requestAnimationFrame(tick);

    return {
      pause: function () { state.paused = true; },
      resume: function () { state.paused = false; },
      isPaused: function () { return state.paused; },
      triggerBlink: triggerBlink,
      setCompareOrig: function (v) { state.compareOrig = !!v; },
      setBreezeScale: function (v) { state.breezeScale = v; },
      setBreathScale: function (v) { state.breathScale = v; },
      setLayerVisible: function (name, v) {
        if (name in state.layerVisible) state.layerVisible[name] = !!v;
      },
      destroy: function () {
        state.destroyed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVisChange);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        disposables.geometries.forEach(function (g) { g.dispose(); });
        disposables.materials.forEach(function (m) { m.dispose(); });
        disposables.textures.forEach(function (t) { t.dispose(); });
        renderer.dispose();
        if (stage.parentNode) stage.parentNode.removeChild(stage);
      }
    };
  }

  return mountChordSummer;
});
