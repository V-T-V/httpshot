// ============================================================
// Console Forwarder - Forward webview console to extension
// ============================================================

// The Window interface is already augmented in vscodeBridge.ts

/**
 * Forward console logs from webview to extension output
 * This makes webview console logs visible in VSCode's Output panel
 */
export function setupConsoleForwarder(): void {
  let vscode: Window['__vscodeBridge'] | undefined;

  try {
    // IMPORTANT: Only use the bridge object created by the inline script
    // Do NOT call acquireVsCodeApi() as it can only be called once
    // The inline script in webviewPanel.ts creates window.__vscodeBridge
    // and also overwrites window.acquireVsCodeApi to return the bridge

    if (window.__vscodeBridge && typeof window.__vscodeBridge.isAvailable === 'function') {
      vscode = window.__vscodeBridge;
    }
    // Fallback: Use the API object if it was already acquired by another module
    else if (window.__vscodeApi) {
      vscode = window.__vscodeApi;
    }
    // Note: We do NOT call window.acquireVsCodeApi() here because:
    // 1. The inline script should have already created window.__vscodeBridge
    // 2. Calling acquireVsCodeApi() would consume the one-time API instance
    // 3. This module is imported early and should not preempt other modules
  } catch {
    // Running in browser mode, don't forward
    return;
  }

  if (!vscode) {
    // Bridge not available yet - will be initialized by inline script
    // Try again after a short delay
    setTimeout(() => {
      if (window.__vscodeBridge && typeof window.__vscodeBridge.isAvailable === 'function') {
        setupConsoleForwarder();
      }
    }, 100);
    return;
  }

  // Store original console methods
  const originalLog = console.log.bind(console);
  const originalWarn = console.warn.bind(console);
  const originalError = console.error.bind(console);
  const originalInfo = console.info.bind(console);

  // Maximum size of objects to send (limit to avoid postMessage size limits)
  const MAX_ARG_LENGTH = 1000;

  // Recursion guard to prevent infinite loops when postMessage uses console.log
  let isForwarding = false;

  function formatArg(arg: unknown): string {
    if (typeof arg === 'string') {
      return arg;
    }
    if (arg === undefined) {
      return 'undefined';
    }
    if (arg === null) {
      return 'null';
    }
    try {
      const str = JSON.stringify(arg);
      if (str.length > MAX_ARG_LENGTH) {
        return str.substring(0, MAX_ARG_LENGTH) + '... (truncated)';
      }
      return str;
    } catch {
      return String(arg);
    }
  }

  function sendToExtension(level: 'log' | 'warn' | 'error' | 'info', args: unknown[]): void {
    // Prevent recursion if postMessage internally uses console methods
    if (isForwarding) {
      return;
    }

    isForwarding = true;
    try {
      const message = args.map(formatArg).join(' ');
      vscode!.postMessage({
        command: 'console',
        payload: {
          level,
          message,
          timestamp: new Date().toISOString(),
        },
      });
    } finally {
      isForwarding = false;
    }
  }

  // Override console methods to forward to extension
  console.log = (...args: unknown[]) => {
    originalLog(...args);
    sendToExtension('log', args);
  };

  console.warn = (...args: unknown[]) => {
    originalWarn(...args);
    sendToExtension('warn', args);
  };

  console.error = (...args: unknown[]) => {
    originalError(...args);
    sendToExtension('error', args);
  };

  console.info = (...args: unknown[]) => {
    originalInfo(...args);
    sendToExtension('info', args);
  };

  // Log that forwarding is set up
  originalLog('[ConsoleForwarder] Console forwarding enabled');
}

// Auto-setup on import
setupConsoleForwarder();
