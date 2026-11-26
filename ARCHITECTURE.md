# Schem Viewer — Architecture Documentation

## Overview

A browser-based Minecraft schematic viewer that renders `.schem` (Sponge Schematic) files in 3D with free-flight camera controls, layer slicing, block filtering, and Minecraft texture support.

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Language | TypeScript | Type safety |
| Framework | React 18 | UI layer |
| 3D Rendering | Three.js | WebGL scene, instanced meshes, raycasting |
| UI Components | Radix UI (Slider, Switch, ScrollArea, Separator) | Accessible controls |
| Build Tool | Vite 5 | Dev server, bundling |
| File Parsing | prismarine-nbt + pako | NBT binary format + gzip decompression |
| Polyfills | vite-plugin-node-polyfills | Buffer/process for browser |

## Project Structure

```
src/
├── main.tsx                    # Entry point, mounts React app
├── App.tsx                     # Root component, state orchestration
├── styles/
│   └── globals.css             # Theme variables, fonts, animations
├── utils/
│   ├── schemParser.ts          # .schem file parser (NBT → typed data)
│   ├── renderer.ts             # Three.js scene, camera, movement, raycasting
│   └── textureManager.ts       # Texture atlas builder, per-face UV mapping
└── components/
    ├── Viewport.tsx            # 3D canvas container
    ├── FileUpload.tsx          # Drag-and-drop .schem uploader
    ├── ControlPanel.tsx        # Layer slider + block filter sidebar
    └── BlockInfo.tsx           # Hover overlay showing block details

public/
└── textures/
    └── block/                  # 1,269 extracted block textures (PNG)
    └── models/
        └── block/              # 2,657 block model definitions (JSON)
```

## Data Flow

```
.schem file (gzip + NBT)
    │
    ▼
pako.ungzip() ──→ decompressed Uint8Array
    │
    ▼
prismarine-nbt.parse() ──→ NBT structure
    │
    ▼
schemParser.extractData()
    │
    ├── Dimensions (Width, Height, Length)
    ├── Offset (min position)
    ├── Palette (state string → int ID mapping)
    └── BlockData (varint-encoded palette indices)
    │
    ▼
SchematicData {
    width, height, length,
    blocks: BlockInfo[],       # ~100k block entries
    palette: Map<id, string>,
    blockTypes: Map<name, count>,
    minPos: {x, y, z}
}
    │
    ├──→ TextureManager.loadTextures()
    │       ├── Fetches block model JSONs
    │       ├── Resolves face→texture mappings
    │       ├── Builds 32×32 texture atlas on canvas
    │       └── Returns THREE.Texture
    │
    └──→ SchematicRenderer.setSchematic()
            ├── Groups blocks by type
            ├── Creates per-block-type geometry (UV-mapped)
            ├── Creates InstancedMesh per block type
            ├── Builds position map for hover lookup
            └── Adds meshes to scene
```

## .schem File Format (Sponge Schematic v3)

```
Root (compound)
└── Schematic (compound)
    ├── Version: int (3)
    ├── DataVersion: int (Minecraft data version)
    ├── Metadata (compound)
    │   └── WorldEdit info
    ├── Width: short
    ├── Height: short
    ├── Length: short
    ├── Offset: int[3]
    └── Blocks (compound)
        ├── Palette (compound)
        │   └── "minecraft:block_name[props]": int (state ID)
        └── Data: byte[] (varint-encoded palette indices)
```

Block data is stored as a flat array indexed as: `index = y * width * length + z * width + x`

Varint encoding: each palette index is encoded as a variable-length integer (7 bits per byte, high bit = continuation).

## Rendering Pipeline

