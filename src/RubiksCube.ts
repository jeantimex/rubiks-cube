import * as THREE from 'three';

const COLORS = {
  white: 0xffffff,
  yellow: 0xffff00,
  red: 0xff0000,
  orange: 0xff8c00,
  blue: 0x0000ff,
  green: 0x00ff00,
  black: 0x111111,
};

type MoveKey = 'R' | "R'" | 'L' | "L'" | 'U' | "U'" | 'D' | "D'" | 'F' | "F'" | 'B' | "B'";

interface MoveConfig {
  axis: 'x' | 'y' | 'z';
  layer: number;
  angle: number;
}

const MOVES: Record<MoveKey, MoveConfig> = {
  R: { axis: 'x', layer: 1, angle: -Math.PI / 2 },
  "R'": { axis: 'x', layer: 1, angle: Math.PI / 2 },
  L: { axis: 'x', layer: -1, angle: Math.PI / 2 },
  "L'": { axis: 'x', layer: -1, angle: -Math.PI / 2 },
  U: { axis: 'y', layer: 1, angle: -Math.PI / 2 },
  "U'": { axis: 'y', layer: 1, angle: Math.PI / 2 },
  D: { axis: 'y', layer: -1, angle: Math.PI / 2 },
  "D'": { axis: 'y', layer: -1, angle: -Math.PI / 2 },
  F: { axis: 'z', layer: 1, angle: -Math.PI / 2 },
  "F'": { axis: 'z', layer: 1, angle: Math.PI / 2 },
  B: { axis: 'z', layer: -1, angle: Math.PI / 2 },
  "B'": { axis: 'z', layer: -1, angle: -Math.PI / 2 },
};

export class RubiksCube {
  group: THREE.Group;
  private cubies: THREE.Mesh[] = [];
  private isAnimating = false;
  private animationQueue: MoveKey[] = [];
  private rotationGroup: THREE.Group;
  private readonly cubieSize = 1;
  private readonly gap = 0.05;

  constructor() {
    this.group = new THREE.Group();
    this.rotationGroup = new THREE.Group();
    this.group.add(this.rotationGroup);
    this.createCube();
  }

  private createCubieMaterials(x: number, y: number, z: number): THREE.MeshStandardMaterial[] {
    const materials: THREE.MeshStandardMaterial[] = [];

    // Right (+x) - Red
    materials.push(new THREE.MeshStandardMaterial({
      color: x === 1 ? COLORS.red : COLORS.black,
    }));
    // Left (-x) - Orange
    materials.push(new THREE.MeshStandardMaterial({
      color: x === -1 ? COLORS.orange : COLORS.black,
    }));
    // Top (+y) - White
    materials.push(new THREE.MeshStandardMaterial({
      color: y === 1 ? COLORS.white : COLORS.black,
    }));
    // Bottom (-y) - Yellow
    materials.push(new THREE.MeshStandardMaterial({
      color: y === -1 ? COLORS.yellow : COLORS.black,
    }));
    // Front (+z) - Blue
    materials.push(new THREE.MeshStandardMaterial({
      color: z === 1 ? COLORS.blue : COLORS.black,
    }));
    // Back (-z) - Green
    materials.push(new THREE.MeshStandardMaterial({
      color: z === -1 ? COLORS.green : COLORS.black,
    }));

    return materials;
  }

  private createCube(): void {
    const size = this.cubieSize;
    const offset = size + this.gap;

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const geometry = new THREE.BoxGeometry(size, size, size);
          const materials = this.createCubieMaterials(x, y, z);
          const cubie = new THREE.Mesh(geometry, materials);

          // Add beveled edges effect
          const edges = new THREE.EdgesGeometry(geometry);
          const line = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 })
          );
          cubie.add(line);

          cubie.position.set(x * offset, y * offset, z * offset);
          cubie.userData = { originalPosition: { x, y, z } };

          this.cubies.push(cubie);
          this.group.add(cubie);
        }
      }
    }
  }

  private getCubiesForMove(move: MoveConfig): THREE.Mesh[] {
    const threshold = 0.5;
    return this.cubies.filter((cubie) => {
      const pos = cubie.position;
      switch (move.axis) {
        case 'x':
          return Math.abs(pos.x - move.layer * (this.cubieSize + this.gap)) < threshold;
        case 'y':
          return Math.abs(pos.y - move.layer * (this.cubieSize + this.gap)) < threshold;
        case 'z':
          return Math.abs(pos.z - move.layer * (this.cubieSize + this.gap)) < threshold;
      }
    });
  }

  move(moveKey: MoveKey): void {
    this.animationQueue.push(moveKey);
    this.processQueue();
  }

  private processQueue(): void {
    if (this.isAnimating || this.animationQueue.length === 0) return;

    const moveKey = this.animationQueue.shift()!;
    const moveConfig = MOVES[moveKey];
    const cubies = this.getCubiesForMove(moveConfig);

    this.isAnimating = true;

    // Move cubies to rotation group
    cubies.forEach((cubie) => {
      this.group.remove(cubie);
      this.rotationGroup.add(cubie);
    });

    // Animate rotation
    const duration = 200;
    const startTime = Date.now();
    const startRotation = this.rotationGroup.rotation.clone();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = this.easeInOutCubic(progress);

      switch (moveConfig.axis) {
        case 'x':
          this.rotationGroup.rotation.x = startRotation.x + moveConfig.angle * eased;
          break;
        case 'y':
          this.rotationGroup.rotation.y = startRotation.y + moveConfig.angle * eased;
          break;
        case 'z':
          this.rotationGroup.rotation.z = startRotation.z + moveConfig.angle * eased;
          break;
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this.finishRotation(cubies);
      }
    };

    requestAnimationFrame(animate);
  }

  private finishRotation(cubies: THREE.Mesh[]): void {
    // Apply rotation to cubies and move them back
    cubies.forEach((cubie) => {
      // Get world position/rotation
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      cubie.getWorldPosition(worldPos);
      cubie.getWorldQuaternion(worldQuat);

      // Remove from rotation group
      this.rotationGroup.remove(cubie);

      // Add back to main group with corrected transform
      this.group.add(cubie);
      cubie.position.copy(worldPos);
      cubie.quaternion.copy(worldQuat);

      // Snap to grid
      this.snapToGrid(cubie);
    });

    // Reset rotation group
    this.rotationGroup.rotation.set(0, 0, 0);

    this.isAnimating = false;
    this.processQueue();
  }

  private snapToGrid(cubie: THREE.Mesh): void {
    const offset = this.cubieSize + this.gap;
    cubie.position.x = Math.round(cubie.position.x / offset) * offset;
    cubie.position.y = Math.round(cubie.position.y / offset) * offset;
    cubie.position.z = Math.round(cubie.position.z / offset) * offset;
  }

  private easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  shuffle(moves = 20): void {
    const moveKeys = Object.keys(MOVES) as MoveKey[];
    for (let i = 0; i < moves; i++) {
      const randomMove = moveKeys[Math.floor(Math.random() * moveKeys.length)];
      this.move(randomMove);
    }
  }

  reset(): void {
    this.animationQueue = [];
    this.cubies.forEach((cubie) => {
      this.group.remove(cubie);
    });
    this.cubies = [];
    this.createCube();
  }
}
