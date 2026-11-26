import * as THREE from 'three';

interface BlockFaceTextures {
  up: string;
  down: string;
  north: string;
  south: string;
  east: string;
  west: string;
}

export class TextureManager {
  private atlas: THREE.Texture | null = null;
  private atlasSize = 32; // 32x32 grid of textures
  private tileSize = 16; // Each texture is 16x16 pixels
  private uvMap: Map<string, number> = new Map(); // texture name → atlas index
  private _blockFaceMap: Map<string, BlockFaceTextures | null> = new Map();
  
  // Cache for block model lookups
  private blockModelCache: Map<string, BlockFaceTextures | null> = new Map();
  
  async loadTextures(blockNames: string[]): Promise<THREE.Texture> {
    // First, resolve all face textures for all block types
    const allTextureNames = new Set<string>();
    const blockFaceMap = new Map<string, BlockFaceTextures>();
    
    for (const blockName of blockNames) {
      const baseName = blockName.replace('minecraft:', '').split('[')[0];
      const faces = await this.resolveBlockFaces(baseName);
      
      if (faces) {
        blockFaceMap.set(blockName, faces);
        allTextureNames.add(faces.up);
        allTextureNames.add(faces.down);
        allTextureNames.add(faces.north);
        allTextureNames.add(faces.south);
        allTextureNames.add(faces.east);
        allTextureNames.add(faces.west);
      } else {
        // Fallback: use block name as texture name
        const texName = this.getBlockTextureName(baseName);
        allTextureNames.add(texName);
        blockFaceMap.set(blockName, {
          up: texName, down: texName,
          north: texName, south: texName,
          east: texName, west: texName,
        });
      }
    }
    
    // Build atlas
    const uniqueTextures = [...allTextureNames];
    const maxTextures = this.atlasSize * this.atlasSize;
    const texturesToLoad = uniqueTextures.slice(0, maxTextures);
    
    // Create canvas for atlas
    const canvas = document.createElement('canvas');
    const canvasSize = this.atlasSize * this.tileSize;
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext('2d')!;
    
    // Fill with magenta (missing texture)
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, canvasSize, canvasSize);
    
    // Load and place textures
    this.uvMap.clear();
    let index = 0;
    
    // Load all textures in parallel
    const loadPromises = texturesToLoad.map(async (texName) => {
      const path = `/textures/block/${texName}.png`;
      try {
        const img = await this.loadImage(path);
        return { name: texName, img };
      } catch {
        return { name: texName, img: null };
      }
    });
    
    const results = await Promise.all(loadPromises);
    
    for (const { name, img } of results) {
      const x = (index % this.atlasSize) * this.tileSize;
      const y = Math.floor(index / this.atlasSize) * this.tileSize;
      
      if (img) {
        ctx.drawImage(img, x, y, this.tileSize, this.tileSize);
      }
      
      this.uvMap.set(name, index);
      index++;
    }
    
    
    // Create Three.js texture
    this.atlas = new THREE.CanvasTexture(canvas);
    this.atlas.magFilter = THREE.NearestFilter;
    this.atlas.minFilter = THREE.NearestFilter;
    this.atlas.generateMipmaps = false;
    this.atlas.needsUpdate = true;
    
    // Store the face map for later use
    this._blockFaceMap = blockFaceMap;
    
