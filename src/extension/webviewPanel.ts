// ============================================================
// Webview Panel Manager
// ============================================================

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getNonce } from '../shared/utils';
import { MESSAGE_PROTOCOL, MessageHandler } from './messaging/protocol';
import { registerMessageHandlers } from './messaging/handlers';

const DEV_PORT = 5173;

interface DevUris {
  refreshUri: vscode.Uri;
  clientUri: vscode.Uri;
  entryUri: vscode.Uri;
  origin: string;
  wsOrigin: string;
}

interface PanelOptions {
  action?: string;
  requestId?: string;
  historyId?: string;
}

export class WebviewPanelManager {
  private panel: vscode.WebviewPanel | undefined;
  private disposables: vscode.Disposable[] = [];
  private messageHandlers: Map<string, MessageHandler>;

  constructor(
    private context: vscode.ExtensionContext
  ) {
    this.messageHandlers = registerMessageHandlers(context);
  }

  showOrCreatePanel(options: PanelOptions = {}) {
    const column = vscode.window.activeTextEditor?.viewColumn || vscode.ViewColumn.One;

    if (this.panel) {
      this.panel.reveal(column, true);
      this.sendInitialData(options);
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'httpClient.webview',
      'HttpShot',
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'dist'),
        ],
      }
    );

    // Get webview content asynchronously for dev mode
    this.getWebviewContent().then(html => {
      this.panel!.webview.html = html;
    });

    // Handle messages from webview
    this.panel.webview.onDidReceiveMessage(
      async (message) => {
        console.log('[Extension] Received message from webview:', message);
        const { command, payload, messageId } = message;

        const handler = this.messageHandlers.get(command);
        if (!handler) {
          console.warn(`[Extension] Unknown command: ${command}`);
          this.postMessage({
            command: 'error',
            payload: { message: `Unknown command: ${command}` },
            messageId,
          });
          return;
        }

        try {
          console.log(`[Extension] Executing handler for: ${command}`);
          const result = await handler(payload, this.panel!.webview);
          console.log(`[Extension] Handler result:`, result);
          this.postMessage({
            command,
            payload: result as MESSAGE_PROTOCOL['payload'],
            messageId,
          });
        } catch (error) {
          console.error(`[Extension] Handler error for ${command}:`, error);
          this.postMessage({
            command: 'error',
            payload: {
              message: error instanceof Error ? error.message : String(error),
              stack: error instanceof Error ? error.stack : undefined,
            },
            messageId,
          });
        }
      },
      undefined,
      this.disposables
    );

    // Handle panel dispose
    this.panel.onDidDispose(
      () => {
        this.panel = undefined;
        this.disposables.forEach((d) => d.dispose());
        this.disposables = [];
      },
      undefined,
      this.disposables
    );

    this.sendInitialData(options);
  }

  private sendInitialData(options: PanelOptions) {
    if (!this.panel) return;

    // Send initial state based on options
    this.postMessage({
      command: 'init',
      payload: {
        storageUri: this.context.globalStorageUri?.toString(),
        workspaceFolders: vscode.workspace.workspaceFolders?.map((f) => f.uri.toString()),
        options,
      },
    });
  }

  postMessage(message: MESSAGE_PROTOCOL) {
    console.log('[Extension] Sending message to webview:', message);
    this.panel?.webview.postMessage(message);
  }

  // Reload the webview content (useful after starting dev server)
  async reload() {
    if (this.panel) {
      this.panel.webview.html = await this.getWebviewContent();
    }
  }

  dispose() {
    this.panel?.dispose();
    this.disposables.forEach((d) => d.dispose());
  }

  private createBaseCSP(webview: vscode.Webview): string[] {
    return [
      `default-src 'none'`,
      `img-src ${webview.cspSource} https: data:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `font-src ${webview.cspSource} https:`,
    ];
  }

  private createDevCSP(
    webview: vscode.Webview,
    nonce: string,
    origin: string,
    wsOrigin: string,
  ): string {
    return [
      ...this.createBaseCSP(webview),
      `script-src 'nonce-${nonce}' 'unsafe-eval' ${origin}`,
      `connect-src ${origin} ${wsOrigin} ws://localhost:${DEV_PORT} ws://127.0.0.1:${DEV_PORT}`,
    ].join('; ') + ';';
  }

  private async getDevUris(): Promise<DevUris> {
    const refreshLocal = vscode.Uri.parse(
      `http://localhost:${DEV_PORT}/@react-refresh`,
    );
    const clientLocal = vscode.Uri.parse(`http://localhost:${DEV_PORT}/@vite/client`);
    const entryLocal = vscode.Uri.parse(`http://localhost:${DEV_PORT}/src/main.tsx`);

    console.log('[WebviewPanel] Converting URIs with asExternalUri...');
    console.log('[WebviewPanel] refreshLocal:', refreshLocal.toString());
    console.log('[WebviewPanel] clientLocal:', clientLocal.toString());
    console.log('[WebviewPanel] entryLocal:', entryLocal.toString());

    const [refreshUri, clientUri, entryUri] = await Promise.all([
      vscode.env.asExternalUri(refreshLocal),
      vscode.env.asExternalUri(clientLocal),
      vscode.env.asExternalUri(entryLocal),
    ]);

    console.log('[WebviewPanel] refreshExternal:', refreshUri.toString());
    console.log('[WebviewPanel] clientExternal:', clientUri.toString());
    console.log('[WebviewPanel] entryExternal:', entryUri.toString());

    const origin = `${clientUri.scheme}://${clientUri.authority}`;
    const wsOrigin = origin.replace(/^http/, 'ws');

    console.log('[WebviewPanel] origin:', origin);
    console.log('[WebviewPanel] wsOrigin:', wsOrigin);

    return { refreshUri, clientUri, entryUri, origin, wsOrigin };
  }

  private async getWebviewContent(): Promise<string> {
    const nonce = getNonce();
    // Disable development mode for now due to connection issues
    // TODO: Re-enable when Vite HMR with webview is properly configured
    const isDevelopment = false; // this.context.extensionMode === vscode.ExtensionMode.Development;

    if (isDevelopment) {
      // Development mode - use asExternalUri for proper webview access
      const uris = await this.getDevUris();
      const csp = this.createDevCSP(this.panel!.webview, nonce, uris.origin, uris.wsOrigin);

      return `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, '&quot;')}">
          <title>HttpShot (Dev)</title>
          <style>
            body, html { margin: 0; padding: 0; height: 100%; width: 100%; background: #1e1e1e; color: #d4d4d4; }
            #root { height: 100%; width: 100%; }
            #test-panel {
              position: fixed;
              top: 0;
              left: 0;
              right: 0;
              background: #ff0000;
              color: white;
              padding: 10px;
              z-index: 99999;
              display: flex;
              gap: 10px;
              align-items: center;
            }
            #test-panel button {
              padding: 5px 10px;
              cursor: pointer;
            }
          </style>
        </head>
        <body>
          <div id="test-panel">
            <span>DEBUG PANEL - Can you see this?</span>
            <button onclick="console.log('TEST clicked'); alert('Button click works!');">Click Test</button>
            <button onclick="document.body.style.background = '#00ff00'">Green BG</button>
            <button onclick="document.body.style.background = '#1e1e1e'">Dark BG</button>
          </div>
          <div id="root"></div>
          <script nonce="${nonce}">
            // ============================================================
            // VSCode API Bridge - Captures API and makes it available to modules
            // ============================================================
            (function() {
              console.log('[Webview Bridge] Initializing...');

              // 1. Capture the VSCode API (only available in inline script context)
              let vscodeApi = undefined;
              try {
                vscodeApi = acquireVsCodeApi();
                console.log('[Webview Bridge] VSCode API captured successfully!');
              } catch (e) {
                console.error('[Webview Bridge] Failed to acquire VSCode API:', e);
              }

              // 2. Create a bridge object with all VSCode API methods
              const vscodeBridge = {
                postMessage: (message) => {
                  if (vscodeApi) {
                    console.log('[Webview Bridge] postMessage:', message);
                    vscodeApi.postMessage(message);
                  } else {
                    console.warn('[Webview Bridge] No VSCode API, message not sent:', message);
                  }
                },
                getState: () => vscodeApi ? vscodeApi.getState() : undefined,
                setState: (state) => { if (vscodeApi) vscodeApi.setState(state); },
                isAvailable: () => !!vscodeApi
              };

              // 3. Store on window with multiple properties for compatibility
              window.__vscodeBridge = vscodeBridge;
              window.__vscodeApi = vscodeApi;

              // 4. Create acquireVsCodeApi function that returns our bridge
              window.acquireVsCodeApi = function() {
                return vscodeBridge;
              };

              // 5. Set up message handler to forward messages from extension to modules
              window.addEventListener('message', (event) => {
                // Re-dispatch to notify modules
                window.dispatchEvent(new CustomEvent('vscode-message', { detail: event.data }));
              });

              console.log('[Webview Bridge] Bridge initialized, API available:', !!vscodeApi);
              console.log('[Webview Bridge] window.__vscodeBridge:', typeof window.__vscodeBridge);
              console.log('[Webview Bridge] window.acquireVsCodeApi:', typeof window.acquireVsCodeApi);
            })();
          </script>
          <script type="module" nonce="${nonce}">
            console.log('[Webview] Module context initialized');

            // Verify bridge is available in module context
            console.log('[Webview] Checking bridge availability...');
            console.log('[Webview] window.__vscodeBridge:', typeof window.__vscodeBridge);
            console.log('[Webview] window.acquireVsCodeApi:', typeof window.acquireVsCodeApi);

            // Listen for messages from extension
            window.addEventListener('vscode-message', (event) => {
              console.log('[Webview] Received message from extension:', event.detail);
            });

            // Setup React Refresh
            import('${uris.refreshUri.toString(true)}').then(RefreshRuntime => {
              RefreshRuntime.injectIntoGlobalHook(window);
              window.$RefreshReg$ = () => {};
              window.$RefreshSig$ = () => (type) => type;
              window.__vite_plugin_react_preamble_installed__ = true;
              console.log('[Webview] React Refresh initialized');
            });

            // Load Vite client
            import('${uris.clientUri.toString(true)}').then(() => {
              console.log('[Webview] Vite client loaded');
              return import('${uris.entryUri.toString(true)}');
            }).then(() => {
              console.log('[Webview] App loaded successfully');
              console.log('[Webview] Final check - window.__vscodeBridge:', typeof window.__vscodeBridge);
            }).catch(err => {
              console.error('[Webview] Load error:', err);
              document.getElementById('root').innerHTML =
                '<div style="color: #ff6b6b; padding: 20px; font-family: sans-serif;">' +
                '<h3>Loading Error</h3>' +
                '<p>' + err.message + '</p>' +
                '<p><small>Check console for details</small></p>' +
                '</div>';
            });
          </script>
        </body>
        </html>
      `;
    }

    // Production mode - load from dist
    // Build URIs carefully to avoid Windows path encoding issues (c%3A)
    // Read file contents directly and inline them to bypass URI conversion issues
    const extensionPath = this.context.extensionUri.fsPath;
    const jsPath = path.join(extensionPath, 'webview', 'dist', 'assets', 'index.js');
    const cssPath = path.join(extensionPath, 'webview', 'dist', 'assets', 'index.css');

    console.log('[WebviewPanel] extensionPath:', extensionPath);
    console.log('[WebviewPanel] jsPath:', jsPath);
    console.log('[WebviewPanel] cssPath:', cssPath);

    // Read file contents
    let jsContent = '';
    let cssContent = '';
    try {
      jsContent = fs.readFileSync(jsPath, 'utf-8');
      cssContent = fs.readFileSync(cssPath, 'utf-8');
      console.log('[WebviewPanel] Successfully read resource files');
      console.log('[WebviewPanel] JS size:', jsContent.length, 'bytes');
      console.log('[WebviewPanel] CSS size:', cssContent.length, 'bytes');
    } catch (error) {
      console.error('[WebviewPanel] Failed to read resource files:', error);
      throw new Error(`Failed to read webview resources: ${error}`);
    }

    const csp = [
      ...this.createBaseCSP(this.panel!.webview),
      `script-src 'nonce-${nonce}' ${this.panel!.webview.cspSource}`,
      `connect-src ${this.panel!.webview.cspSource}`,
    ].join('; ') + ';';

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, '&quot;')}">
        <style nonce="${nonce}">${cssContent}</style>
        <title>HttpShot</title>
      </head>
      <body>
        <div id="root"></div>
        <script nonce="${nonce}">
          // ============================================================
          // VSCode API Bridge - Production Mode
          // Must be inline before loading the app script
          // ============================================================
          (function() {
            console.log('[Webview Bridge] Initializing...');

            // Capture the VSCode API (only available in inline script context)
            let vscodeApi = undefined;
            try {
              vscodeApi = acquireVsCodeApi();
              console.log('[Webview Bridge] VSCode API captured successfully!');
            } catch (e) {
              console.error('[Webview Bridge] Failed to acquire VSCode API:', e);
            }

            // Create a bridge object with all VSCode API methods
            const vscodeBridge = {
              postMessage: (message) => {
                if (vscodeApi) {
                  console.log('[Webview Bridge] postMessage:', message);
                  vscodeApi.postMessage(message);
                } else {
                  console.warn('[Webview Bridge] No VSCode API, message not sent:', message);
                }
              },
              getState: () => vscodeApi ? vscodeApi.getState() : undefined,
              setState: (state) => { if (vscodeApi) vscodeApi.setState(state); },
              isAvailable: () => !!vscodeApi
            };

            // Store on window for the app to use
            window.__vscodeBridge = vscodeBridge;
            window.__vscodeApi = vscodeApi;

            // Override acquireVsCodeApi to return our bridge (so it can be called multiple times)
            window.acquireVsCodeApi = function() {
              return vscodeBridge;
            };

            // Set up message handler to forward messages from extension to modules
            window.addEventListener('message', (event) => {
              window.dispatchEvent(new CustomEvent('vscode-message', { detail: event.data }));
            });

            console.log('[Webview Bridge] Bridge initialized, API available:', !!vscodeApi);
          })();
        </script>
        <script nonce="${nonce}">${jsContent}</script>
      </body>
      </html>
    `;
  }
}
