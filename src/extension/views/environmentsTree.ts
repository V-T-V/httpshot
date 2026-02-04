// ============================================================
// Environments Tree View Provider
// ============================================================

import * as vscode from 'vscode';
import { Environment } from '../../shared/types';
import { EnvironmentTreeItem } from './treeItem';
import { StorageService } from '../services/storageService';
import { generateId } from '../../shared/utils';

export class EnvironmentsTreeProvider implements vscode.TreeDataProvider<EnvironmentTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<EnvironmentTreeItem | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(private context: vscode.ExtensionContext) {}

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  async getTreeItem(element: EnvironmentTreeItem): Promise<vscode.TreeItem> {
    return element;
  }

  async getChildren(element?: EnvironmentTreeItem): Promise<EnvironmentTreeItem[]> {
    const storage = new StorageService(this.context);
    const environments = await storage.loadEnvironments();

    return environments.map((env) => new EnvironmentTreeItem(env.id, env.name, env.isActive));
  }

  async createEnvironment(name: string): Promise<void> {
    const storage = new StorageService(this.context);
    const environments = await storage.loadEnvironments();

    // Deactivate all environments
    for (const env of environments) {
      env.isActive = false;
    }

    const newEnvironment: Environment = {
      id: generateId(),
      name,
      variables: [],
      isActive: true,
    };

    environments.push(newEnvironment);

    // Save each environment individually or update storage
    for (const env of environments) {
      await storage.saveEnvironment(env);
    }

    this.refresh();
  }

  async deleteEnvironment(environmentId: string): Promise<void> {
    const storage = new StorageService(this.context);
    await storage.deleteEnvironment(environmentId);
    this.refresh();
  }

  async setActiveEnvironment(environmentId: string): Promise<void> {
    const storage = new StorageService(this.context);
    const environments = await storage.loadEnvironments();

    for (const env of environments) {
      env.isActive = env.id === environmentId;
      await storage.saveEnvironment(env);
    }

    this.refresh();
  }

  async renameEnvironment(environmentId: string, newName: string): Promise<void> {
    const storage = new StorageService(this.context);
    const environments = await storage.loadEnvironments();
    const environment = environments.find((e) => e.id === environmentId);
    if (environment) {
      environment.name = newName;
      await storage.saveEnvironment(environment);
      this.refresh();
    }
  }
}
