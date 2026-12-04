import * as THREE from 'three';
import { createBasketballTextures } from './textures.js';
import { Spring } from './spring.js';

export const BALL_RADIUS = 0.12;

export const COLORWAYS = {
  washi: {
    id: 'washi',
    name: 'Washi',
    hex: '#E8E2D4',
    label: 'WASHI',
    amt: 0,
    rubber: [0.2, 0.19, 0.17],
  },
  sumi: {
    id: 'sumi',
    name: 'Sumi',
    hex: '#232326',
    label: 'SUMI',
    amt: 1,
    rubber: [0.42, 0.4, 0.37],
  },
  kaki: {
    id: 'kaki',
    name: 'Kaki',
    hex: '#C4612F',
    label: 'KAKI',
    amt: 1,
    rubber: [0.12, 0.1, 0.09],
  },
};

function injectClipPlane(material, uClipUniform, keySuffix) {
  const prevCompile = material.onBeforeCompile;
  material.customProgramCacheKey = () => `hazumi-clip-${keySuffix}`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uClip = uClipUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClipViewPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvClipViewPos = (modelViewMatrix * vec4(transformed, 1.0)).xyz;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uClip;\nvarying vec3 vClipViewPos;')
      .replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif (dot(vClipViewPos, uClip.xyz) + uClip.w < 0.0) discard;'
      );
  };
}

const PANEL_METADATA = [
  { id: 0, label: '01 · UPPER RIGHT CUP', sub: 'THERMO-BONDED COMPOSITE' },
  { id: 1, label: '02 · UPPER LEFT CUP', sub: '1.4MM PEBBLE GRAIN' },
  { id: 2, label: '03 · UPPER FRONT RIB', sub: 'ARCHIVAL FOIL STAMP' },
  { id: 3, label: '04 · UPPER BACK RIB', sub: 'DEEP-CHANNEL SEAM' },
  { id: 4, label: '05 · LOWER RIGHT CUP', sub: 'SYMMETRIC BALANCE' },
  { id: 5, label: '06 · LOWER LEFT CUP', sub: 'WET-ASPHALT GRIP' },
  { id: 6, label: '07 · LOWER FRONT RIB', sub: '1.8MM RUBBER CHANNEL' },
  { id: 7, label: '08 · LOWER BACK RIB', sub: 'NYLON-WOUND CARCASS' },
];

/**
 * Classifies a unit-sphere point (x, y, z) into one of the 8 basketball panels
 * bounded by the 2 great circles (z=0, x=0) and 2 hoop arcs (|x|=0.52).
 */
function classifyPanel(x, _y, z) {
  const hemiZ = z >= 0 ? 0 : 4;
  const hemiX = x >= 0 ? 0 : 2;
  const cap = Math.abs(x) >= 0.52 ? 0 : 1;
  return hemiZ + hemiX + cap;
}

/**
 * Builds 8 separate BufferGeometries from a high-res sphere so they fit
 * seamlessly together at explode=0 and separate cleanly along panel normals.
 */
