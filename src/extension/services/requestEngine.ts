// ============================================================
// Request Engine - Send HTTP Requests
// ============================================================

import { request as undiciRequest, FormData as UndiciFormData } from 'undici';
import { HttpRequest, HttpResponse, ResponseTiming, ResponseSize, KeyValueEntry, FormDataEntry } from '../../shared/types';
import { EnvironmentService } from './environmentService';
import { generateId } from '../../shared/utils';
import * as fs from 'fs';
import * as path from 'path';

type ProgressStage = 'dns' | 'tcp' | 'tls' | 'sending' | 'receiving';

export class RequestEngine {
  constructor(private environmentService: EnvironmentService) {}

  async send(
    request: HttpRequest,
    onProgress?: (stage: ProgressStage) => void
  ): Promise<HttpResponse> {
    const startTime = Date.now();
    const { retry } = request.options;
    let lastError: any = null;

    // Try with retries
    for (let attempt = 0; attempt <= retry.count; attempt++) {
      try {
        // Add delay between retries
        if (attempt > 0) {
          const delay = this.calculateRetryDelay(attempt, retry.backoff);
          await new Promise(resolve => setTimeout(resolve, delay));
        }

        const response = await this.sendSingle(request, onProgress, startTime);
        return response;
      } catch (error) {
        lastError = error;
        // Don't retry on certain errors (like 4xx status codes that indicate client errors)
        if (!this.shouldRetry(error)) {
          break;
        }
      }
    }

    // All retries failed
    return this.buildErrorResponse(request, startTime, lastError);
  }

  private calculateRetryDelay(attempt: number, backoff: 'linear' | 'exponential'): number {
    const baseDelay = 1000; // 1 second
    if (backoff === 'exponential') {
      return baseDelay * Math.pow(2, attempt - 1);
    }
    return baseDelay * attempt;
  }

  private shouldRetry(error: any): boolean {
    // Retry on network errors and 5xx errors
    if (error?.code === 'ECONNREFUSED' || error?.code === 'ENOTFOUND' || error?.code === 'ETIMEDOUT') {
      return true;
    }
    if (error?.statusCode >= 500) {
      return true;
    }
    if (error?.code === 'ECONNRESET') {
      return true;
    }
    return false;
  }

  private buildErrorResponse(request: HttpRequest, startTime: number, error: any): HttpResponse {
    return {
      id: generateId(),
      requestId: request.id,
      statusCode: 0,
      statusMessage: '',
      headers: {},
      body: {
        type: 'text',
        content: '',
        size: 0,
      },
      timing: {
        total: Date.now() - startTime,
        dns: 0,
        tcp: 0,
        tls: 0,
        ttfb: 0,
        download: 0,
      },
      size: {
        body: 0,
        headers: 0,
        total: 0,
      },
      error: this.parseError(error),
    };
  }

