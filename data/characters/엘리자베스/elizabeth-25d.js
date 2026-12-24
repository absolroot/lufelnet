/*!
 * Lufel.net 2.5D Character Widget — Elizabeth (PC076 · P5X Official Style v6)
 * Production-Optimized WebGL / Three.js Module (r128+)
 *
 * Physics & Art Fidelity:
 *  - Separate Live2D-style Left/Right silver bob hair meshes (0% face/neck/collar warp)
 *  - Float-synced hair buoyancy (1.1 rad/s drag/lift lag) + gentle breeze overtone
 *  - Leg-synced skirt hem flutter (1.15 rad/s follow-through lag behind right leg swing)
 *  - Full left & right boot clearance (padded body canvas + wide right heel mask)
 *  - Strict collar/neck lock on bust breathing (v <= 0.785)
 *  - 2-Pass Packed InstancedMesh 14-card orbit (front/back clean depth around book & body)
 *  - Float-synced Compendium book cover embossed 7-pointed seal + card tip glint
 *
 * Performance Optimizations (v6):
 *  1. Zero-blur SVG Dark Hour clock (removed CSS filter:drop-shadow; boosted static radialGradient)
 *  2. Judder-free frame pacing (60fps desktop / 30fps mobile; 4ms VSync tolerance -> 0 skips on 60Hz)
 *  3. powerPreference:'default' + adaptive maxDpr (1.75 desktop / 1.5 mobile)
 *  4. Shader uniform precomputation + mask branch skipping (skips rotatePivot on ~80% of pixels)
 *  5. Intermittent natural book-page flip (1.35s every 4.8s -> 72% idle skip)
 *  6. Tight-cropped blink (120x114) & book-flip (598x460) overlay meshes (-20 MB GPU VRAM)
 *  7. Precomputed 7-pointed seal star vertices (eliminates 14 cos/sin per pixel)
 *  8. Packed 2-Pass InstancedMesh active .count (0 degenerate zero-scale card invocations)
 *  9. IntersectionObserver + visibilitychange auto-pause + full destroy() WebGL cleanup
 */
