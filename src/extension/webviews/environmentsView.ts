// ============================================================
// Environments Webview View Provider
// ============================================================

import * as vscode from 'vscode';
import { BaseViewProvider, ViewState } from './baseViewProvider';
import { Environment } from '../../shared/types';
import { StorageService } from '../services/storageService';
import { EnvironmentService } from '../services/environmentService';
import { generateId } from '../../shared/utils';

interface EnvironmentsState extends ViewState {
  environments: Environment[];
  activeEnvironmentId: string | null;
  expandedEnvId: string | null;
}

export class EnvironmentsViewProvider extends BaseViewProvider<EnvironmentsState> {
  private _environmentService: EnvironmentService;
  private _disposables: vscode.Disposable[] = [];

  constructor(context: vscode.ExtensionContext) {
    super(context, {
      environments: [],
      activeEnvironmentId: null,
      expandedEnvId: null,
    });
    this._environmentService = new EnvironmentService(context, new StorageService(context));
  }

  public async resolveWebviewView(webviewView: vscode.WebviewView): Promise<void> {
    this._view = webviewView;

    webviewView.webview.options = this.getWebviewOptions();
    webviewView.webview.html = this.getHtml(webviewView, this.getInitialHtml());

    // Load initial data
    await this.loadEnvironments();

    // Handle messages from webview
    webviewView.webview.onDidReceiveMessage(async (data) => {
      console.log('[EnvironmentsView] Received message:', data);
      await this.handleMessage(data);
    });

    // Handle visibility changes
    webviewView.onDidChangeVisibility(async () => {
      if (webviewView.visible) {
        await this.loadEnvironments();
      }
    });
  }

  private async loadEnvironments(): Promise<void> {
    const storage = new StorageService(this._context);
    const environments = await storage.loadEnvironments();
    this._state.environments = Array.isArray(environments)
      ? environments
      : (environments as { environments?: Environment[] })?.environments || [];
    this._state.activeEnvironmentId = await this._environmentService.getActiveEnvironmentId();
    this.refresh();
  }

  private async handleMessage(message: { type: string; data: any }): Promise<void> {
    console.log('[EnvironmentsView] Handling message:', message.type, message.data);
    switch (message.type) {
      case 'createEnvironment':
        await this.createEnvironment(message.data.name);
        break;
      case 'deleteEnvironment':
        await this.deleteEnvironment(message.data.id);
        break;
      case 'renameEnvironment':
        await this.renameEnvironment(message.data.id, message.data.name);
        break;
      case 'setActiveEnvironment':
        await this.setActiveEnvironment(message.data.id);
        break;
      case 'toggleExpand':
        this._state.expandedEnvId = this._state.expandedEnvId === message.data.id ? null : message.data.id;
        this.refresh();
        break;
    }
  }

  private async createEnvironment(name: string): Promise<void> {
    console.log('[EnvironmentsView] Creating environment:', name);
    const storage = new StorageService(this._context);
    const environments = await storage.loadEnvironments();

    // Deactivate all
    for (const env of environments) {
      env.isActive = false;
    }

    const newEnvironment: Environment = {
      id: generateId(),
      name,
      variables: [],
      isActive: true,
    };

    environments.push(newEnvironment);

    for (const env of environments) {
      await storage.saveEnvironment(env);
    }

    await this._environmentService.setActiveEnvironment(newEnvironment.id);
    await this.loadEnvironments();
    vscode.window.showInformationMessage(`Environment "${name}" created`);
  }

  private async deleteEnvironment(id: string): Promise<void> {
    console.log('[EnvironmentsView] Deleting environment:', id);
    const storage = new StorageService(this._context);
    await storage.deleteEnvironment(id);
    await this._environmentService.setActiveEnvironment(null);
    await this.loadEnvironments();
    vscode.window.showInformationMessage('Environment deleted');
  }

