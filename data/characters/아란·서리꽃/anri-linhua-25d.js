/*!
 * Lufel.net 2.5D Character Module — Anri-Linhua (히라노 아란·서리꽃)
 * -------------------------------------------------------------------------
 * 9-Layer Precision Rigging:
 *  - Upper-left frost whip tail (tail_left, 14x8 GPU vertex shader)
 *  - Lower-left flowing violet cape (cape_left, 14x10 GPU vertex shader)
 *  - Lower frost whip tail (tail_bottom, 12x8 GPU vertex shader)
 *  - Deep violet inner back cape (cape_bottom, 14x12 GPU vertex shader, bridged behind leg & coat)
 *  - Sweeping white outer right coat tail (coat_right, 12x14 GPU vertex shader, 3D parallax over inner cape)
 *  - Float-synced anti-flatten dual-lobe bust morphing (0% blade/hand/waist distortion)
 *  - Separated white frost hair bow + left/right magenta bob hair tips (subtle short-hair buoyancy)
 *  - 1:1 native mask-rim-protected eye blink (culled when hidden)
 *  - Frost-blade metallic specular sweep + 4-point diamond glint
 *
 * 8-Point Performance Standard:
 *  1. Zero CSS drop-shadow / zero spinning SVG background
 *  2. 60fps desktop / 30fps mobile with 4.0ms VSync tolerance (no 60Hz judder)
 *  3. powerPreference:'default' + adaptive maxDpr (1.75 desktop / 1.5 mobile)
 *  4. Bounding-box & mask > 0.001 early-out + JS-precomputed uniforms
 *  5. Precomputed shader geometry constants
 *  6. Tight-cropped WebP layers (generateMipmaps=false for 2D textures)
 *  7. Blink mesh visibility culling (visible = bOp > 0.004)
 *  8. IntersectionObserver + visibilitychange + prefers-reduced-motion + full destroy() + static fallback
 */
