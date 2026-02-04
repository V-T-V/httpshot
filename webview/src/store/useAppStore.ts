// ============================================================
// Main App Store (Zustand)
// ============================================================

import { create } from 'zustand';
import { Collection, Environment, HistoryEntry, HttpRequest } from '../shared/types';
import * as api from '../api';
import { createDefaultRequest } from '../utils/requestFactory';
import { getVariablesMap, replaceVariables, replaceVariablesInEntries } from '../utils/variableUtils';

interface AppState {
  // Data
  collections: Collection[];
  environments: Environment[];
  activeEnvironmentId: string | null;
  history: HistoryEntry[];

  // UI State
  sidebarView: 'collections' | 'environments' | 'history';
  selectedCollectionId: string | null;
  selectedRequest: HttpRequest | null;

  // Loading states
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;

  // Actions
  loadData: () => Promise<void>;
  setSidebarView: (view: AppState['sidebarView']) => void;
  setSelectedCollection: (id: string | null) => void;
  setSelectedRequest: (request: HttpRequest | null) => void;
  setError: (error: string | null) => void;
  createNewRequest: () => void;
  sendRequest: (request: HttpRequest) => Promise<void>;
  saveRequest: (request: HttpRequest, collectionId?: string) => Promise<void>;
  setActiveEnvironment: (environmentId: string | null) => Promise<void>;
  deleteHistory: (entryId: string) => Promise<void>;
  clearHistory: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  // Initial state
  collections: [],
  environments: [],
  activeEnvironmentId: null,
  history: [],
  sidebarView: 'collections',
  selectedCollectionId: null,
  selectedRequest: null,
  isLoading: false,
  isSaving: false,
  error: null,

  // Actions
  loadData: async () => {
    set({ isLoading: true, error: null });

    try {
      const [collectionsResult, environmentsResult, historyResult] = await Promise.all([
        api.loadCollections(),
        api.loadEnvironments(),
        api.loadHistory(),
      ]);

      // Safely extract collections with fallback to empty array
      const collections = Array.isArray(collectionsResult)
        ? collectionsResult
        : (collectionsResult as { collections?: Collection[] })?.collections || [];

      // Safely extract environments with fallback to empty array
      const environments = Array.isArray(environmentsResult)
        ? environmentsResult
        : (environmentsResult as { environments?: Environment[] })?.environments || [];

      // Safely extract activeEnvironmentId
      const activeEnvironmentId = (environmentsResult as { activeEnvironmentId?: string | null })?.activeEnvironmentId || null;

      // Safely extract history with fallback to empty array
      const history = Array.isArray(historyResult)
        ? historyResult
        : (historyResult as { history?: HistoryEntry[] })?.history || [];

      set({
        collections,
        environments,
        activeEnvironmentId,
        history,
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to load data:', error);
      // Set default values even on error
      set({
        collections: [],
        environments: [],
        activeEnvironmentId: null,
        history: [],
        error: error instanceof Error ? error.message : 'Failed to load data',
        isLoading: false,
      });
    }
  },

  setSidebarView: (view) => set({ sidebarView: view }),

  setSelectedCollection: (id) => set({ selectedCollectionId: id }),

  setSelectedRequest: (request) => set({ selectedRequest: request }),

  setError: (error) => set({ error }),

  createNewRequest: () => {
    const newRequest = createDefaultRequest();
    set({ selectedRequest: newRequest });
  },

  sendRequest: async (request) => {
    console.log('[useAppStore] sendRequest called', request);
    set({ isLoading: true, error: null });

    try {
      // Get current state for variable injection
      const state = get();
      const variablesMap = getVariablesMap(state.environments, state.activeEnvironmentId);

      // Apply variable replacement to request
      const requestWithVariables: HttpRequest = {
        ...request,
        url: replaceVariables(request.url, variablesMap),
        query: replaceVariablesInEntries(request.query, variablesMap),
        headers: replaceVariablesInEntries(request.headers, variablesMap),
        body: request.body.type === 'raw' && request.body.raw
          ? {
              ...request.body,
              raw: {
                ...request.body.raw,
                content: replaceVariables(request.body.raw.content, variablesMap),
              },
            }
          : request.body,
      };

      console.log('[useAppStore] Request with variables applied:', requestWithVariables);
      console.log('[useAppStore] Calling api.sendRequest');
      const result = await api.sendRequest({ request: requestWithVariables });
      console.log('[useAppStore] Request result:', result);

      // Reload history to get the latest entry
      const historyResult = await api.loadHistory();
      const history = Array.isArray(historyResult)
        ? historyResult
        : (historyResult as { history?: HistoryEntry[] })?.history || [];

      console.log('[useAppStore] History loaded:', history.length, 'entries');
      if (history.length > 0) {
        console.log('[useAppStore] Latest history entry:', history[0]);
      }

      // Update store with new history
      set({
        history,
        isLoading: false,
      });

      // Also update the selected request with the sent data
      // Use get() to access setSelectedRequest from the store
      const store = get();
      if (store.setSelectedRequest) {
        store.setSelectedRequest(request);
      }
    } catch (error) {
      console.error('[useAppStore] Failed to send request:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to send request',
        isLoading: false,
      });
    }
  },

  saveRequest: async (request, collectionId) => {
    set({ isSaving: true, error: null });

    try {
      await api.saveRequest({ request, collectionId });

      // Reload collections to get the updated data
      const collectionsResult = await api.loadCollections();
      const collections = Array.isArray(collectionsResult)
        ? collectionsResult
        : (collectionsResult as { collections?: Collection[] })?.collections || [];

      set({
        collections,
        isSaving: false,
      });
    } catch (error) {
      console.error('Failed to save request:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to save request',
        isSaving: false,
      });
    }
  },

  setActiveEnvironment: async (environmentId) => {
    try {
      await api.setActiveEnvironment({ environmentId });
      set({ activeEnvironmentId: environmentId });
    } catch (error) {
      console.error('Failed to set active environment:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to set active environment',
      });
    }
  },

  deleteHistory: async (entryId) => {
    set({ isLoading: true, error: null });

    try {
      await api.deleteHistory({ entryId });

      // Reload history to get the updated data
      const historyResult = await api.loadHistory();
      const history = Array.isArray(historyResult)
        ? historyResult
        : (historyResult as { history?: HistoryEntry[] })?.history || [];

      set({
        history,
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to delete history entry:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to delete history entry',
        isLoading: false,
      });
    }
  },

  clearHistory: async () => {
    set({ isLoading: true, error: null });

    try {
      await api.clearHistory();
      set({
        history: [],
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to clear history:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to clear history',
        isLoading: false,
      });
    }
  },
}));
