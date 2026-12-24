/*!
 * Lufel.net 2.5D Character Widget — Makoto Yuki (유키 마코토 · Final)
 * Production Three.js / WebGL Module (r128+)
 *
 * Tuned Final Intensities:
 *  - Eye Blue Flame: 0.45 (compact diagonal plume + iris core + rising embers)
 *  - Evoker Gun Sparkle: 0.55 (rigid metallic specular sweep + 4-point star glints)
 *  - Hair Sway: 0.65 (subtle hanging bangs & outer tips, face/headphone locked 0%)
 *  - Back Jacket Sway: 0.85 (subtle traveling coat-hem ripple, torso/left arm locked 0%)
 *  - Whole-Character Vertical Bobbing: 0 (disabled)
 *  - Artwork Quality: 100% lossless original 847x1152 pasted 1:1 into 903x1192 WebP
 */
(function (global) {
  'use strict';

  var IMG_W = 903;
  var IMG_H = 1192;
  var ASPECT = IMG_W / IMG_H;

  var DEFAULT_OPTS = {
    assetBase: '/assets/img/character-25d/makoto',
    artSrc: null,
    maskSrc: null,
    master: 1.0,
    flame: 0.45,
    gun: 0.55,
    hair: 0.65,
    jacket: 0.85,
    maxFps: null,
    maxDpr: null,
    respectReducedMotion: true,
    onReady: null
  };

  var BODY_VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  // Opaque RGB mask: R = hair sway, G = back jacket sway, B = Evoker gun metallic sheen
  var BODY_FRAG = [
    'precision highp float;',
    'uniform sampler2D uMap;',
    'uniform sampler2D uMask;',
    'uniform vec2 uTexel;',
    'uniform float uTime;',
    'uniform float uHairSin1;',
    'uniform float uHairSin2;',
    'uniform float uJacketSin1;',
    'uniform float uJacketCos1;',
    'uniform float uHairAmp;',
    'uniform float uJacketAmp;',
    'uniform float uGunAmp;',
    'uniform float uFlameAmp;',
    'uniform float uSheenPos;',
    'uniform float uFlamePulse;',
    'varying vec2 vUv;',
    '',
    'void main() {',
    '  vec3 m = texture2D(uMask, vUv).rgb;',
    '  float hairW = m.r;',
    '  float jacketW = m.g;',
    '  vec2 uv = vUv;',
    '',
    '  if (hairW > 0.002 && uHairAmp > 0.001) {',
    '    float hWave = sin(vUv.y * 24.0 - uTime * 2.2) * 0.45 + uHairSin1 * 0.55;',
    '    float hCross = uHairSin2 * 0.35;',
    '    vec2 hOff = vec2(',
    '      (hWave * 3.1 + hCross * 1.1) * uTexel.x,',
    '      (hWave * 0.9) * uTexel.y',
    '    ) * hairW * uHairAmp;',
    '    uv -= hOff;',
    '  }',
    '',
    '  if (jacketW > 0.002 && uJacketAmp > 0.001) {',
    '    float rootDist = max(0.0, (vUv.x - 0.715) * 4.0);',
    '    float phase = rootDist * 4.8 - uTime * 2.5;',
    '    float jWave1 = sin(phase);',
    '    float jWave2 = sin(phase * 1.7 + 1.1) * 0.35;',
    '    float jLift = cos(phase * 0.95) * 0.58 + uJacketCos1 * 0.42;',
    '    vec2 jOff = vec2(',
    '      (jWave1 * 3.8 + jWave2 * 1.6 + uJacketSin1 * 1.2) * uTexel.x,',
    '      (jLift * 4.8 + jWave2 * 1.4) * uTexel.y',
    '    ) * jacketW * uJacketAmp;',
    '    uv -= jOff;',
    '  }',
    '',
    '  vec4 col = texture2D(uMap, clamp(uv, vec2(0.001), vec2(0.999)));',
    '  if (col.a < 0.004) discard;',
    '',
    '  float gunW = m.b;',
    '  if (gunW > 0.005 && uGunAmp > 0.001) {',
    '    float diag = (vUv.y - 0.84) * 5.2 + (vUv.x - 0.42) * 2.4;',
    '    float d = diag - uSheenPos;',
    '    float band1 = exp(-d * d * 42.0);',
    '    float band2 = exp(-(d - 0.14) * (d - 0.14) * 160.0) * 0.55;',
    '    float micro = 0.08 * (0.5 + 0.5 * sin(uTime * 3.4 + vUv.y * 45.0));',
    '    float sheen = (band1 * 0.90 + band2 + micro) * gunW * uGunAmp;',
    '    col.rgb += vec3(0.76, 0.92, 1.0) * sheen * 0.68;',
    '  }',
    '',
    '  if (uFlameAmp > 0.001 && vUv.x > 0.532 && vUv.x < 0.625 && vUv.y > 0.835 && vUv.y < 0.896) {',
    '    float blueMask = smoothstep(0.14, 0.34, col.b - col.r) * smoothstep(0.35, 0.65, col.b);',
    '    if (blueMask > 0.005) {',
    '      float flicker = 0.5 + 0.5 * sin(uTime * 8.5 + vUv.x * 65.0 - vUv.y * 52.0);',
    '      float boost = (0.25 + 0.34 * uFlamePulse + 0.20 * flicker) * blueMask * uFlameAmp;',
    '      col.rgb += vec3(0.06, 0.55, 1.0) * boost;',
    '      col.rgb += vec3(0.65, 0.95, 1.0) * boost * 0.26;',
    '    }',
    '  }',
    '',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  var FLAME_FRAG = [
    'precision highp float;',
    'uniform float uTime;',
    'uniform float uIntensity;',
    'uniform float uPulse;',
    'varying vec2 vUv;',
    '',
    'float hash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);',
    '}',
    '',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(',
    '    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),',
    '    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),',
    '    u.y',
    '  );',
    '}',
    '',
    'float fbm(vec2 p) {',
    '  float v = 0.0;',
    '  float a = 0.5;',
    '  for (int i = 0; i < 4; i++) {',
    '    v += a * noise(p);',
    '    p = p * 2.04 + vec2(13.7, 7.3);',
    '    a *= 0.5;',
    '  }',
    '  return v;',
    '}',
    '',
    'void main() {',
    '  vec2 p = vUv - vec2(0.20, 0.28);',
    '  float along = p.x * 0.7944 + p.y * 0.6074;',
    '  float across = -p.x * 0.6074 + p.y * 0.7944;',
    '',
    '  float irisDist = length(p * vec2(1.18, 1.28));',
    '  float irisGlow = exp(-irisDist * irisDist * 62.0) * (0.42 + 0.22 * uPulse);',
    '  float irisRing = exp(-irisDist * irisDist * 18.0) * (0.16 + 0.09 * uPulse);',
    '',
    '  float t = uTime * 3.3;',
    '  float curl = max(0.0, along) * max(0.0, along) * 0.42;',
    '  float aCurve = across - curl;',
    '',
    '  vec2 nUv1 = vec2(along * 7.2 - t, aCurve * 8.5 + sin(along * 10.0 - t * 1.25) * 0.30);',
    '  vec2 nUv2 = vec2(along * 13.0 - t * 1.75, aCurve * 14.0 - t * 0.4);',
    '  float n1 = fbm(nUv1);',
    '  float n2 = noise(nUv2);',
    '',
    '  float startMask = smoothstep(-0.03, 0.04, along);',
    '  float endMask = 1.0 - smoothstep(0.11, 0.43, along + (n1 - 0.5) * 0.16);',
    '  float widthAt = mix(0.052, 0.115, smoothstep(0.0, 0.20, along)) * mix(1.0, 0.30, smoothstep(0.18, 0.42, along));',
    '  float wobble = (n1 - 0.5) * 0.09 * smoothstep(0.02, 0.26, along);',
    '  float crossDist = abs(aCurve + wobble) / max(0.012, widthAt);',
    '',
    '  float plumeBody = startMask * endMask * exp(-crossDist * crossDist * 2.25);',
    '  float tongues = smoothstep(0.26, 0.74, plumeBody * (0.68 + 0.85 * n1) + 0.18 * n2 * plumeBody);',
    '  float hotCore = smoothstep(0.54, 0.90, plumeBody * (0.76 + 0.55 * n2)) * (1.0 - smoothstep(0.06, 0.28, along));',
    '  float wispField = startMask * (1.0 - smoothstep(0.10, 0.48, along)) * exp(-crossDist * crossDist * 0.85) * n1 * 0.50;',
    '',
    '  float embers = 0.0;',
    '  for (int i = 0; i < 6; i++) {',
    '    float fi = float(i);',
    '    float seed = fract(sin(fi * 91.7 + 12.3) * 43758.5453);',
    '    float life = fract(uTime * (0.48 + seed * 0.35) + seed * 5.7);',
    '    float eAlong = 0.04 + life * (0.28 + seed * 0.14);',
    '    float eAcross = (seed - 0.5) * 0.11 + sin(life * 7.5 + fi * 2.1) * 0.032 + life * life * 0.16;',
    '    vec2 ePos = vec2(eAlong, eAcross);',
    '    float ed = length(vec2(along, across) - ePos);',
    '    float fade = smoothstep(0.0, 0.16, life) * (1.0 - smoothstep(0.58, 1.0, life));',
    '    float twinkle = 0.65 + 0.35 * sin(uTime * 11.0 + fi * 4.3);',
    '    embers += exp(-ed * ed * 5600.0) * fade * twinkle;',
    '  }',
    '',
    '  float edgeFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.86, vUv.x)',
    '                 * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.86, vUv.y);',
    '',
    '  vec3 deepBlue  = vec3(0.04, 0.28, 1.00);',
    '  vec3 electric  = vec3(0.02, 0.72, 1.00);',
    '  vec3 whiteHot  = vec3(0.78, 0.97, 1.00);',
    '',
    '  vec3 col = deepBlue * (wispField + irisRing * 1.1)',
    '           + electric * (tongues * 0.94 + irisGlow * 0.85)',
    '           + whiteHot * (hotCore * 0.95 + irisGlow * 0.55 + embers * 1.25);',
    '',
    '  col *= uIntensity * edgeFade;',
    '  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);',
    '  gl_FragColor = vec4(col, alpha);',
    '}'
  ].join('\n');

  var SPARKLE_FRAG = [
    'precision highp float;',
    'uniform float uTime;',
    'uniform float uIntensity;',
    'varying vec2 vUv;',
    '',
    'vec3 starGlint(vec2 uv, vec2 center, float size, float rot, float brightness) {',
    '  if (brightness < 0.005) return vec3(0.0);',
    '  vec2 d = (uv - center) / max(0.001, size);',
    '  float c = cos(rot), s = sin(rot);',
    '  vec2 r = vec2(c * d.x - s * d.y, s * d.x + c * d.y);',
    '  float dist = length(r);',
    '',
    '  float rayH = exp(-abs(r.y) * 14.0) * exp(-abs(r.x) * 2.1);',
    '  float rayV = exp(-abs(r.x) * 14.0) * exp(-abs(r.y) * 2.1);',
    '  vec2 r45 = vec2(r.x - r.y, r.x + r.y) * 0.7071;',
    '  float diag = (exp(-abs(r45.y) * 18.0) * exp(-abs(r45.x) * 3.8)',
    '              + exp(-abs(r45.x) * 18.0) * exp(-abs(r45.y) * 3.8)) * 0.35;',
    '  float core = exp(-dist * dist * 16.0);',
    '  float halo = exp(-dist * dist * 2.8) * 0.28;',
    '',
    '  vec3 tint = vec3(0.62, 0.88, 1.0) * (rayH + rayV + diag + halo)',
    '            + vec3(1.0, 1.0, 1.0) * (core * 1.15 + (rayH + rayV) * 0.35);',
    '  return tint * brightness;',
    '}',
    '',
    'void main() {',
    '  vec2 uv = vec2(vUv.x * 0.386, vUv.y);',
    '',
    '  float p1 = pow(max(0.0, sin(uTime * 1.55 + 0.2)), 10.0);',
    '  float p2 = pow(max(0.0, sin(uTime * 1.55 - 0.85)), 12.0);',
    '  float p3 = pow(max(0.0, sin(uTime * 1.55 - 1.95)), 10.0);',
    '  float p4 = pow(max(0.0, sin(uTime * 1.25 + 2.4)), 14.0);',
    '',
    '  vec3 col = vec3(0.0);',
    '  col += starGlint(uv, vec2(0.57 * 0.386, 0.886), 0.115 * (0.75 + 0.35 * p1), 0.12 + uTime * 0.12, p1 * 1.15);',
    '  col += starGlint(uv, vec2(0.53 * 0.386, 0.602), 0.095 * (0.75 + 0.35 * p2), -0.15 - uTime * 0.10, p2 * 0.95);',
    '  col += starGlint(uv, vec2(0.60 * 0.386, 0.238), 0.100 * (0.75 + 0.35 * p3), 0.22 + uTime * 0.09, p3 * 1.05);',
    '  col += starGlint(uv, vec2(0.29 * 0.386, 0.477), 0.075 * (0.75 + 0.35 * p4), -0.30, p4 * 0.80);',
    '',
    '  float edgeFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x)',
    '                 * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);',
    '',
    '  col *= uIntensity * edgeFade;',
    '  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);',
    '  gl_FragColor = vec4(col, alpha);',
    '}'
  ].join('\n');

  function mountMakoto(container, userOpts) {
    if (!container) throw new Error('[Lufel25D] mountMakoto requires a valid DOM container.');
    var opts = Object.assign({}, DEFAULT_OPTS, userOpts || {});
    var base = String(opts.assetBase || '/assets/img/character-25d/makoto').replace(/\/+$/, '');
    var artSrc = opts.artSrc || (base + '/makoto.webp');
    var maskSrc = opts.maskSrc || (base + '/makoto_mask.png');
    var THREE = global.THREE;

    var stage = document.createElement('div');
    stage.className = 'lufel25d-makoto-stage';
    container.appendChild(stage);

    function showStaticFallback() {
      stage.innerHTML = '';
      var img = document.createElement('img');
      img.className = 'lufel25d-makoto-fallback';
      img.src = artSrc;
      img.alt = '유키 마코토';
      img.decoding = 'async';
      stage.appendChild(img);
      if (typeof opts.onReady === 'function') opts.onReady();
    }

    if (!THREE) {
      showStaticFallback();
      return {
        setIntensities: function () {},
        setViewMode: function () {},
        pause: function () {},
        resume: function () {},
        destroy: function () { if (stage.parentNode) stage.parentNode.removeChild(stage); }
      };
    }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        stencil: false,
        depth: false,
        powerPreference: 'default',
        premultipliedAlpha: true
      });
    } catch (e) {
      showStaticFallback();
      return {
        setIntensities: function () {},
        setViewMode: function () {},
        pause: function () {},
        resume: function () {},
        destroy: function () { if (stage.parentNode) stage.parentNode.removeChild(stage); }
      };
    }

    var isMobile = (global.innerWidth || 1024) < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
    var maxDpr = opts.maxDpr != null ? opts.maxDpr : (isMobile ? 1.5 : 1.75);
    var targetFps = opts.maxFps || (isMobile ? 30 : 60);
    var frameInterval = 1000 / targetFps;
    var vsyncTol = targetFps >= 60 ? 4.0 : 2.5;
    var reducedMotion = !!(opts.respectReducedMotion && global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

    var state = {
      master: opts.master,
      flame: opts.flame,
      gun: opts.gun,
      hair: opts.hair,
      jacket: opts.jacket,
      paused: reducedMotion,
      visible: true,
      destroyed: false
    };

    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, maxDpr));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'lufel25d-makoto-canvas';
    stage.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-ASPECT * 0.5, ASPECT * 0.5, 0.5, -0.5, 0.1, 10);
    camera.position.z = 2;

    var rootGroup = new THREE.Group();
    scene.add(rootGroup);

    var loadedCount = 0;
    var readyFired = false;
    function checkReady() {
      loadedCount += 1;
      if (loadedCount >= 2 && !readyFired && !state.destroyed) {
        readyFired = true;
        renderFrame(0);
        if (typeof opts.onReady === 'function') opts.onReady();
      }
    }

    var loader = new THREE.TextureLoader();
    var bodyTex = loader.load(artSrc, checkReady, undefined, function () {
      if (!readyFired && !state.destroyed) {
        readyFired = true;
        showStaticFallback();
      }
    });
    bodyTex.generateMipmaps = false;
    bodyTex.minFilter = THREE.LinearFilter;
    bodyTex.magFilter = THREE.LinearFilter;
    bodyTex.wrapS = THREE.ClampToEdgeWrapping;
    bodyTex.wrapT = THREE.ClampToEdgeWrapping;

    var maskTex = loader.load(maskSrc, checkReady, undefined, checkReady);
    maskTex.generateMipmaps = false;
    maskTex.minFilter = THREE.LinearFilter;
    maskTex.magFilter = THREE.LinearFilter;
    maskTex.wrapS = THREE.ClampToEdgeWrapping;
    maskTex.wrapT = THREE.ClampToEdgeWrapping;
    maskTex.premultiplyAlpha = false;

    var bodyUniforms = {
      uMap: { value: bodyTex },
      uMask: { value: maskTex },
      uTexel: { value: new THREE.Vector2(1 / IMG_W, 1 / IMG_H) },
      uTime: { value: 0 },
      uHairSin1: { value: 0 },
      uHairSin2: { value: 0 },
      uJacketSin1: { value: 0 },
      uJacketCos1: { value: 0 },
      uHairAmp: { value: state.hair * state.master },
      uJacketAmp: { value: state.jacket * state.master },
      uGunAmp: { value: state.gun * state.master },
      uFlameAmp: { value: state.flame * state.master },
      uSheenPos: { value: -1.5 },
      uFlamePulse: { value: 0.5 }
    };

    var bodyGeo = new THREE.PlaneGeometry(ASPECT, 1.0);
    var bodyMat = new THREE.ShaderMaterial({
      vertexShader: BODY_VERT,
      fragmentShader: BODY_FRAG,
      uniforms: bodyUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false
    });
    var bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    rootGroup.add(bodyMesh);

    function makeOverlayMesh(x0, y0, x1, y1, z, fragShader, uniforms) {
      var u0 = x0 / IMG_W, u1 = x1 / IMG_W;
      var vTop = 1.0 - y0 / IMG_H, vBot = 1.0 - y1 / IMG_H;
      var w = (u1 - u0) * ASPECT;
      var h = (vTop - vBot) * 1.0;
      var cx = ((u0 + u1) * 0.5 - 0.5) * ASPECT;
      var cy = (vBot + vTop) * 0.5 - 0.5;
      var geo = new THREE.PlaneGeometry(w, h);
      var mat = new THREE.ShaderMaterial({
        vertexShader: BODY_VERT,
        fragmentShader: fragShader,
        uniforms: uniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, cy, z);
      return { mesh: mesh, geo: geo, mat: mat };
    }

    var flameUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: state.flame * state.master },
      uPulse: { value: 0.5 }
    };
    var flameObj = makeOverlayMesh(468, 52, 638, 222, 0.02, FLAME_FRAG, flameUniforms);
    rootGroup.add(flameObj.mesh);

    var sparkleUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: state.gun * state.master }
    };
    var sparkleObj = makeOverlayMesh(348, 24, 416, 200, 0.03, SPARKLE_FRAG, sparkleUniforms);
    rootGroup.add(sparkleObj.mesh);

    var targetZoom = 1.0, currentZoom = 1.0;
    var targetPanX = 0.0, currentPanX = 0.0;
    var targetPanY = 0.0, currentPanY = 0.0;

    function resize() {
      if (state.destroyed) return;
      var w = stage.clientWidth || container.clientWidth || 420;
      var h = stage.clientHeight || container.clientHeight || 560;
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);

      var viewAspect = w / h;
      var halfH = 0.5;
      var halfW = ASPECT * 0.5;
      if (viewAspect > ASPECT) {
        halfW = halfH * viewAspect;
      } else {
        halfH = halfW / viewAspect;
      }
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
    }

    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(stage);
    }
    global.addEventListener('resize', resize, { passive: true });
    resize();

    function onVisChange() {
      if (document.hidden) {
        stopLoop();
      } else if (!state.paused && state.visible) {
        startLoop();
      }
    }
    document.addEventListener('visibilitychange', onVisChange);

    var io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (entries) {
        state.visible = entries[0] ? entries[0].isIntersecting : true;
        if (state.visible && !state.paused && !document.hidden) {
          startLoop();
        } else if (!state.visible) {
          stopLoop();
        }
      }, { threshold: 0.05 });
      io.observe(stage);
    }

    var rafId = 0;
    var simTime = 0;
    var lastFrameMs = 0;

    function syncUniforms() {
      var m = state.master;
      var hairA = state.hair * m;
      var jacketA = state.jacket * m;
      var gunA = state.gun * m;
      var flameA = state.flame * m;

      bodyUniforms.uHairAmp.value = hairA;
      bodyUniforms.uJacketAmp.value = jacketA;
      bodyUniforms.uGunAmp.value = gunA;
      bodyUniforms.uFlameAmp.value = flameA;

      flameUniforms.uIntensity.value = flameA;
      flameObj.mesh.visible = flameA > 0.004;

      sparkleUniforms.uIntensity.value = gunA;
      sparkleObj.mesh.visible = gunA > 0.004;
    }

    function renderFrame(dt) {
      if (!state.paused) {
        simTime += dt;
      }

      bodyUniforms.uTime.value = simTime;
      bodyUniforms.uHairSin1.value = Math.sin(simTime * 1.45);
      bodyUniforms.uHairSin2.value = Math.sin(simTime * 2.35 + 1.2);
      bodyUniforms.uJacketSin1.value = Math.sin(simTime * 1.85);
      bodyUniforms.uJacketCos1.value = Math.cos(simTime * 1.65);

      var sheenCycle = (simTime * 0.34) % 1.0;
      bodyUniforms.uSheenPos.value = -0.75 + sheenCycle * 2.35;

      var flamePulse = 0.5 + 0.32 * Math.sin(simTime * 3.8) + 0.18 * Math.sin(simTime * 7.3 + 0.8);
      bodyUniforms.uFlamePulse.value = flamePulse;

      flameUniforms.uTime.value = simTime;
      flameUniforms.uPulse.value = flamePulse;
      sparkleUniforms.uTime.value = simTime;

      syncUniforms();

      if (Math.abs(currentZoom - targetZoom) > 0.0005 || Math.abs(currentPanX - targetPanX) > 0.0005 || Math.abs(currentPanY - targetPanY) > 0.0005) {
        var lerpK = Math.min(1, dt * 8.0);
        currentZoom += (targetZoom - currentZoom) * lerpK;
        currentPanX += (targetPanX - currentPanX) * lerpK;
        currentPanY += (targetPanY - currentPanY) * lerpK;
        camera.zoom = currentZoom;
        camera.position.x = currentPanX;
        camera.position.y = currentPanY;
        camera.updateProjectionMatrix();
      }

      renderer.render(scene, camera);
    }

    function tick(now) {
      if (state.destroyed) return;
      rafId = global.requestAnimationFrame(tick);
      if (lastFrameMs === 0) {
        lastFrameMs = now;
        renderFrame(0.016);
        return;
      }
      var elapsed = now - lastFrameMs;
      if (elapsed + vsyncTol < frameInterval) return;
      lastFrameMs = now;
      var dt = Math.min(elapsed * 0.001, 0.05);
      renderFrame(dt);
    }

    function startLoop() {
      if (rafId || state.destroyed) return;
      lastFrameMs = 0;
      rafId = global.requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (!rafId) return;
      global.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    syncUniforms();
    renderFrame(0);
    if (!state.paused) startLoop();

    return {
      setIntensities: function (next) {
        if (!next) return;
        if (next.master !== undefined) state.master = next.master;
        if (next.flame !== undefined) state.flame = next.flame;
        if (next.gun !== undefined) state.gun = next.gun;
        if (next.hair !== undefined) state.hair = next.hair;
        if (next.jacket !== undefined) state.jacket = next.jacket;
        syncUniforms();
        if (state.paused) renderFrame(0);
      },
      setViewMode: function (mode) {
        if (mode === 'upper') {
          targetZoom = 1.92;
          targetPanX = 0.06;
          targetPanY = 0.245;
        } else if (mode === 'eye') {
          targetZoom = 3.15;
          targetPanX = 0.01;
          targetPanY = 0.345;
        } else {
          targetZoom = 1.0;
          targetPanX = 0.0;
          targetPanY = 0.0;
        }
        if (state.paused) renderFrame(0.25);
      },
      pause: function () {
        state.paused = true;
        stopLoop();
      },
      resume: function () {
        state.paused = false;
        if (state.visible && !document.hidden) startLoop();
      },
      destroy: function () {
        state.destroyed = true;
        stopLoop();
        document.removeEventListener('visibilitychange', onVisChange);
        global.removeEventListener('resize', resize);
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        bodyGeo.dispose(); bodyMat.dispose();
        flameObj.geo.dispose(); flameObj.mat.dispose();
        sparkleObj.geo.dispose(); sparkleObj.mat.dispose();
        bodyTex.dispose(); maskTex.dispose();
        renderer.dispose();
        if (stage.parentNode) stage.parentNode.removeChild(stage);
      }
    };
  }

  global.Lufel25D = global.Lufel25D || {};
  global.Lufel25D.mountMakoto = mountMakoto;
})(typeof window !== 'undefined' ? window : this);