(function (global) {
  'use strict';

  var DEFAULTS = {
    assetBase: '/assets/img/character-25d/anri-linhua',
    maxFps: null,
    maxDpr: null,
    floatScale: 1.0,
    clothScale: 1.0,
    hairScale: 1.0,
    bustScale: 1.0,
    bladeFx: true,
    paused: false,
    onReady: null
  };

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function smoothstep01(e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function blinkVal(t) {
    if (t < 0 || t > 0.21) return 0;
    if (t < 0.075) return smoothstep01(0, 0.075, t);
    if (t < 0.115) return 1;
    return 1 - smoothstep01(0.115, 0.21, t);
  }

  function mountAnriLinhua(container, userOpts) {
    if (!container) throw new Error('[Lufel25D] container is required');
    var opts = Object.assign({}, DEFAULTS, userOpts || {});
    var base = String(opts.assetBase || '').replace(/\/+$/, '');
    var THREE = global.THREE;

    var isMobile = (global.innerWidth || 1024) <= 768 || ('ontouchstart' in global);
    var targetFps = opts.maxFps != null ? opts.maxFps : (isMobile ? 30 : 60);
    var frameIntervalMs = 1000 / targetFps;
    var paceTolerance = targetFps >= 60 ? 4.0 : 2.5;
    var maxDpr = opts.maxDpr != null ? opts.maxDpr : (isMobile ? 1.5 : 1.75);
    var reducedMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

    var stage = document.createElement('div');
    stage.className = 'lufel25d-anri-stage';
    container.innerHTML = '';
    container.appendChild(stage);

    function mountFallback() {
      var img = document.createElement('img');
      img.className = 'lufel25d-anri-fallback';
      img.alt = 'Anri-Linhua';
      img.onload = function () { if (typeof opts.onReady === 'function') opts.onReady(); };
      img.onerror = function () { if (typeof opts.onReady === 'function') opts.onReady(); };
      img.src = base + '/anri_linhua.webp';
      stage.innerHTML = '';
      stage.appendChild(img);
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        destroy: function () { stage.remove(); }
      };
    }

    if (!THREE) return mountFallback();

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
      return mountFallback();
    }

    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, maxDpr));
    if (THREE.NoToneMapping !== undefined) renderer.toneMapping = THREE.NoToneMapping;
    var canvas = renderer.domElement;
    canvas.className = 'lufel25d-anri-canvas';
    stage.appendChild(canvas);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 0, 5.2);

    var disposablesGeo = [];
    var disposablesMat = [];
    var textures = [];
    var texLoader = new THREE.TextureLoader();
    var loadedCount = 0;
    var TOTAL_TEX = 10;
    var readyFired = false;
    function onTexDone() {
      if (destroyed) return;
      loadedCount++;
      if (loadedCount >= TOTAL_TEX && !readyFired) {
        readyFired = true;
        charGroup.visible = true;
        renderFrame(0);
        if (typeof opts.onReady === 'function') opts.onReady();
      }
    }

    function loadTex(url) {
      var t = texLoader.load(url, onTexDone, undefined, onTexDone);
      if (THREE.NoColorSpace !== undefined) t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      textures.push(t);
      return t;
    }

    var bodyTex   = loadTex(base + '/anri_linhua.webp');
    var tailLTex  = loadTex(base + '/tail_left.webp');
    var capeLTex  = loadTex(base + '/cape_left.webp');
    var tailBTex  = loadTex(base + '/tail_bottom.webp');
    var capeBTex  = loadTex(base + '/cape_bottom.webp');
    var armRTex   = loadTex(base + '/arm_right.webp');
    var hairBTex  = loadTex(base + '/hair_bow.webp');
    var hairLTex  = loadTex(base + '/hair_left.webp');
    var hairRTex  = loadTex(base + '/hair_right.webp');
    var blinkTex  = loadTex(base + '/blink.webp');

    var ORIG_W = 1516;
    var ORIG_H = 1932;
    var PAD_L  = 64;
    var PAD_R  = 64;
    var PAD_B  = 64;

    var charH = 2.48;
    var charW = charH * (ORIG_W / ORIG_H);

    function placeBox(u0, u1, v0, v1) {
      return {
        w: (u1 - u0) * charW,
        h: (v1 - v0) * charH,
        cx: ((u0 + u1) * 0.5 - 0.5) * charW,
        cy: ((v0 + v1) * 0.5 - 0.5) * charH
      };
    }

    var rootGroup = new THREE.Group();
    scene.add(rootGroup);
    var charGroup = new THREE.Group();
    charGroup.visible = false;
    rootGroup.add(charGroup);

    var sharedTime = { value: 0 };
    var sharedFloatDrag = { value: 0 };
    var sharedClothScale = { value: opts.clothScale };
    var sharedHairScale = { value: opts.hairScale };

    function makeClothMesh(tex, u0, u1, v0, v1, segX, segY, zPos, order, anchorU, anchorV, ampX, ampY, freq1, freq2, phaseOff, dragX, dragY, pinStart, pinEnd, powerExp, rigidCap, legDamp) {
      var box = placeBox(u0, u1, v0, v1);
      var geo = new THREE.PlaneGeometry(box.w, box.h, segX, segY);
      disposablesGeo.push(geo);
      var rCap = (rigidCap !== undefined) ? rigidCap : 2.0;
      var lDamp = legDamp ? 1.0 : 0.0;
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex },
          uTime: sharedTime,
          uFloatDrag: sharedFloatDrag,
          uScale: sharedClothScale,
          uAnchor: { value: new THREE.Vector2(anchorU, anchorV) },
          uAmp: { value: new THREE.Vector2(ampX, ampY) },
          uDrag: { value: new THREE.Vector2(dragX, dragY) },
          uParams: { value: new THREE.Vector4(freq1, freq2, phaseOff, powerExp) },
          uPin: { value: new THREE.Vector2(pinStart, pinEnd) },
          uRigidCap: { value: rCap },
          uLegDamp: { value: lDamp }
        },
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'uniform float uTime;',
          'uniform float uFloatDrag;',
          'uniform float uScale;',
          'uniform vec2 uAnchor;',
          'uniform vec2 uAmp;',
          'uniform vec2 uDrag;',
          'uniform vec4 uParams;',
          'uniform vec2 uPin;',
          'uniform float uRigidCap;',
          'uniform float uLegDamp;',
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  vec3 pos = position;',
          '  float dist = length(uv - uAnchor);',
          '  float effDist = min(dist, uRigidCap);',
          '  float isRigid = step(uRigidCap, dist);',
          '  float w = pow(smoothstep(uPin.x, uPin.y, effDist), uParams.w) * uScale;',
          '  if (uLegDamp > 0.5) {',
          '    float dLeg = mix(0.28, 1.0, clamp(smoothstep(0.36, 0.72, uv.x) * 0.75 + smoothstep(0.62, 0.18, uv.y) * 0.75, 0.0, 1.0));',
          '    w *= dLeg;',
          '  }',
          '  float w1 = sin(uTime * uParams.x - effDist * 3.8 + uParams.z);',
          '  float w2 = sin(uTime * uParams.y - effDist * 6.2 + mix(uv.y, 0.5, isRigid) * 1.8 + uParams.z) * 0.22;',
          '  float billow = w1 * 0.80 + w2;',
          '  pos.x += (billow * uAmp.x + uFloatDrag * uDrag.x) * w;',
          '  pos.y += (billow * uAmp.y + uFloatDrag * uDrag.y) * w;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'precision mediump float;',
          'uniform sampler2D uMap;',
          'varying vec2 vUv;',
          'void main() {',
          '  vec4 c = texture2D(uMap, vUv);',
          '  if (c.a < 0.03) discard;',
          '  gl_FragColor = c;',
          '}'
        ].join('\n')
      });
      disposablesMat.push(mat);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.cx, box.cy, zPos);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      charGroup.add(mesh);
      return mesh;
    }

    // BACK LAYERS: Flowing capes + weighted rigid-metal-tip frost tails
    makeClothMesh(tailLTex, 0.036280, 0.494723, 0.551242, 0.713768, 14, 8, -0.05, 5,
      1.0, 0.50, 0.010, 0.022, 1.25, 2.05, 0.20, -0.006, 0.018, 0.06, 0.82, 1.45, 0.72, false);
    makeClothMesh(capeLTex, 0.000000, 0.439314, 0.391304, 0.565217, 14, 10, -0.04, 6,
      1.0, 0.85, 0.044, 0.056, 1.85, 3.05, 0.65, -0.018, 0.042, 0.08, 0.90, 1.30, 2.0, false);
    makeClothMesh(tailBTex, 0.316623, 0.644459, 0.158385, 0.328157, 12, 8, -0.04, 6,
      1.0, 1.0, 0.010, 0.016, 1.20, 1.95, 1.15, -0.006, 0.015, 0.08, 0.72, 1.45, 0.58, false);
    makeClothMesh(capeBTex, 0.251979, 0.802770, 0.198758, 0.580228, 16, 14, -0.03, 7,
      0.66, 1.0, 0.038, 0.032, 1.70, 2.85, 1.45, -0.010, 0.032, 0.14, 0.90, 1.45, 2.0, true);

    // RIGHT ARM (10th layer, strictly behind right bodice/shoulder ruffle, pivoted at shoulder u=0.720, v=0.748!)
    var armBox = placeBox(0.687995, 1.000000, 0.501035, 0.781056);
    var armPivX = (0.720 - 0.5) * charW;
    var armPivY = (0.748 - 0.5) * charH;
    var armPivot = new THREE.Group();
    armPivot.position.set(armPivX, armPivY, -0.008);
    charGroup.add(armPivot);
    var armGeo = new THREE.PlaneGeometry(armBox.w, armBox.h, 1, 1);
    disposablesGeo.push(armGeo);
    var armMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: armRTex } },
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'precision mediump float; uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < 0.03) discard; gl_FragColor = c; }'
    });
    disposablesMat.push(armMat);
    var armMesh = new THREE.Mesh(armGeo, armMat);
    armMesh.position.set(armBox.cx - armPivX, armBox.cy - armPivY, 0);
    armMesh.renderOrder = 8;
    armMesh.frustumCulled = false;
    armPivot.add(armMesh);

    // MAIN BODY (padded L/R/B 64px, float-synced anti-flatten dual-lobe bust + subtle waist frill)
    var padW = charW * ((ORIG_W + PAD_L + PAD_R) / ORIG_W);
    var padH = charH * ((ORIG_H + PAD_B) / ORIG_H);
    var padOffX = 0.5 * ((PAD_R - PAD_L) / ORIG_W) * charW;
    var padOffY = -0.5 * (PAD_B / ORIG_H) * charH;

    var bodyUniforms = {
      uMap: { value: bodyTex },
      uBustBounce: { value: 0 },
      uBustSwell: { value: 0 },
      uFrillPhase: { value: 0 },
      uBustScale: { value: opts.bustScale },
      uClothScale: sharedClothScale
    };

    var bodyMat = new THREE.ShaderMaterial({
      uniforms: bodyUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'precision mediump float;',
        'uniform sampler2D uMap;',
        'uniform float uBustBounce;',
        'uniform float uBustSwell;',
        'uniform float uFrillPhase;',
        'uniform float uBustScale;',
        'uniform float uClothScale;',
        'varying vec2 vUv;',
        'void main() {',
        '  vec2 uv = vec2(',
        '    (vUv.x * (1516.0 + 64.0 + 64.0) - 64.0) / 1516.0,',
        '    (vUv.y * (1932.0 + 64.0) - 64.0) / 1932.0',
        '  );',
        '  // 1. Float-Synced Anti-Flatten Dual-Lobe Bust Morphing (0% blade/hand/waist distortion)',
        '  if (uBustScale > 0.01 && uv.y > 0.748 && uv.y < 0.838 && uv.x > 0.580 && uv.x < 0.740) {',
        '    vec2 dL = (uv - vec2(0.638, 0.798)) / vec2(0.038, 0.025);',
        '    float wL = exp(-dot(dL, dL) * 1.25);',
        '    vec2 dR = (uv - vec2(0.700, 0.792)) / vec2(0.034, 0.024);',
        '    float wR = exp(-dot(dR, dR) * 1.30);',
        '    float wUnion = 1.0 - (1.0 - wL) * (1.0 - wR);',
        '    float topLine = 0.828 - (uv.x - 0.620) * 0.12;',
        '    float topLock = smoothstep(topLine + 0.010, topLine - 0.008, uv.y);',
        '    float leftLock = smoothstep(0.585, 0.606, uv.x);',
        '    float beltLock = smoothstep(0.754, 0.772, uv.y);',
        '    float bustW = wUnion * topLock * leftLock * beltLock;',
        '    if (bustW > 0.001) {',
        '      vec2 bustC = vec2(0.668, 0.795);',
        '      float bAsym = uBustBounce >= 0.0 ? uBustBounce : uBustBounce * 0.55;',
        '      float bounceY = bAsym * 0.0046 * bustW;',
        '      float bounceX = bAsym * 0.0010 * bustW;',
        '      float fullness = (0.008 + 0.015 * uBustSwell) * bustW;',
        '      uv.x -= (uv.x - bustC.x) * fullness + bounceX;',
        '      uv.y -= (uv.y - bustC.y) * fullness + bounceY;',
        '    }',
        '  }',
        '  // 2. Subtle Purple Waist Ruffle Flutter (left & right hip frills)',
        '  if (uClothScale > 0.01 && uv.y > 0.55 && uv.y < 0.71 && uv.x > 0.44 && uv.x < 0.77) {',
        '    vec2 dFL = (uv - vec2(0.515, 0.665)) / vec2(0.055, 0.040);',
        '    vec2 dFR = (uv - vec2(0.725, 0.610)) / vec2(0.045, 0.045);',
        '    float frillW = max(exp(-dot(dFL, dFL) * 2.1), exp(-dot(dFR, dFR) * 2.1));',
        '    if (frillW > 0.001) {',
        '      float fw = sin(uFrillPhase - uv.x * 10.0 + uv.y * 6.0);',
        '      uv.x -= fw * 0.0038 * frillW * uClothScale;',
        '      uv.y -= fw * 0.0026 * frillW * uClothScale;',
        '    }',
        '  }',
        '  vec2 sampleUv = clamp(vec2(',
        '    (uv.x * 1516.0 + 64.0) / (1516.0 + 64.0 + 64.0),',
        '    (uv.y * 1932.0 + 64.0) / (1932.0 + 64.0)',
        '  ), 0.001, 0.999);',
        '  vec4 col = texture2D(uMap, sampleUv);',
        '  if (col.a < 0.05) discard;',
        '  gl_FragColor = col;',
        '}'
      ].join('\n')
    });
    disposablesMat.push(bodyMat);
    var bodyGeo = new THREE.PlaneGeometry(padW, padH);
    disposablesGeo.push(bodyGeo);
    var bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.set(padOffX, padOffY, 0);
    bodyMesh.renderOrder = 10;
    bodyMesh.frustumCulled = false;
    charGroup.add(bodyMesh);

    // (Right front coat flap unified cleanly into cape_bottom to guarantee 0% vertical seam!)

    // FRONT HAIR LAYERS: Subtle short-bob hair & fluttering white frost hair ribbon
    function makeHairMesh(tex, u0, u1, v0, v1, segX, segY, order, anchorU, anchorV, ampX, ampY, phaseOff) {
      var box = placeBox(u0, u1, v0, v1);
      var geo = new THREE.PlaneGeometry(box.w, box.h, segX, segY);
      disposablesGeo.push(geo);
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex },
          uTime: sharedTime,
          uFloatDrag: sharedFloatDrag,
          uScale: sharedHairScale,
          uAnchor: { value: new THREE.Vector2(anchorU, anchorV) },
          uAmp: { value: new THREE.Vector3(ampX, ampY, phaseOff) }
        },
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'uniform float uTime;',
          'uniform float uFloatDrag;',
          'uniform float uScale;',
          'uniform vec2 uAnchor;',
          'uniform vec3 uAmp;',
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  vec3 pos = position;',
          '  float dist = length(uv - uAnchor);',
          '  float w = pow(smoothstep(0.10, 0.92, dist), 1.5) * uScale;',
          '  float sw = sin(uTime * 1.9 + uAmp.z - dist * 3.5);',
          '  pos.x += (sw * uAmp.x + uFloatDrag * uAmp.x * 0.45) * w;',
          '  pos.y += (sw * uAmp.y + uFloatDrag * uAmp.y * 0.85) * w;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: 'precision mediump float; uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < 0.04) discard; gl_FragColor = c; }'
      });
      disposablesMat.push(mat);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.cx, box.cy, 0.025);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      charGroup.add(mesh);
      return mesh;
    }

    // Twin white head-feather ornaments: delicate tangential pendulum flutter from top-right clip (0.90, 0.86)
    // with differential phase between upper & lower feather — ZERO rubbery up-down stretching!
    (function buildHeadFeathers() {
      var box = placeBox(0.399736, 0.470317, 0.878364, 0.958075);
      var geo = new THREE.PlaneGeometry(box.w, box.h, 10, 10);
      disposablesGeo.push(geo);
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: hairBTex },
          uTime: sharedTime,
          uFloatDrag: sharedFloatDrag,
          uScale: sharedHairScale
        },
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'uniform float uTime;',
          'uniform float uFloatDrag;',
          'uniform float uScale;',
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  vec3 pos = position;',
          '  vec2 pivot = vec2(0.90, 0.86);',
          '  vec2 rel = uv - pivot;',
          '  float dist = length(rel);',
          '  float w = pow(smoothstep(0.08, 0.92, dist), 1.6) * uScale;',
          '  // Tangential swing direction (perpendicular to feather stem from clip -> tip)',
          '  vec2 dir = rel / max(0.001, dist);',
          '  vec2 tang = vec2(-dir.y, dir.x);',
          '  // Differential phase between upper feather (higher uv.y) and lower feather (lower uv.y)',
          '  float diffPhase = uv.y * 1.85 - uv.x * 0.90;',
          '  float angSwing = (sin(uTime * 1.45 + diffPhase) * 0.0075 + sin(uTime * 2.55 + diffPhase * 1.4) * 0.0022 + uFloatDrag * 0.0045) * w;',
          '  pos.xy += tang * angSwing;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: 'precision mediump float; uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < 0.04) discard; gl_FragColor = c; }'
      });
      disposablesMat.push(mat);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.cx, box.cy, 0.025);
      mesh.renderOrder = 15;
      mesh.frustumCulled = false;
      charGroup.add(mesh);
    })();
    // Left bob hair: gently dialed down ~60% for natural short-hair poise; right bob hair subtle sway
    makeHairMesh(hairLTex, 0.457784, 0.526385, 0.848861, 0.894928, 8, 8, 16, 0.85, 0.95, 0.0030, 0.0032, 0.9);
    makeHairMesh(hairRTex, 0.587071, 0.665567, 0.868530, 0.972050, 8, 12, 16, 0.10, 0.95, 0.0095, 0.0085, 1.6);

    // FROST BLADE OPTICAL SHIMMER & TIP DIAMOND GLINT (tight-cropped over blade only!)
    var fxUniforms = {
      uSweepPos: { value: -0.2 },
      uTipPulse: { value: 0.4 },
      uCosA: { value: 1.0 },
      uSinA: { value: 0.0 }
    };
    if (opts.bladeFx) {
      var bladeBox = placeBox(0.26, 0.74, 0.74, 0.88);
      var fxGeo = new THREE.PlaneGeometry(bladeBox.w, bladeBox.h);
      disposablesGeo.push(fxGeo);
      var fxMat = new THREE.ShaderMaterial({
        uniforms: fxUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'precision mediump float;',
          'uniform float uSweepPos;',
          'uniform float uTipPulse;',
          'uniform float uCosA;',
          'uniform float uSinA;',
          'varying vec2 vUv;',
          'void main() {',
          '  // Sleek blade segment in local bladeBox UV: base (0.34, 0.46) -> tip (0.93, 0.78)',
          '  vec2 a = vec2(0.34, 0.46);',
          '  vec2 b = vec2(0.93, 0.78);',
          '  vec2 pa = vUv - a, ba = b - a;',
          '  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);',
          '  float dist = length(pa - ba * h);',
          '  float bladeMask = exp(-dist * dist * 520.0) * smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.94, h);',
          '  float sweep = exp(-pow((h - uSweepPos) * 7.5, 2.0)) * bladeMask * 0.72;',
          '  // 4-point frost diamond star glint at blade tip (0.93, 0.78)',
          '  vec2 dt = (vUv - b) * vec2(1.0, 0.36);',
          '  vec2 rt = vec2(dt.x * uCosA - dt.y * uSinA, dt.x * uSinA + dt.y * uCosA);',
          '  float star = exp(-abs(rt.x) * 95.0 - abs(rt.y) * 16.0) + exp(-abs(rt.y) * 95.0 - abs(rt.x) * 16.0);',
          '  float core = exp(-dot(dt, dt) * 1800.0);',
          '  float glint = (star * 0.55 + core * 0.85) * uTipPulse;',
          '  vec3 col = mix(vec3(0.76, 0.86, 1.0), vec3(0.92, 0.72, 1.0), 0.35) * (sweep + glint);',
          '  float alpha = clamp(sweep + glint, 0.0, 1.0);',
          '  if (alpha < 0.008) discard;',
          '  gl_FragColor = vec4(col, alpha);',
          '}'
        ].join('\n')
      });
      disposablesMat.push(fxMat);
      var fxMesh = new THREE.Mesh(fxGeo, fxMat);
      fxMesh.position.set(bladeBox.cx, bladeBox.cy, 0.03);
      fxMesh.renderOrder = 18;
      fxMesh.frustumCulled = false;
      charGroup.add(fxMesh);
    }

    // MASK-SAFE 1:1 EYE BLINK (culled when opacity <= 0.004)
    var blBox = placeBox(0.483509, 0.578496, 0.887164, 0.932712);
    var blGeo = new THREE.PlaneGeometry(blBox.w, blBox.h);
    disposablesGeo.push(blGeo);
    var blMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: blinkTex }, uOpacity: { value: 0.0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'precision mediump float; uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); float a = c.a * uOpacity; if (a < 0.01) discard; gl_FragColor = vec4(c.rgb, a); }'
    });
    disposablesMat.push(blMat);
    var blinkMesh = new THREE.Mesh(blGeo, blMat);
    blinkMesh.position.set(blBox.cx, blBox.cy, 0);
    blinkMesh.renderOrder = 20;
    blinkMesh.visible = false;
    blinkMesh.frustumCulled = false;
    charGroup.add(blinkMesh);




    function resize() {
      var w = stage.clientWidth || 520;
      var h = stage.clientHeight || 660;
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      var vFov = camera.fov * Math.PI / 180;
      var visH = 2 * Math.tan(vFov * 0.5) * camera.position.z;
      var visW = visH * camera.aspect;
      var fit = Math.min((visW * 0.92) / charW, (visH * 0.93) / charH);
      rootGroup.scale.set(fit, fit, 1);
      camera.updateProjectionMatrix();
    }
    resize();

    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(stage);
    } else {
      global.addEventListener('resize', resize, { passive: true });
    }

    var destroyed = false;
    var manualPaused = !!opts.paused;
    var inViewport = true;
    var tabVisible = !document.hidden;
    var rafId = 0;
    var clock = 0;
    var lastRenderNow = performance.now();
    var blinkStart = -10;
    var nextBlinkAt = 2.6 + Math.random() * 2.2;

    function renderFrame(dt) {
      clock += dt;

      // Stationary vertical anchor (secondary motions remain phase-synced to w = 1.12 rad/s)
      charGroup.position.y = 0;
      charGroup.rotation.z = Math.sin(clock * 0.65) * 0.007 * opts.floatScale;


      // Graceful outstretched right-arm shoulder pivot synced to float & breath (0.42 rad follow-through lag)
      armPivot.rotation.z = (Math.sin(clock * 1.12 - 0.42) * 0.036 + Math.sin(clock * 0.68 + 0.5) * 0.010) * opts.floatScale;

      // Shared float-synced drag (-cos with 0.35 rad lag)
      sharedTime.value = clock;
      sharedFloatDrag.value = -Math.cos(clock * 1.12 - 0.35) * opts.floatScale;

      // Float-synced anti-flatten bust morphing (0.38 rad natural follow-through lag)
      var bustWave = Math.sin(clock * 1.12 - 0.38) + 0.10 * Math.sin(clock * 2.24 - 0.90);
      bodyUniforms.uBustBounce.value = bustWave * opts.bustScale;
      bodyUniforms.uBustSwell.value = (0.5 + 0.5 * Math.sin(clock * 1.12 - 0.38)) * opts.bustScale;
      bodyUniforms.uFrillPhase.value = clock * 1.90 + 0.45;

      // Frost blade shimmer & tip glint (JS-precomputed trig!)
      if (opts.bladeFx) {
        var sCycle = (clock * 0.32) % 1;
        fxUniforms.uSweepPos.value = -0.15 + 1.35 * smoothstep01(0.0, 0.42, sCycle);
        var tw = Math.pow(0.5 + 0.5 * Math.sin(clock * 2.0 + 0.5), 5.0) * 0.92;
        fxUniforms.uTipPulse.value = 0.22 + tw;
        var gAng = 0.38 + Math.sin(clock * 0.75) * 0.09;
        fxUniforms.uCosA.value = Math.cos(gAng);
        fxUniforms.uSinA.value = Math.sin(gAng);
      }

      // Blink culling
      if (clock >= nextBlinkAt) {
        blinkStart = clock;
        nextBlinkAt = clock + 3.2 + Math.random() * 2.6;
      }
      var bOp = blinkVal(clock - blinkStart);
      blinkMesh.visible = bOp > 0.004;
      if (blinkMesh.visible) blMat.uniforms.uOpacity.value = bOp;

      renderer.render(scene, camera);
    }

    function tick(now) {
      rafId = 0;
      if (destroyed || manualPaused || !inViewport || !tabVisible) return;
      var elapsedMs = now - lastRenderNow;
      if (elapsedMs >= frameIntervalMs - paceTolerance) {
        var dt = Math.min(0.05, elapsedMs / 1000);
        lastRenderNow = now;
        renderFrame(dt);
      }
      rafId = global.requestAnimationFrame(tick);
    }

    function startLoop() {
      if (destroyed || manualPaused || !inViewport || !tabVisible || reducedMotion) return;
      if (!rafId) {
        lastRenderNow = performance.now();
        rafId = global.requestAnimationFrame(tick);
      }
    }
    function stopLoop() {
      if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; }
    }

    var io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (entries) {
        var e = entries[0];
        if (!e) return;
        // Ignore transient 0x0 iframe mount events
        if (e.boundingClientRect && e.boundingClientRect.width === 0 && e.boundingClientRect.height === 0) return;
        inViewport = e.isIntersecting;
        if (inViewport) startLoop(); else stopLoop();
      }, { threshold: 0.01 });
      io.observe(stage);
    }

    function onVis() {
      tabVisible = !document.hidden;
      if (tabVisible) startLoop(); else stopLoop();
    }
    document.addEventListener('visibilitychange', onVis);

    function onContextLost(e) { e.preventDefault(); stopLoop(); }
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    if (reducedMotion) {
      renderFrame(0);
    } else {
      renderFrame(0);
      startLoop();
    }

    return {
      pause: function () { manualPaused = true; stopLoop(); },
      resume: function () { manualPaused = false; startLoop(); },
      triggerBlink: function () { blinkStart = clock; },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        stopLoop();
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        else global.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVis);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        for (var i = 0; i < disposablesGeo.length; i++) disposablesGeo[i].dispose();
        for (var j = 0; j < disposablesMat.length; j++) disposablesMat[j].dispose();
        for (var k = 0; k < textures.length; k++) textures[k].dispose();
        renderer.dispose();
        stage.remove();
      }
    };
  }

  global.Lufel25D = global.Lufel25D || {};
  global.Lufel25D.mountAnriLinhua = mountAnriLinhua;
})(typeof window !== 'undefined' ? window : this);
