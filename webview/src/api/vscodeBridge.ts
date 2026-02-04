// ============================================================
// VSCode Bridge - Communication with Extension Host
// ============================================================

import {
  WebviewMessage,
  ExtensionMessage,
} from '../shared/types';

// VSCode API is available globally in webview
// The inline script in webviewPanel.ts creates a bridge at window.__vscodeBridge
declare global {
  interface Window {
    // Direct bridge object created by inline script
    __vscodeBridge?: {
      postMessage: (message: unknown) => void;
      getState: () => unknown;
      setState: (state: unknown) => void;
      isAvailable: () => boolean;
    };
    // Original API object (for backward compatibility)
    __vscodeApi?: any;
    // Function to acquire API (for compatibility)
    acquireVsCodeApi?: () => any;
  }
}

let vscode: Window['__vscodeBridge'] | undefined;

function getVsCodeApi() {
  if (!vscode) {
    try {
      // Priority 1: Use the bridge object created by inline script
      if (window.__vscodeBridge && typeof window.__vscodeBridge.isAvailable === 'function') {
        vscode = window.__vscodeBridge;
        console.log('[vscodeBridge] Using window.__vscodeBridge, available:', vscode.isAvailable());
      }
      // Priority 2: Direct API object (if already acquired by another module)
      else if (window.__vscodeApi) {
        vscode = window.__vscodeApi;
        console.log('[vscodeBridge] Using window.__vscodeApi');
      }
      // Priority 3: Use acquireVsCodeApi function (wrapped by inline script to return bridge)
      // Note: This should only be called if the inline script has overwritten it
      else if (typeof window.acquireVsCodeApi === 'function') {
        try {
          vscode = window.acquireVsCodeApi();
          console.log('[vscodeBridge] Using window.acquireVsCodeApi');
        } catch (e) {
          // acquireVsCodeApi() can only be called once
          // If this fails, the API was already acquired elsewhere
          console.warn('[vscodeBridge] acquireVsCodeApi failed, API already acquired:', e);
        }
      }
      // Priority 4: Try globalThis (as last resort)
      else if (typeof (globalThis as any).acquireVsCodeApi === 'function') {
        try {
          vscode = (globalThis as any).acquireVsCodeApi();
          console.log('[vscodeBridge] Using globalThis.acquireVsCodeApi');
        } catch (e) {
          console.warn('[vscodeBridge] globalThis.acquireVsCodeApi failed:', e);
        }
      }

      if (vscode) {
        console.log('[vscodeBridge] VSCode API acquired successfully');
      } else {
        console.warn('[vscodeBridge] VSCode API not available, running in browser mode');
        console.warn('[vscodeBridge] window.__vscodeBridge:', typeof window.__vscodeBridge);
        console.warn('[vscodeBridge] window.__vscodeApi:', typeof window.__vscodeApi);
        console.warn('[vscodeBridge] window.acquireVsCodeApi:', typeof window.acquireVsCodeApi);
      }
    } catch (e) {
      console.warn('[vscodeBridge] Failed to acquire VSCode API:', e);
    }
  }
  return vscode;
}

/**
 * Send a message to the extension
 */
export function sendMessage<T = unknown>(
  command: string,
  payload?: T
): Promise<unknown> {
  const api = getVsCodeApi();
  console.log('[vscodeBridge] sendMessage:', { command, payload, hasApi: !!api });

  if (!api) {
    console.warn('[vscodeBridge] VSCode API not available, running in browser mode');
    // Return a mock promise for browser development
    return Promise.resolve({});
  }

  const messageId = `${command}-${Date.now()}-${Math.random().toString(36).substring(2)}`;
  console.log('[vscodeBridge] Sending message with ID:', messageId);

  return new Promise((resolve, reject) => {
    const handler = (event: MessageEvent) => {
      const message: ExtensionMessage = event.data;
      if (message.messageId === messageId) {
        window.removeEventListener('message', handler);

        console.log('[vscodeBridge] Received response:', message);

        if (message.command === 'error') {
          reject(new Error((message.payload as { message: string }).message));
        } else {
          resolve(message.payload);
        }
      }
    };

    window.addEventListener('message', handler);

    const message: WebviewMessage = {
      command,
      payload,
      messageId,
    };

    api.postMessage(message);
    console.log('[vscodeBridge] Message posted to extension');
  });
}

// API Functions - exported as individual functions for easier importing
export const api = {
  // Request Operations
  sendRequest: (payload: unknown) =>
    sendMessage('sendRequest', payload),

  saveRequest: (payload: unknown) =>
    sendMessage('saveRequest', payload),

  deleteRequest: (payload: unknown) =>
    sendMessage('deleteRequest', payload),

  // Collection Operations
  loadCollections: () =>
    sendMessage('loadCollections'),

  saveCollection: (payload: unknown) =>
    sendMessage('saveCollection', payload),

  deleteCollection: (payload: unknown) =>
    sendMessage('deleteCollection', payload),

  // Environment Operations
  loadEnvironments: () =>
    sendMessage('loadEnvironments'),

  saveEnvironment: (payload: unknown) =>
    sendMessage('saveEnvironment', payload),

  deleteEnvironment: (payload: unknown) =>
    sendMessage('deleteEnvironment', payload),

  setActiveEnvironment: (payload: unknown) =>
    sendMessage('setActiveEnvironment', payload),

  // History Operations
  loadHistory: () =>
    sendMessage('loadHistory'),

  clearHistory: () =>
    sendMessage('clearHistory'),

  deleteHistory: (payload: unknown) =>
    sendMessage('deleteHistory', payload),

  // Variable Operations
  getVariables: () =>
    sendMessage('getVariables'),

  setVariable: (payload: unknown) =>
    sendMessage('setVariable', payload),

  // Import/Export Operations
  exportCollections: () =>
    sendMessage('exportCollections'),

  importCollections: () =>
    sendMessage('importCollections'),
};

// Also export individual functions for convenience
export const loadCollections = api.loadCollections;
export const loadEnvironments = api.loadEnvironments;
export const loadHistory = api.loadHistory;
export const sendRequest = api.sendRequest;
export const saveRequest = api.saveRequest;
export const deleteRequest = api.deleteRequest;
export const saveCollection = api.saveCollection;
export const deleteCollection = api.deleteCollection;
export const saveEnvironment = api.saveEnvironment;
export const deleteEnvironment = api.deleteEnvironment;
export const setActiveEnvironment = api.setActiveEnvironment;
export const clearHistory = api.clearHistory;
export const deleteHistory = api.deleteHistory;
export const getVariables = api.getVariables;
export const setVariable = api.setVariable;
export const exportCollections = api.exportCollections;
export const importCollections = api.importCollections;

/**
 * Subscribe to messages from the extension
 */
export function onMessage(
  callback: (message: ExtensionMessage) => void
): () => void {
  const handler = (event: MessageEvent) => {
    const message: ExtensionMessage = event.data;
    callback(message);
  };

  window.addEventListener('message', handler);

  return () => {
    window.removeEventListener('message', handler);
  };
}

/**
 * Get state from VSCode API
 */
export function getState<T = unknown>(): T | undefined {
  const api = getVsCodeApi();
  return api?.getState() as T;
}

/**
 * Set state in VSCode API
 */
export function setState<T = unknown>(state: T): void {
  const api = getVsCodeApi();
  api?.setState(state);
}

/**
 * Check if running in VSCode
 */
export function isVsCode(): boolean {
  return getVsCodeApi() !== undefined;
}
