// ============================================================
// Extension Entry Point
// ============================================================

import * as vscode from 'vscode';
import { WebviewPanelManager } from './webviewPanel';
import { CollectionsViewProvider } from './webviews/collectionsView';
import { EnvironmentsViewProvider } from './webviews/environmentsView';
import { HistoryViewProvider } from './webviews/historyView';

let webviewPanelManager: WebviewPanelManager;
let collectionsProvider: CollectionsViewProvider;
let environmentsProvider: EnvironmentsViewProvider;
let historyProvider: HistoryViewProvider;

export function activate(context: vscode.ExtensionContext) {
  console.log('HttpShot extension is now active!');

  // Initialize services
  webviewPanelManager = new WebviewPanelManager(context);

  // Initialize webview view providers
  collectionsProvider = new CollectionsViewProvider(context);
  environmentsProvider = new EnvironmentsViewProvider(context);
  historyProvider = new HistoryViewProvider(context);

  // Register webview view providers
  const collectionsView = vscode.window.registerWebviewViewProvider(
    'httpClientCollections',
    collectionsProvider
  );

  const environmentsView = vscode.window.registerWebviewViewProvider(
    'httpClientEnvironments',
    environmentsProvider
  );

  const historyView = vscode.window.registerWebviewViewProvider(
    'httpClientHistory',
    historyProvider
  );

  // Register commands
  const openCommand = vscode.commands.registerCommand('httpClient.open', (options?: any) => {
    webviewPanelManager.showOrCreatePanel(options);
  });

  const sendRequestCommand = vscode.commands.registerCommand('httpClient.sendRequest', () => {
    webviewPanelManager.showOrCreatePanel();
  });

  const newRequestCommand = vscode.commands.registerCommand('httpClient.newRequest', () => {
    webviewPanelManager.showOrCreatePanel({ action: 'newRequest' });
  });

  const reloadWebviewCommand = vscode.commands.registerCommand('httpClient.reloadWebview', () => {
    webviewPanelManager.reload();
    vscode.window.showInformationMessage('Webview reloaded');
  });

  // Register subscriptions
  context.subscriptions.push(
    openCommand,
    sendRequestCommand,
    newRequestCommand,
    reloadWebviewCommand
  );
}

export function deactivate() {
  console.log('HttpShot extension is now deactivated!');
  webviewPanelManager?.dispose();
}
