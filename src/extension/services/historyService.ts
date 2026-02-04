// ============================================================
// History Service - Manage request history
// ============================================================

import * as vscode from 'vscode';
import { HistoryEntry, HttpRequest, HttpResponse } from '../../shared/types';
import { MAX_HISTORY_ENTRIES } from '../../shared/constants';
import { generateId } from '../../shared/utils';
import { StorageService } from './storageService';

export class HistoryService {
  private history: HistoryEntry[] = [];

  constructor(
    private context: vscode.ExtensionContext,
    private storage: StorageService
  ) {
    this.loadHistory();
  }

  private async loadHistory(): Promise<void> {
    try {
      const data = await this.context.globalState.get<HistoryEntry[]>('httpClient.history', []);
      this.history = data;
    } catch {
      this.history = [];
    }
  }

  private async saveHistory(): Promise<void> {
    try {
      await this.context.globalState.update('httpClient.history', this.history);
    } catch (error) {
      console.error('Failed to save history:', error);
    }
  }

  async addEntry(request: HttpRequest, response: HttpResponse): Promise<void> {
    const entry: HistoryEntry = {
      id: generateId(),
      requestId: request.id,
      timestamp: Date.now(),
      request: { ...request },
      response: { ...response },
    };

    // Add to beginning of array
    this.history.unshift(entry);

    // Trim to max size
    if (this.history.length > MAX_HISTORY_ENTRIES) {
      this.history = this.history.slice(0, MAX_HISTORY_ENTRIES);
    }

    await this.saveHistory();
  }

  async getHistory(): Promise<HistoryEntry[]> {
    return [...this.history];
  }

  async clear(): Promise<void> {
    this.history = [];
    await this.saveHistory();
  }

  async delete(entryId: string): Promise<void> {
    this.history = this.history.filter((h) => h.id !== entryId);
    await this.saveHistory();
  }
}
