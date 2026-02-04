// ============================================================
// Collections Tree View Provider
// ============================================================

import * as vscode from 'vscode';
import { TreeItemCollapsibleState } from 'vscode';
import { Collection, CollectionFolder, HttpRequest } from '../../shared/types';
import { CollectionTreeItem, RequestTreeItem, FolderTreeItem } from './treeItem';
import { StorageService } from '../services/storageService';
import { generateId } from '../../shared/utils';

export class CollectionsTreeProvider implements vscode.TreeDataProvider<BaseTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<BaseTreeItem | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(private context: vscode.ExtensionContext) {}

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  async getTreeItem(element: BaseTreeItem): Promise<vscode.TreeItem> {
    return element;
  }

  async getChildren(element?: BaseTreeItem): Promise<BaseTreeItem[]> {
    const storage = new StorageService(this.context);
    const collections = await storage.loadCollections();

    if (!element) {
      // Root level - show collections
      return collections.map((c) => new CollectionTreeItem(c.id, c.name, TreeItemCollapsibleState.Collapsed, c.description));
    }

    if (element instanceof FolderTreeItem) {
      // Show children in folder
      const collection = collections.find((c) => c.id === element.collectionId);
      if (!collection) return [];

      // Find the folder - need to search recursively
      const findFolder = (folders: CollectionFolder[], folderId: string): CollectionFolder | null => {
        for (const folder of folders) {
          if (folder.id === folderId) return folder;
          for (const child of folder.children) {
            if (typeof child !== 'string') {
              const found = findFolder([child], folderId);
              if (found) return found;
            }
          }
        }
        return null;
      };

      const folder = findFolder(collection.folders, element.id);
      if (!folder) return [];

      const items: BaseTreeItem[] = [];

      for (const child of folder.children) {
        if (typeof child === 'string') {
          // Request reference
          const request = collection.requests.find((r) => r.id === child);
          if (request) {
            items.push(new RequestTreeItem(request.id, request.name, request.method, request.url));
          }
        } else {
          // Nested folder
          items.push(new FolderTreeItem(child.id, child.name, TreeItemCollapsibleState.Collapsed, element.collectionId));
        }
      }

      return items;
    }

    if (element instanceof CollectionTreeItem) {
      // Show folders and requests in collection
      const collection = collections.find((c) => c.id === element.id);
      if (!collection) return [];

      const items: BaseTreeItem[] = [];

      // Add folders
      for (const folder of collection.folders) {
        items.push(new FolderTreeItem(folder.id, folder.name, TreeItemCollapsibleState.Collapsed, collection.id));
      }

      // Add requests not in folders
      const folderRequestIds = new Set<string>();
      const collectFolderRequestIds = (folders: CollectionFolder[]) => {
        for (const folder of folders) {
          for (const child of folder.children) {
            if (typeof child === 'string') {
              folderRequestIds.add(child);
            } else {
              collectFolderRequestIds([child]);
            }
          }
        }
      };
      collectFolderRequestIds(collection.folders);

      const rootRequests = collection.requests.filter((r) => !folderRequestIds.has(r.id));
      for (const request of rootRequests) {
        items.push(new RequestTreeItem(request.id, request.name, request.method, request.url));
      }

      return items;
    }

    return [];
  }

  async createCollection(name: string): Promise<void> {
    const storage = new StorageService(this.context);
    const collections = await storage.loadCollections();

    const newCollection: Collection = {
      id: generateId(),
      name,
      folders: [],
      requests: [],
      created: Date.now(),
      modified: Date.now(),
    };

    collections.push(newCollection);
    await storage.saveCollection(newCollection);
    this.refresh();
  }

  async deleteCollection(collectionId: string): Promise<void> {
    const storage = new StorageService(this.context);
    await storage.deleteCollection(collectionId);
    this.refresh();
  }

  async renameCollection(collectionId: string, newName: string): Promise<void> {
    const storage = new StorageService(this.context);
    const collections = await storage.loadCollections();
    const collection = collections.find((c) => c.id === collectionId);
    if (collection) {
      collection.name = newName;
      collection.modified = Date.now();
      await storage.saveCollection(collection);
      this.refresh();
    }
  }

  async duplicateCollection(collectionId: string): Promise<void> {
    const storage = new StorageService(this.context);
    const collections = await storage.loadCollections();
    const original = collections.find((c) => c.id === collectionId);
    if (original) {
      const duplicated: Collection = {
        ...JSON.parse(JSON.stringify(original)),
        id: generateId(),
        name: `${original.name} (Copy)`,
        created: Date.now(),
        modified: Date.now(),
      };
      // Generate new IDs for all nested items
      const regenerateIds = (folder: CollectionFolder, newParentId: string | null = null): CollectionFolder => {
        const newFolderId = generateId();
        return {
          ...folder,
          id: newFolderId,
          parentId: newParentId,
          children: folder.children.map((child) =>
            typeof child === 'string' ? child : regenerateIds(child, newFolderId)
          ),
        };
      };
      duplicated.folders = duplicated.folders.map(f => regenerateIds(f, null));
      duplicated.requests = duplicated.requests.map((req) => ({
        ...req,
        id: generateId(),
      }));

      await storage.saveCollection(duplicated);
      this.refresh();
    }
  }

  async createFolder(collectionId: string, folderName: string): Promise<void> {
    const storage = new StorageService(this.context);
    const collections = await storage.loadCollections();
    const collection = collections.find((c) => c.id === collectionId);
    if (collection) {
      const newFolder: CollectionFolder = {
        id: generateId(),
        name: folderName,
        parentId: null, // Top-level folder in collection
        children: [],
      };
      collection.folders.push(newFolder);
      collection.modified = Date.now();
      await storage.saveCollection(collection);
      this.refresh();
    }
  }

  async createRequest(collectionId: string, request: HttpRequest): Promise<void> {
    const storage = new StorageService(this.context);
    await storage.saveRequest(collectionId, request);
    this.refresh();
  }

  async deleteRequest(collectionId: string, requestId: string): Promise<void> {
    const storage = new StorageService(this.context);
    await storage.deleteRequest(collectionId, requestId);
    this.refresh();
  }

  async duplicateRequest(collectionId: string, requestId: string): Promise<void> {
    const storage = new StorageService(this.context);
    const collections = await storage.loadCollections();
    const collection = collections.find((c) => c.id === collectionId);
    if (collection) {
      const original = collection.requests.find((r) => r.id === requestId);
      if (original) {
        const duplicated: HttpRequest = {
          ...JSON.parse(JSON.stringify(original)),
          id: generateId(),
          name: `${original.name} (Copy)`,
        };
        collection.requests.push(duplicated);
        collection.modified = Date.now();
        await storage.saveCollection(collection);
        this.refresh();
      }
    }
  }

  async getRequest(collectionId: string, requestId: string): Promise<HttpRequest | null> {
    const storage = new StorageService(this.context);
    const collections = await storage.loadCollections();
    const collection = collections.find((c) => c.id === collectionId);
    if (collection) {
      return collection.requests.find((r) => r.id === requestId) || null;
    }
    return null;
  }
}

// Re-export BaseTreeItem for type usage
import { BaseTreeItem } from './treeItem';
