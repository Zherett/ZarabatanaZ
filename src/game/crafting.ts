import * as THREE from 'three';
import { CraftingStage } from './types';
import { buildSingleHand, createPaperDartMesh, WeaponMaterials } from './weapons';

const STACK_BASE_X = 0.21;
const STACK_BASE_Y = -0.095;
const STACK_BASE_Z = 0.008;
const MAX_VISIBLE_STACK = 28;

const STRIP_W = 0.21;
const STRIP_H = 0.064;
const SHEET_TOTAL_H = STRIP_H * 4;

export interface CraftingAnimCallbacks {
  onPlayCutSound: () => void;
  onPlayPaperRustle: () => void;
  onPlayPaperFold: () => void;
  onPlayDartLick: () => void;
}

/**
 * First-person 3D crafting workbench rig attached to the camera while looking down at a wooden crate:
 * - Weapon is hidden; ONLY the two floating sculpted hands appear over the crate top.
 * - Renders the vertical paper sheet, 4 horizontal cutting passes, 4 strips sliding & stacking
 *   vertically in the bottom-right, hands-on-paper rolling/folding animation, and the pure white
 *   3D paper cone dart flying up-right toward the ammo counter HUD.
 */
export class CraftingBenchRig {
  public readonly group = new THREE.Group();

  private leftHand: THREE.Group;
  private rightHand: THREE.Group;

  // 4 horizontal strip meshes that form the vertical sheet during the slicing sequence
  private slicingGroup = new THREE.Group();
  private sliceStrips: THREE.Mesh[] = [];
  private sliceBackings: THREE.Mesh[] = [];
  private cutLineMesh: THREE.Mesh;
  private cutLineMat: THREE.MeshBasicMaterial;

  // Persistent bottom-right vertical stack of saved cut strips (clickable in 3D!)
  private stackGroup = new THREE.Group();
  private stackMeshes: THREE.Group[] = [];
  private stackHitTargets: THREE.Object3D[] = [];

  // Active folding strip, emerging pure-white 3D paper cone dart & articulated hinged scissors
  private foldingStrip: THREE.Mesh;
  private craftedDart: THREE.Group;
  private scissorsProp: THREE.Group;
  private scissorsJawA: THREE.Group;
  private scissorsJawB: THREE.Group;

  // Dedicated disposables created locally by this rig
  private disposables: { dispose: () => void }[] = [];

  // Internal step trackers for synchronized sound cues
  private lastCutSoundIndex = -1;
  private foldSoundPlayed = false;
  private lickSoundPlayed = false;
  private idleTime = 0;

