// ============================================================
// Response Pane Component
// ============================================================

import { useAppStore } from '../store/useAppStore';
import { useState, useEffect } from 'react';
import { SyntaxHighlighter } from './SyntaxHighlighter';
import ResponseActions from './ResponseActions';

type ResponseView = 'body' | 'headers';

export default function ResponsePane() {
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const history = useAppStore((state) => state.history);
  const deleteHistory = useAppStore((state) => state.deleteHistory);
  const [activeView, setActiveView] = useState<ResponseView>('body');
  const [bodyFormat, setBodyFormat] = useState<'formatted' | 'raw'>('formatted');

  // Find the latest response for the selected request
  const response = selectedRequest
    ? history.find((h) => h.requestId === selectedRequest.id)?.response
    : null;

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleCopy = () => {
      if (response && !response.error) {
        copyResponse();
      }
    };

    const handleClear = () => {
      if (selectedRequest) {
        const entry = history.find((h) => h.requestId === selectedRequest.id);
        if (entry) {
          deleteHistory(entry.id);
        }
      }
    };

    window.addEventListener('httpshot-copy-response', handleCopy);
    window.addEventListener('httpshot-clear-response', handleClear);

    return () => {
      window.removeEventListener('httpshot-copy-response', handleCopy);
      window.removeEventListener('httpshot-clear-response', handleClear);
    };
  }, [response, selectedRequest, history, deleteHistory]);

  const copyResponse = async () => {
    if (!response || response.error) return;

    let contentToCopy = '';
    if (activeView === 'body') {
      contentToCopy = response.body.content;
    } else {
      contentToCopy = Object.entries(response.headers)
        .map(([key, value]) => `${key}: ${value}`)
        .join('\n');
    }

    try {
      await navigator.clipboard.writeText(contentToCopy);
      // Could add a toast notification here
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const downloadResponse = () => {
    if (!response || response.error) return;

    let content = response.body.content;
    let mimeType = response.body.type === 'json' ? 'application/json' :
                   response.body.type === 'xml' ? 'application/xml' :
                   response.body.type === 'html' ? 'text/html' : 'text/plain';
    let extension = response.body.type === 'json' ? 'json' :
                     response.body.type === 'xml' ? 'xml' :
                     response.body.type === 'html' ? 'html' : 'txt';

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `response-${Date.now()}.${extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const clearResponse = () => {
    if (selectedRequest) {
      const entry = history.find((h) => h.requestId === selectedRequest.id);
      if (entry) {
        deleteHistory(entry.id);
      }
    }
  };

  if (!response) {
    return (
      <div className="hs-response-empty">
        <div className="hs-response-header">
          <div className="hs-tab-list">
            <button
              onClick={() => setActiveView('body')}
              className="hs-tab"
            >
              Body
            </button>
            <button
              onClick={() => setActiveView('headers')}
              className="hs-tab"
            >
              Headers
            </button>
          </div>
          <ResponseActions
            onCopy={copyResponse}
            onDownload={downloadResponse}
            onClear={clearResponse}
            hasResponse={false}
          />
        </div>
        <div className="hs-response-placeholder">
          <div className="hs-empty-state-icon">📭</div>
          <div className="hs-empty-state-title">No response yet</div>
          <div className="hs-empty-state-description">
            Send a request to see the response
            <br />
            <span className="text-xs opacity-50 mt-2 block">
              <span className="hs-shortcuts-badge"><kbd>Ctrl</kbd>+<kbd>Enter</kbd> Send</span>
              <span className="hs-shortcuts-badge ml-2"><kbd>F5</kbd> Resend</span>
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Show error state
  if (response.error) {
    return (
      <div className="hs-response-error">
        <div className="hs-response-header">
          <div className="hs-tab-list">
            <button
              onClick={() => setActiveView('body')}
              className="hs-tab hs-tab-active"
            >
              Body
            </button>
            <button
              onClick={() => setActiveView('headers')}
              className="hs-tab"
            >
              Headers
            </button>
          </div>
          <ResponseActions
            onCopy={copyResponse}
            onDownload={downloadResponse}
            onClear={clearResponse}
            hasResponse={true}
          />
        </div>
        <div className="hs-error-content">
          <div className="hs-error-icon">⚠️</div>
          <div className="hs-error-title">Error: {response.error.type}</div>
          <div className="hs-error-message">{response.error.message}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="hs-response">
      <ResponseHeader response={response} activeView={activeView} onViewChange={setActiveView}>
        <ResponseActions
          onCopy={copyResponse}
          onDownload={downloadResponse}
          onClear={clearResponse}
          hasResponse={true}
        />
      </ResponseHeader>
      <div className="hs-response-content">
        {activeView === 'body' ? (
          <ResponseBodyView response={response} format={bodyFormat} onFormatChange={setBodyFormat} />
        ) : (
          <ResponseHeadersView headers={response.headers} />
        )}
      </div>
    </div>
  );
}

function ResponseHeader({
  response,
  activeView,
  onViewChange,
  children,
}: {
  response: { statusCode: number; statusMessage: string; timing: { total: number }; size: { total: number } };
  activeView: ResponseView;
  onViewChange: (view: ResponseView) => void;
  children?: React.ReactNode;
}) {
  const isSuccess = response.statusCode >= 200 && response.statusCode < 300;
  const isRedirect = response.statusCode >= 300 && response.statusCode < 400;
  const isClientError = response.statusCode >= 400 && response.statusCode < 500;
  const isServerError = response.statusCode >= 500;

  const getStatusClass = () => {
    if (isSuccess) return 'hs-status-2xx';
    if (isRedirect) return 'hs-status-3xx';
    if (isClientError) return 'hs-status-4xx';
    if (isServerError) return 'hs-status-5xx';
    return '';
  };

  return (
    <div className="hs-response-header">
      <div className="hs-response-info">
        <div className="hs-response-status">
          <span className="hs-label">Status:</span>
          <span className={`hs-status-badge ${getStatusClass()}`}>
            {response.statusCode}
          </span>
          {response.statusMessage && (
            <span className="hs-status-message">{response.statusMessage}</span>
          )}
        </div>
        <div className="hs-response-metrics">
          <span className="hs-metric" title="Response time">⏱ {response.timing.total}ms</span>
          <span className="hs-metric" title="Response size">📦 {formatBytes(response.size.total)}</span>
        </div>
      </div>
      <div className="hs-tab-list">
        <button
          onClick={() => onViewChange('body')}
          className={`hs-tab ${activeView === 'body' ? 'hs-tab-active' : ''}`}
        >
          Body
        </button>
        <button
          onClick={() => onViewChange('headers')}
          className={`hs-tab ${activeView === 'headers' ? 'hs-tab-active' : ''}`}
        >
          Headers
        </button>
      </div>
      {children}
    </div>
  );
}

function ResponseBodyView({
  response,
  format,
  onFormatChange,
}: {
  response: {
    body: { type: string; content: string };
  };
  format: 'formatted' | 'raw';
  onFormatChange: (format: 'formatted' | 'raw') => void;
}) {
  const contentType = response.body.type;
  const content = response.body.content;
  const canFormat = contentType === 'json' || contentType === 'xml' || contentType === 'html';

  return (
    <div className="hs-response-body">
      {canFormat && (
        <div className="hs-format-toggle">
          <span className="hs-label">View:</span>
          <button
            onClick={() => onFormatChange('formatted')}
            className={`hs-toggle-btn ${format === 'formatted' ? 'hs-toggle-active' : ''}`}
          >
            Formatted
          </button>
          <button
            onClick={() => onFormatChange('raw')}
            className={`hs-toggle-btn ${format === 'raw' ? 'hs-toggle-active' : ''}`}
          >
            Raw
          </button>
        </div>
      )}
      <div className="hs-body-content">
        {contentType === 'json' ? (
          <JsonViewer content={content} format={format} />
        ) : contentType === 'xml' || contentType === 'html' ? (
          <XmlHtmlViewer content={content} contentType={contentType} format={format} />
        ) : contentType === 'text' || contentType === 'unknown' ? (
          <pre className="hs-code-block">{content}</pre>
        ) : (
          <div className="hs-binary-content">
            <p className="hs-content-type-label">Content type: {contentType}</p>
            <pre className="hs-code-block">{content}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

function ResponseHeadersView({ headers }: { headers: Record<string, string> }) {
  const headerEntries = Object.entries(headers).sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="hs-headers-view">
      <table className="hs-headers-table">
        <thead>
          <tr>
            <th>Header</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {headerEntries.map(([key, value]) => (
            <tr key={key}>
              <td className="hs-header-key">{key}</td>
              <td className="hs-header-value">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function JsonViewer({ content, format }: { content: string; format: 'formatted' | 'raw' }) {
  let parsed: unknown = null;
  let error = false;

  try {
    parsed = JSON.parse(content);
  } catch {
    error = true;
  }

  if (error || parsed === null || format === 'raw') {
    return <pre className="hs-code-block">{content}</pre>;
  }

  const formatted = JSON.stringify(parsed, null, 2);

  return (
    <div className="hs-syntax-wrapper">
      <SyntaxHighlighter content={formatted} language="json" />
    </div>
  );
}

function XmlHtmlViewer({ content, contentType, format }: { content: string; contentType: 'xml' | 'html'; format: 'formatted' | 'raw' }) {
  if (format === 'raw') {
    return <pre className="hs-code-block">{content}</pre>;
  }

  const formatted = formatXml(content);

  return (
    <div className="hs-syntax-wrapper">
      <SyntaxHighlighter content={formatted} language={contentType} />
    </div>
  );
}

// Basic XML formatter
function formatXml(xml: string): string {
  let formatted = '';
  let indent = 0;
  const tab = '  ';
  const tokens = xml.split(/(<[^>]+>)/g).filter(t => t.trim());

  for (const token of tokens) {
    if (token.match(/^<\//)) {
      indent = Math.max(0, indent - 1);
      formatted += tab.repeat(indent) + token + '\n';
    } else if (token.match(/^<.*\/>$/)) {
      formatted += tab.repeat(indent) + token + '\n';
    } else if (token.match(/^<.*>$/)) {
      formatted += tab.repeat(indent) + token + '\n';
      indent++;
    } else {
      const trimmed = token.trim();
      if (trimmed) {
        formatted += tab.repeat(indent) + trimmed + '\n';
      }
    }
  }

  return formatted.trim();
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}