function buildEightPanelGeometries(radius) {
  const base = new THREE.SphereGeometry(radius, 96, 64);
  const nonIndexed = base.toNonIndexed();
  base.dispose();

  const posAttr = nonIndexed.getAttribute('position');
  const normAttr = nonIndexed.getAttribute('normal');
  const uvAttr = nonIndexed.getAttribute('uv');

  const buckets = Array.from({ length: 8 }, () => ({
    positions: [],
    normals: [],
    uvs: [],
    centroid: new THREE.Vector3(),
    triCount: 0,
  }));

  const triCount = posAttr.count / 3;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const center = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;

    vA.fromBufferAttribute(posAttr, i0);
    vB.fromBufferAttribute(posAttr, i1);
    vC.fromBufferAttribute(posAttr, i2);

    center.copy(vA).add(vB).add(vC).divideScalar(3).normalize();
    const pIdx = classifyPanel(center.x, center.y, center.z);
    const bucket = buckets[pIdx];

    bucket.centroid.add(center);
    bucket.triCount++;

    for (const idx of [i0, i1, i2]) {
      bucket.positions.push(
        posAttr.getX(idx),
        posAttr.getY(idx),
        posAttr.getZ(idx)
      );
      bucket.normals.push(
        normAttr.getX(idx),
        normAttr.getY(idx),
        normAttr.getZ(idx)
      );
      bucket.uvs.push(uvAttr.getX(idx), uvAttr.getY(idx));
    }
  }

  nonIndexed.dispose();

  return buckets.map((b, idx) => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(b.uvs, 2));

    geom.computeBoundingBox();
    const dir = geom.boundingBox.getCenter(new THREE.Vector3()).normalize();
    const tumbleAxis = new THREE.Vector3(
      Math.sin(idx * 2.17 + 0.5),
      Math.cos(idx * 1.73 + 1.1),
      Math.sin(idx * 3.11 + 2.3)
    ).normalize();
    return {
      geometry: geom,
      dir,
      tumbleAxis,
      meta: PANEL_METADATA[idx],
    };
  });
}

/**
 * Creates the MeshStandardMaterial with 3D Worley pebble grain + Stage 8 ink-wipe + Stage 9 uClip.
 */
function createInkWipeMaterial(textures, uClipUniform) {
  const uniforms = {
    uColorFrom: { value: new THREE.Color(0xe8e2d4) },
    uColorTo: { value: new THREE.Color(0xe8e2d4) },
    uTintAmtFrom: { value: 0 },
    uTintAmtTo: { value: 0 },
    uWipe: { value: 1.0 },
    uPebble: { value: 1.0 },
    uWipeDir: { value: new THREE.Vector3(-1, 0.35, 0).normalize() },
    uRootInv: { value: new THREE.Matrix4() },
    uRootRot: { value: new THREE.Matrix3() },
    uWipeProgress: { value: 1.0 },
    uWipeAngle: { value: 0.45 },
    uClip: uClipUniform,
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xe8e2d4,
    map: textures.detailMap,
    normalMap: textures.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  material.customProgramCacheKey = () => 'hazumi-leather-worley-v2';

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform mat4 uRootInv;
         varying vec3 vBallP;
         varying vec3 vClipViewPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vBallP = (uRootInv * modelMatrix * vec4(position, 1.0)).xyz;
         vClipViewPos = (modelViewMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uColorFrom;
         uniform vec3 uColorTo;
         uniform float uTintAmtFrom;
         uniform float uTintAmtTo;
         uniform float uWipe;
         uniform vec3 uWipeDir;
         uniform float uPebble;
         uniform mat3 uRootRot;
         uniform vec4 uClip;
         varying vec3 vBallP;
         varying vec3 vClipViewPos;

         vec3 hash33(vec3 p) {
           p = vec3(
             dot(p, vec3(127.1, 311.7, 74.7)),
             dot(p, vec3(269.5, 183.3, 246.1)),
             dot(p, vec3(113.5, 271.9, 124.6))
           );
           return fract(sin(p) * 43758.5453123);
         }

         void worleyPebble(vec3 pn, out float dome, out vec3 pebDir) {
           vec3 p = pn * 92.0;
           vec3 ip = floor(p);
           vec3 fp = fract(p);
           float f1 = 8.0;
           float f2 = 8.0;
           vec3 bestDiff = vec3(0.0);

           for (int k = -1; k <= 1; k++) {
             for (int j = -1; j <= 1; j++) {
               for (int i = -1; i <= 1; i++) {
                 vec3 g = vec3(float(i), float(j), float(k));
                 vec3 rnd = hash33(ip + g);
                 vec3 diff = g + (0.18 + 0.64 * rnd) - fp;
                 float d = length(diff);
                 if (d < f1) {
                   f2 = f1;
                   f1 = d;
                   bestDiff = diff;
                 } else if (d < f2) {
                   f2 = d;
                 }
               }
             }
           }

           float edgeGate = smoothstep(0.02, 0.16, f2 - f1);
           dome = smoothstep(0.46, 0.04, f1) * edgeGate;
           vec3 slope = -bestDiff;
           slope -= pn * dot(slope, pn);
           float sLen = length(slope);
           pebDir = sLen > 0.0001 ? slope / sLen : vec3(0.0);
         }`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
         if (dot(vClipViewPos, uClip.xyz) + uClip.w < 0.0) discard;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 pn = normalize(vBallP);
         float pebDome = 0.0;
         vec3 pebLocalDir = vec3(0.0);
         worleyPebble(pn, pebDome, pebLocalDir);

         float chd = min(abs(pn.z), min(abs(pn.x), abs(abs(pn.x) - 0.52) / 0.854));
         float chMask = smoothstep(0.034, 0.05, chd);

         float fw = fwidth(pn.x) + fwidth(pn.y) + fwidth(pn.z);
         float aaMask = 1.0 - smoothstep(0.014, 0.052, fw);

         float dome = pebDome * chMask * aaMask * uPebble;

         // Stage 8: Spherical ink wipe + wet edge + luminance-preserving tint
         float wa = acos(clamp(dot(pn, normalize(uWipeDir)), -1.0, 1.0)) / 3.14159265;
         float front = uWipe * 1.3 - 0.15;
         float mixWipe = smoothstep(front - 0.05, front + 0.05, wa);
         float isWiping = step(0.001, uWipe) * step(uWipe, 0.999);
         float wet = exp(-pow((wa - front) / 0.03, 2.0)) * isWiping;

         vec3 baseCol = diffuseColor.rgb * (0.84 + 0.16 * dome);
         float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
         vec3 tintedFrom = mix(baseCol, uColorFrom * (lum / 0.7), uTintAmtFrom);
         vec3 tintedTo = mix(baseCol, uColorTo * (lum / 0.7), uTintAmtTo);
         diffuseColor.rgb = mix(tintedTo, tintedFrom, mixWipe) * (1.0 - 0.35 * wet);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor *= (0.86 + 0.2 * dome) * (1.0 - 0.7 * wet);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         vec3 pebWorldN = uRootRot * pebLocalDir;
         vec3 pebViewN = (viewMatrix * vec4(pebWorldN, 0.0)).xyz;
         normal = normalize(normal + pebViewN * (dome * 2.1 * 0.24));`
      );
  };

  material.userData.inkUniforms = uniforms;
  return material;
}

