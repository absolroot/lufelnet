(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Lufel25D = root.Lufel25D || {};
    root.Lufel25D.mountPuppetWavecatcher = factory().mountPuppetWavecatcher;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CANVAS_W = 1260;
  var CANVAS_H = 908;
  var CHAR_H = 1.0;
  var CHAR_W = CHAR_H * (CANVAS_W / CANVAS_H);

  // Exact lossless tight-crop metadata (UV: u left->right, v bottom->top)
  var LAYERS = {
    body:            { u0: 0.0,      u1: 1.0,      v0: 0.0,      v1: 1.0 },
    hair_left:       { u0: 0.066667, u1: 0.246825, v0: 0.574890, v1: 0.907489 },
    hair_right:      { u0: 0.190476, u1: 0.438095, v0: 0.590308, v1: 0.907489 },
    side_hair_left:  { u0: 0.095238, u1: 0.205556, v0: 0.637665, v1: 0.849119 },
    side_hair_right: { u0: 0.265079, u1: 0.328571, v0: 0.671806, v1: 0.849119 },
    leg_left_lower:  { u0: 0.404762, u1: 0.557143, v0: 0.0,      v1: 0.759912 },
    leg_right_lower: { u0: 0.484921, u1: 0.903175, v0: 0.297357, v1: 0.755507 },
    left_hand:       { u0: 0.220635, u1: 0.388889, v0: 0.535242, v1: 0.657489 },
    blink:           { u0: 0.165079, u1: 0.291270, v0: 0.696035, v1: 0.769824 },
    fish_clown:      { u0: 0.191270, u1: 0.344444, v0: 0.207048, v1: 0.303965 },
    fish_idol:       { u0: 0.599206, u1: 0.770635, v0: 0.534141, v1: 0.648678 },
    fish_foxface:    { u0: 0.711905, u1: 0.949206, v0: 0.444934, v1: 0.668502 },
    fish_bluetang:   { u0: 0.884921, u1: 1.0,      v0: 0.448238, v1: 0.588106 }
  };

  var PIVOTS = {
    leg_left_lower:  { u: 0.465079, v: 0.698238 },
    leg_right_lower: { u: 0.525397, v: 0.696035 }
  };

  var DEFAULT_MOTION = {
    float: 0.55,
    legLeft: 0.70,
    legRight: 0.70,
    hair: 0.50,
    sideHair: 0.50,
    bust: 1.80,
    fish: 1.40,
    bubbles: 0.50
  };

  // --- Shaders (100% raw sRGB pass-through — zero color/gamma shift) ---
  var BODY_VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  var BODY_FRAG = [
    'precision highp float;',
    'uniform sampler2D uMap;',
    'uniform float uBustLift;',
    'uniform float uBustFull;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec2 uv = vUv;',
    '  if (uv.x > 0.195 && uv.x < 0.375 && uv.y > 0.435 && uv.y < 0.610) {',
    '    float d1 = length(vec2((uv.x - 0.258) / 0.056, (uv.y - 0.515) / 0.068));',
    '    float d2 = length(vec2((uv.x - 0.328) / 0.054, (uv.y - 0.530) / 0.068));',
    '    float m1 = smoothstep(1.0, 0.0, d1);',
    '    float m2 = smoothstep(1.0, 0.0, d2);',
    '    float mask = max(m1, m2);',
    '    if (mask > 0.001) {',
    '      float lockFlower = smoothstep(0.200, 0.225, uv.x);',
    '      float lockNeck   = smoothstep(0.602, 0.572, uv.y);',
    '      float lockWaist  = smoothstep(0.440, 0.475, uv.y);',
    '      float thighLim   = 0.365 - (0.55 - uv.y) * 0.16;',
    '      float lockThigh  = smoothstep(thighLim, thighLim - 0.022, uv.x);',
    '      mask *= lockFlower * lockNeck * lockWaist * lockThigh;',
    '      if (mask > 0.001) {',
    '        float dv = mask * (uBustLift * 0.0085 + uBustFull * (uv.y - 0.522) * 0.85);',
    '        float du = mask * (uBustLift * 0.0022 + uBustFull * (uv.x - 0.295) * 0.65);',
    '        uv -= vec2(du, dv);',
    '      }',
    '    }',
    '  }',
    '  vec4 col = texture2D(uMap, uv);',
    '  if (col.a < 0.004) discard;',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  var HAIR_VERT = [
    'uniform float uBuoy;',
    'uniform float uDrift;',
    'uniform float uSide;',
    'uniform float uAmp;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  float distFromRootX = uSide < 0.0 ? (1.0 - uv.x) : uv.x;',
    '  float distFromTop   = 1.0 - uv.y;',
    '  float tipWeight = smoothstep(0.18, 0.92, distFromRootX * 0.72 + distFromTop * 0.48);',
    '  float w = tipWeight * tipWeight * uAmp;',
    '  float wave = sin(distFromRootX * 3.1 + distFromTop * 2.2 + uDrift * 1.45);',
    '  pos.x += uSide * (uBuoy * 0.015 + wave * 0.0065) * w;',
    '  pos.y += (uBuoy * 0.018 + wave * 0.0055) * w;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var SIDE_HAIR_VERT = [
    'uniform float uBuoy;',
    'uniform float uDrift;',
    'uniform float uSide;',
    'uniform float uAmp;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  // Strictly anchor top temple root (uv.y -> 1.0); only lower hanging tips sway',
    '  float distFromTop = 1.0 - uv.y;',
    '  float tip = smoothstep(0.15, 0.96, distFromTop);',
    '  float w = tip * tip * uAmp;',
    '  float wave = sin(distFromTop * 2.8 + uDrift * 1.55);',
    '  pos.x += uSide * (uBuoy * 0.0085 + wave * 0.0042) * w;',
    '  pos.y += (uBuoy * 0.0065 + wave * 0.0025) * w;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var SIMPLE_FRAG = [
    'precision highp float;',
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

  var FISH_VERT = [
    'uniform float uTailPhase;',
    'uniform float uTailAmp;',
    'uniform float uTailDir;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  float tailCoord = uTailDir < 0.5 ? (1.0 - uv.x) : uv.x;',
    '  float flex = smoothstep(0.58, 1.0, tailCoord);',
    '  float w = flex * flex;',
    '  float wag = sin(uTailPhase - tailCoord * 2.8);',
    '  pos.y += wag * uTailAmp * w;',
    '  pos.x += (1.0 - cos(wag * 0.5)) * uTailAmp * 0.18 * w * (uTailDir < 0.5 ? 1.0 : -1.0);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  function applySharpTextureConfig(THREE, tex) {
    // Prevent NPOT downscale AND disable color-space conversion so sRGB pixels pass through bit-exact
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if ('NoColorSpace' in THREE) {
      tex.colorSpace = THREE.NoColorSpace;
    } else if ('LinearEncoding' in THREE) {
      tex.encoding = THREE.LinearEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  function createBubbleTexture(THREE) {
    var size = 128;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    var cx = size * 0.5;
    var cy = size * 0.5;
    var r = size * 0.44;

    var bodyGrad = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.25, r * 0.05, cx, cy, r);
    bodyGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.18)');
    bodyGrad.addColorStop(0.55, 'rgba(135, 232, 255, 0.14)');
    bodyGrad.addColorStop(0.84, 'rgba(92, 206, 255, 0.44)');
    bodyGrad.addColorStop(0.95, 'rgba(185, 245, 255, 0.78)');
    bodyGrad.addColorStop(1.0, 'rgba(185, 245, 255, 0.0)');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx - r * 0.34, cy - r * 0.34);
    ctx.rotate(-0.65);
    var spec = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.26);
    spec.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    spec.addColorStop(0.55, 'rgba(235, 252, 255, 0.65)');
    spec.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = spec;
    ctx.scale(1.25, 0.62);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx + r * 0.30, cy + r * 0.34);
    ctx.rotate(-0.65);
    var rim = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.20);
    rim.addColorStop(0.0, 'rgba(190, 248, 255, 0.68)');
    rim.addColorStop(1.0, 'rgba(190, 248, 255, 0.0)');
    ctx.fillStyle = rim;
    ctx.scale(1.3, 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return applySharpTextureConfig(THREE, new THREE.CanvasTexture(c));
  }

  function uvToWorld(u, v) {
    return { x: (u - 0.5) * CHAR_W, y: (v - 0.5) * CHAR_H };
  }

  function layerRect(info) {
    var w = (info.u1 - info.u0) * CHAR_W;
    var h = (info.v1 - info.v0) * CHAR_H;
    var cx = ((info.u0 + info.u1) * 0.5 - 0.5) * CHAR_W;
    var cy = ((info.v0 + info.v1) * 0.5 - 0.5) * CHAR_H;
    return { w: w, h: h, cx: cx, cy: cy };
  }

  function mountPuppetWavecatcher(container, opts) {
    opts = opts || {};
    var THREE = opts.THREE || (typeof window !== 'undefined' ? window.THREE : null);
    var assetBase = (opts.assetBase || 'assets/img/character-25d/puppet-wavecatcher/').replace(/\/?$/, '/');
    var inlineAssets = opts.inlineAssets || null;
    var isMobile = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    var targetFps = typeof opts.maxFps === 'number' ? opts.maxFps : (isMobile ? 30 : 60);
    var maxDpr = typeof opts.maxDpr === 'number' ? opts.maxDpr : (isMobile ? 1.5 : 2.0);

    var motion = {
      float: DEFAULT_MOTION.float,
      legLeft: DEFAULT_MOTION.legLeft,
      legRight: DEFAULT_MOTION.legRight,
      hair: DEFAULT_MOTION.hair,
      sideHair: DEFAULT_MOTION.sideHair,
      bust: DEFAULT_MOTION.bust,
      fish: DEFAULT_MOTION.fish,
      bubbles: DEFAULT_MOTION.bubbles
    };
    if (opts.motion) {
      for (var mk in motion) {
        if (typeof opts.motion[mk] === 'number' && isFinite(opts.motion[mk])) {
          motion[mk] = Math.max(0, Math.min(2.5, opts.motion[mk]));
        }
      }
    }

    var rootEl = document.createElement('div');
    rootEl.className = 'lufel25d-puppet-wavecatcher-root';
    container.innerHTML = '';
    container.appendChild(rootEl);

    function getAssetUrl(key, ext) {
      if (inlineAssets && inlineAssets[key]) return inlineAssets[key];
      return assetBase + key + '.' + (ext || 'webp');
    }

    function showFallback() {
      rootEl.innerHTML = '';
      var img = document.createElement('img');
      img.className = 'lufel25d-puppet-wavecatcher-fallback';
      img.alt = 'Miyu Summer (Wavecatcher)';
      img.src = getAssetUrl('fallback', 'webp');
      rootEl.appendChild(img);
      if (typeof opts.onReady === 'function') opts.onReady();
    }

    if (!THREE) {
      showFallback();
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        setMotionParams: function () {},
        getMotionParams: function () { return Object.assign({}, motion); },
        destroy: function () { rootEl.innerHTML = ''; }
      };
    }

    // Ensure 100% raw sRGB pass-through (zero Three.js color-space / gamma shift between shaders & basic materials)
    if (THREE.ColorManagement) {
      THREE.ColorManagement.enabled = false;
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
      showFallback();
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        setMotionParams: function () {},
        getMotionParams: function () { return Object.assign({}, motion); },
        destroy: function () { rootEl.innerHTML = ''; }
      };
    }

    if ('outputColorSpace' in renderer && 'LinearSRGBColorSpace' in THREE) {
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    } else if ('outputEncoding' in renderer && 'LinearEncoding' in THREE) {
      renderer.outputEncoding = THREE.LinearEncoding;
    }
    renderer.toneMapping = THREE.NoToneMapping;

    var canvas = renderer.domElement;
    canvas.className = 'lufel25d-puppet-wavecatcher-canvas';
    rootEl.appendChild(canvas);
    renderer.setClearColor(0x000000, 0);
    renderer.sortObjects = true;

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    camera.position.set(0, 0, 5);

    var charGroup = new THREE.Group();
    scene.add(charGroup);

    var disposables = { geometries: [], materials: [], textures: [] };
    function trackGeo(g) { disposables.geometries.push(g); return g; }
    function trackMat(m) { disposables.materials.push(m); return m; }
    function trackTex(t) { disposables.textures.push(t); return t; }

    var loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    var assetKeys = [
      'body', 'hair_left', 'hair_right', 'side_hair_left', 'side_hair_right',
      'leg_left_lower', 'leg_right_lower',
      'left_hand', 'blink',
      'fish_clown', 'fish_idol', 'fish_foxface', 'fish_bluetang'
    ];
    var textures = {};
    var loadedCount = 0;
    var destroyed = false;
    var sceneReady = false;

    var bodyUniforms = { uMap: { value: null }, uBustLift: { value: 0 }, uBustFull: { value: 0 } };
    var hairLeftUniforms = { uMap: { value: null }, uBuoy: { value: 0 }, uDrift: { value: 0 }, uSide: { value: -1.0 }, uAmp: { value: 1.0 }, uOpacity: { value: 1.0 } };
    var hairRightUniforms = { uMap: { value: null }, uBuoy: { value: 0 }, uDrift: { value: 0 }, uSide: { value: 1.0 }, uAmp: { value: 1.0 }, uOpacity: { value: 1.0 } };
    var sideHairLeftUniforms  = { uMap: { value: null }, uBuoy: { value: 0 }, uDrift: { value: 0 }, uSide: { value: -1.0 }, uAmp: { value: 1.0 }, uOpacity: { value: 1.0 } };
    var sideHairRightUniforms = { uMap: { value: null }, uBuoy: { value: 0 }, uDrift: { value: 0 }, uSide: { value: 1.0 }, uAmp: { value: 1.0 }, uOpacity: { value: 1.0 } };
    var blinkUniforms = { uMap: { value: null }, uOpacity: { value: 0.0 } };
    var blinkMesh = null;
    var legLeftPivot = null;
    var legRightPivot = null;
    var fishControllers = [];

    // 2-Pass Packed InstancedMesh underwater bubbles (Back & Front, face-avoiding)
    var BUBBLE_COUNT = 34;
    var bubbles = [];
    var bubbleTex = trackTex(createBubbleTexture(THREE));
    var bubbleGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
    var bubbleMatBack = trackMat(new THREE.MeshBasicMaterial({
      map: bubbleTex, transparent: true, opacity: 0.72, depthWrite: false, depthTest: false
    }));
    var bubbleMatFront = trackMat(new THREE.MeshBasicMaterial({
      map: bubbleTex, transparent: true, opacity: 0.88, depthWrite: false, depthTest: false
    }));
    var bubbleInstBack = new THREE.InstancedMesh(bubbleGeo, bubbleMatBack, BUBBLE_COUNT);
    var bubbleInstFront = new THREE.InstancedMesh(bubbleGeo, bubbleMatFront, BUBBLE_COUNT);
    bubbleInstBack.renderOrder = 4;
    bubbleInstFront.renderOrder = 22;
    bubbleInstBack.frustumCulled = false;
    bubbleInstFront.frustumCulled = false;
    scene.add(bubbleInstBack);
    scene.add(bubbleInstFront);

    var seed = 20260721;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    var faceCenter = uvToWorld(0.222, 0.730);
    var faceRx = 0.21;
    var faceRy = 0.19;

    for (var bi = 0; bi < BUBBLE_COUNT; bi++) {
      var isFront = (bi % 2 === 0);
      var bx = (rand() - 0.5) * (CHAR_W * 1.08);
      var by = (rand() - 0.5) * (CHAR_H * 1.15);
      var fdx = (bx - faceCenter.x) / faceRx;
      var fdy = (by - faceCenter.y) / faceRy;
      if (fdx * fdx + fdy * fdy < 1.25) {
        bx += (bx < faceCenter.x ? -0.22 : 0.26);
      }
      var size = (isFront ? 0.016 : 0.012) + Math.pow(rand(), 1.9) * (isFront ? 0.044 : 0.032);
      bubbles.push({
        baseX: bx,
        y: by,
        size: size,
        speed: 0.045 + rand() * 0.068,
        wobbleAmp: 0.014 + rand() * 0.022,
        wobbleFreq: 0.9 + rand() * 1.1,
        phase: rand() * Math.PI * 2,
        front: isFront
      });
    }

    var dummyPos = new THREE.Vector3();
    var dummyQuat = new THREE.Quaternion();
    var dummyScale = new THREE.Vector3();
    var dummyMat = new THREE.Matrix4();

    function buildScene() {
      function makeHair(key, uniforms, renderOrder) {
        var r = layerRect(LAYERS[key]);
        uniforms.uMap.value = textures[key];
        var geo = trackGeo(new THREE.PlaneGeometry(r.w, r.h, 8, 12));
        var mat = trackMat(new THREE.ShaderMaterial({
          uniforms: uniforms,
          vertexShader: HAIR_VERT,
          fragmentShader: SIMPLE_FRAG,
          transparent: true,
          depthWrite: false,
          depthTest: false
        }));
        var mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(r.cx, r.cy, 0);
        mesh.renderOrder = renderOrder;
        charGroup.add(mesh);
        return mesh;
      }
      makeHair('hair_left', hairLeftUniforms, 6);
      makeHair('hair_right', hairRightUniforms, 7);

      bodyUniforms.uMap.value = textures.body;
      var bodyGeo = trackGeo(new THREE.PlaneGeometry(CHAR_W, CHAR_H, 1, 1));
      var bodyMat = trackMat(new THREE.ShaderMaterial({
        uniforms: bodyUniforms,
        vertexShader: BODY_VERT,
        fragmentShader: BODY_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false
      }));
      var bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.renderOrder = 10;
      charGroup.add(bodyMesh);

      // Pure RIGID knee-pivoted lower legs (use identical SIMPLE_FRAG for guaranteed 100% color match)
      function makeRigidLeg(key, pivotUV, renderOrder) {
        var r = layerRect(LAYERS[key]);
        var p = uvToWorld(pivotUV.u, pivotUV.v);
        var group = new THREE.Group();
        group.position.set(p.x, p.y, 0);
        var geo = trackGeo(new THREE.PlaneGeometry(r.w, r.h, 1, 1));
        var mat = trackMat(new THREE.ShaderMaterial({
          uniforms: { uMap: { value: textures[key] }, uOpacity: { value: 1.0 } },
          vertexShader: BODY_VERT,
          fragmentShader: SIMPLE_FRAG,
          transparent: true,
          depthWrite: false,
          depthTest: false
        }));
        var mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(r.cx - p.x, r.cy - p.y, 0);
        mesh.renderOrder = renderOrder;
        group.add(mesh);
        charGroup.add(group);
        return group;
      }
      legRightPivot = makeRigidLeg('leg_right_lower', PIVOTS.leg_right_lower, 11);
      legLeftPivot  = makeRigidLeg('leg_left_lower',  PIVOTS.leg_left_lower,  12);

      var hr = layerRect(LAYERS.left_hand);
      var handMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(hr.w, hr.h, 1, 1)),
        trackMat(new THREE.ShaderMaterial({
          uniforms: { uMap: { value: textures.left_hand }, uOpacity: { value: 1.0 } },
          vertexShader: BODY_VERT,
          fragmentShader: SIMPLE_FRAG,
          transparent: true,
          depthWrite: false,
          depthTest: false
        }))
      );
      handMesh.position.set(hr.cx, hr.cy, 0);
      handMesh.renderOrder = 13;
      charGroup.add(handMesh);

      var br = layerRect(LAYERS.blink);
      blinkUniforms.uMap.value = textures.blink;
      blinkMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(br.w, br.h, 1, 1)),
        trackMat(new THREE.ShaderMaterial({
          uniforms: blinkUniforms,
          vertexShader: BODY_VERT,
          fragmentShader: SIMPLE_FRAG,
          transparent: true,
          depthWrite: false,
          depthTest: false
        }))
      );
      blinkMesh.position.set(br.cx, br.cy, 0);
      blinkMesh.renderOrder = 14;
      blinkMesh.visible = false;
      charGroup.add(blinkMesh);

      function makeSideHair(key, uniforms, renderOrder) {
        var r = layerRect(LAYERS[key]);
        uniforms.uMap.value = textures[key];
        var geo = trackGeo(new THREE.PlaneGeometry(r.w, r.h, 6, 10));
        var mat = trackMat(new THREE.ShaderMaterial({
          uniforms: uniforms,
          vertexShader: SIDE_HAIR_VERT,
          fragmentShader: SIMPLE_FRAG,
          transparent: true,
          depthWrite: false,
          depthTest: false
        }));
        var mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(r.cx, r.cy, 0);
        mesh.renderOrder = renderOrder;
        charGroup.add(mesh);
        return mesh;
      }
      makeSideHair('side_hair_left',  sideHairLeftUniforms,  15);
      makeSideHair('side_hair_right', sideHairRightUniforms, 15);

      var fishSpecs = [
        { key: 'fish_clown',    order: 16, rx: 0.036, ry: 0.020, freq: 0.42, phase: 0.2,  tailFreq: 5.2, tailAmp: 0.0075, tiltScale: 1.45, tailDir: 0.0 },
        { key: 'fish_idol',     order: 17, rx: 0.032, ry: 0.018, freq: 0.36, phase: 2.1,  tailFreq: 4.4, tailAmp: 0.0085, tiltScale: 1.35, tailDir: 0.0 },
        { key: 'fish_foxface',  order: 18, rx: 0.034, ry: 0.022, freq: 0.31, phase: 3.9,  tailFreq: 4.0, tailAmp: 0.0095, tiltScale: 1.25, tailDir: 0.0 },
        { key: 'fish_bluetang', order: 19, rx: 0.028, ry: 0.024, freq: 0.48, phase: 5.1,  tailFreq: 5.8, tailAmp: 0.0070, tiltScale: 1.55, tailDir: 0.0 }
      ];

      for (var fi = 0; fi < fishSpecs.length; fi++) {
        var sp = fishSpecs[fi];
        var fr = layerRect(LAYERS[sp.key]);
        var fUniforms = {
          uMap: { value: textures[sp.key] },
          uOpacity: { value: 1.0 },
          uTailPhase: { value: 0.0 },
          uTailAmp: { value: sp.tailAmp },
          uTailDir: { value: sp.tailDir }
        };
        var fGeo = trackGeo(new THREE.PlaneGeometry(fr.w, fr.h, 12, 4));
        var fMat = trackMat(new THREE.ShaderMaterial({
          uniforms: fUniforms,
          vertexShader: FISH_VERT,
          fragmentShader: SIMPLE_FRAG,
          transparent: true,
          depthWrite: false,
          depthTest: false
        }));
        var fMesh = new THREE.Mesh(fGeo, fMat);
        fMesh.position.set(fr.cx, fr.cy, 0);
        fMesh.renderOrder = sp.order;
        scene.add(fMesh);
        fishControllers.push({
          mesh: fMesh,
          uniforms: fUniforms,
          baseX: fr.cx,
          baseY: fr.cy,
          spec: sp
        });
      }

      sceneReady = true;
      updateLayout();
      renderFrame(0, 0);
      if (typeof opts.onReady === 'function') opts.onReady();
    }

    function onAssetLoaded() {
      loadedCount++;
      if (loadedCount === assetKeys.length && !destroyed) {
        buildScene();
      }
    }

    for (var ki = 0; ki < assetKeys.length; ki++) {
      (function (key) {
        loader.load(
          getAssetUrl(key, 'webp'),
          function (tex) {
            if (destroyed) { tex.dispose(); return; }
            textures[key] = trackTex(applySharpTextureConfig(THREE, tex));
            onAssetLoaded();
          },
          undefined,
          function () {
            if (!destroyed) showFallback();
          }
        );
      })(assetKeys[ki]);
    }

    var PAD_W = CHAR_W * 1.05;
    var PAD_H = CHAR_H * 1.06;

    function updateLayout() {
      if (destroyed) return;
      var rect = rootEl.getBoundingClientRect();
      var cw = Math.max(1, Math.floor(rect.width));
      var ch = Math.max(1, Math.floor(rect.height));
      var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(cw, ch, false);

      var aspect = cw / ch;
      var targetAspect = PAD_W / PAD_H;
      var viewW, viewH;
      if (aspect >= targetAspect) {
        viewH = PAD_H;
        viewW = PAD_H * aspect;
      } else {
        viewW = PAD_W;
        viewH = PAD_W / aspect;
      }
      camera.left = -viewW * 0.5;
      camera.right = viewW * 0.5;
      camera.top = viewH * 0.5;
      camera.bottom = -viewH * 0.5;
      camera.updateProjectionMatrix();
    }

    var blinkTimer = 2.6;
    var blinkActive = false;
    var blinkElapsed = 0;
    var blinkDuration = 0.21;
    var doubleBlinkPending = false;

    function triggerBlink() {
      blinkActive = true;
      blinkElapsed = 0;
    }

    function updateBlink(dt) {
      if (!blinkMesh) return;
      if (!blinkActive) {
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkActive = true;
          blinkElapsed = 0;
          doubleBlinkPending = (Math.random() < 0.22);
        }
      }
      var opacity = 0.0;
      if (blinkActive) {
        blinkElapsed += dt;
        var p = blinkElapsed / blinkDuration;
        if (p >= 1.0) {
          blinkActive = false;
          opacity = 0.0;
          if (doubleBlinkPending) {
            doubleBlinkPending = false;
            blinkTimer = 0.14;
          } else {
            blinkTimer = 3.2 + Math.random() * 2.8;
          }
        } else {
          if (p < 0.38) opacity = p / 0.38;
          else if (p < 0.55) opacity = 1.0;
          else opacity = 1.0 - (p - 0.55) / 0.45;
          opacity = opacity * opacity * (3.0 - 2.0 * opacity);
        }
      }
      blinkUniforms.uOpacity.value = opacity;
      blinkMesh.visible = (opacity > 0.004);
    }

    function renderFrame(t, dt) {
      if (!sceneReady || destroyed) return;

      var w = 1.10;
      var floatSin = Math.sin(t * w);
      var floatY = floatSin * 0.015 * motion.float;
      var bodyTilt = Math.sin(t * 0.55 + 0.4) * 0.007 * motion.float;

      charGroup.position.y = floatY;
      charGroup.rotation.z = bodyTilt;

      var hairBuoy = -Math.cos(t * w - 0.35);
      hairLeftUniforms.uBuoy.value = hairBuoy;
      hairLeftUniforms.uDrift.value = t;
      hairLeftUniforms.uAmp.value = motion.hair;
      hairRightUniforms.uBuoy.value = -Math.cos(t * w - 0.42);
      hairRightUniforms.uDrift.value = t + 0.8;
      hairRightUniforms.uAmp.value = motion.hair;
      sideHairLeftUniforms.uBuoy.value  = -Math.cos(t * w - 0.28);
      sideHairLeftUniforms.uDrift.value = t + 0.35;
      sideHairLeftUniforms.uAmp.value   = motion.sideHair;
      sideHairRightUniforms.uBuoy.value  = -Math.cos(t * w - 0.32);
      sideHairRightUniforms.uDrift.value = t + 1.15;
      sideHairRightUniforms.uAmp.value   = motion.sideHair;

      var bPhase = Math.sin(t * w - 0.38);
      bodyUniforms.uBustLift.value = (bPhase >= 0.0 ? bPhase : (bPhase * 0.55)) * motion.bust;
      bodyUniforms.uBustFull.value = (bPhase > 0.0 ? (bPhase * 0.016) : 0.0) * motion.bust;

      if (legLeftPivot) {
        legLeftPivot.rotation.z = (Math.sin(t * w - 0.55) * 0.080 + Math.sin(t * 0.55) * 0.012) * motion.legLeft;
      }
      if (legRightPivot) {
        legRightPivot.rotation.z = (Math.sin(t * w - 1.25) * 0.094 + Math.cos(t * 0.55) * 0.014) * motion.legRight;
      }

      updateBlink(dt);

      var fishAmp = motion.fish;
      for (var fi = 0; fi < fishControllers.length; fi++) {
        var fc = fishControllers[fi];
        var sp = fc.spec;
        var ang = t * sp.freq + sp.phase;
        var ox = Math.sin(ang) * sp.rx * fishAmp;
        var oy = (Math.sin(ang * 2.0 + 0.35) * sp.ry * 0.65 + Math.cos(ang * 0.7) * sp.ry * 0.35) * fishAmp;
        var vx = Math.cos(ang) * sp.rx * sp.freq * fishAmp;
        var vy = (Math.cos(ang * 2.0 + 0.35) * 2.0 * sp.ry * 0.65 - Math.sin(ang * 0.7) * 0.7 * sp.ry * 0.35) * sp.freq * fishAmp;
        fc.mesh.position.x = fc.baseX + ox;
        fc.mesh.position.y = fc.baseY + oy;
        var pitch = fishAmp > 0.001 ? Math.atan2(vy, Math.abs(vx) + 0.045) * 0.32 * sp.tiltScale : 0;
        fc.mesh.rotation.z = Math.max(-0.16, Math.min(0.16, pitch));
        fc.uniforms.uTailPhase.value = t * sp.tailFreq + sp.phase;
        fc.uniforms.uTailAmp.value = sp.tailAmp * fishAmp;
      }

      var bAmp = motion.bubbles;
      var fIdx = 0;
      var bIdx = 0;
      if (bAmp > 0.005) {
        var yTop = CHAR_H * 0.62;
        var yBot = -CHAR_H * 0.60;
        var ySpan = yTop - yBot;
        bubbleMatBack.opacity = Math.min(1.0, 0.72 * Math.min(1.3, bAmp));
        bubbleMatFront.opacity = Math.min(1.0, 0.88 * Math.min(1.3, bAmp));
        var activeCount = Math.min(BUBBLE_COUNT, Math.max(1, Math.round(BUBBLE_COUNT * Math.min(1.0, bAmp))));

        for (var bi = 0; bi < activeCount; bi++) {
          var b = bubbles[bi];
          b.y += b.speed * Math.max(0.35, bAmp) * dt;
          if (b.y > yTop) b.y -= ySpan;
          var curX = b.baseX + Math.sin(t * b.wobbleFreq + b.phase) * b.wobbleAmp;
          var curY = b.y;

          var fdx = (curX - faceCenter.x) / faceRx;
          var fdy = (curY - (faceCenter.y + floatY)) / faceRy;
          var fDistSq = fdx * fdx + fdy * fdy;
          if (fDistSq < 1.0) continue;

          var edgeFade = 1.0;
          if (curY < yBot + 0.12) edgeFade = Math.max(0.0, (curY - yBot) / 0.12);
          else if (curY > yTop - 0.14) edgeFade = Math.max(0.0, (yTop - curY) / 0.14);
          if (fDistSq < 1.55) edgeFade *= (fDistSq - 1.0) / 0.55;
          if (edgeFade < 0.04) continue;

          var pulse = 1.0 + Math.sin(t * 2.6 + b.phase) * 0.06;
          var sizeScale = 0.75 + 0.25 * Math.min(2.0, bAmp);
          var s = b.size * edgeFade * sizeScale;
          dummyPos.set(curX, curY, 0);
          dummyScale.set(s * pulse, s / pulse, 1);
          dummyMat.compose(dummyPos, dummyQuat, dummyScale);

          if (b.front) bubbleInstFront.setMatrixAt(fIdx++, dummyMat);
          else bubbleInstBack.setMatrixAt(bIdx++, dummyMat);
        }
      }
      bubbleInstFront.count = fIdx;
      bubbleInstBack.count = bIdx;
      bubbleInstFront.visible = fIdx > 0;
      bubbleInstBack.visible = bIdx > 0;
      if (fIdx > 0) bubbleInstFront.instanceMatrix.needsUpdate = true;
      if (bIdx > 0) bubbleInstBack.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    }

    var reducedMotion = typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var rafId = null;
    var userPaused = false;
    var tabHidden = typeof document !== 'undefined' ? document.hidden : false;
    var inView = true;
    var simTime = 0;
    var lastFrameTs = 0;
    var frameIntervalMs = 1000 / Math.max(1, targetFps);
    var vsyncTolMs = targetFps >= 60 ? 4.0 : 2.5;

    function shouldRun() {
      return !destroyed && !userPaused && !tabHidden && inView && !reducedMotion;
    }

    function tick(now) {
      rafId = null;
      if (!shouldRun()) return;
      rafId = window.requestAnimationFrame(tick);

      if (lastFrameTs === 0) {
        lastFrameTs = now;
        renderFrame(simTime, 0);
        return;
      }
      var elapsedMs = now - lastFrameTs;
      if (elapsedMs < frameIntervalMs - vsyncTolMs) return;

      var dt = Math.min(elapsedMs * 0.001, 0.05);
      lastFrameTs = now;
      simTime += dt;
      renderFrame(simTime, dt);
    }

    function startLoop() {
      if (shouldRun() && rafId === null) {
        lastFrameTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function stopLoop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function onVisibilityChange() {
      tabHidden = document.hidden;
      if (tabHidden) stopLoop();
      else startLoop();
    }

    function onContextLost(ev) {
      ev.preventDefault();
      stopLoop();
      showFallback();
    }

    var resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(function () {
        updateLayout();
        if (sceneReady) renderFrame(simTime, 0);
      });
      resizeObserver.observe(rootEl);
    } else {
      window.addEventListener('resize', updateLayout);
    }

    var intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(function (entries) {
        if (!entries || !entries.length) return;
        inView = entries[0].isIntersecting;
        if (inView) startLoop();
        else stopLoop();
      }, { threshold: 0.01 });
      intersectionObserver.observe(rootEl);
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    startLoop();

    return {
      pause: function () {
        userPaused = true;
        stopLoop();
      },
      resume: function () {
        userPaused = false;
        startLoop();
      },
      triggerBlink: triggerBlink,
      setMotionParams: function (next) {
        if (!next) return;
        for (var k in motion) {
          if (typeof next[k] === 'number' && isFinite(next[k])) {
            motion[k] = Math.max(0, Math.min(2.5, next[k]));
          }
        }
        if (sceneReady) renderFrame(simTime, 0);
      },
      getMotionParams: function () {
        return {
          float: motion.float,
          legLeft: motion.legLeft,
          legRight: motion.legRight,
          hair: motion.hair,
          sideHair: motion.sideHair,
          bust: motion.bust,
          fish: motion.fish,
          bubbles: motion.bubbles
        };
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        stopLoop();
        document.removeEventListener('visibilitychange', onVisibilityChange);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        if (resizeObserver) resizeObserver.disconnect();
        else window.removeEventListener('resize', updateLayout);
        if (intersectionObserver) intersectionObserver.disconnect();

        for (var i = 0; i < disposables.geometries.length; i++) disposables.geometries[i].dispose();
        for (var j = 0; j < disposables.materials.length; j++) disposables.materials[j].dispose();
        for (var k = 0; k < disposables.textures.length; k++) disposables.textures[k].dispose();
        renderer.dispose();
        rootEl.innerHTML = '';
      }
    };
  }

  return { mountPuppetWavecatcher: mountPuppetWavecatcher };
}));