    return this.atlas;
  }
  
  private async resolveBlockFaces(baseName: string): Promise<BlockFaceTextures | null> {
    if (this.blockModelCache.has(baseName)) {
      return this.blockModelCache.get(baseName)!;
    }
    
    try {
      const resp = await fetch(`/models/block/${baseName}.json`);
      if (!resp.ok) {
        this.blockModelCache.set(baseName, null);
        return null;
      }
      
      const model = await resp.json();
      const faces = this.resolveFacesFromModel(model);
      this.blockModelCache.set(baseName, faces);
      return faces;
    } catch {
      this.blockModelCache.set(baseName, null);
      return null;
    }
  }
  
  private resolveFacesFromModel(model: any): BlockFaceTextures | null {
    const textures = model.textures || {};
    const parent = model.parent?.replace('minecraft:', '') || '';
    
    // Resolve texture references (e.g., "#all" → actual texture path)
    const resolveTexture = (ref: string): string => {
      if (!ref) return 'stone';
      // Remove # prefix if present
      let name = ref.startsWith('#') ? ref.slice(1) : ref;
      
      // Look up in textures map
      const resolved = textures[name] || textures[`#${name}`];
      if (resolved && resolved.startsWith('#')) {
        return resolveTexture(resolved);
      }
      if (resolved) {
        // Extract just the texture name from path like "block/stone" or "minecraft:block/stone"
        return resolved.split('/').pop() || resolved;
      }
      
      // If not found in textures map, the name itself might be the texture
      return name.split('/').pop() || name;
    };
    
    // Handle parent-based models
    if (model.elements) {
      // Full model with explicit faces
      return this.resolveFacesFromElements(model);
    }
    
    // Handle common parents
    if (parent === 'block/cube_all' || parent === 'cube_all') {
      const tex = resolveTexture(textures.all || '');
      return { up: tex, down: tex, north: tex, south: tex, east: tex, west: tex };
    }
    
    if (parent === 'block/cube_column' || parent === 'cube_column') {
      const end = resolveTexture(textures.end || '');
      const side = resolveTexture(textures.side || '');
      return { up: end, down: end, north: side, south: side, east: side, west: side };
    }
    
    if (parent === 'block/cube' || parent === 'cube') {
      return {
        up: resolveTexture(textures.up || textures.top || ''),
        down: resolveTexture(textures.down || textures.bottom || ''),
        north: resolveTexture(textures.north || ''),
        south: resolveTexture(textures.south || ''),
        east: resolveTexture(textures.east || ''),
        west: resolveTexture(textures.west || ''),
      };
    }
    
    if (parent === 'block/cube_bottom_top' || parent === 'block/cube_directional') {
      return {
        up: resolveTexture(textures.top || ''),
        down: resolveTexture(textures.bottom || ''),
        north: resolveTexture(textures.north || textures.side || ''),
        south: resolveTexture(textures.south || textures.side || ''),
        east: resolveTexture(textures.east || textures.side || ''),
        west: resolveTexture(textures.west || textures.side || ''),
      };
    }
    
    // Stairs, slabs, etc.
    if (textures.top || textures.side || textures.bottom) {
      const top = resolveTexture(textures.top || textures.all || '');
      const side = resolveTexture(textures.side || textures.all || '');
      const bottom = resolveTexture(textures.bottom || textures.top || textures.all || '');
      return { up: top, down: bottom, north: side, south: side, east: side, west: side };
    }
    
    // Fallback: use "all" or first texture
    if (textures.all) {
      const tex = resolveTexture(textures.all);
      return { up: tex, down: tex, north: tex, south: tex, east: tex, west: tex };
    }
    
    // Last resort: use first texture value
    const firstTex = Object.values(textures)[0];
    if (typeof firstTex === 'string') {
      const tex = resolveTexture(firstTex);
      return { up: tex, down: tex, north: tex, south: tex, east: tex, west: tex };
    }
    
    return null;
  }
  
  private resolveFacesFromElements(model: any): BlockFaceTextures | null {
    const textures = model.textures || {};
    const elements = model.elements || [];
    
    const resolveTexture = (ref: string): string => {
      if (!ref) return 'stone';
      let name = ref.startsWith('#') ? ref.slice(1) : ref;
      const resolved = textures[name] || textures[`#${name}`];
      if (resolved && resolved.startsWith('#')) {
        return resolveTexture(resolved);
      }
      if (resolved) {
        return resolved.split('/').pop() || resolved;
      }
      return name.split('/').pop() || name;
    };
    
    // Find the first element with face definitions
    for (const element of elements) {
      if (element.faces) {
        const faces = element.faces;
        return {
          up: resolveTexture(faces.up?.texture || faces.up?.texture || ''),
          down: resolveTexture(faces.down?.texture || ''),
          north: resolveTexture(faces.north?.texture || ''),
          south: resolveTexture(faces.south?.texture || ''),
          east: resolveTexture(faces.east?.texture || ''),
          west: resolveTexture(faces.west?.texture || ''),
        };
      }
    }
    
    return null;
  }
  
  getBlockFaces(blockName: string): BlockFaceTextures | null {
    return this._blockFaceMap.get(blockName) || null;
  }
  
  getTextureIndex(texName: string): number {
    return this.uvMap.get(texName) ?? -1;
  }
  
  getAtlas(): THREE.Texture | null {
    return this.atlas;
  }
  
  getAtlasSize(): number {
    return this.atlasSize;
  }
  
  /**
   * Create a BoxGeometry with UVs modified to sample from the correct atlas tiles
   * for each face of the given block type.
   */
  createTexturedGeometry(blockName: string): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const faces = this.getBlockFaces(blockName);
    const atlasSize = this.atlasSize;
    
    if (!faces || !this.atlas) {
      return geo;
    }
    
    // Face order in BoxGeometry groups: +X(east), -X(west), +Y(up), -Y(down), +Z(south), -Z(north)
    const faceDirections = ['east', 'west', 'up', 'down', 'south', 'north'];
    const uvAttr = geo.getAttribute('uv');
    
    for (let groupIndex = 0; groupIndex < 6; groupIndex++) {
      const dir = faceDirections[groupIndex];
      const texName = faces[dir as keyof BlockFaceTextures];
      const texIdx = this.getTextureIndex(texName);
      
      if (texIdx < 0) continue;
      
      // Calculate UV offset in atlas
      const tileUV = 1 / atlasSize;
      const atlasU = (texIdx % atlasSize) * tileUV;
      const atlasV = 1 - (Math.floor(texIdx / atlasSize) + 1) * tileUV;
      
      // Get the vertex range for this group
      const group = geo.groups[groupIndex];
      if (!group) continue;
      
      // Each face group has 6 indices (2 triangles, 4 unique vertices)
      // We need to find the unique vertices and update their UVs
      const indexAttr = geo.getIndex();
      if (!indexAttr) continue;
      
      const uniqueVertices = new Map<number, { u: number; v: number }>();
      
      for (let i = group.start; i < group.start + group.count; i++) {
        const vertIdx = indexAttr.getX(i);
        
        // Get the position to determine which corner this vertex is
        const px = geo.getAttribute('position').getX(vertIdx);
        const py = geo.getAttribute('position').getY(vertIdx);
        const pz = geo.getAttribute('position').getZ(vertIdx);
        
        // Map position to UV corner (0-1 range within the tile)
        let localU = 0, localV = 0;
        
        switch (dir) {
          case 'east': // +X face: use Z,Y
            localU = pz + 0.5;
            localV = py + 0.5;
            break;
          case 'west': // -X face: use Z,Y (flipped)
            localU = 1 - (pz + 0.5);
            localV = py + 0.5;
            break;
          case 'up': // +Y face: use X,Z
            localU = px + 0.5;
            localV = 1 - (pz + 0.5);
            break;
          case 'down': // -Y face: use X,Z
            localU = px + 0.5;
            localV = 1 - (pz + 0.5);
            break;
          case 'south': // +Z face: use X,Y
            localU = 1 - (px + 0.5);
            localV = py + 0.5;
            break;
          case 'north': // -Z face: use X,Y
            localU = px + 0.5;
            localV = py + 0.5;
            break;
        }
        
        // Clamp to avoid bleeding
        localU = Math.max(0, Math.min(1, localU));
        localV = Math.max(0, Math.min(1, localV));
        
        // Map to atlas coordinates
        const finalU = atlasU + localU * tileUV;
        const finalV = atlasV + localV * tileUV;
        
        uniqueVertices.set(vertIdx, { u: finalU, v: finalV });
      }
      
      // Apply UVs
      for (const [vertIdx, { u, v }] of uniqueVertices) {
        uvAttr.setXY(vertIdx, u, v);
      }
    }
    
    uvAttr.needsUpdate = true;
    return geo;
  }
  
  private loadImage(path: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = path;
    });
  }
  
  private getBlockTextureName(name: string): string {
    const textureMap: Record<string, string> = {
      'grass_block': 'grass_block_top',
      'oak_log': 'oak_log_top',
      'birch_log': 'birch_log_top',
      'spruce_log': 'spruce_log_top',
      'jungle_log': 'jungle_log_top',
      'acacia_log': 'acacia_log_top',
      'dark_oak_log': 'dark_oak_log_top',
    };
    return textureMap[name] || name;
  }
  
  dispose() {
    if (this.atlas) {
      this.atlas.dispose();
      this.atlas = null;
    }
    this.uvMap.clear();
    this.blockModelCache.clear();
  }
}