/**
 * Builds the complete HAZUMI No.1 3D basketball rig.
 */
export function createBasketball() {
  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  root.add(spinGroup);

  const uClipUniform = { value: new THREE.Vector4(0, 1, 0, 100.0) };

  const textures = createBasketballTextures();
  const panelMaterial = createInkWipeMaterial(textures, uClipUniform);
  const panelDefs = buildEightPanelGeometries(BALL_RADIUS);

  const panels = panelDefs.map((def, idx) => {
    const mesh = new THREE.Mesh(def.geometry, panelMaterial);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData = {
      index: idx,
      dir: def.dir,
      tumbleAxis: def.tumbleAxis,
      spring: new Spring(0),
      seated: true,
      meta: def.meta,
    };
    spinGroup.add(mesh);
    return mesh;
  });

  // Channel mesh: 2 great circles (z=0, x=0) + 2 hoop arcs at |x|=0.52*R
  const channelGroup = new THREE.Group();
  const channelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.2, 0.19, 0.17),
    roughness: 0.62,
    metalness: 0.02,
  });
  injectClipPlane(channelMat, uClipUniform, 'channel');
  const chTube = 0.0017;
  const greatGeo = new THREE.TorusGeometry(BALL_RADIUS, chTube, 10, 96);
  const chZ = new THREE.Mesh(greatGeo, channelMat);
  const chX = new THREE.Mesh(greatGeo, channelMat);
  chX.rotation.y = Math.PI * 0.5;

  const hoopR = BALL_RADIUS * Math.sqrt(1 - 0.52 * 0.52);
  const hoopGeo = new THREE.TorusGeometry(hoopR, chTube, 10, 84);
  const chHoopPos = new THREE.Mesh(hoopGeo, channelMat);
  chHoopPos.rotation.y = Math.PI * 0.5;
  chHoopPos.position.x = 0.52 * BALL_RADIUS;

  const chHoopNeg = new THREE.Mesh(hoopGeo, channelMat);
  chHoopNeg.rotation.y = Math.PI * 0.5;
  chHoopNeg.position.x = -0.52 * BALL_RADIUS;

  channelGroup.add(chZ, chX, chHoopPos, chHoopNeg);
  spinGroup.add(channelGroup);

  // Inner carcass group (visible during 8-panel explosion)
  const carcassGroup = new THREE.Group();
  spinGroup.add(carcassGroup);

  // Clearcoat physical butyl bladder core
  const bladderGeo = new THREE.SphereGeometry(BALL_RADIUS * 0.6, 36, 24);
  const bladderMat = new THREE.MeshPhysicalMaterial({
    color: 0x18171a,
    roughness: 0.45,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.18,
  });
  injectClipPlane(bladderMat, uClipUniform, 'bladder');
  const bladderMesh = new THREE.Mesh(bladderGeo, bladderMat);
  carcassGroup.add(bladderMesh);

  // Nylon-wound shell split into top and bottom hemispheres for Stage 6 Y-separation
  const nylonTopGeo = new THREE.SphereGeometry(
    BALL_RADIUS * 0.78,
    48,
    24,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.5
  );
  const nylonBotGeo = new THREE.SphereGeometry(
    BALL_RADIUS * 0.78,
    48,
    24,
    0,
    Math.PI * 2,
    Math.PI * 0.5,
    Math.PI * 0.5
  );
  const nylonMat = new THREE.MeshStandardMaterial({
    color: 0xc9bfa9,
    roughness: 0.75,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  nylonMat.customProgramCacheKey = () => 'hazumi-nylon-carcass-v1';
  nylonMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCarcassP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarcassP = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCarcassP;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 cpn = normalize(vCarcassP);
         float b1 = sin(dot(cpn, normalize(vec3(1.0, 0.22, 0.12))) * 520.0);
         float b2 = sin(dot(cpn, normalize(vec3(0.12, 1.0, -0.22))) * 470.0);
         float b3 = sin(dot(cpn, normalize(vec3(-0.22, 0.12, 1.0))) * 560.0);
         float thread = max(b1, max(b2, b3));
         vec3 nylonCol = diffuseColor.rgb * (0.82 + 0.18 * smoothstep(-0.2, 0.8, thread));
         float tracerWave = abs(sin(dot(cpn, normalize(vec3(0.42, 0.88, 0.22))) * 38.0));
         float tracer = smoothstep(0.96, 0.996, tracerWave);
         diffuseColor.rgb = mix(nylonCol, vec3(0.76, 0.16, 0.12), tracer);`
      );
  };
  injectClipPlane(nylonMat, uClipUniform, 'nylon');
  const carcassTop = new THREE.Mesh(nylonTopGeo, nylonMat);
  const carcassBot = new THREE.Mesh(nylonBotGeo, nylonMat);
  carcassGroup.add(carcassTop, carcassBot);

  // Precision valve stem at top pole
  const valveGeo = new THREE.CylinderGeometry(0.0055, 0.0065, 0.022, 16);
  const valveMat = new THREE.MeshStandardMaterial({
    color: 0xb89b6a,
    roughness: 0.3,
    metalness: 0.85,
  });
  const valveMesh = new THREE.Mesh(valveGeo, valveMat);
  valveMesh.position.set(0, BALL_RADIUS * 0.62, 0);
  carcassGroup.add(valveMesh);

  // Spec Ring Group (orbital measurement rings for Chapter 6)
  const specGroup = new THREE.Group();
  root.add(specGroup);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x1b1b1b,
    transparent: true,
    opacity: 0.0,
  });
  const mainRingGeo = new THREE.TorusGeometry(BALL_RADIUS * 1.48, 0.0012, 12, 128);
  const mainRing = new THREE.Mesh(mainRingGeo, ringMat);
  mainRing.rotation.x = Math.PI * 0.42;
  specGroup.add(mainRing);

  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xc4612f,
    transparent: true,
    opacity: 0.0,
  });
  const outerRingGeo = new THREE.TorusGeometry(BALL_RADIUS * 1.68, 0.0008, 8, 128);
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.rotation.x = Math.PI * 0.42;
  outerRing.rotation.y = 0.25;
  specGroup.add(outerRing);

  // Tick marks around the spec ring
  const tickGroup = new THREE.Group();
  tickGroup.rotation.x = Math.PI * 0.42;
  const tickGeo = new THREE.BoxGeometry(0.0012, 0.009, 0.0008);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, ringMat);
    const r = BALL_RADIUS * 1.56;
    tick.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    tick.rotation.z = a + Math.PI * 0.5;
    tickGroup.add(tick);
  }
  specGroup.add(tickGroup);

  // Contact shadow plane (128px radial gradient rgba(30,24,16,0.55) -> 0)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d');
  const grad = sCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(30, 24, 16, 0.55)');
  grad.addColorStop(0.55, 'rgba(30, 24, 16, 0.22)');
  grad.addColorStop(1, 'rgba(30, 24, 16, 0.0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);

  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;

  return {
    root,
    spinGroup,
    channelGroup,
    panels,
    carcassGroup,
    carcassTop,
    carcassBot,
    bladderMesh,
    specGroup,
    ringMat,
    outerRingMat,
    shadowMesh,
    shadowMat,
    panelMaterial,
    channelMat,
    uClipUniform,
    setClipPlane(nx, ny, nz, d) {
      uClipUniform.value.set(nx, ny, nz, d);
    },
    updateRootMatrices() {
      spinGroup.updateMatrixWorld(true);
      const u = panelMaterial.userData.inkUniforms;
      u.uRootInv.value.copy(spinGroup.matrixWorld).invert();
      u.uRootRot.value.setFromMatrix4(spinGroup.matrixWorld);
    },
    setExplode(D, dt = 0.016, onPanelClack = null) {
      const ease = (v) => {
        const c = THREE.MathUtils.clamp(v, 0, 1);
        return c * c * (3 - 2 * c);
      };

      for (let i = 0; i < panels.length; i++) {
        const p = panels[i];
        const ud = p.userData;
        const dTarget = THREE.MathUtils.clamp((D - i * 0.03) / (1 - 7 * 0.03), 0, 1);
        const dActual = ud.spring.to(dTarget, dt, 1.25, 0.5);

        // Audio hook: clack when panel re-seats
        if (!ud.seated && dActual < 0.02 && dTarget < 0.02) {
          ud.seated = true;
          if (onPanelClack) onPanelClack(i);
        } else if (dActual > 0.04) {
          ud.seated = false;
        }

        const offset = 0.085 * dActual;
        p.position.set(
          ud.dir.x * offset,
          ud.dir.y * offset,
          ud.dir.z * offset
        );
        const tumbleAngle = (dActual - dTarget) * 2.4 + ud.spring.velocity * 0.32;
        p.quaternion.setFromAxisAngle(ud.tumbleAxis, tumbleAngle);
      }

      const chScale = 1 + ease(D * 1.2 - 0.12) * 0.26;
      channelGroup.scale.setScalar(chScale);
      channelGroup.visible = true;

      const showCarcass = D > 0.02;
      carcassGroup.visible = showCarcass;
      bladderMesh.visible = showCarcass;
      const sepY = ease(D * 1.3 - 0.25) * 0.05;
      carcassTop.position.y = sepY;
      carcassBot.position.y = -sepY;
    },
    setSpecRing(opacity, spinTime, isNight) {
      ringMat.opacity = opacity * 0.65;
      ringMat.color.setHex(isNight ? 0xe8e2d4 : 0x1b1b1b);
      outerRingMat.opacity = opacity * 0.85;
      specGroup.visible = opacity > 0.01;
      specGroup.rotation.y = spinTime * 0.25;
      specGroup.rotation.z = Math.sin(spinTime * 0.4) * 0.08;
    },
    setInkWipe(fromCw, toCw, progress, wipeDirVec = null) {
      const u = panelMaterial.userData.inkUniforms;
      u.uColorFrom.value.set(fromCw.hex);
      u.uColorTo.value.set(toCw.hex);
      u.uTintAmtFrom.value = fromCw.amt;
      u.uTintAmtTo.value = toCw.amt;
      const clamped = THREE.MathUtils.clamp(progress, 0, 1);
      u.uWipe.value = clamped;
      u.uWipeProgress.value = clamped;
      if (wipeDirVec) {
        u.uWipeDir.value.copy(wipeDirVec).normalize();
      }
    },
  };
}

/**
 * 320-point dust pool for Stage 7 bounce impacts.
 */
export function createDustPool() {
  const MAX = 320;
  const positions = new Float32Array(MAX * 3);
  const alphas = new Float32Array(MAX);
  const sizes = new Float32Array(MAX);
  const tones = new Float32Array(MAX);

  const velocities = new Float32Array(MAX * 3);
  const lives = new Float32Array(MAX);
  const maxLives = new Float32Array(MAX);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aTone', new THREE.BufferAttribute(tones, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute float aAlpha;
      attribute float aSize;
      attribute float aTone;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTone;
      void main() {
        vAlpha = aAlpha;
        vTone = aTone;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vTone;
      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float soft = smoothstep(0.25, 0.0, r2);
        vec3 col = mix(vec3(0.45, 0.41, 0.35), vec3(0.82, 0.78, 0.70), vTone);
        gl_FragColor = vec4(col, vAlpha * soft * 0.65);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  let cursor = 0;

  return {
    points,
    emit(x, y, z, impact) {
      const count = Math.min(MAX, Math.floor(10 + 34 * impact));
      const baseSpeed = 0.26 * impact + 0.05;
      const upSpeed = 0.06 * impact;

      for (let i = 0; i < count; i++) {
        const idx = cursor;
        cursor = (cursor + 1) % MAX;

        const angle = Math.random() * Math.PI * 2;
        const speed = baseSpeed * (0.55 + Math.random() * 0.75);
        const rOff = Math.random() * 0.03;

        positions[idx * 3] = x + Math.cos(angle) * rOff;
        positions[idx * 3 + 1] = y + 0.004;
        positions[idx * 3 + 2] = z + Math.sin(angle) * rOff;

        velocities[idx * 3] = Math.cos(angle) * speed;
        velocities[idx * 3 + 1] = upSpeed * (0.4 + Math.random() * 0.8);
        velocities[idx * 3 + 2] = Math.sin(angle) * speed;

        lives[idx] = 1.5;
        maxLives[idx] = 1.5;
        alphas[idx] = 1.0;
        sizes[idx] = 12 + Math.random() * 14;
        tones[idx] = Math.random();
      }
    },
    update(dt) {
      const drag = Math.exp(-3 * dt);
      for (let i = 0; i < MAX; i++) {
        if (lives[i] <= 0) {
          alphas[i] = 0;
          continue;
        }
        lives[i] -= dt;
        velocities[i * 3] *= drag;
        velocities[i * 3 + 1] *= drag;
        velocities[i * 3 + 2] *= drag;

        positions[i * 3] += velocities[i * 3] * dt;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;

        alphas[i] = Math.max(0, lives[i] / maxLives[i]);
      }

      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aTone.needsUpdate = true;
    },
  };
}
