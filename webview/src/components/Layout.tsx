// ============================================================
// Main Layout Component
// ============================================================

import { useAppStore } from '../store/useAppStore';
import Sidebar from './Sidebar';
import EditorPane from './EditorPane';
import ResponsePane from './ResponsePane';
import { EnvironmentSwitcher } from './EnvironmentSwitcher';
import ResizerSplitter from './ResizerSplitter';
import HistoryNavigation from './HistoryNavigation';
import RequestTemplates from './RequestTemplates';
import { useState, useEffect } from 'react';

export default function Layout() {
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const createNewRequest = useAppStore((state) => state.createNewRequest);
  const history = useAppStore((state) => state.history);
  const [splitterSize, setSplitterSize] = useState(50);
  const [showTemplates, setShowTemplates] = useState(false);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + Enter: Send request
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        const sendEvent = new CustomEvent('httpshot-send-request');
        window.dispatchEvent(sendEvent);
      }

      // Ctrl/Cmd + S: Save request
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        const saveEvent = new CustomEvent('httpshot-save-request');
        window.dispatchEvent(saveEvent);
      }

      // Ctrl/Cmd + N: New request
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        createNewRequest();
      }

      // Ctrl/Cmd + T: Show templates
      if ((e.ctrlKey || e.metaKey) && e.key === 't') {
        e.preventDefault();
        setShowTemplates(prev => !prev);
      }

      // Escape: Clear response or close templates
      if (e.key === 'Escape') {
        if (showTemplates) {
          setShowTemplates(false);
        } else {
          const clearEvent = new CustomEvent('httpshot-clear-response');
          window.dispatchEvent(clearEvent);
        }
      }

      // Ctrl/Cmd + Shift + C: Copy response
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        const copyEvent = new CustomEvent('httpshot-copy-response');
        window.dispatchEvent(copyEvent);
      }

      // F5: Re-send request
      if (e.key === 'F5') {
        e.preventDefault();
        const sendEvent = new CustomEvent('httpshot-send-request');
        window.dispatchEvent(sendEvent);
      }

      // Ctrl/Cmd + Left: Previous history
      if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowLeft') {
        e.preventDefault();
        const navEvent = new CustomEvent('httpshot-history-prev');
        window.dispatchEvent(navEvent);
      }

      // Ctrl/Cmd + Right: Next history
      if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowRight') {
        e.preventDefault();
        const navEvent = new CustomEvent('httpshot-history-next');
        window.dispatchEvent(navEvent);
      }

      // Ctrl/Cmd + ?: Show shortcuts help
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        alert(`Keyboard Shortcuts:

Request Actions:
  Ctrl+Enter   - Send request
  Ctrl+S       - Save request
  Ctrl+N       - New request
  Ctrl+T       - Toggle templates
  F5           - Re-send request

Response Actions:
  Ctrl+Shift+C - Copy response
  Esc          - Clear response / Close dialogs

Navigation:
  Ctrl+Left    - Previous in history
  Ctrl+Right   - Next in history`);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createNewRequest, showTemplates]);

  const handleTemplateSelect = () => {
    // Template will be selected by the component
  };

  return (
    <div className="hs-layout">
      {/* Sidebar */}
      <aside className="hs-sidebar">
        <Sidebar />
      </aside>

      {/* Templates Panel (conditional) */}
      {showTemplates && (
        <aside className="hs-templates-panel">
          <RequestTemplates
            onSelect={handleTemplateSelect}
            onClose={() => setShowTemplates(false)}
          />
        </aside>
      )}

      {/* Main Content Area */}
      <main className="hs-main">
        {/* Header with Environment Switcher */}
        <header className="hs-header">
          <div className="flex items-center gap-2">
            <span className="hs-label">Environment:</span>
            <EnvironmentSwitcher />
          </div>
          <div className="flex items-center gap-2">
            {selectedRequest && history.length > 0 && (
              <HistoryNavigation />
            )}
            <button
              onClick={() => setShowTemplates(!showTemplates)}
              className={`hs-quick-action-btn ${showTemplates ? 'primary' : ''}`}
              title="Request Templates (Ctrl+T)"
            >
              <span>📋</span>
              <span>Templates</span>
              <span className="hs-shortcuts-badge">
                <kbd>⌃</kbd><kbd>T</kbd>
              </span>
            </button>
            <button
              onClick={() => alert(`Keyboard Shortcuts:

Request Actions:
  Ctrl+Enter   - Send request
  Ctrl+S       - Save request
  Ctrl+N       - New request
  Ctrl+T       - Toggle templates
  F5           - Re-send request

Response Actions:
  Ctrl+Shift+C - Copy response
  Esc          - Clear response / Close dialogs

Navigation:
  Ctrl+Left    - Previous in history
  Ctrl+Right   - Next in history`)}
              className="hs-quick-action-btn"
              title="Keyboard shortcuts (Ctrl+?)"
            >
              <span>⌨️</span>
              <span className="hs-shortcuts-badge">
                <kbd>⌃</kbd><kbd>?</kbd>
              </span>
            </button>
          </div>
        </header>

        {selectedRequest ? (
          <ResizerSplitter
            direction="vertical"
            initialSize={splitterSize}
            minSize={15}
            maxSize={85}
            firstChild={<section className="hs-editor-section"><EditorPane request={selectedRequest} /></section>}
            secondChild={<section className="hs-response-section"><ResponsePane /></section>}
            onSizeChange={setSplitterSize}
          />
        ) : (
          <div className="hs-empty-state hs-empty-state-lg">
            <div className="hs-empty-state-icon">📄</div>
            <div className="hs-empty-state-title">No request selected</div>
            <div className="hs-empty-state-description">
              To start sending HTTP requests, create a new request or use a template.
            </div>
            <div className="hs-empty-state-quick-actions">
              <button
                onClick={createNewRequest}
                className="hs-btn-primary"
              >
                <span>+ New Request</span>
                <span className="hs-shortcuts-badge ml-2">
                  <kbd>⌃</kbd><kbd>N</kbd>
                </span>
              </button>
              <button
                onClick={() => setShowTemplates(true)}
                className="hs-btn-secondary"
              >
                <span>📋 Use Template</span>
                <span className="hs-shortcuts-badge ml-2">
                  <kbd>⌃</kbd><kbd>T</kbd>
                </span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
