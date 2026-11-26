import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import type { SchematicData, BlockInfo } from './schemParser';
import { TextureManager } from './textureManager';

export interface RendererOptions {
  onBlockHover?: (block: BlockInfo | null) => void;
  onFpsUpdate?: (fps: number) => void;
}

export class SchematicRenderer {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: PointerLockControls;
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  
  private container: HTMLElement;
  private animId: number = 0;
  
  // Block rendering
  private blockMeshes: Map<string, THREE.InstancedMesh> = new Map();
  private blockLookup: Map<string, BlockInfo[]> = new Map();
  
  // Textures
  private textureManager: TextureManager;
  private useTextures = false;
  private sharedMaterial: THREE.MeshStandardMaterial | null = null;
  
  // Movement
  private moveForward = false;
  private moveBackward = false;
  private moveLeft = false;
  private moveRight = false;
  private moveUp = false;
  private moveDown = false;
  private velocity = new THREE.Vector3();
  private speed = 20;
  private damping = 8;
  
  // Timing
  private prevTime = performance.now();
  private frameCount = 0;
  private fpsTime = 0;
  
  // State
  private layerMax = Infinity;
  private hiddenBlocks = new Set<string>();
  private hoveredBlock: BlockInfo | null = null;
  private highlightMesh: THREE.LineSegments | null = null;
  
  // Block position lookup for hover
  private positionMap: Map<string, BlockInfo> = new Map();
  
  private options: RendererOptions;
  
  constructor(container: HTMLElement, options: RendererOptions = {}) {
    this.container = container;
    this.options = options;
    this.textureManager = new TextureManager();
    
    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);
    
