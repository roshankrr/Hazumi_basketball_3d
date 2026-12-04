import * as THREE from 'three';

/**
 * Evaluates whether a unit-sphere point (x, y, z) lies on one of the
 * 8-panel basketball seams, returning a [0..1] seam factor (1 = deep channel).
 */
export function getSeamFactor(x, y, z) {
  const rib = 0.42 * (1.0 - 0.65 * z * z);

  // 1. Equator seam: y = 0
  const dEquator = Math.abs(y);

  // 2. Curved rib seams: |x| = rib
  const dRib = Math.abs(Math.abs(x) - rib);

  // 3. Meridian seam: z = 0, only between the two curved ribs
  const insideRibs = Math.abs(x) < rib + 0.025;
  const dMeridian = insideRibs ? Math.abs(z) : 1.0;

  const minD = Math.min(dEquator, dRib, dMeridian);
  const seamHalfWidth = 0.021;
  if (minD >= seamHalfWidth) return 0;

  // Smooth channel profile
  const t = 1.0 - minD / seamHalfWidth;
  return t * t * (3.0 - 2.0 * t);
}

/**
 * Generates procedural equirectangular textures (normalMap, roughnessMap,
 * seamMask, and stampMap) for the HAZUMI No.1 basketball.
 */
export function createBasketballTextures() {
  const width = 1024;
  const height = 512;

  // Heightfield buffer for normal map generation
  const heightField = new Float32Array(width * height);
  const seamBuffer = new Float32Array(width * height);

  // Deterministic pseudo-random helper for crisp pebble distribution
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Base micro-grain noise
  for (let i = 0; i < heightField.length; i++) {
    heightField[i] = 0.5 + (rand() - 0.5) * 0.08;
  }

  // Stamp circular leather pebbles across equirectangular grid
  // Scale horizontal density by 1/sin(theta) to keep pebbles round on sphere
  const pebbleCount = 26000;
  for (let p = 0; p < pebbleCount; p++) {
    const u = rand();
    const v = rand();
    const theta = v * Math.PI;
    const sinT = Math.max(0.18, Math.sin(theta));

    const cx = u * width;
    const cy = v * height;
    const radY = 2.0 + rand() * 1.1;
    const radX = radY / sinT;
    const amp = 0.34 + rand() * 0.14;

    const minY = Math.max(0, Math.floor(cy - radY));
    const maxY = Math.min(height - 1, Math.ceil(cy + radY));
    const minX = Math.floor(cx - radX);
    const maxX = Math.ceil(cx + radX);

    for (let py = minY; py <= maxY; py++) {
      const dy = (py - cy) / radY;
      for (let px = minX; px <= maxX; px++) {
        const dx = (px - cx) / radX;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1.0) {
          const dome = Math.sqrt(1.0 - d2) * amp;
          const wx = ((px % width) + width) % width;
          const idx = py * width + wx;
          heightField[idx] = Math.max(heightField[idx], 0.48 + dome);
        }
      }
    }
  }

  // Carve 8-panel seams into heightField and record seamBuffer
  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height;
    const phi = v * Math.PI; // 0 (top +Y) to PI (bottom -Y)
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * Math.PI * 2.0; // azimuth

      // Three.js SphereGeometry / equirectangular mapping:
      // x = -cos(theta)*sin(phi), y = cos(phi), z = sin(theta)*sin(phi)
      const x = -Math.cos(theta) * sinPhi;
      const y = cosPhi;
      const z = Math.sin(theta) * sinPhi;

      const seam = getSeamFactor(x, y, z);
      const idx = py * width + px;
      seamBuffer[idx] = seam;
      if (seam > 0) {
        heightField[idx] = heightField[idx] * (1.0 - seam) + 0.05 * seam;
      }
    }
  }

  // 1. Normal Map Canvas
  const normCanvas = document.createElement('canvas');
  normCanvas.width = width;
  normCanvas.height = height;
  const normCtx = normCanvas.getContext('2d');
  const normImg = normCtx.createImageData(width, height);
  const nData = normImg.data;
  const strength = 3.2;

  for (let py = 0; py < height; py++) {
    const pyUp = Math.max(0, py - 1);
    const pyDn = Math.min(height - 1, py + 1);
    for (let px = 0; px < width; px++) {
      const pxL = (px - 1 + width) % width;
      const pxR = (px + 1) % width;

      const hL = heightField[py * width + pxL];
      const hR = heightField[py * width + pxR];
      const hU = heightField[pyUp * width + px];
      const hD = heightField[pyDn * width + px];

      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const o = (py * width + px) * 4;
      nData[o] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      nData[o + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      nData[o + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      nData[o + 3] = 255;
    }
  }
  normCtx.putImageData(normImg, 0, 0);

  // 2. Roughness + Seam Mask Canvas (R = roughness, G = seamMask)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(width, height);
  const rData = roughImg.data;

  for (let i = 0; i < width * height; i++) {
    const h = heightField[i];
    const s = seamBuffer[i];
    // Pebble tops are slightly smoother (0.56) to catch raking light; valleys & seams rougher (0.88)
    const rough = THREE.MathUtils.clamp(0.84 - (h - 0.5) * 0.65 + s * 0.14, 0.45, 0.95);
    const rByte = Math.round(rough * 255);
    const sByte = Math.round(s * 255);
    const o = i * 4;
    rData[o] = rByte;
    rData[o + 1] = rByte;
    rData[o + 2] = sByte;
    rData[o + 3] = 255;
  }
  roughCtx.putImageData(roughImg, 0, 0);

  // 3. Subtle Archival Stamp / Seam Albedo Detail Map (white base with dark seams + subtle gold/ink stamp)
  const detailCanvas = document.createElement('canvas');
  detailCanvas.width = width;
  detailCanvas.height = height;
  const dCtx = detailCanvas.getContext('2d');
  const dImg = dCtx.createImageData(width, height);
  const dData = dImg.data;

  for (let i = 0; i < width * height; i++) {
    const s = seamBuffer[i];
    const h = heightField[i];
    // Slight ambient occlusion in valleys and dark rubber in seams
    const ao = 0.92 + (h - 0.5) * 0.16;
    const channel = Math.round(THREE.MathUtils.clamp(ao * (1.0 - s * 0.86), 0.08, 1.0) * 255);
    const o = i * 4;
    dData[o] = channel;
    dData[o + 1] = channel;
    dData[o + 2] = channel;
    dData[o + 3] = 255;
  }
  dCtx.putImageData(dImg, 0, 0);

  // Draw crisp archival typography stamp on the front-upper panel
  dCtx.save();
  dCtx.fillStyle = 'rgba(20, 20, 22, 0.72)';
  dCtx.textAlign = 'center';
  dCtx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  dCtx.fillText('HAZUMI  No.1', width * 0.75, height * 0.36);
  dCtx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  dCtx.fillText('STREET BALL · 29.5" · 8-PANEL', width * 0.75, height * 0.395);
  dCtx.restore();

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = 8;

  const detailMap = new THREE.CanvasTexture(detailCanvas);
  detailMap.colorSpace = THREE.SRGBColorSpace;
  detailMap.wrapS = THREE.RepeatWrapping;
  detailMap.wrapT = THREE.ClampToEdgeWrapping;
  detailMap.anisotropy = 8;

  return { normalMap, roughnessMap, detailMap };
}
