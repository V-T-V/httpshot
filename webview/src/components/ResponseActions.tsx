// ============================================================
// Response Actions Toolbar Component
// ============================================================

interface ResponseActionsProps {
  onCopy?: () => void;
  onDownload?: () => void;
  onClear?: () => void;
  hasResponse?: boolean;
}

export default function ResponseActions({
  onCopy,
  onDownload,
  onClear,
  hasResponse = false,
}: ResponseActionsProps) {
  return (
    <div className="hs-response-actions">
      {onCopy && (
        <button
          onClick={onCopy}
          className="hs-action-btn"
          disabled={!hasResponse}
          title="Copy response (Ctrl+Shift+C)"
        >
          <span>📋</span>
          <span>Copy</span>
          <span className="hs-shortcuts-badge">
            <kbd>⌃</kbd><kbd>⇧</kbd><kbd>C</kbd>
          </span>
        </button>
      )}
      {onDownload && (
        <button
          onClick={onDownload}
          className="hs-action-btn"
          disabled={!hasResponse}
          title="Download response"
        >
          <span>💾</span>
          <span>Download</span>
        </button>
      )}
      {onClear && (
        <button
          onClick={onClear}
          className="hs-action-btn"
          disabled={!hasResponse}
          title="Clear response (Esc)"
        >
          <span>🗑️</span>
          <span>Clear</span>
          <span className="hs-shortcuts-badge">
            <kbd>Esc</kbd>
          </span>
        </button>
      )}
    </div>
  );
}
