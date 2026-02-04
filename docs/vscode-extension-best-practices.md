# VSCode Extension Development Best Practices

## 项目架构概览

基于 HttpShot 项目的实践经验，本指南总结了 VSCode 扩展开发的关键模式、易错点和最佳实践。

```
project/
├── src/
│   ├── extension/           # Extension Host (Node.js 环境)
│   │   ├── activate.ts      # 入口点
│   │   ├── webviewPanel.ts  # Webview 面板管理
│   │   ├── messaging/       # Extension-Webview 通信协议
│   │   │   ├── protocol.ts  # 消息类型定义
│   │   │   └── handlers.ts  # 消息处理器
│   │   ├── services/        # 业务逻辑服务
│   │   └── views/           # Tree View 数据提供者
│   └── shared/              # 共享类型和工具
└── webview/                 # Webview 前端 (浏览器环境)
```

---

## 关键设计模式

### 1. Extension-Webview 通信协议

**核心模式**: 使用强类型的消息协议和双向通信

```typescript
// protocol.ts - 定义消息类型
export interface BaseMessage {
  command: string;
  messageId?: string;  // 用于请求-响应匹配
  payload?: unknown;
}

export type WebviewCommand = 'sendRequest' | 'saveRequest' | ...;
export type ExtensionCommand = 'init' | 'response' | 'error' | ...;

export type WebviewMessage = BaseMessage & {
  command: WebviewCommand;
  payload?: SpecificPayload;
};
```

**关键点**:
- 始终使用 `messageId` 进行请求-响应匹配
- 将消息类型定义在 `shared/` 中，extension 和 webview 共享
- 使用 TypeScript 严格类型检查

---

### 2. 消息处理器注册模式

```typescript
// handlers.ts
export function registerMessageHandlers(
  context: vscode.ExtensionContext
): Map<string, MessageHandler> {
  const handlers = new Map<string, MessageHandler>();

  handlers.set('sendRequest', async (payload) => {
    // 处理逻辑
    return { response };
  });

  return handlers;
}

// webviewPanel.ts - 消息分发
this.panel.webview.onDidReceiveMessage(async (message) => {
  const { command, payload, messageId } = message;

  const handler = this.messageHandlers.get(command);
  if (!handler) {
    // 返回错误到 webview
    this.postMessage({ command: 'error', payload: {...}, messageId });
    return;
  }

  try {
    const result = await handler(payload, this.panel!.webview);
    this.postMessage({ command, payload: result, messageId });
  } catch (error) {
    // 异常处理
  }
});
```

**关键点**:
- 使用 `Map` 存储处理器，便于扩展
- 统一错误处理和响应返回
- 每个处理器返回标准化的 payload

---

### 3. Webview VSCode API Bridge 模式

**问题**: `acquireVsCodeApi()` 只能调用一次，且仅在 inline script 中可用

**解决方案**: 创建 API Bridge

```html
<!-- webviewPanel.ts - 在 inline script 中 -->
<script nonce="${nonce}">
  (function() {
    // 1. 捕获 VSCode API
    let vscodeApi = acquireVsCodeApi();

    // 2. 创建 bridge 对象
    const vscodeBridge = {
      postMessage: (message) => vscodeApi.postMessage(message),
      getState: () => vscodeApi.getState(),
      setState: (state) => vscodeApi.setState(state),
      isAvailable: () => !!vscodeApi
    };

    // 3. 挂载到 window
    window.__vscodeBridge = vscodeBridge;

    // 4. 重写 acquireVsCodeApi
    window.acquireVsCodeApi = () => vscodeBridge;
  })();
</script>
```

```typescript
// webview 端 - vscodeBridge.ts
export function getVsCodeApi() {
  // 多级降级策略
  if (window.__vscodeBridge?.isAvailable()) {
    return window.__vscodeBridge;
  }
  if (window.__vscodeApi) {
    return window.__vscodeApi;
  }
  if (typeof window.acquireVsCodeApi === 'function') {
    return window.acquireVsCodeApi();
  }
}
```

---

## 易错点 (Pain Points)

### 1. CSP (Content Security Policy) 配置

**错误**: CSP 配置不当导致脚本无法加载

