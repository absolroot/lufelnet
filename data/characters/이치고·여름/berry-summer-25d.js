(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Lufel25D = root.Lufel25D || {};
    root.Lufel25D.mountBerrySummer = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var META = {"canvas_w":1764,"canvas_h":1576,"orig_w":1584,"orig_h":1456,"pad":[140,40,40,80],"layers":{"eye_blink":{"x0":674,"y0":147,"x1":825,"y1":230,"w":151,"h":83,"u0":0.3820861678004535,"u1":0.467687074829932,"v0_top":0.0932741116751269,"v1_top":0.14593908629441624},"sidehair_left":{"x0":656,"y0":148,"x1":716,"y1":272,"w":60,"h":124,"u0":0.37188208616780044,"u1":0.40589569160997735,"v0_top":0.09390862944162437,"v1_top":0.17258883248730963,"pivot":[0.3877551020408163,0.10025380710659898]},"sidehair_right":{"x0":756,"y0":155,"x1":851,"y1":277,"w":95,"h":122,"u0":0.42857142857142855,"u1":0.4824263038548753,"v0_top":0.0983502538071066,"v1_top":0.17576142131979697,"pivot":[0.4671201814058957,0.10532994923857868]},"ponytail_right":{"x0":751,"y0":229,"x1":1019,"y1":659,"w":268,"h":430,"u0":0.4257369614512472,"u1":0.5776643990929705,"v0_top":0.1453045685279188,"v1_top":0.41814720812182743,"pivot":[0.49603174603174605,0.15609137055837563]},"ponytail_left":{"x0":439,"y0":345,"x1":630,"y1":577,"w":191,"h":232,"u0":0.24886621315192745,"u1":0.35714285714285715,"v0_top":0.21890862944162437,"v1_top":0.36611675126903553,"pivot":[0.34467120181405897,0.24111675126903553]},"leg_left":{"x0":140,"y0":678,"x1":517,"y1":1152,"w":377,"h":474,"u0":0.07936507936507936,"u1":0.29308390022675734,"v0_top":0.4302030456852792,"v1_top":0.7309644670050761,"pivot":[0.24829931972789115,0.47081218274111675],"waterline_v":0.6522842639593909,"water_entry_u":0.16326530612244897},"leg_right":{"x0":510,"y0":740,"x1":683,"y1":1076,"w":173,"h":336,"u0":0.2891156462585034,"u1":0.38718820861678005,"v0_top":0.46954314720812185,"v1_top":0.682741116751269,"pivot":[0.29931972789115646,0.4156091370558376],"waterline_v":0.6269035532994924,"water_entry_u":0.35147392290249435},"crab":{"x0":1260,"y0":1203,"x1":1453,"y1":1337,"w":193,"h":134,"u0":0.7142857142857143,"u1":0.8236961451247166,"v0_top":0.7633248730964467,"v1_top":0.8483502538071066,"pivot":[0.768140589569161,0.800761421319797]}},"bust":{"center_u":0.37188208616780044,"center_v_top":0.2868020304568528},"palm_rock":{"u0":0.481859410430839,"u1":0.9665532879818595,"v0_top":0.4600253807106599,"v1_top":0.7741116751269036}};

  var ASSET_MAP = {
    base_body: 'base_body.webp',
    bust_mask: 'bust_mask.png',
    eye_blink: 'eye_blink.webp',
    sidehair_left: 'sidehair_left.webp',
    sidehair_right: 'sidehair_right.webp',
    ponytail_left: 'ponytail_left.webp',
    ponytail_right: 'ponytail_right.webp',
    leg_left: 'leg_left.webp',
    leg_right: 'leg_right.webp',
    crab: 'crab.webp'
  };

  var DEFAULTS = {
    assetBase: '/assets/img/character-25d/berry-summer',
    blinkFreq: 1.0,
    ponytail: 1.0,
    windSpeed: 1.0,
    sidehair: 1.5,
    bust: 0.55,
    breath: 1.0,
    legs: 1.0,
    water: 0.4,
    palm: 1.0,
    crab: 0.4,
    maxFps: null,
    maxDpr: null,
    onReady: null,
    inlineAssets: null
  };

  function mountBerrySummer(container, userOpts) {
    if (!container) return null;
    var opts = Object.assign({}, DEFAULTS, userOpts || {});
    var base = String(opts.assetBase || '').replace(/\/+$/, '');

    function resolveUrl(key) {
      if (opts.inlineAssets && opts.inlineAssets[key]) return opts.inlineAssets[key];
      return base + '/' + ASSET_MAP[key];
    }

    var stage = document.createElement('div');
    stage.className = 'lufel25d-berry-summer-stage';
    container.innerHTML = '';
    container.appendChild(stage);

    function mountFallback() {
      var img = document.createElement('img');
      img.className = 'lufel25d-berry-summer-fallback';
      img.alt = '이치고·여름';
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
    canvas.className = 'lufel25d-berry-summer-canvas';
    stage.appendChild(canvas);

    var isMobile = typeof window !== 'undefined' && (window.innerWidth <= 768 || /Mobi|Android/i.test(navigator.userAgent));
    var targetFps = opts.maxFps || (isMobile ? 30 : 60);
    var frameIntervalMs = 1000 / targetFps;
    var vsyncTol = targetFps >= 60 ? 4.0 : 2.5;
    var maxDpr = opts.maxDpr || (isMobile ? 1.75 : 2.0);

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true,
        stencil: false,
        powerPreference: 'default',
        premultipliedAlpha: true
      });
    } catch (e) {
      return mountFallback();
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

    var ASPECT = META.canvas_w / META.canvas_h;
    var WORLD_H = 2.0;
    var WORLD_W = WORLD_H * ASPECT;

    function uvToWorld(u, vTop) {
      return [(u - 0.5) * WORLD_W, (0.5 - vTop) * WORLD_H];
    }

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5, 5);
    camera.position.z = 2.0;

    function resize() {
      var w = stage.clientWidth || container.clientWidth || 500;
      var h = stage.clientHeight || container.clientHeight || 600;
      renderer.setSize(w, h, false);
      var viewAspect = w / h;
      var halfH = 1.02;
      var halfW = halfH * viewAspect;
      if (halfW < WORLD_W * 0.51) {
        halfW = WORLD_W * 0.51;
        halfH = halfW / viewAspect;
      }
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
    }

    var pendingLoads = Object.keys(ASSET_MAP).length;
    var readyFired = false;
    var texLoader = new THREE.TextureLoader();
    var loadedTextures = [];

    function onTexDone() {
      pendingLoads--;
      if (pendingLoads <= 0 && !readyFired) {
        readyFired = true;
        resize();
        renderer.render(scene, camera);
        if (typeof opts.onReady === 'function') opts.onReady();
      }
    }

    function loadTex(key) {
      var t = texLoader.load(resolveUrl(key), onTexDone, undefined, onTexDone);
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.generateMipmaps = true;
      if (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy) {
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      }
      loadedTextures.push(t);
      return t;
    }

    var textures = {
      base: loadTex('base_body'),
      bustMask: loadTex('bust_mask'),
      eye: loadTex('eye_blink'),
      shL: loadTex('sidehair_left'),
      shR: loadTex('sidehair_right'),
      ptL: loadTex('ponytail_left'),
      ptR: loadTex('ponytail_right'),
      legL: loadTex('leg_left'),
      legR: loadTex('leg_right'),
      crab: loadTex('crab')
    };

    var rootGroup = new THREE.Group();
    scene.add(rootGroup);
    var geometries = [];
    var materials = [];

    function makeLayerPlane(layerMeta, segX, segY) {
      var p0 = uvToWorld(layerMeta.u0, layerMeta.v0_top);
      var p1 = uvToWorld(layerMeta.u1, layerMeta.v1_top);
      var w = p1[0] - p0[0];
      var h = p0[1] - p1[1];
      var cx = (p0[0] + p1[0]) * 0.5;
      var cy = (p0[1] + p1[1]) * 0.5;
      var geom = new THREE.PlaneGeometry(w, h, segX, segY);
      geometries.push(geom);
      return { geom: geom, cx: cx, cy: cy, w: w, h: h };
    }

    // 1. Base Body (Breathing + Expanded Cup/Frill/Bow Bust Morph + Palm Shadow Sway)
    var pr = META.palm_rock;
    var baseUniforms = {
      uTex: { value: textures.base },
      uBustMask: { value: textures.bustMask },
      uBustCenter: { value: new THREE.Vector2(META.bust.center_u, 1.0 - META.bust.center_v_top) },
      uBustPhase: { value: 0.0 },
      uBustStrength: { value: opts.bust },
      uBreath: { value: 0.0 },
      uWindTime: { value: 0.0 },
      uPalmStrength: { value: opts.palm },
      uPalmBounds: { value: new THREE.Vector4(pr.u0, 1.0 - pr.v1_top, pr.u1, 1.0 - pr.v0_top) }
    };

    var baseMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: baseUniforms,
      vertexShader: [
        'varying vec2 vUv;',
        'uniform float uBreath;',
        'void main() {',
        '  vUv = uv;',
        '  vec3 p = position;',
        '  float torsoY = smoothstep(0.56, 0.70, uv.y) * smoothstep(0.85, 0.78, uv.y);',
        '  float torsoX = smoothstep(0.26, 0.33, uv.x) * smoothstep(0.48, 0.43, uv.x);',
        '  float upperW = torsoY * torsoX;',
        '  p.y += uBreath * 0.0042 * upperW;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'varying vec2 vUv;',
        'uniform sampler2D uTex;',
        'uniform sampler2D uBustMask;',
        'uniform vec2 uBustCenter;',
        'uniform float uBustPhase;',
        'uniform float uBustStrength;',
        'uniform float uWindTime;',
        'uniform float uPalmStrength;',
        'uniform vec4 uPalmBounds;',
        'void main() {',
        '  vec2 uv = vUv;',
        '  if (uv.x > 0.28 && uv.x < 0.44 && uv.y > 0.64 && uv.y < 0.80 && uBustStrength > 0.001) {',
        '    float bm = texture2D(uBustMask, uv).r;',
        '    if (bm > 0.001) {',
        '      float ph = uBustPhase * uBustStrength;',
        '      float lift = ph >= 0.0 ? ph : ph * 0.55;',
        '      float fullness = max(0.0, ph) * 0.038 + abs(ph) * 0.013;',
        '      vec2 d = uv - uBustCenter;',
        '      uv = clamp(uv + vec2(-d.x * fullness * bm, -(lift * 0.0044 * bm) - d.y * fullness * bm), vec2(0.001), vec2(0.999));',
        '    }',
        '  }',
        '  vec4 col = texture2D(uTex, uv);',
        '  if (col.a < 0.003) discard;',
        '  if (uPalmStrength > 0.005 && vUv.x > uPalmBounds.x && vUv.x < uPalmBounds.z && vUv.y > uPalmBounds.y && vUv.y < uPalmBounds.w) {',
        '    float inX = smoothstep(uPalmBounds.x, uPalmBounds.x + 0.09, vUv.x) * smoothstep(uPalmBounds.z, uPalmBounds.z - 0.04, vUv.x);',
        '    float inY = smoothstep(uPalmBounds.y, uPalmBounds.y + 0.07, vUv.y) * smoothstep(uPalmBounds.w, uPalmBounds.w - 0.06, vUv.y);',
        '    float notHand = smoothstep(0.50, 0.58, vUv.x) + smoothstep(0.49, 0.43, vUv.y);',
        '    float rockMask = clamp(inX * inY * min(1.0, notHand), 0.0, 1.0);',
        '    if (rockMask > 0.005) {',
        '      float sway = sin(uWindTime * 1.15) * 0.045 + sin(uWindTime * 0.68 + 1.4) * 0.025;',
        '      vec2 p = vec2(vUv.x * 0.90 + vUv.y * 0.44 + sway, -vUv.x * 0.44 + vUv.y * 0.90 + sway * 0.45);',
        '      float dapple = sin(p.x * 36.0 + sin(p.y * 14.0 + uWindTime * 0.9) * 1.1) * 0.65 + sin(p.x * 62.0 - p.y * 18.0 + uWindTime * 1.25) * 0.35;',
        '      float luma = dot(col.rgb, vec3(0.299, 0.587, 0.114));',
        '      float lightDelta = dapple * 0.095 * uPalmStrength * rockMask * (0.45 + 0.55 * smoothstep(0.22, 0.78, luma));',
        '      col.rgb += lightDelta > 0.0 ? vec3(1.05, 1.01, 0.88) * lightDelta * 0.85 : vec3(0.82, 0.92, 1.00) * lightDelta * 0.95;',
        '    }',
        '  }',
        '  gl_FragColor = col;',
        '}'
      ].join('\n')
    });
    materials.push(baseMat);
    var baseGeom = new THREE.PlaneGeometry(WORLD_W, WORLD_H, 48, 48);
    geometries.push(baseGeom);
    var baseMesh = new THREE.Mesh(baseGeom, baseMat);
    baseMesh.position.z = 0.0;
    rootGroup.add(baseMesh);

    // 2. Hair Layers
    function createHairLayer(name, tex, zPos, isSide) {
      var lm = META.layers[name];
      var info = makeLayerPlane(lm, isSide ? 8 : 12, isSide ? 12 : 16);
      var piv = uvToWorld(lm.pivot[0], lm.pivot[1]);
      var uniforms = {
        uTex: { value: tex },
        uPivot: { value: new THREE.Vector2(piv[0] - info.cx, piv[1] - info.cy) },
        uSize: { value: new THREE.Vector2(info.w, info.h) },
        uTime: { value: 0.0 },
        uAngle: { value: 0.0 },
        uWaveAmp: { value: 0.0 },
        uWavePhase: { value: 0.0 }
      };
      var mat = new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        uniforms: uniforms,
        vertexShader: [
          'varying vec2 vUv;',
          'uniform vec2 uPivot;',
          'uniform vec2 uSize;',
          'uniform float uTime;',
          'uniform float uAngle;',
          'uniform float uWaveAmp;',
          'uniform float uWavePhase;',
          'void main() {',
          '  vUv = uv;',
          '  vec3 p = position;',
          '  vec2 rel = p.xy - uPivot;',
          '  float dist = clamp(length(rel) / max(0.001, length(uSize)), 0.0, 1.0);',
          '  float w = pow(dist, ' + (isSide ? '1.55' : '1.35') + ');',
          '  float ang = uAngle * w;',
          '  float c = cos(ang); float s = sin(ang);',
          '  vec2 rotRel = vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);',
          '  float wave = sin(uTime * 2.4 - dist * 5.2 + uWavePhase) * uWaveAmp * pow(dist, 1.8);',
          '  vec2 dir = length(rel) > 0.001 ? normalize(rel) : vec2(0.0, -1.0);',
          '  p.xy = uPivot + rotRel + vec2(-dir.y, dir.x) * wave;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'precision highp float;',
          'varying vec2 vUv;',
          'uniform sampler2D uTex;',
          'void main() {',
          '  vec4 col = texture2D(uTex, vUv);',
          '  if (col.a < 0.003) discard;',
          '  gl_FragColor = col;',
          '}'
        ].join('\n')
      });
      materials.push(mat);
      var mesh = new THREE.Mesh(info.geom, mat);
      mesh.position.set(info.cx, info.cy, zPos);
      rootGroup.add(mesh);
      return { mesh: mesh, uniforms: uniforms };
    }

    var ptLeft = createHairLayer('ponytail_left', textures.ptL, -0.02, false);
    var ptRight = createHairLayer('ponytail_right', textures.ptR, 0.02, false);
    var shLeft = createHairLayer('sidehair_left', textures.shL, 0.03, true);
    var shRight = createHairLayer('sidehair_right', textures.shR, 0.03, true);

    // 3. Eye Blink Overlay
    var eyeInfo = makeLayerPlane(META.layers.eye_blink, 2, 2);
    var eyeUniforms = { uTex: { value: textures.eye }, uOpacity: { value: 0.0 } };
    var eyeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: eyeUniforms,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform float uOpacity; void main() { vec4 c = texture2D(uTex, vUv); float a = c.a * uOpacity; if (a < 0.004) discard; gl_FragColor = vec4(c.rgb, a); }'
    });
    materials.push(eyeMat);
    var eyeMesh = new THREE.Mesh(eyeInfo.geom, eyeMat);
    eyeMesh.position.set(eyeInfo.cx, eyeInfo.cy, 0.035);
    eyeMesh.visible = false;
    rootGroup.add(eyeMesh);

    // 4. Lower Legs (Zero-Gap Knee Overlap + Clean Waterline Meniscus + World-Space Thigh Clip for Right Leg)
    function createLegLayer(name, tex, zPos) {
      var lm = META.layers[name];
      var info = makeLayerPlane(lm, 12, 16);
      var piv = uvToWorld(lm.pivot[0], lm.pivot[1]);
      var waterY = uvToWorld(0.5, lm.waterline_v)[1];
      var restEntryX = uvToWorld(lm.water_entry_u, lm.waterline_v)[0];
      var hasClip = !!(lm.thigh_clip_p0 && lm.thigh_clip_p1);
      var tp0 = hasClip ? uvToWorld(lm.thigh_clip_p0[0], lm.thigh_clip_p0[1]) : [0, 10];
      var tp1 = hasClip ? uvToWorld(lm.thigh_clip_p1[0], lm.thigh_clip_p1[1]) : [1, 10];

      var uniforms = {
        uTex: { value: tex },
        uPivot: { value: new THREE.Vector2(piv[0] - info.cx, piv[1] - info.cy) },
        uMeshPos: { value: new THREE.Vector2(info.cx, info.cy) },
        uAngle: { value: 0.0 },
        uVel: { value: 0.0 },
        uTime: { value: 0.0 },
        uWaterY: { value: waterY },
        uWaterStrength: { value: opts.water },
        uUseThighClip: { value: hasClip ? 1.0 : 0.0 },
        uThighP0: { value: new THREE.Vector2(tp0[0], tp0[1]) },
        uThighP1: { value: new THREE.Vector2(tp1[0], tp1[1]) }
      };

      var mat = new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        uniforms: uniforms,
        vertexShader: [
          'varying vec2 vUv;',
          'varying vec2 vWorldXY;',
          'uniform vec2 uPivot;',
          'uniform vec2 uMeshPos;',
          'uniform float uAngle;',
          'void main() {',
          '  vUv = uv;',
          '  vec3 p = position;',
          '  vec2 rel = p.xy - uPivot;',
          '  float c = cos(uAngle); float s = sin(uAngle);',
          '  p.xy = uPivot + vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);',
          '  vWorldXY = uMeshPos + p.xy;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'precision highp float;',
          'varying vec2 vUv;',
          'varying vec2 vWorldXY;',
          'uniform sampler2D uTex;',
          'uniform float uTime;',
          'uniform float uVel;',
          'uniform float uWaterY;',
          'uniform float uWaterStrength;',
          'uniform float uUseThighClip;',
          'uniform vec2 uThighP0;',
          'uniform vec2 uThighP1;',
          'void main() {',
          '  float clipAlpha = 1.0;',
          '  if (uUseThighClip > 0.5) {',
          '    float tSlope = (uThighP1.y - uThighP0.y) / max(0.0001, (uThighP1.x - uThighP0.x));',
          '    float thighY = uThighP0.y + (vWorldXY.x - uThighP0.x) * tSlope;',
          '    clipAlpha = smoothstep(thighY + 0.003, thighY - 0.004, vWorldXY.y);',
          '    if (clipAlpha < 0.003) discard;',
          '  }',
          '  vec4 col = texture2D(uTex, vUv);',
          '  col.a *= clipAlpha;',
          '  if (col.a < 0.003) discard;',
          '  if (uWaterStrength > 0.001) {',
          '    float depth = uWaterY - vWorldXY.y;',
          '    float subMask = smoothstep(-0.006, 0.015, depth);',
          '    if (subMask > 0.001) {',
          '      col.rgb = mix(col.rgb, col.rgb * vec3(0.70, 0.93, 0.96), 0.14 * clamp(depth * 4.5, 0.0, 1.0) * uWaterStrength * subMask);',
          '    }',
          '    float lineBand = exp(-pow(depth / (0.0075 + abs(uVel) * 0.008), 2.0));',
          '    float shimmer = 0.78 + 0.22 * sin(vWorldXY.x * 85.0 + uTime * 4.2);',
          '    col.rgb += vec3(0.84, 0.97, 1.0) * lineBand * shimmer * (0.36 + abs(uVel) * 0.65) * uWaterStrength;',
          '  }',
          '  gl_FragColor = col;',
          '}'
        ].join('\n')
      });
      materials.push(mat);
      var mesh = new THREE.Mesh(info.geom, mat);
      mesh.position.set(info.cx, info.cy, zPos);
      rootGroup.add(mesh);
      return { mesh: mesh, uniforms: uniforms, pivWorld: new THREE.Vector2(piv[0], piv[1]), waterY: waterY, restEntryX: restEntryX };
    }

    var legLeft = createLegLayer('leg_left', textures.legL, 0.012);
    var legRight = createLegLayer('leg_right', textures.legR, -0.015);
    legRight.mesh.renderOrder = -2;

    // 5. Water Surface Ripples Overlay (Concentric Ripples Only)
    var wp0 = uvToWorld(0.01, 0.57);
    var wp1 = uvToWorld(0.54, 0.74);
    var waterUniforms = {
      uTime: { value: 0.0 },
      uBaseTex: { value: textures.base },
      uWorldSize: { value: new THREE.Vector2(WORLD_W, WORLD_H) },
      uEntryL: { value: new THREE.Vector2(legLeft.restEntryX, legLeft.waterY) },
      uEntryR: { value: new THREE.Vector2(legRight.restEntryX, legRight.waterY) },
      uVelL: { value: 0.0 },
      uVelR: { value: 0.0 },
      uStrength: { value: opts.water }
    };
    var waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: waterUniforms,
      vertexShader: 'varying vec2 vWorldXY; varying vec2 vUv; void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWorldXY = wp.xy; gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: [
        'precision highp float;',
        'varying vec2 vWorldXY;',
        'varying vec2 vUv;',
        'uniform float uTime;',
        'uniform sampler2D uBaseTex;',
        'uniform vec2 uWorldSize;',
        'uniform vec2 uEntryL;',
        'uniform vec2 uEntryR;',
        'uniform float uVelL;',
        'uniform float uVelR;',
        'uniform float uStrength;',
        'float footRipples(vec2 p, vec2 entry, float vel, float t, float scaleX) {',
        '  vec2 d = p - entry;',
        '  vec2 ed = vec2(d.x / scaleX, d.y / (scaleX * 0.27));',
        '  float r = length(ed);',
        '  float rings = pow(max(0.0, sin(r * 17.0 - t * 4.0)), 3.4) * smoothstep(0.16, 0.36, r) * exp(-r * 1.35) * (0.48 + abs(vel) * 1.45);',
        '  float collar = exp(-pow((r - 0.32) / 0.11, 2.0)) * (0.55 + 0.45 * sin(atan(ed.y, ed.x) * 6.0 + t * 4.5)) * (0.42 + abs(vel) * 1.15);',
        '  return clamp(rings + collar * 0.78, 0.0, 1.0);',
        '}',
        'void main() {',
        '  if (uStrength < 0.005) discard;',
        '  vec2 baseUv = vec2(vWorldXY.x / uWorldSize.x + 0.5, vWorldXY.y / uWorldSize.y + 0.5);',
        '  float rockOcc = (baseUv.x > 0.0 && baseUv.x < 1.0 && baseUv.y > 0.0 && baseUv.y < 1.0) ? texture2D(uBaseTex, baseUv).a : 0.0;',
        '  float waterClear = 1.0 - smoothstep(0.05, 0.35, rockOcc);',
        '  if (waterClear < 0.004) discard;',
        '  float foam = clamp(footRipples(vWorldXY, uEntryL, uVelL, uTime, 0.145) + footRipples(vWorldXY, uEntryR, uVelR, uTime + 1.35, 0.108), 0.0, 1.0) * uStrength;',
        '  float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.90, vUv.y);',
        '  float alpha = clamp(foam * 0.78, 0.0, 0.86) * edgeFade * waterClear;',
        '  if (alpha < 0.004) discard;',
        '  vec3 col = mix(vec3(0.45, 0.88, 0.97), vec3(0.94, 0.99, 1.0), clamp(foam * 1.2, 0.0, 1.0));',
        '  gl_FragColor = vec4(col, alpha);',
        '}'
      ].join('\n')
    });
    materials.push(waterMat);
    var waterGeom = new THREE.PlaneGeometry(wp1[0] - wp0[0], wp0[1] - wp1[1], 2, 2);
    geometries.push(waterGeom);
    var waterMesh = new THREE.Mesh(waterGeom, waterMat);
    waterMesh.position.set((wp0[0] + wp1[0]) * 0.5, (wp0[1] + wp1[1]) * 0.5, 0.045);
    rootGroup.add(waterMesh);

    // 6. Bottom-Right Crab Layer
    var crabInfo = makeLayerPlane(META.layers.crab, 10, 8);
    var crabUniforms = {
      uTex: { value: textures.crab },
      uTime: { value: 0.0 },
      uStrength: { value: opts.crab },
      uActivity: { value: 0.0 }
    };
    var crabMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: crabUniforms,
      vertexShader: [
        'varying vec2 vUv;',
        'uniform float uTime;',
        'uniform float uStrength;',
        'uniform float uActivity;',
        'void main() {',
        '  vUv = uv;',
        '  vec3 p = position;',
        '  vec2 c = uv - vec2(0.50, 0.58);',
        '  float legDist = smoothstep(0.14, 0.48, length(c));',
        '  float legWiggle = sin(uTime * 11.0 + c.x * 16.0) * 0.0042 * legDist * uActivity * uStrength;',
        '  float isClaw = smoothstep(0.05, -0.22, c.x) * smoothstep(0.05, -0.25, c.y);',
        '  float clawLift = (0.5 + 0.5 * sin(uTime * 5.5)) * 0.0048 * isClaw * uActivity * uStrength;',
        '  p.y += legWiggle + clawLift;',
        '  p.x += cos(uTime * 9.0 + c.y * 14.0) * 0.0022 * legDist * uActivity * uStrength;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: 'precision highp float; varying vec2 vUv; uniform sampler2D uTex; void main() { vec4 c = texture2D(uTex, vUv); if (c.a < 0.003) discard; gl_FragColor = c; }'
    });
    materials.push(crabMat);
    var crabMesh = new THREE.Mesh(crabInfo.geom, crabMat);
    var crabBaseX = crabInfo.cx;
    var crabBaseY = crabInfo.cy;
    crabMesh.position.set(crabBaseX, crabBaseY, 0.025);
    rootGroup.add(crabMesh);

    // State & Lifecycle
    var reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var paused = false;
    var isVisible = true;
    var isInView = true;
    var destroyed = false;
    var rafId = null;
    var lastFrameTs = performance.now();
    var lastTickTs = lastFrameTs;
    var simTime = 0;
    var windTime = 0;
    var prevAngL = 0;
    var prevAngR = 0;
    var blinkTimer = 1.8;
    var blinkProg = -1;
    var BLINK_DUR = 0.19;

    function triggerBlink() { blinkProg = 0.0; }

    function animate(now) {
      if (destroyed) return;
      rafId = requestAnimationFrame(animate);
      if (paused || !isVisible || !isInView) {
        lastTickTs = now;
        return;
      }
      var elapsedMs = now - lastFrameTs;
      if (elapsedMs < frameIntervalMs - vsyncTol) return;
      lastFrameTs = now;

      var dt = Math.min(0.05, Math.max(0.001, (now - lastTickTs) / 1000));
      lastTickTs = now;

      var motionScale = reducedMotion ? 0.15 : 1.0;
      simTime += dt * motionScale;
      windTime += dt * opts.windSpeed * motionScale;

      var breathPhase = Math.sin(simTime * 1.45);
      baseUniforms.uBreath.value = breathPhase * opts.breath;
      baseUniforms.uBustPhase.value = Math.sin(simTime * 1.45 - 0.38) + 0.16 * Math.sin(simTime * 2.9 - 0.5);
      baseUniforms.uWindTime.value = windTime;

      var blinkAlpha = 0.0;
      if (opts.blinkFreq > 0.01) {
        if (blinkProg >= 0) {
          blinkProg += dt / BLINK_DUR;
          if (blinkProg >= 1.0) {
            blinkProg = -1;
            blinkTimer = (2.4 + Math.random() * 2.8) / Math.max(0.25, opts.blinkFreq);
          } else {
            blinkAlpha = blinkProg < 0.38
              ? Math.sin((blinkProg / 0.38) * Math.PI * 0.5)
              : Math.cos(((blinkProg - 0.38) / 0.62) * Math.PI * 0.5);
          }
        } else {
          blinkTimer -= dt;
          if (blinkTimer <= 0) blinkProg = 0.0;
        }
      }
      eyeUniforms.uOpacity.value = blinkAlpha;
      eyeMesh.visible = blinkAlpha > 0.004;

      var gust = 0.72 + 0.28 * Math.sin(windTime * 0.65);
      var ptAmt = opts.ponytail * gust;
      ptLeft.uniforms.uTime.value = windTime;
      ptLeft.uniforms.uAngle.value = (Math.sin(windTime * 1.65 + 0.4) * 0.078 + breathPhase * 0.012) * ptAmt;
      ptLeft.uniforms.uWaveAmp.value = 0.022 * ptAmt;
      ptLeft.uniforms.uWavePhase.value = 0.6;

      ptRight.uniforms.uTime.value = windTime;
      ptRight.uniforms.uAngle.value = (Math.sin(windTime * 1.48 - 0.55) * 0.068 + breathPhase * 0.014) * ptAmt;
      ptRight.uniforms.uWaveAmp.value = 0.026 * ptAmt;
      ptRight.uniforms.uWavePhase.value = -0.7;

      var shAmt = opts.sidehair * gust;
      shLeft.uniforms.uTime.value = windTime * 1.1;
      shLeft.uniforms.uAngle.value = Math.sin(windTime * 1.9 + 0.2) * 0.055 * shAmt;
      shLeft.uniforms.uWaveAmp.value = 0.009 * shAmt;
      shLeft.uniforms.uWavePhase.value = 0.3;

      shRight.uniforms.uTime.value = windTime * 1.1;
      shRight.uniforms.uAngle.value = Math.sin(windTime * 1.75 - 0.9) * 0.052 * shAmt;
      shRight.uniforms.uWaveAmp.value = 0.010 * shAmt;
      shRight.uniforms.uWavePhase.value = 1.4;

      var angL = Math.sin(simTime * 1.55) * 0.088 * opts.legs;
      var angR = Math.sin(simTime * 1.55 + 2.55) * 0.075 * opts.legs;
      var velL = (angL - prevAngL) / dt;
      var velR = (angR - prevAngR) / dt;
      prevAngL = angL;
      prevAngR = angR;

      legLeft.uniforms.uAngle.value = angL;
      legLeft.uniforms.uVel.value = velL;
      legLeft.uniforms.uTime.value = simTime;
      legRight.uniforms.uAngle.value = angR;
      legRight.uniforms.uVel.value = velR;
      legRight.uniforms.uTime.value = simTime + 0.7;

      var dyL = legLeft.waterY - legLeft.pivWorld.y;
      var dxL0 = legLeft.restEntryX - legLeft.pivWorld.x;
      var entryXL = legLeft.pivWorld.x + dxL0 * Math.cos(angL) - dyL * Math.sin(angL);
      var dyR = legRight.waterY - legRight.pivWorld.y;
      var dxR0 = legRight.restEntryX - legRight.pivWorld.x;
      var entryXR = legRight.pivWorld.x + dxR0 * Math.cos(angR) - dyR * Math.sin(angR);

      waterUniforms.uTime.value = simTime;
      waterUniforms.uEntryL.value.set(entryXL, legLeft.waterY);
      waterUniforms.uEntryR.value.set(entryXR, legRight.waterY);
      waterUniforms.uVelL.value = velL;
      waterUniforms.uVelR.value = velR;

      var crabCycle = (simTime * 0.55) % 4.0;
      var activePulse = crabCycle < 1.5 ? Math.sin((crabCycle / 1.5) * Math.PI) : 0.15;
      var crabScuttle = Math.sin(simTime * 1.4) * 0.0085 * activePulse * opts.crab;
      var crabBob = Math.abs(Math.sin(simTime * 5.2)) * 0.0032 * activePulse * opts.crab;
      crabUniforms.uTime.value = simTime;
      crabUniforms.uActivity.value = activePulse;
      crabMesh.position.set(crabBaseX + crabScuttle * 0.86, crabBaseY + crabScuttle * 0.50 + crabBob, 0.025);
      crabMesh.rotation.z = Math.sin(simTime * 2.6) * 0.025 * activePulse * opts.crab;

      renderer.render(scene, camera);
    }

    var onVis = function () { isVisible = !document.hidden; };
    document.addEventListener('visibilitychange', onVis);

    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(stage);
    window.addEventListener('resize', resize);

    var io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(function (entries) { isInView = !!(entries[0] && entries[0].isIntersecting); }, { threshold: 0.01 })
      : null;
    if (io) io.observe(stage);

    resize();
    rafId = requestAnimationFrame(animate);

    return {
      pause: function () { paused = true; },
      resume: function () { paused = false; lastTickTs = performance.now(); },
      triggerBlink: triggerBlink,
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('resize', resize);
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        for (var i = 0; i < geometries.length; i++) geometries[i].dispose();
        for (var j = 0; j < materials.length; j++) materials[j].dispose();
        for (var k = 0; k < loadedTextures.length; k++) loadedTextures[k].dispose();
        renderer.dispose();
        stage.remove();
      }
    };
  }

  return mountBerrySummer;
});
