// ============================================================
// Tree Item Base Classes
// ============================================================

import * as vscode from 'vscode';
import { ThemeIcon } from 'vscode';

export class BaseTreeItem extends vscode.TreeItem {
  constructor(
    public readonly id: string,
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    iconPath?: string | ThemeIcon
  ) {
    super(label, collapsibleState);
    this.id = id;
    if (iconPath) {
      this.iconPath = iconPath;
    }
  }
}

export class CollectionTreeItem extends BaseTreeItem {
  constructor(
    id: string,
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly description?: string
  ) {
    super(id, label, collapsibleState, new ThemeIcon('folder-library'));
    this.contextValue = 'collection';
  }
}

export class FolderTreeItem extends BaseTreeItem {
  constructor(
    id: string,
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly collectionId: string
  ) {
    super(id, label, collapsibleState, new ThemeIcon('folder'));
    this.contextValue = 'folder';
    this.iconPath = new ThemeIcon('folder');
  }
}

export class RequestTreeItem extends BaseTreeItem {
  constructor(
    id: string,
    label: string,
    public readonly method: string,
    public readonly url: string
  ) {
    super(id, label, vscode.TreeItemCollapsibleState.None, RequestTreeItem.getMethodIcon(method));
    this.contextValue = 'request';
    this.tooltip = `${method} ${url}`;
    this.description = method;
  }

  private static getMethodIcon(method: string): ThemeIcon {
    const idMap: Record<string, string> = {
      GET: 'arrow-right',
      POST: 'arrow-circle-up',
      PUT: 'edit',
      PATCH: 'pencil',
      DELETE: 'trash',
      HEAD: 'eye',
      OPTIONS: 'list-tree',
    };
    return new ThemeIcon(idMap[method] || 'circle-outline');
  }
}

export class EnvironmentTreeItem extends BaseTreeItem {
  constructor(
    id: string,
    label: string,
    public readonly isActive: boolean
  ) {
    super(
      id,
      label,
      vscode.TreeItemCollapsibleState.None,
      isActive
        ? new ThemeIcon('check', new vscode.ThemeColor('testing.iconPassed'))
        : new ThemeIcon('circle-large-outline')
    );
    this.contextValue = 'environment';
  }
}

export class HistoryTreeItem extends BaseTreeItem {
  constructor(
    id: string,
    label: string,
    public readonly timestamp: number,
    public readonly method: string,
    public readonly statusCode: number
  ) {
    super(id, label, vscode.TreeItemCollapsibleState.None, HistoryTreeItem.getStatusIcon(statusCode));
    this.contextValue = 'history';
    this.tooltip = new Date(timestamp).toLocaleString();
    this.description = `${method} - ${statusCode}`;
  }

  private static getStatusIcon(statusCode: number): ThemeIcon {
    if (statusCode >= 200 && statusCode < 300) {
      return new ThemeIcon('pass', new vscode.ThemeColor('testing.iconPassed'));
    } else if (statusCode >= 400) {
      return new ThemeIcon('error', new vscode.ThemeColor('errorForeground'));
    }
    return new ThemeIcon('info');
  }
}
