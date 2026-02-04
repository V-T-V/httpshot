// ============================================================
// Resizable Splitter Component
// ============================================================

import { useState, useRef, useCallback, useEffect } from 'react';

interface ResizerSplitterProps {
  direction?: 'horizontal' | 'vertical';
  initialSize?: number; // in percentage (0-100)
  minSize?: number; // in percentage
  maxSize?: number; // in percentage
  firstChild: React.ReactNode;
  secondChild: React.ReactNode;
  onSizeChange?: (size: number) => void;
}

export default function ResizerSplitter({
  direction = 'horizontal',
  initialSize = 50,
  minSize = 20,
  maxSize = 80,
  firstChild,
  secondChild,
  onSizeChange,
}: ResizerSplitterProps) {
  const [size, setSize] = useState(initialSize);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      let newSize: number;

      if (direction === 'horizontal') {
        // For horizontal (left-right split), calculate from left
        newSize = ((e.clientX - rect.left) / rect.width) * 100;
      } else {
        // For vertical (top-bottom split), calculate from top
        newSize = ((e.clientY - rect.top) / rect.height) * 100;
      }

      // Clamp size between min and max
      newSize = Math.max(minSize, Math.min(maxSize, newSize));
      setSize(newSize);
      onSizeChange?.(newSize);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDragging, direction, minSize, maxSize, onSizeChange]);

  const isHorizontal = direction === 'horizontal';

  return (
    <div
      ref={containerRef}
      className={`hs-splitter ${isHorizontal ? 'hs-splitter-horizontal' : 'hs-splitter-vertical'}`}
    >
      {/* First panel */}
      <div
        className="hs-splitter-panel"
        style={{
          [isHorizontal ? 'width' : 'height']: `${size}%`,
        }}
      >
        {firstChild}
      </div>

      {/* Resizer handle */}
      <div
        className={`hs-splitter-handle ${isHorizontal ? 'hs-splitter-handle-vertical' : 'hs-splitter-handle-horizontal'} ${isDragging ? 'hs-splitter-handle-active' : ''}`}
        onMouseDown={handleMouseDown}
      >
        <div className="hs-splitter-handle-line">
          <span></span>
          <span></span>
        </div>
      </div>

      {/* Second panel */}
      <div
        className="hs-splitter-panel hs-splitter-panel-second"
        style={{
          [isHorizontal ? 'width' : 'height']: `${100 - size}%`,
        }}
      >
        {secondChild}
      </div>
    </div>
  );
}
