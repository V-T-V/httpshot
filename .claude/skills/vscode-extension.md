# VSCode Extension Development

You are an expert in VSCode extension development. When helping users build VSCode extensions, follow these patterns and best practices based on production experience.

## Core Architecture

### Standard Project Structure
```
project/
├── src/
│   ├── extension/           # Extension Host (Node.js runtime)
│   │   ├── activate.ts      # Entry point: exports activate/deactivate
│   │   ├── webviewPanel.ts  # Webview panel manager
│   │   ├── messaging/       # Extension-Webview communication
│   │   │   ├── protocol.ts  # Message type definitions
│   │   │   └── handlers.ts  # Message handlers
│   │   ├── services/        # Business logic services
│   │   └── views/           # Tree data providers
│   └── shared/              # Shared types and utilities
└── webview/                 # Webview frontend (browser runtime)
```

### Extension-Webview Communication Pattern

**Critical Rule**: Always use a strongly-typed message protocol with request-response matching via `messageId`.

```typescript
// shared/messaging/protocol.ts
export interface BaseMessage {
  command: string;
  messageId?: string;  // Required for request-response correlation
  payload?: unknown;
}

export type WebviewCommand = 'sendRequest' | 'saveData' | 'loadData';
export type ExtensionCommand = 'response' | 'error' | 'init';

export type WebviewMessage = BaseMessage & {
  command: WebviewCommand;
  payload?: SpecificPayload;
};
```

```typescript
// extension/messaging/handlers.ts
export function registerMessageHandlers(
  context: vscode.ExtensionContext
): Map<string, MessageHandler> {
  const handlers = new Map<string, MessageHandler>();

  handlers.set('sendRequest', async (payload) => {
    // Handle and return response
    return { result: 'data' };
  });

  return handlers;
}
```

```typescript
// extension/webviewPanel.ts - Message dispatch
this.panel.webview.onDidReceiveMessage(async (message) => {
  const { command, payload, messageId } = message;
  const handler = this.messageHandlers.get(command);

  if (!handler) {
    this.postMessage({ command: 'error', payload: {...}, messageId });
    return;
  }

  try {
    const result = await handler(payload, this.panel!.webview);
    this.postMessage({ command, payload: result, messageId });
  } catch (error) {
    this.postMessage({
      command: 'error',
      payload: { message: error.message, stack: error.stack },
      messageId
    });
  }
});
```

```typescript
// webview/src/api/vscodeBridge.ts
export function sendMessage<T>(command: string, payload?: T): Promise<unknown> {
  const api = getVsCodeApi();
  const messageId = `${command}-${Date.now()}-${Math.random().toString(36).substring(2)}`;

  return new Promise((resolve, reject) => {
    const handler = (event: MessageEvent) => {
      if (event.data.messageId === messageId) {
        window.removeEventListener('message', handler);
        event.data.command === 'error' ? reject(new Error(event.data.payload.message)) : resolve(event.data.payload);
      }
    };

    window.addEventListener('message', handler);
    api.postMessage({ command, payload, messageId });
  });
}
```

## Common Pitfalls and Solutions

### 1. VSCode API Bridge - acquireVsCodeApi Single-Call Limit

**Problem**: `acquireVsCodeApi()` can only be called once and is only available in inline scripts.

**Solution**: Create an API Bridge in inline script before loading modules.

```html
<!-- In webview HTML template -->
<script nonce="${nonce}">
  (function() {
    const vscodeApi = acquireVsCodeApi();
    const vscodeBridge = {
      postMessage: (msg) => vscodeApi.postMessage(msg),
      getState: () => vscodeApi.getState(),
      setState: (s) => vscodeApi.setState(s),
      isAvailable: () => !!vscodeApi
    };
    window.__vscodeBridge = vscodeBridge;
    window.acquireVsCodeApi = () => vscodeBridge; // Allow re-calls
  })();
</script>
```

```typescript
// webview/src/api/vscodeBridge.ts
export function getVsCodeApi() {
  return window.__vscodeBridge || window.__vscodeApi || window.acquireVsCodeApi?.();
}
```

### 2. Content Security Policy (CSP) Configuration

**Common Error**: Scripts blocked due to incorrect CSP.