  private async sendSingle(
    request: HttpRequest,
    onProgress?: (stage: ProgressStage) => void,
    startTime?: number
  ): Promise<HttpResponse> {
    const timings: Partial<ResponseTiming> = {
      total: 0,
      dns: 0,
      tcp: 0,
      tls: 0,
      ttfb: 0,
      download: 0,
    };

    if (!startTime) startTime = Date.now();

    try {
      // Resolve variables in URL
      const resolvedUrl = await this.environmentService.resolveVariables(request.url);

      // Build URL with query params
      const urlObj = new URL(resolvedUrl);

      // Add query params from request
      const enabledQuery = request.query.filter((q) => q.enabled && q.key);
      for (const q of enabledQuery) {
        const value = await this.environmentService.resolveVariables(q.value);
        urlObj.searchParams.append(q.key, value);
      }

      // Build headers
      const headers: Record<string, string> = {};
      const enabledHeaders = request.headers.filter((h) => h.enabled && h.key);
      for (const h of enabledHeaders) {
        const value = await this.environmentService.resolveVariables(h.value);
        headers[h.key] = value;
      }

      // Handle auth
      this.applyAuth(request, headers);

      // Build body based on type
      let body: string | Buffer | UndiciFormData | undefined;
      let requestOptions: any = {
        method: request.method,
        headers,
        headersTimeout: request.options.timeout,
        bodyTimeout: request.options.timeout,
        // @ts-ignore - undici specific options
        rejectUnauthorized: request.options.rejectUnauthorized,
      };

      // Handle different body types
      switch (request.body.type) {
        case 'raw':
        case 'x-www-form-urlencoded':
          body = await this.buildBody(request.body);
          requestOptions.body = body;
          break;

        case 'form-data':
          const formData = await this.buildFormData(request.body.formData || []);
          // For FormData, we need to let undici handle it directly
          // @ts-ignore - undici supports FormData
          requestOptions.body = formData;
          // Remove Content-Type header to let undici set it with boundary
          delete headers['content-type'];
          break;

        case 'binary':
          const binaryBody = await this.buildBinaryBody(request.body.binary);
          if (binaryBody) {
            requestOptions.body = binaryBody.body;
            if (binaryBody.mimeType && !headers['content-type']) {
              headers['content-type'] = binaryBody.mimeType;
            }
          }
          break;

        case 'none':
        default:
          // No body
          break;
      }

      onProgress?.('sending');

      // Send request
      const responseStartTime = Date.now();

      const undiciResponse = await undiciRequest(urlObj.toString(), requestOptions);

      const ttfb = Date.now() - responseStartTime;
      timings.ttfb = ttfb;

      onProgress?.('receiving');

      // Read response body
      const bodyText = await undiciResponse.body.text();

      const downloadTime = Date.now() - responseStartTime - ttfb;
      timings.download = downloadTime;

      timings.total = Date.now() - startTime;

      // Build response
      const responseHeaders: Record<string, string> = {};
      // undici headers are an iterable, convert to object
      for (const [key, value] of Object.entries(undiciResponse.headers)) {
        if (typeof value === 'string') {
          responseHeaders[key] = value;
        } else if (Array.isArray(value)) {
          responseHeaders[key] = value.join(', ');
        }
      }

      const bodySize = Buffer.byteLength(bodyText, 'utf8');
      const headersSize = JSON.stringify(responseHeaders).length;

      return {
        id: generateId(),
        requestId: request.id,
        statusCode: undiciResponse.statusCode,
        statusMessage: '', // undici doesn't provide statusMessage
        headers: responseHeaders,
        body: {
          type: this.detectBodyType(responseHeaders['content-type'] || ''),
          content: bodyText,
          size: bodySize,
        },
        timing: timings as ResponseTiming,
        size: {
          body: bodySize,
          headers: headersSize,
          total: bodySize + headersSize,
        },
      };
    } catch (error) {
      timings.total = Date.now() - startTime;

      return {
        id: generateId(),
        requestId: request.id,
        statusCode: 0,
        statusMessage: '',
        headers: {},
        body: {
          type: 'text',
          content: '',
          size: 0,
        },
        timing: timings as ResponseTiming,
        size: {
          body: 0,
          headers: 0,
          total: 0,
        },
        error: this.parseError(error),
      };
    }
  }

  private applyAuth(request: HttpRequest, headers: Record<string, string>): void {
    const { auth } = request;

    switch (auth.type) {
      case 'basic':
        const credentials = Buffer.from(
          `${auth.basic?.username}:${auth.basic?.password}`
        ).toString('base64');
        headers['Authorization'] = `Basic ${credentials}`;
        break;

      case 'bearer':
        headers['Authorization'] = `Bearer ${auth.bearer?.token}`;
        break;

      case 'api-key':
        if (auth.apiKey) {
          const { key, value, location } = auth.apiKey;
          if (location === 'header') {
            headers[key] = value;
          }
          // Query location is handled in URL building
        }
        break;

      case 'oauth2':
        if (auth.oauth2?.accessToken) {
          headers['Authorization'] = `Bearer ${auth.oauth2.accessToken}`;
        }
        break;
    }
  }

