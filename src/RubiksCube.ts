import * as THREE from 'three';
import Cube from 'cubejs';

const COLORS = {
  white: 0xffffff,
  yellow: 0xffff00,
  red: 0xff0000,
  orange: 0xff8c00,
  blue: 0x0000ff,
  green: 0x00ff00,
  black: 0x111111,
};

// Face colors mapping for cubejs: U=White, R=Red, F=Blue, D=Yellow, L=Orange, B=Green
const FACE_COLORS: Record<string, number> = {
  U: COLORS.white,
  D: COLORS.yellow,
  R: COLORS.red,
  L: COLORS.orange,
  F: COLORS.blue,
  B: COLORS.green,
};

export type MoveKey = 'R' | "R'" | 'L' | "L'" | 'U' | "U'" | 'D' | "D'" | 'F' | "F'" | 'B' | "B'" | 'R2' | 'L2' | 'U2' | 'D2' | 'F2' | 'B2';

interface MoveConfig {
  axis: 'x' | 'y' | 'z';
  layer: number;
  angle: number;
}

const MOVES: Record<MoveKey, MoveConfig> = {
  R: { axis: 'x', layer: 1, angle: -Math.PI / 2 },
  "R'": { axis: 'x', layer: 1, angle: Math.PI / 2 },
  R2: { axis: 'x', layer: 1, angle: Math.PI },
  L: { axis: 'x', layer: -1, angle: Math.PI / 2 },
  "L'": { axis: 'x', layer: -1, angle: -Math.PI / 2 },
  L2: { axis: 'x', layer: -1, angle: Math.PI },
  U: { axis: 'y', layer: 1, angle: -Math.PI / 2 },
  "U'": { axis: 'y', layer: 1, angle: Math.PI / 2 },
  U2: { axis: 'y', layer: 1, angle: Math.PI },
  D: { axis: 'y', layer: -1, angle: Math.PI / 2 },
  "D'": { axis: 'y', layer: -1, angle: -Math.PI / 2 },
  D2: { axis: 'y', layer: -1, angle: Math.PI },
  F: { axis: 'z', layer: 1, angle: -Math.PI / 2 },
  "F'": { axis: 'z', layer: 1, angle: Math.PI / 2 },
  F2: { axis: 'z', layer: 1, angle: Math.PI },
  B: { axis: 'z', layer: -1, angle: Math.PI / 2 },
  "B'": { axis: 'z', layer: -1, angle: -Math.PI / 2 },
  B2: { axis: 'z', layer: -1, angle: Math.PI },
};

// Cubie structure to track position and colors
interface CubieData {
  mesh: THREE.Mesh;
  // Current position in grid (-1, 0, 1 for each axis)
  position: { x: number; y: number; z: number };
  // Face colors indexed by Three.js material order: +x, -x, +y, -y, +z, -z
  faceColors: [string, string, string, string, string, string];
}

export class RubiksCube {
  group: THREE.Group;
  private cubies: CubieData[] = [];
  private isAnimating = false;
  private animationQueue: MoveKey[] = [];
  private rotationGroup: THREE.Group;
  private readonly cubieSize = 1;
  private readonly gap = 0.05;
  private cubeState: Cube;
  private solverReady = false;
  private onSolveComplete?: () => void;

  constructor() {
    this.group = new THREE.Group();
    this.rotationGroup = new THREE.Group();
    this.group.add(this.rotationGroup);
    this.cubeState = new Cube();
    this.createCube();
    this.initSolver();
  }

  private async initSolver(): Promise<void> {
    // Initialize the solver tables (this takes a moment)
    Cube.initSolver();
    this.solverReady = true;
    console.log('Solver ready!');
  }

  private createCubieMaterials(x: number, y: number, z: number): [THREE.MeshStandardMaterial[], [string, string, string, string, string, string]] {
    const materials: THREE.MeshStandardMaterial[] = [];
    const faceColors: [string, string, string, string, string, string] = ['', '', '', '', '', ''];

    // Right (+x) - R face
    const rightColor = x === 1 ? 'R' : '';
    faceColors[0] = rightColor;
    materials.push(new THREE.MeshStandardMaterial({
      color: rightColor ? FACE_COLORS[rightColor] : COLORS.black,
    }));

    // Left (-x) - L face
    const leftColor = x === -1 ? 'L' : '';
    faceColors[1] = leftColor;
    materials.push(new THREE.MeshStandardMaterial({
      color: leftColor ? FACE_COLORS[leftColor] : COLORS.black,
    }));

    // Top (+y) - U face
    const topColor = y === 1 ? 'U' : '';
    faceColors[2] = topColor;
    materials.push(new THREE.MeshStandardMaterial({
      color: topColor ? FACE_COLORS[topColor] : COLORS.black,
    }));

    // Bottom (-y) - D face
    const bottomColor = y === -1 ? 'D' : '';
    faceColors[3] = bottomColor;
    materials.push(new THREE.MeshStandardMaterial({
      color: bottomColor ? FACE_COLORS[bottomColor] : COLORS.black,
    }));

    // Front (+z) - F face
    const frontColor = z === 1 ? 'F' : '';
    faceColors[4] = frontColor;
    materials.push(new THREE.MeshStandardMaterial({
      color: frontColor ? FACE_COLORS[frontColor] : COLORS.black,
    }));

    // Back (-z) - B face
    const backColor = z === -1 ? 'B' : '';
    faceColors[5] = backColor;
    materials.push(new THREE.MeshStandardMaterial({
      color: backColor ? FACE_COLORS[backColor] : COLORS.black,
    }));

    return [materials, faceColors];
  }

