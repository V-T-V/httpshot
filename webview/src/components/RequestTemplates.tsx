// ============================================================
// Request Templates Component
// ============================================================

import { useAppStore } from '../store/useAppStore';
import { HttpRequest } from '../shared/types';
import { generateId } from '../shared/utils';

interface RequestTemplate {
  id: string;
  name: string;
  description: string;
  method: string;
  url: string;
  headers?: Array<{ id: string; key: string; value: string; enabled: boolean }>;
  body?: any;
}

const TEMPLATES: RequestTemplate[] = [
  {
    id: 'get-json',
    name: 'GET JSON',
    description: 'Fetch JSON data from an API',
    method: 'GET',
    url: 'https://api.example.com/data',
    headers: [
      { id: '1', key: 'Accept', value: 'application/json', enabled: true },
    ],
  },
  {
    id: 'post-json',
    name: 'POST JSON',
    description: 'Send JSON data to an API',
    method: 'POST',
    url: 'https://api.example.com/create',
    headers: [
      { id: '1', key: 'Content-Type', value: 'application/json', enabled: true },
      { id: '2', key: 'Accept', value: 'application/json', enabled: true },
    ],
    body: {
      type: 'raw',
      raw: {
        contentType: 'application/json',
        content: '{\n  "key": "value"\n}',
      },
    },
  },
  {
    id: 'put-json',
    name: 'PUT JSON',
    description: 'Update JSON data via API',
    method: 'PUT',
    url: 'https://api.example.com/update/{id}',
    headers: [
      { id: '1', key: 'Content-Type', value: 'application/json', enabled: true },
    ],
    body: {
      type: 'raw',
      raw: {
        contentType: 'application/json',
        content: '{\n  "key": "updated value"\n}',
      },
    },
  },
  {
    id: 'delete-request',
    name: 'DELETE',
    description: 'Delete a resource',
    method: 'DELETE',
    url: 'https://api.example.com/delete/{id}',
    headers: [],
  },
  {
    id: 'form-data',
    name: 'Form Data',
    description: 'Submit form data',
    method: 'POST',
    url: 'https://example.com/upload',
    headers: [],
    body: {
      type: 'form-data',
      formData: [
        { id: '1', key: 'username', value: '', enabled: true, type: 'text' },
        { id: '2', key: 'file', value: '', enabled: true, type: 'file' },
      ],
    },
  },
  {
    id: 'graphql',
    name: 'GraphQL',
    description: 'GraphQL query',
    method: 'POST',
    url: 'https://api.example.com/graphql',
    headers: [
      { id: '1', key: 'Content-Type', value: 'application/json', enabled: true },
    ],
    body: {
      type: 'raw',
      raw: {
        contentType: 'application/json',
        content: '{\n  "query": "query { __typename }"\n}',
      },
    },
  },
];

interface RequestTemplatesProps {
  onSelect?: (request: HttpRequest) => void;
  onClose?: () => void;
}

export default function RequestTemplates({ onSelect, onClose }: RequestTemplatesProps) {
  const setSelectedRequest = useAppStore((state) => state.setSelectedRequest);

  const handleSelectTemplate = (template: RequestTemplate) => {
    const newRequest: HttpRequest = {
      id: generateId(),
      name: template.name,
      method: template.method as any,
      url: template.url,
      headers: template.headers || [],
      query: [],
      body: template.body || { type: 'none' },
      auth: { type: 'none' },
      options: {
        timeout: 30000,
        retry: { count: 0, backoff: 'linear' },
        rejectUnauthorized: true,
      },
    };

    setSelectedRequest(newRequest);
    onSelect?.(newRequest);
    onClose?.();
  };

  return (
    <div className="hs-templates-panel">
      <div className="hs-templates-header">
        <h3 className="text-sm font-semibold">Request Templates</h3>
        <button
          onClick={onClose}
          className="hs-btn-icon"
          title="Close"
        >
          ×
        </button>
      </div>
      <div className="hs-templates-list">
        {TEMPLATES.map((template) => (
          <button
            key={template.id}
            onClick={() => handleSelectTemplate(template)}
            className="hs-template-item"
          >
            <div className="hs-template-method">
              <span className={`hs-method hs-method-${template.method.toLowerCase()}`}>
                {template.method}
              </span>
            </div>
            <div className="hs-template-info">
              <div className="hs-template-name">{template.name}</div>
              <div className="hs-template-description">{template.description}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
