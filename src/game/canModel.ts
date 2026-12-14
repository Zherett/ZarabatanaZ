import * as THREE from 'three';

/**
 * Reusable 3D Tin Can Model ("Conservas Especiais" — 420g)
 *
 * Origin (0, 0, 0) is placed at the exact BOTTOM CENTER of the can so it sits flush
 * on tables, ledges, floors, or stacked directly on top of another can at `y = CAN_HEIGHT * scale`.
 * The front artwork ("CONSERVAS ESPECIAIS" + mascot) faces +Z by default.
 */

export const CAN_BASE_RADIUS = 0.165;
export const CAN_BASE_HEIGHT = 0.42;

export interface CanModelOptions {
  /** Uniform scale multiplier (default 1.0 -> 0.33m diameter x 0.42m tall). */
  scale?: number;
  /** Whether meshes cast shadows (default true). */
  castShadow?: boolean;
  /** Whether meshes receive shadows (default true). */
  receiveShadow?: boolean;
}

export interface CanModelInstance {
  group: THREE.Group;
  radius: number;
  height: number;
}

interface SharedCanResources {
  bodyGeo: THREE.CylinderGeometry;
  labelGeo: THREE.CylinderGeometry;
  topLidGeo: THREE.CircleGeometry;
  bottomLidGeo: THREE.CircleGeometry;
  rimGeo: THREE.TorusGeometry;
  innerRing1Geo: THREE.TorusGeometry;
  innerRing2Geo: THREE.TorusGeometry;
  metalMat: THREE.MeshStandardMaterial;
  lidMat: THREE.MeshStandardMaterial;
  labelMat: THREE.MeshStandardMaterial;
  lidTexture: THREE.CanvasTexture;
  labelTexture: THREE.Texture | null;
}

let sharedResources: SharedCanResources | null = null;

function createTinLidTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Base brushed tin gradient
  const grad = ctx.createRadialGradient(cx * 0.86, cy * 0.82, 6, cx, cy, size * 0.52);
  grad.addColorStop(0, '#c8c6bd');
  grad.addColorStop(0.55, '#a3a198');
  grad.addColorStop(1, '#7c7970');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric stamped lid rings
  const rings = [0.44, 0.38, 0.28, 0.22, 0.12];
  for (const rf of rings) {
    ctx.strokeStyle = 'rgba(42, 40, 36, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, size * rf, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240, 238, 230, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, size * rf - 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle patina & weathered edge specks
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 160; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = (0.18 + rand() * 0.31) * size;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    const r = 1 + rand() * 3.2;
    ctx.fillStyle =
      rand() < 0.35
        ? `rgba(118, 72, 38, ${0.14 + rand() * 0.22})` // subtle tin rust fleck
        : `rgba(55, 52, 48, ${0.08 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getSharedCanResources(): SharedCanResources {
  if (sharedResources) return sharedResources;

  const r = CAN_BASE_RADIUS;
  const h = CAN_BASE_HEIGHT;
  const labelH = h * 0.86;
  const rimTube = 0.011;

  // Exposed metallic cylinder body (slightly inset so label sits cleanly over the middle band)
  const bodyGeo = new THREE.CylinderGeometry(r * 0.992, r * 0.992, h - rimTube * 1.4, 28, 1, true);
  // Open-ended outer label cylinder; rotateY(Math.PI) puts UV u=0.5 (front mascot) facing +Z!
  const labelGeo = new THREE.CylinderGeometry(r + 0.0012, r + 0.0012, labelH, 28, 1, true);
  labelGeo.rotateY(Math.PI);

  const topLidGeo = new THREE.CircleGeometry(r * 0.98, 28);
  topLidGeo.rotateX(-Math.PI / 2);

  const bottomLidGeo = new THREE.CircleGeometry(r * 0.98, 28);
  bottomLidGeo.rotateX(Math.PI / 2);

  const rimGeo = new THREE.TorusGeometry(r + 0.003, rimTube, 10, 28);
  rimGeo.rotateX(Math.PI / 2);

  const innerRing1Geo = new THREE.TorusGeometry(r * 0.76, 0.0045, 8, 24);
  innerRing1Geo.rotateX(Math.PI / 2);

  const innerRing2Geo = new THREE.TorusGeometry(r * 0.48, 0.0038, 8, 24);
  innerRing2Geo.rotateX(Math.PI / 2);

  const lidTexture = createTinLidTexture();

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xb7b4a9,
    roughness: 0.36,
    metalness: 0.78,
  });

  const lidMat = new THREE.MeshStandardMaterial({
    map: lidTexture,
    color: 0xd6d4cc,
    roughness: 0.38,
    metalness: 0.72,
  });

  const labelMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecd8,
    roughness: 0.62,
    metalness: 0.06,
  });

  // Load the high-resolution "Conservas Especiais" cylindrical wrap texture (respecting Vite base path!)
  const loader = new THREE.TextureLoader();
  const labelUrl = `${import.meta.env.BASE_URL}assets/can-label.jpg`;
  const labelTexture = loader.load(labelUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    labelMat.color.setHex(0xffffff);
    labelMat.map = tex;
    labelMat.needsUpdate = true;
  });

  sharedResources = {
    bodyGeo,
    labelGeo,
    topLidGeo,
    bottomLidGeo,
    rimGeo,
    innerRing1Geo,
    innerRing2Geo,
    metalMat,
    lidMat,
    labelMat,
    lidTexture,
    labelTexture,
  };

  return sharedResources;
}

/**
 * Creates a reusable 3D "Conservas Especiais" tin can mesh group.
 * Geometry and materials are shared across all instances for optimal performance.
 */
export function createCanModel(options: CanModelOptions = {}): CanModelInstance {
  const scale = options.scale ?? 1.0;
  const castShadow = options.castShadow ?? true;
  const receiveShadow = options.receiveShadow ?? true;

  const res = getSharedCanResources();
  const h = CAN_BASE_HEIGHT;
  const rimTube = 0.011;

  const group = new THREE.Group();
  group.name = 'conservasCan';

  // Inner metallic shell
  const bodyMesh = new THREE.Mesh(res.bodyGeo, res.metalMat);
  bodyMesh.position.y = h * 0.5;
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = receiveShadow;
  group.add(bodyMesh);

  // Wrapped paper label ("CONSERVAS ESPECIAIS")
  const labelMesh = new THREE.Mesh(res.labelGeo, res.labelMat);
  labelMesh.position.y = h * 0.5;
  labelMesh.castShadow = castShadow;
  labelMesh.receiveShadow = receiveShadow;
  group.add(labelMesh);

  // Recessed top lid + stamped concentric rings
  const topLid = new THREE.Mesh(res.topLidGeo, res.lidMat);
  topLid.position.y = h - rimTube * 1.15;
  topLid.receiveShadow = receiveShadow;
  group.add(topLid);

  const ring1 = new THREE.Mesh(res.innerRing1Geo, res.metalMat);
  ring1.position.y = h - rimTube * 0.95;
  group.add(ring1);

  const ring2 = new THREE.Mesh(res.innerRing2Geo, res.metalMat);
  ring2.position.y = h - rimTube * 0.95;
  group.add(ring2);

  // Recessed bottom lid
  const bottomLid = new THREE.Mesh(res.bottomLidGeo, res.lidMat);
  bottomLid.position.y = rimTube * 0.9;
  group.add(bottomLid);

  // Rolled top and bottom metallic flange rims
  const topRim = new THREE.Mesh(res.rimGeo, res.metalMat);
  topRim.position.y = h - rimTube;
  topRim.castShadow = castShadow;
  group.add(topRim);

  const bottomRim = new THREE.Mesh(res.rimGeo, res.metalMat);
  bottomRim.position.y = rimTube;
  bottomRim.castShadow = castShadow;
  group.add(bottomRim);

  if (scale !== 1.0) {
    group.scale.setScalar(scale);
  }

  return {
    group,
    radius: CAN_BASE_RADIUS * scale,
    height: CAN_BASE_HEIGHT * scale,
  };
}