```typescript
// 错误示例 - 不允许任何脚本
const csp = `default-src 'none';`;

// 正确示例
const csp = [
  `default-src 'none'`,
  `img-src ${webview.cspSource} https: data:`,
  `style-src ${webview.cspSource} 'unsafe-inline'`,
  `font-src ${webview.cspSource} https:`,
  `script-src 'nonce-${nonce}' ${webview.cspSource}`,
  `connect-src ${webview.cspSource}`,
].join('; ') + ';';
```

**关键点**:
- 使用 nonce 而非 hash
- 开发模式需要额外允许 `connect-src` 指向 Vite dev server
- 始终以 `;` 结尾

---

### 2. URI 处理 (Windows 路径问题)

**错误**: 直接拼接 URI 导致编码问题

```typescript
// 错误 - Windows 路径会被错误编码
const scriptUri = webview.asWebviewUri(
  vscode.Uri.joinPath(distUri, 'assets', 'index.js')
);

// 问题: C:\path 变成 c%3A\path
```

**正确做法**:

```typescript
// 方案 1: 使用 asWebviewUri 后追加字符串
const webviewDistUri = webview.asWebviewUri(distUri);
const scriptUri = `${webviewDistUri.toString()}/assets/index.js`;

// 方案 2: 使用 asWebviewUri 但避免 joinPath 的多次调用
const scriptUri = webview.asWebviewUri(
  vscode.Uri.file(path.join(distUri.fsPath, 'assets', 'index.js'))
);
```

---

### 3. acquireVsCodeApi 单次调用限制

**问题**: 该函数只能调用一次，再次调用会抛出异常

**解决方案**: 见上面的 Bridge 模式

---

### 4. 开发模式 HMR 配置

**错误**: Vite HMR 在 webview 中无法工作

**解决方案**:

```typescript
// 需要使用 asExternalUri 转换开发服务器地址
private async getDevUris(): Promise<DevUris> {
  const refreshLocal = vscode.Uri.parse(
    `http://localhost:5173/@react-refresh`
  );
  const clientLocal = vscode.Uri.parse(`http://localhost:5173/@vite/client`);
  const entryLocal = vscode.Uri.parse(`http://localhost:5173/src/main.tsx`);

  const [refreshUri, clientUri, entryUri] = await Promise.all([
    vscode.env.asExternalUri(refreshLocal),
    vscode.env.asExternalUri(clientLocal),
    vscode.env.asExternalUri(entryLocal),
  ]);

  const origin = `${clientUri.scheme}://${clientUri.authority}`;
  const wsOrigin = origin.replace(/^http/, 'ws');

  return { refreshUri, clientUri, entryUri, origin, wsOrigin };
}
```

**CSP 需要额外配置**:

```typescript
const csp = [
  ...baseCSP,
  `script-src 'nonce-${nonce}' 'unsafe-eval' ${origin}`,  // 添加 unsafe-eval
  `connect-src ${origin} ${wsOrigin} ws://localhost:5173`, // 添加 WebSocket
].join('; ') + ';';
```

---

### 5. Disposable 管理

**错误**: 未正确清理资源导致内存泄漏

```typescript
// 错误 - 没有追踪 disposable
const panel = vscode.window.createWebviewPanel(...);

// 正确 - 追踪所有 disposables
export class WebviewPanelManager {
  private panel: vscode.WebviewPanel | undefined;
  private disposables: vscode.Disposable[] = [];

