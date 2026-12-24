/*!
 * Lufel.net 2.5D Character Module — Shiomi Kotone (시오미 코토네)
 * -------------------------------------------------------------------------
 * 9-Layer Precision Rigging:
 *  - Extended right leg (leg_right, hip-pivoted airborne pendulum, behind bent leg & skirt)
 *  - Bent left leg (leg_left, independent-phase hip-pivoted swing, thigh extended under skirt)
 *  - Pleated school skirt (skirt, 16x12 GPU vertex shader pinned along white belt curve)
 *  - Main upper body (kotone_body, padded 64px, SIFT-aligned AI spear-removed bust restoration,
 *    float-synced anti-flatten dual-lobe bust morphing + subtle red bow tail flutter)
 *  - Ear-safe ponytail (hair_ponytail, 10x10 GPU vertex shader) & right hair tips (hair_right, 6x8)
 *  - 1:1 native SIFT-aligned tight-cropped eye blink (culled when opacity <= 0.004)
 *  - Rigid foreground naginata spear (spear, 0% warp, real 3D parallax over restored bust)
 *  - Front gripping fingers overlay (hand_grips, locked over spear shaft at both hands)
 *  - Naginata blade specular sweep + gold guard 4-point glint + P3P crimson/pink prism motes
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
    assetBase: '/assets/img/character-25d/kotone',
    maxFps: null,
    maxDpr: null,
    floatScale: 1.0,
    clothScale: 1.0,
    legScale: 1.0,
    hairScale: 1.0,
    bustScale: 1.0,
    bladeFx: true,
    motes: true,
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

  function mountKotone(container, userOpts) {
    if (!container) throw new Error('[Lufel25D] container is required');
    var opts = Object.assign({}, DEFAULTS, userOpts || {});
    var base = String(opts.assetBase || '').replace(/\/+$/, '');
    var inlineAssets = global.__KOTONE_ASSETS__ || null;
    var THREE = global.THREE;

    function assetUrl(key, file) {
      return (inlineAssets && inlineAssets[key]) ? inlineAssets[key] : (base + '/' + file);
    }

    var isMobile = (global.innerWidth || 1024) <= 768 || ('ontouchstart' in global);
    var targetFps = opts.maxFps != null ? opts.maxFps : (isMobile ? 30 : 60);
    var frameIntervalMs = 1000 / targetFps;
    var paceTolerance = targetFps >= 60 ? 4.0 : 2.5;
    var maxDpr = opts.maxDpr != null ? opts.maxDpr : (isMobile ? 1.5 : 1.75);
    var reducedMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

    var stage = document.createElement('div');
    stage.className = 'lufel25d-kotone-stage';
    container.innerHTML = '';
    container.appendChild(stage);

    function mountFallback() {
      var img = document.createElement('img');
      img.className = 'lufel25d-kotone-fallback';
      img.alt = 'Shiomi Kotone';
      img.onload = function () { if (typeof opts.onReady === 'function') opts.onReady(); };
      img.onerror = function () { if (typeof opts.onReady === 'function') opts.onReady(); };
      img.src = assetUrl('fallback', 'kotone.webp');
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
    canvas.className = 'lufel25d-kotone-canvas';
    stage.appendChild(canvas);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 0, 5.2);

    var disposablesGeo = [];
    var disposablesMat = [];
    var textures = [];
    var texLoader = new THREE.TextureLoader();
    var loadedCount = 0;
    var TOTAL_TEX = 9;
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

    var bodyTex   = loadTex(assetUrl('body', 'kotone_body.webp'));
    var spearTex  = loadTex(assetUrl('spear', 'spear.webp'));
    var gripsTex  = loadTex(assetUrl('grips', 'hand_grips.webp'));
    var skirtTex  = loadTex(assetUrl('skirt', 'skirt.webp'));
    var legLTex   = loadTex(assetUrl('legL', 'leg_left.webp'));
    var legRTex   = loadTex(assetUrl('legR', 'leg_right.webp'));
    var hairPTex  = loadTex(assetUrl('hairP', 'hair_ponytail.webp'));
    var hairRTex  = loadTex(assetUrl('hairR', 'hair_right.webp'));
    var blinkTex  = loadTex(assetUrl('blink', 'blink.webp'));

    var ORIG_W = 1304;
    var ORIG_H = 1892;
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

    function makeSimpleMat(tex, alphaCut) {
      var mat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: tex } },
        transparent: true,
        depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'precision mediump float; uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < ' + alphaCut + ') discard; gl_FragColor = c; }'
      });
      disposablesMat.push(mat);
      return mat;
    }

    // 1. EXTENDED RIGHT LEG (background leg, hip-pivoted behind bent leg & skirt)
    var legRBox = placeBox(0.462423, 0.805215, 0.000000, 0.399577);
    var legRPivX = (0.768 - 0.5) * charW;
    var legRPivY = (0.445 - 0.5) * charH;
    var legRPivot = new THREE.Group();
    legRPivot.position.set(legRPivX, legRPivY, -0.04);
    charGroup.add(legRPivot);
    var legRGeo = new THREE.PlaneGeometry(legRBox.w, legRBox.h, 1, 1);
    disposablesGeo.push(legRGeo);
    var legRMesh = new THREE.Mesh(legRGeo, makeSimpleMat(legRTex, '0.03'));
    legRMesh.position.set(legRBox.cx - legRPivX, legRBox.cy - legRPivY, 0);
    legRMesh.renderOrder = 4;
    legRMesh.frustumCulled = false;
    legRPivot.add(legRMesh);

    // 2. BENT LEFT LEG (foreground leg, independent phase hip-pivoted under skirt)
    var legLBox = placeBox(0.602761, 0.855061, 0.289112, 0.480973);
    var legLPivX = (0.775 - 0.5) * charW;
    var legLPivY = (0.472 - 0.5) * charH;
    var legLPivot = new THREE.Group();
    legLPivot.position.set(legLPivX, legLPivY, -0.025);
    charGroup.add(legLPivot);
    var legLGeo = new THREE.PlaneGeometry(legLBox.w, legLBox.h, 1, 1);
    disposablesGeo.push(legLGeo);
    var legLMesh = new THREE.Mesh(legLGeo, makeSimpleMat(legLTex, '0.03'));
    legLMesh.position.set(legLBox.cx - legLPivX, legLBox.cy - legLPivY, 0);
    legLMesh.renderOrder = 6;
    legLMesh.frustumCulled = false;
    legLPivot.add(legLMesh);

    // 3. PLEATED BLACK SCHOOL SKIRT (16x12 GPU vertex shader, pinned along white belt curve!)
    (function buildSkirtMesh() {
      var box = placeBox(0.664877, 0.968558, 0.393763, 0.581395);
      var geo = new THREE.PlaneGeometry(box.w, box.h, 16, 12);
      disposablesGeo.push(geo);
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: skirtTex },
          uTime: sharedTime,
          uFloatDrag: sharedFloatDrag,
          uScale: sharedClothScale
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
          '  // Pin top edge along the curved white belt (y=1.0 on left/mid, slightly sloped down on right flare)',
          '  float beltLine = mix(0.92, 0.80, smoothstep(0.35, 0.95, uv.x));',
          '  float vDrop = clamp((beltLine - uv.y) / max(0.20, beltLine), 0.0, 1.0);',
          '  // Keep front pleats over thigh softly draped (0.34x), while flared right tail billows freely (1.25x)!',
          '  float flareBoost = mix(0.34, 1.25, smoothstep(0.30, 0.88, uv.x));',
          '  float w = pow(smoothstep(0.08, 0.92, vDrop), 1.45) * flareBoost * uScale;',
          '  // Inertia-synced airborne pleat sway from hip -> right flare',
          '  float phase = uv.x * 2.8 + vDrop * 1.5;',
          '  float w1 = sin(uTime * 0.90 - 0.42 - phase * 0.45);',
          '  float w2 = sin(uTime * 1.80 - phase * 0.90 + 0.80) * 0.16;',
          '  float billow = w1 * 0.84 + w2;',
          '  pos.x += (billow * 0.014 + uFloatDrag * (-0.005)) * w;',
          '  pos.y += (billow * 0.007 + uFloatDrag * 0.005) * w;',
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
      mesh.position.set(box.cx, box.cy, -0.01);
      mesh.renderOrder = 8;
      mesh.frustumCulled = false;
      charGroup.add(mesh);
    })();

    // 4. MAIN UPPER BODY (padded L/R/B 64px, spear-removed bust + anti-flatten dual-lobe morphing)
    var padW = charW * ((ORIG_W + PAD_L + PAD_R) / ORIG_W);
    var padH = charH * ((ORIG_H + PAD_B) / ORIG_H);
    var padOffX = 0.5 * ((PAD_R - PAD_L) / ORIG_W) * charW;
    var padOffY = -0.5 * (PAD_B / ORIG_H) * charH;

    var bodyUniforms = {
      uMap: { value: bodyTex },
      uBustBounce: { value: 0 },
      uBustSwell: { value: 0 },
      uRibbonPhase: { value: 0 },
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
        'uniform float uRibbonPhase;',
        'uniform float uBustScale;',
        'uniform float uClothScale;',
        'varying vec2 vUv;',
        'void main() {',
        '  vec2 uv = vec2(',
        '    (vUv.x * (1304.0 + 64.0 + 64.0) - 64.0) / 1304.0,',
        '    (vUv.y * (1892.0 + 64.0) - 64.0) / 1892.0',
        '  );',
        '  // 1. Float-Synced Anti-Flatten Dual-Lobe Bust Morphing (behind rigid spear!)',
        '  //    0.000 weight on white belt, collar/neck, right sleeve, and S.E.E.S. armband.',
        '  if (uBustScale > 0.01 && uv.y > 0.614 && uv.y < 0.720 && uv.x > 0.574 && uv.x < 0.758) {',
        '    vec2 dL = (uv - vec2(0.633, 0.670)) / vec2(0.044, 0.028);',
        '    float wL = exp(-dot(dL, dL) * 1.20);',
        '    vec2 dR = (uv - vec2(0.702, 0.668)) / vec2(0.044, 0.028);',
        '    float wR = exp(-dot(dR, dR) * 1.20);',
        '    float wUnion = 1.0 - (1.0 - wL) * (1.0 - wR);',
        '    float topLock   = smoothstep(0.712, 0.690, uv.y);',
        '    float leftLock  = smoothstep(0.608, 0.630, uv.x);',
        '    float rightLock = smoothstep(0.750, 0.724, uv.x);',
        '    float beltLock  = smoothstep(0.622, 0.644, uv.y);',
        '    float bustW = wUnion * topLock * leftLock * rightLock * beltLock;',
        '    if (bustW > 0.001) {',
        '      vec2 bustC = vec2(0.674, 0.669);',
        '      float bAsym = uBustBounce >= 0.0 ? uBustBounce : uBustBounce * 0.55;',
        '      float bounceY = bAsym * 0.0019 * bustW;',
        '      float bounceX = bAsym * 0.00035 * bustW;',
        '      float fullness = (0.003 + 0.006 * uBustSwell) * bustW;',
        '      uv.x -= (uv.x - bustC.x) * fullness + bounceX;',
        '      uv.y -= (uv.y - bustC.y) * fullness + bounceY;',
        '    }',
        '  }',
        '  // 2. Subtle Red School Bow Tail Flutter (below bow knot, 0% collar distortion)',
        '  if (uClothScale > 0.01 && uv.y > 0.675 && uv.y < 0.725 && uv.x > 0.625 && uv.x < 0.735) {',
        '    vec2 dB = (uv - vec2(0.680, 0.696)) / vec2(0.046, 0.020);',
        '    float bowW = exp(-dot(dB, dB) * 1.9) * smoothstep(0.724, 0.706, uv.y);',
        '    if (bowW > 0.001) {',
        '      float rw = sin(uRibbonPhase - uv.x * 14.0);',
        '      uv.x -= rw * 0.0022 * bowW * uClothScale;',
        '      uv.y -= rw * 0.0018 * bowW * uClothScale;',
        '    }',
        '  }',
        '  vec2 sampleUv = clamp(vec2(',
        '    (uv.x * 1304.0 + 64.0) / (1304.0 + 64.0 + 64.0),',
        '    (uv.y * 1892.0 + 64.0) / (1892.0 + 64.0)',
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

    // 5. HAIR LAYERS: True Rotational Spring-Pendulum Physics around Hair-Tie / Root Pivot
    //    Preserves hair volume & silhouette with ZERO rubbery sine-wave rippling!
    function makeHairPendulum(tex, u0, u1, v0, v1, segX, segY, zPos, order, pivotU, pivotV, maxRad, tipWhip, phaseLag) {
      var box = placeBox(u0, u1, v0, v1);
      var geo = new THREE.PlaneGeometry(box.w, box.h, segX, segY);
      disposablesGeo.push(geo);
      var pivPosX = (pivotU - 0.5) * box.w;
      var pivPosY = (pivotV - 0.5) * box.h;
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex },
          uTime: sharedTime,
          uFloatDrag: sharedFloatDrag,
          uScale: sharedHairScale,
          uPivotUv: { value: new THREE.Vector2(pivotU, pivotV) },
          uPivotPos: { value: new THREE.Vector2(pivPosX, pivPosY) },
          uParams: { value: new THREE.Vector3(maxRad, tipWhip, phaseLag) }
        },
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'uniform float uTime;',
          'uniform float uFloatDrag;',
          'uniform float uScale;',
          'uniform vec2 uPivotUv;',
          'uniform vec2 uPivotPos;',
          'uniform vec3 uParams;',
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  vec3 pos = position;',
          '  float dist = length(uv - uPivotUv);',
          '  // Smooth rigid-body ramp from 0 at hair tie to 1.0 across ponytail mass (preserves volume!)',
          '  float rootLock = smoothstep(0.10, 0.46, dist);',
          '  // Subtle extra flexibility ONLY at outermost spiky tips (dist > 0.65)',
          '  float tipFlex = smoothstep(0.65, 1.02, dist);',
          '  // Inertia-synced spring pendulum driven by airborne buoyancy (w = 0.90 rad/s)',
          '  float baseSwing = sin(uTime * 0.90 - uParams.z) * 0.72 + uFloatDrag * 0.28;',
          '  float tipFollow = sin(uTime * 0.90 - uParams.z - 0.48) * tipFlex * uParams.y;',
          '  float ang = (baseSwing * uParams.x + tipFollow) * rootLock * uScale;',
          '  float ca = cos(ang), sa = sin(ang);',
          '  vec2 rel = pos.xy - uPivotPos;',
          '  pos.xy = uPivotPos + vec2(rel.x * ca - rel.y * sa, rel.x * sa + rel.y * ca);',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: 'precision mediump float; uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < 0.04) discard; gl_FragColor = c; }'
      });
      disposablesMat.push(mat);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.cx, box.cy, zPos);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      charGroup.add(mesh);
      return mesh;
    }

    // Ponytail: pivots smoothly around hair-tie (0.90, 0.56), +/-0.052 rad (~3.0 deg) spring bounce + subtle tip lag
    makeHairPendulum(hairPTex, 0.482362, 0.623466, 0.758985, 0.873150, 10, 10, 0.012, 12, 0.90, 0.56, 0.052, 0.018, 0.45);
    // Right hair lock: pivots around top-left root (0.14, 0.92), +/-0.032 rad (~1.8 deg) gentle sway
    makeHairPendulum(hairRTex, 0.661043, 0.698620, 0.783827, 0.839323, 6, 8, 0.015, 13, 0.14, 0.92, -0.032, 0.010, 0.52);

    // 6. 1:1 NATIVE EYE BLINK (tight-cropped, culled when opacity <= 0.004)
    var blBox = placeBox(0.592025, 0.680215, 0.767442, 0.794926);
    var blGeo = new THREE.PlaneGeometry(blBox.w, blBox.h);
    disposablesGeo.push(blGeo);
    var blMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: blinkTex }, uOpacity: { value: 0.0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'precision mediump float; uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); float a = c.a * uOpacity; if (a < 0.01) discard; gl_FragColor = vec4(c.rgb, a); }'
    });
    disposablesMat.push(blMat);
    var blinkMesh = new THREE.Mesh(blGeo, blMat);
    blinkMesh.position.set(blBox.cx, blBox.cy, 0.022);
    blinkMesh.renderOrder = 15;
    blinkMesh.visible = false;
    blinkMesh.frustumCulled = false;
    charGroup.add(blinkMesh);

    // 7. RIGID FOREGROUND NAGINATA SPEAR (3D parallax depth over restored bust!)
    var spearBox = placeBox(0.000000, 1.000000, 0.200317, 0.992072);
    var spearGeo = new THREE.PlaneGeometry(spearBox.w, spearBox.h, 1, 1);
    disposablesGeo.push(spearGeo);
    var spearMesh = new THREE.Mesh(spearGeo, makeSimpleMat(spearTex, '0.03'));
    spearMesh.position.set(spearBox.cx, spearBox.cy, 0.032);
    spearMesh.renderOrder = 17;
    spearMesh.frustumCulled = false;
    charGroup.add(spearMesh);

    // 8. FRONT GRIPPING FINGERS OVERLAY (locks both hands' front fingers over the spear shaft)
    var gripsBox = placeBox(0.386503, 0.801380, 0.422833, 0.821882);
    var gripsGeo = new THREE.PlaneGeometry(gripsBox.w, gripsBox.h, 1, 1);
    disposablesGeo.push(gripsGeo);
    var gripsMesh = new THREE.Mesh(gripsGeo, makeSimpleMat(gripsTex, '0.03'));
    gripsMesh.position.set(gripsBox.cx, gripsBox.cy, 0.035);
    gripsMesh.renderOrder = 18;
    gripsMesh.frustumCulled = false;
    charGroup.add(gripsMesh);

    // 9. NAGINATA BLADE SPECULAR SWEEP & GOLD GUARD 4-POINT GLINT (tight-cropped over blade!)
    var fxUniforms = {
      uSweepPos: { value: -0.2 },
      uGuardPulse: { value: 0.4 },
      uCosA: { value: 1.0 },
      uSinA: { value: 0.0 }
    };
    if (opts.bladeFx) {
      var bladeBox = placeBox(0.00, 0.44, 0.19, 0.46);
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
          'uniform float uGuardPulse;',
          'uniform float uCosA;',
          'uniform float uSinA;',
          'varying vec2 vUv;',
          'void main() {',
          '  // Curved naginata blade arc from tip (0.06, 0.14) to guard (0.85, 0.86)',
          '  vec2 a = vec2(0.06, 0.14);',
          '  vec2 b = vec2(0.85, 0.86);',
          '  vec2 pa = vUv - a, ba = b - a;',
          '  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);',
          '  // Slight downward curve offset matching the curved steel edge',
          '  vec2 curvePt = mix(a, b, h) + vec2(0.06, -0.09) * sin(h * 3.14159);',
          '  float dist = length(vUv - curvePt);',
          '  float bladeMask = exp(-dist * dist * 165.0) * smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.90, h);',
          '  float sweep = exp(-pow((h - uSweepPos) * 6.5, 2.0)) * bladeMask * 0.62;',
          '  // 4-point warm gold star glint at the brass guard (0.85, 0.86)',
          '  vec2 dt = (vUv - b) * vec2(1.0, 0.88);',
          '  vec2 rt = vec2(dt.x * uCosA - dt.y * uSinA, dt.x * uSinA + dt.y * uCosA);',
          '  float star = exp(-abs(rt.x) * 85.0 - abs(rt.y) * 14.0) + exp(-abs(rt.y) * 85.0 - abs(rt.x) * 14.0);',
          '  float core = exp(-dot(dt, dt) * 1200.0);',
          '  float glint = (star * 0.50 + core * 0.82) * uGuardPulse;',
          '  vec3 bladeCol = vec3(1.0, 0.93, 0.96) * sweep;',
          '  vec3 guardCol = vec3(1.0, 0.86, 0.56) * glint;',
          '  float alpha = clamp(sweep + glint, 0.0, 1.0);',
          '  if (alpha < 0.008) discard;',
          '  gl_FragColor = vec4(bladeCol + guardCol, alpha);',
          '}'
        ].join('\n')
      });
      disposablesMat.push(fxMat);
      var fxMesh = new THREE.Mesh(fxGeo, fxMat);
      fxMesh.position.set(bladeBox.cx, bladeBox.cy, 0.038);
      fxMesh.renderOrder = 19;
      fxMesh.frustumCulled = false;
      charGroup.add(fxMesh);
    }

    // 10. P3P KOTONE DRIFTING CRIMSON-PINK SAKURA PETALS (14 petals: 7 back + 7 front)
    var moteUniforms = { uTime: sharedTime };
    if (opts.motes) {
      var COUNT = 14;
      var HALF_COUNT = 7;
      var backPos = new Float32Array(HALF_COUNT * 3);
      var backSeed = new Float32Array(HALF_COUNT * 4);
      var frontPos = new Float32Array((COUNT - HALF_COUNT) * 3);
      var frontSeed = new Float32Array((COUNT - HALF_COUNT) * 4);
      var spanX = charW * 1.38;
      var spanY = charH * 1.08;
      var bi = 0, fi = 0;
      for (var i = 0; i < COUNT; i++) {
        var s1 = Math.sin(i * 12.9898 + 0.5) * 43758.5453; s1 -= Math.floor(s1);
        var s2 = Math.sin(i * 78.233 + 1.7) * 43758.5453; s2 -= Math.floor(s2);
        var s3 = Math.sin(i * 39.425 + 4.3) * 43758.5453; s3 -= Math.floor(s3);
        var s4 = Math.sin(i * 93.713 + 2.1) * 43758.5453; s4 -= Math.floor(s4);
        var isFront = (i % 2 === 0);
        var pArr = isFront ? frontPos : backPos;
        var sArr = isFront ? frontSeed : backSeed;
        var idx = isFront ? fi++ : bi++;
        pArr[idx * 3]     = (s1 - 0.5) * spanX;
        pArr[idx * 3 + 1] = (s2 - 0.5) * spanY;
        pArr[idx * 3 + 2] = isFront ? 0.08 : -0.10;
        sArr[idx * 4]     = s1 * 6.2831;
        sArr[idx * 4 + 1] = (i % 2 === 0 ? 1.0 : -1.0) * (0.48 + s2 * 0.58);
        sArr[idx * 4 + 2] = (isFront ? 15.0 : 12.5) + s3 * (isFront ? 13.0 : 10.5);
        sArr[idx * 4 + 3] = s4 * 6.2831;
      }
      var gBack = new THREE.BufferGeometry();
      gBack.setAttribute('position', new THREE.BufferAttribute(backPos, 3));
      gBack.setAttribute('aSeed', new THREE.BufferAttribute(backSeed, 4));
      var gFront = new THREE.BufferGeometry();
      gFront.setAttribute('position', new THREE.BufferAttribute(frontPos, 3));
      gFront.setAttribute('aSeed', new THREE.BufferAttribute(frontSeed, 4));
      disposablesGeo.push(gBack, gFront);
      var m = new THREE.ShaderMaterial({
        uniforms: moteUniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'attribute vec4 aSeed;',
          'uniform float uTime;',
          'varying float vAlpha;',
          'varying float vType;',
          'varying float vAng;',
          'varying float vFlip;',
          'void main() {',
          '  vec3 p = position;',
          '  float spd = abs(aSeed.y);',
          '  vType = step(aSeed.y, 0.0);',
          '  // Gentle sakura petal flutter: soft S-curve drift with subtle lift at turning points',
          '  float flutterFreq = 0.50 + 0.25 * spd;',
          '  float flutterPhase = uTime * flutterFreq + aSeed.x * 2.0 + aSeed.w;',
          '  float swing = sin(flutterPhase);',
          '  float swingVel = cos(flutterPhase);',
          '  float fall = uTime * (0.068 + 0.038 * spd) + aSeed.x * 0.35;',
          '  float halfY = 1.34;',
          '  float halfX = 1.18;',
          '  float baseY = halfY - mod((halfY - p.y) + fall, halfY * 2.0);',
          '  float glideLift = -cos(flutterPhase * 2.0) * (0.016 + 0.008 * spd);',
          '  p.y = baseY + glideLift;',
          '  float sway = swing * (0.11 + 0.05 * spd) + sin(uTime * 0.20 + aSeed.w * 1.9) * 0.035;',
          '  p.x = mod(p.x + halfX - uTime * (0.018 + 0.010 * spd) + sway, halfX * 2.0) - halfX;',
          '  float fadeY = smoothstep(-halfY, -halfY + 0.36, p.y) * smoothstep(halfY, halfY - 0.32, p.y);',
          '  float fadeX = smoothstep(-halfX, -halfX + 0.24, p.x) * smoothstep(halfX, halfX - 0.24, p.x);',
          '  vAlpha = fadeY * fadeX;',
          '  vAng = aSeed.w * 0.35 + swingVel * 0.38 + sin(flutterPhase * 0.5 + aSeed.x) * 0.14;',
          '  vFlip = 0.52 + 0.48 * abs(sin(flutterPhase * 0.45 + aSeed.w * 0.5));',
          '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
          '  gl_PointSize = aSeed.z * (4.8 / max(1.0, -mv.z));',
          '  gl_Position = projectionMatrix * mv;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'precision mediump float;',
          'varying float vAlpha;',
          'varying float vType;',
          'varying float vAng;',
          'varying float vFlip;',
          'void main() {',
          '  vec2 p = gl_PointCoord * 2.0 - 1.0;',
          '  if (dot(p, p) > 1.0) discard;',
          '  float ca = cos(vAng), sa = sin(vAng);',
          '  vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);',
          '  // Slender curved glowing sakura petal (matches Kotone white core + crimson-pink halo)',
          '  float bend = rp.y * rp.y * 0.28 - 0.07;',
          '  float px = (rp.x - bend) / max(0.38, vFlip);',
          '  float py = rp.y * 1.18;',
          '  float w = 0.28 * (1.0 - py * py) * (0.72 + 0.38 * smoothstep(-0.85, 0.45, py));',
          '  float bodyDist = abs(px) / max(0.02, w);',
          '  float yMask = smoothstep(0.96, 0.72, abs(py));',
          '  float core = smoothstep(1.05, 0.38, bodyDist) * yMask;',
          '  float halo = exp(-dot(vec2(px * 2.4, py * 1.35), vec2(px * 2.4, py * 1.35))) * 0.72;',
          '  float a = clamp(core * 0.94 + halo * 0.58, 0.0, 1.0) * vAlpha * 0.90;',
          '  if (a < 0.015) discard;',
          '  vec3 haloCol = mix(vec3(0.90, 0.24, 0.40), vec3(0.98, 0.44, 0.58), vType);',
          '  vec3 coreCol = vec3(1.0, 0.96, 0.98);',
          '  vec3 col = mix(haloCol, coreCol, smoothstep(0.15, 0.78, core));',
          '  gl_FragColor = vec4(col, a);',
          '}'
        ].join('\n')
      });
      disposablesMat.push(m);
      var ptsBack = new THREE.Points(gBack, m);
      ptsBack.renderOrder = 1;
      ptsBack.frustumCulled = false;
      rootGroup.add(ptsBack);
      var ptsFront = new THREE.Points(gFront, m);
      ptsFront.renderOrder = 22;
      ptsFront.frustumCulled = false;
      rootGroup.add(ptsFront);
    }


    function resize() {
      var w = stage.clientWidth || 520;
      var h = stage.clientHeight || 680;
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
    var nextBlinkAt = 2.4 + Math.random() * 2.2;

    function renderFrame(dt) {
      clock += dt;

      // Stationary vertical anchor (secondary motions remain phase-synced to w = 0.90 rad/s)
      charGroup.position.y = 0;
      charGroup.rotation.z = Math.sin(clock * 0.54) * 0.0065 * opts.floatScale;

      // Keep legs stationary (no left/right swing)
      legLPivot.rotation.z = 0;
      legRPivot.rotation.z = 0;

      // Shared float-synced drag (-cos with 0.35 rad lag)
      sharedTime.value = clock;
      sharedFloatDrag.value = -Math.cos(clock * 0.90 - 0.35) * opts.floatScale;

      // Float-synced anti-flatten dual-lobe bust morphing (0.38 rad natural follow-through lag)
      var bustWave = Math.sin(clock * 0.90 - 0.38) + 0.10 * Math.sin(clock * 1.80 - 0.90);
      bodyUniforms.uBustBounce.value = bustWave * opts.bustScale;
      bodyUniforms.uBustSwell.value = (0.5 + 0.5 * Math.sin(clock * 0.90 - 0.38)) * opts.bustScale;
      bodyUniforms.uRibbonPhase.value = clock * 1.45 + 0.35;

      // Naginata blade shimmer & gold guard glint (JS-precomputed trig!)
      if (opts.bladeFx) {
        var sCycle = (clock * 0.30) % 1;
        fxUniforms.uSweepPos.value = -0.15 + 1.35 * smoothstep01(0.0, 0.44, sCycle);
        var tw = Math.pow(0.5 + 0.5 * Math.sin(clock * 1.9 + 0.6), 5.0) * 0.92;
        fxUniforms.uGuardPulse.value = 0.24 + tw;
        var gAng = 0.42 + Math.sin(clock * 0.72) * 0.09;
        fxUniforms.uCosA.value = Math.cos(gAng);
        fxUniforms.uSinA.value = Math.sin(gAng);
      }

      // Blink culling
      if (clock >= nextBlinkAt) {
        blinkStart = clock;
        nextBlinkAt = clock + 3.0 + Math.random() * 2.6;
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
  global.Lufel25D.mountKotone = mountKotone;
})(typeof window !== 'undefined' ? window : this);
