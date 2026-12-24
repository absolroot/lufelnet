(function (global) {
  'use strict';

  var CANVAS_W = 1280;
  var CANVAS_H = 1569;
  var ASPECT = CANVAS_W / CANVAS_H;

  var LAYER_META = {
    hair_back: { u0: 0.359375, u1: 0.767188, v0: 0.590822, v1: 0.806883, file: 'hair_back.webp', z: -0.04, order: 1 },
    leg_back: { u0: 0.680469, u1: 1.0, v0: 0.005099, v1: 0.560229, file: 'leg_back.webp', z: -0.02, order: 2 },
    tassels: { u0: 0.222656, u1: 0.446875, v0: 0.171447, v1: 0.370937, file: 'tassels.webp', z: -0.01, order: 3 },
    base_body: { u0: 0.022656, u1: 0.766406, v0: 0.0, v1: 1.0, file: 'base_body.webp', z: 0.0, order: 4 },
    head: { u0: 0.250781, u1: 0.465625, v0: 0.626514, v1: 0.854047, file: 'head.webp', z: 0.02, order: 5 },
    eye_blink: { u0: 0.291406, u1: 0.421875, v0: 0.704908, v1: 0.768642, file: 'eye_blink.webp', z: 0.025, order: 6 },
    arm_left: { u0: 0.325781, u1: 0.582812, v0: 0.618228, v1: 0.891651, file: 'arm_left.webp', z: 0.03, order: 7 },
    flower_basket: { u0: 0.0, u1: 0.366406, v0: 0.186106, v1: 0.490758, file: 'flower_basket.webp', z: 0.04, order: 8 }
  };

  var DEFAULT_INTENSITIES = {
    master: 1.0,
    hammock: 1.0,
    breathing: 1.0,
    hair: 1.0,
    head: 1.0,
    arm: 1.0,
    legs: 1.0,
    basket: 1.0,
    tassels: 1.0,
    petal: 1.0,
    blink: 1.0
  };

  function pxToWorld(px, py) {
    return [
      (px / CANVAS_W - 0.5) * ASPECT,
      (1.0 - py / CANVAS_H - 0.5) * 1.0
    ];
  }

  var COMMON_VERT_HELPERS = [
    'vec2 rotateAround(vec2 p, vec2 pivot, float a) {',
    '  float c = cos(a);',
    '  float s = sin(a);',
    '  vec2 d = p - pivot;',
    '  return pivot + vec2(d.x * c - d.y * s, d.x * s + d.y * c);',
    '}'
  ].join('\n');

  var ARC_VERTEX_SHADER = [
    'uniform vec2 uPivot;',
    'uniform vec2 uTipDir;',
    'uniform float uRootLock;',
    'uniform float uLenScale;',
    'uniform float uBaseAngle;',
    'uniform float uTipAngle;',
    'uniform float uWaveAmp;',
    'uniform float uWavePhase;',
    'uniform float uWaveFreq;',
    'uniform vec2 uOffset;',
    'varying vec2 vUv;',
    COMMON_VERT_HELPERS,
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  vec2 lp = pos.xy;',
    '  float dist = max(0.0, dot(lp - uPivot, uTipDir));',
    '  float eff = max(0.0, dist - uRootLock);',
    '  float t = clamp(eff / max(uLenScale, 0.001), 0.0, 1.0);',
    '  float tSmooth = t * t * (3.0 - 2.0 * t);',
    '  float angle = uBaseAngle * tSmooth + uTipAngle * (t * t);',
    '  if (abs(uWaveAmp) > 0.00001) {',
    '    angle += uWaveAmp * sin(uWavePhase - t * uWaveFreq) * (t * t);',
    '  }',
    '  pos.xy = rotateAround(lp, uPivot, angle) + uOffset * tSmooth;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  // Base Body Shader: volume-preserving bust breathing + smooth front knee-bend
  // CRITICAL: No hard `if` cut near the front sandal heel (cUv.x ~ 0.496)!
  // Uses wide smoothstep starting at cUv.x = 0.40 (empty air) so the entire heel swings cleanly!
  var BASE_BODY_VERTEX_SHADER = [
    'uniform float uBreath;',
    'uniform float uBreathUp;',
    'uniform float uLegFrontAngle;',
    'uniform vec2 uLegKneePivot;',
    'uniform vec2 uLegTipDir;',
    'uniform vec4 uUvBounds;',
    'varying vec2 vUv;',
    'varying vec2 vCanvasUv;',
    COMMON_VERT_HELPERS,
    'void main() {',
    '  vUv = uv;',
    '  vec2 cUv = vec2(mix(uUvBounds.x, uUvBounds.y, uv.x), mix(uUvBounds.z, uUvBounds.w, uv.y));',
    '  vCanvasUv = cUv;',
    '  vec3 pos = position;',
    '  if (cUv.x > 0.24 && cUv.x < 0.56 && cUv.y > 0.44 && cUv.y < 0.67) {',
    '    vec2 td = (cUv - vec2(0.41, 0.57)) / vec2(0.14, 0.10);',
    '    float tw = exp(-dot(td, td) * 2.2) * smoothstep(0.67, 0.63, cUv.y) * smoothstep(0.44, 0.50, cUv.y);',
    '    pos.y += uBreath * 0.0022 * tw;',
    '    pos.x += uBreath * 0.0010 * tw;',
    '  }',
    '  if (cUv.x > 0.30 && cUv.x < 0.54 && cUv.y > 0.53 && cUv.y < 0.66) {',
    '    vec2 bd = (cUv - vec2(0.435, 0.602)) / vec2(0.095, 0.055);',
    '    float bw = exp(-dot(bd, bd) * 2.6) * smoothstep(0.658, 0.630, cUv.y);',
    '    float settle = (uBreath >= 0.0) ? uBreath : (uBreath * 0.55);',
    '    pos.y += settle * 0.0038 * bw;',
    '    pos.x += max(0.0, uBreathUp) * 0.0018 * bw * (cUv.x > 0.43 ? 1.0 : -0.4);',
    '  }',
    '  // Smooth front lower-leg & sandal swing (wide horizontal margin u > 0.40 so heel never clips!)',
    '  float xMask = smoothstep(0.40, 0.46, cUv.x);',
    '  float yMask = smoothstep(0.51, 0.47, cUv.y);',
    '  if (xMask > 0.001 && yMask > 0.001) {',
    '    float dist = max(0.0, dot(pos.xy - uLegKneePivot, uLegTipDir));',
    '    float legT = clamp((dist - 0.035) / 0.42, 0.0, 1.0);',
    '    // Exclude hammock net above y=995 (cUv.y > 0.365) on upper-left of shin (cUv.x < 0.61)',
    '    float notHammock = 1.0 - (smoothstep(0.625, 0.590, cUv.x) * smoothstep(0.350, 0.382, cUv.y));',
    '    float w = (legT * legT * (3.0 - 2.0 * legT)) * xMask * yMask * notHammock;',
    '    pos.xy = rotateAround(pos.xy, uLegKneePivot, uLegFrontAngle * w);',
    '  }',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var HEAD_VERTEX_SHADER = [
    'uniform float uSideHairSway;',
    'uniform vec4 uUvBounds;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  vec2 cUv = vec2(mix(uUvBounds.x, uUvBounds.y, uv.x), mix(uUvBounds.z, uUvBounds.w, uv.y));',
    '  vec3 pos = position;',
    '  if (cUv.y < 0.72) {',
    '    float lower = smoothstep(0.72, 0.65, cUv.y);',
    '    float sideMask = smoothstep(0.32, 0.28, cUv.x) + smoothstep(0.39, 0.43, cUv.x);',
    '    sideMask = clamp(sideMask, 0.0, 1.0);',
    '    pos.x += uSideHairSway * 0.0032 * lower * sideMask;',
    '    pos.y += abs(uSideHairSway) * 0.0008 * lower * sideMask;',
    '  }',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var STD_FRAGMENT_SHADER = [
    'uniform sampler2D uMap;',
    'uniform float uOpacity;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 c = texture2D(uMap, vUv);',
    '  c.a *= uOpacity;',
    '  if (c.a < 0.004) discard;',
    '  gl_FragColor = c;',
    '}'
  ].join('\n');

  var BASE_FRAGMENT_SHADER = [
    'uniform sampler2D uMap;',
    'uniform float uOpacity;',
    'uniform float uTime;',
    'varying vec2 vUv;',
    'varying vec2 vCanvasUv;',
    'void main() {',
    '  vec4 c = texture2D(uMap, vUv);',
    '  c.a *= uOpacity;',
    '  if (c.a < 0.004) discard;',
    '  float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));',
    '  float sheen = smoothstep(0.84, 0.98, luma);',
    '  float wave = 0.5 + 0.5 * sin(uTime * 1.45 + vCanvasUv.x * 5.0 - vCanvasUv.y * 4.0);',
    '  c.rgb += vec3(0.032, 0.026, 0.018) * sheen * wave * c.a;',
    '  gl_FragColor = c;',
    '}'
  ].join('\n');

  function makeLayerPlane(meta, segX, segY) {
    var w = (meta.u1 - meta.u0) * ASPECT;
    var h = (meta.v1 - meta.v0) * 1.0;
    var cx = ((meta.u0 + meta.u1) * 0.5 - 0.5) * ASPECT;
    var cy = ((meta.v0 + meta.v1) * 0.5 - 0.5) * 1.0;
    var geo = new THREE.PlaneGeometry(w, h, segX, segY);
    geo.translate(cx, cy, 0);
    return geo;
  }

  function mountMarianBeachflower(container, opts) {
    opts = opts || {};
    if (!container || typeof THREE === 'undefined') {
      return null;
    }

    var isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
    var maxDpr = typeof opts.maxDpr === 'number' ? opts.maxDpr : (isMobile ? 1.75 : 2.0);
    var targetFps = typeof opts.targetFps === 'number' ? opts.targetFps : (isMobile ? 30 : 60);
    var frameInterval = 1000 / targetFps;
    var vsyncTol = targetFps >= 60 ? 4.0 : 2.5;
    var assetBase = (opts.assetBase || '').replace(/\/+$/, '');
    var assetMap = opts.assetMap || null;

    var reducedMotion = false;
    try {
      reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {}

    var intensities = Object.assign({}, DEFAULT_INTENSITIES, opts.intensities || {});

    var canvas = document.createElement('canvas');
    canvas.className = 'marian-beachflower-25d-canvas';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: false,
        stencil: false,
        depth: false,
        powerPreference: 'default',
        premultipliedAlpha: true
      });
    } catch (err) {
      if (opts.fallbackImage) {
        var img = document.createElement('img');
        img.src = opts.fallbackImage;
        img.alt = 'Marian Beachflower';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'contain';
        container.innerHTML = '';
        container.appendChild(img);
      }
      return null;
    }

    renderer.setClearColor(0x000000, 0);
    var scene = new THREE.Scene();

    var viewHalfH = 0.525;
    var viewHalfW = viewHalfH * ASPECT;
    var camera = new THREE.OrthographicCamera(-viewHalfW, viewHalfW, viewHalfH, -viewHalfH, -10, 10);
    camera.position.z = 5;

    function resize() {
      var rect = container.getBoundingClientRect();
      var cw = Math.max(1, Math.round(rect.width || 600));
      var ch = Math.max(1, Math.round(rect.height || 735));
      var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(cw, ch, false);

      var containerAspect = cw / ch;
      if (containerAspect > ASPECT) {
        var halfH = viewHalfH;
        var halfW = halfH * containerAspect;
        camera.left = -halfW;
        camera.right = halfW;
        camera.top = halfH;
        camera.bottom = -halfH;
      } else {
        var halfW2 = viewHalfW;
        var halfH2 = halfW2 / containerAspect;
        camera.left = -halfW2;
        camera.right = halfW2;
        camera.top = halfH2;
        camera.bottom = -halfH2;
      }
      camera.updateProjectionMatrix();
    }
    resize();

    var hammockPivot = pxToWorld(180, -140);
    var hammockGroup = new THREE.Group();
    hammockGroup.position.set(hammockPivot[0], hammockPivot[1], 0);
    scene.add(hammockGroup);

    var rigGroup = new THREE.Group();
    rigGroup.position.set(-hammockPivot[0], -hammockPivot[1], 0);
    hammockGroup.add(rigGroup);

    var neckPivot = pxToWorld(435, 505);
    var headGroup = new THREE.Group();
    headGroup.position.set(neckPivot[0], neckPivot[1], 0);
    rigGroup.add(headGroup);

    var headOffsetGroup = new THREE.Group();
    headOffsetGroup.position.set(-neckPivot[0], -neckPivot[1], 0);
    headGroup.add(headOffsetGroup);

    var textures = {};
    var materials = [];
    var geometries = [];
    var meshes = {};
    var uniforms = {};
    var petalNodes = [];

    var loader = new THREE.TextureLoader();
    var layerNames = Object.keys(LAYER_META);
    var allAssets = layerNames.concat(['petal_sprite']);
    var loadedCount = 0;
    var destroyed = false;

    function getAssetUrl(name) {
      var file = LAYER_META[name] ? LAYER_META[name].file : (name + '.webp');
      if (assetMap && assetMap[file]) return assetMap[file];
      if (assetMap && assetMap[name]) return assetMap[name];
      return assetBase ? (assetBase + '/' + file) : file;
    }

    function normalize2(x, y) {
      var l = Math.hypot(x, y) || 1;
      return new THREE.Vector2(x / l, y / l);
    }

    // 7 drifting summer daisy petals (varied size, depth, speed, phase, opacity)
    var PETAL_SPECS = [
      { startX: -0.32, startY:  0.34, vx: 0.055, vy: -0.022, size: 0.028, z:  0.06, phase: 0.0, spin:  1.1, op: 0.88 },
      { startX: -0.18, startY:  0.14, vx: 0.048, vy: -0.026, size: 0.022, z: -0.06, phase: 1.7, spin: -0.9, op: 0.72 },
      { startX:  0.12, startY:  0.38, vx: 0.062, vy: -0.028, size: 0.025, z:  0.06, phase: 3.1, spin:  1.4, op: 0.84 },
      { startX: -0.36, startY: -0.05, vx: 0.052, vy: -0.018, size: 0.030, z:  0.07, phase: 4.5, spin: -1.2, op: 0.90 },
      { startX:  0.04, startY: -0.18, vx: 0.045, vy: -0.024, size: 0.020, z: -0.06, phase: 2.3, spin:  0.8, op: 0.68 },
      { startX:  0.24, startY:  0.12, vx: 0.058, vy: -0.020, size: 0.026, z:  0.06, phase: 5.4, spin: -1.3, op: 0.80 },
      { startX: -0.06, startY:  0.46, vx: 0.050, vy: -0.030, size: 0.024, z: -0.05, phase: 0.9, spin:  1.0, op: 0.75 }
    ];

    function buildSceneMeshes() {
      // 1. hair_back
      var hairPivot = pxToWorld(500, 485);
      uniforms.hair_back = {
        uMap: { value: textures.hair_back },
        uOpacity: { value: 1.0 },
        uPivot: { value: new THREE.Vector2(hairPivot[0], hairPivot[1]) },
        uTipDir: { value: normalize2(0.98, 0.18) },
        uRootLock: { value: 0.065 },
        uLenScale: { value: 0.34 },
        uBaseAngle: { value: 0.0 },
        uTipAngle: { value: 0.0 },
        uWaveAmp: { value: 0.0 },
        uWavePhase: { value: 0.0 },
        uWaveFreq: { value: 3.4 },
        uOffset: { value: new THREE.Vector2(0, 0) }
      };
      var geoHair = makeLayerPlane(LAYER_META.hair_back, 16, 12);
      var matHair = new THREE.ShaderMaterial({
        uniforms: uniforms.hair_back,
        vertexShader: ARC_VERTEX_SHADER,
        fragmentShader: STD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshHair = new THREE.Mesh(geoHair, matHair);
      meshHair.position.z = LAYER_META.hair_back.z;
      meshHair.renderOrder = LAYER_META.hair_back.order;
      rigGroup.add(meshHair);
      meshes.hair_back = meshHair;
      geometries.push(geoHair);
      materials.push(matHair);

      // 2. leg_back
      var legBackPivot = pxToWorld(965, 780);
      uniforms.leg_back = {
        uMap: { value: textures.leg_back },
        uOpacity: { value: 1.0 },
        uPivot: { value: new THREE.Vector2(legBackPivot[0], legBackPivot[1]) },
        uTipDir: { value: normalize2(0.38, -0.92) },
        uRootLock: { value: 0.065 },
        uLenScale: { value: 0.48 },
        uBaseAngle: { value: 0.0 },
        uTipAngle: { value: 0.0 },
        uWaveAmp: { value: 0.0 },
        uWavePhase: { value: 0.0 },
        uWaveFreq: { value: 2.0 },
        uOffset: { value: new THREE.Vector2(0, 0) }
      };
      var geoLegB = makeLayerPlane(LAYER_META.leg_back, 12, 16);
      var matLegB = new THREE.ShaderMaterial({
        uniforms: uniforms.leg_back,
        vertexShader: ARC_VERTEX_SHADER,
        fragmentShader: STD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshLegB = new THREE.Mesh(geoLegB, matLegB);
      meshLegB.position.z = LAYER_META.leg_back.z;
      meshLegB.renderOrder = LAYER_META.leg_back.order;
      rigGroup.add(meshLegB);
      meshes.leg_back = meshLegB;
      geometries.push(geoLegB);
      materials.push(matLegB);

      // 3. tassels
      var tasselPivot = pxToWorld(435, 1065);
      uniforms.tassels = {
        uMap: { value: textures.tassels },
        uOpacity: { value: 1.0 },
        uPivot: { value: new THREE.Vector2(tasselPivot[0], tasselPivot[1]) },
        uTipDir: { value: normalize2(0.10, -0.995) },
        uRootLock: { value: 0.020 },
        uLenScale: { value: 0.16 },
        uBaseAngle: { value: 0.0 },
        uTipAngle: { value: 0.0 },
        uWaveAmp: { value: 0.0 },
        uWavePhase: { value: 0.0 },
        uWaveFreq: { value: 3.0 },
        uOffset: { value: new THREE.Vector2(0, 0) }
      };
      var geoTas = makeLayerPlane(LAYER_META.tassels, 12, 12);
      var matTas = new THREE.ShaderMaterial({
        uniforms: uniforms.tassels,
        vertexShader: ARC_VERTEX_SHADER,
        fragmentShader: STD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshTas = new THREE.Mesh(geoTas, matTas);
      meshTas.position.z = LAYER_META.tassels.z;
      meshTas.renderOrder = LAYER_META.tassels.order;
      rigGroup.add(meshTas);
      meshes.tassels = meshTas;
      geometries.push(geoTas);
      materials.push(matTas);

      // 4. base_body (32x36 subdivisions for silky-smooth front knee bend)
      var kneeFront = pxToWorld(885, 790);
      var bm = LAYER_META.base_body;
      uniforms.base_body = {
        uMap: { value: textures.base_body },
        uOpacity: { value: 1.0 },
        uTime: { value: 0.0 },
        uBreath: { value: 0.0 },
        uBreathUp: { value: 0.0 },
        uLegFrontAngle: { value: 0.0 },
        uLegKneePivot: { value: new THREE.Vector2(kneeFront[0], kneeFront[1]) },
        uLegTipDir: { value: normalize2(-0.24, -0.97) },
        uUvBounds: { value: new THREE.Vector4(bm.u0, bm.u1, bm.v0, bm.v1) }
      };
      var geoBase = makeLayerPlane(bm, 32, 36);
      var matBase = new THREE.ShaderMaterial({
        uniforms: uniforms.base_body,
        vertexShader: BASE_BODY_VERTEX_SHADER,
        fragmentShader: BASE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshBase = new THREE.Mesh(geoBase, matBase);
      meshBase.position.z = bm.z;
      meshBase.renderOrder = bm.order;
      rigGroup.add(meshBase);
      meshes.base_body = meshBase;
      geometries.push(geoBase);
      materials.push(matBase);

      // 5. head
      var hm = LAYER_META.head;
      uniforms.head = {
        uMap: { value: textures.head },
        uOpacity: { value: 1.0 },
        uSideHairSway: { value: 0.0 },
        uUvBounds: { value: new THREE.Vector4(hm.u0, hm.u1, hm.v0, hm.v1) }
      };
      var geoHead = makeLayerPlane(hm, 14, 14);
      var matHead = new THREE.ShaderMaterial({
        uniforms: uniforms.head,
        vertexShader: HEAD_VERTEX_SHADER,
        fragmentShader: STD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshHead = new THREE.Mesh(geoHead, matHead);
      meshHead.position.z = hm.z;
      meshHead.renderOrder = hm.order;
      headOffsetGroup.add(meshHead);
      meshes.head = meshHead;
      geometries.push(geoHead);
      materials.push(matHead);

      // 6. eye_blink
      uniforms.eye_blink = {
        uMap: { value: textures.eye_blink },
        uOpacity: { value: 0.0 }
      };
      var geoEye = makeLayerPlane(LAYER_META.eye_blink, 1, 1);
      var matEye = new THREE.ShaderMaterial({
        uniforms: uniforms.eye_blink,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: STD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshEye = new THREE.Mesh(geoEye, matEye);
      meshEye.position.z = LAYER_META.eye_blink.z;
      meshEye.renderOrder = LAYER_META.eye_blink.order;
      meshEye.visible = false;
      headOffsetGroup.add(meshEye);
      meshes.eye_blink = meshEye;
      geometries.push(geoEye);
      materials.push(matEye);

      // 7. arm_left
      var armPivot = pxToWorld(535, 540);
      uniforms.arm_left = {
        uMap: { value: textures.arm_left },
        uOpacity: { value: 1.0 },
        uPivot: { value: new THREE.Vector2(armPivot[0], armPivot[1]) },
        uTipDir: { value: normalize2(0.45, 0.89) },
        uRootLock: { value: 0.032 },
        uLenScale: { value: 0.24 },
        uBaseAngle: { value: 0.0 },
        uTipAngle: { value: 0.0 },
        uWaveAmp: { value: 0.0 },
        uWavePhase: { value: 0.0 },
        uWaveFreq: { value: 1.0 },
        uOffset: { value: new THREE.Vector2(0, 0) }
      };
      var geoArm = makeLayerPlane(LAYER_META.arm_left, 12, 12);
      var matArm = new THREE.ShaderMaterial({
        uniforms: uniforms.arm_left,
        vertexShader: ARC_VERTEX_SHADER,
        fragmentShader: STD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshArm = new THREE.Mesh(geoArm, matArm);
      meshArm.position.z = LAYER_META.arm_left.z;
      meshArm.renderOrder = LAYER_META.arm_left.order;
      rigGroup.add(meshArm);
      meshes.arm_left = meshArm;
      geometries.push(geoArm);
      materials.push(matArm);

      // 8. flower_basket
      var bskPivot = pxToWorld(245, 835);
      uniforms.flower_basket = {
        uMap: { value: textures.flower_basket },
        uOpacity: { value: 1.0 },
        uPivot: { value: new THREE.Vector2(bskPivot[0], bskPivot[1]) },
        uTipDir: { value: normalize2(0.0, -1.0) },
        uRootLock: { value: 0.018 },
        uLenScale: { value: 0.24 },
        uBaseAngle: { value: 0.0 },
        uTipAngle: { value: 0.0 },
        uWaveAmp: { value: 0.0 },
        uWavePhase: { value: 0.0 },
        uWaveFreq: { value: 1.0 },
        uOffset: { value: new THREE.Vector2(0, 0) }
      };
      var geoBsk = makeLayerPlane(LAYER_META.flower_basket, 12, 12);
      var matBsk = new THREE.ShaderMaterial({
        uniforms: uniforms.flower_basket,
        vertexShader: ARC_VERTEX_SHADER,
        fragmentShader: STD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      var meshBsk = new THREE.Mesh(geoBsk, matBsk);
      meshBsk.position.z = LAYER_META.flower_basket.z;
      meshBsk.renderOrder = LAYER_META.flower_basket.order;
      rigGroup.add(meshBsk);
      meshes.flower_basket = meshBsk;
      geometries.push(geoBsk);
      materials.push(matBsk);

      // 9. Multi-petal summer breeze field (7 crisp petals sharing 1 geometry)
      var geoPetal = new THREE.PlaneGeometry(1, 1);
      geometries.push(geoPetal);
      PETAL_SPECS.forEach(function (spec) {
        var uPet = {
          uMap: { value: textures.petal_sprite },
          uOpacity: { value: spec.op }
        };
        var matPet = new THREE.ShaderMaterial({
          uniforms: uPet,
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: STD_FRAGMENT_SHADER,
          transparent: true,
          depthWrite: false
        });
        var mPet = new THREE.Mesh(geoPetal, matPet);
        mPet.scale.set(spec.size, spec.size, 1);
        mPet.position.set(spec.startX, spec.startY, spec.z);
        mPet.renderOrder = spec.z > 0 ? 12 : 0;
        scene.add(mPet);
        materials.push(matPet);
        petalNodes.push({ mesh: mPet, spec: spec, uOpacity: uPet.uOpacity });
      });
    }

    var blinkTimer = 2.6;
    var blinkActive = false;
    var blinkElapsed = 0.0;
    var blinkDuration = 0.21;
    var blinkDoublePending = false;

    function triggerBlink() {
      blinkActive = true;
      blinkElapsed = 0.0;
    }

    function updateBlink(dt, blinkScale) {
      if (blinkScale <= 0.01) {
        uniforms.eye_blink.uOpacity.value = 0.0;
        meshes.eye_blink.visible = false;
        return;
      }
      if (!blinkActive) {
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkActive = true;
          blinkElapsed = 0.0;
          blinkDoublePending = (Math.random() < 0.26);
        }
      }
      var op = 0.0;
      if (blinkActive) {
        blinkElapsed += dt;
        var p = blinkElapsed / blinkDuration;
        if (p >= 1.0) {
          blinkActive = false;
          if (blinkDoublePending) {
            blinkDoublePending = false;
            blinkTimer = 0.14;
          } else {
            blinkTimer = 2.8 + Math.random() * 2.8;
          }
          op = 0.0;
        } else if (p < 0.36) {
          var k = p / 0.36;
          op = k * k * (3.0 - 2.0 * k);
        } else if (p < 0.52) {
          op = 1.0;
        } else {
          var k2 = 1.0 - (p - 0.52) / 0.48;
          op = k2 * k2 * (3.0 - 2.0 * k2);
        }
      }
      op = Math.min(1.0, op * Math.min(1.5, blinkScale));
      uniforms.eye_blink.uOpacity.value = op;
      meshes.eye_blink.visible = (op > 0.004);
    }

    var simTime = 0.0;
    var paused = false;
    var visibleInViewport = true;
    var tabVisible = !document.hidden;
    var rafId = 0;
    var lastFrameTs = 0;
    var ready = false;

    function wrapRange(v, minV, maxV) {
      var span = maxV - minV;
      var r = (v - minV) % span;
      if (r < 0) r += span;
      return minV + r;
    }

    function applyPose(t, dt) {
      var m = reducedMotion ? 0.0 : intensities.master;
      var wHammock = 1.05;
      var wBreath = 1.55;
      var wBreeze = 1.85;

      var sinH = Math.sin(t * wHammock);
      var velH = Math.cos(t * wHammock - 0.35);
      var sinB = Math.sin(t * wBreath);
      var sinB2 = Math.sin(t * wBreath - 0.30);
      var sinW = Math.sin(t * wBreeze);
      var sinW2 = Math.sin(t * 2.75 + 0.8);

      var hScale = m * intensities.hammock * 1.30;
      hammockGroup.rotation.z = sinH * 0.0068 * hScale;
      hammockGroup.position.y = hammockPivot[1] + Math.sin(t * wHammock * 2.0 - 0.5) * 0.0028 * hScale;

      var bScale = m * intensities.breathing;
      uniforms.base_body.uTime.value = t;
      uniforms.base_body.uBreath.value = sinB * bScale;
      uniforms.base_body.uBreathUp.value = Math.max(0.0, sinB) * bScale;

      var hairScale = m * intensities.hair * 1.80;
      uniforms.hair_back.uBaseAngle.value = (sinW * 0.036 + velH * 0.016) * hairScale;
      uniforms.hair_back.uTipAngle.value = (Math.sin(t * wBreeze - 0.55) * 0.032 + sinW2 * 0.014) * hairScale;
      uniforms.hair_back.uWaveAmp.value = 0.022 * hairScale;
      uniforms.hair_back.uWavePhase.value = t * 2.35;

      var headScale = m * intensities.head;
      headGroup.rotation.z = (sinH * 0.0060 + sinB2 * 0.0032) * headScale;
      headGroup.position.y = neckPivot[1] + sinB * 0.0010 * headScale;
      uniforms.head.uSideHairSway.value = (sinW * 0.7 + velH * 0.4) * hairScale;

      var armScale = m * intensities.arm * 2.00;
      uniforms.arm_left.uBaseAngle.value = (sinB2 * 0.0095 + sinH * 0.0030) * armScale;
      uniforms.arm_left.uTipAngle.value = Math.sin(t * wBreath - 0.55) * 0.0045 * armScale;

      var legScale = m * intensities.legs;
      uniforms.base_body.uLegFrontAngle.value = (Math.sin(t * 1.25) * 0.026 + velH * 0.010) * legScale;
      uniforms.leg_back.uBaseAngle.value = (Math.sin(t * 1.25 + 2.45) * 0.028 - velH * 0.010) * legScale;
      uniforms.leg_back.uTipAngle.value = Math.sin(t * 1.25 + 1.90) * 0.012 * legScale;

      var bskScale = m * intensities.basket;
      uniforms.flower_basket.uBaseAngle.value = (velH * 0.018 + sinW * 0.006) * bskScale;

      var tasScale = m * intensities.tassels * 1.40;
      uniforms.tassels.uBaseAngle.value = (Math.cos(t * wHammock - 0.45) * 0.042 + sinW * 0.020) * tasScale;
      uniforms.tassels.uTipAngle.value = Math.sin(t * 2.1 - 0.6) * 0.024 * tasScale;
      uniforms.tassels.uWaveAmp.value = 0.016 * tasScale;
      uniforms.tassels.uWavePhase.value = t * 2.6;

      // Multi-petal breeze drift with smooth edge fade-in/out
      var petScale = m * intensities.petal * 1.80;
      var showPetals = petScale > 0.01;
      for (var i = 0; i < petalNodes.length; i++) {
        var pn = petalNodes[i];
        pn.mesh.visible = showPetals;
        if (!showPetals) continue;
        var sp = pn.spec;
        var pt = t * (0.65 + 0.35 * petScale);
        var x = wrapRange(sp.startX + pt * sp.vx, -0.46, 0.46);
        var y = wrapRange(sp.startY + pt * sp.vy + Math.sin(pt * 1.3 + sp.phase) * 0.028, -0.50, 0.52);
        pn.mesh.position.x = x;
        pn.mesh.position.y = y;
        pn.mesh.rotation.z = sp.phase + pt * sp.spin;
        // Subtle 3D tumble feel via non-uniform X scale flutter
        var flutter = 0.55 + 0.45 * Math.abs(Math.cos(pt * 1.6 + sp.phase));
        pn.mesh.scale.set(sp.size * flutter, sp.size, 1);
        // Smooth fade near horizontal/vertical viewport edges
        var edgeX = Math.min(1.0, (0.46 - Math.abs(x)) / 0.09);
        var edgeY = Math.min(1.0, (0.50 - Math.abs(y)) / 0.10);
        pn.uOpacity.value = sp.op * Math.max(0.0, Math.min(edgeX, edgeY)) * Math.min(1.0, petScale);
      }

      updateBlink(dt, m * intensities.blink);
    }

    function renderFrame(ts) {
      if (destroyed) return;
      rafId = requestAnimationFrame(renderFrame);
      if (paused || !visibleInViewport || !tabVisible || !ready) return;

      if (lastFrameTs === 0) lastFrameTs = ts;
      var elapsedMs = ts - lastFrameTs;
      if (elapsedMs + vsyncTol < frameInterval) return;

      var dt = Math.min(0.05, elapsedMs / 1000.0);
      lastFrameTs = ts;
      simTime += dt;

      applyPose(simTime, dt);
      renderer.render(scene, camera);
    }

    function onLoadedOne() {
      loadedCount += 1;
      if (loadedCount === allAssets.length && !destroyed) {
        buildSceneMeshes();
        ready = true;
        applyPose(0.0, 0.0);
        renderer.render(scene, camera);
        if (typeof opts.onReady === 'function') opts.onReady();
        rafId = requestAnimationFrame(renderFrame);
      }
    }

    allAssets.forEach(function (name) {
      var url = getAssetUrl(name);
      loader.load(
        url,
        function (tex) {
          tex.generateMipmaps = false;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.needsUpdate = true;
          textures[name] = tex;
          onLoadedOne();
        },
        undefined,
        function () {
          if (typeof opts.onError === 'function') opts.onError(name);
        }
      );
    });

    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(function () {
        if (!destroyed) resize();
      });
      ro.observe(container);
    } else {
      window.addEventListener('resize', resize);
    }

    var io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (entries) {
        visibleInViewport = entries[0] ? entries[0].isIntersecting : true;
        if (visibleInViewport) lastFrameTs = 0;
      }, { threshold: 0.01 });
      io.observe(container);
    }

    function onVisChange() {
      tabVisible = !document.hidden;
      if (tabVisible) lastFrameTs = 0;
    }
    document.addEventListener('visibilitychange', onVisChange);

    return {
      pause: function () { paused = true; },
      resume: function () { paused = false; lastFrameTs = 0; },
      triggerBlink: triggerBlink,
      setLayerIntensity: function (key, val) {
        if (Object.prototype.hasOwnProperty.call(intensities, key)) {
          intensities[key] = Math.max(0, Math.min(2.5, Number(val) || 0));
          if (ready && paused) {
            applyPose(simTime, 0);
            renderer.render(scene, camera);
          }
        }
      },
      getLayerIntensities: function () {
        return Object.assign({}, intensities);
      },
      resetIntensities: function () {
        Object.keys(DEFAULT_INTENSITIES).forEach(function (k) {
          intensities[k] = DEFAULT_INTENSITIES[k];
        });
      },
      destroy: function () {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        document.removeEventListener('visibilitychange', onVisChange);
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', resize);
        if (io) io.disconnect();
        geometries.forEach(function (g) { g.dispose(); });
        materials.forEach(function (m) { m.dispose(); });
        Object.keys(textures).forEach(function (k) {
          if (textures[k]) textures[k].dispose();
        });
        renderer.dispose();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  global.Lufel25D = global.Lufel25D || {};
  global.Lufel25D.mountMarianBeachflower = mountMarianBeachflower;
})(typeof window !== 'undefined' ? window : this);
