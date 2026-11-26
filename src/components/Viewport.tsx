import { useRef, useEffect } from 'react';
import { SchematicRenderer } from '../utils/renderer';
import type { BlockInfo } from '../utils/schemParser';

interface ViewportProps {
  onRendererReady: (renderer: SchematicRenderer) => void;
  onBlockHover: (block: BlockInfo | null) => void;
  onFpsUpdate: (fps: number) => void;
}

export function Viewport({ onRendererReady, onBlockHover, onFpsUpdate }: ViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<SchematicRenderer | null>(null);
  
  useEffect(() => {
    if (!containerRef.current || rendererRef.current) return;
    
    const renderer = new SchematicRenderer(containerRef.current, {
      onBlockHover,
      onFpsUpdate,
    });
    
    rendererRef.current = renderer;
    onRendererReady(renderer);
    
    return () => {
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);
  
  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        inset: 0,
        cursor: 'crosshair',
      }}
    />
  );
}
