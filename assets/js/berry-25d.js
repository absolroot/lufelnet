(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.Lufel25D = root.Lufel25D || {};
    root.Lufel25D.mountBerry = factory(root).mountBerry;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (global) {
  'use strict';

  var IMG_W = 1087;
  var IMG_H = 1816;
  var ASPECT = IMG_W / IMG_H;
  var CHAR_H = 2.0;
  var CHAR_W = CHAR_H * ASPECT;

  var BLINK_UV = {
    u0: 0.3403863845446182,
    u1: 0.43330266789328425,
    v0: 0.763215859030837,
    v1: 0.7979074889867841
  };

  function isMobileDevice() {
    if (typeof navigator === 'undefined') return false;
    return /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent || '') ||
      (typeof window !== 'undefined' && window.innerWidth <= 768);
  }

  function resolveAssetUrl(baseUrl, name, inlineMap) {
    if (inlineMap && inlineMap[name]) return inlineMap[name];
    var cleanBase = (baseUrl || '/assets/img/character-25d/berry/').replace(/\/+$/, '');
    return cleanBase + '/' + name;
  }

  var SHARP_SAMPLE_GLSL = [
    'vec4 sampleCrisp(sampler2D tex, vec2 uv, vec2 texel, float amt) {',
    '  vec4 c = texture2D(tex, uv);',
    '  if (amt <= 0.001 || c.a < 0.01) return c;',
    '  vec4 n = texture2D(tex, uv + vec2(0.0, texel.y));',
    '  vec4 s = texture2D(tex, uv - vec2(0.0, texel.y));',
    '  vec4 e = texture2D(tex, uv + vec2(texel.x, 0.0));',
    '  vec4 w = texture2D(tex, uv - vec2(texel.x, 0.0));',
    '  vec3 avg = (n.rgb * n.a + s.rgb * s.a + e.rgb * e.a + w.rgb * w.a) / max(n.a + s.a + e.a + w.a, 0.001);',
    '  vec3 sharp = clamp(c.rgb + (c.rgb - avg) * amt, 0.0, 1.0);',
    '  return vec4(sharp, c.a);',
    '}'
  ].join('\n');

  var ROTATE_AROUND_GLSL = [
    'vec2 rotateAround(vec2 p, vec2 pivot, float angle) {',
    '  float c = cos(angle);',
    '  float s = sin(angle);',
    '  vec2 d = p - pivot;',
    '  return pivot + vec2(d.x * c - d.y * s, d.x * s + d.y * c);',
    '}'
  ].join('\n');

  // 1. VEIL BACK SHADER
  var VEIL_VERT = [
    'uniform float uWave1;',
    'uniform float uWave2;',
    'uniform float uBuoy;',
    'uniform float uAmp;',
    'varying vec2 vUv;',
    'varying float vBillow;',
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  float distX = clamp((abs(uv.x - 0.465) - 0.065) / 0.28, 0.0, 1.0);',
    '  float lowWisp = smoothstep(0.62, 0.51, uv.y) * smoothstep(0.46, 0.57, uv.x) * smoothstep(0.65, 0.56, uv.x);',
    '  float flex = clamp(pow(distX, 1.35) + lowWisp * 0.65, 0.0, 1.0);',
    '  float sideSign = uv.x < 0.465 ? -1.0 : 1.0;',
    '  float phase = uv.y * 9.5 + uv.x * 4.2;',
    '  float wA = sin(phase + uWave1);',
    '  float wB = cos(phase * 1.65 - uWave2);',
    '  pos.x += (wA * 0.0145 + wB * 0.0055) * flex * uAmp;',
    '  pos.y += (uBuoy * 0.0155 + wB * 0.0068 + sideSign * wA * 0.0032) * flex * uAmp;',
    '  vBillow = (wA * 0.5 + 0.5) * flex * min(1.0, uAmp);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var VEIL_FRAG = [
    'uniform sampler2D uMap;',
    'uniform vec2 uTexel;',
    'uniform float uSharp;',
    'varying vec2 vUv;',
    'varying float vBillow;',
    SHARP_SAMPLE_GLSL,
    'void main() {',
    '  vec4 col = sampleCrisp(uMap, vUv, uTexel, uSharp * 0.65);',
    '  if (col.a < 0.004) discard;',
    '  col.rgb += vec3(0.045, 0.025, 0.065) * vBillow * col.a;',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  // 2. SCYTHE BACK SHADER
  var SCYTHE_VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  var SCYTHE_FRAG = [
    'uniform sampler2D uMap;',
    'uniform vec2 uTexel;',
    'uniform float uSharp;',
    'uniform float uGlintPos;',
    'uniform float uRubyPulse;',
    'uniform float uFxAmp;',
    'varying vec2 vUv;',
    SHARP_SAMPLE_GLSL,
    'void main() {',
    '  vec4 col = sampleCrisp(uMap, vUv, uTexel, uSharp);',
    '  if (col.a < 0.004) discard;',
    '  if (uFxAmp > 0.001) {',
    '    float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));',
    '    if (vUv.x < 0.76 && vUv.y > 0.26 && vUv.y < 0.61) {',
    '      float diag = vUv.x * 1.15 - vUv.y * 0.45;',
    '      float band = exp(-pow((diag - uGlintPos) / 0.068, 2.0));',
    '      float metalMask = smoothstep(0.42, 0.78, lum);',
    '      col.rgb += vec3(0.32, 0.26, 0.36) * band * metalMask * uFxAmp;',
    '    }',
    '    if (vUv.y > 0.90 && vUv.x < 0.28) {',
    '      float dGem = length((vUv - vec2(0.187, 0.958)) * vec2(1.0, 1.67));',
    '      float gemGlow = smoothstep(0.065, 0.012, dGem) * smoothstep(0.15, 0.55, col.r - col.g);',
    '      col.rgb += vec3(0.38, 0.06, 0.18) * gemGlow * uRubyPulse * uFxAmp;',
    '    }',
    '    if (vUv.x > 0.67 && vUv.y > 0.25 && vUv.y < 0.50) {',
    '      float crimsonMask = smoothstep(0.14, 0.45, col.r - col.g);',
    '      col.rgb += vec3(0.16, 0.02, 0.08) * crimsonMask * uRubyPulse * uFxAmp;',
    '    }',
    '  }',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  // 3. HAIR PIVOT ARC SHADER
  var HAIR_VERT = [
    'uniform vec2 uPivot;',
    'uniform float uAngle;',
    'uniform float uTipAngle;',
    'uniform float uMaxDist;',
    'varying vec2 vUv;',
    ROTATE_AROUND_GLSL,
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  float dist = length(pos.xy - uPivot);',
    '  float w = clamp(dist / max(uMaxDist, 0.001), 0.0, 1.0);',
    '  float theta = uAngle * pow(w, 1.15) + uTipAngle * pow(w, 2.2);',
    '  pos.xy = rotateAround(pos.xy, uPivot, theta);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var SIMPLE_CRISP_FRAG = [
    'uniform sampler2D uMap;',
    'uniform vec2 uTexel;',
    'uniform float uSharp;',
    'varying vec2 vUv;',
    SHARP_SAMPLE_GLSL,
    'void main() {',
    '  vec4 col = sampleCrisp(uMap, vUv, uTexel, uSharp);',
    '  if (col.a < 0.004) discard;',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  // 4. LEG PIVOT SHADER
  var LEG_VERT = [
    'uniform vec2 uPivot;',
    'uniform float uAngle;',
    'varying vec2 vUv;',
    ROTATE_AROUND_GLSL,
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  pos.xy = rotateAround(pos.xy, uPivot, uAngle);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  // 5. CORE BODY SHADER
  var BODY_VERT = [
    'uniform float uSkirtWave1;',
    'uniform float uSkirtWave2;',
    'uniform float uBuoy;',
    'uniform float uSkirtAmp;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  vec3 pos = position;',
    '  if (uSkirtAmp > 0.001) {',
    '    float leftTip = smoothstep(0.285, 0.135, uv.x) * smoothstep(0.575, 0.515, uv.y) * smoothstep(0.430, 0.470, uv.y);',
    '    float rightTip = smoothstep(0.505, 0.585, uv.x) * smoothstep(0.625, 0.575, uv.x) * smoothstep(0.515, 0.455, uv.y) * smoothstep(0.395, 0.435, uv.y);',
    '    float skirtMask = clamp(leftTip + rightTip * 0.78, 0.0, 1.0);',
    '    if (skirtMask > 0.001) {',
    '      float w = sin(uv.x * 16.0 + uv.y * 10.0 + uSkirtWave1);',
    '      float w2 = cos(uv.y * 14.0 - uSkirtWave2);',
    '      pos.x += (w * 0.0095 + w2 * 0.0032) * skirtMask * uSkirtAmp;',
    '      pos.y += (uBuoy * 0.0090 + w2 * 0.0042) * skirtMask * uSkirtAmp;',
    '    }',
    '  }',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
    '}'
  ].join('\n');

  var BODY_FRAG = [
    'uniform sampler2D uMap;',
    'uniform vec2 uTexel;',
    'uniform float uSharp;',
    'uniform float uBustPhase;',
    'uniform float uBustAmp;',
    'uniform float uGemPulse;',
    'uniform float uFxAmp;',
    'varying vec2 vUv;',
    SHARP_SAMPLE_GLSL,
    'void main() {',
    '  vec2 uv = vUv;',
    '  if (uBustAmp > 0.001 && uv.x > 0.385 && uv.x < 0.595 && uv.y > 0.615 && uv.y < 0.718) {',
    '    float lockY = smoothstep(0.620, 0.642, uv.y) * smoothstep(0.712, 0.692, uv.y);',
    '    float lockX = smoothstep(0.392, 0.415, uv.x) * smoothstep(0.588, 0.568, uv.x);',
    '    vec2 dL = (uv - vec2(0.448, 0.664)) / vec2(0.058, 0.036);',
    '    vec2 dR = (uv - vec2(0.542, 0.668)) / vec2(0.044, 0.034);',
    '    float lobeL = exp(-dot(dL, dL) * 1.45);',
    '    float lobeR = exp(-dot(dR, dR) * 1.55);',
    '    float bustMask = clamp(max(lobeL, lobeR) + 0.35 * min(lobeL, lobeR), 0.0, 1.0) * lockY * lockX;',
    '    if (bustMask > 0.001) {',
    '      float lift = uBustPhase >= 0.0 ? uBustPhase : (uBustPhase * 0.55);',
    '      float fullness = max(0.0, uBustPhase * 0.5 + 0.5);',
    '      float dy = -lift * 0.0023 * bustMask * uBustAmp;',
    '      vec2 center = lobeL >= lobeR ? vec2(0.448, 0.664) : vec2(0.542, 0.668);',
    '      vec2 rad = (uv - center);',
    '      uv += vec2(0.0, dy) - rad * (fullness * 0.016 * bustMask * uBustAmp);',
    '    }',
    '  }',
    '  vec4 col = sampleCrisp(uMap, uv, uTexel, uSharp);',
    '  if (col.a < 0.004) discard;',
    '  if (uFxAmp > 0.001 && uv.x > 0.45 && uv.x < 0.55 && uv.y > 0.63 && uv.y < 0.78) {',
    '    float dBrooch = length((uv - vec2(0.503, 0.664)) * vec2(1.0, 1.67));',
    '    float dEar = length((uv - vec2(0.474, 0.755)) * vec2(1.0, 1.67));',
    '    float gemZone = max(smoothstep(0.028, 0.005, dBrooch), smoothstep(0.024, 0.005, dEar));',
    '    float rubyMask = smoothstep(0.16, 0.45, col.r - col.g);',
    '    col.rgb += vec3(0.30, 0.05, 0.16) * gemZone * rubyMask * uGemPulse * uFxAmp;',
    '  }',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  // 6. CRISP P5X GOTHIC 4-POINT RUBY STAR-GLINT EMBER TEXTURE (No blurry ovals!)
  function createStarSparkleTexture(THREE) {
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);

    // Soft ruby aura
    var aura = ctx.createRadialGradient(32, 32, 0, 32, 32, 26);
    aura.addColorStop(0.0, 'rgba(255, 220, 238, 0.95)');
    aura.addColorStop(0.22, 'rgba(245, 58, 125, 0.55)');
    aura.addColorStop(0.55, 'rgba(180, 20, 78, 0.14)');
    aura.addColorStop(1.0, 'rgba(120, 10, 50, 0.0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, 64, 64);

    // Razor-sharp 4-point gothic diamond star
    ctx.fillStyle = 'rgba(255, 238, 246, 0.96)';
    ctx.beginPath();
    ctx.moveTo(32, 4);
    ctx.quadraticCurveTo(33.5, 30.5, 60, 32);
    ctx.quadraticCurveTo(33.5, 33.5, 32, 60);
    ctx.quadraticCurveTo(30.5, 33.5, 4, 32);
    ctx.quadraticCurveTo(30.5, 30.5, 32, 4);
    ctx.closePath();
    ctx.fill();

    var tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if ('colorSpace' in tex && THREE.NoColorSpace !== undefined) tex.colorSpace = THREE.NoColorSpace;
    return tex;
  }

  function configureFlatTexture(THREE, tex) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if ('colorSpace' in tex && THREE.NoColorSpace !== undefined) tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function showFallback(rootEl, fallbackUrl) {
    rootEl.innerHTML = '';
    var img = document.createElement('img');
    img.className = 'lufel25d-berry-fallback';
    img.src = fallbackUrl;
    img.alt = '시카노 이치고';
    rootEl.appendChild(img);
  }

  function mountBerry(container, opts) {
    opts = opts || {};
    var THREE = opts.THREE || global.THREE;
    var baseUrl = opts.assetBase || opts.baseUrl || '/assets/img/character-25d/berry/';
    var readyCalled = false;
    function notifyReady() {
      if (readyCalled || destroyed) return;
      readyCalled = true;
      if (typeof opts.onReady === 'function') opts.onReady();
    }
    var inlineAssets = opts.inlineAssets || null;
    var sharpness = typeof opts.sharpness === 'number' ? opts.sharpness : 0.16;

    // Independent per-part intensity multipliers (User-approved final preset)
    var parts = {
      master: typeof opts.amplitude === 'number' ? opts.amplitude : 0.85,
      float: 1.0,
      veil: 1.5,
      hairL: 1.5,
      hairR: 1.5,
      legL: 1.0,
      bust: 1.5,
      skirt: 1.5,
      scythe: 1.0,
      particles: opts.particles === false ? 0.0 : (typeof opts.particleIntensity === 'number' ? opts.particleIntensity : 0.35)
    };
    if (opts.parts && typeof opts.parts === 'object') {
      Object.keys(opts.parts).forEach(function (k) {
        if (k in parts && typeof opts.parts[k] === 'number') parts[k] = opts.parts[k];
      });
    }

    var rootEl = document.createElement('div');
    rootEl.className = 'lufel25d-berry-root';
    container.innerHTML = '';
    container.appendChild(rootEl);

    var fallbackUrl = resolveAssetUrl(baseUrl, 'berry.webp', inlineAssets);
    var prefersReduced = (opts.respectReducedMotion !== false) && typeof window !== 'undefined' && window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) rootEl.setAttribute('data-reduced-motion', 'true');

    if (!THREE) {
      showFallback(rootEl, fallbackUrl);
      notifyReady();
      return { pause: function () {}, resume: function () {}, triggerBlink: function () {}, setAmplitude: function () {}, setPartAmplitudes: function () {}, getPartAmplitudes: function () { return parts; }, destroy: function () { rootEl.remove(); } };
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
      showFallback(rootEl, fallbackUrl);
      notifyReady();
      return { pause: function () {}, resume: function () {}, triggerBlink: function () {}, setAmplitude: function () {}, setPartAmplitudes: function () {}, getPartAmplitudes: function () { return parts; }, destroy: function () { rootEl.remove(); } };
    }

    var mobile = isMobileDevice();
    var targetFps = typeof opts.maxFps === 'number' ? opts.maxFps : (mobile ? 30 : 60);
    var frameIntervalMs = 1000 / Math.max(1, targetFps);
    var vsyncTol = targetFps >= 60 ? 4.0 : 2.5;
    var maxDpr = typeof opts.maxDpr === 'number' ? opts.maxDpr : (mobile ? 1.5 : 1.75);

    renderer.setClearColor(0x000000, 0);
    if ('outputColorSpace' in renderer && THREE.LinearSRGBColorSpace) {
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    }
    renderer.domElement.className = 'lufel25d-berry-canvas';
    rootEl.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 5;

    var rigGroup = new THREE.Group();
    scene.add(rigGroup);

    var geometries = [];
    var materials = [];
    var textures = [];
    function trackGeo(g) { geometries.push(g); return g; }
    function trackMat(m) { materials.push(m); return m; }
    function trackTex(t) { textures.push(t); return t; }

    var loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    var layerFiles = {
      veil: 'berry_veil_back.webp',
      scythe: 'berry_scythe_back.webp',
      hairL: 'berry_hair_left.webp',
      legL: 'berry_leg_left.webp',
      body: 'berry_body.webp',
      hairR: 'berry_hair_right.webp',
      blink: 'berry_blink.webp'
    };

    var loadedTex = {};
    var loadKeys = Object.keys(layerFiles);
    var loadedCount = 0;
    var destroyed = false;
    var failed = false;

    var veilMat, scytheMat, hairLMat, legLMat, bodyMat, hairRMat, blinkMat;
    var blinkMesh = null;

    // 2-Pass Packed InstancedMesh Crisp Gothic Ruby Star Motes (Back renderOrder=2, Front renderOrder=24)
    var SPARK_COUNT = mobile ? 12 : 20;
    var sparkBackMesh = null;
    var sparkFrontMesh = null;
    var sparkBackMat = null;
    var sparkFrontMat = null;
    var sparks = [];
    var dummyObj = new THREE.Object3D();

    var sparkTex = trackTex(createStarSparkleTexture(THREE));
    var maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy
      ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
    sparkTex.anisotropy = maxAniso;

    var sparkGeo = trackGeo(new THREE.PlaneGeometry(0.036, 0.036));
    sparkBackMat = trackMat(new THREE.MeshBasicMaterial({
      map: sparkTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.65 * parts.particles
    }));
    sparkFrontMat = trackMat(new THREE.MeshBasicMaterial({
      map: sparkTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.80 * parts.particles
    }));

    sparkBackMesh = new THREE.InstancedMesh(sparkGeo, sparkBackMat, SPARK_COUNT);
    sparkBackMesh.renderOrder = 2;
    sparkBackMesh.frustumCulled = false;
    sparkBackMesh.count = 0;
    scene.add(sparkBackMesh);

    sparkFrontMesh = new THREE.InstancedMesh(sparkGeo, sparkFrontMat, SPARK_COUNT);
    sparkFrontMesh.renderOrder = 24;
    sparkFrontMesh.frustumCulled = false;
    sparkFrontMesh.count = 0;
    scene.add(sparkFrontMesh);

    for (var i = 0; i < SPARK_COUNT; i++) {
      var seed = (i + 0.51) * 1.6180339;
      sparks.push({
        angle: (i / SPARK_COUNT) * Math.PI * 2.0,
        speed: 0.14 + (seed % 0.12),
        radiusX: 0.34 + ((seed * 2.9) % 0.36),
        yBase: -0.92 + (i / SPARK_COUNT) * 1.84,
        ySpeed: 0.055 + ((seed * 1.3) % 0.055),
        scale: 0.42 + ((seed * 2.1) % 0.68),
        twinkleFreq: 1.8 + (seed % 2.2),
        phase: seed * 5.3
      });
    }

    var texelVec = new THREE.Vector2(1 / IMG_W, 1 / IMG_H);
    function uvToPlane(u, v) {
      return new THREE.Vector2((u - 0.5) * CHAR_W, (v - 0.5) * CHAR_H);
    }

    function buildScene() {
      if (destroyed) return;

      veilMat = trackMat(new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: loadedTex.veil },
          uTexel: { value: texelVec },
          uSharp: { value: sharpness },
          uWave1: { value: 0 },
          uWave2: { value: 0 },
          uBuoy: { value: 0 },
          uAmp: { value: parts.master * parts.veil }
        },
        vertexShader: VEIL_VERT,
        fragmentShader: VEIL_FRAG,
        transparent: true,
        depthWrite: false
      }));
      var veilMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(CHAR_W, CHAR_H, 20, 20)), veilMat);
      veilMesh.renderOrder = 4;
      rigGroup.add(veilMesh);

      scytheMat = trackMat(new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: loadedTex.scythe },
          uTexel: { value: texelVec },
          uSharp: { value: sharpness },
          uGlintPos: { value: -0.6 },
          uRubyPulse: { value: 0.5 },
          uFxAmp: { value: parts.scythe }
        },
        vertexShader: SCYTHE_VERT,
        fragmentShader: SCYTHE_FRAG,
        transparent: true,
        depthWrite: false
      }));
      var scytheMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(CHAR_W, CHAR_H, 2, 2)), scytheMat);
      scytheMesh.renderOrder = 6;
      rigGroup.add(scytheMesh);

      hairLMat = trackMat(new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: loadedTex.hairL },
          uTexel: { value: texelVec },
          uSharp: { value: sharpness },
          uPivot: { value: uvToPlane(0.2898, 0.7401) },
          uAngle: { value: 0 },
          uTipAngle: { value: 0 },
          uMaxDist: { value: 0.28 }
        },
        vertexShader: HAIR_VERT,
        fragmentShader: SIMPLE_CRISP_FRAG,
        transparent: true,
        depthWrite: false
      }));
      var hairLMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(CHAR_W, CHAR_H, 12, 14)), hairLMat);
      hairLMesh.renderOrder = 8;
      rigGroup.add(hairLMesh);

      legLMat = trackMat(new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: loadedTex.legL },
          uTexel: { value: texelVec },
          uSharp: { value: sharpness },
          uPivot: { value: uvToPlane(0.3174, 0.4741) },
          uAngle: { value: 0 }
        },
        vertexShader: LEG_VERT,
        fragmentShader: SIMPLE_CRISP_FRAG,
        transparent: true,
        depthWrite: false
      }));
      var legLMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(CHAR_W, CHAR_H, 6, 8)), legLMat);
      legLMesh.renderOrder = 10;
      rigGroup.add(legLMesh);

      bodyMat = trackMat(new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: loadedTex.body },
          uTexel: { value: texelVec },
          uSharp: { value: sharpness },
          uSkirtWave1: { value: 0 },
          uSkirtWave2: { value: 0 },
          uBuoy: { value: 0 },
          uSkirtAmp: { value: parts.master * parts.skirt },
          uBustPhase: { value: 0 },
          uBustAmp: { value: parts.master * parts.bust },
          uGemPulse: { value: 0.5 },
          uFxAmp: { value: parts.scythe }
        },
        vertexShader: BODY_VERT,
        fragmentShader: BODY_FRAG,
        transparent: true,
        depthWrite: false
      }));
      var bodyMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(CHAR_W, CHAR_H, 16, 22)), bodyMat);
      bodyMesh.renderOrder = 12;
      rigGroup.add(bodyMesh);

      hairRMat = trackMat(new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: loadedTex.hairR },
          uTexel: { value: texelVec },
          uSharp: { value: sharpness },
          uPivot: { value: uvToPlane(0.4729, 0.7974) },
          uAngle: { value: 0 },
          uTipAngle: { value: 0 },
          uMaxDist: { value: 0.36 }
        },
        vertexShader: HAIR_VERT,
        fragmentShader: SIMPLE_CRISP_FRAG,
        transparent: true,
        depthWrite: false
      }));
      var hairRMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(CHAR_W, CHAR_H, 12, 16)), hairRMat);
      hairRMesh.renderOrder = 16;
      rigGroup.add(hairRMesh);

      var bw = (BLINK_UV.u1 - BLINK_UV.u0) * CHAR_W;
      var bh = (BLINK_UV.v1 - BLINK_UV.v0) * CHAR_H;
      var bx = ((BLINK_UV.u0 + BLINK_UV.u1) * 0.5 - 0.5) * CHAR_W;
      var by = ((BLINK_UV.v0 + BLINK_UV.v1) * 0.5 - 0.5) * CHAR_H;
      blinkMat = trackMat(new THREE.MeshBasicMaterial({
        map: loadedTex.blink,
        transparent: true,
        depthWrite: false,
        opacity: 0
      }));
      blinkMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bw, bh)), blinkMat);
      blinkMesh.position.set(bx, by, 0);
      blinkMesh.renderOrder = 20;
      blinkMesh.visible = false;
      rigGroup.add(blinkMesh);

      resize();
      stepAndRender(0);
      notifyReady();
      if (!prefersReduced) {
        startLoop();
      }
    }

    loadKeys.forEach(function (k) {
      var url = resolveAssetUrl(baseUrl, layerFiles[k], inlineAssets);
      loader.load(
        url,
        function (tex) {
          if (destroyed) { tex.dispose(); return; }
          loadedTex[k] = trackTex(configureFlatTexture(THREE, tex));
          loadedCount++;
          if (loadedCount === loadKeys.length && !failed) buildScene();
        },
        undefined,
        function () {
          if (!failed && !destroyed) {
            failed = true;
            showFallback(rootEl, fallbackUrl);
            notifyReady();
          }
        }
      );
    });

    function resize() {
      if (destroyed) return;
      var w = Math.max(1, rootEl.clientWidth || container.clientWidth || 420);
      var h = Math.max(1, rootEl.clientHeight || container.clientHeight || 700);
      var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);

      var viewAspect = w / h;
      var padH = CHAR_H * 1.035;
      var padW = CHAR_W * 1.035;
      var halfH, halfW;
      if (viewAspect >= padW / padH) {
        halfH = padH * 0.5;
        halfW = halfH * viewAspect;
      } else {
        halfW = padW * 0.5;
        halfH = halfW / viewAspect;
      }
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
    }

    var resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (resizeObserver) resizeObserver.observe(rootEl);
    window.addEventListener('resize', resize);

    var blinkTimer = 2.6;
    var blinkProgress = -1;
    var doubleBlinkPending = false;
    var BLINK_DUR = 0.145;
    function triggerBlink() {
      if (blinkProgress < 0) blinkProgress = 0;
    }

    var rafId = 0;
    var manualPaused = false;
    var isVisible = true;
    var isDocVisible = typeof document !== 'undefined' ? !document.hidden : true;
    var lastFrameMs = 0;
    var simTime = 0;

    function shouldRun() {
      return !destroyed && !manualPaused && isVisible && isDocVisible && !prefersReduced;
    }

    function stepAndRender(dt) {
      simTime += dt;
      var t = simTime;
      var w = 1.18;

      var m = parts.master;
      var floatSig = Math.sin(t * w) + Math.sin(t * w * 2.0 + 0.4) * 0.12;
      var buoyVel = -Math.cos(t * w - 0.36);

      var floatAmp = m * parts.float;
      rigGroup.position.y = floatSig * 0.0115 * floatAmp;
      rigGroup.rotation.z = Math.sin(t * w - 0.25) * 0.0095 * floatAmp;

      if (veilMat) {
        veilMat.uniforms.uWave1.value = t * 1.65;
        veilMat.uniforms.uWave2.value = t * 2.35;
        veilMat.uniforms.uBuoy.value = buoyVel;
        veilMat.uniforms.uAmp.value = m * parts.veil;
      }

      if (scytheMat) {
        var glintCycle = (t * 0.34) % 1.0;
        var glintSweep = glintCycle < 0.42 ? (-0.45 + (glintCycle / 0.42) * 1.45) : -1.5;
        scytheMat.uniforms.uGlintPos.value = glintSweep;
        scytheMat.uniforms.uRubyPulse.value = 0.55 + 0.45 * Math.sin(t * 2.1);
        scytheMat.uniforms.uFxAmp.value = parts.scythe;
      }

      if (hairLMat) {
        var hlAmp = m * parts.hairL;
        hairLMat.uniforms.uAngle.value = (buoyVel * 0.044 + Math.sin(t * 1.85 + 0.6) * 0.014) * hlAmp;
        hairLMat.uniforms.uTipAngle.value = Math.sin(t * 2.65 - 0.5) * 0.024 * hlAmp;
      }

      if (hairRMat) {
        var hrAmp = m * parts.hairR;
        hairRMat.uniforms.uAngle.value = (-buoyVel * 0.040 + Math.sin(t * 1.72 - 0.4) * 0.013) * hrAmp;
        hairRMat.uniforms.uTipAngle.value = Math.sin(t * 2.50 + 0.8) * 0.022 * hrAmp;
      }

      if (legLMat) {
        var llAmp = m * parts.legL;
        legLMat.uniforms.uAngle.value = (Math.sin(t * w - 0.42) * 0.026 + Math.sin(t * 0.72) * 0.006) * llAmp;
      }

      if (bodyMat) {
        bodyMat.uniforms.uSkirtWave1.value = t * 1.85;
        bodyMat.uniforms.uSkirtWave2.value = t * 2.45;
        bodyMat.uniforms.uBuoy.value = buoyVel;
        bodyMat.uniforms.uSkirtAmp.value = m * parts.skirt;
        bodyMat.uniforms.uBustPhase.value = Math.sin(t * w - 0.38);
        bodyMat.uniforms.uBustAmp.value = m * parts.bust;
        bodyMat.uniforms.uGemPulse.value = 0.5 + 0.5 * Math.sin(t * 2.4 + 0.7);
        bodyMat.uniforms.uFxAmp.value = parts.scythe;
      }

      if (blinkMesh && blinkMat) {
        if (blinkProgress < 0) {
          blinkTimer -= dt;
          if (blinkTimer <= 0) {
            blinkProgress = 0;
            doubleBlinkPending = Math.random() < 0.22;
            blinkTimer = 3.2 + Math.random() * 3.0;
          }
        }
        if (blinkProgress >= 0) {
          blinkProgress += dt / BLINK_DUR;
          if (blinkProgress >= 1.0) {
            blinkProgress = -1;
            blinkMat.opacity = 0;
            blinkMesh.visible = false;
            if (doubleBlinkPending) {
              doubleBlinkPending = false;
              blinkTimer = 0.14;
            }
          } else {
            var op = Math.min(1.0, Math.sin(blinkProgress * Math.PI) * 1.35);
            blinkMat.opacity = op;
            blinkMesh.visible = op > 0.004;
          }
        }
      }

      // Crisp 4-point gothic ruby star-glint motes (culled completely when particles <= 0.005)
      if (sparkBackMesh && sparkFrontMesh) {
        var pInt = parts.particles;
        var active = pInt > 0.005;
        sparkBackMesh.visible = active;
        sparkFrontMesh.visible = active;
        if (active) {
          sparkBackMat.opacity = 0.65 * pInt;
          sparkFrontMat.opacity = 0.80 * pInt;
          var bIdx = 0;
          var fIdx = 0;
          for (var i = 0; i < SPARK_COUNT; i++) {
            var sp = sparks[i];
            var a = sp.angle + t * sp.speed;
            var zOrbit = Math.sin(a);
            var xPos = Math.cos(a) * sp.radiusX + Math.sin(t * 0.7 + sp.phase) * 0.04;
            var ySpan = ((sp.yBase + t * sp.ySpeed + 1.02) % 2.04 + 2.04) % 2.04 - 1.02;
            var edgeFade = Math.min(1.0, (1.02 - Math.abs(ySpan)) * 3.4);
            var twinkle = 0.45 + 0.55 * Math.sin(t * sp.twinkleFreq + sp.phase);
            var sc = sp.scale * edgeFade * twinkle * (0.78 + 0.28 * zOrbit);

            dummyObj.position.set(xPos, ySpan, 0);
            dummyObj.rotation.set(0, 0, Math.sin(t * 0.8 + sp.phase) * 0.35);
            dummyObj.scale.set(sc, sc, 1);
            dummyObj.updateMatrix();

            if (zOrbit < 0) {
              sparkBackMesh.setMatrixAt(bIdx++, dummyObj.matrix);
            } else {
              sparkFrontMesh.setMatrixAt(fIdx++, dummyObj.matrix);
            }
          }
          sparkBackMesh.count = bIdx;
          sparkFrontMesh.count = fIdx;
          sparkBackMesh.instanceMatrix.needsUpdate = true;
          sparkFrontMesh.instanceMatrix.needsUpdate = true;
        }
      }

      renderer.render(scene, camera);
    }

    function loop(nowMs) {
      if (!shouldRun()) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(loop);
      if (lastFrameMs === 0) {
        lastFrameMs = nowMs;
        stepAndRender(0.016);
        return;
      }
      var elapsed = nowMs - lastFrameMs;
      if (elapsed < frameIntervalMs - vsyncTol) return;
      var dt = Math.min(0.05, elapsed * 0.001);
      lastFrameMs = nowMs;
      stepAndRender(dt);
    }

    function startLoop() {
      if (!rafId && shouldRun()) {
        lastFrameMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }
    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    var intersectionObserver = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(function (entries) {
          isVisible = entries.some(function (e) { return e.isIntersecting; });
          if (isVisible) startLoop(); else stopLoop();
        }, { threshold: 0.05 })
      : null;
    if (intersectionObserver) intersectionObserver.observe(rootEl);

    function onVisibilityChange() {
      isDocVisible = !document.hidden;
      if (isDocVisible) startLoop(); else stopLoop();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    function setAmplitude(val) {
      parts.master = Math.max(0, Math.min(1.5, Number(val) || 0));
    }

    function setPartAmplitudes(update) {
      if (!update || typeof update !== 'object') return;
      Object.keys(update).forEach(function (k) {
        if (k in parts) {
          var maxV = k === 'particles' ? 1.0 : 1.5;
          parts[k] = Math.max(0, Math.min(maxV, Number(update[k]) || 0));
        }
      });
    }

    function getPartAmplitudes() {
      var copy = {};
      Object.keys(parts).forEach(function (k) { copy[k] = parts[k]; });
      return copy;
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      geometries.forEach(function (g) { g.dispose(); });
      materials.forEach(function (m) { m.dispose(); });
      textures.forEach(function (t) { t.dispose(); });
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
      }
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    }

    return {
      pause: function () { manualPaused = true; stopLoop(); },
      resume: function () { manualPaused = false; startLoop(); },
      triggerBlink: triggerBlink,
      setAmplitude: setAmplitude,
      setPartAmplitudes: setPartAmplitudes,
      getPartAmplitudes: getPartAmplitudes,
      destroy: destroy
    };
  }

  return { mountBerry: mountBerry };
});
