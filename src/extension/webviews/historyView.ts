// ============================================================
// History Webview View Provider
// ============================================================

import * as vscode from 'vscode';
import { BaseViewProvider, ViewState } from './baseViewProvider';
import { HistoryEntry } from '../../shared/types';

interface HistoryState extends ViewState {
  history: HistoryEntry[];
  searchTerm: string;
}

export class HistoryViewProvider extends BaseViewProvider<HistoryState> {
  private _disposables: vscode.Disposable[] = [];

  constructor(context: vscode.ExtensionContext) {
    super(context, {
      history: [],
      searchTerm: '',
    });
  }

  public async resolveWebviewView(webviewView: vscode.WebviewView): Promise<void> {
    this._view = webviewView;

    webviewView.webview.options = this.getWebviewOptions();
    webviewView.webview.html = this.getHtml(webviewView, this.getInitialHtml());

    // Load initial data
    await this.loadHistory();

    // Handle messages from webview
    webviewView.webview.onDidReceiveMessage(async (data) => {
      console.log('[HistoryView] Received message:', data);
      await this.handleMessage(data);
    });

    // Handle visibility changes
    webviewView.onDidChangeVisibility(async () => {
      if (webviewView.visible) {
        await this.loadHistory();
      }
    });
  }

  private async loadHistory(): Promise<void> {
    const history = await this._context.globalState.get<HistoryEntry[]>('httpClient.history', []);
    this._state.history = history || [];
    this.refresh();
  }

  private async handleMessage(message: { type: string; data: any }): Promise<void> {
    console.log('[HistoryView] Handling message:', message.type, message.data);
    switch (message.type) {
      case 'search':
        this._state.searchTerm = message.data.term;
        this.refresh();
        break;
      case 'deleteEntry':
        await this.deleteEntry(message.data.id);
        break;
      case 'clearHistory':
        await this.clearHistory();
        break;
      case 'replayRequest':
        vscode.commands.executeCommand('httpClient.open', {
          action: 'replayRequest',
          historyId: message.data.id,
        });
        break;
      case 'openRequest':
        vscode.commands.executeCommand('httpClient.open', {
          action: 'editRequest',
          historyId: message.data.id,
        });
        break;
    }
  }

  private async deleteEntry(id: string): Promise<void> {
    console.log('[HistoryView] Deleting entry:', id);
    const history = await this._context.globalState.get<HistoryEntry[]>('httpClient.history', []);
    const filtered = history.filter((h) => h.id !== id);
    await this._context.globalState.update('httpClient.history', filtered);
    await this.loadHistory();
    vscode.window.showInformationMessage('History entry deleted');
  }

  private async clearHistory(): Promise<void> {
    console.log('[HistoryView] Clearing history');
    await this._context.globalState.update('httpClient.history', []);
    await this.loadHistory();
    vscode.window.showInformationMessage('History cleared');
  }

  private getInitialHtml(): string {
    return `
      <div class="history-container">
        <div class="history-header">
          <input
            type="text"
            class="search-input"
            placeholder="Search history..."
            id="searchInput"
          />
          <button class="icon-button" data-action="clearHistory" title="Clear History">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="history-list" id="historyList"></div>
      </div>
    `;
  }

  protected getHtml(webviewView: vscode.WebviewView, content: string): string {
    const webview = webviewView.webview;
    const nonce = this.getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src ${webview.cspSource};">
  <style>
    :root {
      --vscode-font-family: var(--vscode-font-family);
      --vscode-font-size: var(--vscode-font-size);
      --vscode-sideBar-background: var(--vscode-sideBar-background);
      --vscode-sideBar-foreground: var(--vscode-sideBar-foreground);
      --vscode-sideBar-border: var(--vscode-sideBar-border);
      --vscode-list-hoverBackground: var(--vscode-list-hoverBackground);
      --vscode-button-secondaryBackground: var(--vscode-button-secondaryBackground);
      --vscode-button-secondaryForeground: var(--vscode-button-secondaryForeground);
      --vscode-button-secondaryHoverBackground: var(--vscode-button-secondaryHoverBackground);
      --vscode-button-primaryBackground: var(--vscode-button-primaryBackground);
      --vscode-button-primaryForeground: var(--vscode-button-primaryForeground);
      --vscode-button-primaryHoverBackground: var(--vscode-button-primaryHoverBackground);
      --vscode-input-background: var(--vscode-input-background);
      --vscode-input-foreground: var(--vscode-input-foreground);
      --vscode-input-border: var(--vscode-input-border);
      --vscode-testing-iconPassed: var(--vscode-testing-iconPassed);
      --vscode-testing-iconFailed: var(--vscode-testing-iconFailed);
      --vscode-descriptionForeground: var(--vscode-descriptionForeground);
      --vscode-toolbar-hoverBackground: var(--vscode-toolbar-hoverBackground);
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-sideBar-foreground);
      background: var(--vscode-sideBar-background);
      overflow: hidden;
    }

