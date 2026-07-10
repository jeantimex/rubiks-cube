import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RubiksCube, MoveKey } from './RubiksCube';

// Scene setup
const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(5, 5, 7);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setClearColor(0x1a1a2e);
document.getElementById('app')!.appendChild(renderer.domElement);

// Orbit controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enablePan = false;
controls.minDistance = 5;
controls.maxDistance = 15;

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const directionalLight1 = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight1.position.set(5, 10, 5);
scene.add(directionalLight1);

const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.4);
directionalLight2.position.set(-5, -5, -5);
scene.add(directionalLight2);

// Create Rubik's cube
const rubiksCube = new RubiksCube();
scene.add(rubiksCube.group);

// UI elements
const solveBtn = document.getElementById('solve') as HTMLButtonElement;
const statusDiv = document.getElementById('status') as HTMLDivElement;

// Show status message
function showStatus(message: string, duration = 3000): void {
  statusDiv.textContent = message;
  statusDiv.style.display = 'block';
  if (duration > 0) {
    setTimeout(() => {
      statusDiv.style.display = 'none';
    }, duration);
  }
}

// Check solver readiness
function checkSolverReady(): void {
  if (rubiksCube.isSolverReady()) {
    solveBtn.disabled = false;
    showStatus('Solver ready!', 2000);
  } else {
    setTimeout(checkSolverReady, 100);
  }
}

// Start checking for solver readiness
showStatus('Initializing solver...', 0);
checkSolverReady();

// Handle window resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Button controls
document.querySelectorAll<HTMLButtonElement>('.move-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const move = btn.dataset.move as MoveKey;
    rubiksCube.move(move);
  });
});

document.getElementById('shuffle')!.addEventListener('click', () => {
  rubiksCube.shuffle();
});

// Solve button
solveBtn.addEventListener('click', async () => {
  if (rubiksCube.isBusy()) {
    showStatus('Please wait for current moves to complete...');
    return;
  }

  solveBtn.disabled = true;
  showStatus('Solving...', 0);

  try {
    const result = await rubiksCube.solve();
    showStatus(result, 4000);
  } catch (error) {
    showStatus('Error solving cube', 3000);
    console.error(error);
  }

  solveBtn.disabled = false;
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  const key = e.key.toUpperCase();
  const moves: Record<string, MoveKey> = {
    R: e.shiftKey ? "R'" : 'R',
    L: e.shiftKey ? "L'" : 'L',
    U: e.shiftKey ? "U'" : 'U',
    D: e.shiftKey ? "D'" : 'D',
    F: e.shiftKey ? "F'" : 'F',
    B: e.shiftKey ? "B'" : 'B',
  };

  if (moves[key]) {
    rubiksCube.move(moves[key]);
  }

  // S key to solve
  if (key === 'S' && !e.shiftKey && rubiksCube.isSolverReady() && !rubiksCube.isBusy()) {
    solveBtn.click();
  }
});

// Animation loop
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();