    // Camera
    this.camera = new THREE.PerspectiveCamera(
      75,
      container.clientWidth / container.clientHeight,
      0.1,
      2000
    );
    this.camera.position.set(0, 20, 50);
    
    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: false });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);
    
    // Controls
    this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
    
    // Raycaster
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 500;
    this.mouse = new THREE.Vector2();
    
    // Lighting
    this.setupLighting();
    
    // Grid helper
    this.setupGrid();
    
    // Highlight mesh
    this.setupHighlight();
    
    // Events
    this.setupEvents();
    
    // Start
    this.prevTime = performance.now();
    this.fpsTime = performance.now();
    this.animate();
  }
  
  private setupLighting() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(ambient);
    
    const directional = new THREE.DirectionalLight(0xffffff, 0.6);
    directional.position.set(100, 200, 100);
    this.scene.add(directional);
    
    const hemi = new THREE.HemisphereLight(0x87ceeb, 0x362907, 0.3);
    this.scene.add(hemi);
  }
  
  private setupGrid() {
    const grid = new THREE.GridHelper(500, 100, 0x3a3a3a, 0x2a2a2a);
    grid.position.y = -0.5;
    const mat = grid.material;
    if (mat) {
      if (Array.isArray(mat)) {
        mat.forEach(m => { m.transparent = true; m.opacity = 0.4; });
      } else {
        (mat as THREE.Material).transparent = true;
        (mat as THREE.Material).opacity = 0.4;
      }
    }
    this.scene.add(grid);
  }
  
  private setupHighlight() {
    const geo = new THREE.BoxGeometry(1.01, 1.01, 1.01);
    const edges = new THREE.EdgesGeometry(geo);
    const mat = new THREE.LineBasicMaterial({ color: 0x4a9eff, linewidth: 2 });
    this.highlightMesh = new THREE.LineSegments(edges, mat);
    this.highlightMesh.visible = false;
    this.scene.add(this.highlightMesh);
  }
  
  private setupEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('click', this.onClick);
  }
  
  private onResize = () => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };
  
  private onKeyDown = (e: KeyboardEvent) => {
    switch (e.code) {
      case 'KeyW': this.moveForward = true; break;
      case 'KeyS': this.moveBackward = true; break;
      case 'KeyA': this.moveLeft = true; break;
      case 'KeyD': this.moveRight = true; break;
      case 'Space': e.preventDefault(); this.moveUp = true; break;
      case 'ShiftLeft': case 'ShiftRight': this.moveDown = true; break;
    }
  };
  
  private onKeyUp = (e: KeyboardEvent) => {
    switch (e.code) {
      case 'KeyW': this.moveForward = false; break;
      case 'KeyS': this.moveBackward = false; break;
      case 'KeyA': this.moveLeft = false; break;
      case 'KeyD': this.moveRight = false; break;
      case 'Space': this.moveUp = false; break;
      case 'ShiftLeft': case 'ShiftRight': this.moveDown = false; break;
    }
  };
  
  private onMouseMove = (e: MouseEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };
  
  private onClick = () => {
    if (!this.controls.isLocked) {
      this.controls.lock();
    }
  };
  
  async setSchematic(data: SchematicData) {
    this.clearSchematic();
    
    // Build position lookup for fast hover detection
    this.positionMap.clear();
    for (const block of data.blocks) {
      this.positionMap.set(`${block.x},${block.y},${block.z}`, block);
    }
    
    // Group blocks by type
    this.blockLookup.clear();
    for (const block of data.blocks) {
      const existing = this.blockLookup.get(block.name);
      if (existing) {
        existing.push(block);
      } else {
        this.blockLookup.set(block.name, [block]);
      }
    }
    
    // Try to load textures
    try {
      const blockNames = Array.from(this.blockLookup.keys());
      await this.textureManager.loadTextures(blockNames);
      
      const atlas = this.textureManager.getAtlas();
      if (atlas) {
        this.sharedMaterial = new THREE.MeshStandardMaterial({
          map: atlas,
          roughness: 0.9,
          metalness: 0.0,
          side: THREE.FrontSide,
        });
        this.useTextures = true;
      }
    } catch (e) {
      console.warn('Failed to load textures, using colored blocks', e);
      this.useTextures = false;
    }
    
    // Create instanced mesh per block type
    for (const [blockName, blocks] of this.blockLookup) {
      let geometry: THREE.BufferGeometry;
      let material: THREE.Material;
      
      if (this.useTextures && this.sharedMaterial) {
        // Create geometry with per-face UVs mapped to the atlas
        geometry = this.textureManager.createTexturedGeometry(blockName);
        material = this.sharedMaterial;
      } else {
        geometry = new THREE.BoxGeometry(1, 1, 1);
        material = new THREE.MeshStandardMaterial({
          color: this.getBlockColor(blockName),
          roughness: 0.8,
          metalness: 0.1,
        });
      }
      
      const mesh = new THREE.InstancedMesh(geometry, material, blocks.length);
      mesh.userData.blockType = blockName;
      
      const matrix = new THREE.Matrix4();
      blocks.forEach((block, i) => {
        matrix.setPosition(block.x, block.y, block.z);
        mesh.setMatrixAt(i, matrix);
      });
      
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      this.blockMeshes.set(blockName, mesh);
    }
    
    // Center camera on schematic
    const cx = data.width / 2 + data.minPos.x;
    const cy = data.height / 2 + data.minPos.y;
    const cz = data.length / 2 + data.minPos.z;
    const maxDim = Math.max(data.width, data.height, data.length);
    this.camera.position.set(cx + maxDim * 0.5, cy + maxDim * 0.4, cz + maxDim * 0.5);
    this.camera.lookAt(cx, cy, cz);
  }
  
  private getBlockColor(name: string): THREE.Color {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    return new THREE.Color().setHSL(h / 360, 0.6, 0.5);
  }
  
  clearSchematic() {
    for (const mesh of this.blockMeshes.values()) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      // Only dispose material if it's not shared
      if (!this.useTextures) {
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach(m => m.dispose());
        } else {
          mat.dispose();
        }
      }
    }
    this.blockMeshes.clear();
    this.blockLookup.clear();
    this.positionMap.clear();
  }
  
  setLayerMax(y: number) {
    this.layerMax = y;
    this.updateVisibility();
  }
  
  setBlockHidden(name: string, hidden: boolean) {
    if (hidden) {
      this.hiddenBlocks.add(name);
    } else {
      this.hiddenBlocks.delete(name);
    }
    this.updateVisibility();
  }
  
  private updateVisibility() {
    const matrix = new THREE.Matrix4();
    
    for (const [blockName, mesh] of this.blockMeshes) {
      if (this.hiddenBlocks.has(blockName)) {
        mesh.visible = false;
        continue;
      }
      
      mesh.visible = true;
      const blocks = this.blockLookup.get(blockName) || [];
      let visibleCount = 0;
      
      for (const block of blocks) {
        if (block.y <= this.layerMax) {
          matrix.setPosition(block.x, block.y, block.z);
          mesh.setMatrixAt(visibleCount, matrix);
          visibleCount++;
        }
      }
      
      mesh.count = visibleCount;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  
  private updateRaycast() {
    if (!this.controls.isLocked) return;
    
    this.raycaster.setFromCamera(this.mouse, this.camera);
    
    const meshes = Array.from(this.blockMeshes.values()).filter(m => m.visible);
    const intersects = this.raycaster.intersectObjects(meshes, false);
    
    if (intersects.length > 0 && this.highlightMesh) {
      const hit = intersects[0];
      
      // Correctly determine block position from hit point
      // Subtract half the face normal to get to block center, then round
      const point = hit.point.clone();
      if (hit.face) {
        const normal = hit.face.normal;
        point.x -= normal.x * 0.5;
        point.y -= normal.y * 0.5;
        point.z -= normal.z * 0.5;
      }
      
      const x = Math.round(point.x);
      const y = Math.round(point.y);
      const z = Math.round(point.z);
      
      this.highlightMesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      this.highlightMesh.visible = true;
      
      const block = this.positionMap.get(`${x},${y},${z}`) || null;
      if (block !== this.hoveredBlock) {
        this.hoveredBlock = block;
        this.options.onBlockHover?.(block);
      }
    } else if (this.highlightMesh) {
      this.highlightMesh.visible = false;
      if (this.hoveredBlock) {
        this.hoveredBlock = null;
        this.options.onBlockHover?.(null);
      }
    }
  }
  
  lockControls() {
    this.controls.lock();
  }
  
  isLocked() {
    return this.controls.isLocked;
  }
  
  private animate = () => {
    this.animId = requestAnimationFrame(this.animate);
    
    const now = performance.now();
    const delta = Math.min((now - this.prevTime) / 1000, 0.1);
    this.prevTime = now;
    
    // FPS counter
    this.frameCount++;
    if (now - this.fpsTime >= 1000) {
      this.options.onFpsUpdate?.(this.frameCount);
      this.frameCount = 0;
      this.fpsTime = now;
    }
    
    // Movement
    if (this.controls.isLocked) {
      // Input direction
      const inputZ = Number(this.moveForward) - Number(this.moveBackward);
      const inputX = Number(this.moveRight) - Number(this.moveLeft);
      const inputY = Number(this.moveUp) - Number(this.moveDown);
      
      // Target velocity
      const targetVelX = inputX * this.speed;
      const targetVelZ = inputZ * this.speed;
      const targetVelY = inputY * this.speed;
      
      // Exponential smoothing
      const smoothing = 1 - Math.exp(-this.damping * delta);
      this.velocity.x += (targetVelX - this.velocity.x) * smoothing;
      this.velocity.z += (targetVelZ - this.velocity.z) * smoothing;
      this.velocity.y += (targetVelY - this.velocity.y) * smoothing;
      
      // Stop completely when very slow
      if (Math.abs(this.velocity.x) < 0.01) this.velocity.x = 0;
      if (Math.abs(this.velocity.z) < 0.01) this.velocity.z = 0;
      if (Math.abs(this.velocity.y) < 0.01) this.velocity.y = 0;
      
      // Apply velocity to camera
      this.controls.moveRight(this.velocity.x * delta);
      this.controls.moveForward(this.velocity.z * delta);
      this.camera.position.y += this.velocity.y * delta;
    }
    
    // Raycast
    this.updateRaycast();
    
    this.renderer.render(this.scene, this.camera);
  };
  
  dispose() {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('click', this.onClick);
    
    this.textureManager.dispose();
    this.clearSchematic();
    
    if (this.sharedMaterial) {
      this.sharedMaterial.dispose();
      this.sharedMaterial = null;
    }
    
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
