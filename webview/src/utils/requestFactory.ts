// ============================================================
// Request Factory - Create default request objects
// ============================================================

import { HttpRequest, HttpMethod } from '../shared/types';
import { generateId } from '../shared/utils';

/**
 * Get default headers for a given HTTP method
 */
export function getDefaultHeaders(method: HttpMethod): Array<{ id: string; key: string; value: string; enabled: boolean }> {
  const headers: Array<{ id: string; key: string; value: string; enabled: boolean }> = [];

  // Add Content-Type for methods that typically have a body
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    headers.push({
      id: generateId(),
      key: 'Content-Type',
      value: 'application/json',
      enabled: true,
    });
  }

  return headers;
}

/**
 * Create a new request with appropriate defaults for the given method
 */
export function createDefaultRequest(method: HttpMethod = 'GET'): HttpRequest {
  return {
    id: generateId(),
    name: 'New Request',
    method,
    url: '',
    query: [],
    headers: getDefaultHeaders(method),
    body: {
      type: 'none',
    },
    auth: {
      type: 'none',
    },
    options: {
      timeout: 30000,
      retry: {
        count: 0,
        backoff: 'exponential',
      },
      rejectUnauthorized: true,
    },
  };
}

/**
 * Update headers when method changes
 */
export function updateHeadersForMethod(
  currentHeaders: Array<{ id: string; key: string; value: string; enabled: boolean }>,
  newMethod: HttpMethod
): Array<{ id: string; key: string; value: string; enabled: boolean }> {
  const methodsWithBody = ['POST', 'PUT', 'PATCH', 'DELETE'];
  const hasContentType = currentHeaders.some(h => h.key.toLowerCase() === 'content-type');

  // Add Content-Type if switching to a method that typically has a body and no Content-Type exists
  if (methodsWithBody.includes(newMethod) && !hasContentType) {
    return [
      ...currentHeaders,
      {
        id: generateId(),
        key: 'Content-Type',
        value: 'application/json',
        enabled: true,
      },
    ];
  }

  return currentHeaders;
}