  private async renameEnvironment(id: string, name: string): Promise<void> {
    console.log('[EnvironmentsView] Renaming environment:', id, name);
    const storage = new StorageService(this._context);
    const environments = await storage.loadEnvironments();
    const environment = environments.find((e) => e.id === id);
    if (environment) {
      environment.name = name;
      await storage.saveEnvironment(environment);
      await this.loadEnvironments();
      vscode.window.showInformationMessage(`Environment renamed to "${name}"`);
    }
  }

  private async setActiveEnvironment(id: string): Promise<void> {
    await this._environmentService.setActiveEnvironment(id);
    await this.loadEnvironments();
  }

  private getInitialHtml(): string {
    return `
      <div class="environments-container">
        <div class="environments-header">
          <span class="header-title">Environments</span>
          <button class="icon-button" data-action="newEnvironment" title="New Environment">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="environments-list" id="environmentsList"></div>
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
      --vscode-list-activeSelectionBackground: var(--vscode-list-activeSelectionBackground);
      --vscode-list-activeSelectionForeground: var(--vscode-list-activeSelectionForeground);
      --vscode-button-secondaryBackground: var(--vscode-button-secondaryBackground);
      --vscode-button-secondaryForeground: var(--vscode-button-secondaryForeground);
      --vscode-button-secondaryHoverBackground: var(--vscode-button-secondaryHoverBackground);
      --vscode-icon-foreground: var(--vscode-icon-foreground);
      --vscode-testing-iconPassed: var(--vscode-testing-iconPassed);
      --vscode-descriptionForeground: var(--vscode-descriptionForeground);
      --vscode-toolbar-hoverBackground: var(--vscode-toolbar-hoverBackground);
      --vscode-textCodeBlock-background: var(--vscode-textCodeBlock-background);
      --vscode-textCodeBlock-foreground: var(--vscode-textCodeBlock-foreground);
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

    .environments-container {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .environments-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      border-bottom: 1px solid var(--vscode-sideBar-border);
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .header-title {
      color: var(--vscode-descriptionForeground);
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

    .environments-list {
      flex: 1;
      overflow-y: auto;
    }

    .environment-item {
      border-bottom: 1px solid var(--vscode-sideBar-border);
    }

    .environment-header {
      display: flex;
      align-items: center;
      padding: 8px 12px;
      cursor: pointer;
      user-select: none;
    }

    .environment-header:hover {
      background: var(--vscode-list-hoverBackground);
    }

    .environment-header.active {
      background: var(--vscode-list-activeSelectionBackground);
      color: var(--vscode-list-activeSelectionForeground);
    }

    .expand-icon {
      width: 16px;
      height: 16px;
      margin-right: 6px;
      transition: transform 0.15s;
    }

    .expand-icon.expanded {
      transform: rotate(90deg);
    }

    .env-icon {
      width: 16px;
      height: 16px;
      margin-right: 8px;
    }

    .env-name {
      flex: 1;
      font-size: 13px;
      font-weight: 500;
    }

    .env-status {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-right: 8px;
    }

    .env-status.active {
      background: var(--vscode-testing-iconPassed);
      box-shadow: 0 0 4px var(--vscode-testing-iconPassed);
    }

    .env-status.inactive {
      background: var(--vscode-descriptionForeground);
    }

    .env-actions {
      display: none;
      gap: 2px;
    }

    .environment-header:hover .env-actions {
      display: flex;
    }

    .action-button {
      background: transparent;
      border: none;
      color: var(--vscode-icon-foreground);
      cursor: pointer;
      padding: 4px;
      border-radius: 2px;
      opacity: 0.7;
      font-size: 14px;
    }

    .action-button:hover {
      opacity: 1;
      background: var(--vscode-toolbar-hoverBackground);
    }

    .variables-container {
      background: var(--vscode-textCodeBlock-background);
      padding: 8px 12px;
    }

    .variable-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 0;
      font-size: 12px;
    }

    .variable-key {
      flex: 1;
      color: var(--vscode-textCodeBlock-foreground);
      font-family: monospace;
    }

    .variable-value {
      flex: 2;
      color: var(--vscode-descriptionForeground);
      font-family: monospace;
    }

    .empty-state {
      padding: 30px 20px;
      text-align: center;
      color: var(--vscode-descriptionForeground);
      font-size: 13px;
    }

    .empty-state-icon {
      font-size: 40px;
      margin-bottom: 12px;
      opacity: 0.5;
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
        console.log('[EnvironmentsView] Sending message:', type, data);
        vscode.postMessage({ type, data });
      }

      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      function render() {
        const list = document.getElementById('environmentsList');
        if (!list) return;

        const environments = state.environments || [];

        if (environments.length === 0) {
          list.innerHTML = \`
            <div class="empty-state">
              <div class="empty-state-icon">🌍</div>
              <div>No environments yet</div>
              <div style="font-size: 11px; margin-top: 8px; opacity: 0.7;">Click + to create one</div>
            </div>
          \`;
          return;
        }

        list.innerHTML = environments.map(env => renderEnvironment(env)).join('');
      }

      function renderEnvironment(env) {
        const isActive = state.activeEnvironmentId === env.id;
        const isExpanded = state.expandedEnvId === env.id;
        return \`
          <div class="environment-item">
            <div class="environment-header \${isActive ? 'active' : ''}" data-id="\${env.id}">
              <span class="expand-icon \${isExpanded ? 'expanded' : ''}" data-id="\${env.id}" data-action="toggle">
                <svg width="100%" height="100%" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M6 4l4 4-4 4V4z"/>
                </svg>
              </span>
              <span class="env-status \${isActive ? 'active' : 'inactive'}"></span>
              <span class="env-icon">🌍</span>
              <span class="env-name">\${escapeHtml(env.name)}</span>
              <span class="env-actions">
                \${!isActive ? \`<button class="action-button" data-action="activate" data-id="\${env.id}" title="Set Active">⚡</button>\` : ''}
                <button class="action-button" data-action="rename" data-id="\${env.id}" data-name="\${escapeHtml(env.name)}" title="Rename">✏️</button>
                <button class="action-button" data-action="delete" data-id="\${env.id}" title="Delete">🗑️</button>
              </span>
            </div>
            \${isExpanded ? \`<div class="variables-container">
              \${(env.variables || []).map(v => \`
                <div class="variable-row">
                  <span class="variable-key">\${escapeHtml(v.key)}</span>
                  <span class="variable-value">\${escapeHtml(v.value)}</span>
                </div>
              \`).join('')}
            </div>\` : ''}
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
        const name = button.dataset.name;

        console.log('[EnvironmentsView] Button clicked:', action, id, name);

        switch (action) {
          case 'newEnvironment':
            const newName = prompt('Enter environment name:', 'New Environment');
            if (newName && newName.trim()) {
              sendMessage('createEnvironment', { name: newName.trim() });
            }
            break;

          case 'toggle':
            if (id) {
              sendMessage('toggleExpand', { id });
            }
            break;

          case 'activate':
            if (id) {
              sendMessage('setActiveEnvironment', { id });
            }
            break;

          case 'delete':
            if (id && confirm('Delete this environment?')) {
              sendMessage('deleteEnvironment', { id });
            }
            break;

          case 'rename':
            if (id && name) {
              const renamed = prompt('Enter new name:', name);
              if (renamed && renamed !== name) {
                sendMessage('renameEnvironment', { id, name: renamed });
              }
            }
            break;
        }
      });

      window.addEventListener('message', (event) => {
        const message = event.data;
        console.log('[EnvironmentsView] Received message from extension:', message);
        if (message.type === 'updateState') {
          setState(message.data);
          render();
        }
      });

      console.log('[EnvironmentsView] Initializing...');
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
