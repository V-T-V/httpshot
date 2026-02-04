// ============================================================
// History Navigation Component
// ============================================================

import { useAppStore } from '../store/useAppStore';
import { useState, useEffect, useCallback } from 'react';

export default function HistoryNavigation() {
  const history = useAppStore((state) => state.history);
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const [currentIndex, setCurrentIndex] = useState(-1);

  // Find current index in history
  useEffect(() => {
    if (selectedRequest) {
      const idx = history.findIndex((h) => h.requestId === selectedRequest.id);
      setCurrentIndex(idx);
    } else {
      setCurrentIndex(-1);
    }
  }, [selectedRequest, history]);

  const goToPrevious = useCallback(() => {
    if (currentIndex > 0) {
      setSelectedRequest(history[currentIndex - 1].request);
    }
  }, [currentIndex, history, setSelectedRequest]);

  const goToNext = useCallback(() => {
    if (currentIndex < history.length - 1) {
      setSelectedRequest(history[currentIndex + 1].request);
    }
  }, [currentIndex, history, setSelectedRequest]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handlePrev = () => goToPrevious();
    const handleNext = () => goToNext();

    window.addEventListener('httpshot-history-prev', handlePrev);
    window.addEventListener('httpshot-history-next', handleNext);

    return () => {
      window.removeEventListener('httpshot-history-prev', handlePrev);
      window.removeEventListener('httpshot-history-next', handleNext);
    };
  }, [goToPrevious, goToNext]);

  const canGoBack = currentIndex > 0;
  const canGoForward = currentIndex < history.length - 1;

  return (
    <div className="hs-history-nav">
      <button
        onClick={goToPrevious}
        disabled={!canGoBack}
        className="hs-history-nav-btn"
        title="Previous request (Ctrl+Left)"
      >
        <span>◀</span>
      </button>
      <span className="text-xs opacity-70 px-2">
        {currentIndex >= 0 ? `${currentIndex + 1} / ${history.length}` : '- / -'}
      </span>
      <button
        onClick={goToNext}
        disabled={!canGoForward}
        className="hs-history-nav-btn"
        title="Next request (Ctrl+Right)"
      >
        <span>▶</span>
      </button>
    </div>
  );
}
