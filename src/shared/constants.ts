// ============================================================
// Shared Constants
// ============================================================

/** Default request timeout (ms) */
export const DEFAULT_TIMEOUT = 30000;

/** Default retry configuration */
export const DEFAULT_RETRY = {
  count: 0,
  backoff: 'exponential' as const,
};

/** Default HTTP method */
export const DEFAULT_METHOD = 'GET' as const;

/** Supported HTTP methods */
export const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
] as const;

/** Raw content type options */
export const RAW_CONTENT_TYPES = [
  { value: 'application/json', label: 'JSON' },
  { value: 'application/xml', label: 'XML' },
  { value: 'text/plain', label: 'Text' },
  { value: 'application/graphql', label: 'GraphQL' },
] as const;

/** Common HTTP headers */
export const COMMON_HEADERS = [
  { key: 'Accept', description: 'Content-Types that are acceptable' },
  { key: 'Accept-Language', description: 'Human languages the client prefers' },
  { key: 'Authorization', description: 'Authentication credentials' },
  { key: 'Cache-Control', description: 'Directives for caching mechanisms' },
  { key: 'Content-Type', description: 'MIME type of the body' },
  { key: 'Cookie', description: 'HTTP cookie stored by the browser' },
  { key: 'User-Agent', description: 'User agent string' },
] as const;

/** Storage directory name */
export const STORAGE_DIR = '.httpshot';

/** Storage file names */
export const STORAGE_FILES = {
  COLLECTIONS: 'collections.json',
  ENVIRONMENTS: 'environments.json',
  HISTORY: 'history.json',
  GLOBAL: 'global.json',
} as const;

/** Response status categories */
export const STATUS_CATEGORIES = {
  INFO: { min: 100, max: 199, color: 'var(--vscode-descriptionForeground)' },
  SUCCESS: { min: 200, max: 299, color: 'var(--vscode-testing-iconPassed)' },
  REDIRECT: { min: 300, max: 399, color: 'var(--vscode-editor-warningForeground)' },
  CLIENT_ERROR: { min: 400, max: 499, color: 'var(--vscode-errorForeground)' },
  SERVER_ERROR: { min: 500, max: 599, color: 'var(--vscode-errorForeground)' },
} as const;

/** Maximum history entries */
export const MAX_HISTORY_ENTRIES = 100;

/** Maximum body size for preview (bytes) */
export const MAX_PREVIEW_BODY_SIZE = 10 * 1024 * 1024; // 10MB
