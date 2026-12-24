(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Lufel25D = root.Lufel25D || {};
    root.Lufel25D.mountAegis = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var META = {"width":1028,"height":1504,"pad":80,"padded_w":1188,"padded_h":1664,"layers":{"base_body":{"x0":-80,"y0":-80,"x1":1108,"y1":1584,"w":1188,"h":1664,"u0":0.0,"v0":0.0,"u1":1.0,"v1":1.0,"bytes":283364},"eye_blink":{"x0":360,"y0":89,"x1":471,"y1":194,"w":111,"h":105,"u0":0.35019455252918286,"v0":0.8710106382978724,"u1":0.4581712062256809,"v1":0.9408244680851063,"bytes":5092},"hair_left":{"x0":304,"y0":42,"x1":373,"y1":179,"w":69,"h":137,"u0":0.29571984435797666,"v0":0.8809840425531915,"u1":0.36284046692607,"v1":0.9720744680851063,"bytes":6176,"pivot_px":[345,76],"pivot_uv":[0.5942028985507246,0.7518248175182481]},"hair_right":{"x0":452,"y0":2,"x1":633,"y1":274,"w":181,"h":272,"u0":0.4396887159533074,"v0":0.8178191489361702,"u1":0.6157587548638133,"v1":0.9986702127659575,"bytes":34102,"pivot_px":[526,108],"pivot_uv":[0.4088397790055249,0.6102941176470589]},"arm_right":{"x0":0,"y0":138,"x1":274,"y1":342,"w":274,"h":204,"u0":0.0,"v0":0.7726063829787234,"u1":0.26653696498054474,"v1":0.9082446808510638,"bytes":44078,"pivot_px":[252,222],"pivot_uv":[0.9197080291970803,0.5882352941176471]},"arm_left":{"x0":382,"y0":335,"x1":937,"y1":781,"w":555,"h":446,"u0":0.3715953307392996,"v0":0.48071808510638303,"u1":0.9114785992217899,"v1":0.7772606382978724,"bytes":82388,"pivot_px":[442,412],"pivot_uv":[0.10810810810810811,0.8273542600896862]},"leg_right":{"x0":0,"y0":732,"x1":662,"y1":1201,"w":662,"h":469,"u0":0.0,"v0":0.20146276595744683,"u1":0.6439688715953308,"v1":0.5132978723404256,"bytes":96500,"pivot_px":[352,815],"pivot_uv":[0.5317220543806647,0.8230277185501066]},"leg_left":{"x0":430,"y0":768,"x1":1028,"y1":1504,"w":598,"h":736,"u0":0.4182879377431907,"v0":0.0,"u1":1.0,"v1":0.4893617021276596,"bytes":82166,"pivot_px":[515,820],"pivot_uv":[0.14214046822742474,0.9293478260869565]}}};

  var ASSET_MAP = {
    base_body: 'base_body.webp',
    eye_blink: 'eye_blink.webp',
    hair_left: 'hair_left.webp',
    hair_right: 'hair_right.webp',
    arm_right: 'arm_right.webp',
    arm_left: 'arm_left.webp',
    leg_right: 'leg_right.webp',
    leg_left: 'leg_left.webp'
  };

  var DEFAULTS = {
    assetBase: '/assets/img/character-25d/aegis',
    amp: 0.66,
    sharpness: 1.0,
    particles: true,
    maxFps: null,
    maxDpr: null,
    onReady: null,
    inlineAssets: null
  };

  function mountAegis(container, userOpts) {
    if (!container) return null;
    var opts = Object.assign({}, DEFAULTS, userOpts || {});
    var base = String(opts.assetBase || '').replace(/\/+$/, '');

    function resolveUrl(key) {
      if (opts.inlineAssets && opts.inlineAssets[key]) return opts.inlineAssets[key];
      return base + '/' + ASSET_MAP[key];
    }

    var stage = document.createElement('div');
    stage.className = 'lufel25d-aegis-stage';
    container.innerHTML = '';
    container.appendChild(stage);

    function mountFallback() {
      var img = document.createElement('img');
      img.className = 'lufel25d-aegis-fallback';
      img.alt = '아이기스';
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
    canvas.className = 'lufel25d-aegis-canvas';
    stage.appendChild(canvas);

    var isMobile = typeof window !== 'undefined' && (window.innerWidth <= 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || ''));
    var targetFps = opts.maxFps || (isMobile ? 30 : 60);
    var frameIntervalMs = 1000 / targetFps;
    var vsyncTol = targetFps >= 60 ? 4.0 : 2.5;
    var maxDpr = opts.maxDpr || (isMobile ? 1.75 : 2.5);
    var prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var renderer;
    try {
      var gl2 = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        context: gl2 || undefined,
        alpha: true,
        antialias: true,
        stencil: false,
        depth: true,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      return mountFallback();
    }

    var isWebGL2 = renderer.capabilities.isWebGL2;
    var maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;

    var W = META.width;
    var H = META.height;
    var PAD = META.pad;
    var PW = META.padded_w;
    var PH = META.padded_h;

    // World units: unpadded character height = 2.0, padded canvas height = 2.0 * (PH / H)
    // Orthographic camera maps padded canvas height 1:1 to container height (664px -> 600px visible character!)
    var charH = 2.0;
    var charW = charH * (W / H);
    var padWorldH = charH * (PH / H);
    var padWorldW = charW * (PW / W);

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5, 5);
    camera.position.z = 2.0;

    var rigGroup = new THREE.Group();
    scene.add(rigGroup);

    var state = {
      paused: false,
      inView: true,
      tabVisible: typeof document === 'undefined' ? true : !document.hidden,
      destroyed: false,
      elapsed: 0,
      amp: prefersReduced ? 0.0 : opts.amp,
      sharpness: opts.sharpness,
      blinkTimer: 0,
      nextBlink: 2.2,
      blinkDuration: 0.21,
      blinkActive: false,
      blinkProg: 0,
      readyCalled: false,
      loadedCount: 0,
      totalTextures: 8
    };

    var disposables = { geometries: [], materials: [], textures: [] };

    function markLoaded() {
      state.loadedCount++;
      if (!state.readyCalled && state.loadedCount >= state.totalTextures) {
        state.readyCalled = true;
        if (typeof opts.onReady === 'function') opts.onReady();
      }
    }

    function loadTex(key) {
      var tex = new THREE.TextureLoader().load(resolveUrl(key), markLoaded, undefined, markLoaded);
      if (isWebGL2) {
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = maxAniso;
      } else {
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
      }
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.encoding = THREE.sRGBEncoding;
      disposables.textures.push(tex);
      return tex;
    }

    function layerRect(m) {
      return {
        w: (m.u1 - m.u0) * charW,
        h: (m.v1 - m.v0) * charH,
        x: ((m.u0 + m.u1) * 0.5 - 0.5) * charW,
        y: ((m.v0 + m.v1) * 0.5 - 0.5) * charH
      };
    }

    var SHARP_GLSL = [
      'vec4 sampleCrisp(sampler2D map, vec2 uv, vec2 texel, float sharp) {',
      '  vec4 c = texture2D(map, uv, -0.45);',
      '  if (sharp <= 0.001 || c.a < 0.01) return c;',
      '  vec3 n = texture2D(map, uv + vec2(0.0, texel.y), -0.45).rgb;',
      '  vec3 s = texture2D(map, uv - vec2(0.0, texel.y), -0.45).rgb;',
      '  vec3 e = texture2D(map, uv + vec2(texel.x, 0.0), -0.45).rgb;',
      '  vec3 w = texture2D(map, uv - vec2(texel.x, 0.0), -0.45).rgb;',
      '  vec3 blur = (n + s + e + w) * 0.25;',
      '  vec3 detail = clamp(c.rgb - blur, -0.14, 0.14);',
      '  vec3 outRgb = clamp(c.rgb + detail * (0.42 * sharp), 0.0, 1.0);',
      '  return vec4(outRgb, c.a);',
      '}'
    ].join('\n');

    // 1. 100% ORIGINAL FACE + RIBBON + TORSO (ZERO bust morph, ZERO hover)
    var bodyU = {
      uMap: { value: loadTex('base_body') },
      uTexel: { value: new THREE.Vector2(1.0 / PW, 1.0 / PH) },
      uSharp: { value: state.sharpness },
      uPadScale: { value: new THREE.Vector2(PW / W, PH / H) },
      uPadOffset: { value: new THREE.Vector2(PAD / PW, PAD / PH) },
      uSheenPos: { value: -0.4 }
    };
    var bodyGeo = new THREE.PlaneGeometry(charW, charH, 1, 1);
    var bodyMat = new THREE.ShaderMaterial({
      uniforms: bodyU,
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform sampler2D uMap;',
        'uniform vec2 uTexel;',
        'uniform float uSharp;',
        'uniform vec2 uPadScale;',
        'uniform vec2 uPadOffset;',
        'uniform float uSheenPos;',
        'varying vec2 vUv;',
        SHARP_GLSL,
        'void main() {',
        '  vec2 uv = vUv / uPadScale + uPadOffset;',
        '  vec4 col = sampleCrisp(uMap, uv, uTexel, uSharp);',
        '  if (col.a < 0.004) discard;',
        '  float goldMask = smoothstep(0.10, 0.30, col.r - col.b) * smoothstep(0.35, 0.72, col.r);',
        '  float band = exp(-pow((vUv.y * 0.85 + vUv.x * 0.35 - uSheenPos) * 5.8, 2.0));',
        '  col.rgb += vec3(1.0, 0.94, 0.78) * goldMask * band * 0.07;',
        '  gl_FragColor = col;',
        '}'
      ].join('\n')
    });
    disposables.geometries.push(bodyGeo);
    disposables.materials.push(bodyMat);
    var mBody = new THREE.Mesh(bodyGeo, bodyMat);
    mBody.renderOrder = 10;
    rigGroup.add(mBody);

    // 2. RIGID MECHANICAL LIMBS (pivot-based ball-joint rotation)
    function createRigidLimb(key, m, zOff, renderOrder) {
      var r = layerRect(m);
      var pivX = (m.pivot_px[0] / W - 0.5) * charW;
      var pivY = (0.5 - m.pivot_px[1] / H) * charH;

      var pivotGroup = new THREE.Group();
      pivotGroup.position.set(pivX, pivY, zOff);

      var u = {
        uMap: { value: loadTex(key) },
        uTexel: { value: new THREE.Vector2(1.0 / m.w, 1.0 / m.h) },
        uSharp: { value: state.sharpness }
      };
      var geo = new THREE.PlaneGeometry(r.w, r.h, 1, 1);
      var mat = new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'uniform sampler2D uMap;',
          'uniform vec2 uTexel;',
          'uniform float uSharp;',
          'varying vec2 vUv;',
          SHARP_GLSL,
          'void main() {',
          '  vec4 col = sampleCrisp(uMap, vUv, uTexel, uSharp);',
          '  if (col.a < 0.004) discard;',
          '  gl_FragColor = col;',
          '}'
        ].join('\n')
      });
      disposables.geometries.push(geo);
      disposables.materials.push(mat);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(r.x - pivX, r.y - pivY, 0);
      mesh.renderOrder = renderOrder;
      pivotGroup.add(mesh);
      rigGroup.add(pivotGroup);
      return pivotGroup;
    }

    var mLegL = createRigidLimb('leg_left',  META.layers.leg_left,  -0.022, 7);
    var mLegR = createRigidLimb('leg_right', META.layers.leg_right, -0.014, 8);
    var mArmR = createRigidLimb('arm_right', META.layers.arm_right,  0.008, 11);
    var mArmL = createRigidLimb('arm_left',  META.layers.arm_left,   0.012, 12);

    // 3. OUTER HAIR LAYERS (length-preserving 2D arc sway behind base_body)
    function createArcHair(key, m, segX, segY, zOff, renderOrder, isRight) {
      var r = layerRect(m);
      var u = {
        uMap: { value: loadTex(key) },
        uTexel: { value: new THREE.Vector2(1.0 / m.w, 1.0 / m.h) },
        uSharp: { value: state.sharpness },
        uAngle: { value: 0.0 },
        uRipple: { value: 0.0 },
        uPivotUv: { value: new THREE.Vector2(m.pivot_uv[0], m.pivot_uv[1]) },
        uAspect: { value: r.w / r.h },
        uRight: { value: isRight ? 1.0 : 0.0 }
      };
      var geo = new THREE.PlaneGeometry(r.w, r.h, segX, segY);
      var mat = new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'uniform float uAngle;',
          'uniform float uRipple;',
          'uniform vec2 uPivotUv;',
          'uniform float uAspect;',
          'uniform float uRight;',
          'varying vec2 vUv;',
          'vec2 rotateAround(vec2 p, vec2 piv, float ang, float asp) {',
          '  vec2 d = p - piv;',
          '  d.x *= asp;',
          '  float c = cos(ang), s = sin(ang);',
          '  vec2 rot = vec2(d.x * c - d.y * s, d.x * s + d.y * c);',
          '  rot.x /= asp;',
          '  return piv + rot;',
          '}',
          'void main() {',
          '  vUv = uv;',
          '  float weight = 0.0;',
          '  if (uRight < 0.5) {',
          '    float distR = clamp((uPivotUv.x - uv.x) / max(uPivotUv.x, 0.01), 0.0, 1.0);',
          '    float distD = clamp((uPivotUv.y - uv.y) / max(uPivotUv.y, 0.01), 0.0, 1.0);',
          '    weight = smoothstep(0.08, 0.95, max(distR, distD * 0.85));',
          '  } else {',
          '    float distX = clamp((uv.x - 0.16) / 0.84, 0.0, 1.0);',
          '    float distY = clamp((0.88 - uv.y) / 0.88, 0.0, 1.0);',
          '    weight = smoothstep(0.05, 0.95, distX * 0.72 + distY * 0.42);',
          '  }',
          '  float ang = (uAngle + uRipple * weight) * weight;',
          '  vec2 rotUv = rotateAround(uv, uPivotUv, ang, uAspect);',
          '  vec3 pos = position;',
          '  pos.x += (rotUv.x - uv.x) * ' + r.w.toFixed(6) + ';',
          '  pos.y += (rotUv.y - uv.y) * ' + r.h.toFixed(6) + ';',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D uMap;',
          'uniform vec2 uTexel;',
          'uniform float uSharp;',
          'varying vec2 vUv;',
          SHARP_GLSL,
          'void main() {',
          '  vec4 col = sampleCrisp(uMap, vUv, uTexel, uSharp);',
          '  if (col.a < 0.004) discard;',
          '  gl_FragColor = col;',
          '}'
        ].join('\n')
      });
      disposables.geometries.push(geo);
      disposables.materials.push(mat);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(r.x, r.y, zOff);
      mesh.renderOrder = renderOrder;
      rigGroup.add(mesh);
      return { mesh: mesh, uniforms: u };
    }

    var lHairL = createArcHair('hair_left',  META.layers.hair_left,  10, 12, -0.024, 6, false);
    var lHairR = createArcHair('hair_right', META.layers.hair_right, 12, 14, -0.024, 6, true);

    // 4. SINGLE EYE BLINK LAYER
    var eyeRect = layerRect(META.layers.eye_blink);
    var eyeGeo = new THREE.PlaneGeometry(eyeRect.w, eyeRect.h, 1, 1);
    var eyeMat = new THREE.MeshBasicMaterial({
      map: loadTex('eye_blink'),
      transparent: true,
      depthWrite: false,
      opacity: 0.0
    });
    disposables.geometries.push(eyeGeo);
    disposables.materials.push(eyeMat);
    var mEye = new THREE.Mesh(eyeGeo, eyeMat);
    mEye.position.set(eyeRect.x, eyeRect.y, 0.026);
    mEye.renderOrder = 16;
    mEye.visible = false;
    rigGroup.add(mEye);

    // 5. SUBTLE P3R CYAN / GOLD AMBIENT LIGHT MOTES
    var mParticles = null;
    var pU = null;
    if (opts.particles) {
      var P_COUNT = isMobile ? 16 : 24;
      var pPos = new Float32Array(P_COUNT * 3);
      var pSeed = new Float32Array(P_COUNT);
      for (var i = 0; i < P_COUNT; i++) {
        pPos[i * 3]     = (Math.random() - 0.5) * (charW * 1.15);
        pPos[i * 3 + 1] = (Math.random() - 0.5) * (padWorldH * 0.95);
        pPos[i * 3 + 2] = 0.08;
        pSeed[i] = Math.random();
      }
      var pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
      pU = { uTime: { value: 0.0 }, uDpr: { value: renderer.getPixelRatio() } };
      var pMat = new THREE.ShaderMaterial({
        uniforms: pU,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: [
          'attribute float aSeed;',
          'uniform float uTime;',
          'uniform float uDpr;',
          'varying float vAlpha;',
          'varying float vGold;',
          'void main() {',
          '  vec3 p = position;',
          '  float spd = 0.055 + aSeed * 0.075;',
          '  p.y = mod(p.y + uTime * spd + 1.1, 2.2) - 1.1;',
          '  p.x += sin(uTime * 0.65 + aSeed * 18.0) * 0.07;',
          '  float fadeY = smoothstep(-1.1, -0.55, p.y) * smoothstep(1.1, 0.55, p.y);',
          '  float tw = 0.55 + 0.45 * sin(uTime * 2.2 + aSeed * 31.0);',
          '  vAlpha = fadeY * tw;',
          '  vGold = step(0.68, aSeed);',
          '  gl_PointSize = (3.5 + aSeed * 5.5) * uDpr;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'varying float vAlpha;',
          'varying float vGold;',
          'void main() {',
          '  vec2 uv = gl_PointCoord - 0.5;',
          '  float d = length(uv);',
          '  if (d > 0.5) discard;',
          '  float soft = smoothstep(0.5, 0.02, d);',
          '  vec3 col = mix(vec3(0.32, 0.80, 1.0), vec3(1.0, 0.85, 0.48), vGold);',
          '  gl_FragColor = vec4(col, soft * soft * vAlpha * 0.58);',
          '}'
        ].join('\n')
      });
      disposables.geometries.push(pGeo);
      disposables.materials.push(pMat);
      mParticles = new THREE.Points(pGeo, pMat);
      mParticles.renderOrder = 20;
      scene.add(mParticles);
    }

    function resize() {
      var rect = stage.getBoundingClientRect();
      var w = Math.max(1, Math.floor(rect.width));
      var h = Math.max(1, Math.floor(rect.height));
      var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);

      // Fit padded character height 1:1 to container height (exact 600px unpadded height match!)
      var aspect = w / h;
      var halfH = padWorldH * 0.5;
      var halfW = halfH * aspect;
      if (halfW < padWorldW * 0.5) {
        halfW = padWorldW * 0.5;
        halfH = halfW / aspect;
      }
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
      if (pU) pU.uDpr.value = dpr;
    }

    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(stage);
    } else {
      window.addEventListener('resize', resize);
    }
    resize();

    var io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (entries) {
        state.inView = entries[0] ? entries[0].isIntersecting : true;
      }, { threshold: 0.01 });
      io.observe(stage);
    }

    function onVisChange() {
      state.tabVisible = !document.hidden;
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisChange);
    }

    var rafId = 0;
    var lastDraw = 0;
    var lastTs = performance.now();

    function tick(now) {
      if (state.destroyed) return;
      rafId = requestAnimationFrame(tick);

      if (state.paused || !state.inView || !state.tabVisible) {
        lastTs = now;
        return;
      }
      if (now - lastDraw < frameIntervalMs - vsyncTol) return;
      lastDraw = now;

      var dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      state.elapsed += dt;
      if (!state.blinkActive) {
        state.blinkTimer += dt;
        if (state.blinkTimer >= state.nextBlink) {
          state.blinkActive = true;
          state.blinkProg = 0;
          state.blinkTimer = 0;
          state.nextBlink = 3.2 + Math.random() * 2.4;
        }
      }
      if (state.blinkActive) {
        state.blinkProg += dt / state.blinkDuration;
        if (state.blinkProg >= 1.0) {
          state.blinkActive = false;
          state.blinkProg = 0;
        }
      }

      var t = state.elapsed;
      var a = state.amp;
      var w = 1.55;

      rigGroup.position.y = Math.sin(t * w) * 0.036 * a;
      rigGroup.position.x = Math.sin(t * w * 0.5) * 0.008 * a;
      rigGroup.rotation.z = Math.sin(t * w - 0.55) * 0.011 * a;

      bodyU.uSheenPos.value = ((t * 0.22) % 2.2) - 0.55;

      var velLag1 = -Math.cos(t * w - 0.38);
      var velLag2 = -Math.cos(t * w - 0.62);

      mArmL.rotation.z =  velLag1 * 0.026 * a;
      mArmR.rotation.z = -velLag1 * 0.024 * a;
      mLegR.rotation.z =  velLag2 * 0.028 * a;
      mLegL.rotation.z = -velLag2 * 0.025 * a;

      lHairL.uniforms.uAngle.value  =  velLag1 * 0.042 * a;
      lHairL.uniforms.uRipple.value = Math.sin(t * 2.6 + 0.5) * 0.012 * a;

      lHairR.uniforms.uAngle.value  = -velLag1 * 0.046 * a;
      lHairR.uniforms.uRipple.value = Math.sin(t * 2.4 + 1.3) * 0.014 * a;

      var blinkOp = 0.0;
      if (state.blinkActive) {
        var p = state.blinkProg;
        if (p < 0.35) blinkOp = p / 0.35;
        else if (p < 0.55) blinkOp = 1.0;
        else blinkOp = Math.max(0.0, 1.0 - (p - 0.55) / 0.45);
      }
      eyeMat.opacity = blinkOp;
      mEye.visible = blinkOp > 0.004;

      if (pU) pU.uTime.value = t;
      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(tick);

    return {
      pause: function () { state.paused = true; },
      resume: function () { state.paused = false; lastTs = performance.now(); },
      triggerBlink: function () { state.blinkActive = true; state.blinkProg = 0; },
      destroy: function () {
        state.destroyed = true;
        cancelAnimationFrame(rafId);
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', resize);
        if (io) io.disconnect();
        if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisChange);
        disposables.geometries.forEach(function (g) { g.dispose(); });
        disposables.materials.forEach(function (m) { m.dispose(); });
        disposables.textures.forEach(function (t) { t.dispose(); });
        renderer.dispose();
        stage.remove();
      }
    };
  }

  return mountAegis;
});
