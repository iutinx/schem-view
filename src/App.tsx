import { useState, useRef, useCallback, useEffect } from 'react';
import { parseSchemFile, SchematicData, BlockInfo } from './utils/schemParser';
import { SchematicRenderer } from './utils/renderer';
import { ControlPanel } from './components/ControlPanel';
import { BlockInfo as BlockInfoDisplay } from './components/BlockInfo';
import { FileUpload } from './components/FileUpload';
import { Viewport } from './components/Viewport';

function App() {
  const [schematic, setSchematic] = useState<SchematicData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoveredBlock, setHoveredBlock] = useState<BlockInfo | null>(null);
  const [fps, setFps] = useState(0);
  const [layerMax, setLayerMax] = useState(Infinity);
  const [hiddenBlocks, setHiddenBlocks] = useState<Set<string>>(new Set());
  
  const rendererRef = useRef<SchematicRenderer | null>(null);
  
  const handleFileUpload = useCallback(async (file: File) => {
    setLoading(true);
    setError(null);
    
    try {
      const data = await parseSchemFile(file);
      setSchematic(data);
      setLayerMax(data.height + data.minPos.y);
      setHiddenBlocks(new Set());
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : 'Failed to parse schematic');
    } finally {
      setLoading(false);
    }
  }, []);
  
  const handleRendererReady = useCallback((renderer: SchematicRenderer) => {
    rendererRef.current = renderer;
  }, []);
  
  useEffect(() => {
    if (schematic && rendererRef.current) {
      rendererRef.current.setSchematic(schematic);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schematic]);
  
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.setLayerMax(layerMax);
    }
  }, [layerMax]);
  
  useEffect(() => {
    if (rendererRef.current && schematic) {
      for (const blockName of schematic.blockTypes.keys()) {
        rendererRef.current.setBlockHidden(blockName, hiddenBlocks.has(blockName));
      }
    }
  }, [hiddenBlocks, schematic]);
  
  const handleBlockHover = useCallback((block: BlockInfo | null) => {
    setHoveredBlock(block);
  }, []);
  
  const handleToggleBlock = useCallback((name: string) => {
    setHiddenBlocks(prev => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  }, []);
  
  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <Viewport
        onRendererReady={handleRendererReady}
        onBlockHover={handleBlockHover}
        onFpsUpdate={setFps}
      />
      
      {!schematic && !loading && (
        <FileUpload
          onFileUpload={handleFileUpload}
          error={error}
        />
      )}
      
      {loading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(10, 10, 10, 0.9)',
          zIndex: 100,
        }}>
          <div style={{
            textAlign: 'center',
          }}>
            <div className="mono accent-text" style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
              Loading...
            </div>
            <div className="secondary-text">
              Parsing schematic file
            </div>
          </div>
        </div>
      )}
      
      {schematic && (
        <>
          <ControlPanel
            schematic={schematic}
            layerMax={layerMax}
            onLayerMaxChange={setLayerMax}
            hiddenBlocks={hiddenBlocks}
            onToggleBlock={handleToggleBlock}
            fps={fps}
          />
          
          <BlockInfoDisplay block={hoveredBlock} />
        </>
      )}
      
      {error && (
        <div style={{
          position: 'absolute',
          bottom: '2rem',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(255, 74, 106, 0.15)',
          border: '1px solid var(--accent-danger)',
          borderRadius: '8px',
          padding: '1rem 1.5rem',
          zIndex: 200,
        }}>
          <div className="mono" style={{ color: 'var(--accent-danger)', marginBottom: '0.25rem' }}>
            ERROR
          </div>
          <div style={{ color: 'var(--text-primary)', fontSize: '0.875rem' }}>
            {error}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
