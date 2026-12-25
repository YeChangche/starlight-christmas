/* ==========================================================================
   Starlight Christmas
   A black night sky, a few thousand particles, and one very bright star.
   No dependencies, no network requests, no tracking.
   ========================================================================== */
(() => {
  'use strict';

  const canvas = document.getElementById('scene');
  const ctx = canvas
    ? canvas.getContext('2d', { alpha: false, desynchronized: true })
    : null;
  const hasCanvas = !!ctx;

  const dom = {
    app: document.getElementById('app'),
    greeting: document.getElementById('greeting'),
    recipient: document.getElementById('recipient'),
    message: document.getElementById('message'),
    signature: document.getElementById('signature'),
    hint: document.getElementById('hint'),
    dock: document.getElementById('dock'),
    customizeButton: document.getElementById('customizeButton'),
    shareButton: document.getElementById('shareButton'),
    tiltToggle: document.getElementById('tiltToggle'),
    musicToggle: document.getElementById('musicToggle'),
    bgMusic: document.getElementById('bgMusic'),
    customizeModal: document.getElementById('customizeModal'),
    modal: document.querySelector('.modal'),
    closeModalButton: document.getElementById('closeModalButton'),
    formView: document.getElementById('formView'),
    successView: document.getElementById('successView'),
    modalTitle: document.getElementById('modalTitle'),
    successTitle: document.getElementById('successTitle'),
    customizeForm: document.getElementById('customizeForm'),
    toInput: document.getElementById('toInput'),
    fromInput: document.getElementById('fromInput'),
    msgInput: document.getElementById('msgInput'),
    msgCount: document.getElementById('msgCount'),
    generatedLink: document.getElementById('generatedLink'),
    qrShare: document.getElementById('qrShare'),
    qrCode: document.getElementById('qrCode'),
    copyLinkButton: document.getElementById('copyLinkButton'),
    backButton: document.getElementById('backButton'),
    toast: document.getElementById('toast')
  };

  const DEFAULT_MESSAGE = '愿所有美好，如约而至';
  const DEFAULT_TITLE = 'Merry Christmas · 把一整棵星光送给你';
  const LIMITS = { to: 12, from: 12, msg: 24 };
  const MUSIC_PREF_KEY = 'starlight-music-enabled';
  const MUSIC_VOLUME = 0.62;
  const MUSIC_FADE_MS = 1400;
  const TREE_PERSPECTIVE = 5.25;
  const TAU = Math.PI * 2;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const rgba = (rgb, alpha) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;

  const reduceMotionQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  let reduceMotion = !!(reduceMotionQuery && reduceMotionQuery.matches);

  const isWeChat = /MicroMessenger/i.test(navigator.userAgent || '');
  const finePointerQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: hover) and (pointer: fine)')
      : null;
  const coarsePointerQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)')
      : null;

  const state = {
    W: Math.max(260, window.innerWidth || 390),
    H: Math.max(260, window.innerHeight || 844),
    DPR: 1,
    t0: 0,
    lastFrameSec: 0,
    rotation: 0,
    pointer: {
      x: 0.5,
      y: 0.5,
      sx: 0.5,
      sy: 0.5,
      touching: false,
      touchTimer: 0
    },
    motion: {
      swayX: 0,
      swayY: 0,
      vx: 0,
      vy: 0,
      gyroX: 0,
      gyroY: 0,
      gyroTargetX: 0,
      gyroTargetY: 0,
      gyroActive: false,
      gyroBaseBeta: null,
      gyroBaseGamma: null,
      tiltPermissionRequested: false,
      tiltPermission: 'unknown'
    },
    viewport: { width: 0, height: 0, source: 'window' },
    params: { to: '', from: '', msg: '' },
    pulseStart: -100,
    burst: [],
    shootingStars: [],
    nextShootAt: 4.6,
    musicEnabled: true,
    musicPlaying: false,
    musicStarting: false,
    musicFailed: false,
    musicFadeTimer: 0,
    modalOpen: false,
    modalHideTimer: 0,
    toastTimer: 0,
    lastFocus: null,
    ready: false
  };

  const layout = {
    cx: 0,
    groundY: 0,
    starY: 0,
    starR: 18,
    trunkH: 12,
    coneTopY: 0,
    coneBaseY: 0,
    coneHeight: 300,
    R: 130,
    topBound: 0,
    bottomBound: 0
  };

  /* ------------------------------------------------------------------------
     Canvas sprites
     ------------------------------------------------------------------------ */

  const SPRITE_RGB = {
    emerald: [58, 255, 186],
    mint: [136, 255, 220],
    ice: [124, 198, 255],
    white: [210, 228, 255],
    gold: [255, 192, 100],
    champagne: [255, 226, 180],
    rose: [255, 110, 142],
    amber: [255, 154, 74]
  };

  const SPRITE_KEYS = Object.keys(SPRITE_RGB);
  const glows = {};
  const glints = {};
  const auras = {};

  let stars = [];
  let particles = [];
  let nearStars = [];
  let dust = [];

  function makeCanvas(size) {
    const element = document.createElement('canvas');
    element.width = size;
    element.height = size;
    return element;
  }

  function makeGlowSprite(rgb) {
    const size = 128;
    const element = makeCanvas(size);
    const g = element.getContext('2d');
    const center = size / 2;
    const gradient = g.createRadialGradient(center, center, 0, center, center, center);

    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.08, 'rgba(255,255,255,0.98)');
    gradient.addColorStop(0.19, rgba(rgb, 0.92));
    gradient.addColorStop(0.35, rgba(rgb, 0.4));
    gradient.addColorStop(0.58, rgba(rgb, 0.12));
    gradient.addColorStop(0.82, rgba(rgb, 0.02));
    gradient.addColorStop(1, rgba(rgb, 0));

    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return element;
  }

  function makeGlintSprite(rgb) {
    const size = 192;
    const element = makeCanvas(size);
    const g = element.getContext('2d');
    const center = size / 2;

    const halo = g.createRadialGradient(center, center, 0, center, center, center * 0.95);
    halo.addColorStop(0, 'rgba(255,255,255,1)');
    halo.addColorStop(0.035, 'rgba(255,255,255,0.94)');
    halo.addColorStop(0.11, rgba(rgb, 0.52));
    halo.addColorStop(0.28, rgba(rgb, 0.13));
    halo.addColorStop(0.54, rgba(rgb, 0.02));
    halo.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = halo;
    g.fillRect(0, 0, size, size);

    g.globalCompositeOperation = 'lighter';

    const rays = [
      { angle: 0, length: center * 0.96, width: 2.0, alpha: 0.95 },
      { angle: Math.PI / 2, length: center * 0.9, width: 1.8, alpha: 0.82 },
      { angle: Math.PI / 4, length: center * 0.52, width: 1.2, alpha: 0.34 },
      { angle: -Math.PI / 4, length: center * 0.52, width: 1.2, alpha: 0.34 }
    ];

    for (const ray of rays) {
      g.save();
      g.translate(center, center);
      g.rotate(ray.angle);

      const line = g.createLinearGradient(-ray.length, 0, ray.length, 0);
      line.addColorStop(0, rgba(rgb, 0));
      line.addColorStop(0.3, rgba(rgb, 0.015));
      line.addColorStop(0.45, rgba(rgb, 0.3 * ray.alpha));
      line.addColorStop(0.49, rgba(rgb, 0.78 * ray.alpha));
      line.addColorStop(0.5, 'rgba(255,255,255,0.98)');
      line.addColorStop(0.51, rgba(rgb, 0.78 * ray.alpha));
      line.addColorStop(0.55, rgba(rgb, 0.3 * ray.alpha));
      line.addColorStop(0.7, rgba(rgb, 0.015));
      line.addColorStop(1, rgba(rgb, 0));

      g.fillStyle = line;
      g.beginPath();
      g.moveTo(-ray.length, 0);
      g.lineTo(0, -ray.width);
      g.lineTo(ray.length, 0);
      g.lineTo(0, ray.width);
      g.closePath();
      g.fill();
      g.restore();
    }

    return element;
  }

  function makeAuraSprite(rgb) {
    const size = 512;
    const element = makeCanvas(size);
    const g = element.getContext('2d');
    const center = size / 2;
    const gradient = g.createRadialGradient(center, center, 0, center, center, center);

    gradient.addColorStop(0, rgba(rgb, 1));
    gradient.addColorStop(0.24, rgba(rgb, 0.72));
    gradient.addColorStop(0.5, rgba(rgb, 0.28));
    gradient.addColorStop(0.75, rgba(rgb, 0.07));
    gradient.addColorStop(1, rgba(rgb, 0));

    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return element;
  }

  function buildSprites() {
    for (const key of SPRITE_KEYS) {
      glows[key] = makeGlowSprite(SPRITE_RGB[key]);
      glints[key] = makeGlintSprite(SPRITE_RGB[key]);
    }
    auras.green = makeAuraSprite([34, 127, 103]);
    auras.gold = makeAuraSprite([176, 122, 48]);
  }

  /* ------------------------------------------------------------------------
     Random helpers
     ------------------------------------------------------------------------ */

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function random() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(list, random) {
    return list[Math.floor(random() * list.length)];
  }

  /* ------------------------------------------------------------------------
     Night sky
     ------------------------------------------------------------------------ */

  function buildStars() {
    const W = state.W;
    const H = state.H;
    const count = W < 640 ? 220 : W < 1100 ? 310 : 400;
    const random = mulberry32(0x57a85);
    const next = [];

    for (let i = 0; i < count; i += 1) {
      let x = random();
      let y = random();

      // A loose milky-way band from the top-left to the bottom-right.
      if (i < count * 0.3) {
        const along = random();
        const spread = (random() + random() + random() + random() - 2) / 2;
        x = clamp(0.02 + 0.96 * along + spread * 0.08, 0, 1);
        y = clamp(0.03 + 0.9 * along - spread * 0.07, 0, 1);
      }

      const roll = random();
      let r;
      let alpha;
      let sprite;
      let bright = false;

      if (roll < 0.72) {
        r = 1.0 + random() * 1.9;
        alpha = 0.24 + random() * 0.4;
        sprite = pick(['white', 'white', 'white', 'ice', 'ice', 'gold', 'mint'], random);
      } else if (roll < 0.94) {
        r = 2.5 + random() * 2.6;
        alpha = 0.42 + random() * 0.36;
        sprite = pick(['white', 'white', 'ice', 'ice', 'gold', 'champagne', 'mint'], random);
      } else {
        r = 4.6 + random() * 4.8;
        alpha = 0.66 + random() * 0.3;
        bright = true;
        sprite = pick(
          ['white', 'white', 'ice', 'gold', 'gold', 'champagne', 'champagne', 'rose'],
          random
        );
      }

      next.push({
        x,
        y,
        r,
        baseAlpha: alpha,
        sprite,
        bright,
        depth: 0.25 + random() * 0.75,
        twSpeed: 0.4 + random() * 1.7,
        twPhase: random() * TAU,
        glSpeed: 0.4 + random() * 1.0,
        glPhase: random() * TAU
      });
    }

    stars = next;
  }

  /* ------------------------------------------------------------------------
     The tree
     ------------------------------------------------------------------------ */

  function buildTree() {
    const random = mulberry32(0x51a7c0de);
    const density = state.W < 640 ? 0.7 : state.W < 1100 ? 0.86 : 1;
    const next = [];

    function add(kind, t, rf, angle, sprite, r, baseAlpha, twAmp, twSpeed, extra) {
      const particle = {
        kind,
        t,
        rf,
        angle,
        sprite,
        r,
        baseAlpha,
        twAmp,
        twSpeed,
        twPhase: random() * TAU,
        glint: false,
        glSpeed: 0.5 + random() * 0.9,
        glPhase: random() * TAU
      };
      if (extra) Object.assign(particle, extra);
      next.push(particle);
      return particle;
    }

    // Three emerald light-strands spiralling up the cone.
    for (let strand = 0; strand < 3; strand += 1) {
      const count = Math.round(205 * density);
      const turns = 4.35 + strand * 0.28;
      const phase = (strand * TAU) / 3 + 0.4;

      for (let i = 0; i < count; i += 1) {
        const t = clamp((i + random() * 0.85) / count, 0, 0.995);
        const angle = phase + t * turns * TAU + (random() - 0.5) * 0.08;
        const rf = 0.965 + (random() - 0.5) * 0.055;
        const sprite = pick(
          ['emerald', 'emerald', 'emerald', 'mint', 'mint', 'white', 'ice'],
          random
        );
        const particle = add(
          'cone',
          t,
          rf,
          angle,
          sprite,
          2.3 + random() * 1.8,
          0.55 + random() * 0.32,
          0.24 + random() * 0.28,
          0.9 + random() * 1.6
        );
        particle.glint = random() < 0.14;
        particle.glSpeed = 0.55 + random() * 0.9;
      }
    }

    // Warm gold garlands: these are what make the tree feel like a celebration.
    for (let strand = 0; strand < 2; strand += 1) {
      const count = Math.round(112 * density);
      const turns = 5.1 + strand * 0.3;
      const phase = 1.1 + strand * Math.PI;

      for (let i = 0; i < count; i += 1) {
        const t = clamp(0.03 + (i / count) * 0.93 + (random() - 0.5) * 0.008, 0, 0.99);
        const angle = phase + t * turns * TAU;
        const rf = 1.015 + (random() - 0.5) * 0.04;
        const sprite = pick(['gold', 'gold', 'champagne', 'amber', 'gold'], random);
        const particle = add(
          'cone',
          t,
          rf,
          angle,
          sprite,
          2.4 + random() * 1.8,
          0.62 + random() * 0.3,
          0.2 + random() * 0.3,
          0.9 + random() * 1.4
        );
        particle.glint = random() < 0.22;
        particle.glSpeed = 0.5 + random() * 0.8;
      }
    }

    // Star-dust fill. Slightly denser toward the broad bottom of the tree.
    for (let i = 0; i < Math.round(640 * density); i += 1) {
      const t = 1 - Math.sqrt(random());
      const rf = 0.5 + 0.55 * Math.sqrt(random());
      const angle = random() * TAU;
      const sprite = pick(
        [
          'emerald',
          'emerald',
          'emerald',
          'mint',
          'mint',
          'ice',
          'ice',
          'white',
          'gold',
          'champagne'
        ],
        random
      );
      const particle = add(
        'cone',
        t,
        rf,
        angle,
        sprite,
        1.85 + random() * 1.6,
        0.31 + random() * 0.38,
        0.3 + random() * 0.4,
        0.8 + random() * 2.2
      );
      particle.glint = random() < 0.035;
      particle.glSpeed = 0.5 + random() * 1.0;
    }

    // Soft light clouds inside the cone. They cost almost nothing (one sprite
    // each) but make the tree feel fuller than its point count suggests.
    for (let i = 0; i < Math.round(16 * density); i += 1) {
      const t = 0.1 + random() * 0.72;
      const rf = 0.12 + random() * 0.52;
      const angle = random() * TAU;
      const sprite = pick(['emerald', 'emerald', 'mint', 'gold', 'emerald', 'ice'], random);
      add(
        'cone',
        t,
        rf,
        angle,
        sprite,
        14 + random() * 15,
        0.055 + random() * 0.055,
        0.12 + random() * 0.16,
        0.25 + random() * 0.45
      );
    }

    // Extra sharp glints scattered over the foliage.
    for (let i = 0; i < Math.round(135 * density); i += 1) {
      const t = 1 - Math.sqrt(random());
      const rf = 0.82 + random() * 0.23;
      const angle = random() * TAU;
      const sprite = pick(['white', 'champagne', 'ice', 'mint', 'white'], random);
      const particle = add(
        'cone',
        t,
        rf,
        angle,
        sprite,
        1.9 + random() * 1.5,
        0.72 + random() * 0.26,
        0.32 + random() * 0.38,
        1.4 + random() * 2.4
      );
      particle.glint = random() < 0.55;
      particle.glSpeed = 0.75 + random() * 1.35;
    }

    // Bigger gold and rose "baubles".
    for (let i = 0; i < Math.round(85 * density); i += 1) {
      const t = 0.06 + random() * 0.88;
      const angle = random() * TAU;
      const sprite = pick(
        ['gold', 'gold', 'gold', 'rose', 'rose', 'champagne', 'white', 'ice'],
        random
      );
      const particle = add(
        'cone',
        t,
        1.015 + (random() - 0.5) * 0.025,
        angle,
        sprite,
        4.2 + random() * 2.3,
        0.8 + random() * 0.2,
        0.2 + random() * 0.25,
        0.5 + random() * 1.2
      );
      particle.glint = random() < 0.85;
      particle.glSpeed = 0.35 + random() * 0.55;
    }

    // A glittering ring of starlight on the ground around the tree.
    for (let i = 0; i < Math.round(105 * density); i += 1) {
      const rf = 0.86 + random() * 0.2;
      const angle = random() * TAU;
      const sprite = pick(
        ['gold', 'gold', 'champagne', 'emerald', 'mint', 'white', 'ice', 'gold'],
        random
      );
      const particle = add(
        'ground',
        0,
        rf,
        angle,
        sprite,
        1.7 + random() * 2.0,
        0.22 + random() * 0.48,
        0.35 + random() * 0.35,
        0.7 + random() * 1.7
      );
      particle.glint = random() < 0.1;
      particle.glSpeed = 0.7 + random() * 1.2;
    }

    // A small, warm trunk just to anchor the cone.
    for (let i = 0; i < Math.round(40 * density); i += 1) {
      const angle = random() * TAU;
      const sprite = pick(['amber', 'gold', 'amber', 'champagne'], random);
      add(
        'trunk',
        0,
        0.035 + random() * 0.03,
        angle,
        sprite,
        1.8 + random() * 1.4,
        0.22 + random() * 0.32,
        0.3 + random() * 0.3,
        0.7 + random() * 1.0,
        { u: random(), glint: random() < 0.08, glPhase: random() * TAU }
      );
    }

    particles = next;
  }

  /* ------------------------------------------------------------------------
     Floating dust
     ------------------------------------------------------------------------ */

  // A sparse layer of near-range fireflies.  They orbit the tree at slightly
  // larger radii, so the scene has a real foreground when the camera sways.
  function buildNearStars() {
    const random = mulberry32(0x91f4a7);
    const count = state.W < 640 ? 20 : state.W < 1100 ? 28 : 38;
    const next = [];

    for (let i = 0; i < count; i += 1) {
      const big = random() < 0.2;
      next.push({
        t: random(),
        angle: random() * TAU,
        rf: 1.04 + random() * 0.34,
        sprite: pick(
          ['gold', 'gold', 'champagne', 'white', 'mint', 'ice', 'rose'],
          random
        ),
        r: big ? 5.5 + random() * 9 : 1.0 + random() * 2.0,
        baseAlpha: big ? 0.034 + random() * 0.052 : 0.24 + random() * 0.32,
        twAmp: 0.32 + random() * 0.36,
        twSpeed: 0.4 + random() * 1.1,
        twPhase: random() * TAU,
        bobAmp: 1.5 + random() * 5,
        bobSpeed: 0.28 + random() * 0.55,
        orbit: (random() < 0.5 ? -1 : 1) * (0.02 + random() * 0.06),
        driftPhase: random() * TAU,
        glint: big ? random() < 0.22 : random() < 0.08,
        glSpeed: 0.6 + random() * 1.2,
        glPhase: random() * TAU
      });
    }

    nearStars = next;
  }

  function buildDust() {
    const random = mulberry32(0xd057);
    const count = state.W < 640 ? 28 : 46;
    const next = [];

    for (let i = 0; i < count; i += 1) {
      const big = random() < 0.14;
      next.push({
        x: random(),
        y: random(),
        speed: 0.006 + random() * 0.012,
        sway: 0.01 + random() * 0.035,
        swaySpeed: 0.25 + random() * 0.55,
        phase: random() * TAU,
        r: big ? 10 + random() * 11 : 2 + random() * 5,
        baseAlpha: big ? 0.035 + random() * 0.055 : 0.08 + random() * 0.17,
        sprite: pick(['gold', 'white', 'mint', 'champagne', 'ice', 'mint'], random),
        depth: 0.45 + random() * 0.55,
        twSpeed: 0.5 + random() * 1.1
      });
    }

    dust = next;
  }

  /* ------------------------------------------------------------------------
     Layout + resize
     ------------------------------------------------------------------------ */

  // Mobile browsers can briefly report a visible viewport that differs from
  // the CSS viewport (address bar, keyboard, or a dynamic toolbar).  Drawing
  // to window.innerHeight while CSS stretches the canvas to another height
  // produces the familiar "tall / stretched" tree.  Keep one source of truth:
  // size .app from the visible viewport, then size the canvas backing store
  // from .app's actual CSS box.
  function readViewportBox() {
    const vv = window.visualViewport;
    let width = window.innerWidth || 390;
    let height = window.innerHeight || 844;
    let source = 'window';

    if (vv && Math.abs((vv.scale || 1) - 1) < 0.02) {
      if (vv.width > 0 && vv.height > 0) {
        width = vv.width;
        height = vv.height;
        source = 'visualViewport';
      }
    }

    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
      source
    };
  }

  function syncViewportBox() {
    const box = readViewportBox();
    dom.app.style.setProperty('--app-w', `${box.width}px`);
    dom.app.style.setProperty('--app-h', `${box.height}px`);
    return box;
  }

  function updateLayout() {
    const W = state.W;
    const H = state.H;

    const greetingRect = dom.greeting.getBoundingClientRect();
    const dockRect = dom.dock.getBoundingClientRect();
    const hintRect = dom.hint.getBoundingClientRect();

    const topGap = clamp(H * 0.032, 16, 32);
    const bottomGap = clamp(H * 0.05, 32, 56);

    let topBound = greetingRect.bottom + topGap;
    // Fallback bottom when the dock is intentionally hidden (poster/share mode).
    let bottomBound = H - clamp(H * 0.06, 22, 56);

    if (dockRect.height > 1 && dockRect.top > 0) {
      bottomBound = Math.min(bottomBound, dockRect.top - bottomGap);
    }

    if (hintRect.height > 1 && hintRect.top > 0) {
      bottomBound = Math.min(bottomBound, hintRect.top - clamp(H * 0.022, 14, 22));
    }

    // If the viewport is short (landscape phones, tiny windows), keep the tree usable.
    if (bottomBound - topBound < 150) {
      topBound = Math.max(greetingRect.bottom + 6, bottomBound - 150);
    }
    bottomBound = Math.max(bottomBound, topBound + 80);

    const available = bottomBound - topBound;
    const R = Math.max(44, Math.min(W * 0.4, available * 0.42, 350));
    const starR = clamp(R * 0.115, 14, 32);
    const trunkH = clamp(R * 0.1, 8, 20);
    const basePad = R * 0.13;

    const groundY = bottomBound - basePad;
    const starY = topBound + starR * 1.28;
    const coneTopY = starY + starR * 0.34;
    const coneBaseY = groundY - trunkH;
    const coneHeight = Math.max(40, coneBaseY - coneTopY);

    Object.assign(layout, {
      cx: W / 2,
      groundY,
      starY,
      starR,
      trunkH,
      coneTopY,
      coneBaseY,
      coneHeight,
      R,
      topBound,
      bottomBound
    });
  }

  function measureAndResize() {
    const box = syncViewportBox();
    const W = Math.max(1, Math.round(dom.app.clientWidth || box.width));
    const H = Math.max(1, Math.round(dom.app.clientHeight || box.height));
    state.W = W;
    state.H = H;
    state.viewport = { ...box, width: W, height: H };

    const rawDpr = Math.min(window.devicePixelRatio || 1, 2);
    const cappedDpr = Math.sqrt(5200000 / (W * H));
    const dpr = Math.max(1, Math.min(rawDpr, cappedDpr));
    state.DPR = dpr;

    if (hasCanvas) {
      const pixelWidth = Math.max(1, Math.round(W * dpr));
      const pixelHeight = Math.max(1, Math.round(H * dpr));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
    }

    updateLayout();
  }

  let measureQueued = false;

  function scheduleMeasure() {
    if (measureQueued) return;
    measureQueued = true;
    window.requestAnimationFrame(() => {
      measureQueued = false;
      measureAndResize();
    });
  }

  /* ------------------------------------------------------------------------
     Greeting + sharing state
     ------------------------------------------------------------------------ */

  function cleanText(value, maxLength) {
    if (value === null || value === undefined) return '';
    let text = String(value)
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    text = text.replace(/[<>]/g, '');
    const chars = Array.from(text);
    if (chars.length > maxLength) text = chars.slice(0, maxLength).join('');
    return text;
  }

  function readParams() {
    const result = { to: '', from: '', msg: '' };
    try {
      const search = new URLSearchParams(window.location.search);
      result.to = cleanText(search.get('to'), LIMITS.to);
      result.from = cleanText(search.get('from'), LIMITS.from);
      result.msg = cleanText(search.get('msg'), LIMITS.msg);
    } catch (error) {
      // URLSearchParams is available everywhere we support; fail softly if not.
    }
    return result;
  }

  function setInputValue(input, value) {
    if (input.value !== value) input.value = value;
  }

  function updateMsgCount() {
    const length = Array.from(dom.msgInput.value).length;
    dom.msgCount.textContent = `${length} / ${LIMITS.msg}`;
  }

  function syncInputs() {
    setInputValue(dom.toInput, state.params.to);
    setInputValue(dom.fromInput, state.params.from);
    setInputValue(dom.msgInput, state.params.msg);
    updateMsgCount();
  }

  function applyGreeting() {
    const { to, from, msg } = state.params;

    dom.recipient.textContent = '';
    dom.recipient.hidden = true;
    dom.recipient.removeAttribute('aria-label');

    if (to) {
      const label = document.createElement('span');
      label.className = 'recipient-label';
      label.textContent = 'To';

      const dot = document.createElement('span');
      dot.className = 'recipient-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '·';

      const name = document.createElement('span');
      name.className = 'recipient-name';
      name.textContent = to;

      dom.recipient.appendChild(label);
      dom.recipient.appendChild(dot);
      dom.recipient.appendChild(name);
      dom.recipient.hidden = false;
      dom.recipient.setAttribute('aria-label', `送给 ${to}`);
    }

    dom.message.textContent = msg || DEFAULT_MESSAGE;
    dom.signature.hidden = !from;
    dom.signature.textContent = from ? `— ${from}` : '';

    document.title = to ? `Merry Christmas · 送给${to}` : DEFAULT_TITLE;
    scheduleMeasure();
  }

  function buildShareUrl() {
    try {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';

      if (state.params.to) url.searchParams.set('to', state.params.to);
      if (state.params.from) url.searchParams.set('from', state.params.from);
      if (state.params.msg) url.searchParams.set('msg', state.params.msg);

      return url.toString();
    } catch (error) {
      return window.location.href;
    }
  }

  function syncAddressBar() {
    try {
      const url = buildShareUrl();
      if (url !== window.location.href) {
        window.history.replaceState(null, '', url);
      }
    } catch (error) {
      // Some file:// contexts block history updates; sharing still works on the web.
    }
  }

  /* ------------------------------------------------------------------------
     Clipboard + toast + modal
     ------------------------------------------------------------------------ */

  function showToast(message, duration = 2600) {
    dom.toast.textContent = message;
    dom.toast.classList.add('is-visible');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, duration);
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) {
        // Fall through to the legacy path (WeChat's webview can be strict).
      }
    }

    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.top = '0';
      helper.style.left = '0';
      helper.style.width = '2em';
      helper.style.height = '2em';
      helper.style.padding = '0';
      helper.style.border = '0';
      helper.style.outline = 'none';
      helper.style.background = 'transparent';
      helper.style.opacity = '0.01';
      helper.style.fontSize = '16px';
      document.body.appendChild(helper);
      helper.focus();
      helper.select();
      helper.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      helper.remove();
      return ok;
    } catch (error) {
      return false;
    }
  }

  function renderQr(text) {
    if (!dom.qrShare || !dom.qrCode) return;

    const factory = window.qrcode;
    if (typeof factory !== 'function') {
      dom.qrShare.hidden = true;
      return;
    }

    try {
      // The URL is ASCII after URLSearchParams encoding, so the default byte
      // mode is sufficient. Error-correction level L keeps the densest links
      // (long personalised messages) easy to scan.
      const qr = factory(0, 'L');
      qr.addData(text);
      qr.make();

      const count = qr.getModuleCount();
      const quiet = 4;
      const total = count + quiet * 2;
      const modules = [];

      for (let row = 0; row < count; row += 1) {
        for (let column = 0; column < count; column += 1) {
          if (qr.isDark(row, column)) {
            modules.push(`M${column + quiet} ${row + quiet}h1v1h-1z`);
          }
        }
      }

      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('shape-rendering', 'crispEdges');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', '专属祝福链接二维码');

      const background = document.createElementNS(ns, 'rect');
      background.setAttribute('width', String(total));
      background.setAttribute('height', String(total));
      background.setAttribute('fill', '#f7edda');
      svg.appendChild(background);

      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', modules.join(''));
      path.setAttribute('fill', '#0b0e0d');
      svg.appendChild(path);

      dom.qrCode.textContent = '';
      dom.qrCode.appendChild(svg);
      dom.qrShare.hidden = false;
    } catch (error) {
      dom.qrCode.textContent = '';
      dom.qrShare.hidden = true;
    }
  }

  function setModalView(view) {
    const isSuccess = view === 'success';
    dom.formView.hidden = isSuccess;
    dom.successView.hidden = !isSuccess;
    dom.modal.setAttribute('aria-labelledby', isSuccess ? 'successTitle' : 'modalTitle');
    if (isSuccess) {
      dom.generatedLink.value = buildShareUrl();
      const personalised = !!(state.params.to || state.params.from || state.params.msg);
      dom.successTitle.textContent = personalised ? '专属链接已生成' : '把这份星光分享出去';
      renderQr(dom.generatedLink.value);
    }
  }

  function openModal(view = 'form') {
    window.clearTimeout(state.modalHideTimer);
    if (!state.modalOpen) state.lastFocus = document.activeElement;

    state.modalOpen = true;
    dom.app.classList.add('modal-open');
    setModalView(view);
    syncInputs();

    dom.customizeModal.hidden = false;
    window.requestAnimationFrame(() => {
      dom.customizeModal.classList.add('is-open');
      window.setTimeout(() => {
        if (state.modalOpen && dom.modal) {
          try {
            dom.modal.focus({ preventScroll: true });
          } catch (error) {
            dom.modal.focus();
          }
        }
      }, 80);
    });
  }

  function closeModal() {
    if (!state.modalOpen) return;
    state.modalOpen = false;
    dom.app.classList.remove('modal-open');
    dom.customizeModal.classList.remove('is-open');
    window.clearTimeout(state.modalHideTimer);

    state.modalHideTimer = window.setTimeout(() => {
      dom.customizeModal.hidden = true;
      const target = state.lastFocus;
      state.lastFocus = null;
      if (target && typeof target.focus === 'function') {
        try {
          target.focus({ preventScroll: true });
        } catch (error) {
          try {
            target.focus();
          } catch (ignored) {
            // Nothing else to restore.
          }
        }
      }
    }, 320);
  }

  async function handleShareClick() {
    const url = buildShareUrl();

    // Desktop / mouse: open the share panel (link + QR) and copy the link.
    // Scanning the QR is the shortest route from a computer to WeChat on a phone.
    if (state.W >= 721 && finePointerQuery && finePointerQuery.matches) {
      openModal('success');
      copyText(url).then((copied) => {
        if (copied) {
          showToast('链接已复制，也可以让 TA 扫码打开');
        } else {
          showToast('请复制链接，或让 TA 扫描二维码', 3200);
        }
      });
      return;
    }

    // Mobile browsers outside WeChat: use the native share sheet when available.
    // WeChat's own webview has no Web Share API, so it falls through to copying.
    if (
      !isWeChat &&
      coarsePointerQuery &&
      coarsePointerQuery.matches &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: document.title,
          text: '愿所有美好，如约而至。这棵星光圣诞树送给你。',
          url
        });
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
        // Permission denied / not supported: fall back to copying below.
      }
    }

    const copied = await copyText(url);

    if (copied) {
      if (isWeChat) {
        showToast('链接已复制 · 也可点右上角 ··· 发送给朋友', 3200);
      } else {
        showToast(
          state.params.to
            ? '祝福链接已复制，去微信发送给 TA 吧'
            : '页面链接已复制，去微信粘贴发送吧'
        );
      }
      return;
    }

    openModal('success');
    showToast('请长按链接手动复制', 3200);
  }

  function handleFormSubmit(event) {
    event.preventDefault();

    const to = cleanText(dom.toInput.value, LIMITS.to);
    const from = cleanText(dom.fromInput.value, LIMITS.from);
    const msg = cleanText(dom.msgInput.value, LIMITS.msg);
    state.params = { to, from, msg };

    syncInputs();
    applyGreeting();
    syncAddressBar();

    const url = buildShareUrl();
    dom.generatedLink.value = url;
    setModalView('success');

    try {
      dom.copyLinkButton.focus({ preventScroll: true });
    } catch (error) {
      // Keyboard focus is a convenience; the button remains clickable.
    }

    copyText(url).then((copied) => {
      if (copied) {
        showToast('祝福链接已复制，去微信发送给 TA 吧');
      } else {
        showToast('请长按链接手动复制', 3200);
        try {
          dom.generatedLink.focus({ preventScroll: true });
          dom.generatedLink.select();
        } catch (error) {
          // The link is still visible and selectable.
        }
      }
    });
  }

  async function handleCopyGenerated() {
    const url = dom.generatedLink.value || buildShareUrl();
    const copied = await copyText(url);

    if (copied) {
      showToast('链接已复制，去微信粘贴发送吧');
    } else {
      showToast('请长按链接手动复制', 3200);
      try {
        dom.generatedLink.focus({ preventScroll: true });
        dom.generatedLink.select();
      } catch (error) {
        // The link is still visible and selectable.
      }
    }
  }

  function handleKeydown(event) {
    if (!state.modalOpen) return;

    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault();
      closeModal();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = Array.from(
      dom.modal.querySelectorAll('button, input, a[href], [tabindex]:not([tabindex="-1"])')
    ).filter((element) => !element.disabled && element.offsetParent !== null);

    if (!focusable.length) {
      event.preventDefault();
      dom.modal.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    // If a click on non-interactive modal content dropped focus to the page
    // behind the backdrop, bring it back inside before moving on.
    if (!dom.modal.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
      return;
    }

    if (event.shiftKey) {
      if (active === first || active === dom.modal) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function bindInterface() {
    dom.customizeButton.addEventListener('click', () => openModal('form'));
    dom.shareButton.addEventListener('click', handleShareClick);
    dom.closeModalButton.addEventListener('click', closeModal);
    dom.backButton.addEventListener('click', () => {
      setModalView('form');
      try {
        dom.modal.focus({ preventScroll: true });
      } catch (error) {
        // The form is visible and usable even without programmatic focus.
      }
    });
    dom.copyLinkButton.addEventListener('click', handleCopyGenerated);
    dom.msgInput.addEventListener('input', updateMsgCount);
    dom.customizeForm.addEventListener('submit', handleFormSubmit);

    dom.customizeModal.addEventListener('click', (event) => {
      if (event.target === dom.customizeModal) closeModal();
    });

    document.addEventListener('keydown', handleKeydown);

    dom.generatedLink.addEventListener('focus', () => {
      try {
        dom.generatedLink.select();
      } catch (error) {
        // Selecting all is a convenience, not a requirement.
      }
    });

    updateMsgCount();
  }

  /* ------------------------------------------------------------------------
     Background music
     ------------------------------------------------------------------------ */

  function readMusicPreference() {
    try {
      const saved = window.localStorage.getItem(MUSIC_PREF_KEY);
      if (saved === '0') return false;
      if (saved === '1') return true;
    } catch (error) {
      // Storage can be unavailable in strict private-browsing modes.
    }
    return true;
  }

  function writeMusicPreference(enabled) {
    try {
      window.localStorage.setItem(MUSIC_PREF_KEY, enabled ? '1' : '0');
    } catch (error) {
      // The toggle still works for this page view.
    }
  }

  function clearMusicFade() {
    if (state.musicFadeTimer) {
      window.clearInterval(state.musicFadeTimer);
      state.musicFadeTimer = 0;
    }
  }

  function fadeMusicTo(target, duration, done) {
    const audio = dom.bgMusic;
    if (!audio) return;

    clearMusicFade();
    const from = audio.volume;
    const started = performance.now();

    state.musicFadeTimer = window.setInterval(() => {
      const progress = clamp((performance.now() - started) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      audio.volume = clamp(from + (target - from) * eased, 0, 1);
      if (progress >= 1) {
        clearMusicFade();
        if (typeof done === 'function') done();
      }
    }, 40);
  }

  function updateMusicUi() {
    const button = dom.musicToggle;
    if (!button) return;

    const enabled = state.musicEnabled && !state.musicFailed;
    let label = '播放背景音乐';
    if (state.musicFailed) label = '重试播放背景音乐';
    else if (state.musicPlaying) label = '暂停背景音乐';

    button.classList.toggle('is-enabled', enabled);
    button.classList.toggle('is-playing', state.musicPlaying);
    button.classList.toggle('is-unavailable', state.musicFailed);
    button.setAttribute('aria-pressed', state.musicPlaying ? 'true' : 'false');
    button.setAttribute('aria-label', label);
    button.setAttribute(
      'title',
      `${state.musicPlaying ? '暂停背景音乐' : label} · Jingle Bells (Calm) — Kevin MacLeod`
    );
  }

  function handleMusicError(error, withToast) {
    state.musicStarting = false;
    state.musicPlaying = false;

    if (error && error.name === 'NotAllowedError') {
      // Autoplay policy: keep the preference enabled and wait for a real gesture.
      updateMusicUi();
      return;
    }

    state.musicFailed = true;
    updateMusicUi();
    if (withToast) showToast('背景音乐加载失败，请稍后再试', 2600);
  }

  function startMusic(withToast) {
    const audio = dom.bgMusic;
    if (!audio || state.musicPlaying || state.musicStarting || state.musicFailed) return;

    state.musicStarting = true;
    clearMusicFade();
    audio.volume = 0;

    let attempt;
    try {
      attempt = audio.play();
    } catch (error) {
      handleMusicError(error, withToast);
      return;
    }

    if (!attempt || typeof attempt.then !== 'function') {
      state.musicStarting = false;
      state.musicPlaying = !audio.paused;
      updateMusicUi();
      if (state.musicPlaying) fadeMusicTo(MUSIC_VOLUME, MUSIC_FADE_MS);
      if (state.musicPlaying && withToast) showToast('背景音乐已开启');
      return;
    }

    attempt
      .then(() => {
        state.musicStarting = false;
        state.musicFailed = false;

        if (!state.musicEnabled) {
          try {
            audio.pause();
          } catch (error) {
            // Nothing else to do; the preference is already off.
          }
          state.musicPlaying = false;
          updateMusicUi();
          return;
        }

        state.musicPlaying = true;
        updateMusicUi();
        fadeMusicTo(MUSIC_VOLUME, MUSIC_FADE_MS);
        if (withToast) showToast('背景音乐已开启');
      })
      .catch((error) => {
        handleMusicError(error, withToast);
      });
  }

  function toggleMusic() {
    const audio = dom.bgMusic;
    if (!audio) return;

    if (state.musicFailed) {
      state.musicFailed = false;
      state.musicEnabled = true;
      writeMusicPreference(true);
      updateMusicUi();
      startMusic(true);
      return;
    }

    if (state.musicPlaying) {
      state.musicEnabled = false;
      writeMusicPreference(false);
      clearMusicFade();
      try {
        audio.pause();
      } catch (error) {
        // The button state still reflects the user's choice.
      }
      state.musicPlaying = false;
      updateMusicUi();
      showToast('背景音乐已关闭');
      return;
    }

    state.musicEnabled = true;
    writeMusicPreference(true);
    updateMusicUi();
    startMusic(true);
  }

  function initMusic() {
    const audio = dom.bgMusic;
    const button = dom.musicToggle;
    if (!audio || !button) return;

    state.musicEnabled = readMusicPreference();
    updateMusicUi();

    button.addEventListener('click', toggleMusic);

    audio.addEventListener('error', () => {
      clearMusicFade();
      state.musicStarting = false;
      state.musicPlaying = false;
      state.musicFailed = true;
      updateMusicUi();
    });

    const startOnGesture = (event) => {
      if (
        event &&
        event.target &&
        typeof event.target.closest === 'function' &&
        event.target.closest('#musicToggle')
      ) {
        return;
      }
      if (
        state.musicEnabled &&
        !state.musicPlaying &&
        !state.musicStarting &&
        !state.musicFailed
      ) {
        startMusic(false);
      }
    };

    window.addEventListener('pointerdown', startOnGesture, {
      capture: true,
      passive: true
    });
    window.addEventListener('keydown', startOnGesture, true);
    document.addEventListener('WeixinJSBridgeReady', startOnGesture, false);

    // Try immediately for browsers / webviews that allow it. If autoplay is
    // blocked, NotAllowedError leaves the button ready for the first gesture.
    if (state.musicEnabled && !document.hidden) {
      window.setTimeout(() => {
        if (
          state.musicEnabled &&
          !state.musicPlaying &&
          !state.musicStarting &&
          !state.musicFailed &&
          !document.hidden
        ) {
          startMusic(false);
        }
      }, 350);
    }
  }

  /* ------------------------------------------------------------------------
     Sparkles + shooting stars
     ------------------------------------------------------------------------ */

  function spawnBurst(x, y, count, fromStar) {
    const random = Math.random;
    const palette = fromStar
      ? ['gold', 'champagne', 'white', 'gold', 'mint', 'gold']
      : ['gold', 'white', 'mint', 'champagne', 'ice', 'gold', 'ice'];

    for (let i = 0; i < count; i += 1) {
      const angle = random() * TAU;
      const speed = fromStar ? 20 + random() * 130 : 14 + random() * 78;
      state.burst.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (fromStar ? 8 : 12),
        life: 0,
        maxLife: (fromStar ? 0.8 : 0.7) + random() * 0.9,
        r: 1.5 + random() * 2.7,
        sprite: palette[Math.floor(random() * palette.length)],
        glint: random() < 0.3,
        drag: 1.4 + random() * 2.0,
        gravity: 14 + random() * 22,
        glSpeed: 2 + random() * 4,
        glPhase: random() * TAU
      });
    }

    if (state.burst.length > 260) {
      state.burst.splice(0, state.burst.length - 260);
    }
  }

  function updateBursts(dt) {
    if (!state.burst.length) return;

    for (const spark of state.burst) {
      spark.life += dt;
      if (spark.life >= spark.maxLife) continue;
      const drag = Math.exp(-spark.drag * dt);
      spark.vx *= drag;
      spark.vy = spark.vy * drag + spark.gravity * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    }

    state.burst = state.burst.filter((spark) => spark.life < spark.maxLife);
  }

  function maybeShoot(t) {
    if (t < state.nextShootAt) return;
    state.nextShootAt = t + 4.8 + Math.random() * 5.4;
    if (reduceMotion || state.shootingStars.length >= 2) return;

    const W = state.W;
    const H = state.H;
    const angle = Math.PI * 0.7 + (Math.random() - 0.5) * 0.2;
    const speed = 360 + Math.random() * 150;

    state.shootingStars.push({
      x: W * (0.55 + Math.random() * 0.4),
      y: H * (0.05 + Math.random() * 0.25),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: 0.9 + Math.random() * 0.45,
      tail: 0.2 + Math.random() * 0.08,
      sprite: Math.random() < 0.45 ? 'gold' : 'white'
    });
  }

  function ignite(x, y) {
    const time = currentTime();
    state.pulseStart = time;

    const small = state.W < 640;
    spawnBurst(x, y, small ? 16 : 26, false);

    const dx = x - layout.cx;
    const dy = y - layout.starY;
    if (dx * dx + dy * dy < Math.pow(layout.starR * 3.2, 2)) {
      spawnBurst(layout.cx, layout.starY, small ? 26 : 42, true);
    }

    kickSway(x, y);
    dom.app.classList.add('is-touched');
  }

  function updatePointerPosition(event) {
    const x = Number(event.clientX);
    const y = Number(event.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    state.pointer.x = clamp(x / Math.max(1, state.W), 0, 1);
    state.pointer.y = clamp(y / Math.max(1, state.H), 0, 1);
  }

  function recenterPointerLater() {
    window.clearTimeout(state.pointer.touchTimer);
    state.pointer.touchTimer = window.setTimeout(() => {
      if (state.pointer.touching) return;
      state.pointer.x = 0.5;
      state.pointer.y = 0.5;
    }, 900);
  }

  function resetTiltBaseline() {
    state.motion.gyroActive = false;
    state.motion.gyroBaseBeta = null;
    state.motion.gyroBaseGamma = null;
    state.motion.gyroTargetX = 0;
    state.motion.gyroTargetY = 0;
    state.motion.gyroX = 0;
    state.motion.gyroY = 0;
  }

  function handleOrientation(event) {
    if (reduceMotion) return;
    const beta = Number(event.beta);
    const gamma = Number(event.gamma);
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;

    if (!state.motion.gyroActive) {
      state.motion.gyroActive = true;
      state.motion.gyroBaseBeta = beta;
      state.motion.gyroBaseGamma = gamma;
      updateTiltControl();
    }

    state.motion.gyroTargetX = clamp(
      (gamma - state.motion.gyroBaseGamma) / 22,
      -1,
      1
    );
    state.motion.gyroTargetY = clamp(
      (beta - state.motion.gyroBaseBeta) / 28,
      -1,
      1
    );
  }

  function bindTilt() {
    if (typeof window.DeviceOrientationEvent === 'undefined') return;
    window.addEventListener('deviceorientation', handleOrientation, {
      passive: true
    });
    window.addEventListener('deviceorientationabsolute', handleOrientation, {
      passive: true
    });
  }

  function updateTiltControl() {
    const button = dom.tiltToggle;
    if (!button) return;

    const api = window.DeviceOrientationEvent;
    const coarse =
      !!(coarsePointerQuery && coarsePointerQuery.matches) ||
      (navigator.maxTouchPoints || 0) > 0;
    const permission = state.motion.tiltPermission;
    const canPrompt = !!(api && typeof api.requestPermission === 'function');
    const show =
      !reduceMotion &&
      coarse &&
      !!api &&
      permission !== 'granted' &&
      (canPrompt || !state.motion.gyroActive);
    const label = canPrompt
      ? permission === 'denied'
        ? '重新开启陀螺仪体感 3D'
        : '开启陀螺仪体感 3D'
      : '当前浏览器未开放陀螺仪，查看提示';

    button.hidden = !show;
    button.setAttribute(
      'aria-pressed',
      permission === 'granted' || state.motion.gyroActive ? 'true' : 'false'
    );
    button.title = label;
    button.setAttribute('aria-label', label);
  }

  function handleTiltPermissionResult(result) {
    if (result === 'granted') {
      state.motion.tiltPermission = 'granted';
      bindTilt();
      resetTiltBaseline();
      updateTiltControl();
      showToast('体感 3D 已开启 · 倾斜手机试试', 2600);
      return;
    }

    if (result === 'denied') {
      state.motion.tiltPermission = 'denied';
      state.motion.tiltPermissionRequested = true;
      updateTiltControl();
      showToast('未开启方向权限 · 可用手指拖动 3D，或到系统设置允许后刷新', 3800);
      return;
    }

    handleTiltPermissionFailure(false);
  }

  function handleTiltPermissionFailure(announce) {
    state.motion.tiltPermission = 'unavailable';
    state.motion.tiltPermissionRequested = false;
    updateTiltControl();
    if (announce) {
      showToast('陀螺仪权限未完成 · 再点一次 3D 试试', 2600);
    }
  }

  function requestTiltPermission(announceFailure = false) {
    if (reduceMotion) return;
    const api = window.DeviceOrientationEvent;
    if (!api || typeof api.requestPermission !== 'function') {
      if (announceFailure) {
        showToast(
          api
            ? '当前浏览器未开放陀螺仪 · 可用手指拖动体验 3D'
            : '当前浏览器不支持陀螺仪 · 可用手指拖动体验 3D',
          3200
        );
      }
      return;
    }

    if (
      state.motion.tiltPermission === 'granted' ||
      state.motion.tiltPermission === 'denied' ||
      state.motion.tiltPermission === 'checking'
    ) {
      return;
    }
    if (state.motion.tiltPermissionRequested) return;

    state.motion.tiltPermissionRequested = true;
    state.motion.tiltPermission = 'checking';
    updateTiltControl();

    let request;
    try {
      request = api.requestPermission();
    } catch (error) {
      handleTiltPermissionFailure(announceFailure);
      return;
    }

    if (!request || typeof request.then !== 'function') {
      handleTiltPermissionResult(request);
      return;
    }

    request
      .then(handleTiltPermissionResult)
      .catch(() => handleTiltPermissionFailure(announceFailure));
  }

  function bindTiltPermission() {
    const api = window.DeviceOrientationEvent;
    const button = dom.tiltToggle;

    if (button) {
      button.addEventListener('click', () => {
        if (state.motion.tiltPermission === 'denied') {
          state.motion.tiltPermission = 'unknown';
          state.motion.tiltPermissionRequested = false;
        }
        requestTiltPermission(true);
      });
    }

    updateTiltControl();
    if (!api) return;

    // The first pointerdown on the stage (the tree) and the first click are
    // both attempted inside real user-gesture handlers. If a platform rejects
    // one gesture type, the other can still request permission.
    window.addEventListener(
      'click',
      (event) => {
        if (!event.isTrusted) return;
        if (state.motion.tiltPermission === 'granted') return;
        if (state.motion.tiltPermission === 'denied') return;
        if (state.motion.tiltPermission === 'checking') return;
        const target = event.target;
        if (
          target &&
          typeof target.closest === 'function' &&
          target.closest('button, a, input, textarea, select, label, .modal, .modal-backdrop')
        ) {
          return;
        }
        requestTiltPermission(false);
      },
      { capture: true, passive: true }
    );
  }

  function handleStagePointerDown(event) {
    if (state.modalOpen) return;
    if (event.type === 'mousedown' && event.button !== 0) return;
    if (event.pointerType && event.pointerType !== 'touch' && event.button !== 0) return;

    const target = event.target;
    if (
      target &&
      typeof target.closest === 'function' &&
      target.closest('button, a, input, textarea, select, label, .modal, .modal-backdrop')
    ) {
      return;
    }

    const x = Number.isFinite(event.clientX) ? event.clientX : state.W / 2;
    const y = Number.isFinite(event.clientY) ? event.clientY : state.H / 2;
    const isTouch = event.type === 'touchstart' || event.pointerType === 'touch';
    updatePointerPosition(event);

    if (isTouch) {
      window.clearTimeout(state.pointer.touchTimer);
      state.pointer.touching = true;
    }

    requestTiltPermission(false);
    ignite(x, y);
  }

  function kickSway(x, y) {
    if (reduceMotion) return;
    const nx = clamp(
      (x - layout.cx) / Math.max(1, layout.R * 1.4),
      -1,
      1
    );
    const ny = clamp(
      (y - (layout.groundY - layout.coneHeight * 0.5)) /
        Math.max(1, layout.coneHeight * 0.7),
      -1,
      1
    );
    state.motion.vx = clamp(state.motion.vx + nx * 2.2, -4.8, 4.8);
    state.motion.vy = clamp(state.motion.vy + ny * 1.6, -3.8, 3.8);
  }

  function bindCanvasPointer() {
    const options = { passive: true };
    const movePointer = (event) => {
      if (event.pointerType === 'touch' && !state.pointer.touching) return;
      if (state.modalOpen) return;
      updatePointerPosition(event);
    };
    const releaseTouch = (event) => {
      if (event.pointerType !== 'touch' || !state.pointer.touching) return;
      state.pointer.touching = false;
      recenterPointerLater();
    };

    if (window.PointerEvent) {
      window.addEventListener('pointermove', movePointer, options);
      window.addEventListener('pointerdown', handleStagePointerDown, options);
      window.addEventListener('pointerup', releaseTouch, options);
      window.addEventListener('pointercancel', releaseTouch, options);
    } else {
      window.addEventListener('mousemove', movePointer, options);
      window.addEventListener('mousedown', handleStagePointerDown, options);
      window.addEventListener(
        'touchstart',
        (event) => {
          const touch = event.touches && event.touches[0];
          if (!touch) return;
          window.clearTimeout(state.pointer.touchTimer);
          state.pointer.touching = true;
          updatePointerPosition(touch);
          handleStagePointerDown(touch);
        },
        options
      );
      window.addEventListener(
        'touchmove',
        (event) => {
          if (!state.pointer.touching) return;
          const touch = event.touches && event.touches[0];
          if (touch) updatePointerPosition(touch);
        },
        options
      );
      window.addEventListener(
        'touchend',
        () => {
          if (!state.pointer.touching) return;
          state.pointer.touching = false;
          recenterPointerLater();
        },
        options
      );
      window.addEventListener(
        'touchcancel',
        () => {
          if (!state.pointer.touching) return;
          state.pointer.touching = false;
          recenterPointerLater();
        },
        options
      );
    }
  }

  function bindMotionPreference() {
    if (!reduceMotionQuery) return;
    const onChange = (event) => {
      reduceMotion = event.matches;
      resetTiltBaseline();
      if (reduceMotion) state.shootingStars = [];
      updateTiltControl();
    };
    if (typeof reduceMotionQuery.addEventListener === 'function') {
      reduceMotionQuery.addEventListener('change', onChange);
    } else if (typeof reduceMotionQuery.addListener === 'function') {
      reduceMotionQuery.addListener(onChange);
    }
  }

  /* ------------------------------------------------------------------------
     Drawing
     ------------------------------------------------------------------------ */

  function currentTime() {
    return performance.now() / 1000 - state.t0;
  }

  function treeCamera(t, introEase) {
    const R = layout.R;
    const swayX = reduceMotion ? 0 : state.motion.swayX;
    const swayY = reduceMotion ? 0 : state.motion.swayY;
    const pointerRotation = swayX * 0.2;
    const idleSway = reduceMotion ? 0 : Math.sin(t * 0.23) * 0.03;
    const rotation =
      state.rotation + pointerRotation + idleSway + (1 - introEase) * -1.15;
    const pitch = swayY * 0.1;

    return {
      R,
      rotation,
      grow: 1 + (1 - introEase) * 0.35,
      cosPitch: Math.cos(pitch),
      sinPitch: Math.sin(pitch),
      shiftX: swayX * R * 0.05,
      shiftY: swayY * R * 0.04
    };
  }

  function updateSway(t, dt) {
    if (reduceMotion) {
      state.motion.swayX = 0;
      state.motion.swayY = 0;
      state.motion.vx = 0;
      state.motion.vy = 0;
      return;
    }

    const gyroFollow = 1 - Math.exp(-dt * 5.5);
    state.motion.gyroX +=
      (state.motion.gyroTargetX - state.motion.gyroX) * gyroFollow;
    state.motion.gyroY +=
      (state.motion.gyroTargetY - state.motion.gyroY) * gyroFollow;

    const pointerX = (state.pointer.x - 0.5) * 2;
    const pointerY = (state.pointer.y - 0.5) * 2;
    const idleX =
      Math.sin(t * 0.31) * 0.1 + Math.sin(t * 0.17 + 1.7) * 0.045;
    const idleY = Math.sin(t * 0.27 + 0.8) * 0.055;
    const gyroX = state.motion.gyroActive ? state.motion.gyroX : 0;
    const gyroY = state.motion.gyroActive ? state.motion.gyroY : 0;

    const targetX = clamp(pointerX * 0.9 + gyroX + idleX, -1.25, 1.25);
    const targetY = clamp(pointerY * 0.82 + gyroY + idleY, -1.25, 1.25);

    // A light spring gives the sky its follow-through instead of a robotic
    // linear interpolation.  Small substeps keep it stable at 30fps.
    const stiffness = 28;
    const damping = 9;
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(remaining, 0.016);
      state.motion.vx +=
        ((targetX - state.motion.swayX) * stiffness - state.motion.vx * damping) *
        step;
      state.motion.swayX += state.motion.vx * step;
      state.motion.vy +=
        ((targetY - state.motion.swayY) * stiffness - state.motion.vy * damping) *
        step;
      state.motion.swayY += state.motion.vy * step;
      remaining -= step;
    }

    state.motion.swayX = clamp(state.motion.swayX, -1.4, 1.4);
    state.motion.swayY = clamp(state.motion.swayY, -1.4, 1.4);
  }

  function drawAura(t, bgIntro) {
    if (!auras.green) return;
    const R = layout.R;
    const flicker = 0.86 + 0.14 * Math.sin(t * 0.43);
    const swayX = reduceMotion ? 0 : state.motion.swayX;
    const swayY = reduceMotion ? 0 : state.motion.swayY;
    ctx.save();
    ctx.translate(
      layout.cx + swayX * R * 0.04,
      layout.coneTopY + layout.coneHeight * 0.52 + swayY * R * 0.03
    );
    ctx.scale(1.02, 1.18);
    ctx.globalAlpha = 0.12 * bgIntro * flicker;
    ctx.drawImage(auras.green, -R * 2.7, -R * 2.7, R * 5.4, R * 5.4);
    ctx.restore();
  }

  function drawStars(t, bgIntro) {
    if (!stars.length) return;
    const W = state.W;
    const H = state.H;
    const starScale = clamp(Math.min(W, H) / 720, 0.78, 1.14);
    const swayX = reduceMotion ? 0 : state.motion.swayX;
    const swayY = reduceMotion ? 0 : state.motion.swayY;

    // The whole galaxy leans with the camera, while every star gets its own
    // depth-scaled slide.  This is the layer that makes the sky feel suspended
    // behind the tree rather than painted onto it.
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(swayX * 0.009 + swayY * 0.002);
    ctx.translate(-W / 2, -H / 2);

    for (const star of stars) {
      const tw = 0.62 + 0.38 * Math.sin(t * star.twSpeed + star.twPhase);
      const alpha =
        star.baseAlpha * tw * bgIntro * (0.86 + 0.18 * star.depth);
      if (alpha <= 0.008) continue;

      const driftX =
        Math.sin(t * 0.19 + star.twPhase) * (2.5 * star.depth);
      const driftY =
        Math.sin(t * 0.15 + star.glPhase) * (1.8 * star.depth);
      const x =
        star.x * W + swayX * (14 + 18 * star.depth) + driftX;
      const y =
        star.y * H + swayY * (9 + 13 * star.depth) + driftY;
      const r =
        star.r * starScale * (0.84 + 0.28 * star.depth) * (0.86 + 0.14 * tw);

      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(glows[star.sprite], x - r, y - r, r * 2, r * 2);

      if (star.bright) {
        const glint = Math.pow(0.5 + 0.5 * Math.sin(t * star.glSpeed + star.glPhase), 9);
        if (glint > 0.1) {
          ctx.globalAlpha = clamp(glint * 0.8 * bgIntro, 0, 1);
          const gr = r * 3.4;
          ctx.drawImage(glints[star.sprite], x - gr, y - gr, gr * 2, gr * 2);
        }
      }
    }

    ctx.restore();
  }

  function drawShootingStars(dt) {
    if (!state.shootingStars.length) return;
    const alive = [];

    for (const shooting of state.shootingStars) {
      shooting.life += dt;
      shooting.x += shooting.vx * dt;
      shooting.y += shooting.vy * dt;
      if (shooting.life > shooting.maxLife) continue;
      alive.push(shooting);

      const phase = clamp(shooting.life / shooting.maxLife, 0, 1);
      const fade = Math.pow(Math.sin(Math.PI * phase), 0.8);
      const tx = shooting.x - shooting.vx * shooting.tail;
      const ty = shooting.y - shooting.vy * shooting.tail;

      const trail = ctx.createLinearGradient(tx, ty, shooting.x, shooting.y);
      trail.addColorStop(0, 'rgba(255,255,255,0)');
      trail.addColorStop(
        0.55,
        shooting.sprite === 'gold' ? 'rgba(255,213,150,0.16)' : 'rgba(190,222,255,0.14)'
      );
      trail.addColorStop(0.9, 'rgba(255,247,231,0.75)');
      trail.addColorStop(1, 'rgba(255,255,255,0.95)');

      ctx.save();
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.strokeStyle = trail;
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(shooting.x, shooting.y);
      ctx.stroke();

      const headRadius = shooting.sprite === 'gold' ? 9 : 8;
      ctx.drawImage(
        glints[shooting.sprite],
        shooting.x - headRadius,
        shooting.y - headRadius,
        headRadius * 2,
        headRadius * 2
      );
      ctx.restore();
    }

    state.shootingStars = alive;
  }

  function drawFloorGlow(t, bgIntro) {
    if (!auras.green || !auras.gold) return;
    const R = layout.R;
    const breathe = 0.88 + 0.12 * Math.sin(t * 0.7);
    const swayX = reduceMotion ? 0 : state.motion.swayX;
    const swayY = reduceMotion ? 0 : state.motion.swayY;

    ctx.save();
    ctx.translate(
      layout.cx + swayX * R * 0.05,
      layout.groundY - R * 0.1 + swayY * R * 0.04
    );
    ctx.scale(1, 0.25);

    ctx.globalAlpha = 0.26 * bgIntro * breathe;
    ctx.drawImage(auras.green, -R * 1.9, -R * 1.9, R * 3.8, R * 3.8);

    ctx.globalAlpha = 0.07 * bgIntro * breathe;
    ctx.drawImage(auras.gold, -R * 1.15, -R * 1.15, R * 2.3, R * 2.3);
    ctx.restore();
  }

  function drawTree(t, introEase, introAlpha) {
    if (!particles.length) return;

    const { R, rotation, grow, cosPitch, sinPitch, shiftX, shiftY } = treeCamera(t, introEase);
    const sizeScale = clamp(R / 190, 0.8, 1.25);
    const groundY = layout.groundY;

    const sincePulse = t - state.pulseStart;
    const pulseActive = sincePulse >= 0 && sincePulse < 1.65;
    const pulseWave = pulseActive ? sincePulse / 1.1 : -10;
    const pulseFlash = pulseActive ? Math.exp(-sincePulse * 5.5) : 0;

    for (const particle of particles) {
      const angle = particle.angle + rotation;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      let radius;
      let height;

      if (particle.kind === 'cone') {
        radius = R * (1 - particle.t) * particle.rf * grow;
        height = layout.trunkH + particle.t * layout.coneHeight;
      } else if (particle.kind === 'trunk') {
        radius = R * particle.rf;
        height = particle.u * layout.trunkH;
      } else {
        radius = R * particle.rf * grow;
        height = 0;
      }

      const x3 = radius * cosA;
      const z3 = radius * sinA;

      // Bare-eye 3D: the tree is a real 3D cloud.  A tiny camera pitch (from
      // the vertical sway) rows the whole cone in depth, while the yaw comes
      // from the existing rotation.  Near particles grow and glow more than
      // far ones, which makes the foreground layer readable without glasses.
      const yTilt = height * cosPitch - z3 * sinPitch;
      const zTilt = height * sinPitch + z3 * cosPitch;
      const persp = 1 / (1 + zTilt / (R * TREE_PERSPECTIVE));
      const sx = layout.cx + x3 * persp + shiftX * persp;
      const sy = groundY - yTilt * persp - zTilt * 0.08 + shiftY * persp;

      const closeness = clamp(-zTilt / R, -1.2, 1.2);
      const depth = 0.66 + 0.34 * (0.5 + 0.5 * closeness);
      const tw =
        1 - particle.twAmp + particle.twAmp * (0.5 + 0.5 * Math.sin(t * particle.twSpeed + particle.twPhase));

      let band = 0;
      if (pulseActive && particle.kind === 'cone') {
        const distance = (particle.t - pulseWave) / 0.085;
        band = Math.exp(-distance * distance);
      }

      let alpha = particle.baseAlpha * depth * tw * introAlpha;
      if (pulseActive) {
        alpha *= 1 + 0.3 * pulseFlash + 0.8 * band;
      }
      if (alpha <= 0.005) continue;
      alpha = Math.min(alpha, 1);

      const pr =
        particle.r *
        sizeScale *
        (0.86 + 0.2 * tw) *
        (0.82 + 0.18 * persp) *
        (1 + 0.25 * band + 0.2 * pulseFlash);

      ctx.globalAlpha = alpha;
      ctx.drawImage(glows[particle.sprite], sx - pr, sy - pr, pr * 2, pr * 2);

      if (particle.glint) {
        const raw = 0.5 + 0.5 * Math.sin(t * particle.glSpeed + particle.glPhase);
        const glint = Math.pow(raw, 10);
        if (glint > 0.06) {
          const nearGlow = 0.85 + 0.25 * Math.max(0, closeness);
          const gr = pr * 3.0 * nearGlow * (0.8 + 0.35 * glint + 0.3 * band);
          const ga = Math.min(
            1,
            glint * 0.95 * depth * introAlpha * (1 + 0.3 * pulseFlash + 0.5 * band)
          );
          ctx.globalAlpha = ga;
          ctx.drawImage(glints[particle.sprite], sx - gr, sy - gr, gr * 2, gr * 2);
        }
      }
    }
  }

  function drawNearStars(t, introEase, introAlpha) {
    if (!nearStars.length) return;

    const { R, rotation, grow, cosPitch, sinPitch, shiftX, shiftY } = treeCamera(t, introEase);
    const groundY = layout.groundY;
    const sizeScale = clamp(R / 190, 0.8, 1.25);

    // Larger, softer bokeh-style motes orbit just outside the tree.  Because
    // they are nearer the camera than the tree, they move faster when the
    // scene tilts and give the hologram-like foreground its pop.
    for (const star of nearStars) {
      const angle =
        star.angle +
        rotation +
        Math.sin(t * 0.16 + star.driftPhase) * star.orbit;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const bob = Math.sin(t * star.bobSpeed + star.twPhase) * star.bobAmp;
      const radius = R * (1 - star.t) * star.rf * grow;
      const height = layout.trunkH + star.t * layout.coneHeight + bob;

      const x3 = radius * cosA;
      const z3 = radius * sinA;
      const yTilt = height * cosPitch - z3 * sinPitch;
      const zTilt = height * sinPitch + z3 * cosPitch;
      const persp = 1 / (1 + zTilt / (R * TREE_PERSPECTIVE));
      const sx = layout.cx + x3 * persp + shiftX * persp;
      const sy = groundY - yTilt * persp - zTilt * 0.08 + shiftY * persp;

      const closeness = clamp(-zTilt / R, -1.2, 1.2);
      const depth = 0.58 + 0.42 * (0.5 + 0.5 * closeness);
      const tw = 0.55 + 0.45 * Math.sin(t * star.twSpeed + star.twPhase);
      const alpha = star.baseAlpha * depth * (0.65 + 0.35 * tw) * introAlpha;
      if (alpha <= 0.002) continue;

      const r =
        star.r *
        sizeScale *
        (0.85 + 0.2 * (0.5 + 0.5 * closeness)) *
        (0.88 + 0.12 * tw);

      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(glows[star.sprite], sx - r, sy - r, r * 2, r * 2);

      if (star.glint) {
        const glint = Math.pow(
          0.5 + 0.5 * Math.sin(t * star.glSpeed + star.glPhase),
          10
        );
        if (glint > 0.06) {
          const gr = r * 3.2;
          ctx.globalAlpha = clamp(glint * 0.6 * depth * introAlpha, 0, 1);
          ctx.drawImage(glints[star.sprite], sx - gr, sy - gr, gr * 2, gr * 2);
        }
      }
    }
  }

  function drawTopper(t, introEase) {
    const starLinear = reduceMotion
      ? 1
      : clamp((t - 0.95) / 0.9, 0, 1);
    const starEase = easeOutCubic(starLinear);
    if (starEase <= 0.001) return;

    const sincePulse = t - state.pulseStart;
    const pulseActive = sincePulse >= 0 && sincePulse < 1.65;
    const pulseFlash = pulseActive ? Math.exp(-sincePulse * 5.5) : 0;
    const pulseTop =
      pulseActive ? Math.exp(-Math.pow((sincePulse - 1.06) / 0.14, 2)) : 0;
    const starFlash = Math.max(pulseFlash, pulseTop * 0.8);

    const breathe = 1 + (reduceMotion ? 0 : 0.045 * Math.sin(t * 1.35)) + 0.065 * starFlash;
    const r = layout.starR * (0.62 + 0.38 * starEase) * breathe;

    // Keep the topper locked to the projected tree apex when the camera
    // pitches; otherwise it would float away from the cone during a sway.
    const topperHeight = layout.groundY - layout.starY;
    const camera = treeCamera(t, introEase);
    const zTilt = topperHeight * camera.sinPitch;
    const topperPersp = 1 / (1 + zTilt / (layout.R * TREE_PERSPECTIVE));
    const topperX = layout.cx + camera.shiftX * topperPersp;
    const topperY =
      layout.groundY -
      topperHeight * camera.cosPitch * topperPersp -
      zTilt * 0.08 +
      camera.shiftY * topperPersp;

    ctx.save();
    ctx.translate(topperX, topperY);

    if (auras.gold) {
      const haloRadius = r * 6.2;
      ctx.globalAlpha = clamp(0.3 * starEase + 0.16 * starFlash, 0, 1);
      ctx.drawImage(auras.gold, -haloRadius, -haloRadius, haloRadius * 2, haloRadius * 2);
    }

    if (!reduceMotion) {
      ctx.rotate(Math.sin(t * 0.4) * 0.03);
    }

    const flareRadius = r * (4.9 + starFlash);
    ctx.globalAlpha = clamp(0.84 * starEase + 0.15 * starFlash, 0, 1);
    ctx.drawImage(glints.champagne, -flareRadius, -flareRadius, flareRadius * 2, flareRadius * 2);

    ctx.globalAlpha = starEase;

    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.3);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.32, '#fff4d3');
    gradient.addColorStop(0.64, '#ffdc92');
    gradient.addColorStop(0.86, '#f3b65f');
    gradient.addColorStop(1, '#d79a47');
    ctx.fillStyle = gradient;

    ctx.beginPath();
    const outer = r * 1.16;
    const inner = r * 0.44;
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? outer : inner;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.4);
    core.addColorStop(0, 'rgba(255,255,255,0.96)');
    core.addColorStop(0.4, 'rgba(255,248,225,0.64)');
    core.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  function drawBursts(t) {
    if (!state.burst.length) return;
    const burstScale = state.W < 640 ? 0.9 : 1;

    for (const spark of state.burst) {
      const progress = clamp(spark.life / spark.maxLife, 0, 1);
      const fade = Math.pow(1 - progress, 1.4);
      const r = spark.r * (0.55 + 0.45 * (1 - progress)) * burstScale;

      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.drawImage(glows[spark.sprite], spark.x - r, spark.y - r, r * 2, r * 2);

      if (spark.glint && progress < 0.7) {
        const glint =
          Math.pow(1 - progress / 0.7, 2) *
          (0.6 + 0.4 * Math.sin(t * spark.glSpeed + spark.glPhase));
        if (glint > 0.05) {
          const gr = r * 2.6;
          ctx.globalAlpha = clamp(glint, 0, 1);
          ctx.drawImage(glints[spark.sprite], spark.x - gr, spark.y - gr, gr * 2, gr * 2);
        }
      }
    }
  }

  function drawDust(t) {
    if (!dust.length) return;
    const scale = clamp(Math.min(state.W, state.H) / 760, 0.7, 1.25);
    const swayX = reduceMotion ? 0 : state.motion.swayX;
    const swayY = reduceMotion ? 0 : state.motion.swayY;

    for (const mote of dust) {
      let y = (mote.y - t * mote.speed) % 1;
      if (y < 0) y += 1;
      const x = (((mote.x + Math.sin(t * mote.swaySpeed + mote.phase) * mote.sway) % 1) + 1) % 1;
      const alpha = mote.baseAlpha * (0.55 + 0.45 * Math.sin(t * mote.twSpeed + mote.phase * 1.7));
      if (alpha <= 0.004) continue;

      const r = mote.r * scale * (0.9 + 0.1 * Math.sin(t * mote.twSpeed + mote.phase));
      const sx = x * state.W + swayX * (14 + 30 * mote.depth);
      const sy = y * state.H + swayY * (8 + 20 * mote.depth);

      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(glows[mote.sprite], sx - r, sy - r, r * 2, r * 2);
    }
  }

  function drawScene(t, dt, introLinear, bgIntro) {
    const { W, H, DPR } = state;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';

    const introEase = easeOutCubic(introLinear);
    const introAlpha = reduceMotion ? 1 : clamp(t / 0.6, 0, 1);

    drawAura(t, bgIntro);
    drawStars(t, bgIntro);
    drawShootingStars(dt);
    drawFloorGlow(t, bgIntro);
    drawTree(t, introEase, introAlpha);
    drawNearStars(t, introEase, introAlpha);
    drawTopper(t, introEase);
    drawBursts(t);
    drawDust(t);

    ctx.globalAlpha = 1;
  }

  function frame(nowMs) {
    const nowSec = nowMs / 1000;
    const dt = state.lastFrameSec
      ? clamp(nowSec - state.lastFrameSec, 0.001, 0.05)
      : 0.016;
    state.lastFrameSec = nowSec;

    const t = nowSec - state.t0;

    state.rotation += dt * (reduceMotion ? 0.012 : 0.14);
    const smoothing = 1 - Math.exp(-dt * 2.4);
    state.pointer.sx += (state.pointer.x - state.pointer.sx) * smoothing;
    state.pointer.sy += (state.pointer.y - state.pointer.sy) * smoothing;
    updateSway(t, dt);

    maybeShoot(t);
    updateBursts(dt);

    const introLinear = reduceMotion ? 1 : clamp(t / 1.65, 0, 1);
    const bgIntro = reduceMotion ? 1 : clamp(t / 0.85, 0, 1);

    drawScene(t, dt, introLinear, bgIntro);

    if (!state.ready) {
      state.ready = true;
      document.documentElement.dataset.sceneReady = 'true';
    }

    window.requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  function exposeDebugState() {
    window.__starlight = {
      get layout() {
        return {
          ...layout,
          W: state.W,
          H: state.H
        };
      },
      get counts() {
        return {
          stars: stars.length,
          tree: particles.length,
          nearStars: nearStars.length,
          dust: dust.length
        };
      },
      get viewport() {
        return {
          width: state.W,
          height: state.H,
          source: state.viewport ? state.viewport.source : 'window',
          appWidth: dom.app ? dom.app.clientWidth : 0,
          appHeight: dom.app ? dom.app.clientHeight : 0,
          canvasCssWidth: canvas ? canvas.clientWidth : 0,
          canvasCssHeight: canvas ? canvas.clientHeight : 0,
          canvasPixelWidth: canvas ? canvas.width : 0,
          canvasPixelHeight: canvas ? canvas.height : 0,
          dpr: state.DPR,
          visualWidth: window.visualViewport ? window.visualViewport.width : null,
          visualHeight: window.visualViewport ? window.visualViewport.height : null,
          visualScale: window.visualViewport ? window.visualViewport.scale : null
        };
      },
      get motion() {
        return {
          swayX: state.motion.swayX,
          swayY: state.motion.swayY,
          gyroActive: state.motion.gyroActive,
          gyroX: state.motion.gyroX,
          gyroY: state.motion.gyroY,
          tiltPermission: state.motion.tiltPermission,
          tiltPermissionRequested: state.motion.tiltPermissionRequested,
          pointerX: state.pointer.x,
          pointerY: state.pointer.y,
          touching: state.pointer.touching
        };
      }
    };
  }

  function init() {
    state.params = readParams();
    syncInputs();
    applyGreeting();
    measureAndResize();
    bindInterface();
    initMusic();

    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('orientationchange', () => {
      resetTiltBaseline();
      window.setTimeout(scheduleMeasure, 150);
    });
    window.addEventListener('load', scheduleMeasure);

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleMeasure, {
        passive: true
      });
    }

    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(scheduleMeasure).catch(() => {});
    }

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(scheduleMeasure);
      observer.observe(dom.app);
      observer.observe(dom.greeting);
      observer.observe(dom.dock);
      observer.observe(dom.hint);
    }

    if (hasCanvas) {
      buildSprites();
      buildStars();
      buildTree();
      buildNearStars();
      buildDust();
      bindMotionPreference();
      bindCanvasPointer();
      bindTilt();
      bindTiltPermission();

      state.t0 = performance.now() / 1000 - (reduceMotion ? 10 : 0);
      exposeDebugState();
      window.requestAnimationFrame(frame);
    } else {
      dom.hint.hidden = true;
    }
  }

  try {
    init();
  } catch (error) {
    // A last-resort guard: the greeting and links remain readable even if a
    // canvas feature is unavailable in an old browser.
    console.error('[Starlight Christmas]', error);
  }
})();
