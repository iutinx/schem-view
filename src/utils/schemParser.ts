import * as pako from 'pako';
import nbt from 'prismarine-nbt';
import { Buffer } from 'buffer';

export interface BlockInfo {
  x: number;
  y: number;
  z: number;
  stateId: number;
  name: string;
  properties?: Record<string, string>;
}

export interface SchematicData {
  width: number;
  height: number;
  length: number;
  blocks: BlockInfo[];
  palette: Map<number, string>;
  blockTypes: Map<string, number>; // block name -> count
  minPos: { x: number; y: number; z: number };
}

function parseBlockState(stateString: string): { name: string; properties?: Record<string, string> } {
  const match = stateString.match(/^([^\[]+)(?:\[(.+)\])?$/);
  if (!match) return { name: stateString };
  
  const name = match[1];
  if (!match[2]) return { name };
  
  const properties: Record<string, string> = {};
  match[2].split(',').forEach(prop => {
    const [key, value] = prop.split('=');
    if (key && value) properties[key] = value;
  });
  
  return { name, properties };
}

export async function parseSchemFile(file: File): Promise<SchematicData> {
  const buffer = await file.arrayBuffer();
  
  // Decompress gzip
  const decompressed = pako.ungzip(new Uint8Array(buffer));
  
  // Convert to Buffer for prismarine-nbt
  const nbtBuffer = Buffer.from(decompressed.buffer, decompressed.byteOffset, decompressed.byteLength);
  
  // Parse NBT
  const { parsed } = await nbt.parse(nbtBuffer);
  
  // The root is typically {Schematic: {...}} for .schem files
  const rootValue = parsed.value as Record<string, any>;
  const data = (rootValue.Schematic?.value || rootValue) as Record<string, any>;
  
  if (!data) throw new Error('Invalid schematic file');
  
  // Extract dimensions
  const width = typeof data.Width === 'object' ? data.Width.value : data.Width;
  const height = typeof data.Height === 'object' ? data.Height.value : data.Height;
  const length = typeof data.Length === 'object' ? data.Length.value : data.Length;
  
  if (!width || !height || !length) {
    throw new Error('Invalid schematic dimensions');
  }
  
  // Extract offset (min position)
  let minPos = { x: 0, y: 0, z: 0 };
  if (data.Offset) {
    const offsetValue = typeof data.Offset === 'object' ? data.Offset.value : data.Offset;
    if (Array.isArray(offsetValue)) {
      minPos = { x: offsetValue[0] as number, y: offsetValue[1] as number, z: offsetValue[2] as number };
    }
  }
  
  // Newer .schem format nests Palette and BlockData under "Blocks"
  const blocksContainer = data.Blocks?.value || data;
  
  // Extract palette
  const paletteData = blocksContainer.Palette?.value || blocksContainer.Palette;
  if (!paletteData) throw new Error('No palette found in schematic');
  
  const palette = new Map<number, string>();
  const blockTypes = new Map<string, number>();
  
  Object.entries(paletteData).forEach(([stateString, idTag]) => {
    const id = (idTag as any).value as number;
    palette.set(id, stateString);
    
    const { name } = parseBlockState(stateString);
    blockTypes.set(name, (blockTypes.get(name) || 0) + 1);
  });
  
  // Extract block data (varint encoded)
  const blockDataValue = blocksContainer.Data?.value || blocksContainer.Data || data.BlockData?.value || data.BlockData;
  if (!blockDataValue) throw new Error('No block data found');
  
  const blockDataRaw = blockDataValue as unknown as Uint8Array;
  
  const blocks: BlockInfo[] = [];
  let index = 0;
  let pos = 0;
  
  // Decode varints
  while (pos < blockDataRaw.length) {
    let stateId = 0;
    let shift = 0;
    let byte: number;
    
    do {
      byte = blockDataRaw[pos++];
      stateId |= (byte & 0x7f) << shift;
      shift += 7;
    } while (byte & 0x80);
    
    // Convert flat index to 3D coordinates
    const x = index % width;
    const y = Math.floor(index / (width * length));
    const z = Math.floor((index % (width * length)) / width);
    
    const stateString = palette.get(stateId) || 'minecraft:air';
    const { name, properties } = parseBlockState(stateString);
    
    if (name !== 'minecraft:air' && name !== 'minecraft:void_air' && name !== 'minecraft:cave_air') {
      blocks.push({
        x: x + minPos.x,
        y: y + minPos.y,
        z: z + minPos.z,
        stateId,
        name,
        properties,
      });
    }
    
    index++;
  }
  
  return {
    width,
    height,
    length,
    blocks,
    palette,
    blockTypes,
    minPos,
  };
}
