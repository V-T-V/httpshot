// ============================================================
// Message Protocol for Extension <-> Webview Communication
// ============================================================

import * as vscode from 'vscode';
import { HttpRequest, HttpResponse, Collection, Environment, HistoryEntry } from '../../shared/types';

/**
 * Message direction
 */
export type MessageDirection = 'toExtension' | 'toWebview';

/**
 * Base message structure
 */
export interface BaseMessage {
  command: string;
  messageId?: string;
  payload?: unknown;
}

/**
 * Messages from Webview to Extension
 */
export type WebviewCommand =
  | 'sendRequest'
  | 'saveRequest'
  | 'deleteRequest'
  | 'loadCollections'
  | 'saveCollection'
  | 'deleteCollection'
  | 'loadEnvironments'
  | 'saveEnvironment'
  | 'deleteEnvironment'
  | 'loadHistory'
  | 'clearHistory'
  | 'deleteHistory'
  | 'setActiveEnvironment'
  | 'getVariables'
  | 'setVariable'
  | 'exportCollections'
  | 'importCollections'
  | 'console';

export interface SendRequestPayload {
  request: HttpRequest;
}

export interface SaveRequestPayload {
  collectionId: string;
  request: HttpRequest;
  folderId?: string;
}

export interface DeleteRequestPayload {
  collectionId: string;
  requestId: string;
}

export interface SaveCollectionPayload {
  collection: Collection;
}

export interface DeleteCollectionPayload {
  collectionId: string;
}

export interface SaveEnvironmentPayload {
  environment: Environment;
}

export interface DeleteEnvironmentPayload {
  environmentId: string;
}

export interface SetActiveEnvironmentPayload {
  environmentId: string | null;
}

export interface SetVariablePayload {
  scope: 'global' | 'environment';
  scopeId?: string;
  key: string;
  value: string;
}

export interface DeleteHistoryPayload {
  entryId: string;
}

export interface ConsolePayload {
  level: 'log' | 'warn' | 'error' | 'info';
  message: string;
  timestamp: string;
}

/**
 * Messages from Extension to Webview
 */
export type ExtensionCommand =
  | 'init'
  | 'response'
  | 'collections'
  | 'environments'
  | 'history'
  | 'error'
  | 'variables'
  | 'requestProgress'
  | 'requestComplete';

export interface InitPayload {
  storageUri?: string;
  workspaceFolders?: string[];
  options?: {
    action?: string;
    requestId?: string;
    historyId?: string;
  };
}

export interface ResponsePayload {
  response: HttpResponse;
}

export interface CollectionsPayload {
  collections: Collection[];
}

export interface EnvironmentsPayload {
  environments: Environment[];
  activeEnvironmentId: string | null;
}

export interface HistoryPayload {
  history: HistoryEntry[];
}

export interface ErrorPayload {
  message: string;
  stack?: string;
}

export interface VariablesPayload {
  variables: Record<string, string>;
}

export interface RequestProgressPayload {
  requestId: string;
  stage: 'dns' | 'tcp' | 'tls' | 'sending' | 'receiving';
}

/**
 * Combined message types
 */
export type WebviewMessage = BaseMessage & {
  command: WebviewCommand;
  payload?: SendRequestPayload
    | SaveRequestPayload
    | DeleteRequestPayload
    | SaveCollectionPayload
    | DeleteCollectionPayload
    | SaveEnvironmentPayload
    | DeleteEnvironmentPayload
    | SetActiveEnvironmentPayload
    | SetVariablePayload
    | DeleteHistoryPayload
    | ConsolePayload;
};

export type ExtensionMessage = BaseMessage & {
  command: ExtensionCommand;
  payload?: InitPayload
    | ResponsePayload
    | CollectionsPayload
    | EnvironmentsPayload
    | HistoryPayload
    | ErrorPayload
    | VariablesPayload
    | RequestProgressPayload;
};

export type MESSAGE_PROTOCOL = ExtensionMessage;

/**
 * Message handler function type
 */
export type MessageHandler = (
  payload: unknown,
  webview: vscode.Webview
) => Promise<unknown>;