  constructor(mats: WeaponMaterials) {
    // Positioned directly in front of camera while camera looks down onto the wooden crate top
    this.group.position.set(0, -0.02, -0.54);
    this.group.visible = false;

    // 1. Floating sculpted hands (hands ONLY — zero arms/shoulders)
    this.leftHand = buildSingleHand(false, mats);
    this.rightHand = buildSingleHand(true, mats);
    this.leftHand.scale.setScalar(1.12);
    this.rightHand.scale.setScalar(1.12);
    this.group.add(this.leftHand, this.rightHand);

    // Subtle crisp paper border material so stacked pure-white strips show realistic layered depth
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xd8dce2,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.disposables.push(edgeMat);

    // 2. Vertical sheet composed of 4 seamless horizontal strips (0 = top strip, 3 = bottom strip)
    // Slight +0.0008 height overlap hides internal seams completely until the scissors actually pass that cut!
    const stripGeo = new THREE.BoxGeometry(STRIP_W, STRIP_H + 0.0008, 0.0022);
    const stripEdgeGeo = new THREE.BoxGeometry(STRIP_W + 0.003, STRIP_H + 0.0022, 0.0011);
    this.disposables.push(stripGeo, stripEdgeGeo);

    for (let i = 0; i < 4; i++) {
      const stripMesh = new THREE.Mesh(stripGeo, mats.paper);
      stripMesh.castShadow = true;
      stripMesh.receiveShadow = true;

      // Edge border stays hidden until this strip is separated by the scissors!
      const backing = new THREE.Mesh(stripEdgeGeo, edgeMat);
      backing.position.z = -0.0011;
      backing.visible = false;
      stripMesh.add(backing);

      this.slicingGroup.add(stripMesh);
      this.sliceStrips.push(stripMesh);
      this.sliceBackings.push(backing);
    }

    // Crisp visible horizontal cut line that sweeps across the paper during each of the 4 cuts
    const cutLineGeo = new THREE.PlaneGeometry(STRIP_W + 0.02, 0.0032);
    this.cutLineMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      depthTest: false,
    });
    this.cutLineMesh = new THREE.Mesh(cutLineGeo, this.cutLineMat);
    this.cutLineMesh.position.z = 0.006;
    this.slicingGroup.add(this.cutLineMesh);
    this.disposables.push(cutLineGeo, this.cutLineMat);

    this.slicingGroup.visible = false;
    this.group.add(this.slicingGroup);

    // 3. Persistent bottom-right vertical strip stack (each strip rotated 90 deg -> upright vertical)
    const stackedStripGeo = new THREE.BoxGeometry(STRIP_H * 0.92, STRIP_W * 0.88, 0.0024);
    const stackedBorderGeo = new THREE.BoxGeometry(STRIP_H * 0.96, STRIP_W * 0.9, 0.0014);
    this.disposables.push(stackedStripGeo, stackedBorderGeo);

    for (let i = 0; i < MAX_VISIBLE_STACK; i++) {
      const holder = new THREE.Group();
      const sheet = new THREE.Mesh(stackedStripGeo, mats.paper);
      sheet.castShadow = true;
      sheet.receiveShadow = true;
      sheet.name = 'craftStackStrip';

      const border = new THREE.Mesh(stackedBorderGeo, edgeMat);
      border.position.z = -0.0012;
      holder.add(sheet, border);

      // Slight organic hand-stacked offset (compressed slightly so even 28 strips fit neatly)
      const jitterX = Math.sin(i * 2.7) * 0.0028;
      const jitterY = Math.cos(i * 1.9) * 0.0022;
      const jitterRot = Math.sin(i * 3.1) * 0.032;
      holder.position.set(
        STACK_BASE_X + jitterX + i * 0.0005,
        STACK_BASE_Y + jitterY + i * 0.0009,
        STACK_BASE_Z + i * 0.0022,
      );
      holder.rotation.set(0, 0, jitterRot);
      holder.visible = false;

      this.stackGroup.add(holder);
      this.stackMeshes.push(holder);
      this.stackHitTargets.push(sheet);
    }
    this.group.add(this.stackGroup);

    // 4. Folding strip mesh (used when moving from bottom-right stack to center & rolling into cone)
    const foldStripGeo = new THREE.BoxGeometry(STRIP_H * 0.95, STRIP_W * 0.9, 0.0024);
    this.disposables.push(foldStripGeo);
    this.foldingStrip = new THREE.Mesh(foldStripGeo, mats.paper);
    this.foldingStrip.visible = false;
    this.group.add(this.foldingStrip);

    // 5. Pure white 3D paper cone dart that emerges from the hands and flies up-right to ammo HUD
    this.craftedDart = createPaperDartMesh(mats, 1.85);
    this.craftedDart.visible = false;
    this.group.add(this.craftedDart);

    // 6. Articulated 2-piece hinged craft scissors resting on the right side of the crate workspace
    this.scissorsProp = new THREE.Group();
    this.scissorsJawA = new THREE.Group();
    this.scissorsJawB = new THREE.Group();

    const bladeMainGeo = new THREE.BoxGeometry(0.0105, 0.082, 0.0022);
    const bladeTipGeo = new THREE.ConeGeometry(0.0056, 0.022, 4);
    const shankGeo = new THREE.BoxGeometry(0.0075, 0.036, 0.003);
    const ringGeo = new THREE.TorusGeometry(0.0155, 0.0038, 8, 18);
    const rivetGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.0075, 12);
    this.disposables.push(bladeMainGeo, bladeTipGeo, shankGeo, ringGeo, rivetGeo);

    const buildJaw = (side: 1 | -1, zOffset: number): THREE.Group => {
      const jaw = new THREE.Group();
      // Polished steel blade extending forward (+Y) from central pivot
      const blade = new THREE.Mesh(bladeMainGeo, mats.metalPin);
      blade.position.set(side * 0.0032, 0.041, zOffset);
      blade.castShadow = true;

      const tip = new THREE.Mesh(bladeTipGeo, mats.metalPin);
      tip.position.set(side * 0.0022, 0.091, zOffset);
      tip.rotation.y = Math.PI / 4;

      // Shank connecting pivot to finger ring (-Y)
      const shank = new THREE.Mesh(shankGeo, mats.tape);
      shank.position.set(-side * 0.005, -0.017, zOffset);
      shank.rotation.z = side * 0.18;

      // Black ergonomic finger ring handle
      const ring = new THREE.Mesh(ringGeo, mats.tape);
      ring.position.set(-side * 0.014, -0.044, zOffset);
      ring.scale.set(0.88, 1.15, 1);

      jaw.add(blade, tip, shank, ring);
      return jaw;
    };

    this.scissorsJawA = buildJaw(1, 0.0014);
    this.scissorsJawB = buildJaw(-1, -0.0014);

    // Central pivot screw rivet
    const rivet = new THREE.Mesh(rivetGeo, mats.metalPin);
    rivet.rotation.x = Math.PI / 2;

    this.scissorsProp.add(this.scissorsJawA, this.scissorsJawB, rivet);
    this.setScissorsRestPose();
    this.group.add(this.scissorsProp);
  }

  private setScissorsJawOpen(angleRad: number) {
    // jawA (side=+1) rotates clockwise (-angleRad) so both blade (+X) and finger loop (-X) open outward cleanly
    this.scissorsJawA.rotation.z = -angleRad;
    this.scissorsJawB.rotation.z = angleRad;
  }

  private setScissorsRestPose() {
    this.scissorsProp.position.set(0.165, 0.015, 0.006);
    this.scissorsProp.rotation.set(0, 0, 0.44);
    this.setScissorsJawOpen(0.11);
  }

  public getStackHitTargets(): THREE.Object3D[] {
    return this.stackHitTargets;
  }

  public resetSequenceTrackers() {
    this.lastCutSoundIndex = -1;
    this.foldSoundPlayed = false;
    this.lickSoundPlayed = false;
  }

  public syncStackVisibility(savedStripsCount: number) {
    const visibleCount = Math.min(MAX_VISIBLE_STACK, Math.max(0, savedStripsCount));
    for (let i = 0; i < MAX_VISIBLE_STACK; i++) {
      this.stackMeshes[i].visible = i < visibleCount;
    }
  }

  /**
   * Advances the 3D crafting rig poses each frame based on current crafting stage & progress [0..1].
   * When craftBoostActive is true, plays the rapid scissor-boost animations (fold+2-cut & clap-twist).
   */
  public update(
    dt: number,
    stage: CraftingStage,
    progress: number,
    savedStripsCount: number,
    callbacks: CraftingAnimCallbacks,
    craftBoostActive = false,
  ) {
    this.idleTime += dt;
    this.syncStackVisibility(savedStripsCount);

    // Subtle lift on top strip when stack is clickable in idle state
    if (stage === 'idle' && savedStripsCount > 0) {
      const topIdx = Math.min(MAX_VISIBLE_STACK, savedStripsCount) - 1;
      const topMesh = this.stackMeshes[topIdx];
      topMesh.position.z =
        STACK_BASE_Z + topIdx * 0.0022 + 0.004 + Math.sin(this.idleTime * 3.8) * 0.0025;
    }

    // Default resting hand positions flanking the wooden crate workspace
    const restLeftX = -0.21;
    const restLeftY = -0.145 + Math.sin(this.idleTime * 1.9) * 0.004;
    const restLeftZ = 0.055;

    const restRightX = 0.21;
    const restRightY = -0.145 + Math.cos(this.idleTime * 1.9) * 0.004;
    const restRightZ = 0.055;

    if (stage === 'idle') {
      this.slicingGroup.visible = false;
      this.foldingStrip.visible = false;
      this.craftedDart.visible = false;
      this.cutLineMat.opacity = 0;
      this.setScissorsRestPose();

      this.leftHand.position.set(restLeftX, restLeftY, restLeftZ);
      this.leftHand.rotation.set(0.55, 0.35, -0.35);

      this.rightHand.position.set(restRightX, restRightY, restRightZ);
      this.rightHand.rotation.set(0.55, -0.35, 0.35);
      return;
    }

    if (stage === 'slicing') {
      this.slicingGroup.visible = true;
      this.foldingStrip.visible = false;
      this.craftedDart.visible = false;

      // Sheet vertical center layout: 4 horizontal strips stacked vertically to form an upright A4 sheet
      const baseStripY = (idx: number) => (1.5 - idx) * STRIP_H + 0.02;

      const scissorRestX = 0.165;
      const scissorRestY = 0.015;
      const scissorRestZ = 0.006;
      const scissorRestRotZ = 0.44;
      const cutStartX = STRIP_W * 0.5 + 0.068;
      const cutEndX = -STRIP_W * 0.5 + 0.015;
      const firstCutY = baseStripY(0) - STRIP_H * 0.5;

      // --- BOOSTED CRAFT ANIMATION: Fold sheet in half -> fast mid cut #1 -> fast mid cut #2 -> sweep ALL 4 strips at once! ---
      if (craftBoostActive) {
        const midY = 0.02;
        if (progress < 0.24) {
          // Phase 1: Drop sheet & briskly fold top half (strips 0 & 1) down onto bottom half (strips 2 & 3)
          const t = progress / 0.24;
          const foldT = THREE.MathUtils.clamp((t - 0.28) / 0.72, 0, 1);
          const foldEase = foldT * foldT * (3 - 2 * foldT);

          for (let i = 0; i < 4; i++) {
            this.sliceStrips[i].visible = true;
            this.sliceStrips[i].scale.set(1, 1, 1);
            this.sliceBackings[i].visible = false;
            if (i < 2) {
              // Top half folds cleanly over the center crease onto bottom half
              const targetY = baseStripY(3 - i);
              this.sliceStrips[i].position.set(
                0,
                THREE.MathUtils.lerp(baseStripY(i), targetY, foldEase),
                0.006 + Math.sin(foldEase * Math.PI) * 0.045 + foldEase * 0.004,
              );
              this.sliceStrips[i].rotation.set(foldEase * Math.PI, 0, 0);
            } else {
              this.sliceStrips[i].position.set(0, baseStripY(i), 0.006);
              this.sliceStrips[i].rotation.set(0, 0, 0);
            }
          }

          this.cutLineMat.opacity = 0;
          this.setScissorsRestPose();

          // Both hands press the sheet flat in a quick folding motion
          this.leftHand.position.set(
            THREE.MathUtils.lerp(restLeftX, -0.095, foldEase),
            THREE.MathUtils.lerp(restLeftY, midY - 0.02, foldEase),
            0.036,
          );
          this.leftHand.rotation.set(0.32, 0.22, -0.25);

          this.rightHand.position.set(
            THREE.MathUtils.lerp(restRightX, 0.095, foldEase),
            THREE.MathUtils.lerp(restRightY, midY + 0.06 - foldEase * 0.09, foldEase),
            0.042,
          );
          this.rightHand.rotation.set(0.32, -0.22, 0.25);
        } else if (progress < 0.74) {
          // Phase 2 & 3: Two rapid middle cuts (Cut #1 splits folded half, Cut #2 splits the stack into 4 strips!)
          const cutNorm = (progress - 0.24) / 0.5; // 0..1 across 2 rapid cuts
          const cutIdx = cutNorm < 0.5 ? 0 : 1;
          const localT = (cutNorm * 2) % 1;
          const sweepEase = localT * localT * (3 - 2 * localT);

          if (cutIdx !== this.lastCutSoundIndex) {
            this.lastCutSoundIndex = cutIdx;
            callbacks.onPlayCutSound();
          }

          const scX = THREE.MathUtils.lerp(cutStartX, cutEndX, sweepEase);
          const cutY = cutIdx === 0 ? baseStripY(2) - STRIP_H * 0.5 : midY - 0.012;

          for (let i = 0; i < 4; i++) {
            this.sliceStrips[i].visible = true;
            this.sliceStrips[i].rotation.set(0, 0, 0);
            this.sliceStrips[i].scale.set(1, 1, 1);
            this.sliceBackings[i].visible = cutIdx === 1 || localT > 0.5;
            const sep = cutIdx === 0 ? (i % 2 === 0 ? 0.01 : -0.01) * sweepEase : (1.5 - i) * 0.015;
            this.sliceStrips[i].position.set(
              0,
              midY - 0.018 + sep,
              0.006 + i * 0.0028,
            );
          }

          this.scissorsProp.position.set(scX, cutY, 0.02);
          this.scissorsProp.rotation.set(0.06, 0, Math.PI / 2);
          const snipWave = Math.abs(Math.cos(localT * Math.PI * 2));
          this.setScissorsJawOpen(THREE.MathUtils.lerp(0.03, 0.34, snipWave));

          const cutSeamCenterX = THREE.MathUtils.lerp(STRIP_W * 0.5, 0, localT);
          this.cutLineMesh.position.set(cutSeamCenterX, cutY, 0.022);
          this.cutLineMesh.scale.set(Math.max(0.04, localT), 1, 1);
          this.cutLineMat.opacity = Math.sin(localT * Math.PI) * 0.95;

          this.leftHand.position.set(-0.132, cutY + 0.01, 0.032);
          this.leftHand.rotation.set(0.34, 0.22, -0.26);
          this.rightHand.position.set(scX + 0.056, cutY - 0.008, 0.04);
          this.rightHand.rotation.set(0.42, -0.26, 0.44);
        } else {
          // Phase 4 (0.74 -> 1.00): Sweep ALL 4 strips TOGETHER in one slick bundle straight to the bottom-right stack!
          this.cutLineMat.opacity = 0;
          this.setScissorsRestPose();
          const t = (progress - 0.74) / 0.26;
          const ease = t * t * (3 - 2 * t);

          for (let i = 0; i < 4; i++) {
            const stackIndex = Math.min(MAX_VISIBLE_STACK - 1, savedStripsCount + i);
            const endX = STACK_BASE_X + stackIndex * 0.0005;
            const endY = STACK_BASE_Y + stackIndex * 0.0009;
            const endZ = STACK_BASE_Z + stackIndex * 0.0022;

            this.sliceStrips[i].visible = true;
            this.sliceStrips[i].position.set(
              THREE.MathUtils.lerp(0, endX, ease),
              THREE.MathUtils.lerp(midY - 0.018 + (1.5 - i) * 0.01, endY, ease),
              THREE.MathUtils.lerp(0.008 + i * 0.0028, endZ, ease) + Math.sin(ease * Math.PI) * 0.048,
            );
            this.sliceStrips[i].rotation.set(0, 0, THREE.MathUtils.lerp(0, Math.PI / 2, ease));
            this.sliceStrips[i].scale.set(
              THREE.MathUtils.lerp(1, 0.88, ease),
              THREE.MathUtils.lerp(1, 0.92, ease),
              1,
            );
            this.sliceBackings[i].visible = true;
          }

          this.leftHand.position.set(
            THREE.MathUtils.lerp(-0.12, restLeftX, ease),
            THREE.MathUtils.lerp(0, restLeftY, ease),
            THREE.MathUtils.lerp(0.036, restLeftZ, ease),
          );
          this.rightHand.position.set(
            THREE.MathUtils.lerp(0.04, STACK_BASE_X + 0.03, ease),
            THREE.MathUtils.lerp(-0.01, STACK_BASE_Y - 0.03, ease),
            THREE.MathUtils.lerp(0.045, restRightZ, ease),
          );
        }
        return;
      }

      if (progress < 0.16) {
        // Phase 1: Place vertical portrait sheet upright on center of crate while right hand picks up the scissors!
        const t = progress / 0.16;
        const ease = 1 - Math.pow(1 - t, 3);
        const dropZ = THREE.MathUtils.lerp(0.14, 0.006, ease);
        const slideY = THREE.MathUtils.lerp(-0.12, 0, ease);

        for (let i = 0; i < 4; i++) {
          this.sliceStrips[i].visible = true;
          this.sliceStrips[i].position.set(0, baseStripY(i) + slideY, dropZ);
          this.sliceStrips[i].rotation.set(0, 0, 0);
          this.sliceStrips[i].scale.set(1, 1, 1);
          this.sliceBackings[i].visible = false;
        }
        this.cutLineMat.opacity = 0;

        // Left hand moves in to steady the left border of the vertical sheet
        this.leftHand.position.set(
          THREE.MathUtils.lerp(restLeftX, -0.132, ease),
          THREE.MathUtils.lerp(restLeftY, 0.025, ease),
          THREE.MathUtils.lerp(restLeftZ, 0.032, ease),
        );
        this.leftHand.rotation.set(0.35, 0.18, -0.22);

        // Right hand grabs scissors off crate (t: 0..0.42) then lifts & aligns open blades to the right edge of Cut #1
        if (t < 0.42) {
          const grabT = t / 0.42;
          const grabEase = grabT * grabT * (3 - 2 * grabT);
          this.setScissorsRestPose();
          this.rightHand.position.set(
            THREE.MathUtils.lerp(restRightX, scissorRestX + 0.032, grabEase),
            THREE.MathUtils.lerp(restRightY, scissorRestY - 0.038, grabEase),
            THREE.MathUtils.lerp(restRightZ, 0.032, grabEase),
          );
          this.rightHand.rotation.set(0.42, -0.28, 0.36);
        } else {
          const liftT = (t - 0.42) / 0.58;
          const liftEase = liftT * liftT * (3 - 2 * liftT);
          const scX = THREE.MathUtils.lerp(scissorRestX, cutStartX, liftEase);
          const scY = THREE.MathUtils.lerp(scissorRestY, firstCutY, liftEase);
          const scZ =
            THREE.MathUtils.lerp(scissorRestZ, 0.018, liftEase) +
            Math.sin(liftEase * Math.PI) * 0.024;
          this.scissorsProp.position.set(scX, scY, scZ);
          this.scissorsProp.rotation.set(
            THREE.MathUtils.lerp(0, 0.06, liftEase),
            0,
            THREE.MathUtils.lerp(scissorRestRotZ, Math.PI / 2, liftEase),
          );
          this.setScissorsJawOpen(THREE.MathUtils.lerp(0.11, 0.30, liftEase));

          // Right hand stays smoothly locked onto the scissor finger loops
          this.rightHand.position.set(scX + 0.056, scY - 0.008, scZ + 0.022);
          this.rightHand.rotation.set(0.38, -0.26, 0.46);
        }
      } else if (progress < 0.72) {
        // Phase 2: Strictly 3 smooth horizontal cuts dividing the vertical sheet into 4 strips!
        // Cut 0: between strip 0 & 1 | Cut 1: between strip 1 & 2 | Cut 2: between strip 2 & 3
        const cutSpan = 0.72 - 0.16;
        const cutNorm = (progress - 0.16) / cutSpan; // 0..1 across 3 cuts
        const cutFloat = cutNorm * 3;
        const cutIdx = Math.min(2, Math.floor(cutFloat));
        const localT = cutFloat - cutIdx; // 0..1 within current cut

        const cutYLevels = [
          baseStripY(0) - STRIP_H * 0.5,
          baseStripY(1) - STRIP_H * 0.5,
          baseStripY(2) - STRIP_H * 0.5,
        ];
        const activeCutY = cutYLevels[cutIdx];
        const prevCutY = cutIdx > 0 ? cutYLevels[cutIdx - 1] : activeCutY;

        // Smooth, unhurried return arc between cuts (0..0.24), then crisp steady cut across the sheet (0.24..1.0)
        let scX = cutStartX;
        let scY = activeCutY;
        let scZ = 0.018;
        let cutFrac = 0;
        let jawOpen = 0.30;
        let snipSqueeze = 0;

        if (cutIdx > 0 && localT < 0.24) {
          const hopT = localT / 0.24;
          const hopEase = hopT * hopT * (3 - 2 * hopT);
          scX = THREE.MathUtils.lerp(cutEndX, cutStartX, hopEase);
          scY = THREE.MathUtils.lerp(prevCutY, activeCutY, hopEase);
          scZ = 0.018 + Math.sin(hopEase * Math.PI) * 0.032;
          // Stay closed during lift, then open blades cleanly as approaching the right edge of the next cut
          jawOpen = hopT < 0.55 ? 0.05 : THREE.MathUtils.lerp(0.05, 0.30, (hopT - 0.55) / 0.45);
          cutFrac = 0;
        } else {
          if (cutIdx !== this.lastCutSoundIndex) {
            this.lastCutSoundIndex = cutIdx;
            callbacks.onPlayCutSound();
          }

          const sliceT = cutIdx > 0 ? (localT - 0.24) / 0.76 : localT;
          cutFrac = THREE.MathUtils.clamp(sliceT, 0, 1);
          const sweepEase = cutFrac * cutFrac * (3 - 2 * cutFrac);
          scX = THREE.MathUtils.lerp(cutStartX, cutEndX, sweepEase);
          scY = activeCutY;
          scZ = 0.015;

          // Smooth open -> snip -> open -> final closing snip across the sheet (ends cleanly closed at 0.03)
          const snipWave = Math.abs(Math.cos(cutFrac * Math.PI * 1.5));
          jawOpen = THREE.MathUtils.lerp(0.03, 0.30, snipWave);
          snipSqueeze = 1 - snipWave;
        }

        // Strict per-cut separation: a boundary ONLY separates AFTER the scissors pass through THAT cut!
        const GAP_SIZE = 0.017;
        const cutGapProgress = (boundaryIdx: number): number => {
          if (cutIdx > boundaryIdx) return 1;
          if (cutIdx < boundaryIdx) return 0;
          const partT = THREE.MathUtils.clamp((cutFrac - 0.62) / 0.38, 0, 1);
          return partT * partT * (3 - 2 * partT);
        };

        const gap01 = cutGapProgress(0) * GAP_SIZE; // Between strip 0 and strip 1
        const gap12 = cutGapProgress(1) * GAP_SIZE; // Between strip 1 and strip 2
        const gap23 = cutGapProgress(2) * GAP_SIZE; // Between strip 2 and strip 3

        // Uncut strips below the active cut stay anchored & 100% seamlessly fused; cut strips above shift cleanly upward
        const stripYOffsets = [
          gap01 + gap12 + gap23,
          gap12 + gap23,
          gap23,
          0,
        ];
        const stripSeparated = [
          gap01 > 0.002,
          gap12 > 0.002,
          gap23 > 0.002,
          gap23 > 0.002,
        ];

        for (let i = 0; i < 4; i++) {
          const subtlePaperFlex =
            i === cutIdx && cutFrac > 0 ? Math.sin(cutFrac * Math.PI * 2) * 0.002 : 0;

          this.sliceStrips[i].visible = true;
          this.sliceStrips[i].position.set(
            0,
            baseStripY(i) + stripYOffsets[i],
            0.006 + (stripSeparated[i] ? 0.0012 : 0) + subtlePaperFlex,
          );
          this.sliceStrips[i].rotation.set(0, 0, 0);
          this.sliceStrips[i].scale.set(1, 1, 1);
          // Only reveal crisp cut-edge shadow border on strips that have actually been severed!
          this.sliceBackings[i].visible = stripSeparated[i];
        }

        // Keep articulated scissors flat & aligned straight along the horizontal cut line
        this.scissorsProp.position.set(scX, scY, scZ);
        this.scissorsProp.rotation.set(0.06, 0, Math.PI / 2);
        this.setScissorsJawOpen(jawOpen);

        // Luminous slice seam tracing directly behind the cutting blades from right edge -> current cut tip
        const cutSeamCenterX = THREE.MathUtils.lerp(STRIP_W * 0.5, 0, cutFrac);
        this.cutLineMesh.position.set(cutSeamCenterX, activeCutY, 0.012);
        this.cutLineMesh.scale.set(Math.max(0.02, cutFrac), 1, 1);
        this.cutLineMat.opacity = cutFrac > 0.02 ? Math.sin(cutFrac * Math.PI) * 0.85 : 0;

        // Left hand steadies the left border of the vertical sheet near the active cut
        this.leftHand.position.set(-0.136, activeCutY * 0.35 + 0.025, 0.032);
        this.leftHand.rotation.set(0.35, 0.2, -0.25);

        // Right hand grips the scissor handles & gently squeezes in sync with the blades!
        this.rightHand.position.set(scX + 0.056, scY - 0.008, scZ + 0.022);
        this.rightHand.rotation.set(0.38 + snipSqueeze * 0.1, -0.26, 0.46 - snipSqueeze * 0.06);
      } else {
        // Phase 3 (0.72 -> 1.00): Place scissors neatly back down from Cut #3 onto the crate, then stack the 4 strips!
        this.cutLineMat.opacity = 0;
        const phase3Norm = (progress - 0.72) / 0.28; // 0..1
        const finalStripOffsets = [0.051, 0.034, 0.017, 0];

        // Put scissors back on crate during first 34% of Phase 3
        if (phase3Norm < 0.34) {
          const putT = phase3Norm / 0.34;
          const putEase = putT * putT * (3 - 2 * putT);
          const lastCutY = baseStripY(2) - STRIP_H * 0.5;
          const scX = THREE.MathUtils.lerp(cutEndX, scissorRestX, putEase);
          const scY = THREE.MathUtils.lerp(lastCutY, scissorRestY, putEase);
          const scZ =
            THREE.MathUtils.lerp(0.018, scissorRestZ, putEase) +
            Math.sin(putEase * Math.PI) * 0.032;
          this.scissorsProp.position.set(scX, scY, scZ);
          this.scissorsProp.rotation.set(
            THREE.MathUtils.lerp(0.06, 0, putEase),
            0,
            THREE.MathUtils.lerp(Math.PI / 2, scissorRestRotZ, putEase),
          );
          this.setScissorsJawOpen(THREE.MathUtils.lerp(0.04, 0.11, putEase));

          // Keep the 4 cleanly separated strips resting while scissors are set down
          for (let i = 0; i < 4; i++) {
            this.sliceStrips[i].visible = true;
            this.sliceStrips[i].position.set(0, baseStripY(i) + finalStripOffsets[i], 0.0072);
            this.sliceStrips[i].rotation.set(0, 0, 0);
            this.sliceStrips[i].scale.set(1, 1, 1);
            this.sliceBackings[i].visible = true;
          }

          this.leftHand.position.set(
            THREE.MathUtils.lerp(-0.132, restLeftX, putEase * 0.5),
            THREE.MathUtils.lerp(0.0, restLeftY, putEase * 0.5),
            THREE.MathUtils.lerp(0.032, restLeftZ, putEase * 0.5),
          );
          this.leftHand.rotation.set(0.45, 0.25, -0.3);

          this.rightHand.position.set(scX + 0.048, scY - 0.015, scZ + 0.026);
          this.rightHand.rotation.set(0.45, -0.3, 0.4);
        } else {
          // Scissors stay parked on the wooden crate while strips glide into the bottom-right vertical stack
          this.setScissorsRestPose();
          const stackNorm = (phase3Norm - 0.34) / 0.66; // 0..1

          for (let i = 0; i < 4; i++) {
            const staggerStart = i * 0.14;
            const localT = THREE.MathUtils.clamp((stackNorm - staggerStart) / 0.56, 0, 1);
            const ease = localT * localT * (3 - 2 * localT);

            const startX = 0;
            const startY = baseStripY(i) + finalStripOffsets[i];
            const startZ = 0.0072;

            const stackIndex = Math.min(MAX_VISIBLE_STACK - 1, savedStripsCount + i);
            const endX = STACK_BASE_X + stackIndex * 0.0005;
            const endY = STACK_BASE_Y + stackIndex * 0.0009;
            const endZ = STACK_BASE_Z + stackIndex * 0.0022;

            const arcZ = Math.sin(ease * Math.PI) * 0.055;
            this.sliceStrips[i].visible = true;
            this.sliceStrips[i].position.set(
              THREE.MathUtils.lerp(startX, endX, ease),
              THREE.MathUtils.lerp(startY, endY, ease),
              THREE.MathUtils.lerp(startZ, endZ, ease) + arcZ,
            );
            this.sliceStrips[i].rotation.set(0, 0, THREE.MathUtils.lerp(0, Math.PI / 2, ease));
            const sx = THREE.MathUtils.lerp(1, 0.88, ease);
            const sy = THREE.MathUtils.lerp(1, 0.92, ease);
            this.sliceStrips[i].scale.set(sx, sy, 1);
            this.sliceBackings[i].visible = true;
          }

          const ease = stackNorm * stackNorm * (3 - 2 * stackNorm);
          this.leftHand.position.set(
            THREE.MathUtils.lerp(-0.17, restLeftX, ease),
            THREE.MathUtils.lerp(restLeftY * 0.5, restLeftY, ease),
            THREE.MathUtils.lerp(0.044, restLeftZ, ease),
          );
          this.leftHand.rotation.set(0.5, 0.3, -0.32);

          this.rightHand.position.set(
            THREE.MathUtils.lerp(scissorRestX + 0.03, STACK_BASE_X + 0.03, ease),
            THREE.MathUtils.lerp(scissorRestY - 0.02, STACK_BASE_Y - 0.04, ease),
            THREE.MathUtils.lerp(0.042, 0.055, ease),
          );
          this.rightHand.rotation.set(0.48, -0.3, 0.32);
        }
      }
      return;
    }

    if (stage === 'folding') {
      this.slicingGroup.visible = false;
      this.cutLineMat.opacity = 0;
      this.setScissorsRestPose();

      // --- BOOSTED CRAFT ANIMATION: Quick grab -> CLAP/SLAP + TWIST with both hands -> rapid mouth saliva swipe! ---
      if (craftBoostActive) {
        if (progress < 0.16) {
          const t = progress / 0.16;
          const ease = t * t * (3 - 2 * t);
          this.foldingStrip.visible = true;
          this.craftedDart.visible = false;
          this.foldingStrip.position.set(
            THREE.MathUtils.lerp(STACK_BASE_X, 0, ease),
            THREE.MathUtils.lerp(STACK_BASE_Y, -0.005, ease),
            THREE.MathUtils.lerp(STACK_BASE_Z + 0.015, 0.028, ease) + Math.sin(ease * Math.PI) * 0.035,
          );
          this.foldingStrip.rotation.set(0, 0, THREE.MathUtils.lerp(0, 0.35, ease));
          this.foldingStrip.scale.set(1, 1, 1);

          // Wind both hands wide apart ready to CLAP/SLAP the paper!
          this.leftHand.position.set(THREE.MathUtils.lerp(restLeftX, -0.135, ease), -0.01, 0.052);
          this.leftHand.rotation.set(0.22, 0.78, -0.2);
          this.rightHand.position.set(THREE.MathUtils.lerp(STACK_BASE_X, 0.135, ease), -0.01, 0.052);
          this.rightHand.rotation.set(0.22, -0.78, 0.2);
        } else if (progress < 0.52) {
          // Clap / slap both hands together & brisk counter-twist -> white paper dart pops out immediately!
          const t = (progress - 0.16) / 0.36;
          if (t < 0.36) {
            // Fast slap-clap inward
            const clapT = t / 0.36;
            const clapEase = clapT * clapT;
            const xDist = THREE.MathUtils.lerp(0.135, 0.024, clapEase);
            this.foldingStrip.visible = true;
            this.craftedDart.visible = false;
            this.foldingStrip.position.set(0, -0.005, 0.028);
            this.foldingStrip.scale.set(THREE.MathUtils.lerp(1, 0.25, clapEase), 1, 1);
            this.leftHand.position.set(-xDist, -0.005, 0.048);
            this.leftHand.rotation.set(0.2, 0.92, -0.15);
            this.rightHand.position.set(xDist, -0.005, 0.048);
            this.rightHand.rotation.set(0.2, -0.92, 0.15);
          } else {
            // Impact sound on slap + swift hands-together twist revealing the finished dart!
            if (!this.foldSoundPlayed) {
              this.foldSoundPlayed = true;
              callbacks.onPlayPaperFold();
            }
            const twistT = (t - 0.36) / 0.64;
            const twistWave = Math.sin(twistT * Math.PI * 2);
            this.foldingStrip.visible = false;
            this.craftedDart.visible = true;
            this.craftedDart.position.set(0, 0.0, 0.036);
            this.craftedDart.rotation.set(0.2, -0.45 + twistT * 2.2, -0.35);
            this.craftedDart.scale.setScalar(THREE.MathUtils.lerp(0.55, 1.05, Math.min(1, twistT * 2)));

            this.leftHand.position.set(-0.036 - twistT * 0.04, -0.005 + twistWave * 0.018, 0.048);
            this.leftHand.rotation.set(0.25 + twistWave * 0.38, 0.72, -0.35);
            this.rightHand.position.set(0.036 + twistT * 0.02, -0.005 - twistWave * 0.018, 0.048);
            this.rightHand.rotation.set(0.25 - twistWave * 0.38, -0.72, 0.35);
          }
        } else {
          // Rapid mouth saliva swipe left -> right & ready to launch straight up!
          this.foldingStrip.visible = false;
          this.craftedDart.visible = true;
          this.craftedDart.scale.setScalar(1.0);
          const t = (progress - 0.52) / 0.48;

          if (t < 0.22) {
            const lt = t / 0.22;
            const ease = lt * lt * (3 - 2 * lt);
            const dx = THREE.MathUtils.lerp(0, -0.1, ease);
            const dy = THREE.MathUtils.lerp(0, 0.048, ease);
            const dz = THREE.MathUtils.lerp(0.036, 0.255, ease);
            this.craftedDart.position.set(dx, dy, dz);
            this.craftedDart.rotation.set(0.08, Math.PI * 0.5, 0.06);
            this.leftHand.position.set(THREE.MathUtils.lerp(-0.08, restLeftX, ease), -0.095, 0.055);
            this.rightHand.position.set(dx + 0.045, dy - 0.035, dz + 0.015);
          } else {
            if (!this.lickSoundPlayed) {
              this.lickSoundPlayed = true;
              callbacks.onPlayDartLick();
            }
            const st = (t - 0.22) / 0.78;
            const sweepEase = st * st * (3 - 2 * st);
            const dx = THREE.MathUtils.lerp(-0.1, 0.11, sweepEase);
            const dy = 0.048 + Math.sin(sweepEase * Math.PI) * 0.014;
            const dz = THREE.MathUtils.lerp(0.255, 0.08, Math.max(0, (st - 0.65) / 0.35));
            this.craftedDart.position.set(dx, dy, dz);
            this.craftedDart.rotation.set(0.12, Math.PI * 0.5 - sweepEase * 0.8, -0.2);
            this.leftHand.position.set(restLeftX, restLeftY, restLeftZ);
            this.rightHand.position.set(dx + 0.045, dy - 0.035, dz + 0.015);
          }
        }
        return;
      }

      if (progress < 0.16) {
        // Phase 1: Pull one vertical strip from bottom-right stack to center of crate
        const t = progress / 0.16;
        const ease = t * t * (3 - 2 * t);

        this.foldingStrip.visible = true;
        this.craftedDart.visible = false;

        this.foldingStrip.position.set(
          THREE.MathUtils.lerp(STACK_BASE_X, 0, ease),
          THREE.MathUtils.lerp(STACK_BASE_Y, -0.01, ease),
          THREE.MathUtils.lerp(STACK_BASE_Z + 0.015, 0.025, ease) + Math.sin(ease * Math.PI) * 0.04,
        );
        this.foldingStrip.rotation.set(0, 0, THREE.MathUtils.lerp(0, 0.42, ease));
        this.foldingStrip.scale.set(1, 1, 1);

        // Both hands glide to meet over the strip in the center
        this.leftHand.position.set(
          THREE.MathUtils.lerp(restLeftX, -0.052, ease),
          THREE.MathUtils.lerp(restLeftY, -0.015, ease),
          THREE.MathUtils.lerp(restLeftZ, 0.048, ease),
        );
        this.leftHand.rotation.set(0.32, 0.55, -0.45);

        this.rightHand.position.set(
          THREE.MathUtils.lerp(STACK_BASE_X + 0.02, 0.052, ease),
          THREE.MathUtils.lerp(STACK_BASE_Y - 0.02, -0.015, ease),
          THREE.MathUtils.lerp(0.055, 0.048, ease),
        );
        this.rightHand.rotation.set(0.32, -0.55, 0.45);
      } else if (progress < 0.58) {
        // Phase 2: Both hands actively fold & roll the white paper strip into a crisp white cone dart!
        if (!this.foldSoundPlayed) {
          this.foldSoundPlayed = true;
          callbacks.onPlayPaperFold();
        }
        const t = (progress - 0.16) / (0.58 - 0.16); // 0..1

        // Strip narrows and curls tightly into the emerging cone
        this.foldingStrip.visible = t < 0.68;
        const stripShrink = Math.max(0.08, 1 - t / 0.68);
        this.foldingStrip.position.set(0, -0.01, 0.024);
        this.foldingStrip.rotation.set(t * 2.2, t * 4.5, 0.42 + t * 0.8);
        this.foldingStrip.scale.set(stripShrink, 0.85 + stripShrink * 0.15, 1);

        // Pure white paper cone dart materializes cleanly between the rolling hands!
        const dartAppear = THREE.MathUtils.clamp((t - 0.28) / 0.52, 0, 1);
        const dartScale = dartAppear * dartAppear * (3 - 2 * dartAppear);
        this.craftedDart.visible = dartAppear > 0.02;
        this.craftedDart.position.set(0, -0.005, 0.028);
        this.craftedDart.rotation.set(0.25, -0.55 + t * 2.4, -0.35);
        this.craftedDart.scale.setScalar(Math.max(0.05, dartScale));

        // Hands perform tactile counter-rolling & pinching choreography around the paper cone
        const rollWave = Math.sin(t * Math.PI * 6);
        const pinch = Math.sin(t * Math.PI) * 0.014;
        this.leftHand.position.set(
          -0.048 + pinch,
          -0.012 + rollWave * 0.011,
          0.046 + Math.cos(t * Math.PI * 6) * 0.008,
        );
        this.leftHand.rotation.set(0.28 + rollWave * 0.28, 0.65, -0.5 + rollWave * 0.18);

        this.rightHand.position.set(
          0.048 - pinch,
          -0.012 - rollWave * 0.011,
          0.046 - Math.cos(t * Math.PI * 6) * 0.008,
        );
        this.rightHand.rotation.set(0.28 - rollWave * 0.28, -0.65, 0.5 - rollWave * 0.18);
      } else if (progress < 0.92) {
        // Phase 3 (0.58 -> 0.92): Bring rolled dart toward the camera (mouth) and swipe LEFT -> RIGHT with saliva-seal sound!
        this.foldingStrip.visible = false;
        this.craftedDart.visible = true;
        this.craftedDart.scale.setScalar(1.0);

        const t = (progress - 0.58) / (0.92 - 0.58); // 0..1

        if (t < 0.28) {
          // 3a: Lift dart smoothly toward camera & position at left side of mouth
          const lt = t / 0.28;
          const ease = lt * lt * (3 - 2 * lt);
          const dx = THREE.MathUtils.lerp(0, -0.105, ease);
          const dy = THREE.MathUtils.lerp(-0.005, 0.048, ease);
          const dz = THREE.MathUtils.lerp(0.028, 0.255, ease);

          this.craftedDart.position.set(dx, dy, dz);
          this.craftedDart.rotation.set(
            THREE.MathUtils.lerp(0.25, 0.06, ease),
            THREE.MathUtils.lerp(1.85, Math.PI * 0.5, ease),
            THREE.MathUtils.lerp(-0.35, 0.08, ease),
          );

          // Left hand relaxes back slightly while right hand carries the dart to the mouth
          this.leftHand.position.set(
            THREE.MathUtils.lerp(-0.048, -0.155, ease),
            THREE.MathUtils.lerp(-0.012, -0.095, ease),
            THREE.MathUtils.lerp(0.046, 0.055, ease),
          );
          this.leftHand.rotation.set(0.45, 0.35, -0.35);

          this.rightHand.position.set(dx + 0.045, dy - 0.036, dz + 0.015);
          this.rightHand.rotation.set(0.18, -0.42, 0.26);
        } else if (t < 0.80) {
          // 3b: Classic saliva-seal swipe across the mouth from LEFT -> RIGHT!
          if (!this.lickSoundPlayed) {
            this.lickSoundPlayed = true;
            callbacks.onPlayDartLick();
          }
          const st = (t - 0.28) / (0.80 - 0.28);
          const sweepEase = st * st * (3 - 2 * st);

          const dx = THREE.MathUtils.lerp(-0.105, 0.11, sweepEase);
          const dy = 0.048 + Math.sin(sweepEase * Math.PI) * 0.012;
          const dz = 0.255 + Math.sin(sweepEase * Math.PI) * 0.032;

          this.craftedDart.position.set(dx, dy, dz);
          // Subtle roll along the paper seam as it glides left -> right
          this.craftedDart.rotation.set(
            0.06 + Math.sin(sweepEase * Math.PI) * 0.35,
            Math.PI * 0.5,
            0.08 - sweepEase * 0.16,
          );

          this.leftHand.position.set(-0.155, -0.095, 0.055);
          this.leftHand.rotation.set(0.45, 0.35, -0.35);

          this.rightHand.position.set(dx + 0.045, dy - 0.036, dz + 0.015);
          this.rightHand.rotation.set(0.18, -0.42 + sweepEase * 0.22, 0.26 - sweepEase * 0.12);
        } else {
          // 3c: Pull sealed dart neatly back into showcase launch position
          const rt = (t - 0.80) / 0.20;
          const ease = rt * rt * (3 - 2 * rt);

          const dx = THREE.MathUtils.lerp(0.11, 0.02, ease);
          const dy = THREE.MathUtils.lerp(0.048, 0.018, ease);
          const dz = THREE.MathUtils.lerp(0.255, 0.052, ease);

          this.craftedDart.position.set(dx, dy, dz);
          this.craftedDart.rotation.set(
            THREE.MathUtils.lerp(0.06, 0.24, ease),
            THREE.MathUtils.lerp(Math.PI * 0.5, -0.55, ease),
            THREE.MathUtils.lerp(-0.08, -0.45, ease),
          );

          this.leftHand.position.set(-0.155, -0.095, 0.055);
          this.leftHand.rotation.set(0.45, 0.35, -0.35);

          this.rightHand.position.set(
            THREE.MathUtils.lerp(0.155, 0.115, ease),
            THREE.MathUtils.lerp(0.012, -0.05, ease),
            THREE.MathUtils.lerp(0.27, 0.055, ease),
          );
          this.rightHand.rotation.set(0.35, -0.42, 0.32);
        }
      } else {
        // Phase 4 (0.92 -> 1.00): Crisp sealed gleam just before launching up-right to the ammo HUD!
        const t = (progress - 0.92) / 0.08;
        const ease = t * t * (3 - 2 * t);

        this.foldingStrip.visible = false;
        this.craftedDart.visible = true;
        this.craftedDart.position.set(0.02, 0.018, 0.052);
        this.craftedDart.rotation.set(0.24, -0.55 - ease * 0.25, -0.45);
        this.craftedDart.scale.setScalar(1.0 + Math.sin(ease * Math.PI) * 0.12);

        this.leftHand.position.set(-0.155, -0.095, 0.055);
        this.leftHand.rotation.set(0.45, 0.35, -0.35);

        this.rightHand.position.set(0.115, -0.05, 0.055);
        this.rightHand.rotation.set(0.35, -0.42, 0.32);
      }
      return;
    }

    if (stage === 'flying_to_hud') {
      // Finished pure white dart arcs gracefully UP & RIGHT straight toward the top-right ammo counter!
      this.slicingGroup.visible = false;
      this.foldingStrip.visible = false;
      this.craftedDart.visible = true;
      this.cutLineMat.opacity = 0;
      this.setScissorsRestPose();

      const ease = progress * progress * (3 - 2 * progress);
      // Curved trajectory from sealed showcase spot up to top-right HUD corner
      const x = THREE.MathUtils.lerp(0.02, 0.36, ease);
      const y = THREE.MathUtils.lerp(0.018, 0.25, ease) + Math.sin(ease * Math.PI) * 0.045;
      const z = THREE.MathUtils.lerp(0.052, 0.09, ease);

      this.craftedDart.position.set(x, y, z);
      // Point dart tip diagonally up-right toward the ammo HUD while gently spinning
      this.craftedDart.rotation.set(0.45, -0.95, -0.62 + progress * 3.2);
      const shrink = THREE.MathUtils.lerp(1.0, 0.32, Math.pow(progress, 1.8));
      this.craftedDart.scale.setScalar(shrink);

      // Hands smoothly relax back to the sides of the crate
      this.leftHand.position.set(
        THREE.MathUtils.lerp(-0.155, restLeftX, ease),
        THREE.MathUtils.lerp(-0.095, restLeftY, ease),
        THREE.MathUtils.lerp(0.055, restLeftZ, ease),
      );
      this.leftHand.rotation.set(0.55, 0.35, -0.35);

      this.rightHand.position.set(
        THREE.MathUtils.lerp(0.115, restRightX, ease),
        THREE.MathUtils.lerp(-0.05, restRightY, ease),
        THREE.MathUtils.lerp(0.055, restRightZ, ease),
      );
      this.rightHand.rotation.set(0.55, -0.35, 0.35);
    }
  }

  public dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
