// ============================================================
// History Tree View Provider
// ============================================================

import * as vscode from 'vscode';
import { HistoryEntry } from '../../shared/types';
import { HistoryTreeItem } from './treeItem';

export class HistoryTreeProvider implements vscode.TreeDataProvider<HistoryTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<HistoryTreeItem | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(private context: vscode.ExtensionContext) {
    this.loadHistory();
  }

  private history: HistoryEntry[] = [];

  private async loadHistory(): Promise<void> {
    try {
      this.history = await this.context.globalState.get<HistoryEntry[]>('httpClient.history', []);
    } catch {
      this.history = [];
    }
  }

  refresh(): void {
    this.loadHistory();
    this._onDidChangeTreeData.fire();
  }

  async getTreeItem(element: HistoryTreeItem): Promise<vscode.TreeItem> {
    return element;
  }

  async getChildren(element?: HistoryTreeItem): Promise<HistoryTreeItem[]> {
    if (element) {
      return [];
    }

    await this.loadHistory();

    return this.history.map((entry) => {
      const label = entry.request.name || entry.request.method + ' ' + entry.request.url;
      return new HistoryTreeItem(
        entry.id,
        label,
        entry.timestamp,
        entry.request.method,
        entry.response.statusCode
      );
    });
  }

  async clear(): Promise<void> {
    this.history = [];
    await this.context.globalState.update('httpClient.history', []);
    this.refresh();
  }

  async delete(entryId: string): Promise<void> {
    this.history = this.history.filter((h) => h.id !== entryId);
    await this.context.globalState.update('httpClient.history', this.history);
    this.refresh();
  }

  async getEntry(entryId: string): Promise<HistoryEntry | null> {
    await this.loadHistory();
    return this.history.find((h) => h.id === entryId) || null;
  }
}