```typescript
// Correct CSP pattern
const csp = [
  `default-src 'none'`,
  `img-src ${webview.cspSource} https: data:`,
  `style-src ${webview.cspSource} 'unsafe-inline'`,
  `font-src ${webview.cspSource} https:`,
  `script-src 'nonce-${nonce}' ${webview.cspSource}`,
  `connect-src ${webview.cspSource}`,
].join('; ') + ';';
```

**For Dev Mode with HMR**:
```typescript
const csp = [
  ...baseCSP,
  `script-src 'nonce-${nonce}' 'unsafe-eval' ${origin}`,
  `connect-src ${origin} ${wsOrigin} ws://localhost:5173`,
].join('; ') + ';';
```

### 3. URI Handling - Windows Path Encoding Issues

**Problem**: `C:\path` becomes `c%3A\path` causing 404s.

**Solution**:
```typescript
// Wrong - causes encoding issues
const uri = webview.asWebviewUri(vscode.Uri.joinPath(distUri, 'assets', 'index.js'));

// Correct - use string concatenation after asWebviewUri
const webviewDistUri = webview.asWebviewUri(distUri);
const scriptUri = `${webviewDistUri.toString()}/assets/index.js`;
```

### 4. Disposable Management

**Problem**: Memory leaks from undisposed resources.

**Solution**:
```typescript
export class WebviewPanelManager {
  private disposables: vscode.Disposable[] = [];

  showOrCreatePanel() {
    this.panel.webview.onDidReceiveMessage(
      handler,
      undefined,
      this.disposables  // Track for cleanup
    );

    this.panel.onDidDispose(() => {
      this.disposables.forEach((d) => d.dispose());
      this.disposables = [];
    }, undefined, this.disposables);
  }

  dispose() {
    this.panel?.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
```

### 5. Tree View Synchronization

**Problem**: Tree views don't update when data changes.

**Solution**: Use FileSystemWatcher + manual refresh.
```typescript
const watcher = vscode.workspace.createFileSystemWatcher(
  new vscode.RelativePattern(workspacePath, '**/.extension/**/*.json')
);

watcher.onDidChange(() => provider.refresh());
watcher.onDidCreate(() => provider.refresh());
watcher.onDidDelete(() => provider.refresh());
```

### 6. Storage Location Selection

**Guidelines**:
- **Workspace-level data** (project configs): Use `workspace.storagePath` or `path.join(workspacePath, '.extension')`
- **Global user data** (preferences): Use `context.globalState`
- **Sensitive data** (history with tokens): Use `context.globalState` (not synced to workspace)

```typescript
const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
const storageDir = workspacePath
  ? path.join(workspacePath, '.extension')
  : path.join(context.globalStorageUri.fsPath, 'extension');
```

### 7. Dev Mode HMR with asExternalUri

**Problem**: Vite HMR doesn't work in webview.

**Solution**:
```typescript
private async getDevUris(): Promise<DevUris> {
  const uris = await Promise.all([
    vscode.env.asExternalUri(vscode.Uri.parse('http://localhost:5173/@vite/client')),
    vscode.env.asExternalUri(vscode.Uri.parse('http://localhost:5173/src/main.tsx')),
  ]);

  const origin = `${uris[0].scheme}://${uris[0].authority}`;
  const wsOrigin = origin.replace(/^http/, 'ws');

  return { clientUri: uris[0], entryUri: uris[1], origin, wsOrigin };
}
```

## Code Patterns

### Webview Panel Template

```typescript
export class WebviewPanelManager {
  private panel: vscode.WebviewPanel | undefined;
  private disposables: vscode.Disposable[] = [];
  private messageHandlers: Map<string, MessageHandler>;

  constructor(private context: vscode.ExtensionContext) {
    this.messageHandlers = registerMessageHandlers(context);
  }

  showOrCreatePanel(options: PanelOptions = {}) {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.One, true);
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'extension.webview',
      'Extension Panel',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'dist')
        ]
      }
    );

    this.panel.webview.html = this.getHtmlContent();

    this.panel.webview.onDidReceiveMessage(
      this.handleMessage.bind(this),
      undefined,
      this.disposables
    );

    this.panel.onDidDispose(
      () => {
        this.panel = undefined;
        this.disposables.forEach((d) => d.dispose());
        this.disposables = [];
      },
      undefined,
      this.disposables
    );
  }

  private async handleMessage(message: any) {
    const { command, payload, messageId } = message;
    const handler = this.messageHandlers.get(command);

    if (!handler) {
      this.postMessage({ command: 'error', payload: { message: `Unknown command: ${command}` }, messageId });
      return;
    }

    try {
      const result = await handler(payload, this.panel!.webview);
      this.postMessage({ command, payload: result, messageId });
    } catch (error) {
      this.postMessage({ command: 'error', payload: { message: error.message, stack: error.stack }, messageId });
    }
  }

  private postMessage(message: any) {
    this.panel?.webview.postMessage(message);
  }

  dispose() {
    this.panel?.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
```

### Storage Service Template

```typescript
export class StorageService {
  private storageDir: string;

  constructor(private context: vscode.ExtensionContext) {
    const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    this.storageDir = workspacePath
      ? path.join(workspacePath, '.extension')
      : path.join(context.globalStorageUri.fsPath, 'extension');
  }

  private async readFile<T>(filename: string, defaultValue: T): Promise<T> {
    await this.ensureDir();
    try {
      const content = await fs.readFile(path.join(this.storageDir, filename), 'utf-8');
      return JSON.parse(content) as T;
    } catch {
      return defaultValue;
    }
  }

  private async writeFile<T>(filename: string, data: T): Promise<void> {
    await this.ensureDir();
    await fs.writeFile(
      path.join(this.storageDir, filename),
      JSON.stringify(data, null, 2),
      'utf-8'
    );
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.storageDir, { recursive: true });
  }
}
```

## Activation Pattern

```typescript
// src/extension/activate.ts
let webviewPanelManager: WebviewPanelManager;
let treeProvider: MyTreeProvider;

