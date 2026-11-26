import { useMemo } from 'react';
import * as Slider from '@radix-ui/react-slider';
import * as ScrollArea from '@radix-ui/react-scroll-area';
import * as Separator from '@radix-ui/react-separator';
import * as Switch from '@radix-ui/react-switch';
import type { SchematicData } from '../utils/schemParser';

interface ControlPanelProps {
  schematic: SchematicData;
  layerMax: number;
  onLayerMaxChange: (value: number) => void;
  hiddenBlocks: Set<string>;
  onToggleBlock: (name: string) => void;
  fps: number;
}

export function ControlPanel({
  schematic,
  layerMax,
  onLayerMaxChange,
  hiddenBlocks,
  onToggleBlock,
  fps,
}: ControlPanelProps) {
  const sortedBlocks = useMemo(() => {
    return Array.from(schematic.blockTypes.entries())
      .sort((a, b) => b[1] - a[1]);
  }, [schematic]);
  
  const maxLayer = schematic.height + schematic.minPos.y;
  const minLayer = schematic.minPos.y;
  const totalBlocks = schematic.blocks.length;
  
  return (
    <div
      style={{
        position: 'absolute',
        top: '1rem',
        right: '1rem',
        width: '320px',
        maxHeight: 'calc(100vh - 2rem)',
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border-primary)',
        borderRadius: '12px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        zIndex: 30,
        animation: 'slideIn 0.3s ease-out',
      }}
    >
      {/* Header - Fixed */}
      <div style={{
        padding: '1rem 1.25rem',
        borderBottom: '1px solid var(--border-primary)',
        flexShrink: 0,
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <h2 className="mono" style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--accent-primary)',
          }}>
            Controls
          </h2>
          <div className="mono" style={{
            fontSize: '0.7rem',
            color: fps > 30 ? 'var(--accent-secondary)' : 'var(--accent-warning)',
          }}>
            {fps} FPS
          </div>
        </div>
        
        {/* Stats */}
        <div style={{
          display: 'flex',
          gap: '1rem',
          marginTop: '0.75rem',
        }}>
          <div>
            <div className="mono" style={{ fontSize: '0.6rem', color: 'var(--text-tertiary)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Blocks
            </div>
            <div className="mono" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              {totalBlocks.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="mono" style={{ fontSize: '0.6rem', color: 'var(--text-tertiary)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Types
            </div>
            <div className="mono" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              {schematic.blockTypes.size}
            </div>
          </div>
          <div>
            <div className="mono" style={{ fontSize: '0.6rem', color: 'var(--text-tertiary)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Size
            </div>
            <div className="mono" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              {schematic.width}×{schematic.height}×{schematic.length}
            </div>
          </div>
        </div>
      </div>
      
      {/* Layer Slicing - Fixed */}
      <div style={{ padding: '1rem 1.25rem', flexShrink: 0 }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}>
          <label className="mono" style={{
            fontSize: '0.65rem',
            color: 'var(--text-secondary)',
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
          }}>
            Layer (Y)
          </label>
          <span className="mono" style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--accent-primary)',
          }}>
            {Math.round(layerMax)}
          </span>
        </div>
        
        <Slider.Root
          value={[layerMax]}
          onValueChange={([v]) => onLayerMaxChange(v)}
          min={minLayer}
          max={maxLayer}
          step={1}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            userSelect: 'none',
            touchAction: 'none',
            width: '100%',
            height: '20px',
          }}
        >
          <Slider.Track style={{
            backgroundColor: 'var(--bg-tertiary)',
            position: 'relative',
            flexGrow: 1,
            height: '4px',
            borderRadius: '2px',
          }}>
            <Slider.Range style={{
              position: 'absolute',
              backgroundColor: 'var(--accent-primary)',
              height: '100%',
              borderRadius: '2px',
            }} />
          </Slider.Track>
          <Slider.Thumb style={{
            display: 'block',
            width: '16px',
            height: '16px',
            backgroundColor: 'var(--accent-primary)',
            borderRadius: '50%',
            border: '2px solid var(--bg-secondary)',
            boxShadow: '0 2px 8px rgba(74, 158, 255, 0.4)',
            cursor: 'grab',
            outline: 'none',
            transition: 'transform 0.1s ease',
          }} />
        </Slider.Root>
      </div>
      
      <Separator.Root style={{
        height: '1px',
        backgroundColor: 'var(--border-primary)',
        margin: '0 1.25rem',
        flexShrink: 0,
      }} />
      
      {/* Block Filter - Scrollable */}
      <div style={{ 
        padding: '0.75rem 0',
        flex: 1,
        minHeight: 0,
        overflow: 'hidden',
      }}>
        <div className="mono" style={{
          fontSize: '0.65rem',
          color: 'var(--text-secondary)',
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          marginBottom: '0.5rem',
          padding: '0 1.25rem',
        }}>
          Block Filter
        </div>
        
        <ScrollArea.Root style={{ height: '100%' }}>
          <ScrollArea.Viewport style={{ height: '100%' }}>
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              gap: '0.125rem',
              padding: '0 0.75rem',
            }}>
              {sortedBlocks.map(([name, count]) => {
                const isHidden = hiddenBlocks.has(name);
                const shortName = name.replace('minecraft:', '');
                
                return (
                  <div
                    key={name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.375rem 0.5rem',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      opacity: isHidden ? 0.4 : 1,
                      transition: 'all 0.15s ease',
                      background: isHidden ? 'transparent' : 'transparent',
                    }}
                    onClick={() => onToggleBlock(name)}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = 'transparent';
                    }}
                  >
                    <Switch.Root
                      checked={!isHidden}
                      style={{
                        width: '28px',
                        height: '16px',
                        backgroundColor: isHidden ? 'var(--bg-tertiary)' : 'var(--accent-primary)',
                        borderRadius: '100px',
                        position: 'relative',
                        border: 'none',
                        cursor: 'pointer',
                        transition: 'background-color 0.15s ease',
                        flexShrink: 0,
                      }}
                    >
                      <Switch.Thumb style={{
                        display: 'block',
                        width: '12px',
                        height: '12px',
                        backgroundColor: 'white',
                        borderRadius: '100px',
                        transition: 'transform 0.15s ease',
                        transform: `translateX(${isHidden ? '2px' : '14px'})`,
                      }} />
                    </Switch.Root>
                    
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="mono" style={{
                        fontSize: '0.7rem',
                        fontWeight: 500,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {shortName}
                      </div>
                    </div>
                    
                    <div className="mono" style={{
                      fontSize: '0.6rem',
                      color: 'var(--text-tertiary)',
                      flexShrink: 0,
                    }}>
                      {count.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea.Viewport>
          
          <ScrollArea.Scrollbar
            orientation="vertical"
            style={{
              display: 'flex',
              userSelect: 'none',
              touchAction: 'none',
              padding: '2px',
              background: 'transparent',
              width: '8px',
              marginRight: '2px',
            }}
          >
            <ScrollArea.Thumb
              style={{
                flex: 1,
                background: 'var(--border-secondary)',
                borderRadius: '4px',
                position: 'relative',
                transition: 'background 0.15s ease',
              }}
            />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>
      </div>
      
      {/* Footer - Controls hint */}
      <div style={{
        padding: '0.75rem 1.25rem',
        borderTop: '1px solid var(--border-primary)',
        background: 'var(--bg-tertiary)',
        flexShrink: 0,
      }}>
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}>
          {[
            ['Click', 'Lock Camera'],
            ['WASD', 'Move'],
            ['Mouse', 'Look'],
            ['Space', 'Up'],
            ['Shift', 'Down'],
          ].map(([key, action]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <span className="mono" style={{
                fontSize: '0.55rem',
                padding: '0.15rem 0.35rem',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-secondary)',
                borderRadius: '3px',
                color: 'var(--accent-primary)',
                fontWeight: 600,
              }}>
                {key}
              </span>
              <span style={{ fontSize: '0.55rem', color: 'var(--text-tertiary)' }}>
                {action}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
