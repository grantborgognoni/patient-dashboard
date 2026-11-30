import createClient from 'openapi-fetch'

import type { ErrorCode, FieldError, paths } from './schema'

/**
 * The one place the app talks to the backend.
 *
 * `api` is typed from the OpenAPI spec that FastAPI generates, so a path, a
 * query parameter or a body that the backend does not accept is a compile error.
 * Every call goes through `unwrap`, which turns each kind of failure into an
 * `ApiError`. Callers branch on `error.code`, never on message text.
 */
export const api = createClient<paths>({
  // Same origin, under /api. Vite proxies it in development and nginx in production.
  // An absolute URL is built here because `Request` in Node, where the tests run,
  // rejects a relative one.
  baseUrl: new URL('/api', window.location.origin).href,
  // Look `fetch` up on each call. The default captures it once at import, which
  // would ignore the stub a test installs later.
  fetch: (request) => globalThis.fetch(request),
})

export type ApiErrorCode = ErrorCode | 'NETWORK_ERROR' | 'UNKNOWN_ERROR'

interface ApiErrorInit {
  status: number
  code: ApiErrorCode
  message: string
  details?: FieldError[]
  requestId?: string | null
}

export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode
  /** Field-level problems from server-side validation. */
  readonly details: FieldError[]
  /** Quote this ID to find the request in the server logs. */
  readonly requestId: string | null

  constructor({ status, code, message, details = [], requestId = null }: ApiErrorInit) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.requestId = requestId
  }

  /** The request never got an answer: offline, DNS failure or a dropped connection. */
  get isNetworkError(): boolean {
    return this.status === 0
  }

  /** Whether the same request could succeed if sent again. */
  get isRetryable(): boolean {
    return this.isNetworkError || this.status === 429 || this.status >= 500
  }
}

interface FetchResult<T> {
  data?: T
  error?: unknown
  response: Response
}

function isErrorBody(body: unknown): body is {
  error: string
  code: ErrorCode
  details?: FieldError[]
  request_id?: string | null
} {
  return typeof body === 'object' && body !== null && 'code' in body && 'error' in body
}

function toApiError(body: unknown, response: Response): ApiError {
  if (isErrorBody(body)) {
    return new ApiError({
      status: response.status,
      code: body.code,
      message: body.error,
      details: body.details ?? [],
      requestId: body.request_id ?? response.headers.get('X-Request-ID'),
    })
  }
  // Not our error shape. A proxy answered, for example with a 502 while the API restarts.
  return new ApiError({
    status: response.status,
    code: 'UNKNOWN_ERROR',
    message: 'The server could not handle the request. Try again.',
    requestId: response.headers.get('X-Request-ID'),
  })
}

/** Resolve with the response data, or throw an `ApiError`. */
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>
  try {
    result = await request
  } catch (cause) {
    // A cancelled request is not a failure. Let the caller's abort handling see it.
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: "Can't reach the server. Check your connection and try again.",
    })
  }
  if (!result.response.ok) throw toApiError(result.error, result.response)
  return result.data as T
}

/** The message to show a person for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Something went wrong. Try again.'
}
