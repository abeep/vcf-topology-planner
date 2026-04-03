import React, { useState, useRef, useEffect } from 'react';
import '../styles/resizableSplitter.css';

interface ResizableSplitterProps {
  initialHeight?: number;
  minHeight?: number;
  maxHeight?: number;
  onHeightChange?: (height: number) => void;
  children: React.ReactNode;
  className?: string;
}

export const ResizableSplitter: React.FC<ResizableSplitterProps> = ({
  initialHeight = 400,
  minHeight = 200,
  maxHeight = 800,
  onHeightChange,
  children,
  className = '',
}) => {
  const [height, setHeight] = useState(initialHeight);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;

      const container = containerRef.current;
      const rect = container.getBoundingClientRect();
      const newHeight = Math.max(minHeight, Math.min(maxHeight, e.clientY - rect.top));
      
      setHeight(newHeight);
      onHeightChange?.(newHeight);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, minHeight, maxHeight, onHeightChange]);

  return (
    <div
      ref={containerRef}
      className={`resizable-splitter-container ${className}`}
      style={{ height: `${height}px` }}
    >
      <div className="resizable-splitter-content">
        {children}
      </div>
      <div
        className={`resizable-splitter-handle ${isDragging ? 'dragging' : ''}`}
        onMouseDown={handleMouseDown}
        title="Drag to resize"
      >
        <div className="resizable-splitter-handle-icon" />
      </div>
    </div>
  );
};
