// ============================================================
// Request Editor Pane
// ============================================================

import { useState, useEffect, useRef } from 'react';
import { HttpRequest, HttpMethod, RawContentType, AuthType, ApiKeyLocation, Collection, BodyType, FormDataEntry } from '../shared/types';
import { HTTP_METHODS } from '../shared/constants';
import { useAppStore } from '../store/useAppStore';
import { updateHeadersForMethod } from '../utils/requestFactory';
import { generateId } from '../shared/utils';
import * as api from '../api';

interface EditorPaneProps {
  request: HttpRequest;
}

export default function EditorPane({ request }: EditorPaneProps) {
  const [method, setMethod] = useState(request.method);
  const [url, setUrl] = useState(request.url);
  const [requestName, setRequestName] = useState(request.name);
  const [activeTab, setActiveTab] = useState<'params' | 'headers' | 'body' | 'auth' | 'settings'>('params');
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('');
  const [newCollectionName, setNewCollectionName] = useState('');
  const [createNewCollection, setCreateNewCollection] = useState(false);
  const urlInputRef = useRef<HTMLInputElement>(null);

  const sendRequest = useAppStore((state) => state.sendRequest);
  const saveRequest = useAppStore((state) => state.saveRequest);
  const collections = useAppStore((state) => state.collections);
  const loadData = useAppStore((state) => state.loadData);
  const isLoading = useAppStore((state) => state.isLoading);
  const isSaving = useAppStore((state) => state.isSaving);
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleSendShortcut = () => {
      if (url) {
        doSendRequest();
      }
    };

    const handleSaveShortcut = () => {
      if (showSaveDialog) {
        confirmSave();
      } else {
        handleSave();
      }
    };

    window.addEventListener('httpshot-send-request', handleSendShortcut);
    window.addEventListener('httpshot-save-request', handleSaveShortcut);

    return () => {
      window.removeEventListener('httpshot-send-request', handleSendShortcut);
      window.removeEventListener('httpshot-save-request', handleSaveShortcut);
    };
  }, [url, showSaveDialog]);

  const doSendRequest = async () => {
    console.log('[EditorPane] doSendRequest called', { method, url, requestName });

    // Create updated request with current method and URL
    const updatedRequest: HttpRequest = {
      ...request,
      name: requestName,
      method,
      url,
    };

    console.log('[EditorPane] Sending request:', updatedRequest);

    // Update the selected request to reflect changes
    setSelectedRequest(updatedRequest);

    // Send the request
    try {
      await sendRequest(updatedRequest);
      console.log('[EditorPane] Request sent successfully');
    } catch (error) {
      console.error('[EditorPane] Send request failed:', error);
    }
  };

  // Update local state when request changes
  useEffect(() => {
    console.log('[EditorPane] Request changed:', request);
    setMethod(request.method);
    setUrl(request.url);
    setRequestName(request.name);
  }, [request]);

  const handleSend = async () => {
    await doSendRequest();
  };

  const handleSave = async () => {
    // Show save dialog instead of directly saving
    if (collections.length === 0) {
      // If no collections exist, automatically create one
      setCreateNewCollection(true);
      setNewCollectionName('My Collection');
    } else {
      // Select first collection by default
      setSelectedCollectionId(collections[0].id);
      setCreateNewCollection(false);
    }
    setShowSaveDialog(true);
  };

  const confirmSave = async () => {
    // Create updated request with current method and URL
    const updatedRequest: HttpRequest = {
      ...request,
      name: requestName || 'Untitled Request',
      method,
      url,
    };

    // Update the selected request to reflect changes
    setSelectedRequest(updatedRequest);

    let collectionId = selectedCollectionId;

    // Create new collection if needed
    if (createNewCollection && newCollectionName.trim()) {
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
      collectionId = newCollection.id;
      // Reload collections
      await loadData();
    }

    // Save the request
    await saveRequest(updatedRequest, collectionId);
    setShowSaveDialog(false);
  };

  const cancelSave = () => {
    setShowSaveDialog(false);
    setNewCollectionName('');
    setCreateNewCollection(false);
  };

  return (
    <div className="flex flex-col h-full relative">
      {/* Request Header */}
      <div className="border-b p-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={requestName}
            onChange={(e) => setRequestName(e.target.value)}
            onBlur={() => {
              // Update request name when focus is lost
              if (requestName !== request.name) {
                const updatedRequest: HttpRequest = {
                  ...request,
                  name: requestName,
                };
                setSelectedRequest(updatedRequest);
              }
            }}
            className="flex-1 text-sm font-medium bg-transparent border-none focus:outline-none"
            placeholder="Request name"
          />
        </div>

        <div className="flex items-center gap-2 mt-2">
          <select
            value={method}
            onChange={(e) => {
              const newMethod = e.target.value as HttpMethod;
              setMethod(newMethod);
              // Update headers when method changes
              const updatedHeaders = updateHeadersForMethod(request.headers, newMethod);
              const updatedRequest: HttpRequest = {
                ...request,
                method: newMethod,
                headers: updatedHeaders,
              };
              setSelectedRequest(updatedRequest);
            }}
            className="bg-[var(--vscode-input-background)] text-sm px-2 py-1 rounded border border-[var(--vscode-input-border)]"
          >
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            ref={urlInputRef}
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="flex-1 text-sm bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
            placeholder="Enter request URL"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && url) {
                handleSend();
              }
            }}
          />

          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`px-3 py-1 rounded text-sm ${
              isSaving
                ? 'opacity-50 cursor-not-allowed'
                : 'bg-[var(--vscode-button-secondaryBackground)] text-[var(--vscode-button-secondaryForeground)] hover:bg-[var(--vscode-button-secondaryHoverBackground)]'
            }`}
            title="Save request (Ctrl+S)"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>

          <button
            onClick={handleSend}
            disabled={!url || isLoading}
            className={`px-4 py-1 rounded text-sm ${
              !url || isLoading
                ? 'opacity-50 cursor-not-allowed'
                : 'bg-[var(--vscode-button-background)] text-[var(--vscode-button-foreground)] hover:bg-[var(--vscode-button-hoverBackground)]'
            }`}
            title="Send request (Ctrl+Enter)"
          >
            {isLoading ? 'Sending...' : (
              <>
                Send
                <span className="hs-shortcuts-badge ml-1">
                  <kbd>⌃</kbd><kbd>↵</kbd>
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Request Tabs */}
      <div className="flex border-b">
        {(['params', 'headers', 'body', 'auth', 'settings'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-xs capitalize ${
              activeTab === tab
                ? 'border-b-2 border-[var(--vscode-textLink-foreground)]'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Request Content */}
      <div className="flex-1 overflow-auto p-3">
        {activeTab === 'params' && <ParamsEditor request={request} />}
        {activeTab === 'headers' && <HeadersEditor request={request} />}
        {activeTab === 'body' && <BodyEditor request={request} />}
        {activeTab === 'auth' && <AuthEditor request={request} />}
        {activeTab === 'settings' && <SettingsEditor request={request} />}
      </div>

      {/* Save Dialog */}
      {showSaveDialog && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[var(--vscode-sideBar-background)] border border-[var(--vscode-border-color)] rounded p-4 w-80">
            <h3 className="text-sm font-medium mb-3">Save Request</h3>

            <div className="mb-3">
              <label className="flex items-center gap-2 text-xs mb-2">
                <input
                  type="radio"
                  checked={!createNewCollection}
                  onChange={() => setCreateNewCollection(false)}
                  className="w-4 h-4"
                />
                <span>Save to existing collection</span>
              </label>

              {!createNewCollection && (
                <select
                  value={selectedCollectionId}
                  onChange={(e) => setSelectedCollectionId(e.target.value)}
                  className="w-full bg-[var(--vscode-input-background)] text-sm px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none ml-6"
                  disabled={collections.length === 0}
                >
                  {collections.length === 0 ? (
                    <option value="">No collections</option>
                  ) : (
                    collections.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.name}
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>

            <div className="mb-4">
              <label className="flex items-center gap-2 text-xs mb-2">
                <input
                  type="radio"
                  checked={createNewCollection}
                  onChange={() => setCreateNewCollection(true)}
                  className="w-4 h-4"
                />
                <span>Create new collection</span>
              </label>

              {createNewCollection && (
                <input
                  type="text"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  className="w-full bg-[var(--vscode-input-background)] text-sm px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none ml-6"
                  placeholder="Collection name"
                  autoFocus
                />
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={cancelSave}
                className="px-3 py-1 rounded text-sm bg-[var(--vscode-button-secondaryBackground)] text-[var(--vscode-button-secondaryForeground)] hover:bg-[var(--vscode-button-secondaryHoverBackground)]"
              >
                Cancel
              </button>
              <button
                onClick={confirmSave}
                disabled={isSaving || (createNewCollection && !newCollectionName.trim())}
                className={`px-3 py-1 rounded text-sm ${
                  isSaving || (createNewCollection && !newCollectionName.trim())
                    ? 'opacity-50 cursor-not-allowed'
                    : 'bg-[var(--vscode-button-background)] text-[var(--vscode-button-foreground)] hover:bg-[var(--vscode-button-hoverBackground)]'
                }`}
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ParamsEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const selectedRequest = useAppStore((state) => state.selectedRequest);

  // Use the current selectedRequest from store which has the latest url and method
  const currentRequest = selectedRequest || request;

  const addParameter = () => {
    const newParam = { id: Date.now().toString(), key: '', value: '', enabled: true };
    const updatedRequest = {
      ...currentRequest,
      query: [...currentRequest.query, newParam],
    };
    setSelectedRequest(updatedRequest);
  };

  const updateParameter = (id: string, field: 'key' | 'value' | 'enabled', value: string | boolean) => {
    const updatedQuery = currentRequest.query.map((p: any) =>
      p.id === id ? { ...p, [field]: value } : p
    );
    const updatedRequest = { ...currentRequest, query: updatedQuery };
    setSelectedRequest(updatedRequest);
  };

  const removeParameter = (id: string) => {
    const updatedQuery = currentRequest.query.filter((p: any) => p.id !== id);
    const updatedRequest = { ...currentRequest, query: updatedQuery };
    setSelectedRequest(updatedRequest);
  };

  return (
    <div className="space-y-2">
      {request.query.length === 0 ? (
        <div className="text-sm text-center py-4 opacity-50">No query parameters</div>
      ) : (
        request.query.map((param: any) => (
          <div key={param.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={param.enabled}
              onChange={(e) => updateParameter(param.id, 'enabled', e.target.checked)}
              className="w-4 h-4"
            />
            <input
              type="text"
              value={param.key}
              onChange={(e) => updateParameter(param.id, 'key', e.target.value)}
              className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
              placeholder="Key"
            />
            <input
              type="text"
              value={param.value}
              onChange={(e) => updateParameter(param.id, 'value', e.target.value)}
              className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
              placeholder="Value"
            />
            <button
              onClick={() => removeParameter(param.id)}
              className="px-2 py-1 text-red-500 hover:bg-red-500/10 rounded"
              title="Remove parameter"
            >
              ×
            </button>
          </div>
        ))
      )}
      <button
        onClick={addParameter}
        className="text-sm opacity-70 hover:opacity-100 px-2 py-1 rounded hover:bg-[var(--vscode-list-hoverBackground)]"
      >
        + Add Parameter
      </button>
    </div>
  );
}

function HeadersEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const selectedRequest = useAppStore((state) => state.selectedRequest);

  // Use the current selectedRequest from store which has the latest url and method
  const currentRequest = selectedRequest || request;

  const addHeader = () => {
    const newHeader = { id: Date.now().toString(), key: '', value: '', enabled: true };
    const updatedRequest = {
      ...currentRequest,
      headers: [...currentRequest.headers, newHeader],
    };
    setSelectedRequest(updatedRequest);
  };

  const updateHeader = (id: string, field: 'key' | 'value' | 'enabled', value: string | boolean) => {
    const updatedHeaders = currentRequest.headers.map((h: any) =>
      h.id === id ? { ...h, [field]: value } : h
    );
    const updatedRequest = { ...currentRequest, headers: updatedHeaders };
    setSelectedRequest(updatedRequest);
  };

  const removeHeader = (id: string) => {
    const updatedHeaders = currentRequest.headers.filter((h: any) => h.id !== id);
    const updatedRequest = { ...currentRequest, headers: updatedHeaders };
    setSelectedRequest(updatedRequest);
  };

  return (
    <div className="space-y-2">
      {request.headers.length === 0 ? (
        <div className="text-sm text-center py-4 opacity-50">No headers</div>
      ) : (
        request.headers.map((header: any) => (
          <div key={header.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={header.enabled}
              onChange={(e) => updateHeader(header.id, 'enabled', e.target.checked)}
              className="w-4 h-4"
            />
            <input
              type="text"
              value={header.key}
              onChange={(e) => updateHeader(header.id, 'key', e.target.value)}
              className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
              placeholder="Key"
            />
            <input
              type="text"
              value={header.value}
              onChange={(e) => updateHeader(header.id, 'value', e.target.value)}
              className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
              placeholder="Value"
            />
            <button
              onClick={() => removeHeader(header.id)}
              className="px-2 py-1 text-red-500 hover:bg-red-500/10 rounded"
              title="Remove header"
            >
              ×
            </button>
          </div>
        ))
      )}
      <button
        onClick={addHeader}
        className="text-sm opacity-70 hover:opacity-100 px-2 py-1 rounded hover:bg-[var(--vscode-list-hoverBackground)]"
      >
        + Add Header
      </button>
    </div>
  );
}

function BodyEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const [bodyType, setBodyType] = useState<BodyType>(
    request.body.type || 'none'
  );
  const [rawContentType, setRawContentType] = useState<RawContentType>(
    request.body.type === 'raw' ? request.body.raw?.contentType || 'application/json' : 'application/json'
  );
  const [rawContent, setRawContent] = useState(
    request.body.type === 'raw' ? request.body.raw?.content || '' : ''
  );

  // Sync bodyType when request changes
  useEffect(() => {
    setBodyType(request.body.type || 'none');
  }, [request.body.type]);

  const updateBodyType = (type: BodyType) => {
    setBodyType(type);
    // Get current request from store to preserve url and method
    const store = useAppStore.getState();
    const currentRequest = store.selectedRequest || request;
    let newBody: HttpRequest['body'];

    switch (type) {
      case 'none':
        newBody = { type: 'none' };
        break;
      case 'raw':
        newBody = { type: 'raw', raw: { content: rawContent, contentType: rawContentType } };
        break;
      case 'form-data':
        newBody = { type: 'form-data', formData: currentRequest.body.formData || [] };
        break;
      case 'x-www-form-urlencoded':
        newBody = { type: 'x-www-form-urlencoded', urlEncoded: currentRequest.body.urlEncoded || [] };
        break;
      case 'binary':
        newBody = { type: 'binary', binary: currentRequest.body.binary || { fileName: '', filePath: '' } };
        break;
      default:
        newBody = { type: 'none' };
    }

    const updatedRequest: HttpRequest = { ...currentRequest, body: newBody };
    setSelectedRequest(updatedRequest);
  };

  const updateRawContentType = (contentType: RawContentType) => {
    setRawContentType(contentType);
    if (bodyType === 'raw') {
      const store = useAppStore.getState();
      const currentRequest = store.selectedRequest || request;
      const updatedRequest: HttpRequest = {
        ...currentRequest,
        body: { type: 'raw', raw: { content: rawContent, contentType } },
      };
      setSelectedRequest(updatedRequest);
    }
  };

  const updateRawContent = (content: string) => {
    setRawContent(content);
    if (bodyType === 'raw') {
      const store = useAppStore.getState();
      const currentRequest = store.selectedRequest || request;
      const updatedRequest: HttpRequest = {
        ...currentRequest,
        body: { type: 'raw', raw: { content, contentType: rawContentType } },
      };
      setSelectedRequest(updatedRequest);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="mb-2 flex items-center gap-2">
        <select
          value={bodyType}
          onChange={(e) => updateBodyType(e.target.value as BodyType)}
          className="bg-[var(--vscode-input-background)] text-sm px-2 py-1 rounded border border-[var(--vscode-input-border)]"
        >
          <option value="none">None</option>
          <option value="raw">Raw</option>
          <option value="form-data">Form Data</option>
          <option value="x-www-form-urlencoded">x-www-form-urlencoded</option>
          <option value="binary">Binary</option>
        </select>
        {bodyType === 'raw' && (
          <select
            value={rawContentType}
            onChange={(e) => updateRawContentType(e.target.value as RawContentType)}
            className="bg-[var(--vscode-input-background)] text-sm px-2 py-1 rounded border border-[var(--vscode-input-border)]"
          >
            <option value="application/json">JSON</option>
            <option value="text/plain">Text</option>
            <option value="application/xml">XML</option>
            <option value="text/html">HTML</option>
            <option value="application/graphql">GraphQL</option>
          </select>
        )}
      </div>

      {bodyType === 'none' && (
        <div className="text-sm text-center py-4 opacity-50">
          This request does not have a body
        </div>
      )}

      {bodyType === 'raw' && (
        <textarea
          className="flex-1 w-full bg-[var(--vscode-input-background)] p-2 rounded border border-[var(--vscode-input-border)] text-sm font-mono resize-none focus:outline-none"
          value={rawContent}
          onChange={(e) => updateRawContent(e.target.value)}
          placeholder='{\n  "key": "value"\n}'
          spellCheck={false}
        />
      )}

      {bodyType === 'form-data' && <FormDataEditor request={request} />}
      {bodyType === 'x-www-form-urlencoded' && <URLEncodedEditor request={request} />}
      {bodyType === 'binary' && <BinaryEditor request={request} />}
    </div>
  );
}

function FormDataEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const currentRequest = selectedRequest || request;
  const formData = currentRequest.body.formData || [];

  const addEntry = () => {
    const newEntry: FormDataEntry = {
      id: Date.now().toString(),
      key: '',
      value: '',
      enabled: true,
      type: 'text',
    };
    const updatedRequest = {
      ...currentRequest,
      body: { ...currentRequest.body, formData: [...formData, newEntry] },
    };
    setSelectedRequest(updatedRequest);
  };

  const updateEntry = (id: string, field: string, value: any) => {
    const updated = formData.map((e) => (e.id === id ? { ...e, [field]: value } : e));
    const updatedRequest = {
      ...currentRequest,
      body: { ...currentRequest.body, formData: updated },
    };
    setSelectedRequest(updatedRequest);
  };

  const removeEntry = (id: string) => {
    const updated = formData.filter((e) => e.id !== id);
    const updatedRequest = {
      ...currentRequest,
      body: { ...currentRequest.body, formData: updated },
    };
    setSelectedRequest(updatedRequest);
  };

  return (
    <div className="space-y-2">
      {formData.length === 0 ? (
        <div className="text-sm text-center py-4 opacity-50">No form data</div>
      ) : (
        formData.map((entry) => (
          <div key={entry.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={entry.enabled}
              onChange={(e) => updateEntry(entry.id, 'enabled', e.target.checked)}
              className="w-4 h-4"
            />
            <select
              value={entry.type}
              onChange={(e) => updateEntry(entry.id, 'type', e.target.value)}
              className="bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)]"
            >
              <option value="text">Text</option>
              <option value="file">File</option>
            </select>
            <input
              type="text"
              value={entry.key}
              onChange={(e) => updateEntry(entry.id, 'key', e.target.value)}
              className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
              placeholder="Key"
            />
            {entry.type === 'text' ? (
              <input
                type="text"
                value={entry.value}
                onChange={(e) => updateEntry(entry.id, 'value', e.target.value)}
                className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
                placeholder="Value"
              />
            ) : (
              <input
                type="text"
                value={entry.filePath || ''}
                onChange={(e) => updateEntry(entry.id, 'filePath', e.target.value)}
                className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
                placeholder="File path"
              />
            )}
            <button
              onClick={() => removeEntry(entry.id)}
              className="px-2 py-1 text-red-500 hover:bg-red-500/10 rounded"
              title="Remove entry"
            >
              ×
            </button>
          </div>
        ))
      )}
      <button
        onClick={addEntry}
        className="text-sm opacity-70 hover:opacity-100 px-2 py-1 rounded hover:bg-[var(--vscode-list-hoverBackground)]"
      >
        + Add Entry
      </button>
    </div>
  );
}

function URLEncodedEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const currentRequest = selectedRequest || request;
  const urlEncoded = currentRequest.body.urlEncoded || [];

  const addEntry = () => {
    const newEntry = { id: Date.now().toString(), key: '', value: '', enabled: true };
    const updatedRequest = {
      ...currentRequest,
      body: { ...currentRequest.body, urlEncoded: [...urlEncoded, newEntry] },
    };
    setSelectedRequest(updatedRequest);
  };

  const updateEntry = (id: string, field: 'key' | 'value' | 'enabled', value: string | boolean) => {
    const updated = urlEncoded.map((e) => (e.id === id ? { ...e, [field]: value } : e));
    const updatedRequest = {
      ...currentRequest,
      body: { ...currentRequest.body, urlEncoded: updated },
    };
    setSelectedRequest(updatedRequest);
  };

  const removeEntry = (id: string) => {
    const updated = urlEncoded.filter((e) => e.id !== id);
    const updatedRequest = {
      ...currentRequest,
      body: { ...currentRequest.body, urlEncoded: updated },
    };
    setSelectedRequest(updatedRequest);
  };

  return (
    <div className="space-y-2">
      {urlEncoded.length === 0 ? (
        <div className="text-sm text-center py-4 opacity-50">No URL encoded data</div>
      ) : (
        urlEncoded.map((entry) => (
          <div key={entry.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={entry.enabled}
              onChange={(e) => updateEntry(entry.id, 'enabled', e.target.checked)}
              className="w-4 h-4"
            />
            <input
              type="text"
              value={entry.key}
              onChange={(e) => updateEntry(entry.id, 'key', e.target.value)}
              className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
              placeholder="Key"
            />
            <input
              type="text"
              value={entry.value}
              onChange={(e) => updateEntry(entry.id, 'value', e.target.value)}
              className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] focus:outline-none"
              placeholder="Value"
            />
            <button
              onClick={() => removeEntry(entry.id)}
              className="px-2 py-1 text-red-500 hover:bg-red-500/10 rounded"
              title="Remove entry"
            >
              ×
            </button>
          </div>
        ))
      )}
      <button
        onClick={addEntry}
        className="text-sm opacity-70 hover:opacity-100 px-2 py-1 rounded hover:bg-[var(--vscode-list-hoverBackground)]"
      >
        + Add Entry
      </button>
    </div>
  );
}

function BinaryEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const currentRequest = selectedRequest || request;
  const binary = currentRequest.body.binary || { fileName: '', filePath: '' };

  const updateBinary = (field: 'fileName' | 'filePath', value: string) => {
    const updatedRequest = {
      ...currentRequest,
      body: { ...currentRequest.body, binary: { ...binary, [field]: value } },
    };
    setSelectedRequest(updatedRequest);
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="text-xs opacity-70 block mb-1">File Name</label>
        <input
          type="text"
          value={binary.fileName}
          onChange={(e) => updateBinary('fileName', e.target.value)}
          className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
          placeholder="e.g., upload.jpg"
        />
      </div>
      <div>
        <label className="text-xs opacity-70 block mb-1">File Path</label>
        <input
          type="text"
          value={binary.filePath}
          onChange={(e) => updateBinary('filePath', e.target.value)}
          className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
          placeholder="/path/to/file"
        />
      </div>
      <div className="text-xs opacity-50">
        Binary file will be uploaded with the request
      </div>
    </div>
  );
}

function AuthEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const currentRequest = selectedRequest || request;
  const auth = currentRequest.auth;

  const updateAuthType = (type: AuthType) => {
    const newAuth = { type: type as AuthType };
    const updatedRequest: HttpRequest = { ...currentRequest, auth: newAuth as any };
    setSelectedRequest(updatedRequest);
  };

  const updateBasicAuth = (field: 'username' | 'password', value: string) => {
    const basic = { ...auth.basic, [field]: value };
    const updatedRequest: HttpRequest = {
      ...currentRequest,
      auth: { ...auth, basic: basic as any }
    };
    setSelectedRequest(updatedRequest);
  };

  const updateBearerToken = (token: string) => {
    const updatedRequest: HttpRequest = {
      ...currentRequest,
      auth: { ...auth, bearer: { token } as any }
    };
    setSelectedRequest(updatedRequest);
  };

  const updateApiKey = (field: 'key' | 'value' | 'location', value: string) => {
    const apiKey = { ...auth.apiKey, [field]: value };
    const updatedRequest: HttpRequest = {
      ...currentRequest,
      auth: { ...auth, apiKey: apiKey as any }
    };
    setSelectedRequest(updatedRequest);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <label className="text-sm">Type:</label>
        <select
          value={auth.type}
          onChange={(e) => updateAuthType(e.target.value as AuthType)}
          className="flex-1 bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
        >
          <option value="none">No Auth</option>
          <option value="basic">Basic Auth</option>
          <option value="bearer">Bearer Token</option>
          <option value="api-key">API Key</option>
          <option value="oauth2">OAuth 2.0</option>
        </select>
      </div>

      {auth.type === 'none' && (
        <div className="text-sm text-center py-4 opacity-50">
          This request does not use authentication
        </div>
      )}

      {auth.type === 'basic' && (
        <div className="space-y-3">
          <div>
            <label className="text-xs opacity-70 block mb-1">Username</label>
            <input
              type="text"
              value={auth.basic?.username || ''}
              onChange={(e) => updateBasicAuth('username', e.target.value)}
              className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
              placeholder="Enter username"
            />
          </div>
          <div>
            <label className="text-xs opacity-70 block mb-1">Password</label>
            <input
              type="password"
              value={auth.basic?.password || ''}
              onChange={(e) => updateBasicAuth('password', e.target.value)}
              className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
              placeholder="Enter password"
            />
          </div>
        </div>
      )}

      {auth.type === 'bearer' && (
        <div>
          <label className="text-xs opacity-70 block mb-1">Token</label>
          <input
            type="password"
            value={auth.bearer?.token || ''}
            onChange={(e) => updateBearerToken(e.target.value)}
            className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
            placeholder="Enter bearer token"
          />
        </div>
      )}

      {auth.type === 'api-key' && (
        <div className="space-y-3">
          <div>
            <label className="text-xs opacity-70 block mb-1">Key</label>
            <input
              type="text"
              value={auth.apiKey?.key || ''}
              onChange={(e) => updateApiKey('key', e.target.value)}
              className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
              placeholder="e.g., X-API-Key"
            />
          </div>
          <div>
            <label className="text-xs opacity-70 block mb-1">Value</label>
            <input
              type="password"
              value={auth.apiKey?.value || ''}
              onChange={(e) => updateApiKey('value', e.target.value)}
              className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
              placeholder="Enter API key value"
            />
          </div>
          <div>
            <label className="text-xs opacity-70 block mb-1">Add to</label>
            <select
              value={auth.apiKey?.location || 'header'}
              onChange={(e) => updateApiKey('location', e.target.value as ApiKeyLocation)}
              className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
            >
              <option value="header">Header</option>
              <option value="query">Query Parameter</option>
            </select>
          </div>
        </div>
      )}

      {auth.type === 'oauth2' && (
        <div className="text-sm text-center py-4 opacity-50">
          OAuth 2.0 configuration (coming soon)
        </div>
      )}
    </div>
  );
}

function SettingsEditor({ request }: { request: HttpRequest }) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const currentRequest = selectedRequest || request;
  const options = currentRequest.options;

  const updateOption = <K extends keyof typeof options>(key: K, value: typeof options[K]) => {
    const updatedRequest: HttpRequest = {
      ...currentRequest,
      options: { ...options, [key]: value },
    };
    setSelectedRequest(updatedRequest);
  };

  const updateRetry = <K extends keyof typeof options.retry>(key: K, value: typeof options.retry[K]) => {
    const updatedRequest: HttpRequest = {
      ...currentRequest,
      options: {
        ...options,
        retry: { ...options.retry, [key]: value },
      },
    };
    setSelectedRequest(updatedRequest);
  };

  return (
    <div className="space-y-4">
      {/* Timeout */}
      <div>
        <label className="text-xs opacity-70 block mb-1">Timeout (ms)</label>
        <input
          type="number"
          min="1000"
          max="300000"
          step="1000"
          value={options.timeout}
          onChange={(e) => updateOption('timeout', parseInt(e.target.value) || 30000)}
          className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
        />
        <div className="text-xs opacity-50 mt-1">
          {options.timeout}ms ({Math.round(options.timeout / 1000)}s)
        </div>
      </div>

      {/* Retry Count */}
      <div>
        <label className="text-xs opacity-70 block mb-1">Retry Count</label>
        <input
          type="number"
          min="0"
          max="10"
          value={options.retry.count}
          onChange={(e) => updateRetry('count', Math.min(10, Math.max(0, parseInt(e.target.value) || 0)))}
          className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
        />
        <div className="text-xs opacity-50 mt-1">
          Number of times to retry on failure
        </div>
      </div>

      {/* Retry Backoff */}
      {options.retry.count > 0 && (
        <div>
          <label className="text-xs opacity-70 block mb-1">Retry Backoff Strategy</label>
          <select
            value={options.retry.backoff}
            onChange={(e) => updateRetry('backoff', e.target.value as 'linear' | 'exponential')}
            className="w-full bg-[var(--vscode-input-background)] px-2 py-1 rounded border border-[var(--vscode-input-border)] text-sm focus:outline-none"
          >
            <option value="linear">Linear (fixed delay)</option>
            <option value="exponential">Exponential (increasing delay)</option>
          </select>
        </div>
      )}

      {/* SSL/TLS */}
      <div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={options.rejectUnauthorized}
            onChange={(e) => updateOption('rejectUnauthorized', e.target.checked)}
            className="w-4 h-4"
          />
          <span>Verify SSL Certificate</span>
        </label>
        <div className="text-xs opacity-50 mt-1 ml-6">
          Disable this for self-signed certificates (not recommended)
        </div>
      </div>
    </div>
  );
}