export function activate(context: vscode.ExtensionContext) {
  console.log('Extension activated!');

  webviewPanelManager = new WebviewPanelManager(context);
  treeProvider = new MyTreeProvider(context);

  // Register tree view
  const treeView = vscode.window.createTreeView('myExtension.view', {
    treeDataProvider: treeProvider,
    showCollapseAll: true
  });

  // Register commands
  const openCommand = vscode.commands.registerCommand('myExtension.open', () => {
    webviewPanelManager.showOrCreatePanel();
  });

  // Auto-open webview when tree view becomes visible
  treeView.onDidChangeVisibility((e) => {
    if (e.visible) {
      webviewPanelManager.showOrCreatePanel();
    }
  });

  // Register disposables
  context.subscriptions.push(
    treeView,
    openCommand,
    webviewPanelManager
  );
}

export function deactivate() {
  webviewPanelManager?.dispose();
}
```

## Package.json Configuration

```json
{
  "name": "my-extension",
  "displayName": "My Extension",
  "version": "0.0.1",
  "engines": {
    "vscode": "^1.85.0"
  },
  "activationEvents": [
    "onStartupFinished"
  ],
  "main": "./out/extension/index.js",
  "contributes": {
    "commands": [
      {
        "command": "myExtension.open",
        "title": "Open My Extension",
        "category": "My Extension"
      }
    ],
    "viewsContainers": {
      "activitybar": [
        {
          "id": "myExtensionContainer",
          "title": "My Extension",
          "icon": "resources/icon.png"
        }
      ]
    },
    "views": {
      "myExtensionContainer": [
        {
          "id": "myExtension.view",
          "name": "Items"
        }
      ]
    }
  },
  "scripts": {
    "vscode:prepublish": "npm run compile",
    "compile": "tsc -p ./",
    "webview:build": "cd webview && npm run build",
    "build": "npm run webview:build && npm run compile"
  }
}
```

## TypeScript Configuration

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2020",
    "outDir": "out",
    "lib": ["ES2020"],
    "sourceMap": true,
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "exclude": ["node_modules", "webview"]
}
```

## Debugging Tips

1. **Developer Tools**: Press `Cmd+Shift+I` / `Ctrl+Shift+I` in webview
2. **Console Forwarding**: Forward webview console to extension output
```typescript
handlers.set('console', async (payload) => {
  const { level, message } = payload;
  console[level](`[Webview ${level}]`, message);
  return {};
});
```
3. **Use consistent log prefixes**:
   - `[Extension]` - Extension host logs
   - `[Webview]` - Webview logs
   - `[Handler]` - Message handler logs

## When Working with Users

1. **Ask about their extension type**: Webview-based? Language support? Tree views?
2. **Check existing code structure** before suggesting changes
3. **For webview issues**: Check CSP, URIs, and API bridge setup
4. **For storage issues**: Ask about workspace vs global data requirements
5. **For communication issues**: Check message protocol and messageId handling
