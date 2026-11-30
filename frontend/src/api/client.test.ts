import { describe, expect, it } from 'vitest'

import { apiError, json, mockApi, mockNetworkDown } from '@/test/api-mock'

import { api, ApiError, unwrap } from './client'

const missingId = '00000000-0000-4000-8000-000000000000'

function getPatient() {
  return unwrap(api.GET('/patients/{patient_id}', { params: { path: { patient_id: missingId } } }))
}

describe('unwrap', () => {
  it('returns the data of a successful response', async () => {
    mockApi({ 'GET /patients/stats': () => json({ total: 3 }) })

    await expect(unwrap(api.GET('/patients/stats'))).resolves.toEqual({ total: 3 })
  })

  it('turns an API error body into an ApiError with its code and request ID', async () => {
    mockApi({
      [`GET /patients/${missingId}`]: () =>
        apiError(404, 'PATIENT_NOT_FOUND', 'Patient not found.'),
    })

    const error = await getPatient().catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 404,
      code: 'PATIENT_NOT_FOUND',
      message: 'Patient not found.',
      requestId: 'test-request-id',
      isRetryable: false,
    })
  })

  it('treats a network failure as retryable', async () => {
    mockNetworkDown()

    const error = await getPatient().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR', isRetryable: true })
  })

  it('handles an error that is not in the API format, such as a proxy 502', async () => {
    mockApi({
      [`GET /patients/${missingId}`]: () =>
        new Response('<html>Bad Gateway</html>', { status: 502 }),
    })

    const error = await getPatient().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR', isRetryable: true })
  })

  it('lets a cancelled request through as a cancellation, not an error', async () => {
    mockApi({ 'GET /patients/stats': () => json({}) })
    const controller = new AbortController()
    controller.abort()

    const error = await unwrap(api.GET('/patients/stats', { signal: controller.signal })).catch(
      (caught: unknown) => caught,
    )

    expect(error).not.toBeInstanceOf(ApiError)
    expect((error as Error).name).toBe('AbortError')
  })

  it('resolves a 204 with no body', async () => {
    mockApi({ [`DELETE /patients/${missingId}`]: () => new Response(null, { status: 204 }) })

    await expect(
      unwrap(api.DELETE('/patients/{patient_id}', { params: { path: { patient_id: missingId } } })),
    ).resolves.toBeUndefined()
  })
})
