// ============================================================
// Shared Utilities
// ============================================================

import { KeyValueEntry } from './types';

/**
 * Generate a unique ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Check if a value is a valid URL
 */
export function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Parse query string to key-value entries
 */
export function parseQueryString(queryString: string): KeyValueEntry[] {
  if (!queryString || queryString === '?') {
    return [];
  }

  const params = new URLSearchParams(queryString.startsWith('?') ? queryString.slice(1) : queryString);
  const entries: KeyValueEntry[] = [];

  params.forEach((value, key) => {
    entries.push({
      id: generateId(),
      key,
      value,
      enabled: true,
    });
  });

  return entries;
}

/**
 * Build query string from key-value entries
 */
export function buildQueryString(entries: KeyValueEntry[]): string {
  const enabled = entries.filter((e) => e.enabled && e.key);
  if (enabled.length === 0) {
    return '';
  }

  const params = new URLSearchParams();
  enabled.forEach((entry) => {
    params.append(entry.key, entry.value);
  });

  return `?${params.toString()}`;
}

/**
 * Format bytes to human readable size
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Format duration to human readable time
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * Get content type from headers
 */
export function getContentType(headers: Record<string, string>): string {
  const contentType = headers['content-type'] || headers['Content-Type'] || '';
  return contentType.split(';')[0].trim();
}

/**
 * Check if content type is JSON
 */
export function isJsonContentType(contentType: string): boolean {
  return /\bapplication\/json\b/i.test(contentType);
}

/**
 * Check if content type is XML
 */
export function isXmlContentType(contentType: string): boolean {
  return /\b(application\/xml|text\/xml)\b/i.test(contentType);
}

/**
 * Check if content type is HTML
 */
export function isHtmlContentType(contentType: string): boolean {
  return /\btext\/html\b/i.test(contentType);
}

/**
 * Safe JSON parse with fallback
 */
export function safeJsonParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/**
 * Generate a nonce for CSP
 */
export function getNonce(): string {
  let text = '';
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}
