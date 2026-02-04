// ============================================================
// Message Handlers - Process messages from Webview
// ============================================================

import * as vscode from 'vscode';
import {
  MessageHandler,
  SendRequestPayload,
  SaveRequestPayload,
  DeleteRequestPayload,
  SaveCollectionPayload,
  DeleteCollectionPayload,
  SaveEnvironmentPayload,
  DeleteEnvironmentPayload,
  SetActiveEnvironmentPayload,
  SetVariablePayload,
} from './protocol';
import { RequestEngine } from '../services/requestEngine';
import { StorageService } from '../services/storageService';
import { EnvironmentService } from '../services/environmentService';
import { HistoryService } from '../services/historyService';
import { MESSAGE_PROTOCOL } from './protocol';

export function registerMessageHandlers(
  context: vscode.ExtensionContext
): Map<string, MessageHandler> {
  const storageService = new StorageService(context);
  const environmentService = new EnvironmentService(context, storageService);
  const historyService = new HistoryService(context, storageService);
  const requestEngine = new RequestEngine(environmentService);

  const handlers = new Map<string, MessageHandler>();

  // Send HTTP Request
  handlers.set('sendRequest', async (payload) => {
    const { request } = payload as SendRequestPayload;

    // Emit progress events
    const response = await requestEngine.send(request, (stage) => {
      // Progress callback - could be used to send progress updates to webview
      console.log('Request stage:', stage);
    });

    // Save to history
    await historyService.addEntry(request, response);

    return { response };
  });

  // Save Request
  handlers.set('saveRequest', async (payload) => {
    const { collectionId, request, folderId } = payload as SaveRequestPayload;
    await storageService.saveRequest(collectionId, request, folderId);
    return { success: true };
  });

  // Delete Request
  handlers.set('deleteRequest', async (payload) => {
    const { collectionId, requestId } = payload as DeleteRequestPayload;
    await storageService.deleteRequest(collectionId, requestId);
    return { success: true };
  });

  // Load Collections
  handlers.set('loadCollections', async () => {
    const collections = await storageService.loadCollections();
    return { collections };
  });

  // Save Collection
  handlers.set('saveCollection', async (payload) => {
    const { collection } = payload as SaveCollectionPayload;
    await storageService.saveCollection(collection);
    return { success: true };
  });

  // Delete Collection
  handlers.set('deleteCollection', async (payload) => {
    const { collectionId } = payload as DeleteCollectionPayload;
    await storageService.deleteCollection(collectionId);
    return { success: true };
  });

  // Load Environments
  handlers.set('loadEnvironments', async () => {
    const environments = await storageService.loadEnvironments();
    const activeEnvironmentId = await environmentService.getActiveEnvironmentId();
    return { environments, activeEnvironmentId };
  });

  // Save Environment
  handlers.set('saveEnvironment', async (payload) => {
    const { environment } = payload as SaveEnvironmentPayload;
    await storageService.saveEnvironment(environment);
    return { success: true };
  });

  // Delete Environment
  handlers.set('deleteEnvironment', async (payload) => {
    const { environmentId } = payload as DeleteEnvironmentPayload;
    await storageService.deleteEnvironment(environmentId);
    await environmentService.setActiveEnvironment(null);
    return { success: true };
  });

  // Set Active Environment
  handlers.set('setActiveEnvironment', async (payload) => {
    const { environmentId } = payload as SetActiveEnvironmentPayload;
    await environmentService.setActiveEnvironment(environmentId);
    return { success: true };
  });

  // Load History
  handlers.set('loadHistory', async () => {
    const history = await historyService.getHistory();
    return { history };
  });

  // Clear History
  handlers.set('clearHistory', async () => {
    await historyService.clear();
    return { success: true };
  });

  // Delete History Entry
  handlers.set('deleteHistory', async (payload) => {
    const { entryId } = payload as { entryId: string };
    await historyService.delete(entryId);
    return { success: true };
  });

  // Get Variables
  handlers.set('getVariables', async () => {
    const variables = await environmentService.getResolvedVariables();
    return { variables };
  });

  // Set Variable
  handlers.set('setVariable', async (payload) => {
    const { scope, scopeId, key, value } = payload as SetVariablePayload;
    await storageService.setVariable(scope, scopeId, key, value);
    return { success: true };
  });

  // Console Forwarder - Forward webview console logs to extension output
  handlers.set('console', async (payload) => {
    const { level, message, timestamp } = payload as { level: string; message: string; timestamp: string };
    const prefix = `[Webview ${level.toUpperCase()}] ${new Date(timestamp).toLocaleTimeString()}`;

    switch (level) {
      case 'error':
        console.error(prefix, message);
        break;
      case 'warn':
        console.warn(prefix, message);
        break;
      case 'info':
        console.info(prefix, message);
        break;
      default:
        console.log(prefix, message);
    }
    return {};
  });

  // Export Collections
  handlers.set('exportCollections', async () => {
    const collections = await storageService.loadCollections();
    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      collections,
    };

    // Use VSCode's save dialog to export
    const uri = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file('httpshot-export.json'),
      filters: {
        'JSON Files': ['json'],
        'All Files': ['*'],
      },
    });

    if (uri) {
      await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(exportData, null, 2)));
      vscode.window.showInformationMessage(`Exported ${collections.length} collection(s) successfully`);
    }

    return { success: true };
  });

  // Import Collections
  handlers.set('importCollections', async () => {
    const uri = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: false,
      filters: {
        'JSON Files': ['json'],
        'All Files': ['*'],
      },
    });

    if (uri && uri[0]) {
      try {
        const content = await vscode.workspace.fs.readFile(uri[0]);
        const importData = JSON.parse(Buffer.from(content).toString());

        if (!importData.collections || !Array.isArray(importData.collections)) {
          throw new Error('Invalid import file format');
        }

        // Import each collection
        for (const collection of importData.collections) {
          await storageService.saveCollection(collection);
        }

        vscode.window.showInformationMessage(`Imported ${importData.collections.length} collection(s) successfully`);
      } catch (error) {
        vscode.window.showErrorMessage(`Failed to import collections: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return { success: true };
  });

  return handlers;
}
