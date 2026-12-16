import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

interface CachedKarambitAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

const _loader = new GLTFLoader();
let cachedAsset: CachedKarambitAsset | null = null;
let loadPromise: Promise<CachedKarambitAsset | null> | null = null;

// Measured from public/models/karambit.glb (raw X: [-0.951, +0.950], Y: [-0.390, +0.396], Z: [-0.079, +0.080]):
// - Pommel finger ring hole center sits at (+0.785, -0.215, 0)
// - Blade tip sits at (-0.951, +0.020, 0)
// Aligning ring center to (0,0,0), pitching +0.12 rad in raw Z, rotating -PI/2 around Y (tip -> -Z),
// and scaling by 0.1428 matches the original Karambit's exact 0.2715 m length, grip arch, and spin pivot.
const RING_CENTER_X = 0.785;
const RING_CENTER_Y = -0.215;
const RING_CENTER_Z = 0.0;
const RAW_PITCH_Z = 0.12;
const KARAMBIT_SCALE = 0.1428;

function getKarambitGlbUrl(): string {
  const baseUrl =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}models/karambit.glb`;
}

/**
 * Loads and caches the optimized Karambit GLB once (shared geometry + material across all instances
 * for zero redundant GPU uploads and minimal memory footprint).
 */
export function preloadKarambitModel(): Promise<CachedKarambitAsset | null> {
  if (cachedAsset) return Promise.resolve(cachedAsset);
  if (!loadPromise) {
    loadPromise = _loader
      .loadAsync(getKarambitGlbUrl())
      .then((gltf) => {
        let found: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!found && obj instanceof THREE.Mesh) {
            found = obj;
          }
        });
        if (!found) return null;

        const mesh = found as THREE.Mesh;
        const geo = mesh.geometry.clone();

        // Bake ring-centered alignment and exact scale directly into the shared geometry once
        geo.translate(-RING_CENTER_X, -RING_CENTER_Y, -RING_CENTER_Z);
        geo.rotateZ(RAW_PITCH_Z);
        geo.rotateY(-Math.PI / 2);
        geo.scale(KARAMBIT_SCALE, KARAMBIT_SCALE, KARAMBIT_SCALE);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();

        const mat = mesh.material;
        const mats = Array.isArray(mat) ? mat : [mat];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            // Keep shadows/lighting crisp without over-darkening metallic surfaces in indoor lighting
            m.envMapIntensity = 1.0;
            m.needsUpdate = true;
          }
        }

        cachedAsset = { geometry: geo, material: mat };
        return cachedAsset;
      })
      .catch(() => null);
  }
  return loadPromise;
}

/**
 * Creates a lightweight Mesh instance referencing the cached Karambit GLB geometry & material.
 * Marked with `userData.sharedAsset = true` so `disposeObject3D` preserves the shared GPU buffers.
 */
function buildSharedKarambitMesh(asset: CachedKarambitAsset): THREE.Mesh {
  const mesh = new THREE.Mesh(asset.geometry, asset.material);
  mesh.name = 'karambitGlbMesh';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.sharedAsset = true;
  return mesh;
}

/**
 * Attaches the cached Karambit GLB mesh to `spinPivot` immediately if already loaded,
 * or asynchronously as soon as the single shared load finishes.
 */
export function attachKarambitGlbMesh(
  spinPivot: THREE.Group,
  onReady?: () => void,
): void {
  if (cachedAsset) {
    spinPivot.add(buildSharedKarambitMesh(cachedAsset));
    onReady?.();
    return;
  }

  void preloadKarambitModel().then((asset) => {
    if (!asset) return;
    if (spinPivot.getObjectByName('karambitGlbMesh')) return;
    spinPivot.add(buildSharedKarambitMesh(asset));
    onReady?.();
  });
}
