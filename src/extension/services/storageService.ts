// ============================================================
// Storage Service - Manage persistent storage
// ============================================================

import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Collection, Environment, HttpRequest } from '../../shared/types';
import { STORAGE_DIR, STORAGE_FILES } from '../../shared/constants';
import { generateId } from '../../shared/utils';

export class StorageService {
  private storageDir: string;

  constructor(private context: vscode.ExtensionContext) {
    // Use workspace storage if available, otherwise use global storage
    const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (workspacePath) {
      this.storageDir = path.join(workspacePath, STORAGE_DIR);
    } else {
      this.storageDir = path.join(context.globalStorageUri.fsPath, STORAGE_DIR);
    }
  }

  private async ensureDir(): Promise<void> {
    try {
      await fs.mkdir(this.storageDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create storage directory:', error);
    }
  }

  private async readFile<T>(filename: string, defaultValue: T): Promise<T> {
    await this.ensureDir();

    try {
      const filePath = path.join(this.storageDir, filename);
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(content) as T;
    } catch (error) {
      // File doesn't exist or is invalid, return default
      return defaultValue;
    }
  }

  private async writeFile<T>(filename: string, data: T): Promise<void> {
    await this.ensureDir();

    const filePath = path.join(this.storageDir, filename);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  // Collections
  async loadCollections(): Promise<Collection[]> {
    return this.readFile<Collection[]>(STORAGE_FILES.COLLECTIONS, []);
  }

  async saveCollection(collection: Collection): Promise<void> {
    const collections = await this.loadCollections();
    const index = collections.findIndex((c) => c.id === collection.id);

    if (index >= 0) {
      collections[index] = collection;
    } else {
      collections.push(collection);
    }

    await this.writeFile(STORAGE_FILES.COLLECTIONS, collections);
  }

  async deleteCollection(collectionId: string): Promise<void> {
    const collections = await this.loadCollections();
    const filtered = collections.filter((c) => c.id !== collectionId);
    await this.writeFile(STORAGE_FILES.COLLECTIONS, filtered);
  }

  async saveRequest(collectionId: string, request: HttpRequest, folderId?: string): Promise<void> {
    const collections = await this.loadCollections();
    const collection = collections.find((c) => c.id === collectionId);

    if (!collection) {
      throw new Error(`Collection not found: ${collectionId}`);
    }

    // Check if request already exists
    const existingIndex = collection.requests.findIndex((r) => r.id === request.id);

    if (existingIndex >= 0) {
      collection.requests[existingIndex] = request;
    } else {
      collection.requests.push(request);
    }

    collection.modified = Date.now();
    await this.writeFile(STORAGE_FILES.COLLECTIONS, collections);
  }

  async deleteRequest(collectionId: string, requestId: string): Promise<void> {
    const collections = await this.loadCollections();
    const collection = collections.find((c) => c.id === collectionId);

    if (!collection) {
      throw new Error(`Collection not found: ${collectionId}`);
    }

    collection.requests = collection.requests.filter((r) => r.id !== requestId);
    collection.modified = Date.now();
    await this.writeFile(STORAGE_FILES.COLLECTIONS, collections);
  }

  // Environments
  async loadEnvironments(): Promise<Environment[]> {
    return this.readFile<Environment[]>(STORAGE_FILES.ENVIRONMENTS, [
      {
        id: 'global',
        name: 'Global',
        variables: [],
        isActive: true,
      },
    ]);
  }

  async saveEnvironment(environment: Environment): Promise<void> {
    const environments = await this.loadEnvironments();
    const index = environments.findIndex((e) => e.id === environment.id);

    if (index >= 0) {
      environments[index] = environment;
    } else {
      environments.push(environment);
    }

    // Ensure only one active environment
    let hasActive = false;
    for (const env of environments) {
      if (env.id === environment.id) {
        env.isActive = environment.isActive;
        if (env.isActive) hasActive = true;
      } else if (environment.isActive) {
        env.isActive = false;
      }
    }

    await this.writeFile(STORAGE_FILES.ENVIRONMENTS, environments);
  }

  async deleteEnvironment(environmentId: string): Promise<void> {
    const environments = await this.loadEnvironments();
    const filtered = environments.filter((e) => e.id !== environmentId && e.id !== 'global');
    await this.writeFile(STORAGE_FILES.ENVIRONMENTS, filtered);
  }

  // Variables
  async setVariable(scope: 'global' | 'environment', scopeId: string | undefined, key: string, value: string): Promise<void> {
    if (scope === 'global') {
      const environments = await this.loadEnvironments();
      const globalEnv = environments.find((e) => e.id === 'global');
      if (globalEnv) {
        const existingVar = globalEnv.variables.find((v) => v.key === key);
        if (existingVar) {
          existingVar.value = value;
        } else {
          globalEnv.variables.push({
            id: generateId(),
            key,
            value,
            enabled: true,
            secret: false,
          });
        }
        await this.writeFile(STORAGE_FILES.ENVIRONMENTS, environments);
      }
    } else if (scope === 'environment' && scopeId) {
      const environments = await this.loadEnvironments();
      const env = environments.find((e) => e.id === scopeId);
      if (env) {
        const existingVar = env.variables.find((v) => v.key === key);
        if (existingVar) {
          existingVar.value = value;
        } else {
          env.variables.push({
            id: generateId(),
            key,
            value,
            enabled: true,
            secret: false,
          });
        }
        await this.writeFile(STORAGE_FILES.ENVIRONMENTS, environments);
      }
    }
  }

  // History (stored in global storage for privacy)
  async loadHistory(): Promise<unknown[]> {
    try {
      const content = await this.context.globalState.get(STORAGE_FILES.HISTORY, []);
      return content as unknown[];
    } catch {
      return [];
    }
  }

  async saveHistory(history: unknown[]): Promise<void> {
    await this.context.globalState.update(STORAGE_FILES.HISTORY, history);
  }
}
