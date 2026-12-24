(function (global) {
  'use strict';

  var ORIG_W = 1343;
  var ORIG_H = 1312;
  var CHAR_W = ORIG_W / ORIG_H; // 1.023628
  var CHAR_H = 1.0;

  // Tight-cropped padded layer UV bounds in original normalized space (u: left->right, v: bottom->top)
  var LAYER_META = {
    wing_back:        { u0: 0.29039464, u1: 0.46314222, v0: 0.63414634, v1: 0.75914634, segX: 10, segY: 8 , order: 4  },
    wing_front:       { u0: 0.69173492, u1: 1.01489203, v0: 0.69207317, v1: 0.93597561, segX: 14, segY: 10, order: 5  },
    tail:             { u0: 0.59270290, u1: 0.99925540, v0: -0.01524390, v1: 0.35746951, segX: 12, segY: 12, order: 6  },
    leg_back_right:   { u0: -0.01489203, u1: 0.54728220, v0: -0.00076220, v1: 0.43978659, segX: 10, segY: 10, order: 7  },
    base_body:        { u0: 0.40580789, u1: 0.81608340, v0: 0.01295732, v1: 0.85594512, segX: 12, segY: 14, order: 10 },
    dog_tag:          { u0: 0.50856292, u1: 0.57408786, v0: 0.45884146, v1: 0.54954268, segX: 4 , segY: 6 , order: 11 },
    front_leg_raised: { u0: 0.53834698, u1: 0.83693224, v0: 0.40243902, v1: 0.78429878, segX: 10, segY: 10, order: 13 },
    ear_back:         { u0: 0.36783321, u1: 0.49367089, v0: 0.87804878, v1: 1.01524390, segX: 12, segY: 12, order: 14 },
    head:             { u0: 0.05212211, u1: 0.70737156, v0: 0.61509146, v1: 0.98323171, segX: 8 , segY: 8 , order: 15 },
    ear_front:        { u0: 0.45867461, u1: 0.65748325, v0: 0.85289634, v1: 1.01524390, segX: 12, segY: 12, order: 16 },
    eye_blink:        { u0: 0.41399851, u1: 0.48399106, v0: 0.87957317, v1: 0.92530488, segX: 2,  segY: 2,  order: 17 }
  };

  // True anatomical joint pivots in character-centered world coordinates
  function uvToWorld(u, v) {
    return [(u - 0.5) * CHAR_W, (v - 0.5) * CHAR_H];
  }

  var PIVOTS = {
    wing_back:        uvToWorld(578 / ORIG_W, 1.0 - 412 / ORIG_H),
    wing_front:       uvToWorld(1060 / ORIG_W, 1.0 - 285 / ORIG_H),
    tail:             uvToWorld(895 / ORIG_W, 1.0 - 1055 / ORIG_H),
    leg_back_right:   uvToWorld(615 / ORIG_W, 1.0 - 865 / ORIG_H),
    dog_tag:          uvToWorld(728 / ORIG_W, 1.0 - 618 / ORIG_H),
    front_leg_raised: uvToWorld(998 / ORIG_W, 1.0 - 425 / ORIG_H),
    head:             uvToWorld(710 / ORIG_W, 1.0 - 340 / ORIG_H),
    ear_back:         uvToWorld(580 / ORIG_W, 1.0 - 68 / ORIG_H),
    ear_front:        uvToWorld(725 / ORIG_W, 1.0 - 99 / ORIG_H)
  };

  var DEFAULT_INTENSITIES = {
    master: 1.0,
    body: 1.0,
    head: 1.0,
    ears: 1.0,
    wings: 1.0,
    front_arm: 1.0,
    hind_leg: 1.0,
    tail: 1.0,
    accessories: 1.0
  };

  // Shared length-preserving 2D arc-rotation vertex shader for articulated layers
  var ARC_VERTEX_SHADER = [
    'uniform vec2 uPivot;',
    'uniform vec2 uTipDir;',
    'uniform float uUseDir;',
    'uniform float uAngle;',
    'uniform float uBend;',
    'uniform float uWaveAmp;',
    'uniform float uWavePhase;',
    'uniform float uRadius;',
    'uniform float uRootLock;',
    'varying vec2 vUv;',
    'vec2 rotateAround(vec2 p, vec2 piv, float a) {',
    '  float c = cos(a);',
    '  float s = sin(a);',
    '  vec2 d = p - piv;',
    '  return piv + vec2(d.x * c - d.y * s, d.x * s + d.y * c);',
    '}',
    'void main() {',
    '  vUv = uv;',
    '  vec2 localPos = position.xy;',
    '  float dist = uUseDir > 0.5 ? max(0.0, dot(localPos - uPivot, uTipDir)) : length(localPos - uPivot);',
    '  float t = clamp((dist - uRootLock) / max(uRadius, 0.001), 0.0, 1.0);',
    '  float flex = t * t;',
    '  float wave = sin(uWavePhase - t * 3.2) * uWaveAmp * flex;',
    '  float baseRamp = uUseDir > 0.5 ? smoothstep(0.0, 0.85, t) : smoothstep(0.0, 0.35, t);',
    '  float totalAngle = uAngle * baseRamp + uBend * flex + wave;',
    '  vec2 rotPos = rotateAround(localPos, uPivot, totalAngle);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(rotPos, position.z, 1.0);',
    '}'
  ].join('\n');

  // Rigid-pivot arc shader (for front_leg_raised, leg_back_right, dog_tag — pure joint rotation + subtle tip follow-through)
  var JOINT_VERTEX_SHADER = [
    'uniform vec2 uPivot;',
    'uniform float uAngle;',
    'uniform float uTipLag;',
    'uniform float uRadius;',
    'varying vec2 vUv;',
    'vec2 rotateAround(vec2 p, vec2 piv, float a) {',
    '  float c = cos(a);',
    '  float s = sin(a);',
    '  vec2 d = p - piv;',
    '  return piv + vec2(d.x * c - d.y * s, d.x * s + d.y * c);',
    '}',
    'void main() {',
    '  vUv = uv;',
    '  float dist = length(position.xy - uPivot);',
    '  float t = clamp(dist / max(uRadius, 0.001), 0.0, 1.0);',
    '  float totalAngle = uAngle + uTipLag * (t * t);',
    '  vec2 rotPos = rotateAround(position.xy, uPivot, totalAngle);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(rotPos, position.z, 1.0);',
    '}'
  ].join('\n');

  // Base body shader: subtle torso breathing ONLY in ribcage zone + collar blue orb pulse
  var BODY_VERTEX_SHADER = [
    'uniform float uBreath;',
    'varying vec2 vUv;',
    'varying vec2 vOrigUv;',
    'uniform vec4 uUvBounds;',
    'void main() {',
    '  vUv = uv;',
    '  vec2 origUv = vec2(mix(uUvBounds.x, uUvBounds.y, uv.x), mix(uUvBounds.z, uUvBounds.w, uv.y));',
    '  vOrigUv = origUv;',
    '  vec3 pos = position;',
    '  // Guard breathing strictly to chest/ribcage (u: 0.44..0.82, v: 0.34..0.72), zero distortion on collar/legs',
    '  if (origUv.x > 0.44 && origUv.x < 0.82 && origUv.y > 0.34 && origUv.y < 0.72) {',
    '    float wx = sin(clamp((origUv.x - 0.44) / 0.38, 0.0, 1.0) * 3.14159265);',
    '    float wy = sin(clamp((origUv.y - 0.34) / 0.38, 0.0, 1.0) * 3.14159265);',
    '    float mask = wx * wy;',
    '    if (mask > 0.001) {',
    '      pos.y += uBreath * mask * 0.0065;',
    '      pos.x += uBreath * mask * (origUv.x - 0.62) * 0.018;',
    '    }',
    '  }',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var BODY_FRAGMENT_SHADER = [
    'uniform sampler2D uMap;',
    'uniform float uOrbGlow;',
    'varying vec2 vUv;',
    'varying vec2 vOrigUv;',
    'void main() {',
    '  vec4 col = texture2D(uMap, vUv);',
    '  if (col.a < 0.004) discard;',
    '  // Subtle Evoker collar blue orb pulse (optical only, zero geometry warp)',
    '  if (uOrbGlow > 0.001) {',
    '    vec2 dOrb = (vOrigUv - vec2(0.6865, 0.7599)) * vec2(1.0236, 1.0);',
    '    float r2 = dot(dOrb, dOrb);',
    '    if (r2 < 0.0022) {',
    '      float orbMask = smoothstep(0.0022, 0.0002, r2);',
    '      float blueHint = clamp((col.b - col.r) * 2.2, 0.0, 1.0);',
    '      col.rgb += vec3(0.14, 0.42, 0.85) * orbMask * blueHint * uOrbGlow;',
    '    }',
    '  }',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  // Head shader: rigid unwarped head + optical metallic sheen on kunai blade ONLY
  var HEAD_VERTEX_SHADER = [
    'uniform vec4 uUvBounds;',
    'varying vec2 vUv;',
    'varying vec2 vOrigUv;',
    'void main() {',
    '  vUv = uv;',
    '  vOrigUv = vec2(mix(uUvBounds.x, uUvBounds.y, uv.x), mix(uUvBounds.z, uUvBounds.w, uv.y));',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  var HEAD_FRAGMENT_SHADER = [
    'uniform sampler2D uMap;',
    'uniform float uBladeSweep;',
    'uniform float uBladeAmp;',
    'varying vec2 vUv;',
    'varying vec2 vOrigUv;',
    'void main() {',
    '  vec4 col = texture2D(uMap, vUv);',
    '  if (col.a < 0.004) discard;',
    '  // Optical metallic glint strictly along the exposed steel kunai blade (u: 0.07..0.37, v: 0.74..0.84)',
    '  if (uBladeAmp > 0.001 && vOrigUv.x > 0.065 && vOrigUv.x < 0.375 && vOrigUv.y > 0.735 && vOrigUv.y < 0.845) {',
    '    float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));',
    '    float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));',
    '    if (sat < 0.16 && lum > 0.22 && lum < 0.92) {',
    '      float diag = vOrigUv.x * 1.15 - vOrigUv.y * 0.45;',
    '      float band = exp(-pow((diag - uBladeSweep) / 0.028, 2.0));',
    '      col.rgb += vec3(0.75, 0.86, 1.0) * band * uBladeAmp * 0.42;',
    '    }',
    '  }',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  var SIMPLE_FRAGMENT_SHADER = [
    'uniform sampler2D uMap;',
    'uniform float uOpacity;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 col = texture2D(uMap, vUv);',
    '  col.a *= uOpacity;',
    '  if (col.a < 0.004) discard;',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  var SIMPLE_VERTEX_SHADER = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  function makePlaneAtBounds(THREE, meta, parentOffset) {
    var x0 = (meta.u0 - 0.5) * CHAR_W;
    var x1 = (meta.u1 - 0.5) * CHAR_W;
    var y0 = (meta.v0 - 0.5) * CHAR_H;
    var y1 = (meta.v1 - 0.5) * CHAR_H;
    var w = x1 - x0;
    var h = y1 - y0;
    var cx = (x0 + x1) * 0.5 - (parentOffset ? parentOffset[0] : 0);
    var cy = (y0 + y1) * 0.5 - (parentOffset ? parentOffset[1] : 0);
    var geom = new THREE.PlaneGeometry(w, h, meta.segX, meta.segY);
    geom.translate(cx, cy, 0);
    return geom;
  }

  function mountKoromaru(container, opts) {
    opts = opts || {};
    var THREE = global.THREE;
    var assetBase = String(opts.assetBase || 'assets/img/character-25d/koromaru/').replace(/\/?$/, '/');
    var assetMap = opts.assetMap || null;
    var isMobile = typeof global.matchMedia === 'function' && global.matchMedia('(max-width: 768px)').matches;
    var reducedMotion = typeof global.matchMedia === 'function' && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var maxFps = opts.maxFps || (isMobile ? 30 : 60);
    var maxDpr = opts.maxDpr || (isMobile ? 1.75 : 2.0);
    var frameIntervalMs = 1000 / maxFps;
    var vsyncTol = maxFps >= 60 ? 4.0 : 2.5;

    var intensities = Object.assign({}, DEFAULT_INTENSITIES, opts.intensities || {});

    var root = document.createElement('div');
    root.className = 'lufel25d-koromaru-root';
    if (reducedMotion) root.dataset.reducedMotion = 'true';
    container.innerHTML = '';
    container.appendChild(root);

    function getAssetUrl(key) {
      if (assetMap && assetMap[key]) return assetMap[key];
      return assetBase + key + '.webp';
    }

    function showFallback() {
      var img = document.createElement('img');
      img.className = 'lufel25d-koromaru-fallback';
      img.alt = 'Koromaru';
      img.src = getAssetUrl('base_body');
      root.innerHTML = '';
      root.appendChild(img);
      if (typeof opts.onReady === 'function') opts.onReady();
    }

    if (!THREE) {
      showFallback();
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        setLayerIntensity: function () {},
        getLayerIntensities: function () { return Object.assign({}, intensities); },
        resetIntensities: function () {},
        destroy: function () { root.remove(); }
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
        preserveDrawingBuffer: false
      });
    } catch (e) {
      showFallback();
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        setLayerIntensity: function () {},
        getLayerIntensities: function () { return Object.assign({}, intensities); },
        resetIntensities: function () {},
        destroy: function () { root.remove(); }
      };
    }

    renderer.setClearColor(0x000000, 0);
    if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
    var canvas = renderer.domElement;
    canvas.className = 'lufel25d-koromaru-canvas';
    root.appendChild(canvas);

    var scene = new THREE.Scene();
    var viewHalfH = 0.545; // Generous headroom so extreme 2.5x wing/tail swings never clip
    var camera = new THREE.OrthographicCamera(-viewHalfH, viewHalfH, viewHalfH, -viewHalfH, -10, 10);
    camera.position.z = 5;

    var rigGroup = new THREE.Group();
    scene.add(rigGroup);

    // Head sub-group anchored at true neck pivot so head + ears + eye_blink move cohesively
    var headGroup = new THREE.Group();
    headGroup.position.set(PIVOTS.head[0], PIVOTS.head[1], 0);
    rigGroup.add(headGroup);

    var geometries = [];
    var materials = [];
    var textures = [];
    var meshes = {};

    function configureTex(tex) {
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      if ('encoding' in tex && THREE.sRGBEncoding) {
        tex.encoding = THREE.sRGBEncoding;
      }
      tex.needsUpdate = true;
      textures.push(tex);
      return tex;
    }

    var loader = new THREE.TextureLoader();
    var keys = Object.keys(LAYER_META);
    var loadedCount = 0;
    var destroyed = false;
    var readyFired = false;

    function checkReady() {
      loadedCount++;
      if (loadedCount >= keys.length && !destroyed && !readyFired) {
        readyFired = true;
        resize();
        renderFrame(0);
        if (typeof opts.onReady === 'function') opts.onReady();
      }
    }

    function loadTex(key) {
      var tex = loader.load(getAssetUrl(key), checkReady, undefined, checkReady);
      return configureTex(tex);
    }

    // Build all 11 semantic meshes
    function buildArcLayer(key, pivot, radius, rootLock, parentGroup, parentOff, tipDir) {
      var m = LAYER_META[key];
      var geom = makePlaneAtBounds(THREE, m, parentOff);
      geometries.push(geom);
      var px = pivot[0] - (parentOff ? parentOff[0] : 0);
      var py = pivot[1] - (parentOff ? parentOff[1] : 0);
      var useDir = tipDir ? 1.0 : 0.0;
      var dx = tipDir ? tipDir[0] : 1.0;
      var dy = tipDir ? tipDir[1] : 0.0;
      var mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uMap: { value: loadTex(key) },
          uOpacity: { value: 1.0 },
          uPivot: { value: new THREE.Vector2(px, py) },
          uTipDir: { value: new THREE.Vector2(dx, dy) },
          uUseDir: { value: useDir },
          uAngle: { value: 0.0 },
          uBend: { value: 0.0 },
          uWaveAmp: { value: 0.0 },
          uWavePhase: { value: 0.0 },
          uRadius: { value: radius },
          uRootLock: { value: rootLock }
        },
        vertexShader: ARC_VERTEX_SHADER,
        fragmentShader: SIMPLE_FRAGMENT_SHADER
      });
      materials.push(mat);
      var mesh = new THREE.Mesh(geom, mat);
      mesh.renderOrder = m.order;
      mesh.frustumCulled = false;
      parentGroup.add(mesh);
      meshes[key] = mesh;
      return mesh;
    }

    function buildJointLayer(key, pivot, radius, parentGroup) {
      var m = LAYER_META[key];
      var geom = makePlaneAtBounds(THREE, m, null);
      geometries.push(geom);
      var mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uMap: { value: loadTex(key) },
          uOpacity: { value: 1.0 },
          uPivot: { value: new THREE.Vector2(pivot[0], pivot[1]) },
          uAngle: { value: 0.0 },
          uTipLag: { value: 0.0 },
          uRadius: { value: radius }
        },
        vertexShader: JOINT_VERTEX_SHADER,
        fragmentShader: SIMPLE_FRAGMENT_SHADER
      });
      materials.push(mat);
      var mesh = new THREE.Mesh(geom, mat);
      mesh.renderOrder = m.order;
      mesh.frustumCulled = false;
      parentGroup.add(mesh);
      meshes[key] = mesh;
      return mesh;
    }

    // Back layers
    buildArcLayer('wing_back', PIVOTS.wing_back, 0.135, 0.004, rigGroup, null, [-0.922, 0.388]);
    buildArcLayer('wing_front', PIVOTS.wing_front, 0.22, 0.025, rigGroup, null, [0.970, 0.243]);
    buildArcLayer('tail', PIVOTS.tail, 0.32, 0.018, rigGroup, null, null);
    buildJointLayer('leg_back_right', PIVOTS.leg_back_right, 0.56, rigGroup);

    // Core base_body (with Nano Banana restored chest/harness behind front_leg_raised)
    (function () {
      var m = LAYER_META.base_body;
      var geom = makePlaneAtBounds(THREE, m, null);
      geometries.push(geom);
      var mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uMap: { value: loadTex('base_body') },
          uBreath: { value: 0.0 },
          uOrbGlow: { value: 0.0 },
          uUvBounds: { value: new THREE.Vector4(m.u0, m.u1, m.v0, m.v1) }
        },
        vertexShader: BODY_VERTEX_SHADER,
        fragmentShader: BODY_FRAGMENT_SHADER
      });
      materials.push(mat);
      var mesh = new THREE.Mesh(geom, mat);
      mesh.renderOrder = m.order;
      mesh.frustumCulled = false;
      rigGroup.add(mesh);
      meshes.base_body = mesh;
    })();

    // Mid-front & front articulated layers
    buildJointLayer('dog_tag', PIVOTS.dog_tag, 0.075, rigGroup);
    buildJointLayer('front_leg_raised', PIVOTS.front_leg_raised, 0.30, rigGroup);

    // Head group children (anchored relative to PIVOTS.head so head + ears + eye_blink stay 100% locked)
    buildArcLayer('ear_back', PIVOTS.ear_back, 0.058, 0.0, headGroup, PIVOTS.head, [0.490, 0.872]);
    buildArcLayer('ear_front', PIVOTS.ear_front, 0.112, 0.0, headGroup, PIVOTS.head, [0.807, 0.591]);

    (function () {
      var m = LAYER_META.head;
      var geom = makePlaneAtBounds(THREE, m, PIVOTS.head);
      geometries.push(geom);
      var mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uMap: { value: loadTex('head') },
          uUvBounds: { value: new THREE.Vector4(m.u0, m.u1, m.v0, m.v1) },
          uBladeSweep: { value: -0.25 },
          uBladeAmp: { value: 0.0 }
        },
        vertexShader: HEAD_VERTEX_SHADER,
        fragmentShader: HEAD_FRAGMENT_SHADER
      });
      materials.push(mat);
      var mesh = new THREE.Mesh(geom, mat);
      mesh.renderOrder = m.order;
      mesh.frustumCulled = false;
      headGroup.add(mesh);
      meshes.head = mesh;
    })();

    // Tight-cropped Eye Blink overlay (intermittently culled when opacity <= 0.004)
    (function () {
      var m = LAYER_META.eye_blink;
      var geom = makePlaneAtBounds(THREE, m, PIVOTS.head);
      geometries.push(geom);
      var mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uMap: { value: loadTex('eye_blink') },
          uOpacity: { value: 0.0 }
        },
        vertexShader: SIMPLE_VERTEX_SHADER,
        fragmentShader: SIMPLE_FRAGMENT_SHADER
      });
      materials.push(mat);
      var mesh = new THREE.Mesh(geom, mat);
      mesh.renderOrder = m.order;
      mesh.frustumCulled = false;
      mesh.visible = false;
      headGroup.add(mesh);
      meshes.eye_blink = mesh;
    })();

    // Resize handling
    function resize() {
      if (destroyed) return;
      var w = root.clientWidth || container.clientWidth || 640;
      var h = root.clientHeight || container.clientHeight || 640;
      if (w < 2 || h < 2) return;
      var dpr = Math.min(global.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      var aspect = w / h;
      var halfH = viewHalfH;
      var halfW = halfH * aspect;
      if (halfW < CHAR_W * 0.535) {
        halfW = CHAR_W * 0.535;
        halfH = halfW / aspect;
      }
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
    }

    var resizeObserver = null;
    if (typeof global.ResizeObserver === 'function') {
      resizeObserver = new global.ResizeObserver(resize);
      resizeObserver.observe(root);
    } else {
      global.addEventListener('resize', resize);
    }

    // Blink & Ear-twitch state
    var blinkTimer = 2.4;
    var blinkProg = -1.0; // -1 = open, 0..1 = blink cycle
    var blinkDuration = 0.19;
    var earFlickTimer = 3.8;
    var earFlickProg = -1.0;

    function triggerBlink() {
      blinkProg = 0.0;
    }

    function updateFrame(t, dt) {
      var mScale = reducedMotion ? 0.0 : intensities.master;
      var sBody = intensities.body * mScale;
      var sHead = intensities.head * mScale;
      var sEars = intensities.ears * mScale;
      var sWings = intensities.wings * mScale;
      var sArm = intensities.front_arm * mScale;
      var sLeg = intensities.hind_leg * mScale;
      var sTail = intensities.tail * mScale;
      var sAcc = intensities.accessories * mScale;

      // 1. Primary airborne leap float driver (all trig precomputed once in JS)
      var wFloat = 1.25;
      var floatSin = Math.sin(t * wFloat);
      var floatVel = -Math.cos(t * wFloat - 0.32); // Velocity-coupled drag/buoyancy
      var breathSin = Math.sin(t * 1.9);

      rigGroup.position.x = Math.sin(t * 0.625 + 0.5) * 0.0045 * sBody;
      rigGroup.position.y = floatSin * 0.0165 * sBody;
      rigGroup.rotation.z = Math.sin(t * wFloat - 0.35) * 0.014 * sBody;

      meshes.base_body.material.uniforms.uBreath.value = breathSin * sBody;

      // 2. Angel Wings (float-velocity coupled downstroke/upstroke + gentle wingbeat harmonic)
      var wingMain = (floatVel * 0.088 + Math.sin(t * 2.5 - 0.4) * 0.026) * sWings;
      var wingBend = Math.sin(t * wFloat - 0.95) * 0.042 * sWings;
      meshes.wing_front.material.uniforms.uAngle.value = wingMain;
      meshes.wing_front.material.uniforms.uBend.value = wingBend;
      meshes.wing_front.material.uniforms.uWaveAmp.value = 0.016 * sWings;
      meshes.wing_front.material.uniforms.uWavePhase.value = t * 2.6;

      meshes.wing_back.material.uniforms.uAngle.value = -wingMain * 0.92;
      meshes.wing_back.material.uniforms.uBend.value = -wingBend * 0.75;
      meshes.wing_back.material.uniforms.uWaveAmp.value = 0.012 * sWings;
      meshes.wing_back.material.uniforms.uWavePhase.value = t * 2.6 + 0.35;

      // 3. Fluffy Shiba Tail (expressive wag + phase-lagged curl wave)
      var tailAngle = (Math.sin(t * 2.15 - 0.55) * 0.072 + Math.sin(t * wFloat - 0.85) * 0.032) * sTail;
      meshes.tail.material.uniforms.uAngle.value = tailAngle;
      meshes.tail.material.uniforms.uBend.value = Math.sin(t * 2.15 - 1.35) * 0.055 * sTail;
      meshes.tail.material.uniforms.uWaveAmp.value = 0.024 * sTail;
      meshes.tail.material.uniforms.uWavePhase.value = t * 2.9;

      // 4. Extended Back-Right Hind Leg (airborne leap recoil/stretch)
      meshes.leg_back_right.material.uniforms.uAngle.value = -Math.sin(t * wFloat - 0.48) * 0.036 * sLeg;
      meshes.leg_back_right.material.uniforms.uTipLag.value = -Math.sin(t * wFloat - 1.05) * 0.016 * sLeg;

      // 5. Raised Front-Left Paw & S.E.E.S. "8" Armband (breathing & float follow-through)
      meshes.front_leg_raised.material.uniforms.uAngle.value = (Math.sin(t * wFloat - 0.42) * 0.017 + breathSin * 0.0056) * sArm;
      meshes.front_leg_raised.material.uniforms.uTipLag.value = Math.sin(t * wFloat - 1.0) * 0.0072 * sArm;

      // 6. Head Group (subtle alert nod/tilt; kunai stays 100% rigid)
      headGroup.rotation.z = Math.sin(t * wFloat - 0.52) * 0.0104 * sHead;
      headGroup.position.x = PIVOTS.head[0];
      headGroup.position.y = PIVOTS.head[1] - Math.cos(t * wFloat - 0.48) * 0.0011 * sHead;

      // 7. Ears (ambient alert sway + occasional crisp Shiba ear flick)
      var flick = 0.0;
      if (sEars > 0.001) {
        if (earFlickProg >= 0.0) {
          earFlickProg += dt / 0.38;
          if (earFlickProg >= 1.0) {
            earFlickProg = -1.0;
            earFlickTimer = 3.2 + Math.random() * 3.5;
          } else {
            flick = Math.sin(earFlickProg * Math.PI * 2.0) * Math.sin(earFlickProg * Math.PI) * 0.085;
          }
        } else {
          earFlickTimer -= dt;
          if (earFlickTimer <= 0) earFlickProg = 0.0;
        }
      }
      var earSway = Math.sin(t * 1.65 - 0.7) * 0.032 * sEars;
      meshes.ear_front.material.uniforms.uAngle.value = -earSway - flick * sEars;
      meshes.ear_front.material.uniforms.uBend.value = -Math.sin(t * 1.65 - 1.2) * 0.018 * sEars;
      meshes.ear_back.material.uniforms.uAngle.value = earSway * 0.85 + flick * 0.65 * sEars;
      meshes.ear_back.material.uniforms.uBend.value = Math.sin(t * 1.65 - 1.2) * 0.014 * sEars;

      // 8. Dog Tag Pendulum + Exact Chest-Breathing Anchor Lock + Optical FX
      // Compute exact BODY_VERTEX_SHADER breathing displacement at dog_tag's hanging ring (u=727/1343, v=1-618/1312)
      var tagU = 727 / ORIG_W;
      var tagV = 1.0 - 618 / ORIG_H;
      var tagWx = Math.sin(((tagU - 0.44) / 0.38) * Math.PI);
      var tagWy = Math.sin(((tagV - 0.34) / 0.38) * Math.PI);
      var tagMask = tagWx * tagWy;
      var tagBreath = breathSin * sBody;
      meshes.dog_tag.position.x = tagBreath * tagMask * (tagU - 0.62) * 0.018;
      meshes.dog_tag.position.y = tagBreath * tagMask * 0.0065;
      meshes.dog_tag.material.uniforms.uAngle.value = (Math.sin(t * 1.85 - 0.7) * 0.135 + floatVel * 0.045) * sAcc;
      meshes.dog_tag.material.uniforms.uTipLag.value = Math.sin(t * 1.85 - 1.2) * 0.03 * sAcc;

      var orbPulse = (0.5 + 0.5 * Math.sin(t * 2.2)) * 0.55 * sAcc;
      meshes.base_body.material.uniforms.uOrbGlow.value = orbPulse;

      var sweepCycle = (t * 0.24) % 1.0;
      var sweepActive = sweepCycle < 0.26 ? Math.sin((sweepCycle / 0.26) * Math.PI) : 0.0;
      meshes.head.material.uniforms.uBladeSweep.value = -0.35 + (sweepCycle / 0.26) * 0.45;
      meshes.head.material.uniforms.uBladeAmp.value = sweepActive * sAcc;

      // 9. Eye Blink (intermittent visibility culling)
      var blinkOpacity = 0.0;
      if (!reducedMotion) {
        if (blinkProg >= 0.0) {
          blinkProg += dt / blinkDuration;
          if (blinkProg >= 1.0) {
            blinkProg = -1.0;
            blinkTimer = 2.6 + Math.random() * 3.4;
          } else {
            // Fast close, brief hold, crisp open
            blinkOpacity = blinkProg < 0.4 ? (blinkProg / 0.4) : (blinkProg < 0.6 ? 1.0 : (1.0 - (blinkProg - 0.6) / 0.4));
          }
        } else {
          blinkTimer -= dt;
          if (blinkTimer <= 0) blinkProg = 0.0;
        }
      }
      var eyeMesh = meshes.eye_blink;
      eyeMesh.material.uniforms.uOpacity.value = blinkOpacity;
      eyeMesh.visible = blinkOpacity > 0.004;
    }

    function renderFrame(t) {
      updateFrame(t, 0.016);
      renderer.render(scene, camera);
    }

    // Lifecycle, frame pacing & auto-pause
    var rafId = 0;
    var userPaused = false;
    var inViewport = true;
    var docVisible = !document.hidden;
    var lastFrameMs = 0;
    var elapsedSec = 0;

    function shouldRun() {
      return !destroyed && !userPaused && inViewport && docVisible && !reducedMotion;
    }

    function tick(nowMs) {
      rafId = 0;
      if (!shouldRun()) return;
      rafId = global.requestAnimationFrame(tick);

      if (lastFrameMs === 0) {
        lastFrameMs = nowMs;
        return;
      }
      var deltaMs = nowMs - lastFrameMs;
      if (deltaMs < frameIntervalMs - vsyncTol) return;

      lastFrameMs = nowMs;
      var dt = Math.min(deltaMs * 0.001, 0.064);
      elapsedSec += dt;
      updateFrame(elapsedSec, dt);
      renderer.render(scene, camera);
    }

    function startLoop() {
      if (shouldRun() && !rafId) {
        lastFrameMs = 0;
        rafId = global.requestAnimationFrame(tick);
      }
    }

    function stopLoop() {
      if (rafId) {
        global.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    var io = null;
    if (typeof global.IntersectionObserver === 'function') {
      io = new global.IntersectionObserver(function (entries) {
        inViewport = entries.some(function (e) { return e.isIntersecting; });
        if (inViewport) startLoop();
        else stopLoop();
      }, { threshold: 0.05 });
      io.observe(root);
    }

    function onVisibilityChange() {
      docVisible = !document.hidden;
      if (docVisible) startLoop();
      else stopLoop();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    startLoop();

    function setLayerIntensity(layerKey, value) {
      if (!(layerKey in intensities)) return;
      var v = Number(value);
      if (!isFinite(v)) return;
      intensities[layerKey] = Math.max(0.0, Math.min(3.0, v));
      if (!shouldRun() && !destroyed) {
        updateFrame(elapsedSec, 0.0);
        renderer.render(scene, camera);
      }
    }

    function resetIntensities() {
      Object.keys(DEFAULT_INTENSITIES).forEach(function (k) {
        intensities[k] = DEFAULT_INTENSITIES[k];
      });
      if (!shouldRun() && !destroyed) {
        updateFrame(elapsedSec, 0.0);
        renderer.render(scene, camera);
      }
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (io) io.disconnect();
      if (resizeObserver) resizeObserver.disconnect();
      else global.removeEventListener('resize', resize);
      geometries.forEach(function (g) { g.dispose(); });
      materials.forEach(function (m) { m.dispose(); });
      textures.forEach(function (t) { t.dispose(); });
      renderer.dispose();
      root.remove();
    }

    return {
      pause: function () { userPaused = true; stopLoop(); },
      resume: function () { userPaused = false; startLoop(); },
      triggerBlink: triggerBlink,
      setLayerIntensity: setLayerIntensity,
      getLayerIntensities: function () { return Object.assign({}, intensities); },
      resetIntensities: resetIntensities,
      destroy: destroy
    };
  }

  global.Lufel25D = global.Lufel25D || {};
  global.Lufel25D.mountKoromaru = mountKoromaru;
})(typeof window !== 'undefined' ? window : this);
