import * as THREE from 'three';

export const CUES = [
  {
    id: 'HERO',
    slot: true,
    bg: 'day',
    x: 0.35,
    y: 0.0,
    f: 0.34,
    rot: [-0.45, 0.5, 0.12],
    spin: 0.22,
  },
  {
    id: 'SKIN',
    x: 0.84,
    y: -0.08,
    f: 1.45,
    mobile: { x: 0.3, y: 0.58, f: 0.9 },
    rot: [-0.2, 0.9, 0.3],
    spin: 0.05,
    bg: 'studio',
  },
  {
    id: 'BUILT',
    x: 0.22,
    y: 0,
    f: 0.19,
    mobile: { x: 0, y: 0.36, f: 0.19 },
    rot: [-0.38, 0.62, 0.05],
    spin: 0.14,
    bg: 'studio',
  },
  {
    id: 'BOUNCE',
    x: 0.3,
    y: -0.12,
    f: 0.19,
    mobile: { x: 0, y: 0.15, f: 0.19 },
    rot: [-0.3, 0.3, 0],
    spin: 0.4,
    bounce: true,
  },
  {
    id: 'COLOURS',
    x: 0.3,
    y: 0.02,
    f: 0.4,
    mobile: { x: 0, y: 0.3, f: 0.6 },
    rot: [-0.3, 0.35, 0.05],
    spin: 0.3,
  },
  {
    id: 'SPECS',
    x: 0.28,
    y: 0.02,
    f: 0.36,
    mobile: { x: 0, y: 0.34, f: 0.54 },
    rot: [-0.2, 0, 0],
    spin: 0.25,
  },
  {
    id: 'FINALE',
    slot: true,
    bg: 'night',
    x: 0.35,
    y: 0.0,
    f: 0.34,
    rot: [-0.45, 0.5, 0.12],
    spin: 0.22,
  },
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOutQuint(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5
    ? 16 * t * t * t * t * t
    : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

/**
 * Measures the circular slot elements at their resting cue scroll positions
 * (scrollY = 0 for cue 0, scrollY = maxScroll for cue 6) so slot NDC & diameter
 * fraction stay rock-solid during scroll.
 */
export function measureSlots(heroSlotEl, nightSlotEl, vw, vh) {
  if (heroSlotEl) {
    const r0 = heroSlotEl.getBoundingClientRect();
    const viewCenterY0 = r0.top + r0.height * 0.5;
    CUES[0].x = ((r0.left + r0.width * 0.5) / vw) * 2 - 1;
    CUES[0].y = -((viewCenterY0 / vh) * 2 - 1);
    CUES[0].f = Math.max(0.08, Math.min(r0.width, r0.height) / vh);
  }

  if (nightSlotEl) {
    const r6 = nightSlotEl.getBoundingClientRect();
    const viewCenterY6 = r6.top + r6.height * 0.5;
    CUES[6].x = ((r6.left + r6.width * 0.5) / vw) * 2 - 1;
    CUES[6].y = -((viewCenterY6 / vh) * 2 - 1);
    CUES[6].f = Math.max(0.08, Math.min(r6.width, r6.height) / vh);
  }
}

function getCueFraming(cue, isMobile) {
  if (isMobile && cue.mobile) {
    return cue.mobile;
  }
  return { x: cue.x, y: cue.y, f: cue.f };
}

const _eA = new THREE.Euler();
const _eB = new THREE.Euler();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();

let latchedAct = 0;

export function resetLatchedAct(act = 0) {
  latchedAct = act;
}

export function evaluateDirector({
  scrollY,
  maxScroll,
  dt,
  isMobile,
  sd,
  aspect,
  ballRadius,
  spring,
}) {
  const count = CUES.length;
  const scrollProgress = maxScroll > 0 ? clamp(scrollY / maxScroll, 0, 1) : 0;
  const u = scrollProgress * (count - 1);
  const base = Math.min(count - 2, Math.floor(u));
  const frac = u - base;
  const stepped =
    scrollProgress >= 1
      ? count - 1
      : base + easeInOutQuint(clamp((frac - 0.2) / 0.6, 0, 1));

  const smoothed = spring.to(stepped, dt, 1.3, 1.0);

  // Latched act: round(smoothed) only when |smoothed - round| < 0.3
  const rounded = clamp(Math.round(smoothed), 0, count - 1);
  let actChanged = false;
  if (Math.abs(smoothed - rounded) < 0.3 && rounded !== latchedAct) {
    latchedAct = rounded;
    actChanged = true;
  }

  // Blend indices r, i and mix a
  const r = clamp(Math.floor(smoothed), 0, count - 2);
  const i = r + 1;
  const a = clamp(smoothed - r, 0, 1);

  const fR = getCueFraming(CUES[r], isMobile);
  const fI = getCueFraming(CUES[i], isMobile);

  const f = Math.exp(lerp(Math.log(fR.f), Math.log(fI.f), a));
  const x = lerp(fR.x, fI.x, a);
  let y = lerp(fR.y, fI.y, a);

  // Gentle y-path arc between cue 0->1 and 5->6 without pushing ball offscreen
  if (r === 0) {
    y += Math.sin(Math.PI * a) * 0.08;
  } else if (r === 5) {
    y += Math.sin(Math.PI * a) * 0.14;
  }

  const dist = ballRadius / (f * sd);
  const posX = x * sd * aspect * dist;
  const posY = y * sd * dist;
  const posZ = -dist;

  // Base orientation slerp
  _eA.set(CUES[r].rot[0], CUES[r].rot[1], CUES[r].rot[2], 'XYZ');
  _eB.set(CUES[i].rot[0], CUES[i].rot[1], CUES[i].rot[2], 'XYZ');
  _qA.setFromEuler(_eA);
  _qB.setFromEuler(_eB);
  _qOut.copy(_qA).slerp(_qB, a);

  const spinRate = lerp(CUES[r].spin, CUES[i].spin, a);
  const nightMix = r === 5 ? a : r >= 6 ? 1 : 0;

  return {
    x: posX,
    y: posY,
    z: posZ,
    f,
    r,
    i,
    a,
    stepped,
    smoothed,
    act: latchedAct,
    actChanged,
    baseQuat: _qOut,
    spinRate,
    nightMix,
    isBounce: latchedAct === 3,
  };
}
