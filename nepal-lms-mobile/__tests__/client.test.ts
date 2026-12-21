import { normalizeErrorPayload, normalizeNetworkFailure } from '@/lib/api/client';

describe('normalizeErrorPayload', () => {
  it('maps a validation_failed payload into NormalizedApiError, preserving field errors', () => {
    const result = normalizeErrorPayload(422, {
      message: 'The email field is required.',
      code: 'validation_failed',
      request_id: 'req_123',
      errors: { email: ['The email field is required.'] },
    });

    expect(result).toEqual({
      status: 422,
      code: 'validation_failed',
      message: 'The email field is required.',
      requestId: 'req_123',
      validation: { email: ['The email field is required.'] },
      retryable: false,
    });
  });

  it('marks 5xx responses as retryable even with no parseable body', () => {
    const result = normalizeErrorPayload(500, null);

    expect(result.retryable).toBe(true);
    expect(result.code).toBe('unknown_error');
    expect(result.message).toBe('Something went wrong. Please try again.');
  });

  it('marks 4xx (non-422) responses as not retryable', () => {
    const result = normalizeErrorPayload(404, { message: 'Not found.', code: 'not_found' });
    expect(result.retryable).toBe(false);
    expect(result.code).toBe('not_found');
  });
});

describe('normalizeNetworkFailure', () => {
  it('produces a status:0, retryable NormalizedApiError', () => {
    const result = normalizeNetworkFailure();
    expect(result.status).toBe(0);
    expect(result.code).toBe('network_error');
    expect(result.retryable).toBe(true);
  });
});
