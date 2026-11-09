interface HttpErrorOptions {
  headers?: Record<string, string>;
  details?: unknown;
}

// Everything the API reports on purpose: a stable machine-readable code plus a developer message
export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly headers?: Record<string, string>;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, options: HttpErrorOptions = {}) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
    this.code = code;
    this.headers = options.headers;
    this.details = options.details;
  }
}

export const badRequest = (code: string, message: string, options?: HttpErrorOptions) =>
  new HttpError(400, code, message, options);

export const notFound = (code = "not_found", message = "Not found") =>
  new HttpError(404, code, message);

export const unprocessable = (code: string, message: string) => new HttpError(422, code, message);

export const serviceUnavailable = (code: string, message: string, retryAfterSeconds: number) =>
  new HttpError(503, code, message, { headers: { "Retry-After": String(retryAfterSeconds) } });
