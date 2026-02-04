// ============================================================
// Collections Webview View Provider
// ============================================================

import * as vscode from 'vscode';
import { BaseViewProvider, ViewState } from './baseViewProvider';
import { Collection } from '../../shared/types';
import { StorageService } from '../services/storageService';
import { generateId } from '../../shared/utils';

interface CollectionsState extends ViewState {
  collections: Collection[];
  expandedItems: Set<string>;
  selectedId: string | null;
}

export class CollectionsViewProvider extends BaseViewProvider<CollectionsState> {
  private _storage: StorageService;
  private _disposables: vscode.Disposable[] = [];

  constructor(context: vscode.ExtensionContext) {
    super(context, {
      collections: [],
      expandedItems: new Set<string>(),
      selectedId: null,
    });
    this._storage = new StorageService(context);
  }

  public async resolveWebviewView(webviewView: vscode.WebviewView): Promise<void> {
    this._view = webviewView;

    webviewView.webview.options = this.getWebviewOptions();
    webviewView.webview.html = this.getHtml(webviewView, this.getInitialHtml());

    // Load initial data
    await this.loadCollections();

    // Handle messages from webview
    webviewView.webview.onDidReceiveMessage(async (data) => {
      console.log('[CollectionsView] Received message:', data);
      await this.handleMessage(data);
    });

    // Handle visibility changes
    webviewView.onDidChangeVisibility(async () => {
      if (webviewView.visible) {
        await this.loadCollections();
      }
    });
  }

  private async loadCollections(): Promise<void> {
    const collections = await this._storage.loadCollections();
    this._state.collections = collections || [];
    this.refresh();
  }

  private async handleMessage(message: { type: string; data: any }): Promise<void> {
    console.log('[CollectionsView] Handling message:', message.type, message.data);
    switch (message.type) {
      case 'createCollection':
        await this.createCollection(message.data.name);
        break;
      case 'deleteCollection':
        await this.deleteCollection(message.data.id);
        break;
      case 'renameCollection':
        await this.renameCollection(message.data.id, message.data.name);
        break;
      case 'duplicateCollection':
        await this.duplicateCollection(message.data.id);
        break;
      case 'toggleExpand':
        const currentExpanded = this._state.expandedItems as Set<string>;
        if (currentExpanded.has(message.data.id)) {
          currentExpanded.delete(message.data.id);
        } else {
          currentExpanded.add(message.data.id);
        }
        this.refresh();
        break;
      case 'openRequest':
        vscode.commands.executeCommand('httpClient.open', {
          action: 'editRequest',
          requestId: message.data.requestId,
        });
        break;
      case 'newRequest':
        vscode.commands.executeCommand('httpClient.open', {
          action: 'newRequest',
        });
        break;
    }
  }

  private async createCollection(name: string): Promise<void> {
    console.log('[CollectionsView] Creating collection:', name);
    const newCollection: Collection = {
      id: generateId(),
      name,
      description: '',
      folders: [],
      requests: [],
      created: Date.now(),
      modified: Date.now(),
    };

    await this._storage.saveCollection(newCollection);
    await this.loadCollections();
    vscode.window.showInformationMessage(`Collection "${name}" created`);
  }

  private async deleteCollection(id: string): Promise<void> {
    console.log('[CollectionsView] Deleting collection:', id);
    await this._storage.deleteCollection(id);
    await this.loadCollections();
    vscode.window.showInformationMessage('Collection deleted');
  }

  private async renameCollection(id: string, name: string): Promise<void> {
    console.log('[CollectionsView] Renaming collection:', id, name);
    const collections = await this._storage.loadCollections();
    const collection = collections.find((c) => c.id === id);
    if (collection) {
      collection.name = name;
      collection.modified = Date.now();
      await this._storage.saveCollection(collection);
      await this.loadCollections();
      vscode.window.showInformationMessage(`Collection renamed to "${name}"`);
    }
  }

  private async duplicateCollection(id: string): Promise<void> {
    console.log('[CollectionsView] Duplicating collection:', id);
    const collections = await this._storage.loadCollections();
    const original = collections.find((c) => c.id === id);
    if (original) {
      const duplicated: Collection = {
        ...JSON.parse(JSON.stringify(original)),
        id: generateId(),
        name: `${original.name} (Copy)`,
        created: Date.now(),
        modified: Date.now(),
      };
      await this._storage.saveCollection(duplicated);
      await this.loadCollections();
      vscode.window.showInformationMessage(`Collection duplicated as "${duplicated.name}"`);
    }
  }

