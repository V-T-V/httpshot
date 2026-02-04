// ============================================================
// Shared Types (Webview) - Independent copy for webview build
// ============================================================

// HTTP Methods
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

// Request body types
export type BodyType = 'raw' | 'form-data' | 'x-www-form-urlencoded' | 'binary' | 'none';

// Raw body content types
export type RawContentType = 'application/json' | 'application/xml' | 'text/plain' | 'text/html' | 'application/graphql';

// Auth types
export type AuthType = 'none' | 'basic' | 'bearer' | 'api-key' | 'oauth2';

// API Key location
export type ApiKeyLocation = 'header' | 'query';

// OAuth2 grant types
export type OAuth2GrantType = 'authorization_code' | 'client_credentials';

/** Key-Value entry with enable toggle */
export interface KeyValueEntry {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  description?: string;
}

/** Request Body */
export interface RequestBody {
  type: BodyType;
  raw?: {
    contentType: RawContentType;
    content: string;
  };
  formData?: FormDataEntry[];
  urlEncoded?: KeyValueEntry[];
  binary?: {
    fileName: string;
    filePath: string;
    mimeType?: string;
  };
}

/** Form data entry (supports files) */
export interface FormDataEntry extends KeyValueEntry {
  type: 'text' | 'file';
  filePath?: string;
}

/** Auth Configuration */
export interface AuthConfig {
  type: AuthType;
  basic?: {
    username: string;
    password: string;
  };
  bearer?: {
    token: string;
  };
  apiKey?: {
    key: string;
    value: string;
    location: ApiKeyLocation;
  };
  oauth2?: {
    grantType: OAuth2GrantType;
    authUrl?: string;
    accessTokenUrl: string;
    clientId: string;
    clientSecret: string;
    scope?: string;
    accessToken?: string;
    refreshToken?: string;
  };
}

/** Request Options */
export interface RequestOptions {
  timeout: number;
  retry: {
    count: number;
    backoff: 'linear' | 'exponential';
  };
  proxy?: {
    http?: string;
    https?: string;
  };
  rejectUnauthorized: boolean;
}

/** HTTP Request Model */
export interface HttpRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  query: KeyValueEntry[];
  headers: KeyValueEntry[];
  body: RequestBody;
  auth: AuthConfig;
  options: RequestOptions;
  description?: string;
}

/** Response Body */
export interface ResponseBody {
  type: 'json' | 'xml' | 'html' | 'text' | 'binary' | 'unknown';
  content: string;
  size: number;
}

/** Response Timing */
export interface ResponseTiming {
  total: number;
  dns: number;
  tcp: number;
  tls: number;
  ttfb: number;
  download: number;
}

/** Response Size */
export interface ResponseSize {
  body: number;
  headers: number;
  total: number;
}

/** Response Error */
export interface ResponseError {
  type: 'network' | 'dns' | 'tls' | 'timeout' | 'abort' | 'unknown';
  message: string;
  code?: string;
}

/** HTTP Response */
export interface HttpResponse {
  id: string;
  requestId: string;
  statusCode: number;
  statusMessage: string;
  headers: Record<string, string>;
  body: ResponseBody;
  timing: ResponseTiming;
  size: ResponseSize;
  error?: ResponseError;
}

/** Environment Variable */
export interface EnvironmentVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  secret: boolean;
  description?: string;
}

/** Environment */
export interface Environment {
  id: string;
  name: string;
  variables: EnvironmentVariable[];
  isActive: boolean;
}

/** Collection Folder */
export interface CollectionFolder {
  id: string;
  name: string;
  parentId: string | null;
  children: (CollectionFolder | string)[];
}

/** Collection */
export interface Collection {
  id: string;
  name: string;
  description?: string;
  folders: CollectionFolder[];
  requests: HttpRequest[];
  created: number;
  modified: number;
}

/** History Entry */
export interface HistoryEntry {
  id: string;
  requestId: string;
  timestamp: number;
  request: HttpRequest;
  response: HttpResponse;
}

// Message types
export interface WebviewMessage {
  command: string;
  payload?: unknown;
  messageId?: string;
}

export interface ExtensionMessage {
  command: string;
  payload?: unknown;
  messageId?: string;
}
