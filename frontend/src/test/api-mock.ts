import { vi } from 'vitest'

import type { ErrorCode, FieldError } from '@/api/schema'

type Handler = (request: { url: URL; body: unknown }) => Response | Promise<Response>

/** A JSON response, as the API would send it. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'test-request-id' },
  })
}

/** An error response in the API's error envelope. */
export function apiError(
  status: number,
  code: ErrorCode,
  message: string,
  details: FieldError[] = [],
): Response {
  return json({ error: message, code, request_id: 'test-request-id', details }, status)
}

/**
 * Replace `fetch` with handlers keyed by "METHOD /path".
 *
 * The tests stub at the network boundary, not at the query hooks, so they run
 * the real client, error handling, cache and router. Returns the list of calls
 * made, for assertions on what was sent.
 */
export function mockApi(handlers: Record<string, Handler>) {
  const calls: { method: string; url: URL; body: unknown }[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init)
      // Real fetch rejects when its signal is already aborted.
      if (request.signal.aborted) throw new DOMException('The request was aborted.', 'AbortError')
      const url = new URL(request.url)
      const path = url.pathname.replace(/^\/api/, '')
      const text = await request.text()
      const body: unknown = text ? JSON.parse(text) : undefined
      calls.push({ method: request.method, url, body })

      const handler = handlers[`${request.method} ${path}`]
      if (!handler) {
        throw new Error(`No mock for ${request.method} ${path}`)
      }
      return handler({ url, body })
    }),
  )

  return calls
}

/** Make `fetch` fail the way it does when the network is down. */
export function mockNetworkDown() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }),
  )
}
