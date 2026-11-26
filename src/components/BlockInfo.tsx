import type { BlockInfo } from '../utils/schemParser';

interface BlockInfoProps {
  block: BlockInfo | null;
}

export function BlockInfo({ block }: BlockInfoProps) {
  if (!block) return null;
  
  const shortName = block.name.replace('minecraft:', '');
  
  return (
    <div
      className="animate-fade-in"
      style={{
        position: 'absolute',
        bottom: '1.5rem',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border-primary)',
        borderRadius: '8px',
        padding: '0.75rem 1.25rem',
        zIndex: 30,
        pointerEvents: 'none',
        minWidth: '200px',
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
      }}>
        {/* Block color indicator */}
        <div style={{
          width: '12px',
          height: '12px',
          borderRadius: '3px',
          background: getBlockColor(block.name),
          flexShrink: 0,
        }} />
        
        <div style={{ flex: 1 }}>
          <div className="mono" style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--accent-primary)',
          }}>
            {shortName}
          </div>
          <div className="mono" style={{
            fontSize: '0.6rem',
            color: 'var(--text-tertiary)',
            marginTop: '0.15rem',
          }}>
            [{block.x}, {block.y}, {block.z}]
          </div>
        </div>
      </div>
      
      {block.properties && Object.keys(block.properties).length > 0 && (
        <div style={{
          marginTop: '0.5rem',
          paddingTop: '0.5rem',
          borderTop: '1px solid var(--border-primary)',
        }}>
          {Object.entries(block.properties).map(([key, value]) => (
            <div
              key={key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.65rem',
                marginBottom: '0.15rem',
              }}
            >
              <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                {key}
              </span>
              <span className="mono" style={{ color: 'var(--text-primary)' }}>
                {value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getBlockColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsl(${h}, 60%, 50%)`;
}
