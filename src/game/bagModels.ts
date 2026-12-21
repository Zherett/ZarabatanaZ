import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BagLevel } from './types';

export type ActiveBagLevel = Exclude<BagLevel, 0>;

interface CachedBagAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

const BAG_FILENAMES: Record<ActiveBagLevel, string> = {
  1: 'models/bag1.glb',
  2: 'models/bag2.glb',
  3: 'models/bag3.glb',
};

// All 3 optimized GLBs are pre-centered at (0,0,0) with normalized Y height = 1.0.
// Pickup scale places them cleanly around ~0.46–0.50m tall above the floor aura ring.
const BAG_PICKUP_SCALES: Record<ActiveBagLevel, number> = {
  1: 0.46,
  2: 0.46,
  3: 0.50,
};

const _loader = new GLTFLoader();
const rawCache: Partial<Record<ActiveBagLevel, Promise<CachedBagAsset | null>>> = {};

function getBagGlbUrl(level: ActiveBagLevel): string {
  const baseUrl =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}${BAG_FILENAMES[level]}`;
}

function loadRawBag(level: ActiveBagLevel): Promise<CachedBagAsset | null> {
  if (!rawCache[level]) {
    rawCache[level] = _loader
      .loadAsync(getBagGlbUrl(level))
      .then((gltf) => {
        let found: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!found && obj instanceof THREE.Mesh) {
            found = obj;
          }
        });
        if (!found) return null;
        const mesh = found as THREE.Mesh;
        let geometry = mesh.geometry;
        const material = mesh.material;

        // Apply true smooth shading ("Shade Smooth") to Bag 2 so faceted polygons interpolate smoothly
        if (level === 2) {
          const cloned = geometry.clone();
          cloned.deleteAttribute('normal');
          const merged = mergeVertices(cloned, 1e-4);
          cloned.dispose();
          merged.computeVertexNormals();
          geometry = merged;

          const mats = Array.isArray(material) ? material : [material];
          for (const m of mats) {
            if ('flatShading' in m) {
              (m as THREE.MeshStandardMaterial).flatShading = false;
              m.needsUpdate = true;
            }
          }
        }

        return {
          geometry,
          material,
        };
      })
      .catch(() => null);
  }
  return rawCache[level]!;
}

/**
 * Preloads all 3 optimized backpack GLB models (Lv.1 shopping bag, Lv.2 sling bag, Lv.3 school backpack).
 */
export function preloadBagModels(): void {
  void loadRawBag(1);
  void loadRawBag(2);
  void loadRawBag(3);
}

/**
 * Creates a lightweight 3D pickup/showcase mesh for the backpack of the given level (1, 2, or 3).
 * Uses shared cached GPU geometry & PBR textures protected via userData.sharedAsset = true.
 */
export function createBagPickupMesh(level: ActiveBagLevel = 1, scaleMultiplier = 1): THREE.Group {
  const container = new THREE.Group();
  container.name = `bagModelLv${level}`;
  container.userData.bagLevel = level;

  void loadRawBag(level).then((asset) => {
    if (!asset) return;
    // Guard against container already discarded before async load completed
    const mesh = new THREE.Mesh(asset.geometry, asset.material);
    mesh.scale.setScalar(BAG_PICKUP_SCALES[level] * scaleMultiplier);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.sharedAsset = true;
    container.add(mesh);
  });

  return container;
}