### Scene Setup
- **Background**: Dark color (#1a1a2e)
- **Lighting**: Ambient (0.7) + Directional (0.6) + Hemisphere (0.3)
- **Grid**: 500×500 unit helper grid at Y=-0.5
- **No fog**: Full visibility at all distances

### Block Rendering
- Blocks grouped by type (e.g., all `minecraft:stone` in one group)
- Each group → one `InstancedMesh` (shared geometry + material, per-instance transforms)
- Geometry: `BoxGeometry(1,1,1)` with per-face UVs modified to sample atlas
- Material: Single shared `MeshStandardMaterial` with atlas texture
- Face culling: Not implemented (all 6 faces rendered per block)

### Texture Atlas
- 32×32 grid of 16×16 textures = 256×256 canvas
- Built at runtime from individual PNG textures in `public/textures/block/`
- Textures loaded in parallel
- Missing textures render as magenta (#ff00ff)
- `NearestFilter` for pixel-perfect Minecraft look

### Per-Face UV Mapping
Each block model JSON defines which texture goes on which face:
```
BoxGeometry face groups → Minecraft directions:
  Group 0 (+X) → east
  Group 1 (-X) → west
  Group 2 (+Y) → up
  Group 3 (-Y) → down
  Group 4 (+Z) → south
  Group 5 (-Z) → north
```

For each block type, `createTexturedGeometry()`:
1. Creates a BoxGeometry
2. Looks up face→texture mapping from block model JSON
3. Calculates atlas UV offset for each face's texture
4. Modifies UV attributes per vertex based on face direction

## Block Model Resolution

Parent patterns handled:
| Parent | Texture Fields | Face Assignment |
|--------|---------------|-----------------|
| `cube_all` | `all` | Same texture on all 6 faces |
| `cube_column` | `end`, `side` | end→top/bottom, side→4 sides |
| `cube` | `up/down/north/south/east/west` | Direct per-face |
| `cube_bottom_top` | `top`, `bottom`, `side` | top→up, bottom→down, side→4 sides |
| `stairs` | `top`, `bottom`, `side` | Same as cube_bottom_top |
| Elements-based | Explicit face definitions | Parsed from `elements[0].faces` |

## Camera System

### Free Flight (PointerLockControls)
- Click viewport to lock pointer
- Mouse: look around (yaw + pitch)
- WASD: horizontal movement (relative to camera facing)
- Space: move up
- Shift: move down
- Escape: release pointer

### Movement Physics
```typescript
targetVelocity = inputDirection * speed (20 units/sec)
smoothing = 1 - e^(-damping * deltaTime)  // exponential ease
velocity += (target - velocity) * smoothing
position += velocity * deltaTime
```

- Speed: 20 units/sec
- Damping: 8 (higher = snappier, lower = more glide)
- Delta capped at 100ms to prevent jumps on tab-switch

### Raycasting (Block Hover)
```typescript
raycaster.setFromCamera(mouse, camera)
hit = intersectObjects(visibleMeshes)
blockPos = round(hit.point - 0.5 * hit.face.normal)
block = positionMap.get("x,y,z")
```

Position lookup uses a `Map<string, BlockInfo>` with key `"x,y,z"` for O(1) hover detection.

## UI Architecture

### ControlPanel
- **Fixed sections**: Header (stats, FPS), Layer slider
- **Scrollable section**: Block filter list (Radix ScrollArea)
- **Fixed footer**: Control hints
- Max height: `calc(100vh - 2rem)` with internal scroll

### Layer Slicing
- Radix Slider bound to Y value (minPos.y → maxLayer)
- On change: calls `renderer.setLayerMax(y)`
- Renderer: rebuilds instance matrices, only including blocks where `block.y <= layerMax`
- Updates `mesh.count` to hide excess instances (no re-allocation)

### Block Filtering
- Toggle switches per block type (sorted by count, descending)
- On toggle: calls `renderer.setBlockHidden(name, hidden)`
- Renderer: adds/removes from `hiddenBlocks` set, sets `mesh.visible`

## Performance Notes

| Concern | Approach |
|---------|----------|
| 100k blocks | InstancedMesh per block type (~50-200 draw calls) |
| Block hover | Hash map lookup by position string, not array scan |
| Texture loading | Parallel `Promise.all` for all atlas textures |
| Atlas size | 32×32 = 1024 max textures (covers most schematics) |
| Layer slicing | Reuse instance memory, just update `mesh.count` |
| Resize | Guards against 0-size, updates camera aspect + renderer size |

## Key Interfaces

```typescript
// Parsed schematic
interface SchematicData {
  width: number;
  height: number;
  length: number;
  blocks: BlockInfo[];
  palette: Map<number, string>;
  blockTypes: Map<string, number>;
  minPos: { x: number; y: number; z: number };
}

// Individual block
interface BlockInfo {
  x: number;
  y: number;
  z: number;
  stateId: number;
  name: string;              // e.g., "minecraft:smooth_quartz_stairs[facing=south,...]"
  properties?: Record<string, string>;
}

// Per-face texture mapping
interface BlockFaceTextures {
  up: string;
  down: string;
  north: string;
  south: string;
  east: string;
  west: string;
}
```

## Known Limitations

1. **No face culling** — All 6 faces rendered per block. Could optimize by only rendering faces adjacent to air.
2. **Single texture per face** — Doesn't handle overlays (e.g., grass_block has side + overlay).
3. **No block entities** — Signs, chests, etc. render as their base block.
4. **No water transparency** — Water blocks render opaque.
5. **No animations** — Animated textures (fire, water flow) show first frame only.
6. **No block state rotation** — Stairs/fences use default orientation UVs, ignoring `facing` property.
