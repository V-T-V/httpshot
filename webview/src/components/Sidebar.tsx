// ============================================================
// Sidebar Component
// ============================================================

import { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { Collection, Environment, HistoryEntry, HttpRequest } from '../shared/types';
import * as api from '../api';
import { generateId } from '../shared/utils';

type ViewType = 'collections' | 'environments' | 'history';

const views = [
  { id: 'collections', label: 'Collections', icon: '📁' },
  { id: 'environments', label: 'Environments', icon: '⚙️' },
  { id: 'history', label: 'History', icon: '🕐' },
] as const;

// HTTP method badge colors
const getMethodColor = (method: string) => {
  const colors: Record<string, string> = {
    'GET': 'hs-method-get',
    'POST': 'hs-method-post',
    'PUT': 'hs-method-put',
    'PATCH': 'hs-method-patch',
    'DELETE': 'hs-method-delete',
    'HEAD': 'hs-method-head',
    'OPTIONS': 'hs-method-options',
  };
  return colors[method] || 'text-xs opacity-70';
};

const getStatusColor = (statusCode: number) => {
  if (statusCode >= 200 && statusCode < 300) return 'text-green-400';
  if (statusCode >= 300 && statusCode < 400) return 'text-yellow-400';
  if (statusCode >= 400) return 'text-red-400';
  return '';
};

export default function Sidebar() {
  const sidebarView = useAppStore((state) => state.sidebarView);
  const setSidebarView = useAppStore((state) => state.setSidebarView);
  const collections = useAppStore((state) => state.collections);
  const environments = useAppStore((state) => state.environments);
  const activeEnvironmentId = useAppStore((state) => state.activeEnvironmentId);
  const history = useAppStore((state) => state.history);

  return (
    <div className="flex flex-col h-full bg-[var(--vscode-sideBar-background)]">
      {/* View Tabs */}
      <div className="hs-tab-list">
        {views.map((view) => (
          <button
            key={view.id}
            onClick={() => setSidebarView(view.id as ViewType)}
            className={`hs-tab ${sidebarView === view.id ? 'hs-tab-active' : ''}`}
          >
            <span className="mr-2">{view.icon}</span>
            {view.label}
          </button>
        ))}
      </div>

      {/* View Content */}
      <div className="flex-1 overflow-auto">
        {sidebarView === 'collections' && (
          <CollectionsView collections={collections} />
        )}
        {sidebarView === 'environments' && (
          <EnvironmentsView
            environments={environments}
            activeEnvironmentId={activeEnvironmentId}
          />
        )}
        {sidebarView === 'history' && <HistoryView history={history} />}
      </div>
    </div>
  );
}

function CollectionsView({ collections }: { collections: Collection[] }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const loadData = useAppStore((state) => state.loadData);

  const [showNewCollectionDialog, setShowNewCollectionDialog] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(new Set());
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null);
  const [editingCollectionName, setEditingCollectionName] = useState('');
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [editingRequestName, setEditingRequestName] = useState('');

  const toggleExpanded = (id: string) => {
    const newExpanded = new Set(expandedCollections);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedCollections(newExpanded);
  };

  const handleCreateCollection = async () => {
    if (!newCollectionName.trim()) return;

    const now = Date.now();
    const newCollection: Collection = {
      id: generateId(),
      name: newCollectionName.trim(),
      requests: [],
      folders: [],
      created: now,
      modified: now,
    };

    await api.saveCollection({ collection: newCollection });
    setNewCollectionName('');
    setShowNewCollectionDialog(false);
    await loadData();
  };

  const handleDeleteCollection = async (id: string) => {
    await api.deleteCollection({ collectionId: id });
    await loadData();
  };

  const handleRenameCollection = async (id: string) => {
    if (!editingCollectionName.trim()) return;

    const collection = collections.find(c => c.id === id);
    if (!collection) return;

    const updatedCollection: Collection = {
      ...collection,
      name: editingCollectionName.trim(),
      modified: Date.now(),
    };

    await api.saveCollection({ collection: updatedCollection });
    setEditingCollectionId(null);
    setEditingCollectionName('');
    await loadData();
  };

  const handleCreateRequest = async (collectionId: string) => {
    const newRequest: HttpRequest = {
      id: generateId(),
      name: 'New Request',
      method: 'GET',
      url: '',
      headers: [{ id: generateId(), key: 'Content-Type', value: 'application/json', enabled: true }],
      query: [],
      body: { type: 'none' },
      auth: { type: 'none' },
      options: { timeout: 30000, retry: { count: 0, backoff: 'linear' }, rejectUnauthorized: true },
    };

    await api.saveRequest({ request: newRequest, collectionId });
    await loadData();
    setSelectedRequest(newRequest);
  };

  const handleRenameRequest = async (collectionId: string, requestId: string) => {
    if (!editingRequestName.trim()) return;

    const collection = collections.find(c => c.id === collectionId);
    if (!collection) return;

    const request = collection.requests.find(r => r.id === requestId);
    if (!request) return;

    const updatedRequest: HttpRequest = {
      ...request,
      name: editingRequestName.trim(),
    };

    await api.saveRequest({ request: updatedRequest, collectionId });
    setEditingRequestId(null);
    setEditingRequestName('');
    await loadData();
  };

  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [movingRequestId, setMovingRequestId] = useState<string | null>(null);
  const [movingSourceCollectionId, setMovingSourceCollectionId] = useState<string | null>(null);
  const [targetCollectionId, setTargetCollectionId] = useState<string>('');

  const handleMoveRequest = async (sourceCollectionId: string, requestId: string, targetCollectionId: string) => {
    const sourceCollection = collections.find(c => c.id === sourceCollectionId);
    if (!sourceCollection) return;

    const request = sourceCollection.requests.find(r => r.id === requestId);
    if (!request) return;

    // Delete from source
    await api.deleteRequest({ collectionId: sourceCollectionId, requestId });

    // Save to target
    await api.saveRequest({ request, collectionId: targetCollectionId });

    setShowMoveDialog(false);
    setMovingRequestId(null);
    setMovingSourceCollectionId(null);
    setTargetCollectionId('');
    await loadData();
  };

  const openMoveDialog = (collectionId: string, requestId: string) => {
    setMovingRequestId(requestId);
    setMovingSourceCollectionId(collectionId);
    // Default to first collection that's not the source
    const otherCollections = collections.filter(c => c.id !== collectionId);
    if (otherCollections.length > 0) {
      setTargetCollectionId(otherCollections[0].id);
    }
    setShowMoveDialog(true);
  };

  return (
    <div className="p-3">
      {/* Header */}
      <div className="mb-3 flex justify-between items-center">
        <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Collections</span>
        <div className="flex gap-1">
          <button
            onClick={async () => {
              await api.importCollections();
              await loadData();
            }}
            className="hs-btn-icon"
            title="Import Collections"
          >
            ↓
          </button>
          <button
            onClick={async () => {
              await api.exportCollections();
            }}
            className="hs-btn-icon"
            title="Export Collections"
          >
            ↑
          </button>
          <button
            onClick={() => setShowNewCollectionDialog(true)}
            className="hs-btn-icon"
            title="New Collection"
          >
            +
          </button>
        </div>
      </div>

      {/* New Collection Dialog */}
      {showNewCollectionDialog && (
        <div className="mb-3 p-3 bg-[var(--vscode-input-background)] rounded-lg border border-[var(--hs-border-default)]">
          <input
            type="text"
            value={newCollectionName}
            onChange={(e) => setNewCollectionName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateCollection();
              if (e.key === 'Escape') {
                setShowNewCollectionDialog(false);
                setNewCollectionName('');
              }
            }}
            className="w-full bg-transparent text-sm px-3 py-2 rounded border border-[var(--hs-border-default)] focus:outline-none focus:border-[var(--hs-primary)]"
            placeholder="Collection name"
            autoFocus
          />
          <div className="flex justify-end gap-2 mt-2">
            <button
              onClick={() => {
                setShowNewCollectionDialog(false);
                setNewCollectionName('');
              }}
              className="text-xs opacity-70 hover:opacity-100 px-3 py-1.5 rounded hover:bg-[var(--hs-surface-2)]"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateCollection}
              disabled={!newCollectionName.trim()}
              className="text-xs px-3 py-1.5 rounded bg-[var(--hs-primary)] text-white hover:bg-[var(--hs-primary-hover)] disabled:opacity-50"
            >
              Create
            </button>
          </div>
        </div>
      )}

      {/* Move Request Dialog */}
      {showMoveDialog && (
        <div className="mb-3 p-3 bg-[var(--vscode-input-background)] rounded-lg border border-[var(--hs-border-default)]">
          <div className="text-xs font-medium mb-2">Move to Collection:</div>
          <select
            value={targetCollectionId}
            onChange={(e) => setTargetCollectionId(e.target.value)}
            className="w-full bg-transparent text-sm px-3 py-2 rounded border border-[var(--hs-border-default)] focus:outline-none focus:border-[var(--hs-primary)] mb-2"
          >
            {collections.filter(c => c.id !== movingSourceCollectionId).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setShowMoveDialog(false);
                setMovingRequestId(null);
                setMovingSourceCollectionId(null);
                setTargetCollectionId('');
              }}
              className="text-xs opacity-70 hover:opacity-100 px-3 py-1.5 rounded hover:bg-[var(--hs-surface-2)]"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (movingRequestId && movingSourceCollectionId && targetCollectionId) {
                  handleMoveRequest(movingSourceCollectionId, movingRequestId, targetCollectionId);
                }
              }}
              disabled={!targetCollectionId}
              className="text-xs px-3 py-1.5 rounded bg-[var(--hs-primary)] text-white hover:bg-[var(--hs-primary-hover)] disabled:opacity-50"
            >
              Move
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {collections.length === 0 ? (
        <div className="hs-empty-state">
          <div className="hs-empty-state-icon">📁</div>
          <div className="hs-empty-state-title">No collections yet</div>
          <div className="hs-empty-state-description">
            Create a collection to organize your HTTP requests
          </div>
          <button
            onClick={() => setShowNewCollectionDialog(true)}
            className="mt-3 text-xs px-4 py-2 rounded bg-[var(--hs-primary)] text-white hover:bg-[var(--hs-primary-hover)]"
          >
            + Create Collection
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          {collections.map((collection) => (
            <div key={collection.id} className="text-xs">
              {/* Collection Header */}
              <div
                className="flex items-center gap-2 py-2 px-2 rounded-lg hover:bg-[var(--vscode-list-hoverBackground)] group transition-all"
              >
                <span
                  className="text-xs opacity-50 transition-transform duration-150 cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpanded(collection.id);
                  }}
                >
                  {expandedCollections.has(collection.id) ? '▼' : '▶'}
                </span>
                <span className="opacity-80">📁</span>
                {editingCollectionId === collection.id ? (
                  <input
                    type="text"
                    value={editingCollectionName}
                    onChange={(e) => setEditingCollectionName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRenameCollection(collection.id);
                      if (e.key === 'Escape') {
                        setEditingCollectionId(null);
                        setEditingCollectionName('');
                      }
                    }}
                    onBlur={() => handleRenameCollection(collection.id)}
                    className="flex-1 bg-transparent text-sm px-2 py-1 rounded border border-[var(--hs-primary)] focus:outline-none"
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span
                    className="flex-1 truncate font-medium cursor-pointer"
                    onClick={() => toggleExpanded(collection.id)}
                  >
                    {collection.name}
                  </span>
                )}
                <span className="text-[10px] opacity-50 bg-[var(--hs-surface-2)] px-1.5 py-0.5 rounded">
                  {collection.requests.length}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (editingCollectionId === collection.id) {
                      handleRenameCollection(collection.id);
                    } else {
                      setEditingCollectionId(collection.id);
                      setEditingCollectionName(collection.name);
                    }
                  }}
                  className="opacity-0 group-hover:opacity-100 text-blue-400 hover:bg-blue-500/10 p-1 rounded transition-all"
                  title="Rename collection"
                >
                  ✎
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCollection(collection.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-red-400 hover:bg-red-500/10 p-1 rounded transition-all"
                  title="Delete collection"
                >
                  ×
                </button>
              </div>

              {/* Requests */}
              {expandedCollections.has(collection.id) && (
                <div className="ml-4 mt-1 space-y-0.5">
                  {/* Add Request Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCreateRequest(collection.id);
                    }}
                    className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-[var(--hs-primary-light)] text-xs opacity-70 hover:opacity-100 transition-all group w-full"
                  >
                    <span className="text-[var(--hs-primary)]">+</span>
                    <span>Add Request</span>
                  </button>

                  {collection.requests.length === 0 ? (
                    <div className="py-2 px-3 text-xs opacity-50 italic">No requests</div>
                  ) : (
                    collection.requests.map((request: HttpRequest) => (
                      <div
                        key={request.id}
                        className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-[var(--vscode-list-hoverBackground)] group transition-all"
                      >
                        {editingRequestId === request.id ? (
                          <>
                            <span className={`hs-method ${getMethodColor(request.method)}`}>
                              {request.method}
                            </span>
                            <input
                              type="text"
                              value={editingRequestName}
                              onChange={(e) => setEditingRequestName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameRequest(collection.id, request.id);
                                if (e.key === 'Escape') {
                                  setEditingRequestId(null);
                                  setEditingRequestName('');
                                }
                              }}
                              onBlur={() => handleRenameRequest(collection.id, request.id)}
                              className="flex-1 bg-transparent text-xs px-2 py-1 rounded border border-[var(--hs-primary)] focus:outline-none"
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                            />
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRenameRequest(collection.id, request.id);
                              }}
                              className="text-green-400 hover:bg-green-500/10 p-1 rounded transition-all"
                              title="Save"
                            >
                              ✓
                            </button>
                          </>
                        ) : (
                          <>
                            <div
                              className="flex-1 flex items-center gap-2 min-w-0 cursor-pointer"
                              onClick={() => setSelectedRequest(request)}
                            >
                              <span className={`hs-method ${getMethodColor(request.method)}`}>
                                {request.method}
                              </span>
                              <span className="truncate">{request.name || request.url || 'Untitled'}</span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingRequestId(request.id);
                                setEditingRequestName(request.name || request.url || 'Untitled');
                              }}
                              className="opacity-0 group-hover:opacity-100 text-blue-400 hover:bg-blue-500/10 p-1 rounded transition-all"
                              title="Rename request"
                            >
                              ✎
                            </button>
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                const clonedRequest = { ...request, id: generateId(), name: `${request.name || request.url || 'Untitled'} (Copy)` };
                                await api.saveRequest({ request: clonedRequest, collectionId: collection.id });
                                await loadData();
                              }}
                              className="opacity-0 group-hover:opacity-100 text-blue-400 hover:bg-blue-500/10 p-1 rounded transition-all"
                              title="Duplicate request"
                            >
                              ⎘
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openMoveDialog(collection.id, request.id);
                              }}
                              className="opacity-0 group-hover:opacity-100 text-yellow-400 hover:bg-yellow-500/10 p-1 rounded transition-all"
                              title="Move to collection"
                            >
                              →
                            </button>
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                await api.deleteRequest({ collectionId: collection.id, requestId: request.id });
                                await loadData();
                              }}
                              className="opacity-0 group-hover:opacity-100 text-red-400 hover:bg-red-500/10 p-1 rounded transition-all"
                              title="Delete request"
                            >
                              ×
                            </button>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EnvironmentsView({
  environments,
  activeEnvironmentId,
}: {
  environments: Environment[];
  activeEnvironmentId: string | null;
}) {
  const setActiveEnvironment = useAppStore((state) => state.setActiveEnvironment);
  const loadData = useAppStore((state) => state.loadData);
  const [showNewEnvDialog, setShowNewEnvDialog] = useState(false);
  const [newEnvName, setNewEnvName] = useState('');
  const [expandedEnvs, setExpandedEnvs] = useState<Set<string>>(new Set());
  const [editingVarEnvId, setEditingVarEnvId] = useState<string | null>(null);
  const [editingVar, setEditingVar] = useState<{ id: string; key: string; value: string } | null>(null);
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarValue, setNewVarValue] = useState('');

  const handleCreateEnvironment = async () => {
    if (!newEnvName.trim()) return;

    const newEnv: Environment = {
      id: generateId(),
      name: newEnvName.trim(),
      variables: [],
      isActive: false,
    };

    await api.saveEnvironment({ environment: newEnv });
    setNewEnvName('');
    setShowNewEnvDialog(false);
    await loadData();
  };

  const handleDeleteEnvironment = async (envId: string) => {
    await api.deleteEnvironment({ environmentId: envId });
    if (activeEnvironmentId === envId) {
      await setActiveEnvironment(null);
    }
    await loadData();
  };

  const toggleExpanded = (id: string) => {
    const newExpanded = new Set(expandedEnvs);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedEnvs(newExpanded);
  };

  const handleAddVariable = async (envId: string) => {
    if (!newVarKey.trim()) return;

    const env = environments.find(e => e.id === envId);
    if (!env) return;

    const newVariable = {
      id: generateId(),
      key: newVarKey.trim(),
      value: newVarValue,
      enabled: true,
      secret: false,
    };

    const updatedEnv: Environment = {
      ...env,
      variables: [...env.variables, newVariable],
    };

    await api.saveEnvironment({ environment: updatedEnv });
    setNewVarKey('');
    setNewVarValue('');
    await loadData();
  };

  const handleDeleteVariable = async (envId: string, varId: string) => {
    const env = environments.find(e => e.id === envId);
    if (!env) return;

    const updatedEnv: Environment = {
      ...env,
      variables: env.variables.filter(v => v.id !== varId),
    };

    await api.saveEnvironment({ environment: updatedEnv });
    await loadData();
  };

  const handleEditVariable = (envId: string, variable: { id: string; key: string; value: string }) => {
    setEditingVarEnvId(envId);
    setEditingVar(variable);
  };

  const handleSaveVariable = async () => {
    if (!editingVar || !editingVarEnvId) return;
    if (!editingVar.key.trim()) return;

    const env = environments.find(e => e.id === editingVarEnvId);
    if (!env) return;

    const updatedEnv: Environment = {
      ...env,
      variables: env.variables.map(v =>
        v.id === editingVar.id
          ? { ...v, key: editingVar.key.trim(), value: editingVar.value }
          : v
      ),
    };

    await api.saveEnvironment({ environment: updatedEnv });
    setEditingVar(null);
    setEditingVarEnvId(null);
    await loadData();
  };

  return (
    <div className="p-3">
      {/* Header */}
      <div className="mb-3 flex justify-between items-center">
        <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Environments</span>
        <button
          onClick={() => setShowNewEnvDialog(true)}
          className="hs-btn-icon"
          title="New Environment"
        >
          +
        </button>
      </div>

      {/* New Environment Dialog */}
      {showNewEnvDialog && (
        <div className="mb-3 p-3 bg-[var(--vscode-input-background)] rounded-lg border border-[var(--hs-border-default)]">
          <input
            type="text"
            value={newEnvName}
            onChange={(e) => setNewEnvName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateEnvironment();
              if (e.key === 'Escape') {
                setShowNewEnvDialog(false);
                setNewEnvName('');
              }
            }}
            className="w-full bg-transparent text-sm px-3 py-2 rounded border border-[var(--hs-border-default)] focus:outline-none focus:border-[var(--hs-primary)]"
            placeholder="Environment name"
            autoFocus
          />
          <div className="flex justify-end gap-2 mt-2">
            <button
              onClick={() => {
                setShowNewEnvDialog(false);
                setNewEnvName('');
              }}
              className="text-xs opacity-70 hover:opacity-100 px-3 py-1.5 rounded hover:bg-[var(--hs-surface-2)]"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateEnvironment}
              disabled={!newEnvName.trim()}
              className="text-xs px-3 py-1.5 rounded bg-[var(--hs-primary)] text-white hover:bg-[var(--hs-primary-hover)] disabled:opacity-50"
            >
              Create
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {environments.length === 0 ? (
        <div className="hs-empty-state">
          <div className="hs-empty-state-icon">⚙️</div>
          <div className="hs-empty-state-title">No environments</div>
          <div className="hs-empty-state-description">
            Create environments to manage variables across requests
          </div>
          <button
            onClick={() => setShowNewEnvDialog(true)}
            className="mt-3 text-xs px-4 py-2 rounded bg-[var(--hs-primary)] text-white hover:bg-[var(--hs-primary-hover)]"
          >
            + Create Environment
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          {environments.map((env) => (
            <div key={env.id} className="text-xs">
              {/* Environment Header */}
              <div
                className="flex items-center gap-2 py-2 px-2 rounded-lg hover:bg-[var(--vscode-list-hoverBackground)] group cursor-pointer transition-all"
              >
                <span
                  className="text-xs opacity-50 transition-transform duration-150 cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpanded(env.id);
                  }}
                >
                  {expandedEnvs.has(env.id) ? '▼' : '▶'}
                </span>
                <span
                  className="text-sm cursor-pointer flex-1 truncate"
                  onClick={() => setActiveEnvironment(env.id)}
                >
                  {env.id === activeEnvironmentId ? (
                    <span className="text-green-400">●</span>
                  ) : (
                    <span className="opacity-40">○</span>
                  )}
                </span>
                <span
                  className="flex-1 truncate cursor-pointer"
                  onClick={() => setActiveEnvironment(env.id)}
                >
                  {env.name}
                </span>
                <span className="text-[10px] opacity-50 bg-[var(--hs-surface-2)] px-1.5 py-0.5 rounded">
                  {env.variables.length}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteEnvironment(env.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-red-400 hover:bg-red-500/10 p-1 rounded transition-all"
                  title="Delete environment"
                >
                  ×
                </button>
              </div>

              {/* Variables List */}
              {expandedEnvs.has(env.id) && (
                <div className="ml-4 mt-1 space-y-0.5">
                  {/* Add Variable Input */}
                  <div className="flex gap-1 px-2">
                    <input
                      type="text"
                      value={newVarKey}
                      onChange={(e) => setNewVarKey(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddVariable(env.id);
                      }}
                      className="flex-1 bg-transparent text-xs px-2 py-1 rounded border border-[var(--hs-border-subtle)] focus:outline-none focus:border-[var(--hs-primary)]"
                      placeholder="Key"
                    />
                    <input
                      type="text"
                      value={newVarValue}
                      onChange={(e) => setNewVarValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddVariable(env.id);
                      }}
                      className="flex-1 bg-transparent text-xs px-2 py-1 rounded border border-[var(--hs-border-subtle)] focus:outline-none focus:border-[var(--hs-primary)]"
                      placeholder="Value"
                    />
                    <button
                      onClick={() => handleAddVariable(env.id)}
                      disabled={!newVarKey.trim()}
                      className="text-xs px-2 py-1 rounded bg-[var(--hs-primary)] text-white hover:bg-[var(--hs-primary-hover)] disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>

                  {env.variables.length === 0 ? (
                    <div className="py-2 px-3 text-xs opacity-50 italic">No variables</div>
                  ) : (
                    env.variables.map((variable) => (
                      <div
                        key={variable.id}
                        className="flex items-center gap-2 py-1 px-2 rounded hover:bg-[var(--vscode-list-hoverBackground)] group transition-all"
                      >
                        {editingVarEnvId === env.id && editingVar?.id === variable.id ? (
                          <>
                            <input
                              type="text"
                              value={editingVar.key}
                              onChange={(e) => setEditingVar({ ...editingVar, key: e.target.value })}
                              className="flex-1 bg-transparent text-xs px-2 py-1 rounded border border-[var(--hs-primary)] focus:outline-none"
                              autoFocus
                            />
                            <input
                              type="text"
                              value={editingVar.value}
                              onChange={(e) => setEditingVar({ ...editingVar, value: e.target.value })}
                              className="flex-1 bg-transparent text-xs px-2 py-1 rounded border border-[var(--hs-primary)] focus:outline-none"
                            />
                            <button
                              onClick={handleSaveVariable}
                              className="text-green-400 hover:bg-green-500/10 p-1 rounded transition-all"
                              title="Save"
                            >
                              ✓
                            </button>
                            <button
                              onClick={() => {
                                setEditingVar(null);
                                setEditingVarEnvId(null);
                              }}
                              className="text-red-400 hover:bg-red-500/10 p-1 rounded transition-all"
                              title="Cancel"
                            >
                              ×
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="flex-1 font-medium truncate">{variable.key}</span>
                            <span className="flex-1 truncate opacity-80 font-mono text-[10px]">
                              {variable.value.length > 20 ? variable.value.slice(0, 20) + '...' : variable.value}
                            </span>
                            <button
                              onClick={() => handleEditVariable(env.id, { id: variable.id, key: variable.key, value: variable.value })}
                              className="opacity-0 group-hover:opacity-100 text-blue-400 hover:bg-blue-500/10 p-1 rounded transition-all"
                              title="Edit variable"
                            >
                              ✎
                            </button>
                            <button
                              onClick={() => handleDeleteVariable(env.id, variable.id)}
                              className="opacity-0 group-hover:opacity-100 text-red-400 hover:bg-red-500/10 p-1 rounded transition-all"
                              title="Delete variable"
                            >
                              ×
                            </button>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HistoryView({ history }: { history: HistoryEntry[] }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const deleteHistory = useAppStore((state) => state.deleteHistory);
  const clearHistory = useAppStore((state) => state.clearHistory);

  return (
    <div className="p-3">
      {/* Header */}
      <div className="mb-3 flex justify-between items-center">
        <span className="text-xs font-semibold uppercase tracking-wide opacity-60">History</span>
        {history.length > 0 && (
          <button
            onClick={clearHistory}
            className="text-xs opacity-70 hover:opacity-100 px-2 py-1 rounded hover:bg-[var(--hs-surface-2)] transition-all"
            title="Clear all history"
          >
            Clear
          </button>
        )}
      </div>

      {/* Empty State */}
      {history.length === 0 ? (
        <div className="hs-empty-state">
          <div className="hs-empty-state-icon">🕐</div>
          <div className="hs-empty-state-title">No history yet</div>
          <div className="hs-empty-state-description">
            Your request history will appear here
          </div>
        </div>
      ) : (
        <div className="space-y-0.5">
          {history.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-2 py-2 px-2 rounded-lg hover:bg-[var(--vscode-list-hoverBackground)] group transition-all"
            >
              <div
                className="flex-1 flex items-center gap-2 min-w-0 cursor-pointer"
                onClick={() => setSelectedRequest(entry.request)}
              >
                <span className={`text-xs font-mono ${getStatusColor(entry.response.statusCode)}`}>
                  {entry.response.statusCode}
                </span>
                <span className={`hs-method ${getMethodColor(entry.request.method)}`}>
                  {entry.request.method}
                </span>
                <span className="truncate text-xs opacity-80">
                  {entry.request.name || entry.request.url}
                </span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteHistory(entry.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-red-400 hover:bg-red-500/10 p-1 rounded transition-all"
                title="Delete entry"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
