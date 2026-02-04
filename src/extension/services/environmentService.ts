// ============================================================
// Environment Service - Manage variables and resolution
// ============================================================

import * as vscode from 'vscode';
import { Memento } from 'vscode';
import { StorageService } from './storageService';
import { Environment, EnvironmentVariable } from '../../shared/types';

const ACTIVE_ENVIRONMENT_KEY = 'httpClient.activeEnvironment';

export class EnvironmentService {
  private activeEnvironmentId: string | null = null;

  constructor(
    private context: vscode.ExtensionContext,
    private storage: StorageService
  ) {
    this.loadActiveEnvironment();
  }

  private async loadActiveEnvironment(): Promise<void> {
    this.activeEnvironmentId = this.context.globalState.get<string | null>(ACTIVE_ENVIRONMENT_KEY, null);
  }

  async getActiveEnvironmentId(): Promise<string | null> {
    if (this.activeEnvironmentId === null) {
      await this.loadActiveEnvironment();
    }
    return this.activeEnvironmentId;
  }

  async setActiveEnvironment(environmentId: string | null): Promise<void> {
    this.activeEnvironmentId = environmentId;
    await this.context.globalState.update(ACTIVE_ENVIRONMENT_KEY, environmentId);

    // Update environment active states
    const environments = await this.storage.loadEnvironments();
    for (const env of environments) {
      env.isActive = env.id === environmentId;
    }
    // Note: We don't save here to avoid circular dependency with storageService
  }

  async getResolvedVariables(): Promise<Record<string, string>> {
    const environments = await this.storage.loadEnvironments();
    const activeEnv = environments.find((e) => e.id === this.activeEnvironmentId);
    const globalEnv = environments.find((e) => e.id === 'global');

    const variables: Record<string, string> = {};

    // Add global variables (lowest priority)
    if (globalEnv) {
      for (const v of globalEnv.variables.filter((v) => v.enabled)) {
        variables[v.key] = v.value;
      }
    }

    // Add active environment variables (higher priority)
    if (activeEnv) {
      for (const v of activeEnv.variables.filter((v) => v.enabled)) {
        variables[v.key] = v.value;
      }
    }

    return variables;
  }

  async resolveVariables(input: string): Promise<string> {
    const variables = await this.getResolvedVariables();

    // Replace {{variable}} patterns
    return input.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
      const trimmedKey = key.trim();
      return variables[trimmedKey] ?? `{{${trimmedKey}}}`;
    });
  }

  async getEnvironment(environmentId: string): Promise<Environment | null> {
    const environments = await this.storage.loadEnvironments();
    return environments.find((e) => e.id === environmentId) || null;
  }
}