  showOrCreatePanel() {
    // ...
    this.panel.webview.onDidReceiveMessage(
      handler,
      undefined,
      this.disposables  // 传入 disposables 数组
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

  dispose() {
    this.panel?.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
```

---

### 6. Tree View 刷新同步

**问题**: 存储变化后 Tree View 未更新

**解决方案**:

```typescript
// 1. 使用 FileSystemWatcher 自动刷新
const storageWatcher = vscode.workspace.createFileSystemWatcher(
  new vscode.RelativePattern(workspacePath, '**/.httpshot/**/*.json')
);

storageWatcher.onDidChange(() => {
  collectionsProvider.refresh();
  environmentsProvider.refresh();
  historyProvider.refresh();
});

// 2. 在数据变更后手动刷新
async saveCollection(collection: Collection) {
  await this.writeFile(STORAGE_FILES.COLLECTIONS, collections);
  this._onDidChangeTreeData.fire();  // 触发刷新
}
```

---

### 7. 全局存储 vs 工作区存储

**选择标准**:

```typescript
// 工作区级别数据 - 代码仓库相关的配置
const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
if (workspacePath) {
  this.storageDir = path.join(workspacePath, '.httpshot');
}

// 全局级别数据 - 用户配置、敏感历史记录
else {
  this.storageDir = path.join(context.globalStorageUri.fsPath, 'httpshot');
}

// 敏感数据使用 globalState
async loadHistory() {
  return await this.context.globalState.get(STORAGE_FILES.HISTORY, []);
}
```

---

### 8. 消息传递中的 Promise 处理

**问题**: 消息是异步的，需要等待响应

**解决方案 - Webview 端**:

```typescript
export function sendMessage<T = unknown>(
  command: string,
  payload?: T
): Promise<unknown> {
  const messageId = `${command}-${Date.now()}-${Math.random()}`;

  return new Promise((resolve, reject) => {
    const handler = (event: MessageEvent) => {
      const message = event.data;
      if (message.messageId === messageId) {
        window.removeEventListener('message', handler);

        if (message.command === 'error') {
          reject(new Error(message.payload.message));
        } else {
          resolve(message.payload);
        }
      }
    };

    window.addEventListener('message', handler);
    api.postMessage({ command, payload, messageId });
  });
}
```

---

## 最佳实践清单

### 项目结构

- [ ] Extension Host 代码在 `src/extension/`
- [ ] Webview 代码在 `webview/` (独立 npm 包)
- [ ] 共享类型在 `src/shared/`
- [ ] 服务层与 UI 层分离

### 类型安全

- [ ] 所有消息类型定义在 `protocol.ts`
- [ ] 使用 TypeScript 严格模式
- [ ] 共享类型在 extension 和 webview 间复用
- [ ] 避免使用 `any`

### 存储管理

- [ ] 工作区数据使用 `workspace.storagePath`
- [ ] 全局数据使用 `globalState` 或 `globalStorageUri`
- [ ] 敏感数据加密存储
- [ ] 使用 JSON 格式便于调试

### UI/UX

- [ ] Webview 使用 `retainContextWhenHidden: true`
- [ ] 提供重新加载命令用于开发调试
- [ ] Tree View 与 Webview 联动
- [ ] 错误信息友好展示

### 开发体验

- [ ] 支持 Hot Module Replacement
- [ ] Console 日志转发到 extension output
- [ ] 提供调试面板

---

## 常用命令和 API

### 创建 Webview Panel

```typescript
const panel = vscode.window.createWebviewPanel(
  'viewType',           // viewType
  'Panel Title',        // title
  column,               // ViewColumn
  {
    enableScripts: true,
    retainContextWhenHidden: true,
    localResourceRoots: [
      vscode.Uri.joinPath(context.extensionUri, 'webview', 'dist')
    ]
  }
);
```

### 注册 Tree View

```typescript
// package.json
"contributes": {
  "views": {
    "viewContainerId": [
      {
        "id": "viewId",
        "name": "View Name"
      }
    ]
  }
}

// activate.ts
const treeView = vscode.window.createTreeView('viewId', {
  treeDataProvider: provider,
  showCollapseAll: true
});
```

### 存储 API

```typescript
// globalState - 简单键值存储
context.globalState.get(key, defaultValue);
context.globalState.update(key, value);

// globalStorageUri - 文件存储
vscode.Uri.joinPath(context.globalStorageUri, 'file.json');
```

---

## 调试技巧

1. **使用 Developer Tools**: 在 Webview 中按 `Cmd+Shift+I` / `Ctrl+Shift+I`

2. **Console 转发**:
```typescript
// webview 端转发 console 到 extension
window.__forwardConsole = true;
console.log = (...args) => {
  vscode.postMessage({ command: 'console', payload: { level: 'log', message: args } });
};
```

3. **日志前缀**: 使用统一前缀便于过滤
```typescript
console.log('[Extension]', message);
console.log('[Webview]', message);
console.log('[Handler]', message);
```

---

## 参考资源

- [VSCode Extension API](https://code.visualstudio.com/api)
- [Webview Guide](https://code.visualstudio.com/api/extension-guides/webview)