  private async buildFormData(entries: FormDataEntry[]): Promise<UndiciFormData> {
    const formData = new UndiciFormData();

    for (const entry of entries.filter((e) => e.enabled && e.key)) {
      if (entry.type === 'file' && entry.filePath) {
        // Resolve file path (handle relative paths)
        const resolvedPath = path.resolve(entry.filePath);
        try {
          // Check if file exists
          if (fs.existsSync(resolvedPath)) {
            const fileBuffer = await fs.promises.readFile(resolvedPath);
            // Get file name or use entry key
            const fileName = entry.value || path.basename(resolvedPath);
            formData.append(entry.key, new Blob([fileBuffer]), fileName);
          } else {
            // File doesn't exist, use empty value
            formData.append(entry.key, await this.environmentService.resolveVariables(entry.value));
          }
        } catch (err) {
          // If file read fails, fall back to value
          formData.append(entry.key, await this.environmentService.resolveVariables(entry.value));
        }
      } else {
        // Text entry
        const value = await this.environmentService.resolveVariables(entry.value);
        formData.append(entry.key, value);
      }
    }

    return formData;
  }

  private async buildBinaryBody(binary?: { fileName: string; filePath: string; mimeType?: string }): Promise<{
    body: Buffer;
    mimeType?: string;
  } | null> {
    if (!binary?.filePath) {
      return null;
    }

    try {
      const resolvedPath = path.resolve(binary.filePath);
      if (fs.existsSync(resolvedPath)) {
        const buffer = await fs.promises.readFile(resolvedPath);
        // Detect mime type or use provided one
        let mimeType = binary.mimeType;
        if (!mimeType) {
          const ext = path.extname(resolvedPath).toLowerCase();
          const mimeTypes: Record<string, string> = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.pdf': 'application/pdf',
            '.txt': 'text/plain',
            '.json': 'application/json',
            '.xml': 'application/xml',
          };
          mimeType = mimeTypes[ext] || 'application/octet-stream';
        }
        return { body: buffer, mimeType };
      }
    } catch (err) {
      console.error('Failed to read binary file:', err);
    }

    return null;
  }

  private async buildBody(body: HttpRequest['body']): Promise<string | undefined> {
    switch (body.type) {
      case 'raw':
        if (body.raw) {
          return await this.environmentService.resolveVariables(body.raw.content);
        }
        return undefined;

      case 'form-data':
        if (body.formData) {
          const formData = new FormData();
          for (const entry of body.formData.filter((e) => e.enabled && e.key)) {
            const value = await this.environmentService.resolveVariables(entry.value);
            if (entry.type === 'file') {
              // File upload - will need fs access
              formData.append(entry.key, new Blob([value]), entry.key);
            } else {
              formData.append(entry.key, value);
            }
          }
          // Note: FormData needs to be converted to proper format for undici
          return JSON.stringify(Object.fromEntries(formData));
        }
        return undefined;

      case 'x-www-form-urlencoded':
        if (body.urlEncoded) {
          const params = new URLSearchParams();
          for (const entry of body.urlEncoded.filter((e) => e.enabled && e.key)) {
            const value = await this.environmentService.resolveVariables(entry.value);
            params.append(entry.key, value);
          }
          return params.toString();
        }
        return undefined;

      default:
        return undefined;
    }
  }

  private detectBodyType(contentType: string): HttpResponse['body']['type'] {
    const type = contentType.toLowerCase();

    if (type.includes('application/json')) return 'json';
    if (type.includes('application/xml') || type.includes('text/xml')) return 'xml';
    if (type.includes('text/html')) return 'html';
    if (type.includes('text/plain')) return 'text';
    if (type.includes('application/octet-stream')) return 'binary';

    return 'unknown';
  }

  private parseError(error: unknown): HttpResponse['error'] {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();

      if (message.includes('econnrefused') || message.includes('enotfound')) {
        return { type: 'network', message: error.message };
      }
      if (message.includes('timeout')) {
        return { type: 'timeout', message: error.message };
      }
      if (message.includes('certificate') || message.includes('tls')) {
        return { type: 'tls', message: error.message };
      }

      return { type: 'unknown', message: error.message };
    }

    return { type: 'unknown', message: String(error) };
  }
}
