import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  BALL_RADIUS,
  COLORWAYS,
  createBasketball,
  createDustPool,
} from "./ball.js";
import { CONTENT } from "./content.js";
import { Spring } from "./spring.js";
import { createAudioEngine } from "./audio.js";
import {
  CUES,
  evaluateDirector,
  measureSlots,
  resetLatchedAct,
} from "./director.js";

// ---------------------------------------------------------------------------
// 0. URL Params (?skip, ?act=N, ?still, ?debug)
// ---------------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const PARAM_SKIP = params.has("skip");
const PARAM_STILL = params.has("still");
const PARAM_DEBUG = params.has("debug");
const PARAM_ACT = params.has("act") ? parseInt(params.get("act"), 10) : null;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const STATIC_MODE = PARAM_STILL || REDUCED_MOTION;

// Cached DOM write helpers
const domTextCache = new WeakMap();
function setCachedText(el, str) {
  if (domTextCache.get(el) !== str) {
    domTextCache.set(el, str);
    el.textContent = str;
  }
}
const cssVarCache = new Map();
function setCachedVar(name, val) {
  if (cssVarCache.get(name) !== val) {
    cssVarCache.set(name, val);
    document.documentElement.style.setProperty(name, val);
  }
}

// ---------------------------------------------------------------------------
// 1. Hydrate All Copy from ONE Content File (src/content.js)
// ---------------------------------------------------------------------------
function populateContent() {
  document.title = CONTENT.meta.title;

  // Loader
  document.getElementById("loader-sig").textContent = CONTENT.loader.sig;
  document.getElementById("loader-title").textContent = CONTENT.loader.title;
  document.getElementById("loader-sub").textContent = CONTENT.loader.subtitle;
  document.getElementById("enter-sound-btn").textContent =
    CONTENT.loader.enterSound;
  document.getElementById("enter-quiet-btn").textContent =
    CONTENT.loader.enterQuiet;

  // Fixed Chrome
  document.getElementById("chrome-brand-sig").textContent =
    CONTENT.chrome.brandSig;
  document.getElementById("chrome-brand-num").textContent =
    CONTENT.chrome.brandNum;
  document.getElementById("bag-label").textContent = CONTENT.chrome.bagLabel;

  const chromeNav = document.getElementById("chrome-nav");
  const footerNav = document.getElementById("footer-nav");
  CONTENT.chrome.nav.forEach((item) => {
    const a1 = document.createElement("a");
    a1.href = `#${item.id}`;
    a1.textContent = item.label;
    a1.dataset.act = String(item.act);
    chromeNav.appendChild(a1);

    const a2 = document.createElement("a");
    a2.href = `#${item.id}`;
    a2.textContent = item.label;
    footerNav.appendChild(a2);
  });

  // Hero
  document.getElementById("hero-jp-stamp").textContent = CONTENT.hero.jpStamp;
  document.getElementById("hero-scroll-cue").textContent =
    CONTENT.hero.scrollCue;
  const headlineEl = document.getElementById("hero-headline");
  CONTENT.hero.lines.forEach((line, i) => {
    const span = document.createElement("span");
    span.className = "hero-line";
    span.style.setProperty("--i", String(i));
    span.textContent = line;
    headlineEl.appendChild(span);
  });

  // Product Card (Hero)
  document.getElementById("card-stock-pill").textContent =
    CONTENT.productCard.inStock;
  document.getElementById("card-size-pill").textContent =
    CONTENT.productCard.sizePill;
  document.getElementById("card-name").textContent = CONTENT.productCard.name;
  document.getElementById("card-rating").textContent =
    CONTENT.productCard.rating;
  document.getElementById("see-built-btn").textContent =
    CONTENT.productCard.seeBuilt;
  document.getElementById("hero-add-btn").textContent =
    CONTENT.productCard.addToBag;
  document.getElementById("card-warranty").textContent =
    CONTENT.productCard.warranty;

  const featList = document.getElementById("card-features");
  CONTENT.productCard.features.forEach((f) => {
    const li = document.createElement("li");
    li.textContent = f;
    featList.appendChild(li);
  });

  // Colourway Swatches (Hero, Chapter 04, Finale)
  const heroSwatches = document.getElementById("hero-swatches");
  const nightSwatches = document.getElementById("night-swatches");
  const coloursSwatches = document.getElementById("colours-swatches");

  CONTENT.colourways.forEach((cw, idx) => {
    const makeSwatch = () => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `swatch${idx === 0 ? " is-active" : ""}`;
      btn.dataset.color = cw.id;
      btn.style.setProperty("--sw", cw.hex);
      btn.title = cw.name;
      return btn;
    };
    heroSwatches.appendChild(makeSwatch());
    nightSwatches.appendChild(makeSwatch());

    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = `ink-pill${idx === 0 ? " is-active" : ""}`;
    pill.dataset.ink = cw.id;
    pill.innerHTML = `<span class="ink-pill__left"><span class="dot" style="background:${cw.hex}"></span>${cw.name}</span><span class="ink-pill__desc">${cw.desc}</span>`;
    coloursSwatches.appendChild(pill);
  });

  // 01 Skin
  document.getElementById("skin-num").textContent = CONTENT.chapters.skin.num;
  document.getElementById("skin-title").textContent =
    CONTENT.chapters.skin.title;
  document.getElementById("skin-body").textContent = CONTENT.chapters.skin.body;
  document.getElementById("skin-light-btn").textContent =
    CONTENT.chapters.skin.cta;
  const skinChips = document.getElementById("skin-chips");
  CONTENT.chapters.skin.chips.forEach((c) => {
    const span = document.createElement("span");
    span.className = "spec-chip";
    span.textContent = c;
    skinChips.appendChild(span);
  });

  // 02 Construction
  document.getElementById("built-num").textContent = CONTENT.chapters.built.num;
  document.getElementById("built-title").textContent =
    CONTENT.chapters.built.title;
  document.getElementById("built-body").textContent =
    CONTENT.chapters.built.body;
  document.getElementById("built-slider-left").textContent =
    CONTENT.chapters.built.sliderLeft;
  document.getElementById("built-slider-right").textContent =
    CONTENT.chapters.built.sliderRight;

  // 03 Bounce
  document.getElementById("bounce-num").textContent =
    CONTENT.chapters.bounce.num;
  document.getElementById("bounce-title").textContent =
    CONTENT.chapters.bounce.title;
  document.getElementById("bounce-apex-sub").textContent =
    CONTENT.chapters.bounce.apexSub;
  document.getElementById("bounce-band").textContent =
    CONTENT.chapters.bounce.legalBand;
  document.getElementById("btn-drop-ball").textContent =
    CONTENT.chapters.bounce.dropBtn;
  document.getElementById("tel-lbl-height").textContent =
    CONTENT.chapters.bounce.telemetry.height;
  document.getElementById("tel-lbl-vel").textContent =
    CONTENT.chapters.bounce.telemetry.velocity;
  document.getElementById("tel-lbl-rest").textContent =
    CONTENT.chapters.bounce.telemetry.restitution;
  document.getElementById("tel-lbl-count").textContent =
    CONTENT.chapters.bounce.telemetry.bounces;

  // 04 Colourways
  document.getElementById("colours-num").textContent =
    CONTENT.chapters.colours.num;
  document.getElementById("colours-title").textContent =
    CONTENT.chapters.colours.title;
  document.getElementById("colours-body").textContent =
    CONTENT.chapters.colours.body;

  // 05 Specs
  document.getElementById("specs-num").textContent = CONTENT.chapters.specs.num;
  document.getElementById("specs-title").textContent =
    CONTENT.chapters.specs.title;
  const tbody = document.querySelector("#specs-table tbody");
  CONTENT.chapters.specs.rows.forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${r.k}</td><td>${r.v}</td>`;
    tbody.appendChild(tr);
  });

  // Finale & Footer
  document.getElementById("finale-eyebrow").textContent =
    CONTENT.finale.eyebrow;
  document.getElementById("finale-title").textContent = CONTENT.finale.title;
  document.getElementById("notify-email").placeholder =
    CONTENT.finale.notifyPlaceholder;
  document.getElementById("notify-submit").textContent =
    CONTENT.finale.notifyBtn;
  document.getElementById("notify-status").textContent =
    CONTENT.finale.notifySuccess;
  document.getElementById("night-card-name").textContent =
    CONTENT.productCard.name;
  document.getElementById("night-size-pill").textContent =
    CONTENT.productCard.sizePill;
  document.getElementById("finale-add-btn").textContent =
    CONTENT.productCard.addToBag;
  document.getElementById("finale-credit").textContent = CONTENT.finale.credit;

  document.getElementById("footer-brand-sig").textContent =
    CONTENT.footer.brandSig;
  document.getElementById("footer-brand-sub").textContent =
    CONTENT.footer.brandSub;
  document.getElementById("footer-legal").textContent = CONTENT.footer.legal;
}

populateContent();

// ---------------------------------------------------------------------------
// 2. DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById("scene");
const webglFallback = document.getElementById("webgl-fallback");
const calloutLayer = document.getElementById("callout-layer");
const debugHud = document.getElementById("debug-hud");

const loaderOverlay = document.getElementById("loader-overlay");
const loaderBar = document.getElementById("loader-bar");
const loaderPct = document.getElementById("loader-pct");
const enterSoundBtn = document.getElementById("enter-sound-btn");
const enterQuietBtn = document.getElementById("enter-quiet-btn");
const soundToggleBtn = document.getElementById("sound-toggle-btn");

const heroSlot = document.getElementById("hero-card-slot");
const nightSlot = document.getElementById("night-card-slot");
const heroColorLabel = document.getElementById("hero-color-label");
const nightColorLabel = document.getElementById("night-color-label");
const explodeSlider = document.getElementById("explode-slider");
const telHeight = document.getElementById("tel-height");
const telVel = document.getElementById("tel-vel");
const telCount = document.getElementById("tel-count");
const bagCountEl = document.getElementById("bag-count");
const demoToast = document.getElementById("demo-toast");
const rpmBadge = document.getElementById("rpm-badge");
const customCursor = document.getElementById("custom-cursor");
const cursorVerb = document.getElementById("cursor-verb");
const heroCard = document.getElementById("hero-card");
const nightCard = document.getElementById("night-card");

if (PARAM_DEBUG) {
  debugHud.hidden = false;
}

// ---------------------------------------------------------------------------
// 3. Sound State & Loader Gate (Driven by THREE.LoadingManager)
// ---------------------------------------------------------------------------
const audio = createAudioEngine();
let soundEnabled = false;
function updateSoundUI() {
  soundToggleBtn.textContent = soundEnabled
    ? CONTENT.chrome.soundOn
    : CONTENT.chrome.soundOff;
}
updateSoundUI();

soundToggleBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  audio.setEnabled(soundEnabled);
  updateSoundUI();
});

const scrollTrack = document.getElementById("scroll");
const scrollSpring = new Spring(0);

function getMaxScroll() {
  return Math.max(1, (CUES.length - 1) * vh * 1.1);
}

function enterExperience(withSound) {
  soundEnabled = withSound;
  if (withSound) {
    audio.setEnabled(true);
  }
  updateSoundUI();
  loaderOverlay.classList.add("is-entered");
  document.body.classList.remove("is-locked");
  document.body.classList.add("is-entered");

  if (PARAM_ACT !== null && !Number.isNaN(PARAM_ACT)) {
    const clampedAct = Math.max(0, Math.min(CUES.length - 1, PARAM_ACT));
    const targetY = clampedAct * vh * 1.1;
    window.scrollTo({ top: targetY, behavior: "auto" });
    scrollSpring.snap(clampedAct);
    resetLatchedAct(clampedAct);
  }
}

enterSoundBtn.addEventListener("click", () => enterExperience(true));
enterQuietBtn.addEventListener("click", () => enterExperience(false));

const loadingManager = new THREE.LoadingManager();
loadingManager.onProgress = (_url, loaded, total) => {
  const ratio = total > 0 ? loaded / total : 1;
  const pct = Math.round(ratio * 100);
  loaderBar.style.width = `${pct}%`;
  loaderPct.textContent = `${pct}%`;
};
loadingManager.onLoad = () => {
  loaderBar.style.width = "100%";
  loaderPct.textContent = "100%";
  enterSoundBtn.disabled = false;
  enterQuietBtn.disabled = false;
  if (PARAM_SKIP) {
    enterExperience(false);
  }
};

// ---------------------------------------------------------------------------
// 4. WebGL & Renderer Setup
// ---------------------------------------------------------------------------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
} catch {
  renderer = null;
}

if (!renderer || !renderer.getContext()) {
  canvas.style.display = "none";
  loaderOverlay.style.display = "none";
  document.body.classList.remove("is-locked");
  document.documentElement.classList.add("nogl");
  webglFallback.hidden = false;
  webglFallback.classList.add("is-visible");
  throw new Error("WebGL is required for HAZUMI No.1.");
}

document.documentElement.classList.remove("nogl");
console.log("[hazumi] webgl ok");

renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();

// Camera at origin — NEVER moves
const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 50);
camera.position.set(0, 0, 0);

// Lights (exact spec + 4th rake light starting at 0)
const keyLight = new THREE.DirectionalLight(0xfff3e2, 2.2);
keyLight.position.set(-1.2, 1.6, 1.4);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdfe6f2, 0.55);
fillLight.position.set(1.6, -0.2, 0.9);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 1.4);
rimLight.position.set(0.6, 1.4, -1.8);
scene.add(rimLight);

// 4th "rake" light #FFF0DC starting at intensity 0 (used by Skin chapter)
const rakeLight = new THREE.PointLight(0xfff0dc, 0, 2.5, 1.2);
rakeLight.position.set(0.32, 0.16, -0.14);
scene.add(rakeLight);

// Track asset initialization via LoadingManager so bar reflects loaded/total
loadingManager.itemStart("env-pmrem");
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.55;
roomEnv.dispose();
pmremGenerator.dispose();
loadingManager.itemEnd("env-pmrem");

loadingManager.itemStart("ball-rig");
const ball = createBasketball();
const dustPool = createDustPool();
scene.add(ball.root);
scene.add(ball.shadowMesh);
scene.add(dustPool.points);
loadingManager.itemEnd("ball-rig");

loadingManager.itemStart("fonts");
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    measureSlots(heroSlot, nightSlot, vw, vh, getMaxScroll());
    loadingManager.itemEnd("fonts");
  });
} else {
  measureSlots(heroSlot, nightSlot, vw, vh, getMaxScroll());
  loadingManager.itemEnd("fonts");
}

// ---------------------------------------------------------------------------
// 5. Viewport / Resize & `sd = tan(fov/2)`
// ---------------------------------------------------------------------------
let vw = window.innerWidth;
let vh = window.innerHeight;
let aspect = vw / Math.max(1, vh);
let isMobile = aspect < 0.8 || vw < 640;
let lastPortrait = vh > vw;
let sd = Math.tan(THREE.MathUtils.degToRad(34 * 0.5));

function handleResize() {
  const nowPortrait = window.innerHeight > window.innerWidth;
  if (nowPortrait !== lastPortrait) {
    window.location.reload();
    return;
  }
  vw = window.innerWidth;
  vh = window.innerHeight;
  aspect = vw / Math.max(1, vh);
  isMobile = aspect < 0.8 || vw < 640;

  const fov = isMobile ? 40 : 34;
  camera.fov = fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  sd = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));

  const maxDpr = isMobile ? 1.75 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(vw, vh, false);

  scrollTrack.style.height = `${vh + (CUES.length - 1) * vh * 1.1}px`;
  measureSlots(heroSlot, nightSlot, vw, vh, getMaxScroll());
}

handleResize();
window.addEventListener("resize", handleResize);

// ---------------------------------------------------------------------------
// 6. Colorway & Ink Wipe State
// ---------------------------------------------------------------------------
function updateColorUI(colorId) {
  const cw = COLORWAYS[colorId];
  heroColorLabel.textContent = cw.name;
  nightColorLabel.textContent = cw.name;

  document.querySelectorAll(".swatch").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.color === colorId);
  });
  document.querySelectorAll(".ink-pill").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.ink === colorId);
  });
}
updateColorUI("washi");

const inkState = {
  fromId: "washi",
  activeId: "washi",
  progress: 1.0,
  animating: false,
  wipeDir: new THREE.Vector3(-1, 0.35, 0).normalize(),
};

const _towardCam = new THREE.Vector3();
const _invQuat = new THREE.Quaternion();

function triggerInkWipe(colorId) {
  const next = COLORWAYS[colorId];
  if (!next || colorId === inkState.activeId) return;

  inkState.fromId = inkState.activeId;
  inkState.activeId = colorId;
  inkState.progress = 0.0;
  inkState.animating = true;

  // wipeDir = normalize((-1, 0.35, 0) + 0.25 * toward-camera) in ball space
  _towardCam.set(0, 0, 1);
  _invQuat.copy(ball.spinGroup.quaternion).invert();
  _towardCam.applyQuaternion(_invQuat);
  inkState.wipeDir
    .set(-1, 0.35, 0)
    .addScaledVector(_towardCam, 0.25)
    .normalize();

  audio.play("spray");
  updateColorUI(colorId);
  if (currentChapterIndex === 4) {
    setGiantWord(next.name);
  }
}

document.querySelectorAll(".swatch").forEach((btn) => {
  btn.addEventListener("click", () => triggerInkWipe(btn.dataset.color));
});
document.querySelectorAll(".ink-pill").forEach((btn) => {
  btn.addEventListener("click", () => triggerInkWipe(btn.dataset.ink));
});

// ---------------------------------------------------------------------------
// 7. Bag, See It Built, & Notify Form
// ---------------------------------------------------------------------------
let bagCount = 0;
let toastTimer = null;

function showToast(msg) {
  demoToast.textContent = msg;
  demoToast.hidden = false;
  demoToast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    demoToast.classList.remove("is-visible");
    setTimeout(() => {
      demoToast.hidden = true;
    }, 250);
  }, 2600);
}

const bagBtnEl = document.getElementById("bag-btn");
function addToBag() {
  bagCount += 1;
  bagCountEl.textContent = String(bagCount);
  bagBtnEl.classList.remove("is-bump");
  void bagBtnEl.offsetWidth;
  bagBtnEl.classList.add("is-bump");

  const cw = COLORWAYS[inkState.activeId].name;
  audio.play("pop");
  showToast(`${CONTENT.productCard.name} - ${cw} - $89`);
}

document.getElementById("hero-add-btn").addEventListener("click", addToBag);
document.getElementById("finale-add-btn").addEventListener("click", addToBag);
document.getElementById("bag-btn").addEventListener("click", () => {
  showToast(
    bagCount === 0
      ? `Bag is empty. ${CONTENT.meta.demoNotice}`
      : `${bagCount} × ${CONTENT.productCard.name} in bag. ${CONTENT.meta.demoNotice}`,
  );
});

document.getElementById("see-built-btn").addEventListener("click", () => {
  document
    .getElementById("chapter-built")
    .scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth" });
});

document.getElementById("notify-form").addEventListener("submit", (e) => {
  e.preventDefault();
  document.getElementById("notify-status").hidden = false;
  e.target.reset();
});

// ---------------------------------------------------------------------------
// 8. Stage 7 Bounce Physics (Constants, Grab & Throw, Squash, Apex, Dust)
// ---------------------------------------------------------------------------
const bounceApexVal = document.getElementById('bounce-apex-val');
const bounceBgWord = document.getElementById('bounce-bg-word');
const legalBandMarker = document.getElementById('legal-band-marker');

function getBounceConstants() {
  const distRef = BALL_RADIUS / (0.19 * sd);
  const uHorizon = isMobile ? -0.18 : -0.6;
  const floorY = uHorizon * sd * distRef;
  const topFrac = isMobile ? 0.6 : 0.72;
  const k = (topFrac * sd * distRef - floorY - BALL_RADIUS) / 1.8;
  const g = (3.6 * k) / 1.5625;
  return { distRef, floorY, k, g };
}

const bounce = {
  y: 0,
  v: 0,
  count: 0,
  restitution: 0.85,
  initialized: false,
  apex: 1.3,
};

const sqSpring = new Spring(0);

function updateApexUI(apexMeters) {
  bounce.apex = apexMeters;
  const formatted = apexMeters.toFixed(2);
  bounceApexVal.textContent = `${formatted} m`;
  bounceBgWord.textContent = formatted;
  telHeight.textContent = `${formatted} m`;
  if (currentChapterIndex === 3) {
    setGiantWord(formatted);
  }

  // Legal band 1.20 to 1.40 m centered in [1.00 .. 1.60 m]
  const pct = THREE.MathUtils.clamp(((apexMeters - 1.0) / 0.6) * 100, 4, 96);
  legalBandMarker.style.left = `${pct.toFixed(1)}%`;
}

function dropFrom180() {
  const { floorY, k } = getBounceConstants();
  bounce.y = floorY + BALL_RADIUS + 1.8 * k;
  bounce.v = 0;
  bounce.initialized = true;
}

document
  .getElementById('btn-drop-ball')
  .addEventListener('click', () => dropFrom180());

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

// Stage 4 & 7: Drag-to-spin, Grab & Throw, Tap Kick & Custom Cursor
const angularVel = new THREE.Vector3(0, 0.22, 0);
const wAxis = new THREE.Vector3();
const dragState = {
  active: false,
  startX: 0,
  startY: 0,
  startTime: 0,
  lastX: 0,
  lastY: 0,
  lastTime: 0,
  travel: 0,
};

const grabState = {
  active: false,
  samples: [],
};

const tapKick = {
  y: 0,
  vy: 0,
  cardHop: 0,
};

const cursorSpringX = new Spring(window.innerWidth * 0.5);
const cursorSpringY = new Spring(window.innerHeight * 0.5);
let cursorTargetX = window.innerWidth * 0.5;
let cursorTargetY = window.innerHeight * 0.5;
let pointerNearBall = false;

window.addEventListener('pointerdown', (e) => {
  pointerNDC.x = (e.clientX / vw) * 2 - 1;
  pointerNDC.y = -(e.clientY / vh) * 2 + 1;
  cursorTargetX = e.clientX;
  cursorTargetY = e.clientY;

  if (e.target.closest('button, a, input, .swatch, .ink-pill')) return;

  const now = performance.now();

  // Stage 7: Grab & Throw within 1.5R of ball in act 3
  if (currentChapterIndex === 3) {
    raycaster.setFromCamera(pointerNDC, camera);
    const distToCenter = raycaster.ray.distanceToPoint(ball.root.position);
    if (distToCenter <= BALL_RADIUS * 1.5) {
      grabState.active = true;
      grabState.samples = [{ t: now, y: bounce.y }];
      bounce.v = 0;
      return;
    }
  }

  dragState.active = true;
  dragState.startX = e.clientX;
  dragState.startY = e.clientY;
  dragState.startTime = now;
  dragState.lastX = e.clientX;
  dragState.lastY = e.clientY;
  dragState.lastTime = now;
  dragState.travel = 0;
});

window.addEventListener('pointermove', (e) => {
  pointerNDC.x = (e.clientX / vw) * 2 - 1;
  pointerNDC.y = -(e.clientY / vh) * 2 + 1;
  cursorTargetX = e.clientX;
  cursorTargetY = e.clientY;

  const now = performance.now();

  if (grabState.active) {
    const { floorY, k } = getBounceConstants();
    const worldY = pointerNDC.y * sd * Math.abs(ball.root.position.z);
    bounce.y = THREE.MathUtils.clamp(
      worldY,
      floorY + BALL_RADIUS,
      floorY + BALL_RADIUS + 2.6 * k
    );
    grabState.samples.push({ t: now, y: bounce.y });
    if (grabState.samples.length > 6) grabState.samples.shift();
    return;
  }

  if (dragState.active) {
    const dtMove = Math.max(0.004, (now - dragState.lastTime) / 1000);
    const dx = e.clientX - dragState.lastX;
    const dy = e.clientY - dragState.lastY;
    dragState.travel += Math.hypot(dx, dy);
    angularVel.set((dy / dtMove) * 0.006, (dx / dtMove) * 0.006, 0);
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    dragState.lastTime = now;
  }
});

window.addEventListener('pointerup', () => {
  if (grabState.active) {
    grabState.active = false;
    const samples = grabState.samples;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dtSpan = Math.max(0.016, (last.t - first.t) / 1000);
      const slope = THREE.MathUtils.clamp((last.y - first.y) / dtSpan, -3, 3);
      bounce.v = slope * 0.5;

      // Effective drop height includes v^2 / (2g)
      const { floorY, k, g } = getBounceConstants();
      const effHeight =
        (bounce.y - floorY - BALL_RADIUS + (bounce.v * bounce.v) / (2 * g)) / k;
      if (bounce.v > 0.05) {
        updateApexUI(effHeight);
      }
    }
    return;
  }

  if (!dragState.active) return;
  dragState.active = false;
  const elapsed = performance.now() - dragState.startTime;

  // Tap kick (< 6px travel, < 300ms) while card is visible (act 0 or 6)
  if (dragState.travel < 6 && elapsed < 300) {
    if (currentChapterIndex === 0 || currentChapterIndex === 6) {
      tapKick.vy = 0.62;
      tapKick.cardHop = 12;
      angularVel.y += 4.5;
    }
  }
});

// ---------------------------------------------------------------------------
// 9. Stage 6 Callouts (4 HTML Labels + Inline SVG Lines & Circles)
// ---------------------------------------------------------------------------
const calloutSvg = document.getElementById('callout-svg');
const SVG_NS = 'http://www.w3.org/2000/svg';

const calloutItems = CONTENT.chapters.built.callouts.map((c) => {
  const el = document.createElement('div');
  el.className = 'callout';
  el.innerHTML = `<span class="callout__text"><strong>${c.title}</strong><small>${c.sub}</small></span>`;
  calloutLayer.appendChild(el);

  const line = document.createElementNS(SVG_NS, 'line');
  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('r', '4');
  calloutSvg.appendChild(line);
  calloutSvg.appendChild(dot);

  return { el, line, dot, ax: 0, ay: 0 };
});

const anchorVec = new THREE.Vector3();
function projectAnchor(obj, localX, localY, localZ) {
  anchorVec.set(localX, localY, localZ);
  obj.localToWorld(anchorVec);
  anchorVec.project(camera);
  return {
    x: (anchorVec.x * 0.5 + 0.5) * vw,
    y: (-anchorVec.y * 0.5 + 0.5) * vh,
  };
}

function updateExplodeCallouts(explodeD) {
  const ease = (v) => {
    const c = THREE.MathUtils.clamp(v, 0, 1);
    return c * c * (3 - 2 * c);
  };
  const opacity = ease(explodeD * 1.4 - 0.2);

  if (opacity < 0.002) {
    calloutLayer.style.opacity = '0';
    calloutLayer.style.visibility = 'hidden';
    return;
  }
  calloutLayer.style.visibility = 'visible';
  calloutLayer.style.opacity = String(opacity);

  ball.root.updateMatrixWorld(true);

  const p4Dir = ball.panels[4].userData.dir;
  const anchors = [
    projectAnchor(
      ball.panels[4],
      p4Dir.x * BALL_RADIUS,
      p4Dir.y * BALL_RADIUS,
      p4Dir.z * BALL_RADIUS
    ),
    projectAnchor(ball.channelGroup, 0, BALL_RADIUS, 0),
    projectAnchor(ball.carcassTop, 0.04, BALL_RADIUS * 0.55, 0.02),
    projectAnchor(ball.bladderMesh, -0.03, 0, 0.04),
  ];

  for (let i = 0; i < 4; i++) {
    calloutItems[i].ax = anchors[i].x;
    calloutItems[i].ay = anchors[i].y;
  }

  const labelW = 170;
  if (vw < 640) {
    // Mobile: two columns sorted within column
    const leftCol = calloutItems.filter((it) => it.ax < vw * 0.5).sort((a, b) => a.ay - b.ay);
    const rightCol = calloutItems.filter((it) => it.ax >= vw * 0.5).sort((a, b) => a.ay - b.ay);
    const pitch = 46;
    const placeCol = (col, lx) => {
      col.forEach((item, idx) => {
        const ly = THREE.MathUtils.clamp(item.ay, 70, vh - 120) + idx * pitch - ((col.length - 1) * pitch) * 0.5;
        const cy = THREE.MathUtils.clamp(ly, 64, vh - 56);
        item.el.style.transform = `translate3d(${lx.toFixed(1)}px, ${(cy - 20).toFixed(1)}px, 0)`;
        const edgeX = lx < item.ax ? lx + labelW : lx;
        item.line.setAttribute('x1', item.ax.toFixed(1));
        item.line.setAttribute('y1', item.ay.toFixed(1));
        item.line.setAttribute('x2', edgeX.toFixed(1));
        item.line.setAttribute('y2', cy.toFixed(1));
        item.dot.setAttribute('cx', item.ax.toFixed(1));
        item.dot.setAttribute('cy', item.ay.toFixed(1));
      });
    };
    placeCol(leftCol, 12);
    placeCol(rightCol, vw - labelW - 12);
  } else {
    // Desktop: sort all 4 by screen Y and stack with fixed pitch
    const sorted = [...calloutItems].sort((a, b) => a.ay - b.ay);
    const pitch = 56;
    const startY = Math.max(85, Math.min(vh - 280, sorted[0].ay - 20));
    const lx = Math.min(vw - labelW - 28, vw * 0.72);
    sorted.forEach((item, idx) => {
      const ly = startY + idx * pitch;
      item.el.style.transform = `translate3d(${lx.toFixed(1)}px, ${(ly - 20).toFixed(1)}px, 0)`;
      item.line.setAttribute('x1', item.ax.toFixed(1));
      item.line.setAttribute('y1', item.ay.toFixed(1));
      item.line.setAttribute('x2', lx.toFixed(1));
      item.line.setAttribute('y2', ly.toFixed(1));
      item.dot.setAttribute('cx', item.ax.toFixed(1));
      item.dot.setAttribute('cy', item.ay.toFixed(1));
    });
  }
}

// ---------------------------------------------------------------------------
// 10. Frame-the-Object Director & Render Loop
// ---------------------------------------------------------------------------
const navLinks = Array.from(document.querySelectorAll('#chrome-nav a'));
let currentChapterIndex = 0;

const spinQuat = new THREE.Quaternion();
const deltaSpinQuat = new THREE.Quaternion();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const explodeSpring = new Spring(0);
let prevExplodeD = 0;

// Stage 9: Giant Ghost Word, Background Layers & Floor Line
const bgDay = document.querySelector('.bg__layer--day');
const bgStudio = document.querySelector('.bg__layer--studio');
const bgNight = document.querySelector('.bg__layer--night');
const floorLineEl = document.getElementById('floor-line');
const giantEl = document.getElementById('giant');
let currentGiantText = '';
let giantOutTimer = null;

function setGiantWord(text) {
  if (text === currentGiantText) return;
  currentGiantText = text;
  clearTimeout(giantOutTimer);

  const prevWord = giantEl.querySelector('.giant__word');
  if (prevWord) {
    prevWord.classList.remove('is-in');
    prevWord.classList.add('is-out');
    giantOutTimer = setTimeout(() => prevWord.remove(), 900);
  }

  if (!text) return;
  const word = document.createElement('div');
  word.className = 'giant__word';
  Array.from(text).forEach((ch, idx) => {
    const span = document.createElement('span');
    span.className = 'giant__char';
    span.style.setProperty('--i', String(idx));
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    word.appendChild(span);
  });
  giantEl.appendChild(word);
  requestAnimationFrame(() => word.classList.add('is-in'));
}

// Audio hooks
function onExplodePuff() {
  audio.play('whoosh', 1);
}
function onPanelClack() {
  audio.play('clack');
}

const effectLive = {
  spec: 0,
  bounceMix: 0,
};

const rakeSpring = new Spring(0);
const lightXSpring = new Spring(0);
const lightYSpring = new Spring(0);
const rpmProjVec = new THREE.Vector3();

let lastTime = performance.now();
let initialized = false;
let hasAutoWiped = false;

function stepFrame(dt, clockTime) {

  const dir = evaluateDirector({
    scrollY: window.scrollY,
    maxScroll: getMaxScroll(),
    dt,
    isMobile,
    sd,
    aspect,
    ballRadius: BALL_RADIUS,
    spring: scrollSpring,
  });

  currentChapterIndex = dir.act;

  if (dir.actChanged) {
    navLinks.forEach((a) => {
      a.classList.toggle("is-active", Number(a.dataset.act) === dir.act);
    });
    if (dir.act === 3) {
      dropFrom180();
    }
    if (dir.act === 4 && !hasAutoWiped && inkState.activeId === "washi") {
      hasAutoWiped = true;
      triggerInkWipe("kaki");
    }
    if (dir.act === 6) {
      audio.play("lightsOn");
    }

    // Stage 9: Giant ghost word per act
    if (dir.act === 3) {
      setGiantWord(bounce.apex.toFixed(2));
    } else if (dir.act === 4) {
      setGiantWord(COLORWAYS[inkState.activeId].name);
    } else {
      setGiantWord(CONTENT.giantWords[dir.act] || "");
    }
  }

  // Stage 6: Explode spring (0.9 / 0.95) toward slider value
  const sliderExplode = Number(explodeSlider.value) / 100;
  const explodeD = explodeSpring.to(dir.act === 2 ? sliderExplode : 0, dt, 0.9, 0.95);
  if (prevExplodeD <= 0.04 && explodeD > 0.04) {
    onExplodePuff();
  }
  prevExplodeD = explodeD;

  const targetSpec = dir.act === 5 ? 1.0 : 0;
  const targetBounceMix = dir.isBounce ? 1.0 : 0;

  const damp = initialized ? 1 - Math.exp(-10 * dt) : 1;
  initialized = true;

  effectLive.spec = THREE.MathUtils.lerp(effectLive.spec, targetSpec, damp);
  effectLive.bounceMix = THREE.MathUtils.lerp(
    effectLive.bounceMix,
    targetBounceMix,
    damp,
  );

  // Stage 7: 4-substep bounce physics + apex + squash + dust
  const { floorY, k, g } = getBounceConstants();
  if (!bounce.initialized) {
    bounce.y = floorY + BALL_RADIUS + 1.8 * k;
    bounce.initialized = true;
  }

  let bounceOffsetY = 0;
  if (effectLive.bounceMix > 0.05 && !PARAM_STILL) {
    if (!grabState.active) {
      const subDt = dt / 4;
      for (let s = 0; s < 4; s++) {
        const prevV = bounce.v;
        bounce.v -= g * subDt;
        bounce.y += bounce.v * subDt;

        // Apex detection when rising velocity crosses 0
        if (prevV > 0 && bounce.v <= 0) {
          const apex = (bounce.y - floorY - BALL_RADIUS) / k;
          if (apex > 0.05) {
            updateApexUI(apex);
          }
        }

        // Floor collision at floorY + R with restitution 0.85
        if (bounce.y <= floorY + BALL_RADIUS) {
          const impact = Math.abs(bounce.v);
          bounce.y = floorY + BALL_RADIUS;
          bounce.v = -bounce.v * bounce.restitution;

          if (impact > 0.06) {
            bounce.count += 1;
            telCount.textContent = String(bounce.count);
            sqSpring.velocity += Math.min(3.2, impact * 2.2);
            audio.play("bounce", Math.min(1.5, impact * 1.4));
            dustPool.emit(
              dir.x,
              floorY,
              dir.z,
              Math.min(1.6, impact * 1.4)
            );
          } else if (Math.abs(bounce.v) < 0.03) {
            bounce.v = 0;
          }
        }
      }
    }

    telVel.textContent = `${Math.abs(bounce.v / k).toFixed(2)} m/s`;
    bounceOffsetY = (bounce.y - dir.y) * effectLive.bounceMix;
  }

  // Stage 4: Card tap-kick physics (gravity 3.2, restitution 0.42) + card hop
  if (tapKick.y > 0 || Math.abs(tapKick.vy) > 0.001) {
    tapKick.vy -= 3.2 * dt;
    tapKick.y += tapKick.vy * dt;
    if (tapKick.y <= 0) {
      tapKick.y = 0;
      if (Math.abs(tapKick.vy) > 0.06) {
        tapKick.vy = -tapKick.vy * 0.42;
      } else {
        tapKick.vy = 0;
      }
    }
  }
  tapKick.cardHop *= Math.exp(-dt * 14);
  if (heroCard) {
    heroCard.style.marginTop =
      dir.act === 0 && tapKick.cardHop > 0.05
        ? `${(-tapKick.cardHop).toFixed(2)}px`
        : "";
  }
  if (nightCard) {
    nightCard.style.marginTop =
      dir.act === 6 && tapKick.cardHop > 0.05
        ? `${(-tapKick.cardHop).toFixed(2)}px`
        : "";
  }

  // Apply Frame-the-Object position + bounce / tapKick offsets
  ball.root.position.set(
    dir.x,
    dir.y + bounceOffsetY + tapKick.y * 0.08,
    dir.z,
  );

  // Stage 4: Angular velocity decay & spinQuat premultiplication
  const cueSpin = dir.spinRate;
  if (!dragState.active) {
    angularVel.y = THREE.MathUtils.lerp(
      angularVel.y,
      cueSpin,
      1 - Math.exp(-dt * 1.2),
    );
    angularVel.x = THREE.MathUtils.lerp(
      angularVel.x,
      0,
      1 - Math.exp(-dt * 1.6),
    );
    angularVel.z *= Math.exp(-dt * 2);
  }

  const wMag = angularVel.length();
  if (!STATIC_MODE && wMag > 1e-5) {
    wAxis.copy(angularVel).divideScalar(wMag);
    deltaSpinQuat.setFromAxisAngle(wAxis, wMag * dt);
    spinQuat.premultiply(deltaSpinQuat);
  }
  ball.spinGroup.quaternion.copy(dir.baseQuat).multiply(spinQuat);

  // Stage 4: RPM badge (> 25 RPM) at ball's projected edge
  const rpm = (wMag * 60) / (Math.PI * 2);
  if (rpm > 25) {
    rpmProjVec.set(
      ball.root.position.x + BALL_RADIUS * 1.05,
      ball.root.position.y + BALL_RADIUS * 0.45,
      ball.root.position.z,
    );
    rpmProjVec.project(camera);
    const rx = THREE.MathUtils.clamp(
      (rpmProjVec.x * 0.5 + 0.5) * vw,
      16,
      vw - 92,
    );
    const ry = THREE.MathUtils.clamp(
      (-rpmProjVec.y * 0.5 + 0.5) * vh,
      56,
      vh - 40,
    );
    rpmBadge.hidden = false;
    rpmBadge.textContent = `${Math.round(rpm)} RPM`;
    rpmBadge.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
  } else {
    rpmBadge.hidden = true;
  }

  // Stage 4: Custom cursor (6/0.9 spring, elementFromPoint, verb per chapter)
  const cx = cursorSpringX.to(cursorTargetX, dt, 6, 0.9);
  const cy = cursorSpringY.to(cursorTargetY, dt, 6, 0.9);
  if (customCursor) {
    customCursor.style.transform = `translate3d(${(cx - 5).toFixed(1)}px, ${(cy - 5).toFixed(1)}px, 0)`;
    const hovered = document.elementFromPoint(cursorTargetX, cursorTargetY);
    const overControl =
      hovered && hovered.closest("a, button, input, .swatch, .ink-pill");
    customCursor.classList.toggle("is-link", Boolean(overControl));

    // Check pointer proximity to ball for "Grab" in act 3
    rpmProjVec.copy(ball.root.position).project(camera);
    const bx = (rpmProjVec.x * 0.5 + 0.5) * vw;
    const by = (-rpmProjVec.y * 0.5 + 0.5) * vh;
    pointerNearBall =
      Math.hypot(cursorTargetX - bx, cursorTargetY - by) <
      Math.min(vw, vh) * 0.18;

    let verb = dragState.active ? "Turn" : "Spin";
    if (dir.act === 1) verb = "Light";
    else if (dir.act === 2) verb = "Turn";
    else if (dir.act === 3 && pointerNearBall) verb = "Grab";
    cursorVerb.textContent = verb;
  }

  // Stage 7: Squash spring (4.2 / 0.32) -> scale (1+x*0.5, 1-x, 1+x*0.5)
  const sq = THREE.MathUtils.clamp(sqSpring.to(0, dt, 4.2, 0.32), -0.22, 0.28);
  ball.spinGroup.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);

  ball.setExplode(explodeD, dt, onPanelClack);
  ball.updateRootMatrices();
  ball.setSpecRing(
    effectLive.spec,
    PARAM_STILL ? 0 : clockTime,
    dir.nightMix > 0.5,
  );

  // Dust update
  dustPool.update(dt);

  ball.shadowMesh.position.set(
    dir.x,
    floorY,
    dir.z,
  );
  const hAbove = Math.max(0, (bounce.y - floorY - BALL_RADIUS) / Math.max(0.01, k));
  const shadowScale = BALL_RADIUS * 2.1 * (1 + hAbove * 2.5);
  ball.shadowMesh.scale.setScalar(shadowScale);
  ball.shadowMat.opacity = (0.9 / (1 + hAbove * 9)) * effectLive.bounceMix;
  // Stage 5: SKIN chapter pointer-as-rake-light
  const rake = rakeSpring.to(dir.act === 1 ? 1 : 0, dt, 0.8, 1.0);
  const lx = lightXSpring.to(dir.act === 1 ? pointerNDC.x : 0, dt, 1.4, 1.0);
  const ly = lightYSpring.to(dir.act === 1 ? pointerNDC.y : 0, dt, 1.4, 1.0);

  rakeLight.position.set(lx * 1.4 + 0.2, ly * 1.2 + 0.15, 0.32);
  rakeLight.intensity = rake * 3.6;

  const baseKey = THREE.MathUtils.lerp(2.2, 1.65, dir.nightMix);
  keyLight.intensity = baseKey * (1 - rake * 0.75);
  fillLight.intensity = 0.55 * (1 - rake * 0.6);
  scene.environmentIntensity = 0.55 * (1 - rake * 0.55);
  rimLight.intensity = THREE.MathUtils.lerp(1.4, 2.25, dir.nightMix);
  ball.panelMaterial.userData.inkUniforms.uPebble.value = 0.55 + rake * 0.45;

  setCachedVar("--night-mix", dir.nightMix.toFixed(3));
  document.body.classList.toggle("is-night", dir.nightMix > 0.48);

  // Stage 9: Parallax --sx / --sy & --gx, .bg swap, .floor-line, & uClip plane
  rpmProjVec.copy(ball.root.position).project(camera);
  const sxPct = THREE.MathUtils.clamp((rpmProjVec.x * 0.5 + 0.5) * 100, 0, 100);
  const syPct = THREE.MathUtils.clamp((-rpmProjVec.y * 0.5 + 0.5) * 100, 0, 100);
  setCachedVar("--sx", `${sxPct.toFixed(1)}%`);
  setCachedVar("--sy", `${syPct.toFixed(1)}%`);
  setCachedVar("--gx", `${(-lx * 14).toFixed(1)}px`);

  const activeBg = CUES[dir.act].bg || (dir.nightMix > 0.5 ? "night" : "studio");
  bgDay.classList.toggle("is-active", activeBg === "day");
  bgStudio.classList.toggle("is-active", activeBg === "studio");
  bgNight.classList.toggle("is-active", activeBg === "night");

  const uHorizon = isMobile ? -0.18 : -0.6;
  floorLineEl.style.top = `${(((1 - uHorizon) / 2) * 100).toFixed(2)}%`;
  floorLineEl.classList.toggle("is-visible", dir.act === 3);

  // Keep slot coordinates locked to the live card slot while docked (act 0 or 6)
  if (dir.act === 0 || dir.act === 6) {
    measureSlots(heroSlot, nightSlot, vw, vh);
  }

  // Keep full ball unclipped
  ball.setClipPlane(0, 1, 0, 100.0);

  // Stage 8: 1.6s ink wipe + 3/s rubber colour lerp
  if (inkState.animating) {
    inkState.progress += dt / 1.6;
    if (inkState.progress >= 1.0) {
      inkState.progress = 1.0;
      inkState.animating = false;
    }
  }
  const fromCw = COLORWAYS[inkState.fromId];
  const toCw = COLORWAYS[inkState.activeId];
  ball.setInkWipe(fromCw, toCw, inkState.progress, inkState.wipeDir);

  const rubLerp = 1 - Math.exp(-3 * dt);
  const tr = toCw.rubber;
  ball.channelMat.color.r = THREE.MathUtils.lerp(ball.channelMat.color.r, tr[0], rubLerp);
  ball.channelMat.color.g = THREE.MathUtils.lerp(ball.channelMat.color.g, tr[1], rubLerp);
  ball.channelMat.color.b = THREE.MathUtils.lerp(ball.channelMat.color.b, tr[2], rubLerp);

  // Stage 10: Continuous Web Audio beds & crickets
  audio.updateBeds(dt, { rpm, nightMix: dir.nightMix, act: dir.act });

  updateExplodeCallouts(explodeD);

  if (PARAM_DEBUG) {
    setCachedText(
      debugHud,
      `act=${dir.act} sm=${dir.smoothed.toFixed(2)} f=${dir.f.toFixed(2)} ` +
        `rpm=${Math.round(rpm)} rake=${rake.toFixed(2)} ` +
        `y=${Math.round(window.scrollY)}/${document.documentElement.scrollHeight}`,
    );
  }

  renderer.render(scene, camera);
  if (!firstFrameLogged) {
    firstFrameLogged = true;
    console.log(
      "[hazumi] first frame",
      ball.root.position.toArray().map((n) => Number(n.toFixed(3))),
    );
  }
}

let firstFrameLogged = false;
let simClock = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  simClock += dt;
  stepFrame(dt, STATIC_MODE ? 0 : simClock);
}

if (PARAM_DEBUG) {
  window.hazumi = {
    run(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const fixedDt = 1 / 60;
      for (let s = 0; s < steps; s++) {
        simClock += fixedDt;
        stepFrame(fixedDt, STATIC_MODE ? 0 : simClock);
      }
      return {
        act: currentChapterIndex,
        pos: ball.root.position.toArray(),
        apex: bounce.apex,
      };
    },
  };
}

requestAnimationFrame(animate);
