import { useState, useRef, useCallback } from 'react';

interface FileUploadProps {
  onFileUpload: (file: File) => void;
  error: string | null;
}

export function FileUpload({ onFileUpload, error }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);
  
  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);
  
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.schem')) {
      onFileUpload(file);
    }
  }, [onFileUpload]);
  
  const handleClick = useCallback(() => {
    inputRef.current?.click();
  }, []);
  
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileUpload(file);
    }
  }, [onFileUpload]);
  
  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 50,
      background: 'radial-gradient(ellipse at center, rgba(74, 158, 255, 0.05) 0%, transparent 70%)',
    }}>
      <div
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          width: '500px',
          maxWidth: '90vw',
          padding: '3rem',
          background: 'var(--bg-secondary)',
          border: `2px dashed ${isDragging ? 'var(--accent-primary)' : 'var(--border-secondary)'}`,
          borderRadius: '16px',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          transform: isDragging ? 'scale(1.02)' : 'scale(1)',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".schem"
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />
        
        {/* Icon */}
        <div style={{
          width: '64px',
          height: '64px',
          margin: '0 auto 1.5rem',
          background: 'var(--bg-tertiary)',
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '2rem',
        }}>
          📦
        </div>
        
        <h1 className="mono" style={{
          fontSize: '1.5rem',
          fontWeight: 600,
          marginBottom: '0.5rem',
          letterSpacing: '-0.02em',
        }}>
          SCHEM VIEWER
        </h1>
        
        <p style={{
          color: 'var(--text-secondary)',
          fontSize: '0.875rem',
          marginBottom: '1.5rem',
          lineHeight: 1.5,
        }}>
          Drop a <span className="mono accent-text">.schem</span> file here or click to browse
        </p>
        
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          justifyContent: 'center',
          flexWrap: 'wrap',
        }}>
          {['Free Flight Camera', 'Layer Slicing', 'Block Filtering'].map(feature => (
            <div
              key={feature}
              className="mono"
              style={{
                fontSize: '0.65rem',
                padding: '0.35rem 0.75rem',
                background: 'var(--bg-tertiary)',
                borderRadius: '100px',
                color: 'var(--text-tertiary)',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              {feature}
            </div>
          ))}
        </div>
        
        {error && (
          <div style={{
            marginTop: '1.5rem',
            padding: '0.75rem 1rem',
            background: 'rgba(255, 74, 106, 0.1)',
            border: '1px solid var(--accent-danger)',
            borderRadius: '8px',
            color: 'var(--accent-danger)',
            fontSize: '0.8rem',
          }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