(function (global) {
  'use strict';

  const DEFAULT_OPTS = {
    assetBase: '/assets/img/character-25d/elizabeth',
    bgMode: 'dh-persp',      // 'dh-persp' | 'dh-minimal' | 'none'
    bgOpacity: 0.36,
    cardCount: 14,
    orbitSpeed: 0.6,
    orbitDirection: 1,       // 1 | -1
    tiltDeg: 68,
    hairScale: 2.8,          // P5X official expressive style
    skirtScale: 2.6,
    legScale: 1.6,
    floatBreathScale: 1.4,
    motes: true,
    maxFps: null,            // null -> auto (30 mobile / 60 desktop)
    maxDpr: null,            // null -> auto (1.5 mobile / 1.75 desktop)
    respectReducedMotion: true,
    onReady: null
  };

  function buildDarkHourClock(bgMode, bgOpacity) {
    const bg = document.createElement('div');
    bg.className = 'lufel25d-eliz-bg';
    bg.style.opacity = String(bgOpacity);

    const wrap = document.createElement('div');
    wrap.className = 'lufel25d-eliz-clock-wrap' + (bgMode === 'dh-persp' ? ' is-persp' : '');

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'lufel25d-eliz-svg');
    svg.setAttribute('viewBox', '0 0 400 400');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      '<defs>' +
        '<radialGradient id="l25d-dh-glow" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.24"/>' +
          '<stop offset="56%" stop-color="#1d4ed8" stop-opacity="0.10"/>' +
          '<stop offset="100%" stop-color="#070a14" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<linearGradient id="l25d-dh-hand" x1="0%" y1="0%" x2="0%" y2="100%">' +
          '<stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.95"/>' +
          '<stop offset="100%" stop-color="#38bdf8" stop-opacity="0.5"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<circle cx="200" cy="200" r="196" fill="url(#l25d-dh-glow)"/>' +
      '<g class="lufel25d-eliz-outer-ring">' +
        '<circle cx="200" cy="200" r="190" fill="none" stroke="#38bdf8" stroke-width="1.45" stroke-opacity="0.78"/>' +
        '<circle cx="200" cy="200" r="183" fill="none" stroke="#93c5fd" stroke-width="0.75" stroke-opacity="0.48"/>' +
        '<circle cx="200" cy="200" r="142" fill="none" stroke="#38bdf8" stroke-width="0.95" stroke-opacity="0.54"/>' +
        '<g data-role="ticks"></g>' +
        '<g data-role="numerals"></g>' +
      '</g>' +
      '<g class="lufel25d-eliz-inner-ring">' +
        '<circle cx="200" cy="200" r="118" fill="none" stroke="#38bdf8" stroke-width="0.9" stroke-dasharray="22 10 4 10" stroke-opacity="0.58"/>' +
        '<circle cx="200" cy="200" r="96" fill="none" stroke="#93c5fd" stroke-width="0.7" stroke-dasharray="48 16" stroke-opacity="0.42"/>' +
        '<circle cx="200" cy="200" r="68" fill="none" stroke="#38bdf8" stroke-width="0.7" stroke-opacity="0.38"/>' +
        '<path d="M200 72 L203 116 L200 124 L197 116 Z" fill="#7dd3fc" fill-opacity="0.44"/>' +
        '<path d="M200 328 L203 284 L200 276 L197 284 Z" fill="#7dd3fc" fill-opacity="0.44"/>' +
        '<path d="M72 200 L116 197 L124 200 L116 203 Z" fill="#7dd3fc" fill-opacity="0.44"/>' +
        '<path d="M328 200 L284 197 L276 200 L284 203 Z" fill="#7dd3fc" fill-opacity="0.44"/>' +
      '</g>' +
      '<g class="lufel25d-eliz-hour-hand">' +
        '<path d="M200 222 L195.5 200 L200 104 L204.5 200 Z" fill="url(#l25d-dh-hand)" fill-opacity="0.90"/>' +
        '<circle cx="200" cy="144" r="3.2" fill="none" stroke="#e0f2fe" stroke-width="1.1"/>' +
      '</g>' +
      '<g class="lufel25d-eliz-min-hand">' +
        '<path d="M200 230 L197.2 200 L200 58 L202.8 200 Z" fill="url(#l25d-dh-hand)" fill-opacity="0.94"/>' +
        '<path d="M200 84 L204 94 L200 102 L196 94 Z" fill="#e0f2fe" fill-opacity="0.88"/>' +
      '</g>' +
      '<circle cx="200" cy="200" r="5.5" fill="#070a14" stroke="#7dd3fc" stroke-width="1.8"/>' +
      '<circle cx="200" cy="200" r="2" fill="#e0f2fe"/>';

    const ticksG = svg.querySelector('[data-role="ticks"]');
    const numsG = svg.querySelector('[data-role="numerals"]');
    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

    for (let i = 0; i < 60; i++) {
      const isHour = i % 5 === 0;
      const deg = i * 6;
      const rad = (deg - 90) * Math.PI / 180;
      const r1 = isHour ? 175 : 179;
      const r2 = 183;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (200 + Math.cos(rad) * r1).toFixed(1));
      line.setAttribute('y1', (200 + Math.sin(rad) * r1).toFixed(1));
      line.setAttribute('x2', (200 + Math.cos(rad) * r2).toFixed(1));
      line.setAttribute('y2', (200 + Math.sin(rad) * r2).toFixed(1));
      line.setAttribute('stroke', isHour ? '#e0f2fe' : '#38bdf8');
      line.setAttribute('stroke-width', isHour ? '1.6' : '0.8');
      line.setAttribute('stroke-opacity', isHour ? '0.88' : '0.48');
      ticksG.appendChild(line);

      if (isHour) {
        const idx = i / 5;
        const text = document.createElementNS(ns, 'text');
        const nr = 160;
        const x = 200 + Math.cos(rad) * nr;
        const y = 200 + Math.sin(rad) * nr;
        text.setAttribute('x', x.toFixed(1));
        text.setAttribute('y', y.toFixed(1));
        text.setAttribute('font-size', idx === 0 ? '20' : '15.5');
        text.setAttribute('class', idx === 0 ? 'lufel25d-eliz-roman is-twelve' : 'lufel25d-eliz-roman');
        text.setAttribute('transform', 'rotate(' + deg + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')');
        text.textContent = romans[idx];
        numsG.appendChild(text);
      }
    }

    wrap.appendChild(svg);
    bg.appendChild(wrap);
    return bg;
  }

  function blinkVal(dtSince) {
    if (dtSince < 0 || dtSince > 0.16) return 0;
    if (dtSince < 0.065) return dtSince / 0.065;
    if (dtSince < 0.095) return 1;
    return Math.max(0, 1 - (dtSince - 0.095) / 0.065);
  }

  function mountElizabeth(container, userOpts) {
    if (!container) throw new Error('[Lufel25D] mountElizabeth requires a valid DOM container.');
    const opts = Object.assign({}, DEFAULT_OPTS, userOpts || {});
    const base = opts.assetBase.replace(/\/+$/, '');
    const THREE = global.THREE;

    const root = document.createElement('div');
    root.className = 'lufel25d-eliz-root';

    if (opts.bgMode !== 'none') {
      root.appendChild(buildDarkHourClock(opts.bgMode, opts.bgOpacity));
    }

    const mount = document.createElement('div');
    mount.className = 'lufel25d-eliz-canvas-mount';
    root.appendChild(mount);
    container.appendChild(root);

    function showStaticFallback() {
      mount.innerHTML = '';
      const img = document.createElement('img');
      img.className = 'lufel25d-eliz-fallback';
      img.src = base + '/elizabeth.webp';
      img.alt = 'Elizabeth';
      img.loading = 'lazy';
      root.classList.add('is-paused');
      mount.appendChild(img);
    }

    if (!THREE) {
      showStaticFallback();
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); }
      };
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        stencil: false,
        depth: true,
        powerPreference: 'default',
        preserveDrawingBuffer: false
      });
    } catch (e) {
      showStaticFallback();
      return {
        pause: function () {},
        resume: function () {},
        triggerBlink: function () {},
        destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); }
      };
    }

    const isMobile = (global.innerWidth || 1024) < 768;
    const targetFps = opts.maxFps || (isMobile ? 30 : 60);
    const frameIntervalMs = 1000 / targetFps;
    const paceTolerance = targetFps >= 60 ? 4.0 : 2.5;
    const maxDpr = opts.maxDpr != null ? opts.maxDpr : (isMobile ? 1.5 : 1.75);
    const reducedMotion = !!(opts.respectReducedMotion && global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, maxDpr));
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
    camera.position.set(0, 0.12, 8.1);
    camera.lookAt(0, 0.12, 0);

    const texLoader = new THREE.TextureLoader();
    const textures = [];
    let allLoaded = false;
    let loadedCount = 0;
    const TOTAL_TEX = 6;
    function onTexDone() {
      loadedCount++;
      if (loadedCount === TOTAL_TEX && !destroyed) {
        allLoaded = true;
        updateCards(orbitU);
        renderer.render(scene, camera);
        syncRunning();
        if (typeof opts.onReady === 'function') opts.onReady();
      }
    }
    function loadTex(url) {
      const t = texLoader.load(url, onTexDone, undefined, onTexDone);
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      textures.push(t);
      return t;
    }

    const elizTex = loadTex(base + '/elizabeth.webp');
    const hairLTex = loadTex(base + '/eliz_hair_left.webp');
    const hairRTex = loadTex(base + '/eliz_hair_right.webp');
    const blinkTex = loadTex(base + '/elizabeth_blink.webp');
    const bookFlipTex = loadTex(base + '/elizabeth_book_flip.webp');
    const cardTex = loadTex(base + '/tarot_card.webp');
    cardTex.generateMipmaps = true;
    cardTex.minFilter = THREE.LinearMipmapLinearFilter;
    cardTex.anisotropy = Math.min(4, (renderer.capabilities && renderer.capabilities.getMaxAnisotropy) ? renderer.capabilities.getMaxAnisotropy() : 1);

    // --- Elizabeth Base Body Shader (JS-precomputed time uniforms + mask branch skipping!) ---
    const elizUniforms = {
      uMap: { value: elizTex },
      uLeftAng: { value: 0 },
      uRightAng: { value: 0 },
      uLegPhase: { value: 0.85 },
      uOvertonePhase: { value: 0.40 },
      uBreathSigned: { value: 0 },
      uLegScale: { value: opts.legScale },
      uSkirtScale: { value: opts.skirtScale },
      uBreathScale: { value: opts.floatBreathScale }
    };

    const elizShaderMat = new THREE.ShaderMaterial({
      uniforms: elizUniforms,
      transparent: true,
      depthWrite: true,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        precision mediump float;
        uniform sampler2D uMap;
        uniform float uLeftAng;
        uniform float uRightAng;
        uniform float uLegPhase;
        uniform float uOvertonePhase;
        uniform float uBreathSigned;
        uniform float uLegScale;
        uniform float uSkirtScale;
        uniform float uBreathScale;
        varying vec2 vUv;

        vec2 rotatePivot(vec2 p, vec2 pivot, float angle) {
          const float aspect = 760.0 / 820.0;
          vec2 d = p - pivot;
          d.x *= aspect;
          float c = cos(angle), s = sin(angle);
          vec2 r = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
          r.x /= aspect;
          return pivot + r;
        }

        void main() {
          // Convert padded 1616x1736 UV -> original 1520x1640 UV so left boot never clips on swing
          vec2 uv = vec2((vUv.x * 1616.0 - 96.0) / 1520.0, (vUv.y * 1736.0 - 96.0) / 1640.0);

          // 1. Dual-Leg Knee-Pivot Swing (branch-guarded: skips cos/sin on ~80% of pixels!)
          if (uLegScale > 0.01 && uv.y < 0.56) {
            float legSplit = 0.205 + smoothstep(0.24, 0.48, uv.y) * 0.035;
            float leftMask = smoothstep(0.51, 0.36, uv.y) * smoothstep(legSplit + 0.025, legSplit - 0.025, uv.x);
            if (leftMask > 0.001) {
              uv = rotatePivot(uv, vec2(0.17, 0.49), uLeftAng * leftMask);
            }

            float rightOuter = 0.58 - smoothstep(0.35, 0.49, uv.y) * 0.15;
            float rightMask = smoothstep(0.56, 0.42, uv.y)
                            * smoothstep(legSplit - 0.020, legSplit + 0.030, uv.x)
                            * smoothstep(rightOuter + 0.03, rightOuter - 0.03, uv.x);
            if (rightMask > 0.001) {
              uv = rotatePivot(uv, vec2(0.24, 0.56), uRightAng * rightMask);
            }
          }

          // 2. Skirt Hem Flutter SYNCED to right-leg swing cycle (branch-guarded)
          if (uSkirtScale > 0.01 && uv.y < 0.60 && uv.x > 0.32) {
            vec2 dSkirt = (uv - vec2(0.47, 0.44)) / vec2(0.13, 0.095);
            float skirtW = exp(-dot(dSkirt, dSkirt) * 1.55) * smoothstep(0.59, 0.43, uv.y) * smoothstep(0.33, 0.40, uv.x);
            if (skirtW > 0.001) {
              float legDrive = sin(uLegPhase - (uv.x - 0.38) * 5.0);
              float overtone = sin(uOvertonePhase - uv.x * 13.0) * 0.26;
              float sWave = legDrive * 0.78 + overtone;
              uv.x -= sWave * 0.0108 * skirtW * uSkirtScale;
              uv.y -= (legDrive * 0.55 + overtone * 0.6) * 0.0062 * skirtW * uSkirtScale;
            }
          }

          // 3. Float-Synced Bust Breathing (STRICTLY below collar v <= 0.785 -> 0% neck/collar stretch!)
          if (uBreathScale > 0.01 && uv.y < 0.785 && uv.y > 0.58 && uv.x > 0.38 && uv.x < 0.70) {
            vec2 bustCenter = vec2(0.535, 0.715);
            vec2 dBust = (uv - bustCenter) / vec2(0.092, 0.072);
            float bustW = exp(-dot(dBust, dBust) * 2.1) * smoothstep(0.785, 0.745, uv.y);
            if (bustW > 0.001) {
              float b = uBreathSigned * bustW;
              uv.x -= (uv.x - bustCenter.x) * (b * 0.048);
              uv.y -= (uv.y - bustCenter.y) * (b * 0.068) + b * 0.0068;
            }
          }

          vec2 sampleUv = clamp(vec2((uv.x * 1520.0 + 96.0) / 1616.0, (uv.y * 1640.0 + 96.0) / 1736.0), 0.002, 0.998);
          vec4 col = texture2D(uMap, sampleUv);
          if (col.a < 0.08) discard;
          gl_FragColor = col;
        }
      `
    });

    const elizGroup = new THREE.Group();
    const elizH = 4.35;
    const elizW = elizH * (760 / 820);
    const padH = elizH * (1736.0 / 1640.0);
    const padW = padH * (1616.0 / 1736.0);
    const padOffX = -0.5 * (96.0 / 1616.0) * padW;
    const padOffY = -0.5 * (96.0 / 1736.0) * padH;
    const elizGeo = new THREE.PlaneGeometry(padW, padH);

    const elizMesh = new THREE.Mesh(elizGeo, elizShaderMat);
    elizMesh.position.set(padOffX, padOffY, 0);
    elizMesh.renderOrder = 10;
    elizMesh.frustumCulled = false;
    elizGroup.add(elizMesh);

    // Tight-cropped Eye Blink Overlay (120x114 -> -99.5% GPU VRAM & overdraw!)
    const blinkGeo = new THREE.PlaneGeometry((0.548026 - 0.469079) * elizW, (0.909756 - 0.840244) * elizH);
    const blinkMat = new THREE.MeshBasicMaterial({ map: blinkTex, transparent: true, opacity: 0, depthWrite: false });
    const blinkMesh = new THREE.Mesh(blinkGeo, blinkMat);
    blinkMesh.position.set(((0.469079 + 0.548026) * 0.5 - 0.5) * elizW, ((0.840244 + 0.909756) * 0.5 - 0.5) * elizH, 0.015);
    blinkMesh.renderOrder = 11;
    blinkMesh.visible = false;
    blinkMesh.frustumCulled = false;
    elizGroup.add(blinkMesh);

    // Tight-cropped Book Page Flip Overlay (598x460 -> -90.2% GPU VRAM & overdraw!)
    const bookFlipGeo = new THREE.PlaneGeometry((0.992105 - 0.598684) * elizW, (0.981707 - 0.701220) * elizH);
    const bookFlipMat = new THREE.MeshBasicMaterial({ map: bookFlipTex, transparent: true, opacity: 0, depthWrite: false });
    const bookFlipMesh = new THREE.Mesh(bookFlipGeo, bookFlipMat);
    bookFlipMesh.position.set(((0.598684 + 0.992105) * 0.5 - 0.5) * elizW, ((0.701220 + 0.981707) * 0.5 - 0.5) * elizH, 0.025);
    bookFlipMesh.renderOrder = 12;
    bookFlipMesh.visible = false;
    bookFlipMesh.frustumCulled = false;
    elizGroup.add(bookFlipMesh);

    // --- Separate Live2D-Style Left & Right Silver Bob Hair Meshes (Float-Synced Buoyancy!) ---
    const hairSharedTime = { value: 0 };
    const hairSharedDrag = { value: 0 };
    const hairSharedScale = { value: opts.hairScale };
    const hairGeos = [];
    const hairMats = [];

    function makeHairMesh(tex, u0, u1, v0, v1, side) {
      const w = (u1 - u0) * elizW;
      const h = (v1 - v0) * elizH;
      const cx = ((u0 + u1) * 0.5 - 0.5) * elizW;
      const cy = ((v0 + v1) * 0.5 - 0.5) * elizH;
      const geo = new THREE.PlaneGeometry(w, h, 8, 12);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex },
          uTime22: hairSharedTime,
          uFloatDrag: hairSharedDrag,
          uHairScale: hairSharedScale,
          uSide: { value: side }
        },
        transparent: true,
        depthWrite: false,
        vertexShader: `
          uniform float uTime22;
          uniform float uFloatDrag;
          uniform float uHairScale;
          uniform float uSide;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float vTip = uSide > 0.0
              ? pow(clamp(1.0 - uv.y, 0.0, 1.0), 1.45)
              : pow(smoothstep(0.58, 0.14, uv.y), 1.45);
            float sidePin = uSide > 0.0
              ? smoothstep(0.02, 0.65, uv.x)
              : smoothstep(0.76, 0.24, uv.x);
            float w = uSide > 0.0
              ? vTip * (0.45 + 0.55 * sidePin)
              : vTip * sidePin;

            float ripple = sin(uTime22 - uv.y * 3.2 + (uSide > 0.0 ? -0.45 : 0.0)) * 0.24;
            pos.x += (uSide * uFloatDrag * 0.0155 + ripple * 0.008) * w * uHairScale;
            pos.y += (uFloatDrag * 0.0145 + ripple * 0.004) * w * uHairScale;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          precision mediump float;
          uniform sampler2D uMap;
          varying vec2 vUv;
          void main() {
            vec4 c = texture2D(uMap, vUv);
            if (c.a < 0.02) discard;
            gl_FragColor = c;
          }
        `
      });
      hairGeos.push(geo);
      hairMats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, cy, 0.018);
      mesh.renderOrder = 13;
      mesh.frustumCulled = false;
      return mesh;
    }

    elizGroup.add(makeHairMesh(hairLTex, 0.419079, 0.486842, 0.816463, 0.901220, -1.0));
    elizGroup.add(makeHairMesh(hairRTex, 0.534868, 0.611184, 0.856098, 0.968902,  1.0));

    // --- Hand-Held Card Tip Sparkle (all trig/pow precomputed in JS!) ---
    const glintUniforms = {
      uPulse: { value: 0.6 },
      uStarGain: { value: 0.6 },
      uCosA: { value: Math.cos(0.38) },
      uSinA: { value: Math.sin(0.38) }
    };
    const glintMat = new THREE.ShaderMaterial({
      uniforms: glintUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        precision mediump float;
        uniform float uPulse;
        uniform float uStarGain;
        uniform float uCosA;
        uniform float uSinA;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          vec2 rp = vec2(p.x * uCosA - p.y * uSinA, p.x * uSinA + p.y * uCosA);
          float halo = exp(-r * 4.4) * 0.58;
          float core = exp(-r * 13.5) * 0.95;
          float rayH = exp(-abs(rp.y) * 24.0) * exp(-abs(rp.x) * 2.6);
          float rayV = exp(-abs(rp.x) * 26.0) * exp(-abs(rp.y) * 4.2);
          float star = (rayH * 0.82 + rayV * 0.52) * uStarGain;
          float edgeFade = smoothstep(1.0, 0.55, r);
          vec3 col = vec3(1.0, 0.84, 0.34) * (halo + star * 0.85) + vec3(1.0, 0.97, 0.82) * (core + star * 0.35);
          float alpha = clamp((halo + core + star) * uPulse * edgeFade, 0.0, 1.0);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col * uPulse * edgeFade, alpha);
        }
      `
    });
    const glintGeo = new THREE.PlaneGeometry(0.62, 0.62);
    const glintMesh = new THREE.Mesh(glintGeo, glintMat);
    glintMesh.position.set(0.008, 1.409, 0.04);
    glintMesh.renderOrder = 15;
    glintMesh.frustumCulled = false;
    elizGroup.add(glintMesh);

    // --- Compendium Book Cover Embossed Magic Seal (precomputed 7-star vertices -> 0 cos/sin per pixel!) ---
    const sealUniforms = { uPulse: { value: 0.2 } };
    const sealMat = new THREE.ShaderMaterial({
      uniforms: sealUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        precision mediump float;
        uniform float uPulse;
        varying vec2 vUv;

        float segD(vec2 p, vec2 a, vec2 b) {
          vec2 pa = p - a, ba = b - a;
          float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
          return length(pa - ba * h);
        }

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;

          float fingerMask = smoothstep(-0.32, 0.10, p.y - p.x * 0.65 + 0.56);
          if (fingerMask < 0.01) discard;

          float outerR1 = exp(-pow((r - 0.72) * 21.0, 2.0));
          float outerR2 = exp(-pow((r - 0.60) * 21.0, 2.0)) * 0.76;
          float innerR  = exp(-pow((r - 0.23) * 19.0, 2.0)) * 0.70;

          const vec2 SV0 = vec2(0.000000, -0.600000);
          const vec2 SV1 = vec2(0.469099, -0.374094);
          const vec2 SV2 = vec2(0.584957, 0.133513);
          const vec2 SV3 = vec2(0.260330, 0.540581);
          const vec2 SV4 = vec2(-0.260330, 0.540581);
          const vec2 SV5 = vec2(-0.584957, 0.133513);
          const vec2 SV6 = vec2(-0.469099, -0.374094);
          float starD = min(segD(p, SV0, SV2), segD(p, SV1, SV3));
          starD = min(starD, min(segD(p, SV2, SV4), segD(p, SV3, SV5)));
          starD = min(starD, min(segD(p, SV4, SV6), min(segD(p, SV5, SV0), segD(p, SV6, SV1))));

          float starLine = exp(-pow(starD * 21.0, 2.0)) * 0.85;
          float softGlow = exp(-r * 2.8) * 0.10 * smoothstep(0.82, 0.45, r);
          float rimGlow = exp(-pow((r - 0.66) * 10.0, 2.0)) * 0.10;

          float lines = clamp(outerR1 + outerR2 + innerR + starLine, 0.0, 1.0);
          vec3 col = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.94, 0.68), lines * 0.45);
          float alpha = clamp((softGlow + rimGlow + lines * 0.85) * uPulse * fingerMask, 0.0, 0.34);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const sealGeo = new THREE.PlaneGeometry(0.458, 0.458);
    const sealMesh = new THREE.Mesh(sealGeo, sealMat);
    sealMesh.position.set((0.771 - 0.5) * elizW, (0.802 - 0.5) * elizH, 0.045);
    sealMesh.scale.set(0.98, 0.96, 1.0);
    sealMesh.rotation.set(0, 0, -0.22);
    sealMesh.renderOrder = 14;
    sealMesh.frustumCulled = false;
    elizGroup.add(sealMesh);

    scene.add(elizGroup);

    // --- 2-Pass Packed InstancedMesh Virtual Tilted Circle (active .count packing -> 0 zero-scale cards!) ---
    const ringTiltGroup = new THREE.Group();
    ringTiltGroup.position.set(-0.22, 0.16, 0);
    ringTiltGroup.rotation.order = 'ZXY';
    ringTiltGroup.rotation.z = 0.73;
    ringTiltGroup.rotation.x = -(opts.tiltDeg * Math.PI) / 180;
    scene.add(ringTiltGroup);
    ringTiltGroup.updateMatrixWorld(true);

    const RING_RADIUS = 2.86;
    const cardCount = Math.max(4, Math.min(24, opts.cardCount | 0));
    const baseSeeds = new Float32Array(cardCount);
    for (let i = 0; i < cardCount; i++) baseSeeds[i] = (i / cardCount) + 0.17;

    const cardGeo = new THREE.PlaneGeometry(0.58, 0.81);
    const frontSeeds = new Float32Array(cardCount);
    const frontOpacities = new Float32Array(cardCount);
    const frontSeedAttr = new THREE.InstancedBufferAttribute(frontSeeds, 1);
    const frontOpAttr = new THREE.InstancedBufferAttribute(frontOpacities, 1);
    frontSeedAttr.setUsage(THREE.DynamicDrawUsage);
    frontOpAttr.setUsage(THREE.DynamicDrawUsage);
    cardGeo.setAttribute('aSeed', frontSeedAttr);
    cardGeo.setAttribute('aOpacity', frontOpAttr);

    const cardBackGeo = new THREE.PlaneGeometry(0.58, 0.81);
    const backSeeds = new Float32Array(cardCount);
    const backOpacities = new Float32Array(cardCount);
    const backSeedAttr = new THREE.InstancedBufferAttribute(backSeeds, 1);
    const backOpAttr = new THREE.InstancedBufferAttribute(backOpacities, 1);
    backSeedAttr.setUsage(THREE.DynamicDrawUsage);
    backOpAttr.setUsage(THREE.DynamicDrawUsage);
    cardBackGeo.setAttribute('aSeed', backSeedAttr);
    cardBackGeo.setAttribute('aOpacity', backOpAttr);

    const cardUniforms = { uMap: { value: cardTex }, uTime: { value: 0 }, uShimmer: { value: 1.0 } };
    const cardMat = new THREE.ShaderMaterial({
      uniforms: cardUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `
        attribute float aSeed;
        attribute float aOpacity;
        varying vec2 vUv;
        varying float vSeed;
        varying float vOpacity;
        void main() {
          vUv = uv;
          vSeed = aSeed;
          vOpacity = aOpacity;
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * localPos;
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uShimmer;
        varying vec2 vUv;
        varying float vSeed;
        varying float vOpacity;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          if (tex.a < 0.04) discard;
          vec3 col = tex.rgb;
          if (uShimmer > 0.01) {
            float cyanMask = smoothstep(0.20, 0.65, tex.b - tex.r * 0.45);
            float pulse = 0.5 + 0.5 * sin(uTime * 2.6 + vSeed * 6.28 + (vUv.x + vUv.y) * 3.5);
            float diag = sin((vUv.x * 1.5 + vUv.y * 1.1) * 4.2 - uTime * 2.1 + vSeed * 6.28);
            float sheen = smoothstep(0.62, 1.0, diag) * 0.22;
            col += vec3(0.18, 0.70, 1.0) * (cyanMask * pulse * 0.28 + sheen * 1.15) * uShimmer;
          }
          gl_FragColor = vec4(col, tex.a * vOpacity);
        }
      `
    });

    const cardBackInst = new THREE.InstancedMesh(cardBackGeo, cardMat, cardCount);
    cardBackInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cardBackInst.renderOrder = 5;
    cardBackInst.frustumCulled = false;
    ringTiltGroup.add(cardBackInst);

    const cardFrontInst = new THREE.InstancedMesh(cardGeo, cardMat, cardCount);
    cardFrontInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cardFrontInst.renderOrder = 20;
    cardFrontInst.frustumCulled = false;
    ringTiltGroup.add(cardFrontInst);

    // --- 100% GPU Vertex-Shader Velvet Room Floating Light Motes (0 CPU loop, 0 buffer uploads) ---
    const MOTE_N = 32;
    const mPos = new Float32Array(MOTE_N * 3);
    const mPar = new Float32Array(MOTE_N * 3);
    for (let i = 0; i < MOTE_N; i++) {
      mPos[i * 3]     = (Math.random() - 0.5) * 6.2;
      mPos[i * 3 + 1] = (Math.random() - 0.5) * 5.6;
      mPos[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      mPar[i * 3]     = 0.18 + Math.random() * 0.28;
      mPar[i * 3 + 1] = 0.16 + Math.random() * 0.22;
      mPar[i * 3 + 2] = Math.random() * 6.283;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    moteGeo.setAttribute('aPar', new THREE.BufferAttribute(mPar, 3));
    const moteUniforms = { uTime: { value: 0 }, uDpr: { value: renderer.getPixelRatio() } };
    const moteMat = new THREE.ShaderMaterial({
      uniforms: moteUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        attribute vec3 aPar;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uDpr;
        varying float vTw;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * aPar.x + 2.8, 5.6) - 2.8;
          p.x = mod(p.x + uTime * aPar.y * 0.45 + 3.1, 6.2) - 3.1 + sin(uTime * 1.1 + aPar.z) * 0.14;
          vTw = 0.45 + 0.55 * sin(uTime * 2.2 + aPar.z * 2.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((18.0 + 14.0 * vTw) * uDpr / -mv.z, 2.0, 9.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        precision mediump float;
        varying float vTw;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.1, d) * 0.52 * vTw;
          if (a < 0.01) discard;
          gl_FragColor = vec4(0.55, 0.86, 1.0, a);
        }
      `
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    motePoints.renderOrder = 22;
    motePoints.visible = !!opts.motes;
    motePoints.frustumCulled = false;
    scene.add(motePoints);

    const _cardMat4 = new THREE.Matrix4();
    const _te = _cardMat4.elements;
    const _ringElem = ringTiltGroup.matrixWorld.elements;
    const mZ0 = _ringElem[2], mZ1 = _ringElem[6], mZ3 = _ringElem[14];

    function updateCards(orbitU) {
      const twoPi = Math.PI * 2.0;
      let fIdx = 0;
      let bIdx = 0;
      for (let i = 0; i < cardCount; i++) {
        const theta = ((i / cardCount) + orbitU) * twoPi;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const tx = cosT * RING_RADIUS;
        const ty = sinT * RING_RADIUS;

        const wz = mZ0 * tx + mZ1 * ty + mZ3;
        const depth01 = wz <= -2.5 ? 0 : (wz >= 2.5 ? 1 : (wz + 2.5) * 0.2);
        const op = 0.46 + depth01 * 0.54;
        const s = 0.86 + depth01 * 0.24;

        const cs = sinT * s;
        const ss = -cosT * s;
        _te[0] = cs;   _te[1] = ss;  _te[2] = 0;  _te[3] = 0;
        _te[4] = -ss;  _te[5] = cs;  _te[6] = 0;  _te[7] = 0;
        _te[8] = 0;    _te[9] = 0;   _te[10] = 1; _te[11] = 0;
        _te[12] = tx;  _te[13] = ty; _te[14] = 0; _te[15] = 1;

        if (wz >= 0) {
          frontSeeds[fIdx] = baseSeeds[i];
          frontOpacities[fIdx] = op;
          cardFrontInst.setMatrixAt(fIdx++, _cardMat4);
        } else {
          backSeeds[bIdx] = baseSeeds[i];
          backOpacities[bIdx] = op;
          cardBackInst.setMatrixAt(bIdx++, _cardMat4);
        }
      }
      cardFrontInst.count = fIdx;
      cardBackInst.count = bIdx;
      cardFrontInst.instanceMatrix.needsUpdate = true;
      cardBackInst.instanceMatrix.needsUpdate = true;
      frontSeedAttr.needsUpdate = true;
      frontOpAttr.needsUpdate = true;
      backSeedAttr.needsUpdate = true;
      backOpAttr.needsUpdate = true;
    }

    function handleResize() {
      const w = mount.clientWidth || 600;
      const h = mount.clientHeight || 580;
      camera.aspect = w / h;
      const baseZ = w < 480 ? 9.4 : 8.1;
      const minAspect = 1.08;
      const aspectScale = camera.aspect < minAspect ? (minAspect / Math.max(camera.aspect, 0.55)) : 1.0;
      camera.position.z = baseZ * aspectScale;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (allLoaded && reducedMotion) renderer.render(scene, camera);
    }
    handleResize();

    let resizeObserver = null;
    if (typeof global.ResizeObserver === 'function') {
      resizeObserver = new global.ResizeObserver(handleResize);
      resizeObserver.observe(mount);
    } else {
      global.addEventListener('resize', handleResize);
    }

    let rafId = 0;
    let destroyed = false;
    let manualPaused = false;
    let inViewport = true;
    let tabVisible = !document.hidden;
    let clock = 0;
    let orbitU = 0;
    let nextBlinkAt = 2.5;
    let blinkStart = -10;
    let lastRenderNow = performance.now();

    function syncRunning() {
      const shouldRun = allLoaded && !destroyed && !reducedMotion && !manualPaused && inViewport && tabVisible;
      root.classList.toggle('is-paused', !shouldRun);
      if (shouldRun && !rafId) {
        lastRenderNow = performance.now();
        rafId = global.requestAnimationFrame(tick);
      } else if (!shouldRun && rafId) {
        global.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function renderFrame(dt) {
      clock += dt;
      orbitU = (orbitU - dt * 0.055 * opts.orbitSpeed * opts.orbitDirection + 10) % 1;

      // Precompute all time-only trig/pow values once per frame on CPU (0 redundant GPU pixel math)
      elizUniforms.uLeftAng.value = Math.sin(clock * 1.15 - 0.5) * 0.056 * opts.legScale;
      elizUniforms.uRightAng.value = Math.sin(clock * 1.15 + 1.25) * 0.068 * opts.legScale;
      elizUniforms.uLegPhase.value = clock * 1.15 + 0.85;
      elizUniforms.uOvertonePhase.value = clock * 2.30 + 0.40;
      elizUniforms.uBreathSigned.value = (Math.sin(clock * 1.1 - 0.35) * 0.5 + 0.5 - 0.45) * opts.floatBreathScale;

      hairSharedTime.value = clock * 2.2;
      hairSharedDrag.value = -Math.cos(clock * 1.1 - 0.35);

      const gBase = 0.42 + 0.30 * (0.5 + 0.5 * Math.sin(clock * 1.9));
      const gTwinkle = Math.pow(0.5 + 0.5 * Math.sin(clock * 1.35 + 0.6), 7.0) * 0.72;
      const gAng = 0.38 + Math.sin(clock * 0.7) * 0.05;
      glintUniforms.uPulse.value = gBase + gTwinkle;
      glintUniforms.uStarGain.value = 0.55 + gTwinkle * 0.9;
      glintUniforms.uCosA.value = Math.cos(gAng);
      glintUniforms.uSinA.value = Math.sin(gAng);

      sealUniforms.uPulse.value = 0.09 + 0.23 * (0.5 + 0.5 * Math.sin(clock * 1.1 - 0.15));

      cardUniforms.uTime.value = clock;
      moteUniforms.uTime.value = clock;

      elizGroup.position.y = Math.sin(clock * 1.1) * 0.06 * opts.floatBreathScale;
      elizGroup.rotation.z = Math.sin(clock * 0.65) * 0.008 * Math.max(1.0, opts.floatBreathScale * 1.35);

      if (clock >= nextBlinkAt) {
        blinkStart = clock;
        nextBlinkAt = clock + 3.5 + Math.random() * 2.5;
      }
      const bOp = blinkVal(clock - blinkStart);
      blinkMesh.visible = bOp > 0.004;
      if (blinkMesh.visible) blinkMat.opacity = bOp;

      // Intermittent natural page flip (1.35s active every 4.8s -> 72% idle skip)
      const fCycle = clock % 4.8;
      const fOp = fCycle < 1.35 ? Math.pow(Math.sin((fCycle / 1.35) * Math.PI), 1.3) * 0.96 : 0;
      bookFlipMesh.visible = fOp > 0.004;
      if (bookFlipMesh.visible) bookFlipMat.opacity = fOp;

      updateCards(orbitU);
      renderer.render(scene, camera);
    }

    function tick(now) {
      rafId = 0;
      if (destroyed || manualPaused || !inViewport || !tabVisible) return;
      const elapsedMs = now - lastRenderNow;
      if (elapsedMs >= frameIntervalMs - paceTolerance) {
        const dt = Math.min(0.05, elapsedMs / 1000);
        lastRenderNow = now;
        renderFrame(dt);
      }
      rafId = global.requestAnimationFrame(tick);
    }

    let io = null;
    if (typeof global.IntersectionObserver === 'function') {
      io = new global.IntersectionObserver(function (entries) {
        inViewport = entries.some(function (e) { return e.isIntersecting; });
        syncRunning();
      }, { rootMargin: '220px 0px 220px 0px', threshold: 0.01 });
      io.observe(root);
    }

    function onVisChange() {
      tabVisible = !document.hidden;
      syncRunning();
    }
    document.addEventListener('visibilitychange', onVisChange);

    function onContextLost(e) {
      e.preventDefault();
      manualPaused = true;
      syncRunning();
      showStaticFallback();
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    updateCards(0);
    if (allLoaded) {
      renderer.render(scene, camera);
      syncRunning();
    }

    return {
      pause: function () { manualPaused = true; syncRunning(); },
      resume: function () { manualPaused = false; syncRunning(); },
      triggerBlink: function () {
        blinkStart = clock;
        nextBlinkAt = clock + 3.6 + Math.random() * 2.2;
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; }
        if (io) io.disconnect();
        if (resizeObserver) resizeObserver.disconnect();
        else global.removeEventListener('resize', handleResize);
        document.removeEventListener('visibilitychange', onVisChange);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);

        elizGeo.dispose();
        blinkGeo.dispose();
        bookFlipGeo.dispose();
        glintGeo.dispose();
        sealGeo.dispose();
        cardGeo.dispose();
        cardBackGeo.dispose();
        moteGeo.dispose();
        for (let i = 0; i < hairGeos.length; i++) hairGeos[i].dispose();
        elizShaderMat.dispose();
        blinkMat.dispose();
        bookFlipMat.dispose();
        glintMat.dispose();
        sealMat.dispose();
        cardMat.dispose();
        moteMat.dispose();
        for (let i = 0; i < hairMats.length; i++) hairMats[i].dispose();
        for (let i = 0; i < textures.length; i++) textures[i].dispose();
        renderer.dispose();
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  global.Lufel25D = global.Lufel25D || {};
  global.Lufel25D.mountElizabeth = mountElizabeth;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mountElizabeth: mountElizabeth };
  }
})(typeof window !== 'undefined' ? window : this);