  private getInitialHtml(): string {
    return `
      <div class="collections-container">
        <div class="new-request-section">
          <button class="new-request-btn" data-action="newRequest">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M8 3v10M3 8h10" stroke-linecap="round"/>
            </svg>
            <span>New Request</span>
          </button>
        </div>
        <div class="collections-header">
          <input
            type="text"
            class="search-input"
            placeholder="Search collections..."
            id="searchInput"
          />
          <button class="icon-button" data-action="newCollection" title="New Collection">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="collections-list" id="collectionsList"></div>
      </div>
    `;
  }

  protected getHtml(webviewView: vscode.WebviewView, content: string): string {
    const webview = webviewView.webview;
    const nonce = this.getNonce();

    // Convert Set to array for JSON serialization
    const stateForJson = {
      ...this._state,
      expandedItems: Array.from(this._state.expandedItems as Set<string>),
    };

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
      --vscode-font-weight: var(--vscode-font-weight);
      --vscode-sideBar-background: var(--vscode-sideBar-background);
      --vscode-sideBar-foreground: var(--vscode-sideBar-foreground);
      --vscode-sideBar-border: var(--vscode-sideBar-border);
      --vscode-list-hoverBackground: var(--vscode-list-hoverBackground);
      --vscode-list-activeSelectionBackground: var(--vscode-list-activeSelectionBackground);
      --vscode-list-activeSelectionForeground: var(--vscode-list-activeSelectionForeground);
      --vscode-button-secondaryBackground: var(--vscode-button-secondaryBackground);
      --vscode-button-secondaryForeground: var(--vscode-button-secondaryForeground);
      --vscode-button-secondaryHoverBackground: var(--vscode-button-secondaryHoverBackground);
      --vscode-input-background: var(--vscode-input-background);
      --vscode-input-foreground: var(--vscode-input-foreground);
      --vscode-input-border: var(--vscode-input-border);
      --vscode-icon-foreground: var(--vscode-icon-foreground);
      --vscode-descriptionForeground: var(--vscode-descriptionForeground);
      --vscode-toolbar-hoverBackground: var(--vscode-toolbar-hoverBackground);
      --vscode-focusBorder: var(--vscode-focusBorder);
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

    .collections-container {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .new-request-section {
      padding: 8px;
      border-bottom: 1px solid var(--vscode-sideBar-border);
    }

    .new-request-btn {
      width: 100%;
      background: var(--vscode-button-primaryBackground, #0e639c);
      color: var(--vscode-button-primaryForeground, #ffffff);
      border: none;
      border-radius: 2px;
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: background 0.15s ease;
    }

    .new-request-btn:hover {
      background: var(--vscode-button-primaryHoverBackground, #1177bb);
    }

    .new-request-btn:active {
      transform: translateY(1px);
    }

    .collections-header {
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

    .collections-list {
      flex: 1;
      overflow-y: auto;
    }

    .collection-item {
      display: flex;
      align-items: center;
      padding: 6px 8px;
      cursor: pointer;
      user-select: none;
    }

    .collection-item:hover {
      background: var(--vscode-list-hoverBackground);
    }

    .expand-icon {
      width: 16px;
      height: 16px;
      margin-right: 4px;
      transition: transform 0.15s;
      flex-shrink: 0;
    }

    .expand-icon.expanded {
      transform: rotate(90deg);
    }

    .item-icon {
      width: 16px;
      height: 16px;
      margin-right: 6px;
    }

    .item-label {
      flex: 1;
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-actions {
      display: none;
      gap: 2px;
    }

    .collection-item:hover .item-actions {
      display: flex;
    }

    .action-button {
      background: transparent;
      border: none;
      color: var(--vscode-icon-foreground);
      cursor: pointer;
      padding: 2px 4px;
      border-radius: 2px;
      opacity: 0.7;
      font-size: 12px;
    }

    .action-button:hover {
      opacity: 1;
      background: var(--vscode-toolbar-hoverBackground);
    }

    .children {
      margin-left: 16px;
    }

    .method-badge {
      font-size: 10px;
      padding: 2px 4px;
      border-radius: 2px;
      margin-right: 6px;
      font-weight: 500;
    }

    .method-GET { background: #61affe; color: white; }
    .method-POST { background: #49cc90; color: white; }
    .method-PUT { background: #fca130; color: white; }
    .method-PATCH { background: #50e3c2; color: white; }
    .method-DELETE { background: #f93e3e; color: white; }

    .empty-state {
      padding: 30px 20px;
      text-align: center;
      color: var(--vscode-descriptionForeground);
      font-size: 12px;
    }

    .empty-state-icon {
      font-size: 40px;
      margin-bottom: 10px;
      opacity: 0.5;
    }
  </style>
</head>
<body>
  <div id="root">${content}</div>
  <script nonce="${nonce}">
    (function() {
      // Initialize VSCode API
      const vscode = acquireVsCodeApi();

      // State management
      let state = ${JSON.stringify(stateForJson)};
      let searchTerm = '';

      // Helper functions
      function setState(newState) {
        state = { ...state, ...newState };
        vscode.setState(state);
      }

      function sendMessage(type, data) {
        console.log('[CollectionsView] Sending message:', type, data);
        vscode.postMessage({ type, data });
      }

      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      // Render functions
      function render() {
        const list = document.getElementById('collectionsList');
        if (!list) return;

        const filteredCollections = (state.collections || []).filter(c =>
          c.name.toLowerCase().includes(searchTerm.toLowerCase())
        );

        if (filteredCollections.length === 0) {
          list.innerHTML = \`
            <div class="empty-state">
              <div class="empty-state-icon">📚</div>
              <div>\${searchTerm ? 'No collections found' : 'No collections yet'}</div>
              \${!searchTerm ? '<div style="font-size: 11px; margin-top: 6px; opacity: 0.7;">Click + to create one</div>' : ''}
            </div>
          \`;
          return;
        }

        list.innerHTML = filteredCollections.map(collection => renderCollection(collection)).join('');
      }

      function renderCollection(collection) {
        const isExpanded = (state.expandedItems || []).includes(collection.id);
        return \`
          <div class="collection-item" data-id="\${collection.id}">
            <span class="expand-icon \${isExpanded ? 'expanded' : ''}" data-id="\${collection.id}" data-action="toggle">
              <svg width="100%" height="100%" viewBox="0 0 16 16" fill="currentColor">
                <path d="M6 4l4 4-4 4V4z"/>
              </svg>
            </span>
            <span class="item-icon">📚</span>
            <span class="item-label">\${escapeHtml(collection.name)}</span>
            <span class="item-actions">
              <button class="action-button" data-action="duplicate" data-id="\${collection.id}" title="Duplicate">📋</button>
              <button class="action-button" data-action="delete" data-id="\${collection.id}" title="Delete">🗑️</button>
            </span>
          </div>
        \`;
      }

      // Event delegation - handles all clicks through a single listener
      document.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const button = target.closest('[data-action]') as HTMLElement;

        if (!button) return;

        e.preventDefault();
        e.stopPropagation();

        const action = button.dataset.action;
        const id = button.dataset.id;

        console.log('[CollectionsView] Button clicked:', action, id);

        switch (action) {
          case 'newCollection':
            const name = prompt('Enter collection name:', 'New Collection');
            if (name && name.trim()) {
              sendMessage('createCollection', { name: name.trim() });
            }
            break;

          case 'newRequest':
            sendMessage('newRequest', {});
            break;

          case 'toggle':
            if (id) {
              sendMessage('toggleExpand', { id });
            }
            break;

          case 'delete':
            if (id && confirm('Delete this collection?')) {
              sendMessage('deleteCollection', { id });
            }
            break;

          case 'duplicate':
            if (id) {
              sendMessage('duplicateCollection', { id });
            }
            break;
        }
      });

      // Search input handler
      document.addEventListener('input', (e) => {
        const target = e.target as HTMLInputElement;
        if (target.id === 'searchInput') {
          searchTerm = target.value;
          render();
        }
      });

      // Handle messages from extension
      window.addEventListener('message', (event) => {
        const message = event.data;
        console.log('[CollectionsView] Received message from extension:', message);
        if (message.type === 'updateState') {
          setState(message.data);
          render();
        }
      });

      // Initial render
      console.log('[CollectionsView] Initializing...');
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
