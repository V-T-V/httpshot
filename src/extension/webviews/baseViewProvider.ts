// ============================================================
// Base Webview View Provider - Shared utilities
// ============================================================

import * as vscode from 'vscode';
import { WebviewOptions } from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export interface ViewState {
  [key: string]: any;
}

export abstract class BaseViewProvider<T extends ViewState> implements vscode.WebviewViewProvider {
  protected _view?: vscode.WebviewView;
  protected readonly _extensionUri: vscode.Uri;
  protected readonly _context: vscode.ExtensionContext;
  protected _state: T;

  constructor(
    context: vscode.ExtensionContext,
    initialState: T
  ) {
    this._context = context;
    this._extensionUri = context.extensionUri;
    this._state = initialState;
  }

  public abstract resolveWebviewView(
    webviewView: vscode.WebviewView
  ): void;

  public get view(): vscode.WebviewView | undefined {
    return this._view;
  }

  protected get webview(): vscode.Webview | undefined {
    return this._view?.webview;
  }

  protected get state(): T {
    return this._state;
  }

  protected set state(value: T) {
    this._state = value;
  }

  protected getWebviewOptions(): WebviewOptions {
    return {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this._extensionUri, 'webview', 'dist'),
        vscode.Uri.joinPath(this._extensionUri, 'resources'),
      ],
    };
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
      --vscode-font-weight: var(--vscode-font-weight);
      --vscode-editor-background: var(--vscode-editor-background);
      --vscode-editor-foreground: var(--vscode-editor-foreground);
      --vscode-sideBar-background: var(--vscode-sideBar-background);
      --vscode-sideBar-foreground: var(--vscode-sideBar-foreground);
      --vscode-sideBar-border: var(--vscode-sideBar-border);
      --vscode-list-hoverBackground: var(--vscode-list-hoverBackground);
      --vscode-list-activeSelectionBackground: var(--vscode-list-activeSelectionBackground);
      --vscode-list-activeSelectionForeground: var(--vscode-list-activeSelectionForeground);
      --vscode-list-focusHighlightForeground: var(--vscode-list-focusHighlightForeground);
      --vscode-button-primaryBackground: var(--vscode-button-primaryBackground);
      --vscode-button-primaryForeground: var(--vscode-button-primaryForeground);
      --vscode-button-primaryHoverBackground: var(--vscode-button-primaryHoverBackground);
      --vscode-button-secondaryBackground: var(--vscode-button-secondaryBackground);
      --vscode-button-secondaryForeground: var(--vscode-button-secondaryForeground);
      --vscode-button-secondaryHoverBackground: var(--vscode-button-secondaryHoverBackground);
      --vscode-input-background: var(--vscode-input-background);
      --vscode-input-foreground: var(--vscode-input-foreground);
      --vscode-input-border: var(--vscode-input-border);
      --vscode-input-placeholderForeground: var(--vscode-input-placeholderForeground);
      --vscode-icon-foreground: var(--vscode-icon-foreground);
      --vscode-foreground: var(--vscode-foreground);
      --vscode-errorForeground: var(--vscode-errorForeground);
      --vscode-testing-iconPassed: var(--vscode-testing-iconPassed);
      --vscode-testing-iconFailed: var(--vscode-testing-iconFailed);
      --vscode-textCodeBlock-background: var(--vscode-textCodeBlock-background);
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

    /* Scrollbar styling */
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
  </style>
</head>
<body>
  <div id="root">${content}</div>
  <script nonce="${nonce}">
    // Initialize VSCode API
    const vscode = acquireVsCodeApi();

    // State management
    let state = ${JSON.stringify(this._state)};

    // Update state
    function setState(newState) {
      state = { ...state, ...newState };
      vscode.setState(state);
    }

    // Send message to extension
    function sendMessage(type, data) {
      vscode.postMessage({ type, data });
    }

    // Listen for messages from extension
    window.addEventListener('message', (event) => {
      const message = event.data;
      handleMessage(message);
    });

    // Handle incoming messages
    function handleMessage(message) {
      switch (message.type) {
        case 'updateState':
          setState(message.data);
          render();
          break;
        default:
          console.log('Unknown message type:', message.type);
      }
    }

    // Initial render
    render();
  </script>
</body>
</html>`;
  }

  protected getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
  }

  protected getUri(webview: vscode.Webview, ...pathParts: string[]): vscode.Uri {
    return webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, ...pathParts));
  }

  protected async readWebviewResource(...pathParts: string[]): Promise<string> {
    const filePath = path.join(this._extensionUri.fsPath, ...pathParts);
    try {
      return await fs.promises.readFile(filePath, 'utf-8');
    } catch (error) {
      console.error(`Failed to read webview resource: ${filePath}`, error);
      return '';
    }
  }

  public postMessage(message: any): void {
    this._view?.webview.postMessage(message);
  }

  public refresh(): void {
    this.postMessage({
      type: 'updateState',
      data: this._state,
    });
  }
}