  private createCube(): void {
    const size = this.cubieSize;
    const offset = size + this.gap;

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const geometry = new THREE.BoxGeometry(size, size, size);
          const [materials, faceColors] = this.createCubieMaterials(x, y, z);
          const mesh = new THREE.Mesh(geometry, materials);

          // Add beveled edges effect
          const edges = new THREE.EdgesGeometry(geometry);
          const line = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 })
          );
          mesh.add(line);

          mesh.position.set(x * offset, y * offset, z * offset);

          const cubieData: CubieData = {
            mesh,
            position: { x, y, z },
            faceColors,
          };

          this.cubies.push(cubieData);
          this.group.add(mesh);
        }
      }
    }
  }

  private getCubiesForMove(move: MoveConfig): CubieData[] {
    const threshold = 0.5;
    const offset = this.cubieSize + this.gap;
    return this.cubies.filter((cubie) => {
      const pos = cubie.mesh.position;
      switch (move.axis) {
        case 'x':
          return Math.abs(pos.x - move.layer * offset) < threshold;
        case 'y':
          return Math.abs(pos.y - move.layer * offset) < threshold;
        case 'z':
          return Math.abs(pos.z - move.layer * offset) < threshold;
      }
    });
  }

  move(moveKey: MoveKey): void {
    this.animationQueue.push(moveKey);
    this.processQueue();
  }

  private processQueue(): void {
    if (this.isAnimating || this.animationQueue.length === 0) {
      if (!this.isAnimating && this.animationQueue.length === 0 && this.onSolveComplete) {
        this.onSolveComplete();
        this.onSolveComplete = undefined;
      }
      return;
    }

    const moveKey = this.animationQueue.shift()!;
    const moveConfig = MOVES[moveKey];
    const cubies = this.getCubiesForMove(moveConfig);

    // Update the cube state for solver
    this.updateCubeState(moveKey);

    this.isAnimating = true;

    // Move cubies to rotation group
    cubies.forEach((cubie) => {
      this.group.remove(cubie.mesh);
      this.rotationGroup.add(cubie.mesh);
    });

    // Animate rotation
    const duration = 150;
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

  private updateCubeState(moveKey: MoveKey): void {
    // Convert our move notation to cubejs notation
    const cubeJsMove = moveKey.replace("'", "'");
    this.cubeState.move(cubeJsMove);
  }

  private finishRotation(cubies: CubieData[]): void {
    const offset = this.cubieSize + this.gap;

    // Apply rotation to cubies and move them back
    cubies.forEach((cubie) => {
      // Get world position/rotation
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      cubie.mesh.getWorldPosition(worldPos);
      cubie.mesh.getWorldQuaternion(worldQuat);

      // Remove from rotation group
      this.rotationGroup.remove(cubie.mesh);

      // Add back to main group with corrected transform
      this.group.add(cubie.mesh);
      cubie.mesh.position.copy(worldPos);
      cubie.mesh.quaternion.copy(worldQuat);

      // Snap to grid and update logical position
      cubie.mesh.position.x = Math.round(cubie.mesh.position.x / offset) * offset;
      cubie.mesh.position.y = Math.round(cubie.mesh.position.y / offset) * offset;
      cubie.mesh.position.z = Math.round(cubie.mesh.position.z / offset) * offset;

      cubie.position = {
        x: Math.round(cubie.mesh.position.x / offset),
        y: Math.round(cubie.mesh.position.y / offset),
        z: Math.round(cubie.mesh.position.z / offset),
      };
    });

    // Reset rotation group
    this.rotationGroup.rotation.set(0, 0, 0);

    this.isAnimating = false;
    this.processQueue();
  }

  private easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  shuffle(moves = 20): void {
    const moveKeys: MoveKey[] = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"];
    for (let i = 0; i < moves; i++) {
      const randomMove = moveKeys[Math.floor(Math.random() * moveKeys.length)];
      this.move(randomMove);
    }
  }

  async solve(): Promise<string> {
    if (!this.solverReady) {
      console.log('Solver not ready yet, please wait...');
      return 'Solver initializing...';
    }

    if (this.isAnimating || this.animationQueue.length > 0) {
      console.log('Please wait for current moves to complete');
      return 'Please wait...';
    }

    // Get solution from Kociemba algorithm
    const solution = this.cubeState.solve();

    if (!solution) {
      return 'Already solved!';
    }

    console.log('Solution:', solution);

    // Parse and execute solution moves
    const solutionMoves = this.parseSolution(solution);

    return new Promise((resolve) => {
      this.onSolveComplete = () => {
        resolve(`Solved in ${solutionMoves.length} moves!`);
      };

      solutionMoves.forEach((move) => {
        this.move(move);
      });

      if (solutionMoves.length === 0) {
        resolve('Already solved!');
      }
    });
  }

  private parseSolution(solution: string): MoveKey[] {
    const moves: MoveKey[] = [];
    const tokens = solution.trim().split(/\s+/);

    for (const token of tokens) {
      if (!token) continue;

      // Handle moves like R, R', R2, etc.
      if (token.endsWith('2')) {
        const base = token.slice(0, -1);
        moves.push((base + '2') as MoveKey);
      } else if (token.endsWith("'")) {
        moves.push(token as MoveKey);
      } else {
        moves.push(token as MoveKey);
      }
    }

    return moves;
  }

  isSolverReady(): boolean {
    return this.solverReady;
  }

  isBusy(): boolean {
    return this.isAnimating || this.animationQueue.length > 0;
  }

  reset(): void {
    this.animationQueue = [];
    this.cubies.forEach((cubie) => {
      this.group.remove(cubie.mesh);
    });
    this.cubies = [];
    this.cubeState = new Cube();
    this.createCube();
  }
}