    #root {
      height: 100vh;
      overflow: auto;
    }

    ::-webkit-scrollbar {
      width: 10px;
      height: 10px;
    }

    ::-webkit-scrollbar-track {
      background: var(--vscode-sideBar-background);
    }

    ::-webkit-scrollbar-thumb {
      background: var(--vscode-scrollbarSlider-background);
      border-radius: 5px;
    }

    ::-webkit-scrollbar-thumb:hover {
      background: var(--vscode-scrollbarSlider-hoverBackground);
    }

    .history-container {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .history-header {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 8px;
      border-bottom: 1px solid var(--vscode-sideBar-border);
    }

    .search-input {
      flex: 1;
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border: 1px solid var(--vscode-input-border);
      border-radius: 2px;
      padding: 4px 8px;
      font-size: 12px;
      outline: none;
    }

    .search-input:focus {
      border-color: var(--vscode-focusBorder);
    }

    .icon-button {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
      border: none;
      border-radius: 2px;
      padding: 4px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      height: 24px;
    }

    .icon-button:hover {
      background: var(--vscode-button-secondaryHoverBackground);
    }

    .history-list {
      flex: 1;
      overflow-y: auto;
    }

    .history-item {
      padding: 8px 12px;
      border-bottom: 1px solid var(--vscode-sideBar-border);
      cursor: pointer;
      user-select: none;
    }

    .history-item:hover {
      background: var(--vscode-list-hoverBackground);
    }

    .history-item-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }

    .method-badge {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 2px;
      font-weight: 600;
      min-width: 45px;
      text-align: center;
    }

    .method-GET { background: #61affe; color: white; }
    .method-POST { background: #49cc90; color: white; }
    .method-PUT { background: #fca130; color: white; }
    .method-PATCH { background: #50e3c2; color: white; }
    .method-DELETE { background: #f93e3e; color: white; }
    .method-HEAD { background: #9013fe; color: white; }
    .method-OPTIONS { background: #a6a6a6; color: white; }

    .status-badge {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 2px;
      font-weight: 600;
      min-width: 30px;
      text-align: center;
    }

    .status-success { background: var(--vscode-testing-iconPassed); color: white; }
    .status-error { background: var(--vscode-testing-iconFailed); color: white; }
    .status-redirect { background: #fca130; color: white; }
    .status-info { background: var(--vscode-descriptionForeground); color: var(--vscode-sideBar-background); }

    .history-url {
      flex: 1;
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--vscode-descriptionForeground);
    }

    .history-time {
      font-size: 10px;
      color: var(--vscode-descriptionForeground);
    }

    .history-name {
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 2px;
    }

    .history-actions {
      display: none;
      gap: 4px;
      margin-top: 6px;
    }

    .history-item:hover .history-actions {
      display: flex;
    }

    .action-btn {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
      border: none;
      border-radius: 2px;
      padding: 4px 8px;
      font-size: 11px;
      cursor: pointer;
    }

    .action-btn:hover {
      background: var(--vscode-button-secondaryHoverBackground);
    }

    .action-btn.replay {
      background: var(--vscode-button-primaryBackground);
      color: var(--vscode-button-primaryForeground);
    }

    .action-btn.replay:hover {
      background: var(--vscode-button-primaryHoverBackground);
    }

    .empty-state {
      padding: 40px 20px;
      text-align: center;
      color: var(--vscode-descriptionForeground);
    }

    .empty-state-icon {
      font-size: 48px;
      margin-bottom: 12px;
      opacity: 0.4;
    }

    .empty-state-text {
      font-size: 13px;
    }

    .empty-state-subtext {
      font-size: 11px;
      margin-top: 4px;
      opacity: 0.7;
    }

    .group-header {
      padding: 8px 12px;
      font-size: 11px;
      font-weight: 600;
      color: var(--vscode-descriptionForeground);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      background: var(--vscode-sideBar-background);
      position: sticky;
      top: 0;
      z-index: 1;
    }
  </style>
</head>
<body>
  <div id="root">${content}</div>
  <script nonce="${nonce}">
    (function() {
      const vscode = acquireVsCodeApi();

      let state = ${JSON.stringify(this._state)};

      function setState(newState) {
        state = { ...state, ...newState };
        vscode.setState(state);
      }

      function sendMessage(type, data) {
        console.log('[HistoryView] Sending message:', type, data);
        vscode.postMessage({ type, data });
      }

      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      function render() {
        const list = document.getElementById('historyList');
        if (!list) return;

        const searchTerm = state.searchTerm ? state.searchTerm.toLowerCase() : '';

        let filteredHistory = state.history;
        if (searchTerm) {
          filteredHistory = state.history.filter(entry =>
            entry.request.name.toLowerCase().includes(searchTerm) ||
            entry.request.url.toLowerCase().includes(searchTerm)
          );
        }

        if (filteredHistory.length === 0) {
          list.innerHTML = \`
            <div class="empty-state">
              <div class="empty-state-icon">📜</div>
              <div class="empty-state-text">\${searchTerm ? 'No matching history' : 'No request history yet'}</div>
              \${!searchTerm ? '<div class="empty-state-subtext">Send a request to see it here</div>' : ''}
            </div>
          \`;
          return;
        }

        // Group by date
        const grouped = groupByDate(filteredHistory);
        let html = '';

        for (const [date, entries] of Object.entries(grouped)) {
          html += \`<div class="group-header">\${date}</div>\`;
          html += entries.map(entry => renderHistoryItem(entry)).join('');
        }

        list.innerHTML = html;
      }

      function groupByDate(history) {
        const groups = {};
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const yesterday = today - 86400000;
        const weekAgo = today - 6 * 86400000;

        for (const entry of history) {
          let date;
          const entryTime = entry.timestamp;

          if (entryTime >= today) {
            date = 'Today';
          } else if (entryTime >= yesterday) {
            date = 'Yesterday';
          } else if (entryTime >= weekAgo) {
            date = 'Last 7 Days';
          } else {
            date = new Date(entryTime).toLocaleDateString();
          }

          if (!groups[date]) {
            groups[date] = [];
          }
          groups[date].push(entry);
        }

        return groups;
      }

      function renderHistoryItem(entry) {
        const methodClass = 'method-' + entry.request.method;
        const status = entry.response.statusCode;

        let statusClass = 'status-info';
        if (status >= 200 && status < 300) statusClass = 'status-success';
        else if (status >= 300 && status < 400) statusClass = 'status-redirect';
        else if (status >= 400) statusClass = 'status-error';

        const time = new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        return \`
          <div class="history-item" data-id="\${entry.id}">
            \${entry.request.name ? \`<div class="history-name">\${escapeHtml(entry.request.name)}</div>\` : ''}
            <div class="history-item-header">
              <span class="method-badge \${methodClass}">\${entry.request.method}</span>
              <span class="status-badge \${statusClass}">\${status}</span>
              <span class="history-url">\${escapeHtml(entry.request.url)}</span>
            </div>
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <span class="history-time">\${time}</span>
              <div class="history-actions">
                <button class="action-btn replay" data-action="replay" data-id="\${entry.id}">▶ Replay</button>
                <button class="action-btn" data-action="delete" data-id="\${entry.id}">🗑️</button>
              </div>
            </div>
          </div>
        \`;
      }

      // Event delegation - handles all clicks through a single listener
      document.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const button = target.closest('[data-action]') as HTMLElement;
        const historyItem = target.closest('.history-item') as HTMLElement;

        if (!button && !historyItem) return;

        e.preventDefault();
        e.stopPropagation();

        const action = button?.dataset.action;
        const id = button?.dataset.id || historyItem?.dataset.id;

        console.log('[HistoryView] Button clicked:', action, id);

        if (button) {
          switch (action) {
            case 'clearHistory':
              if (confirm('Clear all history?')) {
                sendMessage('clearHistory', {});
              }
              break;

            case 'replay':
              if (id) {
                sendMessage('replayRequest', { id });
              }
              break;

            case 'delete':
              if (id && confirm('Delete this history entry?')) {
                sendMessage('deleteEntry', { id });
              }
              break;
          }
        } else if (historyItem && !button) {
          // Clicked on history item itself
          if (id) {
            sendMessage('openRequest', { id });
          }
        }
      });

      // Search input handler
      document.addEventListener('input', (e) => {
        const target = e.target as HTMLInputElement;
        if (target.id === 'searchInput') {
          sendMessage('search', { term: target.value });
        }
      });

      window.addEventListener('message', (event) => {
        const message = event.data;
        console.log('[HistoryView] Received message from extension:', message);
        if (message.type === 'updateState') {
          setState(message.data);
          render();
        }
      });

      console.log('[HistoryView] Initializing...');
      render();
    })();
  </script>
</body>
</html>`;
  }

  public dispose(): void {
    this._disposables.forEach(d => d.dispose());
  }
}
